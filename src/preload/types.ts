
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

export interface NamicAPI {
  getAppInfo: () => Promise<{
    name: string;
    version: string;
    platform: string;
  }>;

  getSystemInfo: () => Promise<SystemInfo>;
  getMediaState: () => Promise<MediaState>;

  controlMedia: (
    action: "play" | "pause" | "toggle" | "next" | "previous"
  ) => Promise<MediaState>;

  minimizeWindow: () => Promise<void>;
  maximizeWindow: () => Promise<boolean>;
  closeWindow: () => Promise<void>;

  openIsland: () => Promise<void>;
  closeIsland: () => Promise<void>;
  openExternal: (url: string) => Promise<boolean>;
}

declare global {
  interface Window {
    namic: NamicAPI;
  }
}

export {};
