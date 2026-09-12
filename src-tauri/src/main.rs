use tauri::{Manager, PhysicalPosition, PhysicalSize};

const MASCOT_WINDOW_LABEL: &str = "mascot";
const MASCOT_WINDOW_WIDTH: u32 = 430;
const MASCOT_WINDOW_HEIGHT: u32 = 620;
const MASCOT_WINDOW_MARGIN: i32 = 24;

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct MascotWindowStatus {
  opened: bool,
  visible: bool,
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
    let y = (max_y - MASCOT_WINDOW_MARGIN).max(work_area.position.y);

    window
      .set_position(PhysicalPosition::new(x, y))
      .map_err(|error| error.to_string())?;
  }

  Ok(())
}

#[tauri::command]
fn show_mascot_window(
  app: tauri::AppHandle,
  always_on_top: bool,
) -> Result<MascotWindowStatus, String> {
  let window = app
    .get_webview_window(MASCOT_WINDOW_LABEL)
    .ok_or_else(|| "Janela da mascote nao encontrada.".to_string())?;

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
    let _ = window.set_ignore_cursor_events(false);
    window.hide().map_err(|error| error.to_string())?;
  }

  Ok(MascotWindowStatus {
    opened: false,
    visible: false,
  })
}

fn main() {
  tauri::Builder::default()
    .plugin(tauri_plugin_autostart::Builder::new().build())
    .plugin(tauri_plugin_global_shortcut::Builder::new().build())
    .invoke_handler(tauri::generate_handler![show_mascot_window, hide_mascot_window])
    .run(tauri::generate_context!())
    .expect("error while running Emy mascot");
}
