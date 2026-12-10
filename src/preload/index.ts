
import { contextBridge, ipcRenderer } from "electron";

const namic = {
  getAppInfo: () => ipcRenderer.invoke("app:get-info"),
  getSystemInfo: () => ipcRenderer.invoke("system:get-info"),

  getMediaState: () => ipcRenderer.invoke("media:get-state"),
  controlMedia: (action: "play" | "pause" | "toggle" | "next" | "previous") =>
    ipcRenderer.invoke("media:control", action),

  minimizeWindow: () => ipcRenderer.invoke("window:minimize"),
  maximizeWindow: () => ipcRenderer.invoke("window:maximize"),
  closeWindow: () => ipcRenderer.invoke("window:close"),

  openIsland: () => ipcRenderer.invoke("island:open"),
  closeIsland: () => ipcRenderer.invoke("island:close"),

  openExternal: (url: string) =>
    ipcRenderer.invoke("shell:open-external", url)
};

contextBridge.exposeInMainWorld("namic", namic);
