let isRunning = false;
let leadsTarget = 0;
let leadsCompleted = 0;
let results = [];
let savedCollectionTabId = null;

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'START_LOOP') {
    startLoop(msg.count, msg.tabId, msg.sheetUrl);
    sendResponse({ ok: true });
  }
  if (msg.type === 'GET_STATUS') {
    sendResponse({ isRunning, leadsCompleted, leadsTarget, results });
  }
  if (msg.type === 'STOP') {
    isRunning = false;
    sendResponse({ ok: true });
  }
  return true;
});

async function startLoop(count, tabId, sheetUrl) {
  isRunning = true;
  leadsTarget = count;
  leadsCompleted = 0;
  results = [];
  savedCollectionTabId = tabId;
  broadcastStatus();
  processNextLead(sheetUrl);
}

async function processNextLead(sheetUrl) {
  if (!isRunning || leadsCompleted >= leadsTarget) {
    isRunning = false;
    chrome.runtime.sendMessage({ type: 'DONE', results }).catch(() => {});
    return;
  }

  try {
    const usernameResult = await chrome.scripting.executeScript({
      target: { tabId: savedCollectionTabId },
      func: getUsername
    });

    const username = usernameResult[0]?.result;

    if (!username) {
      chrome.runtime.sendMessage({ type: 'ERROR', msg: 'Could not find username on current post' }).catch(() => {});
      isRunning = false;
      return;
    }

    const profileTab = await chrome.tabs.create({
      url: `https://www.instagram.com/${username}/`,
      active: false
    });

    await waitForTabLoad(profileTab.id);
    await sleep(2500);

    const extractResult = await chrome.scripting.executeScript({
      target: { tabId: profileTab.id },
      func: extractProfileData
    });

    const data = extractResult[0]?.result;

    if (data) {
      try {
        const res = await fetch(sheetUrl, {
          method: 'POST',
          body: JSON.stringify({ name: data.name, url: data.url, email: data.email })
        });
        const json = await res.json();
        data.row = json.row;
      } catch (e) {
        data.row = '?';
      }

      results.push(data);
      leadsCompleted++;
      broadcastStatus();
    }

    await chrome.tabs.remove(profileTab.id);

    await chrome.scripting.executeScript({
      target: { tabId: savedCollectionTabId },
      func: pressArrowRight
    });

    await sleep(1800);
    processNextLead(sheetUrl);

  } catch (err) {
    chrome.runtime.sendMessage({ type: 'ERROR', msg: err.message }).catch(() => {});
    isRunning = false;
  }
}

function broadcastStatus() {
  chrome.runtime.sendMessage({
    type: 'STATUS_UPDATE',
    leadsCompleted,
    leadsTarget,
    results
  }).catch(() => {});
}

function waitForTabLoad(tabId) {
  return new Promise((resolve) => {
    const listener = (id, info) => {
      if (id === tabId && info.status === 'complete') {
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    };
    chrome.tabs.onUpdated.addListener(listener);
    setTimeout(resolve, 8000);
  });
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function getUsername() {
  const links = Array.from(
    document.querySelectorAll('article a[href], header a[href], [role="dialog"] a[href]')
  ).filter(a => {
    const h = a.href;
    return h.includes('instagram.com/') &&
           !h.includes('/p/') &&
           !h.includes('/reel/') &&
           !h.includes('/reels/') &&
           !h.includes('/explore/') &&
           !h.includes('/accounts/') &&
           !h.includes('/direct/') &&
           !h.includes('/stories/') &&
           !h.includes('/audio/') &&
           !h.includes('about.instagram') &&
           h !== 'https://www.instagram.com/';
  });
  if (!links.length) return null;
  return links[0].href.split('instagram.com/')[1]?.replace(/\//g, '') || null;
}

function extractProfileData() {
  const allSpans = Array.from(document.querySelectorAll('header span, section span'))
    .map(s => s.textContent.trim())
    .filter(t => t.length > 2 && t.length < 80 && !t.includes('\n') && isNaN(t.replace(/[.,K]/g, '')));

  const name = allSpans[1] || allSpans[0] || '';

  const bioEl = Array.from(document.querySelectorAll('header span, section span'))
    .find(s => s.textContent.length > 30 && s.textContent.includes(' '));
  const bio = bioEl?.textContent?.trim() || '';

  const email = bio.match(/[\w.-]+@[\w.-]+\.\w+/)?.[0] || '-';
  const url = window.location.href.split('?')[0];

  return { name, url, email };
}

function pressArrowRight() {
  document.dispatchEvent(new KeyboardEvent('keydown', {
    key: 'ArrowRight', code: 'ArrowRight', keyCode: 39, bubbles: true
  }));
}
