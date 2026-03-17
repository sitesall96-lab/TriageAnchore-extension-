# Changelog

All notable changes to TriageAnchor will be documented here.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).
This project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.0.0] — 2025-03-17

### Added
- DOM-injected floating scratchpad triggered by `Ctrl+Shift+K` / `⌘⇧K`
- Captures save text, source URL, and timestamp to local IndexedDB
- Popup triage inbox — promote to Daily Task, send to Decision Log, or delete
- Daily 3 tab with hard cap of 3 active tasks, visual slot indicators
- Full-page Decision Ledger enforcing 3-field schema (Decision, Rationale, Revisit Trigger)
- Full-text search across decision history
- CSV export with dated filename
- Inbox pre-fill when promoting a capture to a decision
- `chrome.storage.local` bridge for content script → extension IndexedDB communication
- Zero external dependencies, zero network requests
- Manifest V3 compliant with minimal permissions (`storage`, `activeTab`, `scripting`)
