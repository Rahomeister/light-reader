const PRESETS = ["light", "paper", "eink"];

const controlsEl = document.getElementById("controls");
const hostnameEl = document.getElementById("hostname");
const toggleEl = document.getElementById("toggle");
const preserveMediaEl = document.getElementById("preserve-media");
const presetButtons = Array.from(document.querySelectorAll(".preset-btn"));
const unavailableEl = document.getElementById("unavailable");

function showUnavailable() {
  controlsEl.hidden = true;
  unavailableEl.hidden = false;
}

function normalizeSettings(raw) {
  if (raw === true) {
    return { enabled: true, preset: "light", preserveMedia: true };
  }
  if (raw && typeof raw === "object") {
    return {
      enabled: Boolean(raw.enabled),
      preset: PRESETS.includes(raw.preset) ? raw.preset : "light",
      preserveMedia: raw.preserveMedia !== false
    };
  }
  return { enabled: false, preset: "light", preserveMedia: true };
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

function render(settings) {
  toggleEl.checked = settings.enabled;
  preserveMediaEl.checked = settings.preserveMedia;
  for (const btn of presetButtons) {
    const isActive = btn.dataset.preset === settings.preset;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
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
  let settings = normalizeSettings(stored[hostname]);
  render(settings);
  controlsEl.hidden = false;

  async function save(patch) {
    settings = { ...settings, ...patch };
    render(settings);
    await chrome.storage.local.set({ [hostname]: settings });

    // Ignore tabs where the content script is not injected (e.g. opened before install).
    chrome.tabs.sendMessage(tab.id, {
      type: "LIGHT_READER_UPDATE",
      settings
    }).catch(() => {});
  }

  toggleEl.addEventListener("change", () => {
    save({ enabled: toggleEl.checked });
  });

  preserveMediaEl.addEventListener("change", () => {
    save({ preserveMedia: preserveMediaEl.checked });
  });

  for (const btn of presetButtons) {
    btn.addEventListener("click", () => {
      if (btn.dataset.preset !== settings.preset) {
        save({ preset: btn.dataset.preset });
      }
    });
  }
}

init().catch(showUnavailable);
