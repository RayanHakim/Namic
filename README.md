# NAMIC — Your Desktop Control Center

**One App. Everything You Need.**

NAMIC is a modern Windows desktop application designed to bring everyday tools, productivity features, media controls, and useful utilities into one unified workspace.

Built with Electron, React, and TypeScript, NAMIC combines a clean interface, customizable appearance, and practical desktop functionality in one application.

---

## Overview

NAMIC is designed to make everyday desktop activities simpler, faster, and more organized.

Instead of opening multiple applications for basic tasks, NAMIC brings essential tools together in one convenient desktop experience.

## Features

### Dashboard
- Centralized overview of your desktop utilities.
- Quick access to frequently used features.
- System information at a glance.

### Music Center
- Control supported Windows media sessions.
- Play, pause, next, and previous controls.
- System volume controls.
- Support for compatible media sources such as Spotify and YouTube.

### Floating Island
- Compact floating desktop interface.
- Quick media controls.
- Always-on-top experience.
- Quick access to the main NAMIC application.

### App Launcher
- Discover installed Windows applications.
- Launch applications directly from NAMIC.
- Refresh the installed application list.

### Web Hub
- Quick access to frequently visited websites.
- Centralized shortcuts to your favorite online services.

### Productivity
- Task management.
- Personal notes.
- Countdown timer.
- Stopwatch.
- Reminder notifications.

### Calendar
- Monthly calendar view.
- Event management.
- Personal scheduling and reminders.

### Weather Center
- Weather information in one convenient interface.

### Calculator
- Built-in calculator for everyday calculations.

### Customization
- Multiple accent color presets.
- Custom theme colors.
- Personalized application appearance.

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

### Build the Application

```bash
npm run build
```

### Create Windows Installer

```bash
npm run dist
```

The generated installer will be available in the build output directory.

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

## Development Workflow

To update your local repository:

```bash
git pull origin main
```

After making changes:

```bash
git add .
git commit -m "Update NAMIC"
git push origin main
```

---

## Platform

**Currently designed for:** Windows desktop.

Some features depend on Windows system APIs and compatible media sessions.

---

## Project Vision

NAMIC aims to become an all-in-one desktop control center that combines productivity, entertainment, personalization, and everyday utilities into one seamless experience.

**Less switching. More doing.**

---

## Author

**Rayan Hakim**

GitHub: [@RayanHakim](https://github.com/RayanHakim)

Project Repository: [NAMIC](https://github.com/RayanHakim/Namic)

---

*NAMIC — Your Desktop Control Center.*
