import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { CalculatorPage, WeatherPage } from "./components/UtilityPages";
import {
  Activity, AppWindow, Bell, CalendarDays, Check, ChevronRight,
  CirclePause, CirclePlay, Clock3, Cpu, ExternalLink, Globe,
  HardDrive, Home, LayoutDashboard, ListTodo, Maximize2,
  MemoryStick, Minimize2, Monitor, Music2, Pause, Play,
  Plus, Radio, Search, Settings, SkipBack, SkipForward,
  Smartphone, Sparkles, Timer, Trash2, Volume2, VolumeX, X,
  Youtube, StickyNote, Zap, Headphones, RotateCcw, Pencil,
  CalendarPlus, AlarmClock, Palette, Pin, PinOff, Save,
  RefreshCw, Square, Watch, ChevronLeft, Clock, Sunrise,
  Sunset, Moon, Laptop, FolderOpen, CloudSun, Calculator, FileText, Volume1,
  Wifi, Plane, MapPin, Camera, ChevronDown
} from "lucide-react";

type Page =
  | "Overview"
  | "Music Center"
  | "App Launcher"
  | "Web Hub"
  | "System Monitor"
  | "Productivity"
  | "Calendar"
  | "Settings"
  | "Calculator"
  | "Weather";

type Task = {
  id: string;
  text: string;
  done: boolean;
  deadline: string;
  reminder: number;
  notified?: boolean;
};

type Note = {
  id: string;
  title: string;
  body: string;
  color: string;
  pinned: boolean;
  updated: number;
};

type CalendarEvent = {
  id: string;
  title: string;
  date: string;
  start: string;
  end: string;
  color: string;
  reminder: number;
};

type InstalledApp = {
  id: string;
  name: string;
  source?: string;
  path?: string;
  appId?: string;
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

type LyricsLine = {
  time: number;
  text: string;
};

type IslandQuickAction = "wifi" | "airplane" | "location" | "screenshot";

function parseSyncedLyrics(value?: string | null): LyricsLine[] {
  if (!value) return [];

  const parsed: LyricsLine[] = [];
  const timestampPattern = /\[(\d{2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

  for (const line of value.split(/\r?\n/)) {
    const matches = [...line.matchAll(timestampPattern)];
    const lyricText = line.replace(timestampPattern, "").trim();
    if (!lyricText || matches.length === 0) continue;

    for (const match of matches) {
      const minutes = Number(match[1]);
      const seconds = Number(match[2]);
      const fractionText = (match[3] || "0").padEnd(3, "0").slice(0, 3);
      const fraction = Number(fractionText) / 1000;

      parsed.push({
        time: minutes * 60 + seconds + fraction,
        text: lyricText
      });
    }
  }

  return parsed.sort((a, b) => a.time - b.time);
}

const websites = [
  { name: "YouTube", url: "https://youtube.com", color: "#ff5353", letter: "Y" },
  { name: "YouTube Music", url: "https://music.youtube.com", color: "#ff477e", letter: "M" },
  { name: "Spotify", url: "https://open.spotify.com", color: "#1ed760", letter: "S" },
  { name: "ChatGPT", url: "https://chatgpt.com", color: "#70e0b4", letter: "C" },
  { name: "Gemini", url: "https://gemini.google.com", color: "#7c9dff", letter: "G" },
  { name: "GitHub", url: "https://github.com", color: "#ffffff", letter: "G" },
  { name: "Canva", url: "https://canva.com", color: "#00c4cc", letter: "C" },
  { name: "Gmail", url: "https://mail.google.com", color: "#ff7468", letter: "G" }
];

const themes = [
  { name: "Aurora Blue", value: "#67d9ff" },
  { name: "Ocean Cyan", value: "#22d3ee" },
  { name: "Arctic", value: "#bae6fd" },
  { name: "Violet Dream", value: "#a78bfa" },
  { name: "Lavender", value: "#c4b5fd" },
  { name: "Purple Galaxy", value: "#8b5cf6" },
  { name: "Rose Glow", value: "#fb83c5" },
  { name: "Neon Pink", value: "#f472b6" },
  { name: "Sunset", value: "#fb923c" },
  { name: "Amber", value: "#fbbf24" },
  { name: "Mint", value: "#6ee7b7" },
  { name: "Emerald", value: "#10b981" },
  { name: "Forest", value: "#4ade80" },
  { name: "Red", value: "#f87171" },
  { name: "Monochrome", value: "#cbd5e1" },
  { name: "Ice Blue", value: "#60a5fa" }
];

const noteColors = ["#67d9ff", "#a78bfa", "#fb83c5", "#6ee7b7", "#fbad69"];

const navGroups = [
  {
    label: "DISCOVER",
    items: [
      { name: "Overview", icon: Home },
      { name: "Music Center", icon: Music2 },
      { name: "App Launcher", icon: AppWindow },
      { name: "Web Hub", icon: Globe },
      { name: "Weather", icon: CloudSun },
      { name: "Calculator", icon: Calculator }
    ]
  },
  {
    label: "YOUR SPACE",
    items: [
      { name: "System Monitor", icon: Activity },
      { name: "Productivity", icon: Timer },
      { name: "Calendar", icon: CalendarDays },
      { name: "Settings", icon: Settings }
    ]
  }
];

function readStorage<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) as T : fallback;
  } catch {
    return fallback;
  }
}

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function formatTime(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const remainder = safe % 60;
  return hours > 0
    ? `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`
    : `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

function dateKey(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function App() {
  const isIsland = window.location.hash === "#island";

  const [page, setPage] = useState<Page>("Overview");
  const [system, setSystem] = useState<any>(null);
  const [media, setMedia] = useState<any>(null);
  const [appInfo, setAppInfo] = useState<any>(null);
  const [clock, setClock] = useState(new Date());
  const [islandExpanded, setIslandExpanded] = useState(false);
  const [islandLyrics, setIslandLyrics] = useState<LyricsRecord | null>(null);
  const [islandLyricsLoading, setIslandLyricsLoading] = useState(false);

  const islandDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  } | null>(null);
  const suppressIslandClickRef = useRef(false);
  const [search, setSearch] = useState("");

  const [accent, setAccent] = useState(
    () => localStorage.getItem("namic-accent") || "#67d9ff"
  );
  const [glass, setGlass] = useState(
    () => localStorage.getItem("namic-glass") !== "false"
  );
  const [compact, setCompact] = useState(
    () => localStorage.getItem("namic-compact") === "true"
  );

  const [tasks, setTasks] = useState<Task[]>(
    () => readStorage("namic-tasks-v2", [])
  );
  const [notes, setNotes] = useState<Note[]>(
    () => readStorage("namic-notes-v2", [])
  );
  const [events, setEvents] = useState<CalendarEvent[]>(
    () => readStorage("namic-events-v2", [])
  );

  const [timerInput, setTimerInput] = useState("25:00");
  const [secondsLeft, setSecondsLeft] = useState(1500);
  const [timerRunning, setTimerRunning] = useState(false);
  const [stopwatchSeconds, setStopwatchSeconds] = useState(0);
  const [stopwatchRunning, setStopwatchRunning] = useState(false);
  const [stopwatchLaps, setStopwatchLaps] = useState<number[]>([]);
  const [timerMode, setTimerMode] = useState<"countdown" | "stopwatch">("countdown");

  const [newTask, setNewTask] = useState("");
  const [taskDeadline, setTaskDeadline] = useState("");
  const [taskReminder, setTaskReminder] = useState(15);

  const [noteSearch, setNoteSearch] = useState("");
  const [editingNote, setEditingNote] = useState<Note | null>(null);

  const [apps, setApps] = useState<InstalledApp[]>([]);
  const [appSearch, setAppSearch] = useState("");
  const [appsLoading, setAppsLoading] = useState(false);

  const [calendarMonth, setCalendarMonth] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );
  const [selectedDate, setSelectedDate] = useState(dateKey(new Date()));
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);

  useEffect(() => {
    localStorage.setItem("namic-accent", accent);
    document.documentElement.style.setProperty("--aurora", accent);
  }, [accent]);

  useEffect(() => {
    localStorage.setItem("namic-glass", String(glass));
    document.documentElement.dataset.glass = glass ? "on" : "off";
  }, [glass]);

  useEffect(() => {
    localStorage.setItem("namic-compact", String(compact));
  }, [compact]);

  useEffect(() => {
    localStorage.setItem("namic-tasks-v2", JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    localStorage.setItem("namic-notes-v2", JSON.stringify(notes));
  }, [notes]);

  useEffect(() => {
    localStorage.setItem("namic-events-v2", JSON.stringify(events));
  }, [events]);

  useEffect(() => {
    let active = true;

    const updateSystem = async () => {
      try {
        const result = await window.namic.getSystemInfo();
        if (active) setSystem(result);
      } catch (error) {
        console.error("System information error:", error);
      }
    };

    const updateMedia = async () => {
      try {
        const result = await window.namic.getMediaState();
        if (active) setMedia(result);
      } catch (error) {
        console.error("Media error:", error);
      }
    };

    window.namic.getAppInfo()
      .then((result) => { if (active) setAppInfo(result); })
      .catch(console.error);

    updateSystem();
    updateMedia();

    const systemTimer = window.setInterval(updateSystem, 3000);
    const mediaTimer = window.setInterval(updateMedia, isIsland ? 1000 : 2500);
    const clockTimer = window.setInterval(() => setClock(new Date()), 1000);

    return () => {
      active = false;
      window.clearInterval(systemTimer);
      window.clearInterval(mediaTimer);
      window.clearInterval(clockTimer);
    };
  }, []);

  useEffect(() => {
    if (!timerRunning || timerMode !== "countdown") return;
    const id = window.setInterval(() => {
      setSecondsLeft((current) => {
        if (current <= 1) {
          setTimerRunning(false);
          window.namic.showNotification({
            title: "NAMIC Timer",
            body: "Waktu timer kamu sudah selesai."
          }).catch(console.error);
          return 0;
        }
        return current - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerMode]);

  useEffect(() => {
    if (!stopwatchRunning || timerMode !== "stopwatch") return;
    const id = window.setInterval(() => setStopwatchSeconds((v) => v + 1), 1000);
    return () => window.clearInterval(id);
  }, [stopwatchRunning, timerMode]);

  useEffect(() => {
    const checkReminders = () => {
      const now = Date.now();
      setTasks((current) => current.map((task) => {
        if (!task.deadline || task.done || task.notified) return task;
        const deadline = new Date(task.deadline).getTime();
        const reminderAt = deadline - task.reminder * 60000;
        if (now >= reminderAt && now < deadline + 60000) {
          window.namic.showNotification({
            title: "Task reminder",
            body: `${task.text} — deadline ${new Date(task.deadline).toLocaleString("id-ID")}`
          }).catch(console.error);
          return { ...task, notified: true };
        }
        return task;
      }));

      events.forEach((event) => {
        const reminderAt = new Date(`${event.date}T${event.start}`).getTime() - event.reminder * 60000;
        const key = `namic-event-notified-${event.id}`;
        if (event.reminder >= 0 && now >= reminderAt && now < reminderAt + 60000 && !localStorage.getItem(key)) {
          window.namic.showNotification({
            title: "Calendar reminder",
            body: `${event.title} starts at ${event.start}`
          }).catch(console.error);
          localStorage.setItem(key, "1");
        }
      });
    };
    checkReminders();
    const id = window.setInterval(checkReminders, 30000);
    return () => window.clearInterval(id);
  }, [events]);


  useEffect(() => {
    if (!isIsland) return;

    document.body.classList.add("namic-island-window");
    return () => document.body.classList.remove("namic-island-window");
  }, [isIsland]);

  useEffect(() => {
    if (!isIsland) return;

    const title = String(media?.title || "").trim();
    const artist = String(media?.artist || "").trim();
    const album = String(media?.album || "").trim();
    const duration = Number(media?.duration) || 0;

    if (!title || !artist) {
      setIslandLyrics(null);
      setIslandLyricsLoading(false);
      return;
    }

    let active = true;

    const storageKey = [
      "namic-lyrics-v2",
      encodeURIComponent(title.toLowerCase()),
      encodeURIComponent(artist.toLowerCase()),
      String(Math.round(duration))
    ].join("-");

    const cached = readStorage<{
      savedAt: number;
      record: LyricsRecord | null;
    } | null>(storageKey, null);

    const cacheTtl = cached?.record
      ? 7 * 24 * 60 * 60 * 1000
      : 4 * 60 * 60 * 1000;

    if (cached && Date.now() - cached.savedAt < cacheTtl) {
      setIslandLyrics(cached.record);
      setIslandLyricsLoading(false);
      return () => { active = false; };
    }

    setIslandLyrics(null);
    setIslandLyricsLoading(true);

    window.namic.getLyrics({ title, artist, album, duration })
      .then((record) => {
        if (!active) return;
        setIslandLyrics(record);
        if (record) {
          localStorage.setItem(
            storageKey,
            JSON.stringify({ savedAt: Date.now(), record })
          );
        } else {
          localStorage.removeItem(storageKey);
        }
      })
      .catch((error) => {
        console.error("Live lyrics error:", error);
        if (active) setIslandLyrics(null);
      })
      .finally(() => {
        if (active) setIslandLyricsLoading(false);
      });

    return () => { active = false; };
  }, [
    isIsland,
    media?.title,
    media?.artist,
    media?.album,
    media?.duration
  ]);

  const completedTasks = tasks.filter((task) => task.done).length;

  const filteredSites = useMemo(
    () => websites.filter((site) =>
      site.name.toLowerCase().includes(search.toLowerCase())
    ),
    [search]
  );

  const filteredNotes = useMemo(
    () => notes
      .filter((note) => `${note.title} ${note.body}`.toLowerCase().includes(noteSearch.toLowerCase()))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updated - a.updated),
    [notes, noteSearch]
  );

  const filteredApps = useMemo(
    () => apps.filter((app) => app.name.toLowerCase().includes(appSearch.toLowerCase())),
    [apps, appSearch]
  );


  const openWebsite = (url: string) => {
    window.namic.openExternal(url).catch(console.error);
  };

  const controlMusic = async (
    action: "play" | "pause" | "toggle" | "next" | "previous"
  ) => {
    try {
      const result = await window.namic.controlMedia(action);
      setMedia(result);
      window.setTimeout(() => {
        window.namic.getMediaState().then(setMedia).catch(console.error);
      }, 500);
    } catch (error) {
      console.error("Music control error:", error);
    }
  };

  const loadApps = async () => {
    setAppsLoading(true);
    try {
      const result = await window.namic.getInstalledApps();
      setApps(result as InstalledApp[]);
    } catch (error) {
      console.error("App scan error:", error);
    } finally {
      setAppsLoading(false);
    }
  };

  const launchApp = async (id: string) => {
    try {
      await window.namic.launchApp(id);
    } catch (error) {
      console.error("Launch error:", error);
      window.namic.showNotification({
        title: "NAMIC App Launcher",
        body: "Aplikasi gagal dibuka. Coba refresh daftar aplikasi."
      }).catch(console.error);
    }
  };

  useEffect(() => {
    if (page === "App Launcher") loadApps();
  }, [page]);

  const addTask = () => {
    const text = newTask.trim();
    if (!text) return;
    setTasks((current) => [
      ...current,
      {
        id: uid(),
        text,
        done: false,
        deadline: taskDeadline,
        reminder: taskReminder
      }
    ]);
    setNewTask("");
    setTaskDeadline("");
  };

  const setCountdown = (value: string) => {
    setTimerInput(value);
    const parts = value.split(":").map(Number);
    if (parts.length !== 2 || parts.some((v) => !Number.isFinite(v) || v < 0)) return;
    const total = parts[0] * 60 + parts[1];
    if (total > 0 && total <= 599999) {
      setTimerRunning(false);
      setSecondsLeft(total);
    }
  };

  const startTimer = () => {
    if (secondsLeft <= 0) {
      const parts = timerInput.split(":").map(Number);
      if (parts.length === 2) setSecondsLeft(parts[0] * 60 + parts[1]);
    }
    setTimerRunning(true);
  };

  const resetTimer = () => {
    setTimerRunning(false);
    const parts = timerInput.split(":").map(Number);
    if (parts.length === 2) setSecondsLeft(parts[0] * 60 + parts[1]);
  };

  const saveNote = () => {
    if (!editingNote) return;
    if (!editingNote.title.trim() && !editingNote.body.trim()) return;
    const saved = { ...editingNote, title: editingNote.title.trim() || "Untitled note", updated: Date.now() };
    setNotes((current) => {
      const exists = current.some((note) => note.id === saved.id);
      return exists
        ? current.map((note) => note.id === saved.id ? saved : note)
        : [saved, ...current];
    });
    setEditingNote(null);
  };

  const createNote = () => {
    setEditingNote({
      id: uid(),
      title: "",
      body: "",
      color: noteColors[0],
      pinned: false,
      updated: Date.now()
    });
  };

  const saveEvent = () => {
    if (!editingEvent || !editingEvent.title.trim() || !editingEvent.date) return;
    setEvents((current) => {
      const exists = current.some((event) => event.id === editingEvent.id);
      return exists
        ? current.map((event) => event.id === editingEvent.id ? editingEvent : event)
        : [...current, editingEvent];
    });
    setEditingEvent(null);
  };

  const createEvent = () => {
    setEditingEvent({
      id: uid(),
      title: "",
      date: selectedDate,
      start: "09:00",
      end: "10:00",
      color: "#67d9ff",
      reminder: 10
    });
  };

  useEffect(() => {
    return window.namic.onNavigate((target) => {
      const allowed: Page[] = [
        "Overview", "Music Center", "App Launcher", "Web Hub",
        "System Monitor", "Productivity", "Calendar", "Settings",
        "Calculator", "Weather"
      ];

      if (allowed.includes(target as Page)) {
        setPage(target as Page);
      }
    });
  }, []);

  const changeIslandMode = (mode: "orb" | "expanded") => {
    setIslandExpanded(mode === "expanded");
    window.namic.setIslandMode(mode).catch(console.error);
  };

  const handleIslandPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;

    event.currentTarget.setPointerCapture(event.pointerId);
    islandDragRef.current = {
      pointerId: event.pointerId,
      startX: event.screenX,
      startY: event.screenY,
      lastX: event.screenX,
      lastY: event.screenY,
      moved: false
    };
    suppressIslandClickRef.current = false;
  };

  const handleIslandPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = islandDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const deltaX = event.screenX - drag.lastX;
    const deltaY = event.screenY - drag.lastY;
    drag.lastX = event.screenX;
    drag.lastY = event.screenY;

    if (Math.hypot(event.screenX - drag.startX, event.screenY - drag.startY) > 4) {
      drag.moved = true;
    }

    if (drag.moved && (deltaX !== 0 || deltaY !== 0)) {
      window.namic.moveIslandBy(deltaX, deltaY);
    }
  };

  const handleIslandPointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = islandDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    suppressIslandClickRef.current = drag.moved;
    islandDragRef.current = null;
  };

  const handleIslandPointerCancel = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = islandDragRef.current;
    if (drag?.pointerId === event.pointerId) {
      islandDragRef.current = null;
      suppressIslandClickRef.current = false;
    }
  };

  const handleIslandOrbClick = () => {
    if (suppressIslandClickRef.current) {
      suppressIslandClickRef.current = false;
      return;
    }
    changeIslandMode("expanded");
  };

  const openIslandPage = (target: Page) => {
    window.namic.openMainWindow(target).catch(console.error);
  };

  const runIslandQuickAction = (action: IslandQuickAction) => {
    window.namic.runQuickAction(action).catch((error) => {
      console.error("Windows quick action error:", error);
    });
  };

  const mediaSource = media?.source?.toLowerCase().includes("spotify")
    ? "SPOTIFY"
    : media?.source?.toLowerCase().includes("chrome")
      ? "CHROME"
      : media?.source?.toLowerCase().includes("msedge")
        ? "EDGE"
        : media?.available ? "WINDOWS MEDIA" : "NO SESSION";

  const islandLyricsLines = parseSyncedLyrics(islandLyrics?.syncedLyrics);
  const islandPlaybackPosition = Math.max(0, Number(media?.position) || 0);
  let activeLyricIndex = -1;

  for (let index = 0; index < islandLyricsLines.length; index += 1) {
    if (islandLyricsLines[index].time <= islandPlaybackPosition) {
      activeLyricIndex = index;
    } else {
      break;
    }
  }

  const visibleLyricsStart = Math.max(0, activeLyricIndex - 1);
  const visibleLyrics = islandLyricsLines.slice(visibleLyricsStart, visibleLyricsStart + 3);

  if (isIsland) {
    const islandTime = clock.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit"
    });
    const islandDate = clock.toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long"
    });

    return (
      <div className={`island-page ${islandExpanded ? "expanded" : "orb-mode"}`}>
        {!islandExpanded ? (
          <div className="island-orb-view">
            <div className="island-orb-drag">
              <button
                className="island-orb-button"
                title="Drag to move Â· Click to open NAMIC Island"
                onPointerDown={handleIslandPointerDown}
                onPointerMove={handleIslandPointerMove}
                onPointerUp={handleIslandPointerUp}
                onPointerCancel={handleIslandPointerCancel}
                onClick={handleIslandOrbClick}
              >
                <span>N</span>
                <i />
              </button>
            </div>
            <div className="island-orb-datetime">
              <strong>{islandTime}</strong>
              <span>{clock.toLocaleDateString("id-ID", { day: "numeric", month: "short" })}</span>
            </div>
          </div>
        ) : (
          <section className="island-panel">
            <header className="island-panel-header">
              <div className="island-panel-drag">
                <span className="island-panel-logo">N</span>
                <div>
                  <strong>NAMIC ISLAND</strong>
                  <span>DESKTOP CONTROL SURFACE</span>
                </div>
              </div>

              <div className="island-panel-header-actions">
                <button
                  className="island-panel-icon"
                  title="Minimize to orb"
                  onClick={() => changeIslandMode("orb")}
                >
                  <ChevronDown size={17} />
                </button>
                <button
                  className="island-panel-icon"
                  title="Close Island"
                  onClick={() => window.namic.closeIsland()}
                >
                  <X size={16} />
                </button>
              </div>
            </header>

            <div className="island-panel-scroll">
              <section className="island-clock-card">
                <div>
                  <span className="island-eyebrow">CURRENT TIME</span>
                  <strong>{islandTime}</strong>
                  <p>{islandDate}</p>
                </div>
                <div className="island-clock-orb">N</div>
              </section>

              <section className="island-media-card">
                <div className="island-section-heading">
                  <span><Music2 size={14} /> NOW PLAYING</span>
                  <small>{media?.status === "Playing" ? "LIVE" : "READY"}</small>
                </div>

                <div className="island-media-track">
                  <div className="island-media-art"><Music2 size={22} /></div>
                  <div>
                    <strong>{media?.title || "Nothing playing right now"}</strong>
                    <span>{media?.artist || "Start music in Spotify or your browser"}</span>
                    <small>{mediaSource}</small>
                  </div>
                </div>

                <div className="island-player-controls">
                  <button title="Previous track" onClick={() => controlMusic("previous")}>
                    <SkipBack size={17} />
                  </button>
                  <button
                    className="island-player-play"
                    title="Play or pause"
                    onClick={() => controlMusic("toggle")}
                  >
                    {media?.status === "Playing" ? <Pause size={18} /> : <Play size={18} />}
                  </button>
                  <button title="Next track" onClick={() => controlMusic("next")}>
                    <SkipForward size={17} />
                  </button>
                  <span className="island-player-spacer" />
                  <button
                    title="Volume down"
                    onClick={() => window.namic.adjustVolume("down").catch(console.error)}
                  >
                    <Volume1 size={17} />
                  </button>
                  <button
                    title="Volume up"
                    onClick={() => window.namic.adjustVolume("up").catch(console.error)}
                  >
                    <Volume2 size={17} />
                  </button>
                </div>
              </section>

              <section className="island-shortcut-section">
                <div className="island-section-heading">
                  <span><Zap size={14} /> QUICK ACCESS</span>
                  <small>OPEN IN NAMIC</small>
                </div>

                <div className="island-shortcut-grid">
                  <button onClick={() => openIslandPage("Music Center")}>
                    <Music2 size={18} /><span>Music</span>
                  </button>
                  <button onClick={() => openIslandPage("Calculator")}>
                    <Calculator size={18} /><span>Calculator</span>
                  </button>
                  <button onClick={() => openIslandPage("Weather")}>
                    <CloudSun size={18} /><span>Weather</span>
                  </button>
                  <button onClick={() => openIslandPage("Productivity")}>
                    <StickyNote size={18} /><span>Notes</span>
                  </button>
                  <button onClick={() => openIslandPage("Calendar")}>
                    <CalendarDays size={18} /><span>Calendar</span>
                  </button>
                  <button onClick={() => openIslandPage("Productivity")}>
                    <Timer size={18} /><span>Focus</span>
                  </button>
                </div>
              </section>

              <section className="island-shortcut-section">
                <div className="island-section-heading">
                  <span><Settings size={14} /> WINDOWS QUICK SETTINGS</span>
                  <small>OPEN WINDOWS</small>
                </div>

                <div className="island-settings-grid">
                  <button onClick={() => runIslandQuickAction("wifi")}>
                    <Wifi size={18} /><span>Wi-Fi</span>
                  </button>
                  <button onClick={() => runIslandQuickAction("airplane")}>
                    <Plane size={18} /><span>Airplane</span>
                  </button>
                  <button onClick={() => runIslandQuickAction("location")}>
                    <MapPin size={18} /><span>Location</span>
                  </button>
                  <button onClick={() => runIslandQuickAction("screenshot")}>
                    <Camera size={18} /><span>Screenshot</span>
                  </button>
                </div>

                <p className="island-settings-hint">
                  Wi-Fi, Airplane Mode, and Location open the relevant Windows settings page.
                  Screenshot opens the Windows screen capture overlay.
                </p>
              </section>

              <section className="island-lyrics-card">
                <div className="island-section-heading">
                  <span><FileText size={14} /> LIVE LYRICS</span>
                  <small>
                    {islandLyricsLoading
                      ? "SEARCHING"
                      : islandLyrics?.syncedLyrics
                        ? "LINE SYNC"
                        : islandLyrics?.plainLyrics
                          ? "PLAIN LYRICS"
                          : "LRCLIB"}
                  </small>
                </div>

                {islandLyricsLoading ? (
                  <div className="island-lyrics-empty">Finding lyrics for this track…</div>
                ) : islandLyrics?.instrumental ? (
                  <div className="island-lyrics-empty">This track is marked as instrumental.</div>
                ) : islandLyricsLines.length > 0 ? (
                  <div className="island-lyrics-lines">
                    {visibleLyrics.map((line, index) => {
                      const actualIndex = visibleLyricsStart + index;
                      return (
                        <p
                          key={`${line.time}-${actualIndex}`}
                          className={actualIndex === activeLyricIndex ? "active" : ""}
                        >
                          {line.text}
                        </p>
                      );
                    })}
                  </div>
                ) : islandLyrics?.plainLyrics ? (
                  <div className="island-lyrics-plain">
                    {islandLyrics.plainLyrics.split(/\r?\n/).slice(0, 8).map((line, index) => (
                      <p key={index}>{line || "\u00a0"}</p>
                    ))}
                  </div>
                ) : (
                  <div className="island-lyrics-empty">
                    {media?.title
                      ? "Lyrics are not available for this track yet."
                      : "Play a song to search for its lyrics."}
                  </div>
                )}
              </section>
            </div>

            <footer className="island-panel-footer">
              <button onClick={() => openIslandPage("Overview")}>
                <AppWindow size={15} /> Open NAMIC
              </button>
              <span>DRAG THE HEADER TO MOVE</span>
            </footer>
          </section>
        )}
      </div>
    );
  }
  return (
    <div className={`aurora-app ${compact ? "compact-mode" : ""}`}>
      <div className="aurora-bg aurora-bg-one" />
      <div className="aurora-bg aurora-bg-two" />
      <div className="aurora-bg aurora-bg-three" />

      <aside className="sidebar">
        <div className="brand">
          <div className="brand-symbol">N</div>
          <div className="brand-copy">
            <strong>NAMIC</strong>
            <span>DESKTOP EXPERIENCE</span>
          </div>
        </div>

        <div className="sidebar-scroll">
          {navGroups.map((group) => (
            <div className="nav-group" key={group.label}>
              <div className="nav-label">{group.label}</div>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.name}
                    className={`nav-link ${page === item.name ? "selected" : ""}`}
                    onClick={() => setPage(item.name as Page)}
                  >
                    <Icon size={18} />
                    <span>{item.name}</span>
                    {page === item.name && <span className="nav-active-dot" />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <div className="sidebar-bottom">
          <div className="mini-system">
            <div className="mini-system-top">
              <span>YOUR SYSTEM</span><span className="live-dot" />
            </div>
            <div className="mini-metric"><span>CPU</span><strong>{system?.cpuUsage ?? 0}%</strong></div>
            <div className="mini-bar"><div style={{ width: `${system?.cpuUsage ?? 0}%` }} /></div>
            <div className="mini-metric"><span>MEMORY</span><strong>{system?.memoryPercent ?? 0}%</strong></div>
            <div className="mini-bar purple"><div style={{ width: `${system?.memoryPercent ?? 0}%` }} /></div>
          </div>
          <div className="sidebar-profile">
            <div className="profile-avatar">N</div>
            <div><strong>NAMIC Desktop</strong><span>Version {appInfo?.version || "1.0.0"}</span></div>
            <Sparkles size={15} />
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-breadcrumb"><span>Workspace</span><ChevronRight size={14} /><strong>{page}</strong></div>
          <div className="topbar-actions">
            <div className="top-date"><CalendarDays size={15} />{clock.toLocaleDateString("id-ID", { weekday: "short", month: "short", day: "numeric" })}</div>
            <div className="top-clock">{clock.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</div>
            <button className="round-icon" title="Open Floating Island" onClick={() => window.namic.openIsland()}><Smartphone size={17} /></button>
            <button className="round-icon" title="Notifications" onClick={() => window.namic.showNotification({ title: "NAMIC", body: "Notifications are working." })}><Bell size={17} /></button>
            <button className="window-btn" onClick={() => window.namic.minimizeWindow()}><Minimize2 size={14} /></button>
            <button className="window-btn" onClick={() => window.namic.maximizeWindow()}><Maximize2 size={14} /></button>
            <button className="window-btn close-btn" onClick={() => window.namic.closeWindow()}><X size={15} /></button>
          </div>
        </header>

        <div className="page-scroll">
          {page === "Overview" && (
            <>
              <section className="hero-card">
                <div className="hero-orb hero-orb-one" /><div className="hero-orb hero-orb-two" />
                <div className="hero-content">
                  <div className="hero-kicker"><Sparkles size={14} /> YOUR DESKTOP, REIMAGINED</div>
                  <h1>Make today<br /><span>extraordinary.</span></h1>
                  <p>Your desktop. Your rhythm. Your space.</p>
                  <button className="hero-button" onClick={() => setPage("Music Center")}>Explore Music Center <ChevronRight size={16} /></button>
                </div>
                <div className="hero-decoration"><div className="hero-ring ring-one" /><div className="hero-ring ring-two" /><div className="hero-core"><span>N</span></div><div className="hero-orbit-label">N · 2026</div></div>
                <div className="hero-date">{clock.toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long" })}</div>
              </section>

              <div className="section-heading"><div><span className="section-eyebrow">AT A GLANCE</span><h2>Your digital space</h2></div><span className="section-note">LIVE SYSTEM DATA</span></div>
              <section className="overview-grid">
                <div className="glass-card stat-tile cpu-tile">
                  <div className="tile-top"><div className="tile-icon cyan"><Cpu size={19} /></div><span>PROCESSOR</span><Activity size={15} className="tile-muted" /></div>
                  <div className="tile-value">{system?.cpuUsage ?? 0}<small>%</small></div>
                  <div className="tile-sub">{system?.cpus ?? "—"} logical cores</div>
                  <div className="tile-wave">{Array.from({ length: 24 }, (_, i) => <i key={i} style={{ height: `${12 + ((i * 17 + (system?.cpuUsage || 0)) % 36)}px` }} />)}</div>
                </div>
                <div className="glass-card stat-tile memory-tile">
                  <div className="tile-top"><div className="tile-icon violet"><MemoryStick size={19} /></div><span>MEMORY</span><Zap size={15} className="tile-muted" /></div>
                  <div className="tile-value">{system?.memoryPercent ?? 0}<small>%</small></div>
                  <div className="tile-sub">{system ? `${(system.usedMemory / 1024 ** 3).toFixed(1)} / ${(system.totalMemory / 1024 ** 3).toFixed(1)} GB` : "Reading memory"}</div>
                  <div className="tile-progress"><i style={{ width: `${system?.memoryPercent ?? 0}%` }} /></div>
                </div>
                <div className="glass-card stat-tile uptime-tile">
                  <div className="tile-top"><div className="tile-icon orange"><Monitor size={19} /></div><span>UPTIME</span></div>
                  <div className="tile-value">{system ? `${Math.floor(system.uptime / 3600)}h` : "—"}</div>
                  <div className="tile-sub">System running time</div><div className="uptime-decoration"><Clock3 size={48} /></div>
                </div>
                <div className="glass-card stat-tile device-tile">
                  <div className="tile-top"><div className="tile-icon mint"><HardDrive size={19} /></div><span>DEVICE</span></div>
                  <div className="device-name">{system?.hostname || "Detecting..."}</div>
                  <div className="tile-sub">{system?.release || "Windows system"}</div><div className="device-status"><i /> SYSTEM ONLINE</div>
                </div>
              </section>

              <div className="section-heading"><div><span className="section-eyebrow">MADE FOR YOUR FLOW</span><h2>Jump right in</h2></div></div>
              <section className="feature-grid">
                <FeatureCard variant="music" icon={<Music2 />} art={<Headphones size={62} />} number="01 / LISTEN" title="Music Center" subtitle="Your soundtrack, everywhere." onClick={() => setPage("Music Center")} />
                <FeatureCard variant="focus" icon={<Timer />} art={<Timer size={62} />} number="02 / FOCUS" title="Focus Space" subtitle="Make time work for you." onClick={() => setPage("Productivity")} />
                <FeatureCard variant="explore" icon={<Globe />} art={<Globe size={62} />} number="03 / EXPLORE" title="Web Hub" subtitle="Your internet, one space." onClick={() => setPage("Web Hub")} />
                <FeatureCard variant="launch" icon={<AppWindow />} art={<AppWindow size={62} />} number="04 / LAUNCH" title="App Launcher" subtitle="Open Windows applications." onClick={() => setPage("App Launcher")} />
              </section>

              <div className="section-heading"><div><span className="section-eyebrow">YOUR SOUNDTRACK</span><h2>Now playing</h2></div><button className="text-action" onClick={() => setPage("Music Center")}>Open Music Center <ChevronRight size={14} /></button></div>
              <MusicWidget media={media} onControl={controlMusic} />
            </>
          )}

          {page === "Music Center" && <MusicPage media={media} source={mediaSource} onControl={controlMusic} />}
          {page === "Calculator" && <CalculatorPage />}
          {page === "Weather" && <WeatherPage />}

          {page === "Web Hub" && (
            <>
              <PageTitle eyebrow="YOUR INTERNET, ONE SPACE" title="Web Hub" subtitle="All your favorite places, just one click away." />
              <div className="search-field"><Search size={18} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find your destination..." /></div>
              <div className="website-grid">
                {filteredSites.map((site) => <button className="website-card" key={site.name} onClick={() => openWebsite(site.url)}><div className="website-letter" style={{ color: site.color }}>{site.letter}</div><div><strong>{site.name}</strong><span>Open website</span></div><ExternalLink size={16} /></button>)}
              </div>
            </>
          )}

          {page === "App Launcher" && (
            <>
              <PageTitle
                eyebrow="YOUR WINDOWS WORKSPACE"
                title="App Launcher"
                subtitle="Launch applications installed on your Windows computer."
              />

              <div className="search-field">
                <Search size={18} />
                <input
                  value={appSearch}
                  onChange={(e) => setAppSearch(e.target.value)}
                  placeholder="Search installed applications..."
                />
              </div>

              <div className="launcher-toolbar">
                <span>{filteredApps.length} APPLICATIONS FOUND</span>
                <button className="text-action" onClick={loadApps}>
                  <RotateCcw size={14} /> Refresh applications
                </button>
              </div>

              {appsLoading ? (
                <div className="empty-message">
                  Scanning Windows applications...
                </div>
              ) : filteredApps.length === 0 ? (
                <div className="glass-panel empty-message">
                  No installed applications found. Try refreshing the list.
                </div>
              ) : (
                <div className="website-grid">
                  {filteredApps.map((item) => (
                    <button
                      className="website-card"
                      key={item.id}
                      onClick={() => launchApp(item.id)}
                    >
                      <div className="website-letter">
                        {item.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <strong>{item.name}</strong>
                        <span>
                          Windows application
                        </span>
                      </div>
                      <AppWindow size={17} />
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {page === "System Monitor" && (
            <>
              <PageTitle eyebrow="UNDER THE HOOD" title="System Monitor" subtitle="A live look at the machine powering your workspace." />
              <section className="monitor-grid">
                <MonitorCard title="CPU LOAD" value={`${system?.cpuUsage ?? 0}%`} icon={<Cpu />} progress={system?.cpuUsage ?? 0} color="cyan" />
                <MonitorCard title="MEMORY LOAD" value={`${system?.memoryPercent ?? 0}%`} icon={<MemoryStick />} progress={system?.memoryPercent ?? 0} color="violet" />
                <MonitorCard title="TOTAL MEMORY" value={system ? `${(system.totalMemory / 1024 ** 3).toFixed(1)} GB` : "—"} icon={<HardDrive />} color="orange" />
              </section>
              <div className="glass-panel detail-panel">
                <div className="panel-title"><Monitor /><div><strong>Device information</strong><span>Your computer at a glance</span></div></div>
                <InfoRow label="Computer name" value={system?.hostname || "Loading..."} />
                <InfoRow label="Processor" value={system?.cpuModel || "Loading..."} />
                <InfoRow label="Logical processors" value={String(system?.cpus ?? "—")} />
                <InfoRow label="Operating system" value={`${system?.platform || "Windows"} ${system?.release || ""}`} />
                <InfoRow label="Architecture" value={system?.arch || "—"} />
                <InfoRow label="System uptime" value={system ? `${Math.floor(system.uptime / 3600)} hours ${Math.floor((system.uptime % 3600) / 60)} minutes` : "—"} />
              </div>
            </>
          )}

          {page === "Productivity" && (
            <>
              <PageTitle eyebrow="MAKE SPACE FOR WHAT MATTERS" title="Your Focus Space" subtitle="Timer, stopwatch, tasks, and notes in one place." />
              <div className="productivity-grid">
                <section className="focus-panel">
                  <div className="panel-overline">TIME TO FOCUS</div>
                  <h2>{timerMode === "countdown" ? "Countdown timer" : "Stopwatch"}</h2>
                  <div className="timer-tabs">
                    <button className={timerMode === "countdown" ? "active" : ""} onClick={() => { setTimerRunning(false); setTimerMode("countdown"); }}>Countdown</button>
                    <button className={timerMode === "stopwatch" ? "active" : ""} onClick={() => { setStopwatchRunning(false); setTimerMode("stopwatch"); }}>Stopwatch</button>
                  </div>
                  <div className="timer-ring">
                    <div>
                      <strong>{formatTime(timerMode === "countdown" ? secondsLeft : stopwatchSeconds)}</strong>
                      <span>{timerRunning || stopwatchRunning ? "STAY IN THE ZONE" : "READY WHEN YOU ARE"}</span>
                    </div>
                  </div>
                  {timerMode === "countdown" ? (
                    <>
                      <label className="field-label">CUSTOM TIME (MINUTES:SECONDS)</label>
                      <input className="timer-input" value={timerInput} onChange={(e) => setCountdown(e.target.value)} placeholder="25:00" disabled={timerRunning} />
                      <div className="timer-presets">
                        {[5, 15, 25, 45, 60, 90].map((minute) => <button key={minute} onClick={() => { setTimerInput(`${minute}:00`); setSecondsLeft(minute * 60); setTimerRunning(false); }}>{minute} min</button>)}
                      </div>
                      <div className="timer-actions">
                        <button className="timer-main-button" onClick={timerRunning ? () => setTimerRunning(false) : startTimer}>{timerRunning ? <><Pause size={17} /> Pause</> : <><Play size={17} /> Start</>}</button>
                        <button className="timer-reset" onClick={resetTimer}><RotateCcw size={17} /></button>
                      </div>
                      {secondsLeft === 0 && <div className="timer-finished">Session complete. Take a little break!</div>}
                    </>
                  ) : (
                    <>
                      <div className="timer-actions">
                        <button className="timer-main-button" onClick={() => setStopwatchRunning(!stopwatchRunning)}>{stopwatchRunning ? <><Pause size={17} /> Pause</> : <><Play size={17} /> Start</>}</button>
                        <button className="timer-reset" onClick={() => { setStopwatchRunning(false); setStopwatchSeconds(0); setStopwatchLaps([]); }}><RotateCcw size={17} /></button>
                        <button className="timer-reset" onClick={() => setStopwatchLaps((v) => [stopwatchSeconds, ...v])}><FlagIcon /></button>
                      </div>
                      <div className="lap-list">{stopwatchLaps.map((lap, i) => <div key={i}><span>Lap {stopwatchLaps.length - i}</span><strong>{formatTime(lap)}</strong></div>)}</div>
                    </>
                  )}
                </section>

                <section className="glass-panel todo-panel">
                  <div className="panel-title"><ListTodo /><div><strong>My Tasks</strong><span>{completedTasks} of {tasks.length} completed</span></div></div>
                  <div className="task-progress"><div style={{ width: `${tasks.length ? completedTasks / tasks.length * 100 : 0}%` }} /></div>
                  <form className="task-entry task-entry-expanded" onSubmit={(e) => { e.preventDefault(); addTask(); }}>
                    <input value={newTask} onChange={(e) => setNewTask(e.target.value)} placeholder="What do you need to do?" />
                    <button type="submit"><Plus size={18} /></button>
                  </form>
                  <div className="task-extra-fields">
                    <label>Deadline <input type="datetime-local" value={taskDeadline} onChange={(e) => setTaskDeadline(e.target.value)} /></label>
                    <label>Reminder
                      <select value={taskReminder} onChange={(e) => setTaskReminder(Number(e.target.value))}>
                        <option value={0}>At deadline</option><option value={5}>5 minutes before</option><option value={15}>15 minutes before</option><option value={30}>30 minutes before</option><option value={60}>1 hour before</option><option value={1440}>1 day before</option>
                      </select>
                    </label>
                  </div>
                  <div className="task-list">
                    {tasks.length === 0 && <div className="empty-message">Your list is a blank canvas. Add your first task.</div>}
                    {tasks.map((task) => (
                      <div className={`task-row ${task.done ? "done" : ""}`} key={task.id}>
                        <button className="task-check" onClick={() => setTasks((items) => items.map((item) => item.id === task.id ? { ...item, done: !item.done } : item))}>{task.done && <Check size={13} />}</button>
                        <div className="task-copy"><span>{task.text}</span>{task.deadline && <small><Clock3 size={11} /> {new Date(task.deadline).toLocaleString("id-ID")}</small>}</div>
                        <button className="task-delete" onClick={() => setTasks((items) => items.filter((item) => item.id !== task.id))}><Trash2 size={14} /></button>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="glass-panel notes-panel notes-manager">
                  <div className="panel-title"><StickyNote /><div><strong>My Notes</strong><span>{notes.length} saved notes · Stored on this device</span></div></div>
                  <div className="notes-toolbar"><div className="search-field"><Search size={15} /><input value={noteSearch} onChange={(e) => setNoteSearch(e.target.value)} placeholder="Search notes..." /></div><button className="small-add" onClick={createNote}><Plus size={16} /> New note</button></div>
                  <div className="notes-grid">
                    {filteredNotes.map((note) => (
                      <div className="note-card" key={note.id} style={{ borderTopColor: note.color }}>
                        <div className="note-card-top"><strong>{note.title || "Untitled note"}</strong><button onClick={() => setNotes((all) => all.map((n) => n.id === note.id ? { ...n, pinned: !n.pinned } : n))}>{note.pinned ? <PinOff size={14} /> : <Pin size={14} />}</button></div>
                        <p>{note.body || "No content"}</p>
                        <div className="note-card-footer"><small>{new Date(note.updated).toLocaleDateString("id-ID")}</small><div><button onClick={() => setEditingNote(note)}><Pencil size={14} /></button><button onClick={() => setNotes((all) => all.filter((n) => n.id !== note.id))}><Trash2 size={14} /></button></div></div>
                      </div>
                    ))}
                    {filteredNotes.length === 0 && <div className="empty-message">Belum ada catatan. Buat note pertamamu.</div>}
                  </div>
                </section>
              </div>
            </>
          )}

          {page === "Calendar" && (
            <>
              <PageTitle eyebrow="PLAN YOUR DAYS" title="Calendar" subtitle="Your schedule, events, and reminders." />
              <div className="calendar-layout">
                <section className="glass-panel calendar-panel">
                  <div className="calendar-toolbar">
                    <div><h2>{calendarMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</h2><span>{events.length} events scheduled</span></div>
                    <div className="calendar-nav">
                      <button onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}><ChevronLeft size={17} /></button>
                      <button onClick={() => { setCalendarMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1)); setSelectedDate(dateKey(new Date())); }}>Today</button>
                      <button onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}><ChevronRight size={17} /></button>
                    </div>
                  </div>
                  <div className="calendar-grid">
                    {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div className="calendar-weekday" key={d}>{d}</div>)}
                    {Array.from({ length: new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1).getDay() }, (_, i) => <div className="calendar-empty" key={`e${i}`} />)}
                    {Array.from({ length: new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate() }, (_, i) => {
                      const day = i + 1;
                      const key = dateKey(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day));
                      const dayEvents = events.filter((event) => event.date === key);
                      return <button key={key} className={`calendar-day ${selectedDate === key ? "selected" : ""} ${key === dateKey(new Date()) ? "today" : ""}`} onClick={() => setSelectedDate(key)}><span>{day}</span><div>{dayEvents.slice(0, 3).map((event) => <i key={event.id} style={{ background: event.color }} />)}</div></button>;
                    })}
                  </div>
                </section>
                <section className="glass-panel agenda-panel">
                  <div className="panel-title"><CalendarDays /><div><strong>Agenda</strong><span>{new Date(`${selectedDate}T12:00:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" })}</span></div></div>
                  <button className="wide-action" onClick={createEvent}><Plus size={16} /> Add event</button>
                  <div className="agenda-list">
                    {events.filter((event) => event.date === selectedDate).sort((a, b) => a.start.localeCompare(b.start)).map((event) => (
                      <div className="agenda-event" key={event.id} style={{ borderLeftColor: event.color }}>
                        <div><strong>{event.title}</strong><span>{event.start} – {event.end}</span></div>
                        <div><button onClick={() => setEditingEvent(event)}><Pencil size={14} /></button><button onClick={() => setEvents((all) => all.filter((e) => e.id !== event.id))}><Trash2 size={14} /></button></div>
                      </div>
                    ))}
                    {!events.some((event) => event.date === selectedDate) && <div className="empty-message">No events for this day.</div>}
                  </div>
                </section>
              </div>
            </>
          )}

          {page === "Settings" && (
            <>
              <PageTitle eyebrow="MAKE IT YOURS" title="Settings" subtitle="Tune NAMIC to feel like your own space." />
              <div className="settings-layout">
                <section className="glass-panel settings-card">
                  <div className="panel-title"><Palette /><div><strong>Theme Center</strong><span>Choose the color of your universe.</span></div></div>
                  <div className="setting-block"><label>ACCENT PRESETS</label>
                    <div className="theme-grid">{themes.map((item) => <button key={item.value} className={`theme-choice ${accent === item.value ? "chosen" : ""}`} onClick={() => setAccent(item.value)}><i style={{ background: item.value }} />{item.name}{accent === item.value && <Check size={14} />}</button>)}</div>
                    <label className="custom-color-label">CUSTOM COLOR <input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} /></label>
                  </div>
                  <div className="setting-row"><div><strong>Glass effects</strong><span>Blurred translucent surfaces</span></div><Toggle value={glass} onChange={setGlass} /></div>
                  <div className="setting-row"><div><strong>Compact sidebar</strong><span>Save space on smaller screens</span></div><Toggle value={compact} onChange={setCompact} /></div>
                </section>
                <section className="glass-panel settings-card">
                  <div className="panel-title"><Smartphone /><div><strong>Floating Island</strong><span>Your compact music companion.</span></div></div>
                  <div className="island-setting-preview"><div className="island-preview-pill"><Music2 size={17} /><span>NAMIC ISLAND</span><Activity size={16} /></div></div>
                  <button className="wide-action" onClick={() => window.namic.openIsland()}>Open Floating Island <ChevronRight size={16} /></button>
                  <button className="wide-action secondary" onClick={() => window.namic.closeIsland()}>Close Floating Island <X size={15} /></button>
                </section>
                <section className="glass-panel settings-card about-card">
                  <div className="panel-title"><LayoutDashboard /><div><strong>About NAMIC</strong><span>Your Desktop Control Center</span></div></div>
                  <InfoRow label="Version" value={appInfo?.version || "1.0.0"} />
                  <InfoRow label="Platform" value={system?.platform || "Windows"} />
                  <InfoRow label="Design system" value="NAMIC Aurora" />
                  <InfoRow label="Data storage" value="Local device" />
                </section>
              </div>
            </>
          )}

          <footer className="app-footer"><span>NAMIC <i>✦</i> YOUR DESKTOP, YOUR UNIVERSE</span><span>BUILT FOR YOUR FLOW · 2026</span></footer>
        </div>
      </main>

      {editingNote && (
        <div className="modal-backdrop" onClick={() => setEditingNote(null)}>
          <div className="editor-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-heading"><div><span>YOUR SPACE</span><h2>{notes.some((n) => n.id === editingNote.id) ? "Edit note" : "New note"}</h2></div><button onClick={() => setEditingNote(null)}><X size={18} /></button></div>
            <input className="modal-title-input" value={editingNote.title} onChange={(e) => setEditingNote({ ...editingNote, title: e.target.value })} placeholder="Note title..." />
            <textarea className="modal-body-input" value={editingNote.body} onChange={(e) => setEditingNote({ ...editingNote, body: e.target.value })} placeholder="Write something..." />
            <div className="note-color-picker">{noteColors.map((color) => <button key={color} style={{ background: color }} className={editingNote.color === color ? "selected" : ""} onClick={() => setEditingNote({ ...editingNote, color })} />)}</div>
            <div className="modal-actions"><button className="wide-action secondary" onClick={() => setEditingNote(null)}>Cancel</button><button className="wide-action" onClick={saveNote}><Save size={15} /> Save note</button></div>
          </div>
        </div>
      )}

      {editingEvent && (
        <div className="modal-backdrop" onClick={() => setEditingEvent(null)}>
          <div className="editor-modal event-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-heading"><div><span>YOUR SCHEDULE</span><h2>{events.some((e) => e.id === editingEvent.id) ? "Edit event" : "New event"}</h2></div><button onClick={() => setEditingEvent(null)}><X size={18} /></button></div>
            <label className="field-label">EVENT TITLE</label>
            <input className="modal-title-input" value={editingEvent.title} onChange={(e) => setEditingEvent({ ...editingEvent, title: e.target.value })} placeholder="What's happening?" />
            <div className="event-fields">
              <label>Date<input type="date" value={editingEvent.date} onChange={(e) => setEditingEvent({ ...editingEvent, date: e.target.value })} /></label>
              <label>Start<input type="time" value={editingEvent.start} onChange={(e) => setEditingEvent({ ...editingEvent, start: e.target.value })} /></label>
              <label>End<input type="time" value={editingEvent.end} onChange={(e) => setEditingEvent({ ...editingEvent, end: e.target.value })} /></label>
              <label>Reminder<select value={editingEvent.reminder} onChange={(e) => setEditingEvent({ ...editingEvent, reminder: Number(e.target.value) })}><option value={0}>At event time</option><option value={5}>5 min before</option><option value={10}>10 min before</option><option value={30}>30 min before</option><option value={60}>1 hour before</option><option value={1440}>1 day before</option></select></label>
            </div>
            <div className="note-color-picker">{noteColors.map((color) => <button key={color} style={{ background: color }} className={editingEvent.color === color ? "selected" : ""} onClick={() => setEditingEvent({ ...editingEvent, color })} />)}</div>
            <div className="modal-actions"><button className="wide-action secondary" onClick={() => setEditingEvent(null)}>Cancel</button><button className="wide-action" onClick={saveEvent}><Save size={15} /> Save event</button></div>
          </div>
        </div>
      )}
    </div>
  );
}

function PageTitle({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle: string }) {
  return <div className="page-title-block"><span>{eyebrow}</span><h1>{title}</h1><p>{subtitle}</p></div>;
}

function FeatureCard({ variant, icon, art, number, title, subtitle, onClick }: {
  variant: "music" | "focus" | "explore" | "launch";
  icon: ReactNode;
  art: ReactNode;
  number: string;
  title: string;
  subtitle: string;
  onClick: () => void;
}) {
  return (
    <button className={`feature-card feature-card-${variant}`} onClick={onClick}>
      <div className="feature-top">
        <div className="feature-icon">{icon}</div>
        <span>{number}</span>
      </div>

      <div className={`feature-art feature-art-${variant}`}>
        <div className="feature-art-glow" />
        <div className="feature-art-orbit feature-orbit-one" />
        <div className="feature-art-orbit feature-orbit-two" />
        <div className="feature-art-core">{art}</div>

        {variant === "music" && (
          <div className="feature-equalizer">
            <i /><i /><i /><i /><i /><i /><i />
          </div>
        )}

        {variant === "focus" && (
          <div className="feature-art-caption">25:00 · DEEP FOCUS</div>
        )}

        {variant === "explore" && (
          <div className="feature-network">
            <i /><i /><i /><i />
          </div>
        )}

        {variant === "launch" && (
          <div className="feature-app-dots">
            <i /><i /><i /><i />
          </div>
        )}
      </div>

      <div className="feature-bottom">
        <div>
          <strong>{title}</strong>
          <span>{subtitle}</span>
        </div>
        <ChevronRight size={18} />
      </div>
    </button>
  );
}

function MusicWidget({ media, onControl }: { media: any; onControl: (action: "play" | "pause" | "toggle" | "next" | "previous") => void }) {
  return <div className="music-widget"><AlbumArt /><div className="music-widget-info"><span className="music-source"><Radio size={12} /> {media?.available ? "WINDOWS MEDIA SESSION" : "WAITING FOR MUSIC"}</span><strong>{media?.title || "Nothing playing right now"}</strong><span>{media?.artist || "Start music in Spotify or your browser"}</span></div><div className="music-widget-controls"><button onClick={() => onControl("previous")}><SkipBack size={17} /></button><button className="play-control" onClick={() => onControl("toggle")}>{media?.status === "Playing" ? <Pause size={18} /> : <Play size={18} />}</button><button onClick={() => onControl("next")}><SkipForward size={17} /></button></div><div className="music-widget-source">{media?.available ? media.source : "NO ACTIVE SESSION"}</div></div>;
}

function MusicPage({ media, source, onControl }: { media: any; source: string; onControl: (action: "play" | "pause" | "toggle" | "next" | "previous") => void }) {
  const playing = media?.status === "Playing";
  const duration = media?.duration || 0;
  const position = media?.position || 0;
  const progress = duration > 0 ? Math.min(100, position / duration * 100) : 0;
  return <>
    <PageTitle eyebrow="YOUR SOUNDTRACK, EVERYWHERE" title="Music Center" subtitle="One place to control music playing across your Windows desktop." />
    <div className="music-page-grid">
      <section className="music-hero"><div className="music-hero-glow" /><div className="music-big-art"><AlbumArt large /></div><div className="music-details"><span className="music-source"><Radio size={13} /> GLOBAL MEDIA CONTROL · {source}</span><h2>{media?.title || "Your next favorite moment."}</h2><p>{media?.artist || "Play something on Spotify, YouTube, or YouTube Music."}</p><span className="music-album">{media?.album || "NAMIC MUSIC CENTER"}</span><div className="music-progress"><div><i style={{ width: `${progress}%` }} /></div><section><span>{formatTime(position)}</span><span>{formatTime(duration)}</span></section></div><div className="music-controls"><button onClick={() => onControl("previous")}><SkipBack size={22} /></button><button className="music-play" onClick={() => onControl("toggle")}>{playing ? <Pause size={23} /> : <Play size={23} />}</button><button onClick={() => onControl("next")}><SkipForward size={22} /></button></div><div className="music-status">{playing ? <><i /> NOW PLAYING</> : "MEDIA PAUSED / IDLE"}</div></div></section>
      <section className="glass-panel music-sources-panel"><div className="panel-title"><Headphones /><div><strong>Connected media sources</strong><span>Windows media sessions detected automatically</span></div></div>
        {[{ name: "Spotify Desktop", detail: "Native Windows media session", color: "#1ed760", letter: "S" }, { name: "Spotify Web", detail: "Browser media session", color: "#1ed760", letter: "S" }, { name: "YouTube", detail: "Browser media session", color: "#ff5353", letter: "Y" }, { name: "YouTube Music", detail: "Browser media session", color: "#ff477e", letter: "M" }].map((item) => <div className="source-row" key={item.name}><div className="source-letter" style={{ color: item.color }}>{item.letter}</div><div><strong>{item.name}</strong><span>{item.detail}</span></div><span className="source-state">{media?.available && (media.source || "").toLowerCase().includes(item.name.split(" ")[0].toLowerCase()) ? "ACTIVE" : "READY"}</span></div>)}
        <p className="subtle-note">Only sessions exposed by Windows can be controlled. Start playback in the app or browser if no session appears.</p>
        <div className="volume-controls"><span><Volume2 size={16} /> SYSTEM VOLUME</span><button onClick={() => window.namic.adjustVolume("down")}><span>−</span></button><button onClick={() => window.namic.adjustVolume("up")}><span>+</span></button><button onClick={() => window.namic.adjustVolume("mute")}><VolumeX size={15} /></button></div>
      </section>
    </div>
  </>;
}

function AlbumArt({ large = false }: { large?: boolean }) {
  return <div className={`album-art ${large ? "large" : ""}`}><div className="album-art-orb orb-a" /><div className="album-art-orb orb-b" /><div className="album-art-orb orb-c" /><div className="album-art-lines" /><span>N</span></div>;
}

function MonitorCard({ title, value, icon, progress, color }: { title: string; value: string; icon: ReactNode; progress?: number; color: string }) {
  return <div className={`glass-panel monitor-card ${color}`}><div className="panel-title">{icon}<div><strong>{title}</strong><span>LIVE READING</span></div></div><div className="monitor-value">{value}</div>{progress !== undefined && <div className="tile-progress"><i style={{ width: `${progress}%` }} /></div>}</div>;
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return <div className="info-row"><span>{label}</span><strong>{value}</strong></div>;
}

function Toggle({ value, onChange }: { value: boolean; onChange: (value: boolean) => void }) {
  return <button className={`toggle ${value ? "on" : ""}`} onClick={() => onChange(!value)} aria-pressed={value}><i /></button>;
}

function FlagIcon() {
  return <span style={{ fontSize: 17, fontWeight: 800 }}>⚑</span>;
}

export default App;



