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
  source?: string;
  kind?: string;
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

export interface LyricsRequest {
  title: string;
  artist: string;
  album?: string;
  duration?: number;
}

export interface LyricsRecord {
  trackName: string;
  artistName: string;
  albumName?: string;
  duration: number;
  instrumental: boolean;
  hasWordSync: boolean;
  plainLyrics: string | null;
  syncedLyrics: string | null;
}

export type MediaAction = "play" | "pause" | "toggle" | "next" | "previous";
export type VolumeAction = "up" | "down" | "mute";
export type IslandMode = "orb" | "expanded";
export type QuickAction = "wifi" | "airplane" | "location" | "screenshot";

export interface NamicAPI {
  getAppInfo: () => Promise<{ name: string; version: string; platform: string }>;
  getSystemInfo: () => Promise<SystemInfo>;
  getMediaState: () => Promise<MediaState>;
  controlMedia: (action: MediaAction) => Promise<MediaState>;
  adjustVolume: (action: VolumeAction) => Promise<boolean>;

  getInstalledApps: () => Promise<InstalledApp[]>;
  launchApp: (id: string) => Promise<boolean>;

  showNotification: (payload: NotificationPayload) => Promise<boolean>;
  scheduleNotification: (payload: ScheduledNotification) => Promise<boolean>;
  cancelNotification: (id: string) => Promise<boolean>;

  minimizeWindow: () => Promise<void>;
  maximizeWindow: () => Promise<boolean>;
  closeWindow: () => Promise<void>;

  openIsland: () => Promise<void>;
  closeIsland: () => Promise<void>;
  setIslandMode: (mode: IslandMode) => Promise<boolean>;
  moveIslandBy: (deltaX: number, deltaY: number) => void;

  openMainWindow: (page?: string) => Promise<boolean>;
  onNavigate: (callback: (page: string) => void) => () => void;

  runQuickAction: (action: QuickAction) => Promise<boolean>;
  getLyrics: (request: LyricsRequest) => Promise<LyricsRecord | null>;

  openExternal: (url: string) => Promise<boolean>;
}

declare global {
  interface Window {
    namic: NamicAPI;
  }
}

export {};