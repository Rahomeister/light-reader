const PRESETS = ["light", "paper", "eink"];
const GLOBAL_KEY = "__global";

const controlsEl = document.getElementById("controls");
const hostnameEl = document.getElementById("hostname");
const toggleEl = document.getElementById("toggle");
const autoTagEl = document.getElementById("auto-tag");
const preserveMediaEl = document.getElementById("preserve-media");
const presetButtons = Array.from(document.querySelectorAll(".preset-btn"));
const autoDetectEl = document.getElementById("auto-detect");
const unavailableEl = document.getElementById("unavailable");

function showUnavailable() {
  controlsEl.hidden = true;
  unavailableEl.hidden = false;
}

function hasExplicitEntry(raw) {
  return typeof raw === "boolean" || (raw !== null && typeof raw === "object");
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

function normalizeGlobal(raw) {
  if (raw && typeof raw === "object") {
    return {
      autoDetect: Boolean(raw.autoDetect),
      defaultPreset: PRESETS.includes(raw.defaultPreset) ? raw.defaultPreset : "light",
      defaultPreserveMedia: raw.defaultPreserveMedia !== false
    };
  }
  return { autoDetect: false, defaultPreset: "light", defaultPreserveMedia: true };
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

async function queryTabStatus(tabId, globalSettings) {
  try {
    const res = await chrome.tabs.sendMessage(tabId, { type: "get-status" });
    if (res && typeof res === "object") {
      return {
        enabled: Boolean(res.enabled),
        autoApplied: Boolean(res.enabled && res.autoApplied),
        preset: PRESETS.includes(res.preset) ? res.preset : globalSettings.defaultPreset,
        preserveMedia: res.preserveMedia !== false
      };
    }
  } catch {
    // Ignore tabs where the content script is not injected.
  }
  return null;
}

function render(settings) {
  toggleEl.checked = settings.enabled;
  autoTagEl.hidden = !settings.autoApplied;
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

  const keys = hostname ? [hostname, GLOBAL_KEY] : [GLOBAL_KEY];
  const stored = await chrome.storage.local.get(keys);
  let globalSettings = normalizeGlobal(stored[GLOBAL_KEY]);
  autoDetectEl.checked = globalSettings.autoDetect;

  let settings = null;
  let syncTimer = null;

  autoDetectEl.addEventListener("change", async () => {
    globalSettings = { ...globalSettings, autoDetect: autoDetectEl.checked };
    await chrome.storage.local.set({ [GLOBAL_KEY]: globalSettings });

    if (tab && hostname) {
      if (syncTimer !== null) clearTimeout(syncTimer);
      // Give content.js a moment to react to storage.onChanged.
      syncTimer = setTimeout(async () => {
        syncTimer = null;
        const updated = await queryTabStatus(tab.id, globalSettings);
        if (updated) {
          settings = updated;
          render(settings);
        }
      }, 60);
    }
  });

  if (!tab || !hostname) {
    showUnavailable();
    return;
  }

  hostnameEl.textContent = hostname;
  hostnameEl.title = hostname;

  const tabStatus = await queryTabStatus(tab.id, globalSettings);
  if (tabStatus) {
    settings = tabStatus;
  } else if (hasExplicitEntry(stored[hostname])) {
    settings = { ...normalizeSettings(stored[hostname]), autoApplied: false };
  } else {
    settings = {
      enabled: false,
      autoApplied: false,
      preset: globalSettings.defaultPreset,
      preserveMedia: globalSettings.defaultPreserveMedia
    };
  }

  render(settings);
  controlsEl.hidden = false;

  async function save(patch, globalPatch) {
    if (syncTimer !== null) {
      clearTimeout(syncTimer);
      syncTimer = null;
    }

    settings = { ...settings, ...patch, autoApplied: false };
    render(settings);

    const domainSettings = {
      enabled: settings.enabled,
      preset: settings.preset,
      preserveMedia: settings.preserveMedia
    };
    const payload = { [hostname]: domainSettings };

    if (globalPatch) {
      globalSettings = { ...globalSettings, ...globalPatch };
      payload[GLOBAL_KEY] = globalSettings;
    }

    await chrome.storage.local.set(payload);

    // Ignore tabs where the content script is not injected (e.g. opened before install).
    chrome.tabs.sendMessage(tab.id, {
      type: "LIGHT_READER_UPDATE",
      settings: domainSettings
    }).catch(() => {});
  }

  toggleEl.addEventListener("change", () => {
    save({ enabled: toggleEl.checked });
  });

  preserveMediaEl.addEventListener("change", () => {
    const preserveMedia = preserveMediaEl.checked;
    save({ preserveMedia }, { defaultPreserveMedia: preserveMedia });
  });

  for (const btn of presetButtons) {
    btn.addEventListener("click", () => {
      const preset = btn.dataset.preset;
      if (preset !== settings.preset) {
        save({ preset }, { defaultPreset: preset });
      }
    });
  }
}

init().catch(showUnavailable);
