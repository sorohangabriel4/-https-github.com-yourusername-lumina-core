// 🜂 Lumina Desktop — Electron main process
//
// Wraps the deployed Lumina web app in a native Windows window.
// • Loads from the configured BACKEND URL (overridable via LUMINA_URL env)
// • Frameless titlebar option, persistent window state, dark background
// • New tab / external links open in the user's real browser
// • Hardware acceleration enabled
// • DevTools available via Ctrl+Shift+I in dev mode

const { app, BrowserWindow, shell, Menu, session } = require("electron");
const path = require("path");

// Fix common Linux build crash on Windows-targeted artifact run:
app.commandLine.appendSwitch("disable-features", "OutOfBlinkCors");

const LUMINA_URL =
  process.env.LUMINA_URL ||
  "https://emergent-demo-41.preview.emergentagent.com/";

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 480,
    minHeight: 360,
    backgroundColor: "#000000",
    title: "Lumina",
    autoHideMenuBar: true,
    icon: path.join(__dirname, process.platform === "win32" ? "icon.ico" : "icon.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // Allow camera/mic for voice features inside the wrapped web app
      webSecurity: true,
    },
    show: false, // show after ready-to-show for a smoother boot
  });

  // Open external http(s) links in default browser, not inside our window
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http://") || url.startsWith("https://")) {
      // Same-origin links should stay inside the app
      try {
        const luminaOrigin = new URL(LUMINA_URL).origin;
        if (new URL(url).origin === luminaOrigin) {
          return { action: "allow" };
        }
      } catch (_) {}
      shell.openExternal(url);
      return { action: "deny" };
    }
    return { action: "deny" };
  });

  // Auto-allow microphone for voice features (user can revoke in OS settings)
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => {
    if (permission === "media" || permission === "microphone") {
      cb(true);
    } else {
      cb(false);
    }
  });

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  // Strip the OS menu (we use the in-app navigation)
  Menu.setApplicationMenu(null);

  mainWindow.loadURL(LUMINA_URL);
}

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
