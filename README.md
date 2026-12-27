# NAMIC — Your Desktop Control Center

**One App. Everything You Need.**

NAMIC is a modern Windows desktop application designed to bring everyday tools, productivity features, media controls, and system utilities into one unified workspace.

Built with **Electron, React, and TypeScript**, NAMIC combines a modern interface, customizable appearance, floating desktop controls, and practical Windows integrations in one application.

**Less switching. More doing.**

---

## Overview

NAMIC is designed to make everyday desktop activities simpler, faster, and more organized.

Instead of opening multiple applications for basic tasks, NAMIC brings essential tools together in one convenient desktop experience.

From controlling music and managing productivity to accessing Windows settings and using floating desktop shortcuts, NAMIC provides a centralized control center for your Windows desktop.

## Features

### Dashboard
- Centralized overview of desktop utilities.
- Quick access to frequently used features.
- System information at a glance.
- Convenient navigation between application modules.

### Music Center
- Control supported Windows media sessions.
- Play, pause, next, and previous controls.
- System volume up and down controls.
- Display currently playing track information.
- Show track title, artist, and album information when available.
- Support for compatible media sources such as Spotify and YouTube.
- Integration with Windows Global System Media Transport Controls (GSMTC).

### Floating Orb & AssistiveTouch-Style Control Center
- Compact floating NAMIC button.
- Always-on-top desktop experience.
- Draggable floating button.
- Quick access to desktop utilities.
- Expandable floating control menu.
- Customizable floating interface.
- Quick access to the main NAMIC application.
- Convenient interaction without opening the full application window.

### Quick Settings
- Wi-Fi settings shortcut.
- Airplane Mode settings shortcut.
- Location and GPS settings shortcut.
- Screenshot and screen capture shortcut.
- System volume controls.
- Quick access to Windows settings.

### Floating Music Player
- Currently playing song information.
- Music playback controls.
- Previous and next track controls.
- Volume adjustment.
- Track progress display.
- Album artwork when available.

### Live Lyrics
- Automatic lyrics lookup for supported songs.
- Integration with LRCLIB.
- Timestamp-based synchronized lyrics.
- Highlighting of the currently playing lyric line.
- Lyrics display alongside music playback.
- Lyrics availability information when a song cannot be matched.

### App Launcher
- Discover installed Windows applications.
- Launch applications directly from NAMIC.
- Refresh the installed application list.

### Web Hub
- Quick access to frequently visited websites.
- Centralized shortcuts to online services.
- Convenient access to commonly used platforms.

### Productivity Center
- Task management.
- Personal notes.
- Countdown timer.
- Stopwatch.
- Reminder notifications.
- Local storage for productivity data.

### Calendar
- Monthly calendar view.
- Event management.
- Personal scheduling and reminders.

### Weather Center
- Weather information in one convenient interface.

### Calculator
- Built-in calculator for everyday calculations.

### System Monitor
- System information overview.
- Desktop system monitoring utilities.

### Customization
- Multiple accent color presets.
- Custom theme colors.
- Personalized application appearance.
- Modern glass-inspired interface.
- Animated UI elements and transitions.

---

## Technology Stack

| Technology | Purpose |
|---|---|
| Electron | Desktop application framework |
| React | User interface |
| TypeScript | Application logic and type safety |
| Vite | Development and build tooling |
| Zustand | State management |
| Framer Motion | UI animations |
| Lucide React | Icon library |
| CSS | Styling and visual design |
| Windows PowerShell | Windows system integration |
| sql.js | Local database |
| Windows GSMTC | Media session integration |
| LRCLIB | Lyrics lookup |

---

## Getting Started

### Requirements

Make sure you have installed:

- [Node.js](https://nodejs.org/)
- [Git](https://git-scm.com/)
- [Visual Studio Code](https://code.visualstudio.com/)

### Installation

Clone the repository:

```bash
git clone https://github.com/RayanHakim/Namic.git
```

Navigate into the project directory:

```bash
cd Namic
```

Install dependencies:

```bash
npm install
```

### Run in Development Mode

```bash
npm run dev
```

### TypeScript Check

```bash
npm run typecheck
```

### Build the Application

```bash
npm run build
```

### Create Windows Installer

```bash
npm run dist
```

The generated installer and packaged application will be available in the `release` directory.

---

## Project Structure

```text
Namic/
├── src/
│   ├── main/
│   │   └── index.ts
│   ├── preload/
│   │   ├── index.ts
│   │   └── types.ts
│   ├── renderer/
│   │   ├── App.tsx
│   │   └── styles/
│   │       └── global.css
│   └── shared/
├── package.json
├── electron.vite.config.ts
├── tsconfig.json
└── README.md
```

---

## Platform

**Currently designed for Windows desktop.**

Some features depend on Windows system APIs, PowerShell integration, internet connectivity, compatible media sessions, and available lyrics data.

Quick Settings shortcuts may open the corresponding Windows settings pages depending on the functionality supported by the system.

---

## Project Vision

NAMIC brings productivity, entertainment, personalization, music controls, and everyday desktop utilities together in one unified application.

Designed to make desktop interactions more convenient, organized, and accessible.

**One App. Everything You Need.**

**Less switching. More doing.**

---

## Author

**Rayan Hakim**

GitHub: [@RayanHakim](https://github.com/RayanHakim)

Project Repository: [NAMIC](https://github.com/RayanHakim/Namic)

---

*NAMIC — Your Desktop Control Center.*
