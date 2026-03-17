/**
 * TriageAnchor — Options / Decision Ledger Script
 */

'use strict';

let allDecisions = [];
let searchQuery  = '';

// ─── Toast ────────────────────────────────────────────────────────────────────
let toastTimer;
function showToast(msg, duration = 2200) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), duration);
}

// ─── Escape HTML ──────────────────────────────────────────────────────────────
function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function fmtDate(ts) {
  return new Date(ts).toLocaleDateString([], {
    year: 'numeric', month: 'short', day: 'numeric'
  });
}

// ─── Stats ────────────────────────────────────────────────────────────────────
function updateStats(decisions) {
  const now = new Date();
  const thisMonth = decisions.filter(d => {
    const dt = new Date(d.createdAt);
    return dt.getFullYear() === now.getFullYear() && dt.getMonth() === now.getMonth();
  });
  const withRevisit = decisions.filter(d => d.revisit && d.revisit.trim());

  document.getElementById('stat-total').textContent = decisions.length;
  document.getElementById('stat-this-month').textContent = thisMonth.length;
  document.getElementById('stat-revisit').textContent = withRevisit.length;
}

// ─── Render Ledger ────────────────────────────────────────────────────────────
function renderLedger() {
  const container = document.getElementById('ledger-list');
  container.innerHTML = '';

  let filtered = allDecisions;
  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase();
    filtered = allDecisions.filter(d =>
      d.decision.toLowerCase().includes(q) ||
      d.rationale.toLowerCase().includes(q) ||
      d.revisit.toLowerCase().includes(q)
    );
  }

  // Sort newest first
  const sorted = [...filtered].sort((a, b) => b.createdAt - a.createdAt);

  if (sorted.length === 0) {
    container.innerHTML = `
      <div class="ledger-empty">
        <span class="glyph">⚖</span>
        ${searchQuery ? 'No decisions match your search.' : 'No decisions logged yet.<br/>Every significant choice deserves a record.'}
      </div>`;
    return;
  }

  sorted.forEach((d, i) => {
    const el = document.createElement('div');
    el.className = 'decision-entry';
    el.dataset.id = d.id;
    el.innerHTML = `
      <div class="entry-top">
        <span class="entry-index">#${sorted.length - i}</span>
        <div class="entry-main">
          <div class="entry-decision">${esc(d.decision)}</div>
          <div class="entry-date">${fmtDate(d.createdAt)}</div>
        </div>
        <button class="entry-del" title="Delete entry" data-id="${d.id}">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
            <path d="M3 6h18M8 6V4h8v2M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
          </svg>
        </button>
      </div>
      <div class="entry-fields">
        <div class="entry-field">
          <div class="entry-field-label">Rationale</div>
          <div class="entry-field-value">${esc(d.rationale)}</div>
        </div>
        <div class="entry-field">
          <div class="entry-field-label">Revisit Trigger</div>
          <div class="entry-field-value">
            <span class="revisit-pill">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none"><path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
              ${esc(d.revisit)}
            </span>
          </div>
        </div>
      </div>
    `;

    el.querySelector('.entry-del').addEventListener('click', async () => {
      if (!confirm('Delete this decision entry? This cannot be undone.')) return;
      await deleteDecision(d.id);
      allDecisions = allDecisions.filter(x => x.id !== d.id);
      updateStats(allDecisions);
      renderLedger();
      showToast('Entry deleted');
    });

    container.appendChild(el);
  });
}

// ─── Form Validation & Save ───────────────────────────────────────────────────
document.getElementById('save-decision').addEventListener('click', async () => {
  const decision = document.getElementById('field-decision').value.trim();
  const rationale = document.getElementById('field-rationale').value.trim();
  const revisit   = document.getElementById('field-revisit').value.trim();
  const valMsg    = document.getElementById('val-msg');

  if (!decision) {
    valMsg.textContent = '⚠ "The Decision" field is required.';
    document.getElementById('field-decision').focus();
    return;
  }
  if (!rationale) {
    valMsg.textContent = '⚠ "The Rationale" field is required.';
    document.getElementById('field-rationale').focus();
    return;
  }
  if (!revisit) {
    valMsg.textContent = '⚠ "Revisit Trigger" field is required.';
    document.getElementById('field-revisit').focus();
    return;
  }
  valMsg.textContent = '';

  const id = await addDecision({ decision, rationale, revisit });
  const newEntry = { id, decision, rationale, revisit, createdAt: Date.now() };
  allDecisions.push(newEntry);
  updateStats(allDecisions);
  renderLedger();

  // Reset form
  document.getElementById('field-decision').value = '';
  document.getElementById('field-rationale').value = '';
  document.getElementById('field-revisit').value = '';
  document.getElementById('prefill-banner').classList.remove('visible');

  showToast('Decision committed to ledger ✓');
  window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
});

// Clear validation on input
['field-decision', 'field-rationale', 'field-revisit'].forEach(id => {
  document.getElementById(id).addEventListener('input', () => {
    document.getElementById('val-msg').textContent = '';
  });
});

// ─── Search ───────────────────────────────────────────────────────────────────
document.getElementById('search-bar').addEventListener('input', e => {
  searchQuery = e.target.value;
  renderLedger();
});

// ─── Export CSV ───────────────────────────────────────────────────────────────
document.getElementById('export-csv').addEventListener('click', () => {
  if (allDecisions.length === 0) {
    showToast('No decisions to export yet.');
    return;
  }

  const headers = ['ID', 'Date', 'Decision', 'Rationale', 'Revisit Trigger'];
  const rows = allDecisions
    .sort((a, b) => a.createdAt - b.createdAt)
    .map(d => [
      d.id,
      new Date(d.createdAt).toISOString(),
      d.decision,
      d.rationale,
      d.revisit
    ]);

  const csvContent = [headers, ...rows]
    .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `triage-anchor-decisions-${new Date().toISOString().slice(0,10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  showToast(`Exported ${allDecisions.length} decisions ✓`);
});

// ─── Prefill from Inbox promotion ─────────────────────────────────────────────
async function checkPrefill() {
  return new Promise(resolve => {
    chrome.storage.local.get('_prefill_decision', async (items) => {
      if (items._prefill_decision) {
        document.getElementById('field-decision').value = items._prefill_decision;
        document.getElementById('prefill-banner').classList.add('visible');
        await chrome.storage.local.remove('_prefill_decision');
        document.getElementById('field-decision').focus();
      }
      resolve();
    });
  });
}

// ─── Init ─────────────────────────────────────────────────────────────────────
(async function init() {
  allDecisions = await getAllDecisions();
  updateStats(allDecisions);
  renderLedger();
  await checkPrefill();
})();
