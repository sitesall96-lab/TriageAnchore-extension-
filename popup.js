/**
 * TriageAnchor — Popup Script
 * Handles Inbox and Daily 3 views.
 * Bridges chrome.storage.local captures → IndexedDB.
 */

'use strict';

// ─── Toast ────────────────────────────────────────────────────────────────────
let toastTimer;
function showToast(msg, duration = 2000) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), duration);
}

// ─── Tabs ─────────────────────────────────────────────────────────────────────
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(`panel-${tab.dataset.tab}`).classList.add('active');
  });
});

// ─── Options link ─────────────────────────────────────────────────────────────
document.getElementById('open-options').addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

// ─── Date helpers ─────────────────────────────────────────────────────────────
function fmtTime(ts) {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
function fmtDate(ts) {
  return new Date(ts).toLocaleDateString([], { month: 'short', day: 'numeric' });
}
function truncUrl(url, max = 40) {
  try {
    const u = new URL(url);
    const short = u.hostname + u.pathname;
    return short.length > max ? short.slice(0, max) + '…' : short;
  } catch {
    return url.slice(0, max);
  }
}

// ─── Bridge: chrome.storage.local → IndexedDB ─────────────────────────────────
async function drainStorageBridge() {
  return new Promise(resolve => {
    chrome.storage.local.get(null, async (items) => {
      const inboxKeys = Object.keys(items).filter(k => k.startsWith('inbox_'));
      for (const key of inboxKeys) {
        const item = items[key];
        await addInboxItem(item.text, item.url);
        await chrome.storage.local.remove(key);
      }
      resolve(inboxKeys.length);
    });
  });
}

// ─── INBOX ────────────────────────────────────────────────────────────────────
async function renderInbox() {
  await drainStorageBridge();
  const items = await getAllInboxItems();
  const list = document.getElementById('inbox-list');
  const empty = document.getElementById('inbox-empty');
  const badge = document.getElementById('inbox-badge');

  // Clear existing cards but keep empty state
  list.querySelectorAll('.inbox-card').forEach(el => el.remove());
  badge.textContent = items.length;

  if (items.length === 0) {
    empty.style.display = '';
    return;
  }
  empty.style.display = 'none';

  // Sort newest first
  [...items].sort((a, b) => b.createdAt - a.createdAt).forEach(item => {
    const card = document.createElement('div');
    card.className = 'inbox-card';
    card.dataset.id = item.id;
    card.innerHTML = `
      <div class="inbox-text">${escHtml(item.text)}</div>
      <div class="inbox-meta">
        <span class="meta-url" title="${escHtml(item.url)}">${truncUrl(item.url)}</span>
        <span class="meta-time">${fmtDate(item.createdAt)} ${fmtTime(item.createdAt)}</span>
      </div>
      <div class="inbox-actions">
        <button class="btn-sm promote" data-action="promote">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M5 12l5 5L19 7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
          Daily Task
        </button>
        <button class="btn-sm decide" data-action="decide">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M12 2v20M2 12h20" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
          Decision
        </button>
        <button class="btn-sm del" data-action="delete">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M18 6L6 18M6 6l12 12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
          Delete
        </button>
      </div>
    `;

    card.querySelector('[data-action="promote"]').addEventListener('click', async () => {
      try {
        await addDailyTask(item.text);
        await deleteInboxItem(item.id);
        showToast('Promoted to Daily 3 ✓');
        await renderInbox();
        await renderDailyTasks();
      } catch (err) {
        if (err.message === 'LIMIT_REACHED') {
          showToast('Daily 3 is full — complete a task first', 2500);
        }
      }
    });

    card.querySelector('[data-action="decide"]').addEventListener('click', async () => {
      // Store the pre-fill text and open options
      await chrome.storage.local.set({ _prefill_decision: item.text });
      await deleteInboxItem(item.id);
      chrome.runtime.openOptionsPage();
      showToast('Opening Decision Ledger…');
      await renderInbox();
    });

    card.querySelector('[data-action="delete"]').addEventListener('click', async () => {
      await deleteInboxItem(item.id);
      card.style.transition = 'opacity 0.2s, transform 0.2s';
      card.style.opacity = '0';
      card.style.transform = 'translateX(-8px)';
      setTimeout(async () => { await renderInbox(); }, 220);
    });

    list.appendChild(card);
  });
}

// ─── DAILY TASKS ──────────────────────────────────────────────────────────────
async function renderDailyTasks() {
  const tasks = await getTodayTasks();
  const list  = document.getElementById('task-list');
  const empty = document.getElementById('task-empty');
  const badge = document.getElementById('daily-badge');
  const limitWarn = document.getElementById('limit-warn');
  const addInput  = document.getElementById('add-task-input');
  const addBtn    = document.getElementById('add-task-btn');

  const active    = tasks.filter(t => !t.completed);
  const completed = tasks.filter(t =>  t.completed);

  badge.textContent = active.length;

  // Update slot indicators
  for (let i = 1; i <= 3; i++) {
    const slot = document.getElementById(`slot-${i}`);
    slot.classList.toggle('filled', i <= active.length);
  }

  // Limit enforcement
  const atLimit = active.length >= 3;
  addInput.disabled = atLimit;
  addBtn.disabled   = atLimit;
  limitWarn.classList.toggle('visible', atLimit);

  list.querySelectorAll('.task-item').forEach(el => el.remove());

  const allTasks = [...active.sort((a,b) => a.createdAt - b.createdAt),
                    ...completed.sort((a,b) => b.completedAt - a.completedAt)];

  if (allTasks.length === 0) {
    empty.style.display = '';
    return;
  }
  empty.style.display = 'none';

  allTasks.forEach(task => {
    const el = document.createElement('div');
    el.className = `task-item${task.completed ? ' completed' : ''}`;
    el.dataset.id = task.id;
    el.innerHTML = `
      <div class="task-check" title="Mark complete">
        ${task.completed ? `<svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M5 12l5 5L19 7" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>` : ''}
      </div>
      <span class="task-text">${escHtml(task.text)}</span>
      <button class="task-del" title="Delete">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M18 6L6 18M6 6l12 12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
      </button>
    `;

    if (!task.completed) {
      el.querySelector('.task-check').addEventListener('click', async () => {
        await completeDailyTask(task.id);
        await renderDailyTasks();
        showToast('Task completed ✓');
      });
    }

    el.querySelector('.task-del').addEventListener('click', async () => {
      await deleteDailyTask(task.id);
      el.style.transition = 'opacity 0.2s';
      el.style.opacity = '0';
      setTimeout(async () => { await renderDailyTasks(); }, 200);
    });

    list.appendChild(el);
  });
}

// ─── Add Task ─────────────────────────────────────────────────────────────────
document.getElementById('add-task-btn').addEventListener('click', addTaskHandler);
document.getElementById('add-task-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') addTaskHandler();
});

async function addTaskHandler() {
  const input = document.getElementById('add-task-input');
  const text = input.value.trim();
  if (!text) return;
  try {
    await addDailyTask(text);
    input.value = '';
    await renderDailyTasks();
    showToast('Task added');
  } catch (err) {
    if (err.message === 'LIMIT_REACHED') {
      showToast('Max 3 active tasks. Finish one first.', 2500);
    }
  }
}

// ─── Utility ─────────────────────────────────────────────────────────────────
function escHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// ─── Init ─────────────────────────────────────────────────────────────────────
(async function init() {
  await renderInbox();
  await renderDailyTasks();

  // Re-check inbox whenever storage changes (new capture from content script)
  chrome.storage.onChanged.addListener(async (changes) => {
    const hasNewCapture = Object.keys(changes).some(k => k.startsWith('inbox_'));
    if (hasNewCapture) await renderInbox();
  });
})();
