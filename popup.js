const btnStart = document.getElementById('btn-start');
const btnStop = document.getElementById('btn-stop');
const leadCount = document.getElementById('lead-count');
const statusBar = document.getElementById('status-bar');
const progressFill = document.getElementById('progress-fill');
const progressCount = document.getElementById('progress-count');
const resultsEl = document.getElementById('results');
const errorMsg = document.getElementById('error-msg');
const doneBanner = document.getElementById('done-banner');
const mainUI = document.getElementById('main-ui');
const setupScreen = document.getElementById('setup-screen');
const notInstagram = document.getElementById('not-instagram');
const btnSaveUrl = document.getElementById('btn-save-url');
const sheetUrlInput = document.getElementById('sheet-url-input');
const setupError = document.getElementById('setup-error');
const settingsLink = document.getElementById('settings-link');

let sheetUrl = '';

async function init() {
  const stored = await chrome.storage.local.get('sheetUrl');
  sheetUrl = stored.sheetUrl || '';
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  const onInstagram = tab?.url?.includes('instagram.com');
  if (!onInstagram) { notInstagram.style.display = 'block'; return; }
  if (!sheetUrl) { setupScreen.style.display = 'block'; }
  else { mainUI.style.display = 'block'; checkStatus(); }
}

btnSaveUrl.addEventListener('click', async () => {
  const val = sheetUrlInput.value.trim();
  if (!val.includes('script.google.com') || !val.includes('/exec')) {
    setupError.textContent = '⚠ Please paste a valid Google Apps Script URL ending in /exec';
    setupError.classList.add('visible');
    return;
  }
  await chrome.storage.local.set({ sheetUrl: val });
  sheetUrl = val;
  setupScreen.style.display = 'none';
  mainUI.style.display = 'block';
  checkStatus();
});

settingsLink.addEventListener('click', async () => {
  await chrome.storage.local.remove('sheetUrl');
  sheetUrl = '';
  mainUI.style.display = 'none';
  setupScreen.style.display = 'block';
});

async function checkStatus() {
  chrome.runtime.sendMessage({ type: 'GET_STATUS' }, (res) => {
    if (res?.isRunning) {
      setRunningUI(true);
      updateProgress(res.leadsCompleted, res.leadsTarget);
      renderResults(res.results);
    }
  });
}

btnStart.addEventListener('click', async () => {
  const count = parseInt(leadCount.value);
  if (!count || count < 1) return showError('Enter a valid number');
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  if (!tab?.url?.includes('instagram.com')) return showError('Go to Instagram Saved Collection first');
  errorMsg.classList.remove('visible');
  doneBanner.classList.remove('visible');
  resultsEl.innerHTML = '';
  setRunningUI(true);
  updateProgress(0, count);
  chrome.runtime.sendMessage({ type: 'START_LOOP', count, tabId: tab.id, sheetUrl });
});

btnStop.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'STOP' });
  setRunningUI(false);
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'STATUS_UPDATE') { updateProgress(msg.leadsCompleted, msg.leadsTarget); renderResults(msg.results); }
  if (msg.type === 'DONE') { setRunningUI(false); renderResults(msg.results); doneBanner.textContent = `✅ Done! ${msg.results.length} leads logged.`; doneBanner.classList.add('visible'); }
  if (msg.type === 'ERROR') { showError(msg.msg); setRunningUI(false); }
});

function setRunningUI(running) {
  btnStart.disabled = running;
  btnStop.disabled = !running;
  running ? statusBar.classList.add('visible') : statusBar.classList.remove('visible');
}

function updateProgress(done, total) {
  statusBar.classList.add('visible');
  progressFill.style.width = (total > 0 ? (done / total) * 100 : 0) + '%';
  progressCount.textContent = `${done}/${total}`;
}

function renderResults(results) {
  resultsEl.innerHTML = '';
  [...results].reverse().forEach(r => {
    const el = document.createElement('div');
    el.className = 'result-item';
    el.innerHTML = `<div class="result-dot"></div><div class="result-name">${r.name || r.url}</div><div style="display:flex;flex-direction:column;align-items:flex-end;gap:2px">${r.email !== '-' ? '<div class="result-email">✉</div>' : ''}<div class="result-meta">row ${r.row || '?'}</div></div>`;
    resultsEl.appendChild(el);
  });
}

function showError(msg) {
  errorMsg.textContent = '⚠ ' + msg;
  errorMsg.classList.add('visible');
}

init();
