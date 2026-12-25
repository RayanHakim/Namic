import { contextBridge, ipcRenderer } from "electron";
import type {
  NamicAPI,
  MediaAction,
  VolumeAction,
  NotificationPayload,
  ScheduledNotification,
  IslandMode,
  QuickAction,
  LyricsRequest
} from "./types";

const namic: NamicAPI = {
  getAppInfo: () => ipcRenderer.invoke("app:get-info"),
  getSystemInfo: () => ipcRenderer.invoke("system:get-info"),

  getMediaState: () => ipcRenderer.invoke("media:get-state"),
  controlMedia: (action: MediaAction) => ipcRenderer.invoke("media:control", action),
  adjustVolume: (action: VolumeAction) => ipcRenderer.invoke("system:volume", action),

  getInstalledApps: () => ipcRenderer.invoke("apps:get-installed"),
  launchApp: (id: string) => ipcRenderer.invoke("apps:launch", id),

  showNotification: (payload: NotificationPayload) =>
    ipcRenderer.invoke("notification:show", payload),
  scheduleNotification: (payload: ScheduledNotification) =>
    ipcRenderer.invoke("notification:schedule", payload),
  cancelNotification: (id: string) =>
    ipcRenderer.invoke("notification:cancel", id),

  minimizeWindow: () => ipcRenderer.invoke("window:minimize"),
  maximizeWindow: () => ipcRenderer.invoke("window:maximize"),
  closeWindow: () => ipcRenderer.invoke("window:close"),

  openIsland: () => ipcRenderer.invoke("island:open"),
  closeIsland: () => ipcRenderer.invoke("island:close"),
  setIslandMode: (mode: IslandMode) => ipcRenderer.invoke("island:set-mode", mode),
  moveIslandBy: (deltaX: number, deltaY: number) => ipcRenderer.send("island:move-by", deltaX, deltaY),

  openMainWindow: (page?: string) => ipcRenderer.invoke("window:open-main", page),
  onNavigate: (callback: (page: string) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, page: string) => callback(page);
    ipcRenderer.on("namic:navigate", listener);
    return () => ipcRenderer.removeListener("namic:navigate", listener);
  },

  runQuickAction: (action: QuickAction) =>
    ipcRenderer.invoke("system:quick-action", action),
  getLyrics: (request: LyricsRequest) =>
    ipcRenderer.invoke("lyrics:get", request),

  openExternal: (url: string) => ipcRenderer.invoke("shell:open-external", url)
};

contextBridge.exposeInMainWorld("namic", namic);