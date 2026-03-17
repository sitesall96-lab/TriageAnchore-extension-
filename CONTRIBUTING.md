# Contributing to TriageAnchor

Thanks for your interest in contributing. This is a zero-dependency, no-build-step project — keep it that way.

## Ground Rules

1. **No frameworks.** Vanilla JS, HTML, CSS only. No React, Vue, Tailwind, or npm packages.
2. **No external requests.** All data stays local. No analytics, no telemetry, no CDN calls.
3. **MV3 only.** All new code must be Manifest V3 compatible.
4. **Stay under 200KB** total unpacked extension size.

## Getting Started

```bash
git clone https://github.com/YOUR_USERNAME/TriageAnchor.git
cd TriageAnchor
```

Load the extension in Chrome:
1. `chrome://extensions` → Developer mode ON
2. Load unpacked → select the repo folder
3. Edit files → click the refresh icon on the extension card to reload

No build step. No `npm install`. Just edit and reload.

## Pull Request Process

1. Open an issue first for anything non-trivial so we can discuss approach
2. Keep PRs focused — one feature or fix per PR
3. Update `CHANGELOG.md` under `[Unreleased]`
4. Update `README.md` if you're changing user-facing behaviour
5. Test on Chrome stable before submitting

## Reporting Bugs

Please include:
- Chrome version (`chrome://version`)
- Steps to reproduce
- Expected vs. actual behaviour
- Any console errors (right-click extension icon → Inspect popup)

## Code Style

- 2-space indentation
- Single quotes for strings
- Semicolons
- Descriptive variable names — no single-letter variables outside loop counters
- Comments for non-obvious logic, especially anything touching IndexedDB or the MV3 service worker lifecycle
