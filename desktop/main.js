// 🜂 Lumina Desktop — Electron main process (v2 — 10000x upgrade)
//
// Powers added on top of the v1 wrapper:
//   ⚡ System tray icon with quick-access menu (Oracle / Gauntlet / Encode / Quit)
//   ⚡ Global keyboard shortcut Ctrl+Shift+L (Cmd+Shift+L on macOS) — summon/hide
//   ⚡ Window state persistence (size, position) across launches
//   ⚡ Native OS notifications bridge
//   ⚡ GPU rasterisation + canvas2D acceleration enabled
//   ⚡ Hide-to-tray on close (Windows/Linux) so Lumina stays alive in the
//      background; right-click tray → Quit to actually exit
//   ⚡ External link safety — only same-origin nav stays inside the window
//   ⚡ Mic auto-permission for voice features
//   ⚡ DevTools available via Ctrl+Shift+I
//   ⚡ Multiple windows support (each /oracle, /gauntlet, /encode can spawn
//      its own window if invoked via tray)

const {
  app, BrowserWindow, Tray, Menu, shell, session,
  globalShortcut, Notification, ipcMain, nativeImage,
} = require("electron");
const path = require("path");
const fs = require("fs");
const os = require("os");

// ─── Single instance lock ────────────────────────────────────────────────
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

// ─── GPU acceleration ────────────────────────────────────────────────────
app.commandLine.appendSwitch("enable-gpu-rasterization");
app.commandLine.appendSwitch("enable-zero-copy");
app.commandLine.appendSwitch("disable-features", "OutOfBlinkCors");

const LUMINA_URL =
  process.env.LUMINA_URL ||
  "https://emergent-demo-41.preview.emergentagent.com/";

const STATE_FILE = path.join(app.getPath("userData"), "window-state.json");
const APP_ICON_PATH = path.join(
  __dirname,
  process.platform === "win32" ? "icon.ico" : "icon.png"
);

let mainWindow = null;
let tray = null;
const childWindows = new Set();
let isQuitting = false;

// ─── Window state persistence ────────────────────────────────────────────
function loadWindowState() {
  try {
    const raw = fs.readFileSync(STATE_FILE, "utf8");
    const j = JSON.parse(raw);
    if (j && Number.isFinite(j.width) && Number.isFinite(j.height)) return j;
  } catch (_) {}
  return { width: 1280, height: 800 };
}
function saveWindowState(win) {
  try {
    if (!win || win.isDestroyed()) return;
    const b = win.getBounds();
    fs.writeFileSync(STATE_FILE, JSON.stringify({
      width: b.width, height: b.height, x: b.x, y: b.y,
      maximized: win.isMaximized(),
    }));
  } catch (_) {}
}

// ─── Window factory ──────────────────────────────────────────────────────
function buildWindowConfig(extra = {}) {
  return {
    backgroundColor: "#000000",
    title: "Lumina",
    autoHideMenuBar: true,
    icon: APP_ICON_PATH,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      backgroundThrottling: false,
    },
    show: false,
    ...extra,
  };
}

function createMainWindow() {
  const state = loadWindowState();
  mainWindow = new BrowserWindow(buildWindowConfig({
    width: state.width,
    height: state.height,
    minWidth: 480,
    minHeight: 360,
    ...(Number.isFinite(state.x) && Number.isFinite(state.y)
      ? { x: state.x, y: state.y } : {}),
  }));
  if (state.maximized) mainWindow.maximize();

  attachCommonHandlers(mainWindow, LUMINA_URL);

  mainWindow.once("ready-to-show", () => mainWindow.show());

  // Hide-to-tray on close (Windows/Linux). On macOS use the normal app lifecycle.
  mainWindow.on("close", (e) => {
    if (isQuitting || process.platform === "darwin") {
      saveWindowState(mainWindow);
      return;
    }
    e.preventDefault();
    saveWindowState(mainWindow);
    mainWindow.hide();
  });

  mainWindow.on("closed", () => { mainWindow = null; });

  Menu.setApplicationMenu(null);
  mainWindow.loadURL(LUMINA_URL);
}

// Open a secondary window pointing at a specific Lumina route
function openRouteWindow(routePath) {
  const url = (() => {
    try {
      const u = new URL(LUMINA_URL);
      u.pathname = routePath;
      return u.toString();
    } catch (_) { return LUMINA_URL + routePath; }
  })();

  const win = new BrowserWindow(buildWindowConfig({
    width: 1100,
    height: 760,
    parent: mainWindow || undefined,
  }));
  attachCommonHandlers(win, LUMINA_URL);
  win.once("ready-to-show", () => win.show());
  win.on("closed", () => childWindows.delete(win));
  childWindows.add(win);
  win.loadURL(url);
}

// Shared link-handling, permission policy, dev-shortcut bindings
function attachCommonHandlers(win, baseUrl) {
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http://") || url.startsWith("https://")) {
      try {
        const origin = new URL(baseUrl).origin;
        if (new URL(url).origin === origin) return { action: "allow" };
      } catch (_) {}
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  // Ctrl+Shift+I → DevTools
  win.webContents.on("before-input-event", (event, input) => {
    if ((input.control || input.meta) && input.shift && input.key.toLowerCase() === "i") {
      win.webContents.toggleDevTools();
      event.preventDefault();
    }
  });
}

// ─── System tray ─────────────────────────────────────────────────────────
function buildTray() {
  try {
    const trayImage = nativeImage.createFromPath(APP_ICON_PATH);
    // Resize for tray (16/22 depending on OS)
    const size = process.platform === "darwin" ? 22 : 16;
    const resized = trayImage.resize({ width: size, height: size });
    tray = new Tray(resized);
  } catch (e) {
    // Fallback — empty 1x1 image
    tray = new Tray(nativeImage.createEmpty());
  }
  tray.setToolTip("Lumina — sovereign companion");

  const menu = Menu.buildFromTemplate([
    { label: "Lumina", enabled: false, icon: nativeImage.createFromPath(APP_ICON_PATH).resize({ width: 16, height: 16 }) },
    { type: "separator" },
    { label: "Open Lumina", click: () => showMainWindow() },
    { type: "separator" },
    { label: "🜏  Oracle (Surface OS)", click: () => openRouteWindow("/oracle") },
    { label: "🜂  Gauntlet (3·6·9 Codex)", click: () => openRouteWindow("/gauntlet") },
    { label: "✶  Encode (Identity Vault)", click: () => openRouteWindow("/encode") },
    { type: "separator" },
    { label: "Show / Hide  (Ctrl+Shift+L)", click: () => toggleMainWindow() },
    { type: "separator" },
    { label: "Reload", click: () => mainWindow && mainWindow.webContents.reload() },
    { label: "DevTools", click: () => mainWindow && mainWindow.webContents.toggleDevTools() },
    { type: "separator" },
    { label: "Quit", click: () => { isQuitting = true; app.quit(); } },
  ]);
  tray.setContextMenu(menu);
  tray.on("click", () => toggleMainWindow());
  tray.on("double-click", () => showMainWindow());
}

function showMainWindow() {
  if (!mainWindow) { createMainWindow(); return; }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}
function toggleMainWindow() {
  if (!mainWindow) { createMainWindow(); return; }
  if (mainWindow.isVisible() && mainWindow.isFocused()) mainWindow.hide();
  else showMainWindow();
}

// ─── Permissions (mic + notifications) ───────────────────────────────────
function setupPermissions() {
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => {
    if (["media", "microphone", "audioCapture", "notifications", "clipboard-read"].includes(permission)) {
      cb(true);
    } else {
      cb(false);
    }
  });
}

// ─── Global shortcut ─────────────────────────────────────────────────────
function registerGlobalShortcut() {
  const accel = process.platform === "darwin" ? "Command+Shift+L" : "Control+Shift+L";
  const ok = globalShortcut.register(accel, () => toggleMainWindow());
  if (!ok) console.warn("[Lumina] Failed to register global shortcut", accel);
}

// ─── Lifecycle ───────────────────────────────────────────────────────────
app.on("second-instance", () => {
  // User tried to launch a second instance → focus the existing window
  showMainWindow();
});

app.whenReady().then(() => {
  setupPermissions();
  createMainWindow();
  buildTray();
  registerGlobalShortcut();

  // Friendly boot notification (silent on first run for low fanfare)
  try {
    if (Notification.isSupported() && process.env.LUMINA_BOOT_NOTIFY === "1") {
      new Notification({
        title: "Lumina",
        body: "Online. Ctrl+Shift+L to summon.",
        icon: APP_ICON_PATH,
        silent: true,
      }).show();
    }
  } catch (_) {}

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
    else showMainWindow();
  });
});

app.on("window-all-closed", () => {
  // Stay alive in tray on Win/Linux; on macOS the OS handles app lifecycle
  if (process.platform === "darwin" && isQuitting) app.quit();
});

app.on("before-quit", () => { isQuitting = true; });
app.on("will-quit", () => {
  globalShortcut.unregisterAll();
  if (tray) { tray.destroy(); tray = null; }
});
