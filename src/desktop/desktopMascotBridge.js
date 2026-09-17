const MASCOT_PREFS_KEY = 'emy_desktop_mascot_preferences_v1';
const MASCOT_PREFS_EVENT = 'emy:desktop-mascot-preferences-changed';
const MASCOT_STATUS_EVENT = 'emy:desktop-mascot-status-changed';
const MASCOT_WINDOW_LABEL = 'mascot';
const MASCOT_WINDOW_SIZE = { width: 700, height: 900 };
const MASCOT_WINDOW_MARGIN = 8;

const DEFAULT_PREFS = {
  mascotEnabled: false,
  startMascotWithWindows: false,
  mascotAlwaysOnTop: true,
  mascotHasActivated: false,
};

function isTauriRuntime() {
  return typeof window !== 'undefined' && Boolean(window.__TAURI_INTERNALS__);
}

export function isDesktopMascotNativeRuntime() {
  return isTauriRuntime();
}

function emitMascotEvent(name, detail = {}) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

function logMascotDevError(label, error) {
  if (!import.meta.env.DEV) return;
  console.warn(label, error?.message || error);
}

function normalizePreferences(rawPrefs = {}) {
  return {
    ...DEFAULT_PREFS,
    ...(rawPrefs && typeof rawPrefs === 'object' ? rawPrefs : {}),
    mascotEnabled: Boolean(rawPrefs?.mascotEnabled),
    startMascotWithWindows: Boolean(rawPrefs?.startMascotWithWindows),
    mascotAlwaysOnTop:
      typeof rawPrefs?.mascotAlwaysOnTop === 'undefined'
        ? DEFAULT_PREFS.mascotAlwaysOnTop
        : Boolean(rawPrefs.mascotAlwaysOnTop),
    mascotHasActivated: Boolean(rawPrefs?.mascotHasActivated || rawPrefs?.mascotEnabled),
  };
}

export function readDesktopMascotPreferences() {
  if (typeof window === 'undefined') return DEFAULT_PREFS;

  try {
    return normalizePreferences(JSON.parse(window.localStorage.getItem(MASCOT_PREFS_KEY) || '{}'));
  } catch {
    return DEFAULT_PREFS;
  }
}

export function writeDesktopMascotPreferences(patch = {}) {
  const nextPrefs = normalizePreferences({
    ...readDesktopMascotPreferences(),
    ...(patch || {}),
  });

  try {
    window.localStorage.setItem(MASCOT_PREFS_KEY, JSON.stringify(nextPrefs));
  } catch {}

  emitMascotEvent(MASCOT_PREFS_EVENT, nextPrefs);
  return nextPrefs;
}

export function subscribeDesktopMascotPreferences(callback) {
  if (typeof window === 'undefined' || typeof callback !== 'function') return () => {};

  const handler = (event) => callback(normalizePreferences(event.detail));
  const storageHandler = (event) => {
    if (event.key === MASCOT_PREFS_KEY) callback(readDesktopMascotPreferences());
  };

  window.addEventListener(MASCOT_PREFS_EVENT, handler);
  window.addEventListener('storage', storageHandler);

  return () => {
    window.removeEventListener(MASCOT_PREFS_EVENT, handler);
    window.removeEventListener('storage', storageHandler);
  };
}

export function subscribeDesktopMascotStatus(callback) {
  if (typeof window === 'undefined' || typeof callback !== 'function') return () => {};

  const handler = (event) => callback(event.detail || {});
  window.addEventListener(MASCOT_STATUS_EVENT, handler);

  return () => window.removeEventListener(MASCOT_STATUS_EVENT, handler);
}

async function loadTauriWindowApi() {
  if (!isTauriRuntime()) return null;

  const [webviewWindowApi, windowApi] = await Promise.all([
    import('@tauri-apps/api/webviewWindow'),
    import('@tauri-apps/api/window'),
  ]);

  return { ...webviewWindowApi, ...windowApi };
}

async function invokeNativeMascotCommand(command, payload = {}) {
  if (!isTauriRuntime()) return null;

  try {
    const { invoke } = await import('@tauri-apps/api/core');
    return await invoke(command, payload);
  } catch (error) {
    logMascotDevError(`[DesktopMascot] comando nativo falhou: ${command}`, error);
    return null;
  }
}

async function loadAutostartApi() {
  if (!isTauriRuntime()) return null;
  return import('@tauri-apps/plugin-autostart');
}

async function buildMascotWindowOptions(alwaysOnTop) {
  const windowApi = await import('@tauri-apps/api/window');
  const monitor = await windowApi.currentMonitor().catch(() => null);
  const scaleFactor = Number(monitor?.scaleFactor || 1);
  const workArea = monitor?.workArea || null;
  const workPosition = workArea?.position || monitor?.position || { x: 0, y: 0 };
  const workSize = workArea?.size || monitor?.size || { width: 1366, height: 768 };
  const x = (workPosition.x + workSize.width - MASCOT_WINDOW_SIZE.width * scaleFactor - MASCOT_WINDOW_MARGIN * scaleFactor) / scaleFactor;
  const y = (workPosition.y + workSize.height - MASCOT_WINDOW_SIZE.height * scaleFactor) / scaleFactor;

  return {
    url: '/?mascot=1',
    title: 'Emy Mascote',
    width: MASCOT_WINDOW_SIZE.width,
    height: MASCOT_WINDOW_SIZE.height,
    x: Math.max(workPosition.x / scaleFactor, x),
    y: Math.max(workPosition.y / scaleFactor, y),
    resizable: false,
    decorations: false,
    transparent: true,
    alwaysOnTop,
    skipTaskbar: true,
    shadow: false,
    visible: true,
    focus: false,
  };
}

async function getTauriMascotWindow() {
  const tauriApi = await loadTauriWindowApi();
  if (!tauriApi) return null;

  return tauriApi.WebviewWindow.getByLabel(MASCOT_WINDOW_LABEL);
}

async function showNativeMascotWindow(preferences) {
  const status = await invokeNativeMascotCommand('show_mascot_window', {
    alwaysOnTop: Boolean(preferences.mascotAlwaysOnTop),
  });

  if (!status?.opened && !status?.visible) return false;

  emitMascotEvent(MASCOT_STATUS_EVENT, {
    mascotOpen: true,
    native: true,
    nativeAvailable: true,
  });
  return true;
}

async function hideNativeMascotWindow() {
  const status = await invokeNativeMascotCommand('hide_mascot_window');
  if (!status || status.opened || status.visible) return false;

  emitMascotEvent(MASCOT_STATUS_EVENT, {
    mascotOpen: false,
    native: true,
    nativeAvailable: true,
  });
  return true;
}

async function showTauriMascot(preferences) {
  const tauriApi = await loadTauriWindowApi();
  if (!tauriApi) return false;

  let mascotWindow = await tauriApi.WebviewWindow.getByLabel(MASCOT_WINDOW_LABEL);

  if (!mascotWindow) {
    mascotWindow = new tauriApi.WebviewWindow(
      MASCOT_WINDOW_LABEL,
      await buildMascotWindowOptions(preferences.mascotAlwaysOnTop),
    );

    mascotWindow.once('tauri://created', () => {
      emitMascotEvent(MASCOT_STATUS_EVENT, { mascotOpen: true, native: true, nativeAvailable: true });
    });
  }

  await mascotWindow.setAlwaysOnTop(Boolean(preferences.mascotAlwaysOnTop)).catch((error) => {
    logMascotDevError('[DesktopMascot] nao consegui atualizar always-on-top', error);
  });

  try {
    await mascotWindow.show();
  } catch (error) {
    logMascotDevError('[DesktopMascot] nao consegui mostrar a janela', error);
    return false;
  }

  emitMascotEvent(MASCOT_STATUS_EVENT, { mascotOpen: true, native: true, nativeAvailable: true });
  return true;
}

export async function showDesktopMascot() {
  if (!isTauriRuntime()) {
    emitMascotEvent(MASCOT_STATUS_EVENT, {
      mascotOpen: false,
      native: false,
      nativeAvailable: false,
      preview: false,
      previewAvailable: false,
      requiresInstall: true,
    });
    return { native: false, opened: false, preview: false, requiresInstall: true };
  }

  const preferences = writeDesktopMascotPreferences({
    mascotEnabled: true,
    mascotHasActivated: true,
  });

  const nativeCommandShown = await showNativeMascotWindow(preferences);
  if (nativeCommandShown) return { native: true, opened: true };

  const nativeShown = await showTauriMascot(preferences);
  if (nativeShown) return { native: true, opened: true };

  return { native: false, opened: false };
}

export async function hideDesktopMascot() {
  writeDesktopMascotPreferences({ mascotEnabled: false });

  if (isTauriRuntime()) {
    const nativeCommandHidden = await hideNativeMascotWindow();
    if (nativeCommandHidden) return { native: true, opened: false };
  }

  const mascotWindow = await getTauriMascotWindow();
  if (mascotWindow) {
    await mascotWindow.hide().catch(() => {});
    emitMascotEvent(MASCOT_STATUS_EVENT, { mascotOpen: false, native: true, nativeAvailable: true });
    return { native: true, opened: false };
  }

  emitMascotEvent(MASCOT_STATUS_EVENT, {
    mascotOpen: false,
    native: false,
    nativeAvailable: isTauriRuntime(),
    preview: false,
    previewAvailable: false,
    requiresInstall: !isTauriRuntime(),
  });
  return { native: false, opened: false };
}

export async function captureCurrentScreenForEmy() {
  if (!isTauriRuntime()) {
    throw Object.assign(new Error('screen_capture_requires_desktop_app'), { code: 'screen_capture_requires_desktop_app' });
  }
  const { invoke } = await import('@tauri-apps/api/core');
  try {
    return await invoke('capture_current_screen_for_emy');
  } catch (error) {
    const reason = String(error?.message || error || 'screen_capture_failed');
    throw Object.assign(new Error(reason), { code: 'screen_capture_failed', technicalMessage: reason });
  }
}

export async function captureDesktopForMascot() {
  return captureCurrentScreenForEmy();
}

export async function getDesktopMascotStatus() {
  const mascotWindow = await getTauriMascotWindow();
  if (mascotWindow) {
    const visible = await mascotWindow.isVisible().catch(() => readDesktopMascotPreferences().mascotEnabled);
    return { mascotOpen: Boolean(visible), native: true, nativeAvailable: true };
  }

  const nativeAvailable = isTauriRuntime();
  return {
    mascotOpen: false,
    native: false,
    nativeAvailable,
    preview: false,
    previewAvailable: false,
    requiresInstall: !nativeAvailable,
  };
}

export async function setDesktopMascotAlwaysOnTop(enabled) {
  const preferences = writeDesktopMascotPreferences({ mascotAlwaysOnTop: Boolean(enabled) });
  const mascotWindow = await getTauriMascotWindow();

  if (mascotWindow) {
    await mascotWindow.setAlwaysOnTop(preferences.mascotAlwaysOnTop).catch(() => {});
  }

  return preferences;
}

export async function setDesktopMascotStartWithWindows(enabled) {
  const preferences = writeDesktopMascotPreferences({ startMascotWithWindows: Boolean(enabled) });
  const autostart = await loadAutostartApi();

  if (autostart) {
    if (preferences.startMascotWithWindows) await autostart.enable().catch(() => {});
    else await autostart.disable().catch(() => {});
  }

  return preferences;
}

export async function syncDesktopMascotAutostart() {
  const autostart = await loadAutostartApi();
  if (!autostart) return readDesktopMascotPreferences();

  const enabled = await autostart.isEnabled().catch(() => null);
  if (typeof enabled !== 'boolean') return readDesktopMascotPreferences();

  return writeDesktopMascotPreferences({ startMascotWithWindows: enabled });
}

export const desktopMascotPreferenceEvents = {
  preferences: MASCOT_PREFS_EVENT,
  status: MASCOT_STATUS_EVENT,
};
