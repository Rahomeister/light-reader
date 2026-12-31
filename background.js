const PRESETS = ["light", "paper", "eink"];
const GLOBAL_KEY = "__global";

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

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "toggle-light-mode") return;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const hostname = getSupportedHostname(tab && tab.url);
  if (!tab || !hostname) return;

  const stored = await chrome.storage.local.get([hostname, GLOBAL_KEY]);

  if (hasExplicitEntry(stored[hostname])) {
    const current = normalizeSettings(stored[hostname]);
    const next = {
      enabled: !current.enabled,
      preset: current.preset,
      preserveMedia: current.preserveMedia
    };
    await chrome.storage.local.set({ [hostname]: next });
    return;
  }

  const globalSettings = normalizeGlobal(stored[GLOBAL_KEY]);
  let currentlyEnabled = false;
  let preset = globalSettings.defaultPreset;
  let preserveMedia = globalSettings.defaultPreserveMedia;

  try {
    const status = await chrome.tabs.sendMessage(tab.id, { type: "get-status" });
    if (status && typeof status === "object") {
      currentlyEnabled = Boolean(status.enabled);
      if (PRESETS.includes(status.preset)) {
        preset = status.preset;
      }
      preserveMedia = status.preserveMedia !== false;
    }
  } catch {
    // Ignore tabs where the content script is not injected.
  }

  await chrome.storage.local.set({
    [hostname]: {
      enabled: !currentlyEnabled,
      preset,
      preserveMedia
    }
  });
});
