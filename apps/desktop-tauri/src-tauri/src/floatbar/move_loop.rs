//! Remember where the user drags the FloatBar from Windows' own move loop.
//!
//! The placement tracker tells a drag from a move Windows makes by asking, at
//! each `Moved`, whether a mouse button is held. That test can miss a drag,
//! for instance when "Show window contents while dragging" is off and the bar
//! moves only once, at the release; the drag was then undone 3 s later.
//! Windows runs its move loop (`WM_ENTERSIZEMOVE` to `WM_EXITSIZEMOVE`)
//! for a user drag and never for `SetWindowPos`, so its end is a signal that
//! does not depend on the button: where the loop leaves the bar becomes the
//! user placement and is saved, and nothing is moved back while it runs.
//! Modelled on the tray panel's `shell/flyout_placement.rs`.

/// Top-left corner in physical px, as `GetWindowRect` reports it.
#[cfg(any(windows, test))]
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct WindowOrigin {
    left: i32,
    top: i32,
}

/// Whether one move loop moved the bar: both corners known and different.
#[cfg(any(windows, test))]
fn moved(start: Option<WindowOrigin>, end: Option<WindowOrigin>) -> bool {
    matches!((start, end), (Some(start), Some(end)) if start != end)
}

/// Track user drags of the bar's `window` from now on. Called once per window,
/// when `window::show` creates it; the subclass goes with the window
/// (`WM_NCDESTROY`). It must be installed on the thread that owns the window,
/// so this hops to the main thread.
#[cfg(windows)]
pub(super) fn track_user_moves(window: &tauri::WebviewWindow) {
    use raw_window_handle::HasWindowHandle;
    use tauri::Manager;

    // One app per process; a second set keeps the first handle.
    let _first = APP.set(window.app_handle().clone());
    let Ok(handle) = window.window_handle() else {
        tracing::warn!("floatbar move loop: no window handle; drags won't be remembered");
        return;
    };
    let raw_window_handle::RawWindowHandle::Win32(h) = handle.as_raw() else {
        return;
    };
    let hwnd = h.hwnd.get();
    let scheduled = window.run_on_main_thread(move || {
        // SAFETY: `hwnd` is the live top-level floatbar window and this runs
        // on its owning thread. The subclass proc forwards every message.
        let installed = unsafe { SetWindowSubclass(hwnd, move_subclass_proc, MOVE_SUBCLASS_ID, 0) };
        if installed == 0 {
            tracing::warn!("floatbar move loop: SetWindowSubclass failed");
        }
    });
    if let Err(error) = scheduled {
        tracing::warn!(%error, "floatbar move loop: couldn't schedule move tracking");
    }
}

#[cfg(not(windows))]
pub(super) fn track_user_moves(_window: &tauri::WebviewWindow) {}

/// The app, for the subclass procedure, which is handed only the window.
#[cfg(windows)]
static APP: std::sync::OnceLock<tauri::AppHandle> = std::sync::OnceLock::new();

#[cfg(windows)]
const MOVE_SUBCLASS_ID: usize = 0xF10A_7BA2;
#[cfg(windows)]
const WM_NCDESTROY: u32 = 0x0082;
#[cfg(windows)]
const WM_ENTERSIZEMOVE: u32 = 0x0231;
#[cfg(windows)]
const WM_EXITSIZEMOVE: u32 = 0x0232;

/// Where the bar was when the current move loop started. There is one
/// floatbar window, so one slot is enough.
#[cfg(windows)]
static MOVE_START: std::sync::Mutex<Option<WindowOrigin>> = std::sync::Mutex::new(None);

#[cfg(windows)]
unsafe extern "system" fn move_subclass_proc(
    hwnd: isize,
    msg: u32,
    wparam: usize,
    lparam: isize,
    _id: usize,
    _data: usize,
) -> isize {
    use super::placement::{self, PlacementTracker};

    match msg {
        WM_ENTERSIZEMOVE => {
            if let Ok(mut start) = MOVE_START.lock() {
                *start = window_origin(hwnd);
            }
            placement::with_tracker(PlacementTracker::begin_user_move);
        }
        WM_EXITSIZEMOVE => {
            let start = MOVE_START.lock().ok().and_then(|mut start| start.take());
            let window = APP
                .get()
                .and_then(|app| tauri::Manager::get_webview_window(app, super::FLOATBAR_LABEL));
            match window {
                Some(window) if moved(start, window_origin(hwnd)) => finish_user_move(&window),
                _ => placement::with_tracker(|tracker| {
                    tracker.end_user_move(None, std::time::Instant::now());
                }),
            }
        }
        WM_NCDESTROY => {
            if let Ok(mut start) = MOVE_START.lock() {
                *start = None;
            }
            // SAFETY: removes this subclass from the window being destroyed,
            // on its owning thread.
            unsafe {
                RemoveWindowSubclass(hwnd, move_subclass_proc, MOVE_SUBCLASS_ID);
            }
        }
        _ => {}
    }
    // SAFETY: forwards the message this subclass received, unchanged.
    unsafe { DefSubclassProc(hwnd, msg, wparam, lparam) }
}

/// The drag moved the bar: where it landed is the user placement, saved under
/// the `floatbar` entry as any user move is. Read through Tauri, as the
/// `Moved` handler reads it, so the tracker compares like with like.
#[cfg(windows)]
fn finish_user_move(window: &tauri::WebviewWindow) {
    use super::placement::{self, MonitorLayout};
    use super::window;

    let landed = match (window.outer_position(), window.available_monitors()) {
        (Ok(position), Ok(monitors)) if !monitors.is_empty() => {
            Some((MonitorLayout::from_monitors(&monitors), position))
        }
        _ => None,
    };
    let recorded = landed.is_some();
    placement::with_tracker(|tracker| tracker.end_user_move(landed, std::time::Instant::now()));
    if recorded {
        window::remember_geometry(window);
    }
}

#[cfg(windows)]
fn window_origin(hwnd: isize) -> Option<WindowOrigin> {
    let mut rect = Win32Rect::default();
    // SAFETY: `hwnd` is the live window the subclass is attached to and
    // `rect` is a caller-owned out-parameter.
    if unsafe { GetWindowRect(hwnd, &mut rect) } == 0 {
        return None;
    }
    Some(WindowOrigin {
        left: rect.left,
        top: rect.top,
    })
}

#[cfg(windows)]
#[repr(C)]
#[derive(Default)]
struct Win32Rect {
    left: i32,
    top: i32,
    right: i32,
    bottom: i32,
}

#[cfg(windows)]
#[link(name = "user32")]
// SAFETY: FFI declaration for a user32 call; the call site passes the live
// floatbar window handle and a caller-owned out-parameter.
unsafe extern "system" {
    fn GetWindowRect(hwnd: isize, rect: *mut Win32Rect) -> i32;
}

#[cfg(windows)]
#[link(name = "comctl32")]
// SAFETY: FFI declarations for the comctl32 subclass API; called with the
// live floatbar window handle and a `'static` subclass procedure.
unsafe extern "system" {
    fn SetWindowSubclass(
        hwnd: isize,
        proc: unsafe extern "system" fn(isize, u32, usize, isize, usize, usize) -> isize,
        id: usize,
        data: usize,
    ) -> i32;
    fn RemoveWindowSubclass(
        hwnd: isize,
        proc: unsafe extern "system" fn(isize, u32, usize, isize, usize, usize) -> isize,
        id: usize,
    ) -> i32;
    fn DefSubclassProc(hwnd: isize, msg: u32, wparam: usize, lparam: isize) -> isize;
}

#[cfg(test)]
mod tests {
    use super::*;

    fn origin(left: i32, top: i32) -> Option<WindowOrigin> {
        Some(WindowOrigin { left, top })
    }

    #[test]
    fn a_drag_that_lands_elsewhere_moved_the_bar() {
        assert!(moved(origin(780, 8), origin(600, 300)));
    }

    #[test]
    fn a_loop_that_ends_where_it_started_moved_nothing() {
        assert!(!moved(origin(600, 300), origin(600, 300)));
    }

    #[test]
    fn an_unknown_corner_counts_as_no_move() {
        assert!(!moved(None, origin(600, 300)));
        assert!(!moved(origin(600, 300), None));
    }
}
