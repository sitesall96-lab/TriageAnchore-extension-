/**
 * TriageAnchor — Content Script
 * Injects a floating scratchpad into any webpage on Ctrl/Cmd+Shift+K.
 * Saves captured text + URL + timestamp to IndexedDB via chrome.storage messaging.
 */

(function () {
  'use strict';

  const OVERLAY_ID = 'triage-anchor-overlay';

  // ── Guard: only inject once ───────────────────────────────────────────────
  if (document.getElementById(OVERLAY_ID)) {
    const existing = document.getElementById(OVERLAY_ID);
    if (existing.style.display === 'none' || existing.getAttribute('data-hidden') === 'true') {
      showOverlay();
    } else {
      hideOverlay();
    }
    return;
  }

  // ── Inject styles ─────────────────────────────────────────────────────────
  const style = document.createElement('style');
  style.textContent = `
    #triage-anchor-overlay {
      all: initial;
      position: fixed;
      inset: 0;
      z-index: 2147483647;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: 'Georgia', 'Times New Roman', serif;
      pointer-events: none;
    }
    #triage-anchor-overlay[data-hidden="true"] {
      display: none !important;
    }
    #triage-anchor-backdrop {
      all: initial;
      position: absolute;
      inset: 0;
      background: rgba(10, 10, 18, 0.72);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      pointer-events: auto;
      animation: ta-fade-in 0.18s ease forwards;
    }
    #triage-anchor-card {
      all: initial;
      position: relative;
      z-index: 1;
      width: min(580px, 90vw);
      background: #0f0f17;
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 14px;
      padding: 28px 28px 22px;
      box-shadow:
        0 0 0 1px rgba(255,255,255,0.04),
        0 32px 80px rgba(0,0,0,0.6),
        0 0 60px rgba(99,84,210,0.08);
      pointer-events: auto;
      animation: ta-slide-up 0.22s cubic-bezier(0.22,1,0.36,1) forwards;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    #triage-anchor-header {
      all: initial;
      display: flex;
      align-items: center;
      gap: 10px;
      font-family: 'Georgia', serif;
    }
    #triage-anchor-anchor-icon {
      all: initial;
      width: 22px;
      height: 22px;
      display: block;
    }
    #triage-anchor-title {
      all: initial;
      font-family: 'Georgia', 'Times New Roman', serif;
      font-size: 13px;
      font-weight: normal;
      color: rgba(255,255,255,0.45);
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    #triage-anchor-textarea {
      all: initial;
      display: block;
      width: 100%;
      min-height: 100px;
      background: rgba(255,255,255,0.04);
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 8px;
      color: #e8e6f0;
      font-family: 'Georgia', 'Times New Roman', serif;
      font-size: 16px;
      line-height: 1.6;
      padding: 14px 16px;
      resize: none;
      outline: none;
      box-sizing: border-box;
      transition: border-color 0.15s;
      caret-color: #a094e0;
    }
    #triage-anchor-textarea::placeholder {
      color: rgba(255,255,255,0.2);
    }
    #triage-anchor-textarea:focus {
      border-color: rgba(160,148,224,0.5);
      box-shadow: 0 0 0 3px rgba(99,84,210,0.12);
    }
    #triage-anchor-footer {
      all: initial;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    #triage-anchor-url {
      all: initial;
      font-family: 'Georgia', serif;
      font-size: 11px;
      color: rgba(255,255,255,0.25);
      max-width: 340px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      display: block;
    }
    #triage-anchor-hints {
      all: initial;
      display: flex;
      gap: 10px;
      align-items: center;
    }
    .ta-kbd {
      all: initial;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-family: 'Georgia', serif;
      font-size: 11px;
      color: rgba(255,255,255,0.3);
    }
    .ta-kbd kbd {
      all: initial;
      font-family: 'Georgia', serif;
      display: inline-block;
      background: rgba(255,255,255,0.07);
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 4px;
      padding: 1px 6px;
      font-size: 10px;
      color: rgba(255,255,255,0.45);
      letter-spacing: 0.03em;
    }
    #triage-anchor-save-btn {
      all: initial;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: rgba(99,84,210,0.85);
      color: #fff;
      font-family: 'Georgia', serif;
      font-size: 13px;
      letter-spacing: 0.04em;
      padding: 8px 18px;
      border-radius: 7px;
      cursor: pointer;
      transition: background 0.15s, transform 0.1s;
      border: 1px solid rgba(255,255,255,0.1);
    }
    #triage-anchor-save-btn:hover {
      background: rgba(99,84,210,1);
    }
    #triage-anchor-save-btn:active {
      transform: scale(0.97);
    }
    #triage-anchor-toast {
      all: initial;
      position: absolute;
      bottom: -50px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(99,84,210,0.9);
      color: white;
      font-family: 'Georgia', serif;
      font-size: 13px;
      padding: 8px 20px;
      border-radius: 99px;
      white-space: nowrap;
      opacity: 0;
      transition: opacity 0.2s;
      pointer-events: none;
    }
    @keyframes ta-fade-in {
      from { opacity: 0 } to { opacity: 1 }
    }
    @keyframes ta-slide-up {
      from { opacity: 0; transform: translateY(16px) scale(0.97) }
      to   { opacity: 1; transform: translateY(0) scale(1) }
    }
  `;
  document.head.appendChild(style);

  // ── Build overlay DOM ─────────────────────────────────────────────────────
  const overlay = document.createElement('div');
  overlay.id = OVERLAY_ID;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'TriageAnchor capture');

  overlay.innerHTML = `
    <div id="triage-anchor-backdrop"></div>
    <div id="triage-anchor-card">
      <div id="triage-anchor-header">
        <svg id="triage-anchor-anchor-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0 6v2m0 0C8.13 12 5 15.13 5 19h2c0-2.76 2.24-5 5-5s5 2.24 5 5h2c0-3.87-3.13-7-7-7z" fill="rgba(160,148,224,0.7)"/>
        </svg>
        <span id="triage-anchor-title">Capture Thought</span>
      </div>
      <textarea
        id="triage-anchor-textarea"
        placeholder="What's on your mind? (Enter to save, Esc to cancel)"
        rows="4"
        spellcheck="true"
      ></textarea>
      <div id="triage-anchor-footer">
        <span id="triage-anchor-url"></span>
        <div id="triage-anchor-hints">
          <span class="ta-kbd"><kbd>Enter</kbd> save</span>
          <span class="ta-kbd"><kbd>Esc</kbd> cancel</span>
        </div>
      </div>
      <div id="triage-anchor-toast">Anchored ✓</div>
    </div>
  `;

  document.body.appendChild(overlay);

  // ── Refs ──────────────────────────────────────────────────────────────────
  const backdrop = document.getElementById('triage-anchor-backdrop');
  const textarea  = document.getElementById('triage-anchor-textarea');
  const urlLabel  = document.getElementById('triage-anchor-url');
  const toast     = document.getElementById('triage-anchor-toast');

  // ── Helpers ───────────────────────────────────────────────────────────────
  function showOverlay() {
    overlay.removeAttribute('data-hidden');
    overlay.style.display = '';
    urlLabel.textContent = window.location.href;
    textarea.value = '';
    setTimeout(() => textarea.focus(), 60);
  }

  function hideOverlay() {
    overlay.setAttribute('data-hidden', 'true');
    textarea.blur();
  }

  function showToast(msg) {
    toast.textContent = msg;
    toast.style.opacity = '1';
    setTimeout(() => { toast.style.opacity = '0'; }, 1600);
  }

  async function saveAndClose() {
    const text = textarea.value.trim();
    if (!text) { hideOverlay(); return; }

    try {
      // Send to background/popup via chrome.storage (content scripts can't open IndexedDB
      // owned by the extension directly — we bridge via chrome.storage.local)
      const key = `inbox_${Date.now()}`;
      const item = { text, url: window.location.href, createdAt: Date.now() };
      await chrome.storage.local.set({ [key]: item });
      showToast('Anchored ✓');
      setTimeout(hideOverlay, 500);
    } catch (err) {
      console.error('[TriageAnchor] Save failed:', err);
      showToast('Error — check console');
    }
  }

  // ── Events ────────────────────────────────────────────────────────────────
  textarea.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      saveAndClose();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      hideOverlay();
    }
  });

  backdrop.addEventListener('click', hideOverlay);

  // ── Listen for toggle from background ────────────────────────────────────
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'TRIAGE_ANCHOR_TOGGLE') {
      if (overlay.getAttribute('data-hidden') === 'true' || overlay.style.display === 'none') {
        showOverlay();
      } else {
        hideOverlay();
      }
    }
  });

  // Show immediately on first injection (triggered by shortcut)
  showOverlay();
})();
