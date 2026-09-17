use std::sync::{atomic::{AtomicBool, Ordering}, Arc, Mutex};
use tauri::{Emitter, Manager, WebviewWindow};

#[derive(Default, Clone)]
pub struct MascotSpeechState {
    active: Arc<Mutex<Option<(String, Arc<AtomicBool>)>>>,
    worker: Arc<Mutex<()>>,
}

pub fn stop_for_window(window: &WebviewWindow) {
    if window.label() != "mascot" { return; }
    let state = window.state::<MascotSpeechState>();
    if let Ok(active) = state.active.lock() {
        if let Some((_, cancelled)) = active.as_ref() {
            cancelled.store(true, Ordering::SeqCst);
        }
    };
}

#[tauri::command]
pub fn stop_mascot_speech(
    window: WebviewWindow,
    state: tauri::State<'_, MascotSpeechState>,
    session_id: String,
) -> Result<(), String> {
    if window.label() != "mascot" { return Err("Mascot window required".into()); }
    let active = state.active.lock().map_err(|e| e.to_string())?;
    if let Some((id, cancelled)) = active.as_ref() {
        if id == &session_id { cancelled.store(true, Ordering::SeqCst); }
    }
    Ok(())
}

#[tauri::command]
pub async fn recognize_mascot_speech(
    window: WebviewWindow,
    state: tauri::State<'_, MascotSpeechState>,
    session_id: String,
) -> Result<String, String> {
    if window.label() != "mascot" || !window.is_visible().unwrap_or(false) {
        return Err("Mascot window must be visible".into());
    }
    let state = state.inner().clone();
    let cancelled = Arc::new(AtomicBool::new(false));
    {
        let mut active = state.active.lock().map_err(|e| e.to_string())?;
        if let Some((_, previous)) = active.replace((session_id.clone(), cancelled.clone())) {
            previous.store(true, Ordering::SeqCst);
        }
    }
    tauri::async_runtime::spawn_blocking(move || {
        // Serialize native sessions, including cancellation, so two microphones never overlap.
        let _worker = state.worker.lock().map_err(|e| e.to_string())?;
        let result = recognize_once(&window, &session_id, &cancelled);
        if let Ok(mut active) = state.active.lock() {
            if active.as_ref().is_some_and(|(id, _)| id == &session_id) { *active = None; }
        }
        result
    }).await.map_err(|e| e.to_string())?
}

fn speech_error_message(code: u32, detail: &str) -> String {
    let message = match code {
        0x80045509 => "O Windows precisa da permissao de reconhecimento de fala online. Abra Configuracoes > Privacidade e seguranca > Fala.",
        0x80070005 => "Acesso ao microfone negado. Confira Configuracoes > Privacidade e seguranca > Microfone.",
        _ => return format!("windows-speech: Falha no reconhecimento de fala: {detail} (0x{code:08X})"),
    };
    format!("windows-speech: {message} (0x{code:08X})")
}

#[cfg(windows)]
fn speech_result_error(status: windows::Media::SpeechRecognition::SpeechRecognitionResultStatus) -> Option<&'static str> {
    use windows::Media::SpeechRecognition::SpeechRecognitionResultStatus as Status;
    match status {
        Status::Success | Status::UserCanceled | Status::TimeoutExceeded => None,
        Status::MicrophoneUnavailable => Some("O Windows nao encontrou um microfone disponivel."),
        Status::NetworkFailure => Some("O servico de fala do Windows falhou na conexao."),
        Status::AudioQualityFailure => Some("O Windows recebeu audio com qualidade insuficiente para reconhecer a fala."),
        Status::TopicLanguageNotSupported | Status::GrammarLanguageMismatch => Some("O reconhecimento de fala em portugues nao esta disponivel no Windows."),
        _ => Some("O Windows nao conseguiu reconhecer a fala."),
    }
}

#[cfg(windows)]
fn recognize_once(window: &WebviewWindow, session_id: &str, cancelled: &AtomicBool) -> Result<String, String> {
    use std::{thread, time::{Duration, Instant}};
    use windows::{core::HSTRING, Foundation::{TimeSpan, TypedEventHandler}, Globalization::Language, Media::SpeechRecognition::{
        SpeechRecognizer, SpeechRecognitionResultStatus, SpeechRecognitionConfidence, SpeechRecognitionHypothesisGeneratedEventArgs,
    }, Win32::System::WinRT::{RoInitialize, RoUninitialize, RO_INIT_MULTITHREADED}};

    if cancelled.load(Ordering::SeqCst) { return Ok(String::new()); }
    unsafe { RoInitialize(RO_INIT_MULTITHREADED) }.map_err(|e| e.to_string())?;
    let result = (|| -> windows::core::Result<String> {
        let language = Language::CreateLanguage(&HSTRING::from("pt-BR"))?;
        let recognizer = SpeechRecognizer::Create(&language)?;
        let event_window = window.clone();
        let event_session = session_id.to_owned();
        let partial_token = recognizer.HypothesisGenerated(&TypedEventHandler::<SpeechRecognizer, SpeechRecognitionHypothesisGeneratedEventArgs>::new(move |_, args| {
            if let Some(args) = args.as_ref() {
                if let Ok(text) = args.Hypothesis().and_then(|hypothesis| hypothesis.Text()) {
                    let _ = event_window.emit("emy:mascot-speech-partial", serde_json::json!({
                        "sessionId": event_session, "text": text.to_string(),
                    }));
                }
            }
            Ok(())
        }))?;
        let outcome = (|| -> windows::core::Result<String> {
            recognizer.Timeouts()?.SetEndSilenceTimeout(TimeSpan { Duration: 8_000_000 })?;
            let compiled = recognizer.CompileConstraintsAsync()?.get()?;
            if compiled.Status()? != SpeechRecognitionResultStatus::Success {
                return Err(windows::core::Error::new(
                    windows::core::HRESULT(0x80004005u32 as i32),
                    format!("Falha ao preparar a fala. Status: {:?}", compiled.Status()?),
                ));
            }
            if cancelled.load(Ordering::SeqCst) || !window.is_visible().unwrap_or(false) {
                return Ok(String::new());
            }
            let operation = recognizer.RecognizeAsync()?;
            let _ = window.emit("emy:mascot-speech-started", session_id);
            let started = Instant::now();
            while operation.Status()?.0 == 0 {
                if cancelled.load(Ordering::SeqCst) || !window.is_visible().unwrap_or(false)
                    || started.elapsed() > Duration::from_secs(90) {
                    let _ = operation.Cancel();
                    return Ok(String::new());
                }
                thread::sleep(Duration::from_millis(80));
            }
            if cancelled.load(Ordering::SeqCst) || !window.is_visible().unwrap_or(false) {
                return Ok(String::new());
            }
            let result = operation.get()?;
            let status = result.Status()?;
            if let Some(message) = speech_result_error(status) {
                return Err(windows::core::Error::new(
                    windows::core::HRESULT(0x80004005u32 as i32),
                    format!("{message} Status: {}", status.0),
                ));
            }
            if status != SpeechRecognitionResultStatus::Success
                || result.Confidence()? == SpeechRecognitionConfidence::Rejected {
                return Ok(String::new());
            }
            Ok(result.Text()?.to_string())
        })();
        let _ = recognizer.RemoveHypothesisGenerated(partial_token);
        let _ = recognizer.Close();
        outcome
    })();
    unsafe { RoUninitialize(); }
    result.map_err(|error| speech_error_message(error.code().0 as u32, &error.message()))
}

#[cfg(not(windows))]
fn recognize_once(_window: &WebviewWindow, _session_id: &str, _cancelled: &AtomicBool) -> Result<String, String> {
    Err("windows-speech: O microfone nativo da mascote requer Windows.".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn privacy_and_microphone_errors_have_distinct_guidance() {
        assert!(speech_error_message(0x80045509, "").contains("fala online"));
        assert!(speech_error_message(0x80070005, "").contains("Microfone"));
        let compilation_error = speech_error_message(0x80004005, "compilation-status: 3");
        assert!(compilation_error.contains("compilation-status: 3"));
        assert!(!compilation_error.contains("80045509"));
    }

    #[cfg(windows)]
    #[test]
    fn recognition_failures_are_not_silently_treated_as_silence() {
        use windows::Media::SpeechRecognition::SpeechRecognitionResultStatus as Status;
        assert!(speech_result_error(Status::NetworkFailure).unwrap().contains("conexao"));
        assert!(speech_result_error(Status::MicrophoneUnavailable).unwrap().contains("microfone"));
        assert!(speech_result_error(Status::AudioQualityFailure).is_some());
        assert!(speech_result_error(Status::Success).is_none());
        assert!(speech_result_error(Status::UserCanceled).is_none());
        assert!(speech_result_error(Status::TimeoutExceeded).is_none());
    }

    #[cfg(windows)]
    #[test]
    #[ignore = "Manual Windows configuration probe; never starts audio capture"]
    fn probe_compile_without_recording() {
        use windows::{core::HSTRING, Globalization::Language,
            Media::SpeechRecognition::SpeechRecognizer,
            Win32::System::WinRT::{RoInitialize, RoUninitialize, RO_INIT_MULTITHREADED}};
        unsafe { RoInitialize(RO_INIT_MULTITHREADED) }.unwrap();
        let result = (|| -> windows::core::Result<_> {
            let language = Language::CreateLanguage(&HSTRING::from("pt-BR"))?;
            let recognizer = SpeechRecognizer::Create(&language)?;
            let result = recognizer.CompileConstraintsAsync().and_then(|op| op.get())
                .and_then(|compiled| compiled.Status());
            let _ = recognizer.Close();
            result
        })();
        unsafe { RoUninitialize(); }
        println!("Speech preparation only (no recording): {result:?}");
    }
}
