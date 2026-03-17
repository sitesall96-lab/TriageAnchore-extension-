/**
 * TriageAnchor — Local-first IndexedDB layer
 * Shared across popup, options, and content contexts via chrome.storage messaging.
 * Direct DB access is used from popup.js and options.js (extension pages).
 */

const DB_NAME = 'TriageAnchorDB';
const DB_VERSION = 1;

let _db = null;

function openDB() {
  return new Promise((resolve, reject) => {
    if (_db) return resolve(_db);
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;

      // INBOX — raw captures from the DOM scratchpad
      if (!db.objectStoreNames.contains('inbox')) {
        const inbox = db.createObjectStore('inbox', { keyPath: 'id', autoIncrement: true });
        inbox.createIndex('createdAt', 'createdAt', { unique: false });
      }

      // DAILY_TASKS — today's "Big 3" tasks
      if (!db.objectStoreNames.contains('daily_tasks')) {
        const tasks = db.createObjectStore('daily_tasks', { keyPath: 'id', autoIncrement: true });
        tasks.createIndex('date', 'date', { unique: false });
        tasks.createIndex('completed', 'completed', { unique: false });
      }

      // DECISIONS — the structured decision ledger
      if (!db.objectStoreNames.contains('decisions')) {
        const decisions = db.createObjectStore('decisions', { keyPath: 'id', autoIncrement: true });
        decisions.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
    req.onsuccess = (e) => { _db = e.target.result; resolve(_db); };
    req.onerror = (e) => reject(e.target.error);
  });
}

// ─── Inbox ───────────────────────────────────────────────────────────────────

async function addInboxItem(text, url) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('inbox', 'readwrite');
    const store = tx.objectStore('inbox');
    const item = { text, url, createdAt: Date.now() };
    const req = store.add(item);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getAllInboxItems() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('inbox', 'readonly');
    const store = tx.objectStore('inbox');
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function deleteInboxItem(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('inbox', 'readwrite');
    const store = tx.objectStore('inbox');
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// ─── Daily Tasks ─────────────────────────────────────────────────────────────

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

async function getTodayTasks() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('daily_tasks', 'readonly');
    const store = tx.objectStore('daily_tasks');
    const index = store.index('date');
    const req = index.getAll(todayStr());
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function addDailyTask(text) {
  const existing = await getTodayTasks();
  const active = existing.filter(t => !t.completed);
  if (active.length >= 3) throw new Error('LIMIT_REACHED');

  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('daily_tasks', 'readwrite');
    const store = tx.objectStore('daily_tasks');
    const task = { text, date: todayStr(), completed: false, createdAt: Date.now() };
    const req = store.add(task);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function completeDailyTask(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('daily_tasks', 'readwrite');
    const store = tx.objectStore('daily_tasks');
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const task = getReq.result;
      if (!task) return reject(new Error('Not found'));
      task.completed = true;
      task.completedAt = Date.now();
      const putReq = store.put(task);
      putReq.onsuccess = () => resolve();
      putReq.onerror = () => reject(putReq.error);
    };
    getReq.onerror = () => reject(getReq.error);
  });
}

async function deleteDailyTask(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('daily_tasks', 'readwrite');
    const store = tx.objectStore('daily_tasks');
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// ─── Decisions ───────────────────────────────────────────────────────────────

async function addDecision({ decision, rationale, revisit }) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('decisions', 'readwrite');
    const store = tx.objectStore('decisions');
    const entry = { decision, rationale, revisit, createdAt: Date.now() };
    const req = store.add(entry);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getAllDecisions() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('decisions', 'readonly');
    const store = tx.objectStore('decisions');
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function deleteDecision(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('decisions', 'readwrite');
    const store = tx.objectStore('decisions');
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}
