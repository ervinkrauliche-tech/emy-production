use tauri::{PhysicalPosition, PhysicalSize, WebviewWindow};

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MascotDisplayArea {
    position: PhysicalPosition<i32>,
    size: PhysicalSize<u32>,
    bottom_extension: u32,
}

fn covers_monitor(
    rect: [i32; 4],
    position: PhysicalPosition<i32>,
    size: PhysicalSize<u32>,
) -> bool {
    rect[0] <= position.x + 2
        && rect[1] <= position.y + 2
        && rect[2] >= position.x + size.width as i32 - 2
        && rect[3] >= position.y + size.height as i32 - 2
}

#[cfg(target_os = "windows")]
fn foreground_rect(window: &WebviewWindow) -> Option<[i32; 4]> {
    use std::{ffi::c_void, sync::Mutex};

    #[repr(C)]
    #[derive(Default)]
    struct Rect {
        left: i32,
        top: i32,
        right: i32,
        bottom: i32,
    }

    #[link(name = "user32")]
    extern "system" {
        fn GetForegroundWindow() -> *mut c_void;
        fn GetDesktopWindow() -> *mut c_void;
        fn GetShellWindow() -> *mut c_void;
        fn GetWindowRect(window: *mut c_void, rect: *mut Rect) -> i32;
    }

    // Preserve only geometry while the mascot input itself has keyboard focus.
    static LAST_EXTERNAL_RECT: Mutex<Option<[i32; 4]>> = Mutex::new(None);
    let mut previous = LAST_EXTERNAL_RECT.lock().ok()?;
    let own_handle = window.hwnd().ok()?.0;
    unsafe {
        let foreground = GetForegroundWindow();
        if foreground == own_handle {
            return *previous;
        }
        if foreground.is_null()
            || foreground == GetDesktopWindow()
            || foreground == GetShellWindow()
        {
            *previous = None;
            return None;
        }
        let mut rect = Rect::default();
        *previous = if GetWindowRect(foreground, &mut rect) != 0 {
            Some([rect.left, rect.top, rect.right, rect.bottom])
        } else {
            None
        };
    }
    *previous
}

#[cfg(not(target_os = "windows"))]
fn foreground_rect(_window: &WebviewWindow) -> Option<[i32; 4]> {
    None
}

#[tauri::command]
pub fn get_mascot_display_area(window: WebviewWindow) -> Result<MascotDisplayArea, String> {
    let monitor = window
        .current_monitor()
        .map_err(|error| error.to_string())?
        .ok_or("Monitor da mascote indisponivel")?;
    let work = monitor.work_area();
    let fullscreen = foreground_rect(&window)
        .is_some_and(|rect| covers_monitor(rect, *monitor.position(), *monitor.size()));
    let bottom_extension = if fullscreen {
        (monitor.position().y + monitor.size().height as i32
            - work.position.y
            - work.size.height as i32)
            .max(0) as u32
    } else {
        0
    };

    Ok(MascotDisplayArea {
        position: if fullscreen {
            *monitor.position()
        } else {
            work.position
        },
        size: if fullscreen {
            *monitor.size()
        } else {
            work.size
        },
        bottom_extension,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fullscreen_covers_monitor_but_maximized_work_area_does_not() {
        let origin = PhysicalPosition::new(0, 0);
        let size = PhysicalSize::new(1920, 1080);
        assert!(covers_monitor([0, 0, 1920, 1080], origin, size));
        assert!(!covers_monitor([0, 0, 1920, 1040], origin, size));
    }

    #[test]
    fn respects_negative_coordinates_on_secondary_monitor() {
        let origin = PhysicalPosition::new(-1920, 0);
        let size = PhysicalSize::new(1920, 1080);
        assert!(covers_monitor([-1920, 0, 0, 1080], origin, size));
        assert!(!covers_monitor([0, 0, 1920, 1080], origin, size));
    }
}
