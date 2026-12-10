
import { app, BrowserWindow, ipcMain, shell } from "electron";
import { join } from "path";
import os from "os";
import { execFile } from "child_process";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

let mainWindow: BrowserWindow | null = null;
let islandWindow: BrowserWindow | null = null;

let previousCpu = os.cpus();

function createWindow(island = false) {
  const win = new BrowserWindow({
    width: island ? 390 : 1440,
    height: island ? 100 : 900,
    minWidth: island ? 300 : 1050,
    minHeight: island ? 75 : 680,
    maxWidth: island ? 650 : undefined,
    maxHeight: island ? 500 : undefined,
    frame: !island,
    transparent: island,
    backgroundColor: island ? "#00000000" : "#090D1B",
    title: island ? "NAMIC Island" : "NAMIC",
    center: true,
    show: false,
    resizable: !island,
    alwaysOnTop: island,
    skipTaskbar: island,
    hasShadow: !island,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  win.once("ready-to-show", () => win.show());

  if (process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(
      island
        ? `${process.env.ELECTRON_RENDERER_URL}#island`
        : process.env.ELECTRON_RENDERER_URL
    );
  } else {
    win.loadFile(
      join(__dirname, "../renderer/index.html"),
      island ? { hash: "island" } : undefined
    );
  }

  return win;
}

function createMainWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.focus();
    return;
  }

  mainWindow = createWindow(false);
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

function createIslandWindow() {
  if (islandWindow && !islandWindow.isDestroyed()) {
    islandWindow.show();
    islandWindow.focus();
    return;
  }

  islandWindow = createWindow(true);
  islandWindow.on("closed", () => {
    islandWindow = null;
  });
}

// ======================================================
// WINDOWS MEDIA SESSION
// Uses Windows GlobalSystemMediaTransportControls
// ======================================================

async function runMediaPowerShell(action: string) {
  if (process.platform !== "win32") {
    return { available: false, message: "Windows only" };
  }

  const safeActions = [
    "state",
    "play",
    "pause",
    "toggle",
    "next",
    "previous"
  ];

  if (!safeActions.includes(action)) {
    throw new Error("Invalid media action");
  }

  const script = `
$ErrorActionPreference = "Stop"

Add-Type -AssemblyName System.Runtime.WindowsRuntime

function Await-WinRT($operation, $resultType) {
  $methods = [System.WindowsRuntimeSystemExtensions].GetMethods()
  $method = $methods | Where-Object {
    $_.Name -eq "AsTask" -and
    $_.IsGenericMethod -and
    $_.GetParameters().Count -eq 1
  } | Select-Object -First 1

  $generic = $method.MakeGenericMethod($resultType)
  $task = $generic.Invoke($null, @($operation))
  $task.Wait()
  return $task.Result
}

$managerType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]
$mediaType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties]

$manager = Await-WinRT ($managerType::RequestAsync()) $managerType
$session = $manager.GetCurrentSession()

if ($null -eq $session) {
  @{
    available = $false
    title = ""
    artist = ""
    source = ""
    status = "No media session"
    position = 0
    duration = 0
  } | ConvertTo-Json -Compress
  exit
}

switch ("${action}") {
  "play" {
    $session.TryPlayAsync().AsTask().Wait()
  }
  "pause" {
    $session.TryPauseAsync().AsTask().Wait()
  }
  "toggle" {
    $session.TryTogglePlayPauseAsync().AsTask().Wait()
  }
  "next" {
    $session.TrySkipNextAsync().AsTask().Wait()
  }
  "previous" {
    $session.TrySkipPreviousAsync().AsTask().Wait()
  }
}

$properties = Await-WinRT ($session.TryGetMediaPropertiesAsync()) $mediaType
$playback = $session.GetPlaybackInfo()
$timeline = $session.GetTimelineProperties()

@{
  available = $true
  title = $properties.Title
  artist = $properties.Artist
  album = $properties.AlbumTitle
  source = $session.SourceAppUserModelId
  status = $playback.PlaybackStatus.ToString()
  position = [Math]::Max(0, $timeline.Position.TotalSeconds)
  duration = [Math]::Max(0, ($timeline.EndTime - $timeline.StartTime).TotalSeconds)
} | ConvertTo-Json -Compress
`;

  const encoded = Buffer.from(script, "utf16le").toString("base64");

  try {
    const { stdout } = await execFileAsync(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-EncodedCommand",
        encoded
      ],
      { timeout: 10000, windowsHide: true, maxBuffer: 1024 * 1024 }
    );

    const lines = stdout.trim().split(/\r?\n/);
    return JSON.parse(lines[lines.length - 1]);
  } catch (error) {
    console.error("NAMIC media error:", error);
    return {
      available: false,
      title: "",
      artist: "",
      source: "",
      status: "Media unavailable",
      position: 0,
      duration: 0,
      message: error instanceof Error ? error.message : "Unknown error"
    };
  }
}

// ======================================================
// SYSTEM INFORMATION
// ======================================================

function getCpuUsage() {
  const current = os.cpus();

  let idleDiff = 0;
  let totalDiff = 0;

  current.forEach((cpu, index) => {
    const old = previousCpu[index];
    if (!old) return;

    const oldTotal = Object.values(old.times).reduce((a, b) => a + b, 0);
    const newTotal = Object.values(cpu.times).reduce((a, b) => a + b, 0);

    idleDiff += cpu.times.idle - old.times.idle;
    totalDiff += newTotal - oldTotal;
  });

  previousCpu = current;

  if (totalDiff <= 0) return 0;

  return Math.round((1 - idleDiff / totalDiff) * 100);
}

function getSystemInfo() {
  const totalMemory = os.totalmem();
  const freeMemory = os.freemem();

  return {
    hostname: os.hostname(),
    platform: os.platform(),
    release: os.release(),
    arch: os.arch(),
    uptime: os.uptime(),
    totalMemory,
    freeMemory,
    usedMemory: totalMemory - freeMemory,
    memoryPercent: Math.round(
      ((totalMemory - freeMemory) / totalMemory) * 100
    ),
    cpuUsage: getCpuUsage(),
    cpus: os.cpus().length,
    cpuModel: os.cpus()[0]?.model ?? "Unknown"
  };
}

// ======================================================
// IPC
// ======================================================

ipcMain.handle("system:get-info", () => getSystemInfo());

ipcMain.handle("app:get-info", () => ({
  name: "NAMIC",
  version: app.getVersion(),
  platform: process.platform
}));

ipcMain.handle("media:get-state", () => runMediaPowerShell("state"));

ipcMain.handle("media:control", (_event, action: string) =>
  runMediaPowerShell(action)
);

ipcMain.handle("window:minimize", (event) => {
  BrowserWindow.fromWebContents(event.sender)?.minimize();
});

ipcMain.handle("window:maximize", (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return false;

  if (win.isMaximized()) {
    win.unmaximize();
    return false;
  }

  win.maximize();
  return true;
});

ipcMain.handle("window:close", (event) => {
  BrowserWindow.fromWebContents(event.sender)?.close();
});

ipcMain.handle("island:open", () => createIslandWindow());

ipcMain.handle("island:close", () => islandWindow?.close());

ipcMain.handle("shell:open-external", async (_event, url: string) => {
  const parsed = new URL(url);

  if (!["https:", "http:"].includes(parsed.protocol)) {
    throw new Error("Only HTTP and HTTPS URLs are allowed");
  }

  await shell.openExternal(url);
  return true;
});

app.whenReady().then(() => {
  createMainWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
