#![cfg_attr(all(not(debug_assertions), target_os = "windows"), windows_subsystem = "windows")]
use base64::{engine::general_purpose::STANDARD as BASE64_STANDARD, Engine as _};
mod mascot_display_area;
mod mascot_speech;
use std::{io::Cursor, sync::mpsc, thread, time::Duration};
use tauri::{Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindow};
use xcap::{
  image::{imageops::FilterType, DynamicImage, ImageFormat},
  Monitor,
};

const MASCOT_WINDOW_LABEL: &str = "mascot";
const MASCOT_WINDOW_WIDTH: u32 = 700;
const MASCOT_WINDOW_HEIGHT: u32 = 900;
const MASCOT_WINDOW_MARGIN: i32 = 8;

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct MascotWindowStatus {
  opened: bool,
  visible: bool,
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct MascotScreenCapture {
  image_base64: String,
  width: u32,
  height: u32,
}

fn primary_xcap_monitor() -> Result<Monitor, String> {
  let mut monitors = Monitor::all().map_err(|error| error.to_string())?;
  if monitors.is_empty() {
    return Err("Nao encontrei um monitor para capturar.".to_string());
  }

  let primary_index = monitors
    .iter()
    .position(|monitor| monitor.is_primary().unwrap_or(false))
    .unwrap_or(0);

  Ok(monitors.remove(primary_index))
}

fn xcap_monitor_for_window(window: &WebviewWindow) -> Result<Monitor, String> {
  let position = window.outer_position().map_err(|error| error.to_string())?;
  let size = window.outer_size().map_err(|error| error.to_string())?;
  let center_x = position.x + size.width as i32 / 2;
  let center_y = position.y + size.height as i32 / 2;

  Monitor::from_point(center_x, center_y).or_else(|_| primary_xcap_monitor())
}

fn capture_monitor_with_timeout(x: i32, y: i32, timeout: Duration) -> Result<xcap::image::RgbaImage, String> {
  let (sender, receiver) = mpsc::sync_channel(1);
  thread::spawn(move || {
    let result = Monitor::from_point(x, y)
      .or_else(|_| primary_xcap_monitor())
      .and_then(|monitor| monitor.capture_image().map_err(|error| error.to_string()));
    let _ = sender.send(result);
  });

  match receiver.recv_timeout(timeout) {
    Ok(result) => result,
    Err(mpsc::RecvTimeoutError::Timeout) => Err("screen_capture_native_timeout".to_string()),
    Err(error) => Err(format!("screen_capture_channel_failed: {error}")),
  }
}

fn position_mascot_window(window: &tauri::WebviewWindow) -> Result<(), String> {
  window
    .set_size(PhysicalSize::new(MASCOT_WINDOW_WIDTH, MASCOT_WINDOW_HEIGHT))
    .map_err(|error| error.to_string())?;

  let monitor = window
    .current_monitor()
    .ok()
    .flatten()
    .or_else(|| window.primary_monitor().ok().flatten());

  if let Some(monitor) = monitor {
    let work_area = monitor.work_area();
    let max_x = work_area.position.x + work_area.size.width as i32 - MASCOT_WINDOW_WIDTH as i32;
    let max_y = work_area.position.y + work_area.size.height as i32 - MASCOT_WINDOW_HEIGHT as i32;
    let x = (max_x - MASCOT_WINDOW_MARGIN).max(work_area.position.x);
    let y = max_y.max(work_area.position.y);

    window
      .set_position(PhysicalPosition::new(x, y))
      .map_err(|error| error.to_string())?;
  }

  Ok(())
}

fn get_or_create_mascot_window(app: &tauri::AppHandle) -> Result<WebviewWindow, String> {
  if let Some(window) = app.get_webview_window(MASCOT_WINDOW_LABEL) {
    return Ok(window);
  }

  tauri::WebviewWindowBuilder::new(
    app,
    MASCOT_WINDOW_LABEL,
    WebviewUrl::App("index.html?mascot=1".into()),
  )
  .title("Emy Mascote")
  .inner_size(MASCOT_WINDOW_WIDTH as f64, MASCOT_WINDOW_HEIGHT as f64)
  .resizable(false)
  .decorations(false)
  .transparent(true)
  .always_on_top(true)
  .skip_taskbar(true)
  .shadow(false)
  .visible(false)
  .build()
  .map_err(|error| error.to_string())
}

#[tauri::command]
fn show_mascot_window(
  app: tauri::AppHandle,
  always_on_top: bool,
) -> Result<MascotWindowStatus, String> {
  let window = get_or_create_mascot_window(&app)?;

  position_mascot_window(&window)?;
  window.set_always_on_top(always_on_top).map_err(|error| error.to_string())?;
  let _ = window.set_ignore_cursor_events(false);
  let _ = window.unminimize();
  window.show().map_err(|error| error.to_string())?;
  let _ = window.set_focus();

  Ok(MascotWindowStatus {
    opened: true,
    visible: true,
  })
}

#[tauri::command]
fn hide_mascot_window(app: tauri::AppHandle) -> Result<MascotWindowStatus, String> {
  if let Some(window) = app.get_webview_window(MASCOT_WINDOW_LABEL) {
    mascot_speech::stop_for_window(&window);
    let _ = window.set_ignore_cursor_events(false);
    window.hide().map_err(|error| error.to_string())?;
  }

  Ok(MascotWindowStatus {
    opened: false,
    visible: false,
  })
}

fn capture_current_screen_impl(window: &WebviewWindow, app: &tauri::AppHandle) -> Result<MascotScreenCapture, String> {
  let position = window.outer_position().map_err(|error| error.to_string())?;
  let size = window.outer_size().map_err(|error| error.to_string())?;
  let center_x = position.x + size.width as i32 / 2;
  let center_y = position.y + size.height as i32 / 2;
  let was_visible = window.is_visible().unwrap_or(true);
  let other_mascot = app.get_webview_window(MASCOT_WINDOW_LABEL).filter(|other| other.label() != window.label());
  let other_mascot_visible = other_mascot.as_ref().and_then(|other| other.is_visible().ok()).unwrap_or(false);

  if was_visible { let _ = window.hide(); }
  if other_mascot_visible { if let Some(other) = other_mascot.as_ref() { let _ = other.hide(); } }
  thread::sleep(Duration::from_millis(220));

  let capture_result = (|| {
    // Capture the whole monitor instead of the focused game window. Direct window
    // capture can block indefinitely for fullscreen/accelerated games such as CS.
    // The native timeout guarantees the mascot is restored even if Windows capture stalls.
    let image = capture_monitor_with_timeout(center_x, center_y, Duration::from_secs(4))?;

    let source = DynamicImage::ImageRgba8(image);
    let prepared = if source.width() > 1440 || source.height() > 1440 {
      source.resize(1440, 1440, FilterType::Triangle)
    } else {
      source
    };
    let width = prepared.width();
    let height = prepared.height();

    #[cfg(debug_assertions)]
    {
      let debug_path = std::env::temp_dir().join("emy-mascot-last-screen.jpg");
      let _ = prepared.save_with_format(&debug_path, ImageFormat::Jpeg);
      eprintln!("[emy-mascot] captured current screen -> {}x{} -> {}", width, height, debug_path.display());
    }

    let mut image_bytes = Cursor::new(Vec::new());
    prepared.write_to(&mut image_bytes, ImageFormat::Jpeg).map_err(|error| error.to_string())?;

    Ok(MascotScreenCapture {
      image_base64: format!("data:image/jpeg;base64,{}", BASE64_STANDARD.encode(image_bytes.into_inner())),
      width,
      height,
    })
  })();

  if was_visible {
    let _ = window.show();
    let _ = window.set_ignore_cursor_events(false);
  }
  if other_mascot_visible {
    if let Some(other) = other_mascot.as_ref() { let _ = other.show(); }
  }

  capture_result
}

#[tauri::command]
fn capture_current_screen_for_emy(window: WebviewWindow, app: tauri::AppHandle) -> Result<MascotScreenCapture, String> {
  capture_current_screen_impl(&window, &app)
}

#[tauri::command]
fn capture_screen_for_mascot(window: WebviewWindow, app: tauri::AppHandle) -> Result<MascotScreenCapture, String> {
  capture_current_screen_impl(&window, &app)
}

fn main() {
  tauri::Builder::default()
    .manage(mascot_speech::MascotSpeechState::default())
    .on_page_load(|webview, _payload| {
      if let Some(window) = webview.get_webview_window(webview.label()) {
        mascot_speech::stop_for_window(&window);
      }
    })
    .on_window_event(|window, event| {
      if matches!(event, tauri::WindowEvent::Destroyed | tauri::WindowEvent::CloseRequested { .. }) {
        if let Some(webview) = window.get_webview_window(window.label()) {
          mascot_speech::stop_for_window(&webview);
        }
      }

      // Closing the real Emy app must also close the floating mascot and end
      // the desktop process. Otherwise the always-on-top mascot can survive as
      // an orphan after the main window disappears.
      if window.label() == "main" && matches!(event, tauri::WindowEvent::CloseRequested { .. }) {
        if let Some(mascot) = window.app_handle().get_webview_window(MASCOT_WINDOW_LABEL) {
          mascot_speech::stop_for_window(&mascot);
          let _ = mascot.close();
        }
        window.app_handle().exit(0);
      }
    })
    .plugin(tauri_plugin_autostart::Builder::new().build())
    .plugin(tauri_plugin_global_shortcut::Builder::new().build())
    .invoke_handler(tauri::generate_handler![
      show_mascot_window,
      hide_mascot_window,
      capture_screen_for_mascot,
      capture_current_screen_for_emy,
      mascot_display_area::get_mascot_display_area,
      mascot_speech::recognize_mascot_speech,
      mascot_speech::stop_mascot_speech,
    ])
    .run(tauri::generate_context!())
    .expect("error while running Emy mascot");
}
