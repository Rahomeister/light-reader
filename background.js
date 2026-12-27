const PRESETS = ["light", "paper", "eink"];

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

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "toggle-light-mode") return;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const hostname = getSupportedHostname(tab && tab.url);
  if (!hostname) return;

  const stored = await chrome.storage.local.get(hostname);
  const current = normalizeSettings(stored[hostname]);
  const next = {
    enabled: !current.enabled,
    preset: current.preset,
    preserveMedia: current.preserveMedia
  };

  await chrome.storage.local.set({ [hostname]: next });
});
