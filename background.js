/**
 * TriageAnchor — Background Service Worker (MV3)
 * Listens for the keyboard command and relays it to the active tab's content script.
 */

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-scratchpad') return;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;

  // Inject content script if not already present, then send the toggle message
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js'],
    });
  } catch (_) {
    // Already injected — safe to ignore
  }

  chrome.tabs.sendMessage(tab.id, { type: 'TRIAGE_ANCHOR_TOGGLE' }).catch(() => {
    // Tab may not be ready; silently ignore
  });
});
