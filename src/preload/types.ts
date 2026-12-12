export interface MediaState {
  available: boolean;
  title: string;
  artist: string;
  album?: string;
  source: string;
  status: string;
  position: number;
  duration: number;
  message?: string;
}

export interface SystemInfo {
  hostname: string;
  platform: string;
  release: string;
  arch: string;
  uptime: number;
  totalMemory: number;
  freeMemory: number;
  usedMemory: number;
  memoryPercent: number;
  cpuUsage: number;
  cpus: number;
  cpuModel: string;
}

export interface InstalledApp {
  id: string;
  name: string;
  target?: string;
  path?: string;
  appId?: string;
  source?: "shortcut" | "uwp";
  kind?: "shortcut" | "uwp";
}

export interface NotificationPayload {
  title?: string;
  body?: string;
}

export interface ScheduledNotification {
  id: string;
  title: string;
  body: string;
  timestamp: number;
}

export type MediaAction =
  | "play"
  | "pause"
  | "toggle"
  | "next"
  | "previous";

export type VolumeAction = "up" | "down" | "mute";

export interface NamicAPI {
  getAppInfo: () => Promise<{
    name: string;
    version: string;
    platform: string;
  }>;

  getSystemInfo: () => Promise<SystemInfo>;
  getMediaState: () => Promise<MediaState>;
  controlMedia: (action: MediaAction) => Promise<MediaState>;
  adjustVolume: (action: VolumeAction) => Promise<boolean>;
  getInstalledApps: () => Promise<InstalledApp[]>;
  launchApp: (id: string) => Promise<boolean>;

  showNotification: (
    payload: NotificationPayload
  ) => Promise<boolean>;

  scheduleNotification: (
    payload: ScheduledNotification
  ) => Promise<boolean>;

  cancelNotification: (id: string) => Promise<boolean>;

  minimizeWindow: () => Promise<void>;
  maximizeWindow: () => Promise<boolean>;
  closeWindow: () => Promise<void>;

  openIsland: () => Promise<void>;
  closeIsland: () => Promise<void>;

  openMainWindow: (page?: string) => Promise<boolean>;
  onNavigate: (callback: (page: string) => void) => () => void;

  openExternal: (url: string) => Promise<boolean>;
}

declare global {
  interface Window {
    namic: NamicAPI;
  }
}

export {};