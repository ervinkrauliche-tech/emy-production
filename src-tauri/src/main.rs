use base64::{engine::general_purpose::STANDARD as BASE64_STANDARD, Engine as _};
mod mascot_display_area;
use std::{io::Cursor, thread, time::Duration};
use tauri::{Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindow};
use xcap::{
  image::{DynamicImage, ImageFormat},
  Monitor,
};

const MASCOT_WINDOW_LABEL: &str = "mascot";
const MASCOT_WINDOW_WIDTH: u32 = 700;
const MASCOT_WINDOW_HEIGHT: u32 = 720;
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
    let _ = window.set_ignore_cursor_events(false);
    window.hide().map_err(|error| error.to_string())?;
  }

  Ok(MascotWindowStatus {
    opened: false,
    visible: false,
  })
}

#[tauri::command]
fn capture_screen_for_mascot(window: WebviewWindow) -> Result<MascotScreenCapture, String> {
  let was_visible = window.is_visible().unwrap_or(true);
  let monitor = xcap_monitor_for_window(&window)?;

  if was_visible {
    let _ = window.hide();
    thread::sleep(Duration::from_millis(140));
  }

  let capture_result = (|| {
    let image = monitor.capture_image().map_err(|error| error.to_string())?;
    let width = image.width();
    let height = image.height();
    let mut png_bytes = Cursor::new(Vec::new());

    DynamicImage::ImageRgba8(image)
      .write_to(&mut png_bytes, ImageFormat::Png)
      .map_err(|error| error.to_string())?;

    Ok(MascotScreenCapture {
      image_base64: format!(
        "data:image/png;base64,{}",
        BASE64_STANDARD.encode(png_bytes.into_inner()),
      ),
      width,
      height,
    })
  })();

  if was_visible {
    let _ = window.show();
    let _ = window.set_ignore_cursor_events(false);
  }

  capture_result
}

fn main() {
  tauri::Builder::default()
    .plugin(tauri_plugin_autostart::Builder::new().build())
    .plugin(tauri_plugin_global_shortcut::Builder::new().build())
    .invoke_handler(tauri::generate_handler![
      show_mascot_window,
      hide_mascot_window,
      capture_screen_for_mascot,
      mascot_display_area::get_mascot_display_area,
    ])
    .run(tauri::generate_context!())
    .expect("error while running Emy mascot");
}
