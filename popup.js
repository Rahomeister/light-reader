const controlsEl = document.getElementById("controls");
const hostnameEl = document.getElementById("hostname");
const toggleEl = document.getElementById("toggle");
const unavailableEl = document.getElementById("unavailable");

function showUnavailable() {
  controlsEl.hidden = true;
  unavailableEl.hidden = false;
}

function getSupportedHostname(urlString) {
  if (!urlString) return null;
  try {
    const url = new URL(urlString);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }
    return url.hostname || null;
  } catch {
    return null;
  }
}

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const hostname = getSupportedHostname(tab && tab.url);

  if (!tab || !hostname) {
    showUnavailable();
    return;
  }

  hostnameEl.textContent = hostname;
  hostnameEl.title = hostname;

  const stored = await chrome.storage.local.get(hostname);
  toggleEl.checked = Boolean(stored[hostname]);
  controlsEl.hidden = false;

  toggleEl.addEventListener("change", async () => {
    const enabled = toggleEl.checked;
    if (enabled) {
      await chrome.storage.local.set({ [hostname]: true });
    } else {
      await chrome.storage.local.remove(hostname);
    }

    // Ignore tabs where the content script is not injected (e.g. opened before install).
    chrome.tabs.sendMessage(tab.id, {
      type: "LIGHT_READER_TOGGLE",
      enabled
    }).catch(() => {});
  });
}

init().catch(showUnavailable);
