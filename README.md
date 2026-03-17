# ⚓ TriageAnchor

> Cure "friction switches" and context evaporation. An instant, local-first scratchpad and decision log — right in your browser.

![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-4285F4?style=flat-square&logo=googlechrome&logoColor=white)
![Manifest V3](https://img.shields.io/badge/Manifest-V3-green?style=flat-square)
![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-purple?style=flat-square)
![Local First](https://img.shields.io/badge/Data-Local--First-orange?style=flat-square)
![Size](https://img.shields.io/badge/Size-%3C200KB-blue?style=flat-square)

---

## What It Does

Digital workers lose hours every week to two invisible killers:

- **Friction switches** — the mental cost of switching context to capture a thought
- **Context evaporation** — decisions made without a record, re-debated endlessly later

TriageAnchor solves both. Press a shortcut, capture the thought, triage it later, log decisions permanently.

---

## Features

### 1. ⚡ DOM-Injected Capture Scratchpad
Press `Ctrl+Shift+K` (or `⌘⇧K` on Mac) on **any webpage**. A minimal floating scratchpad appears over the current page. Type your thought, press `Enter`. The note — along with the source URL and a timestamp — is instantly saved to your local IndexedDB.

### 2. 📥 Inbox Triage (Popup)
Click the extension icon to open the triage popup. Every unprocessed capture sits in the **Inbox** and must be actioned:
- **Promote → Daily Task** — push it into today's focus list
- **Send → Decision Log** — escalate it to the structured ledger
- **Delete** — discard it

### 3. ✅ Daily 3 Constraint (Popup)
A dedicated tab for today's active tasks. Hard-capped at **exactly 3 active tasks**. The UI physically prevents adding more until you complete or delete one. Visual slot indicators show your current capacity at a glance.

### 4. ⚖️ Structured Decision Ledger (Options Page)
A full-page historical ledger that enforces a strict 3-field schema before saving any decision:

| Field | Purpose |
|---|---|
| **The Decision** | What was decided — declarative and specific |
| **The Rationale** | Why — what alternatives were considered |
| **Revisit Trigger** | When or what metric should prompt re-evaluation |

Includes full-text search and a **CSV export** for local backup.

---

## Tech Stack

| Concern | Choice | Why |
|---|---|---|
| Storage | `IndexedDB` (native) | Persistent, local, no quota limits vs. `localStorage` |
| Bridge | `chrome.storage.local` | Content scripts can't share an IndexedDB with extension pages; `storage` bridges the gap |
| Styling | Vanilla CSS with variables | Zero overhead, instant load, full control |
| Logic | Vanilla JS (ES2020) | No build step, no bundler, no framework tax |
| Extension API | Manifest V3 | Required by Chrome; uses `scripting` + `activeTab` for minimal permissions |

**Zero external dependencies. Zero network requests. Zero servers.**

---

## Installation (Development)

```bash
git clone https://github.com/YOUR_USERNAME/TriageAnchor.git
```

1. Open Chrome and navigate to `chrome://extensions`
2. Toggle **Developer mode** on (top-right)
3. Click **Load unpacked**
4. Select the cloned `TriageAnchor/` directory

That's it — no `npm install`, no build step.

---

## Usage

### Capture a thought
Press `Ctrl+Shift+K` / `⌘⇧K` on any page → type → `Enter` to save, `Esc` to cancel.

### Triage your inbox
Click the toolbar icon → **Inbox tab** → process each capture.

### Manage your Daily 3
Click the toolbar icon → **Daily 3 tab** → add up to 3 tasks, check them off as you go.

### Log a decision
Click the toolbar icon → gear icon (top right) → fill in all 3 required fields → **Commit to Ledger**.

### Export your decisions
Options page → **Export CSV** button → downloads a dated `.csv` file.

---

## Permissions

TriageAnchor requests only what it needs:

| Permission | Why |
|---|---|
| `storage` | Bridge captures from content script → extension IndexedDB via `chrome.storage.local` |
| `activeTab` | Read the current tab's URL to attach to captures |
| `scripting` | Inject the scratchpad UI when the keyboard shortcut fires |

No `tabs`, no `history`, no `cookies`, no remote code, no analytics.

---

## Project Structure

```
TriageAnchor/
├── manifest.json      # MV3 manifest — permissions, shortcuts, entry points
├── background.js      # Service worker — keyboard shortcut → content script relay
├── content.js         # DOM-injected floating scratchpad
├── db.js              # Shared IndexedDB layer (Inbox, Daily Tasks, Decisions)
├── popup.html         # Triage popup markup
├── popup.js           # Inbox processing + Daily 3 logic
├── options.html       # Decision Ledger full-page markup
├── options.js         # Ledger logic + CSV export
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

---

## Data Model

All data lives in a single `IndexedDB` database: `TriageAnchorDB`.

```
TriageAnchorDB (v1)
├── inbox
│   ├── id          (autoIncrement PK)
│   ├── text        string
│   ├── url         string
│   └── createdAt   timestamp (ms)
│
├── daily_tasks
│   ├── id          (autoIncrement PK)
│   ├── text        string
│   ├── date        "YYYY-MM-DD"
│   ├── completed   boolean
│   ├── createdAt   timestamp (ms)
│   └── completedAt timestamp (ms) | undefined
│
└── decisions
    ├── id          (autoIncrement PK)
    ├── decision    string (required)
    ├── rationale   string (required)
    ├── revisit     string (required)
    └── createdAt   timestamp (ms)
```

---

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+Shift+K` / `⌘⇧K` | Toggle capture scratchpad |
| `Enter` (in scratchpad) | Save and dismiss |
| `Esc` (in scratchpad) | Dismiss without saving |

You can customize the shortcut at `chrome://extensions/shortcuts`.

---

## Contributing

Contributions are welcome. Please open an issue before submitting a large PR so we can align on direction.

```bash
# No build step needed — just edit and reload the extension in chrome://extensions
```

---

## License

MIT — see [LICENSE](LICENSE)

---

## Roadmap

- [ ] Firefox / Manifest V2 compatibility layer
- [ ] Configurable Daily N (not just 3)
- [ ] Tag/label support on inbox captures
- [ ] Import CSV back into the ledger
- [ ] Revisit trigger reminders via `chrome.alarms`
