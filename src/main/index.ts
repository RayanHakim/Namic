import {
  app,
  BrowserWindow,
  ipcMain,
  shell,
  Notification,
  screen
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

let islandPosition: { x: number; y: number } | null = null;

const lyricsCache = new Map<
  string,
  { expiresAt: number; record: LyricsRecord | null }
>();

let lyricsRetryAfter = 0;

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

type LyricsRequest = {
  title: string;
  artist: string;
  album?: string;
  duration?: number;
};

type LyricsRecord = {
  trackName: string;
  artistName: string;
  albumName?: string;
  duration: number;
  instrumental: boolean;
  hasWordSync: boolean;
  plainLyrics: string | null;
  syncedLyrics: string | null;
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

  if (!["up", "down", "mute"].includes(action)) {
    throw new Error("Invalid volume action");
  }

  const script = `
$ErrorActionPreference = "Stop"

$source = @"
using System;
using System.Runtime.InteropServices;

[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6")]
[InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface INamicDeviceEnumerator {
    int EnumAudioEndpoints(int dataFlow, int stateMask, out IntPtr devices);
    int GetDefaultAudioEndpoint(int dataFlow, int role, out INamicAudioDevice endpoint);
}

[Guid("D666063F-1587-4E43-81F1-B948E807363F")]
[InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface INamicAudioDevice {
    int Activate(ref Guid iid, int clsContext, IntPtr activationParams,
        [MarshalAs(UnmanagedType.Interface)] out INamicEndpointVolume endpointVolume);
    int OpenPropertyStore(int access, out IntPtr properties);
    int GetId(out IntPtr id);
    int GetState(out int state);
}

[Guid("5CDF2C82-841E-4546-9722-0CF74078229A")]
[InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface INamicEndpointVolume {
    int RegisterControlChangeNotify(IntPtr notify);
    int UnregisterControlChangeNotify(IntPtr notify);
    int GetChannelCount(out uint count);
    int SetMasterVolumeLevel(float level, ref Guid eventContext);
    int SetMasterVolumeLevelScalar(float level, ref Guid eventContext);
    int GetMasterVolumeLevel(out float level);
    int GetMasterVolumeLevelScalar(out float level);
    int SetChannelVolumeLevel(uint channel, float level, ref Guid eventContext);
    int SetChannelVolumeLevelScalar(uint channel, float level, ref Guid eventContext);
    int GetChannelVolumeLevel(uint channel, out float level);
    int GetChannelVolumeLevelScalar(uint channel, out float level);
    int SetMute([MarshalAs(UnmanagedType.Bool)] bool mute, ref Guid eventContext);
    int GetMute([MarshalAs(UnmanagedType.Bool)] out bool mute);
    int GetVolumeStepInfo(out uint step, out uint stepCount);
    int VolumeStepUp(ref Guid eventContext);
    int VolumeStepDown(ref Guid eventContext);
    int QueryHardwareSupport(out uint mask);
    int GetVolumeRange(out float minimum, out float maximum, out float increment);
}

[ComImport]
[Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
public class INamicDeviceEnumeratorClass { }

public static class NamicCoreAudio {
    public static bool Adjust(string action) {
        INamicDeviceEnumerator enumerator = null;
        INamicAudioDevice device = null;
        INamicEndpointVolume volume = null;
        try {
            enumerator = (INamicDeviceEnumerator)new INamicDeviceEnumeratorClass();
            Marshal.ThrowExceptionForHR(enumerator.GetDefaultAudioEndpoint(0, 1, out device));
            Guid iid = typeof(INamicEndpointVolume).GUID;
            Marshal.ThrowExceptionForHR(device.Activate(ref iid, 23, IntPtr.Zero, out volume));
            Guid context = Guid.Empty;
            int result;
            if (action == "up") {
                result = volume.VolumeStepUp(ref context);
            } else if (action == "down") {
                result = volume.VolumeStepDown(ref context);
            } else if (action == "mute") {
                bool muted;
                Marshal.ThrowExceptionForHR(volume.GetMute(out muted));
                result = volume.SetMute(!muted, ref context);
            } else {
                throw new ArgumentException("Unsupported volume action");
            }
            Marshal.ThrowExceptionForHR(result);
            return true;
        } finally {
            if (volume != null) Marshal.ReleaseComObject(volume);
            if (device != null) Marshal.ReleaseComObject(device);
            if (enumerator != null) Marshal.ReleaseComObject(enumerator);
        }
    }
}
"@

Add-Type -TypeDefinition $source
[NamicCoreAudio]::Adjust("${action}") | Out-Null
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
// LRCLIB TRACK LYRICS
// ======================================================

async function getTrackLyrics(
  request: LyricsRequest
): Promise<LyricsRecord | null> {
  const title = String(request?.title ?? "").trim().slice(0, 200);
  const artist = String(request?.artist ?? "").trim().slice(0, 200);
  const album = String(request?.album ?? "").trim().slice(0, 200);
  const duration = Number(request?.duration) || 0;

  if (!title || !artist) return null;

  const cacheKey = [
    title.toLocaleLowerCase(),
    artist.toLocaleLowerCase(),
    album.toLocaleLowerCase(),
    duration > 0 ? String(Math.round(duration)) : "0"
  ].join("|");

  const cached = lyricsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.record;
  }

  if (Date.now() < lyricsRetryAfter) {
    return null;
  }

  const params = new URLSearchParams({
    track_name: title,
    artist_name: artist
  });

  if (album) params.set("album_name", album);
  if (duration > 0 && duration <= 3600) {
    params.set("duration", String(Math.round(duration)));
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(
      `https://lrclib.net/api/get?${params.toString()}`,
      {
        method: "GET",
        headers: {
          "Accept": "application/json",
          "User-Agent": "NAMIC/1.0.0 (https://github.com/RayanHakim/Namic)"
        },
        signal: controller.signal
      }
    );

    if (response.status === 429) {
      const retrySeconds = Number(response.headers.get("Retry-After")) || 30;
      lyricsRetryAfter = Date.now() + Math.max(1, Math.min(300, retrySeconds)) * 1000;
      return null;
    }

    if (response.status === 404) {
      lyricsCache.set(cacheKey, {
        expiresAt: Date.now() + 4 * 60 * 60 * 1000,
        record: null
      });
      return null;
    }

    if (!response.ok) return null;

    const payload = await response.json() as Partial<LyricsRecord>;

    const record: LyricsRecord = {
      trackName: String(payload.trackName || title),
      artistName: String(payload.artistName || artist),
      albumName: String(payload.albumName || album),
      duration: Number(payload.duration) || duration,
      instrumental: Boolean(payload.instrumental),
      hasWordSync: Boolean(payload.hasWordSync),
      plainLyrics: typeof payload.plainLyrics === "string" ? payload.plainLyrics : null,
      syncedLyrics: typeof payload.syncedLyrics === "string" ? payload.syncedLyrics : null
    };

    lyricsCache.set(cacheKey, {
      expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
      record
    });

    return record;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
// ======================================================
// WINDOW MANAGEMENT
// ======================================================

function createWindow(island = false): BrowserWindow {
  const workArea = screen.getPrimaryDisplay().workArea;
  const islandX = islandPosition?.x ??
    Math.max(workArea.x + 8, workArea.x + workArea.width - 104);
  const islandY = islandPosition?.y ?? workArea.y + 90;

  const win = new BrowserWindow({
    x: island ? islandX : undefined,
    y: island ? islandY : undefined,

    width: island ? 92 : 1440,
    height: island ? 112 : 900,

    minWidth: island ? 76 : 1050,
    minHeight: island ? 100 : 680,

    maxWidth: island ? 440 : undefined,
    maxHeight: island ? 680 : undefined,

    frame: !island,
    transparent: island,

    backgroundColor: island
      ? "#00000000"
      : "#090D1B",

    title: island ? "NAMIC Island" : "NAMIC",

    center: !island,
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

  islandWindow.on("move", () => {
    if (islandWindow && !islandWindow.isDestroyed()) {
      const [x, y] = islandWindow.getPosition();
      islandPosition = { x, y };
    }
  });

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

ipcMain.handle(
  "island:set-mode",
  (_event, mode: string) => {
    if (!islandWindow || islandWindow.isDestroyed()) return false;
    if (mode !== "orb" && mode !== "expanded") return false;

    const bounds = islandWindow.getBounds();
    const workArea = screen.getDisplayMatching(bounds).workArea;
    const width = mode === "expanded" ? 420 : 92;
    const height = mode === "expanded" ? 650 : 112;

    const x = Math.max(
      workArea.x,
      Math.min(bounds.x, workArea.x + workArea.width - width)
    );
    const y = Math.max(
      workArea.y,
      Math.min(bounds.y, workArea.y + workArea.height - height)
    );

    islandWindow.setBounds({ x, y, width, height }, false);
    islandPosition = { x, y };
    return true;
  }
);

ipcMain.on(
  "island:move-by",
  (event, rawDeltaX: unknown, rawDeltaY: unknown) => {
    if (!islandWindow || islandWindow.isDestroyed()) return;
    if (event.sender !== islandWindow.webContents) return;

    const deltaX = Number(rawDeltaX);
    const deltaY = Number(rawDeltaY);
    if (!Number.isFinite(deltaX) || !Number.isFinite(deltaY)) return;
    if (Math.abs(deltaX) > 250 || Math.abs(deltaY) > 250) return;

    const [currentX, currentY] = islandWindow.getPosition();
    const [width, height] = islandWindow.getSize();
    const targetX = Math.round(currentX + deltaX);
    const targetY = Math.round(currentY + deltaY);
    const workArea = screen.getDisplayNearestPoint({ x: targetX, y: targetY }).workArea;

    const nextX = Math.max(
      workArea.x,
      Math.min(targetX, workArea.x + workArea.width - width)
    );
    const nextY = Math.max(
      workArea.y,
      Math.min(targetY, workArea.y + workArea.height - height)
    );

    islandWindow.setPosition(nextX, nextY, false);
    islandPosition = { x: nextX, y: nextY };
  }
);
ipcMain.handle(
  "system:quick-action",
  async (_event, action: string) => {
    if (process.platform !== "win32") return false;

    if (action === "screenshot") {
      await shell.openExternal("ms-screenclip:");
      return true;
    }

    const destinations: Record<string, string> = {
      wifi: "ms-settings:network-wifi",
      airplane: "ms-settings:network-airplanemode",
      location: "ms-settings:privacy-location"
    };

    const destination = destinations[action];
    if (!destination) return false;

    await shell.openExternal(destination);
    return true;
  }
);

ipcMain.handle(
  "lyrics:get",
  async (_event, request: LyricsRequest) => getTrackLyrics(request)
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
