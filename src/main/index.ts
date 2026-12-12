import {
  app,
  BrowserWindow,
  ipcMain,
  shell,
  Notification
} from "electron";

import { join, basename, extname } from "path";
import { readdir } from "fs/promises";
import os from "os";
import { execFile } from "child_process";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

let mainWindow: BrowserWindow | null = null;
let islandWindow: BrowserWindow | null = null;

let previousCpu = os.cpus();

type InstalledApp = {
  id: string;
  name: string;
  target: string;
  kind: "shortcut" | "uwp";
};

type ScheduledNotification = {
  id: string;
  title: string;
  body: string;
  timestamp: number;
};

type MediaState = {
  available: boolean;
  title: string;
  artist: string;
  album?: string;
  source: string;
  status: string;
  position: number;
  duration: number;
  message?: string;
};

const installedApps = new Map<string, InstalledApp>();

const scheduledNotifications = new Map<
  string,
  {
    notification: ScheduledNotification;
    timer: NodeJS.Timeout | null;
  }
>();

const MAX_TIMEOUT = 2147483647;

// ======================================================
// POWERSHELL HELPER
// ======================================================

async function runPowerShell(script: string): Promise<string> {
  const result = await execFileAsync(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-ExecutionPolicy",
      "Bypass",
      "-Command",
      script
    ],
    {
      windowsHide: true,
      timeout: 20000,
      maxBuffer: 10 * 1024 * 1024
    }
  );

  return result.stdout.trim();
}

// ======================================================
// SYSTEM INFORMATION
// ======================================================

function getCpuUsage(): number {
  const current = os.cpus();

  let idleDifference = 0;
  let totalDifference = 0;

  for (let i = 0; i < current.length; i++) {
    const previous = previousCpu[i];

    if (!previous) continue;

    const previousTimes = previous.times;
    const currentTimes = current[i].times;

    const previousTotal =
      previousTimes.user +
      previousTimes.nice +
      previousTimes.sys +
      previousTimes.idle +
      previousTimes.irq;

    const currentTotal =
      currentTimes.user +
      currentTimes.nice +
      currentTimes.sys +
      currentTimes.idle +
      currentTimes.irq;

    idleDifference += currentTimes.idle - previousTimes.idle;
    totalDifference += currentTotal - previousTotal;
  }

  previousCpu = current;

  if (totalDifference <= 0) return 0;

  return Math.max(
    0,
    Math.min(
      100,
      Math.round(
        (1 - idleDifference / totalDifference) * 100
      )
    )
  );
}

function getSystemInfo() {
  const totalMemory = os.totalmem();
  const freeMemory = os.freemem();
  const usedMemory = totalMemory - freeMemory;

  return {
    hostname: os.hostname(),
    platform: os.platform(),
    release: os.release(),
    arch: os.arch(),
    uptime: os.uptime(),
    totalMemory,
    freeMemory,
    usedMemory,
    memoryPercent: Math.round(
      (usedMemory / totalMemory) * 100
    ),
    cpuUsage: getCpuUsage(),
    cpus: os.cpus().length,
    cpuModel: os.cpus()[0]?.model || "Unknown CPU"
  };
}

// ======================================================
// WINDOWS MEDIA SESSION
// ======================================================

const EMPTY_MEDIA: MediaState = {
  available: false,
  title: "",
  artist: "",
  album: "",
  source: "",
  status: "Idle",
  position: 0,
  duration: 0
};

async function runMediaPowerShell(
  action: string
): Promise<MediaState> {
  if (process.platform !== "win32") {
    return {
      ...EMPTY_MEDIA,
      status: "Unsupported platform",
      message: "Windows only"
    };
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

try {
    Add-Type -AssemblyName System.Runtime.WindowsRuntime

    function Await-WinRT($operation, $resultType) {
        $methods = [System.WindowsRuntimeSystemExtensions].GetMethods()

        $method = $methods | Where-Object {
            $_.Name -eq "AsTask" -and
            $_.IsGenericMethod -and
            $_.GetParameters().Count -eq 1
        } | Select-Object -First 1

        if (-not $method) {
            throw "Windows Runtime async method unavailable"
        }

        $generic = $method.MakeGenericMethod($resultType)
        $task = $generic.Invoke($null, @($operation))
        $task.Wait()

        return $task.Result
    }

    $managerType = [type]::GetType(
        "Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime"
    )

    $propertiesType = [type]::GetType(
        "Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType=WindowsRuntime"
    )

    if (-not $managerType -or -not $propertiesType) {
        throw "Windows Media Session API could not be loaded"
    }

    $managerOperation = $managerType::RequestAsync()
    $manager = Await-WinRT $managerOperation $managerType

    $sessions = $manager.GetSessions()

    if (-not $sessions -or $sessions.Count -eq 0) {
        @{
            available = $false
            title = ""
            artist = ""
            album = ""
            source = ""
            status = "Idle"
            position = 0
            duration = 0
        } | ConvertTo-Json -Compress
        exit
    }

    $session = $null

    foreach ($item in $sessions) {
        if ($item.GetPlaybackInfo().PlaybackStatus.ToString() -eq "Playing") {
            $session = $item
            break
        }
    }

    if (-not $session) {
        $session = $sessions[0]
    }

    $playback = $session.GetPlaybackInfo()
    $status = $playback.PlaybackStatus.ToString()

    if ("${action}" -ne "state") {
        switch ("${action}") {
            "play" {
                $operation = $session.TryPlayAsync()
                Await-WinRT $operation ([bool]) | Out-Null
            }
            "pause" {
                $operation = $session.TryPauseAsync()
                Await-WinRT $operation ([bool]) | Out-Null
            }
            "toggle" {
                if ($status -eq "Playing") {
                    $operation = $session.TryPauseAsync()
                } else {
                    $operation = $session.TryPlayAsync()
                }
                Await-WinRT $operation ([bool]) | Out-Null
            }
            "next" {
                $operation = $session.TrySkipNextAsync()
                Await-WinRT $operation ([bool]) | Out-Null
            }
            "previous" {
                $operation = $session.TrySkipPreviousAsync()
                Await-WinRT $operation ([bool]) | Out-Null
            }
        }
    }

    $mediaOperation = $session.TryGetMediaPropertiesAsync()
    $media = Await-WinRT $mediaOperation $propertiesType

    $timeline = $session.GetTimelineProperties()

    $position = 0
    $duration = 0

    if ($timeline) {
        $position = [Math]::Max(
            0,
            $timeline.Position.TotalSeconds
        )

        $duration = [Math]::Max(
            0,
            $timeline.EndTime.TotalSeconds
        )
    }

    @{
        available = $true
        title = [string]$media.Title
        artist = [string]$media.Artist
        album = [string]$media.AlbumTitle
        source = [string]$session.SourceAppUserModelId
        status = [string]$session.GetPlaybackInfo().PlaybackStatus
        position = [double]$position
        duration = [double]$duration
    } | ConvertTo-Json -Compress
}
catch {
    @{
        available = $false
        title = ""
        artist = ""
        album = ""
        source = ""
        status = "Unavailable"
        position = 0
        duration = 0
        message = $_.Exception.Message
    } | ConvertTo-Json -Compress
}
`;

  try {
    const output = await runPowerShell(script);
    const parsed = JSON.parse(output);

    return {
      ...EMPTY_MEDIA,
      ...parsed
    } as MediaState;
  } catch (error) {
    return {
      ...EMPTY_MEDIA,
      status: "Unavailable",
      message:
        error instanceof Error
          ? error.message
          : "Media session unavailable"
    };
  }
}

// ======================================================
// WINDOWS MASTER VOLUME
// ======================================================

async function adjustSystemVolume(
  action: string
): Promise<boolean> {
  if (process.platform !== "win32") return false;

  const keys: Record<string, number> = {
    up: 0xAF,
    down: 0xAE,
    mute: 0xAD
  };

  const key = keys[action];

  if (!key) {
    throw new Error("Invalid volume action");
  }

  const script = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

public static class NamicVolumeKeys {
    [DllImport("user32.dll", SetLastError = true)]
    public static extern void keybd_event(
        byte bVk,
        byte bScan,
        uint dwFlags,
        UIntPtr dwExtraInfo
    );
}
"@

[NamicVolumeKeys]::keybd_event([byte]${key}, 0, 0, [UIntPtr]::Zero)
Start-Sleep -Milliseconds 35
[NamicVolumeKeys]::keybd_event([byte]${key}, 0, 2, [UIntPtr]::Zero)
Write-Output "OK"
`;

  await runPowerShell(script);
  return true;
}
// ======================================================
// WINDOWS APPLICATION LAUNCHER
// ======================================================

async function findFiles(
  directory: string,
  depth = 0
): Promise<string[]> {
  if (depth > 5) return [];

  try {
    const entries = await readdir(directory, {
      withFileTypes: true
    });

    const results: string[] = [];

    for (const entry of entries) {
      const fullPath = join(directory, entry.name);

      if (
        entry.isFile() &&
        extname(entry.name).toLowerCase() === ".lnk"
      ) {
        results.push(fullPath);
      }

      if (entry.isDirectory()) {
        const nested = await findFiles(
          fullPath,
          depth + 1
        );

        results.push(...nested);
      }
    }

    return results;
  } catch {
    return [];
  }
}

async function getInstalledApps(): Promise<InstalledApp[]> {
  installedApps.clear();

  if (process.platform !== "win32") {
    return [];
  }

  const startMenuPaths = [
    join(
      process.env.APPDATA || "",
      "Microsoft",
      "Windows",
      "Start Menu",
      "Programs"
    ),
    join(
      process.env.ProgramData || "",
      "Microsoft",
      "Windows",
      "Start Menu",
      "Programs"
    )
  ];

  const shortcuts: InstalledApp[] = [];

  for (const directory of startMenuPaths) {
    const files = await findFiles(directory);

    for (const file of files) {
      const name = basename(file, ".lnk");

      if (!name || name.startsWith("Uninstall")) {
        continue;
      }

      shortcuts.push({
        id: `shortcut:${file}`,
        name,
        target: file,
        kind: "shortcut"
      });
    }
  }

  const uwpScript = `
$ErrorActionPreference = "SilentlyContinue"
Get-StartApps |
    Where-Object { $_.Name -and $_.AppID } |
    Select-Object Name, AppID |
    ConvertTo-Json -Compress
`;

  let uwpApps: InstalledApp[] = [];

  try {
    const output = await runPowerShell(uwpScript);

    if (output) {
      const parsed = JSON.parse(output);
      const rows = Array.isArray(parsed) ? parsed : [parsed];

      uwpApps = rows.map((item: any) => ({
        id: `uwp:${item.AppID}`,
        name: String(item.Name),
        target: String(item.AppID),
        kind: "uwp" as const
      }));
    }
  } catch (error) {
    console.warn("UWP application discovery failed:", error);
  }

  const combined = [...shortcuts, ...uwpApps];

  const unique = new Map<string, InstalledApp>();

  for (const item of combined) {
    const key = item.name.toLowerCase();

    if (!unique.has(key)) {
      unique.set(key, item);
      installedApps.set(item.id, item);
    }
  }

  return Array.from(unique.values()).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
}

async function launchInstalledApp(
  id: string
): Promise<boolean> {
  const item = installedApps.get(id);

  if (!item) {
    throw new Error(
      "Application tidak ditemukan. Muat ulang daftar aplikasi."
    );
  }

  if (item.kind === "shortcut") {
    const result = await shell.openPath(item.target);

    if (result) {
      throw new Error(result);
    }

    return true;
  }

  if (item.kind === "uwp") {
    const safeAppId = item.target.replace(/'/g, "''");

    const script = `
Start-Process explorer.exe -ArgumentList 'shell:AppsFolder\\${safeAppId}'
`;

    await runPowerShell(script);
    return true;
  }

  return false;
}

// ======================================================
// NOTIFICATIONS
// ======================================================

function showNativeNotification(
  title: string,
  body: string
): boolean {
  if (!Notification.isSupported()) {
    return false;
  }

  const notification = new Notification({
    title: String(title).slice(0, 200),
    body: String(body).slice(0, 1000),
    silent: false
  });

  notification.show();
  return true;
}

function cancelScheduledNotification(
  id: string
): boolean {
  const item = scheduledNotifications.get(id);

  if (!item) return false;

  if (item.timer) {
    clearTimeout(item.timer);
  }

  scheduledNotifications.delete(id);

  return true;
}

function scheduleNotification(
  notification: ScheduledNotification
): boolean {
  if (
    !notification.id ||
    !notification.title ||
    !Number.isFinite(notification.timestamp)
  ) {
    return false;
  }

  cancelScheduledNotification(notification.id);

  const item = {
    notification,
    timer: null as NodeJS.Timeout | null
  };

  scheduledNotifications.set(notification.id, item);

  const scheduleNext = () => {
    const remaining =
      notification.timestamp - Date.now();

    if (remaining <= 0) {
      showNativeNotification(
        notification.title,
        notification.body
      );

      scheduledNotifications.delete(notification.id);
      return;
    }

    item.timer = setTimeout(
      scheduleNext,
      Math.min(remaining, MAX_TIMEOUT)
    );
  };

  scheduleNext();

  return true;
}

// ======================================================
// WINDOW MANAGEMENT
// ======================================================

function createWindow(island = false): BrowserWindow {
  const win = new BrowserWindow({
    width: island ? 760 : 1440,
    height: island ? 112 : 900,

    minWidth: island ? 680 : 1050,
    minHeight: island ? 95 : 680,

    maxWidth: island ? 760 : undefined,
    maxHeight: island ? 180 : undefined,

    frame: !island,
    transparent: island,

    backgroundColor: island
      ? "#00000000"
      : "#090D1B",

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

  win.once("ready-to-show", () => {
    win.show();
  });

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
// IPC HANDLERS
// ======================================================

ipcMain.handle("app:get-info", () => ({
  name: app.getName(),
  version: app.getVersion(),
  platform: process.platform
}));

ipcMain.handle("system:get-info", () => {
  return getSystemInfo();
});

ipcMain.handle("media:get-state", async () => {
  return runMediaPowerShell("state");
});

ipcMain.handle(
  "media:control",
  async (_event, action: string) => {
    return runMediaPowerShell(action);
  }
);

ipcMain.handle(
  "system:volume",
  async (_event, action: string) => {
    return adjustSystemVolume(action);
  }
);

ipcMain.handle("apps:get-installed", async () => {
  return getInstalledApps();
});

ipcMain.handle(
  "apps:launch",
  async (_event, id: string) => {
    return launchInstalledApp(id);
  }
);

ipcMain.handle(
  "notification:show",
  async (_event, payload: {
    title?: string;
    body?: string;
  }) => {
    return showNativeNotification(
      payload?.title || "NAMIC",
      payload?.body || ""
    );
  }
);

ipcMain.handle(
  "notification:schedule",
  async (_event, payload: ScheduledNotification) => {
    return scheduleNotification(payload);
  }
);

ipcMain.handle(
  "notification:cancel",
  (_event, id: string) => {
    return cancelScheduledNotification(id);
  }
);

// Window controls

ipcMain.handle("window:minimize", (event) => {
  BrowserWindow
    .fromWebContents(event.sender)
    ?.minimize();
});

ipcMain.handle("window:maximize", (event) => {
  const win = BrowserWindow.fromWebContents(
    event.sender
  );

  if (!win) return false;

  if (win.isMaximized()) {
    win.unmaximize();
    return false;
  }

  win.maximize();
  return true;
});

ipcMain.handle("window:close", (event) => {
  BrowserWindow
    .fromWebContents(event.sender)
    ?.close();
});
// Open or focus the main NAMIC window, optionally navigating to a page.
ipcMain.handle(
  "window:open-main",
  async (_event, page?: string) => {
    createMainWindow();

    const target = mainWindow;
    if (!target || target.isDestroyed()) return false;

    if (target.isMinimized()) {
      target.restore();
    }

    target.show();
    target.focus();

    const allowedPages = [
      "Overview",
      "Music Center",
      "Calculator",
      "Weather",
      "Productivity",
      "Calendar",
      "App Launcher",
      "Web Hub",
      "System Monitor",
      "Settings"
    ];

    if (page && allowedPages.includes(page)) {
      const navigate = () => {
        if (!target.isDestroyed()) {
          target.webContents.send("namic:navigate", page);
        }
      };

      if (target.webContents.isLoading()) {
        target.webContents.once("did-finish-load", navigate);
      } else {
        navigate();
      }
    }

    return true;
  }
);


// Floating Island

ipcMain.handle(
  "island:open",
  () => createIslandWindow()
);

ipcMain.handle(
  "island:close",
  () => islandWindow?.close()
);

// External links

ipcMain.handle(
  "shell:open-external",
  async (_event, url: string) => {
    const parsed = new URL(url);

    if (
      !["https:", "http:"].includes(parsed.protocol)
    ) {
      throw new Error(
        "Only HTTP and HTTPS URLs are allowed"
      );
    }

    await shell.openExternal(url);

    return true;
  }
);

// ======================================================
// APPLICATION LIFECYCLE
// ======================================================

app.whenReady().then(() => {
  createMainWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", () => {
  for (const item of scheduledNotifications.values()) {
    if (item.timer) {
      clearTimeout(item.timer);
    }
  }

  scheduledNotifications.clear();
});
