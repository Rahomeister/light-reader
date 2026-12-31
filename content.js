(() => {
  const STYLE_ID = "light-reader-style";
  const ACTIVE_CLASS = "light-reader-active";
  const PRESERVE_MEDIA_CLASS = "light-reader-preserve-media";
  const PRESETS = ["light", "paper", "eink"];
  const PRESET_CLASSES = PRESETS.map((p) => `light-reader-preset-${p}`);
  const GLOBAL_KEY = "__global";

  // Fallback dark background on html inverts to a soft light background on pages without an explicit html background.
  const CSS = `
html.${ACTIVE_CLASS} {
  background-color: #111;
  min-height: 100%;
}

html.${ACTIVE_CLASS}.light-reader-preset-light {
  filter: invert(0.92) hue-rotate(180deg) !important;
}

html.${ACTIVE_CLASS}.light-reader-preset-paper {
  filter: invert(0.92) hue-rotate(180deg) sepia(0.24) brightness(0.98) !important;
}

html.${ACTIVE_CLASS}.light-reader-preset-eink {
  filter: invert(0.92) grayscale(1) contrast(1.08) !important;
}

html.${ACTIVE_CLASS}.${PRESERVE_MEDIA_CLASS} :is(img, video, picture, canvas, iframe, [style*="background-image"]:empty) {
  filter: invert(1) hue-rotate(180deg) !important;
}

html.${ACTIVE_CLASS}.${PRESERVE_MEDIA_CLASS}:where(.light-reader-preset-eink) :is(img, video, picture, canvas, iframe, [style*="background-image"]:empty) {
  filter: invert(1) !important;
}

html.${ACTIVE_CLASS}.${PRESERVE_MEDIA_CLASS} picture :is(img, video, picture, canvas, iframe, [style*="background-image"]:empty) {
  filter: none !important;
}
`;

  let explicitRaw = undefined;
  let globalSettings = normalizeGlobal(undefined);
  let currentState = {
    enabled: false,
    autoApplied: false,
    preset: "light",
    preserveMedia: true
  };
  let detectTimer = null;
  let domReadyListener = null;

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

  function applySettings(raw, autoApplied = false) {
    const settings = normalizeSettings(raw);
    currentState = {
      enabled: settings.enabled,
      autoApplied: settings.enabled && Boolean(autoApplied),
      preset: settings.preset,
      preserveMedia: settings.preserveMedia
    };

    const root = document.documentElement;
    const existing = document.getElementById(STYLE_ID);

    if (!settings.enabled) {
      if (root.classList.contains(ACTIVE_CLASS)) {
        root.classList.remove(ACTIVE_CLASS, ...PRESET_CLASSES, PRESERVE_MEDIA_CLASS);
      }
      if (existing) {
        existing.remove();
      }
      return;
    }

    root.classList.remove(...PRESET_CLASSES, PRESERVE_MEDIA_CLASS);
    root.classList.add(ACTIVE_CLASS, `light-reader-preset-${settings.preset}`);
    if (settings.preserveMedia) {
      root.classList.add(PRESERVE_MEDIA_CLASS);
    }
    if (!existing) {
      const style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = CSS;
      // document.head may not exist yet at document_start.
      (document.head || root).appendChild(style);
    }
  }

  function parseRgb(color) {
    if (!color) return null;
    const match = color.match(
      /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i
    );
    if (!match) return null;
    let alpha = 1;
    if (match[4] !== undefined) {
      alpha = match[4].endsWith("%")
        ? parseFloat(match[4]) / 100
        : parseFloat(match[4]);
    }
    return {
      r: parseFloat(match[1]),
      g: parseFloat(match[2]),
      b: parseFloat(match[3]),
      a: Number.isNaN(alpha) ? 1 : alpha
    };
  }

  function luminance(c) {
    return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  }

  function getOpaqueBackground(el) {
    if (!el) return null;
    const style = getComputedStyle(el);
    const bg = parseRgb(style.backgroundColor);
    if (bg && bg.a >= 0.5) {
      return { el, bg };
    }
    return null;
  }

  function getLargeVisibleStyle(el, minW, minH) {
    const style = getComputedStyle(el);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      parseFloat(style.opacity) === 0
    ) {
      return null;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width >= minW && rect.height >= minH) {
      return style;
    }
    return null;
  }

  function sampleBackground() {
    const bodyHit = getOpaqueBackground(document.body);
    if (bodyHit) return bodyHit;

    const rootHit = getOpaqueBackground(document.documentElement);
    if (rootHit) return rootHit;

    const mainEl = document.querySelector("main");
    if (mainEl) {
      const mainStyle = getComputedStyle(mainEl);
      if (mainStyle.display !== "none" && mainStyle.visibility !== "hidden") {
        const bg = parseRgb(mainStyle.backgroundColor);
        if (bg && bg.a >= 0.5) {
          return { el: mainEl, bg };
        }
      }
    }

    const minW = window.innerWidth * 0.5;
    const minH = window.innerHeight * 0.5;
    if (minW <= 0 || minH <= 0 || !document.body) return null;

    for (const child of document.body.children) {
      const style = getLargeVisibleStyle(child, minW, minH);
      if (!style) continue;
      const bg = parseRgb(style.backgroundColor);
      if (bg && bg.a >= 0.5) {
        return { el: child, bg };
      }
      // Check one level inside SPA mount wrappers (e.g. #root, #app).
      for (const nested of child.children) {
        const nestedStyle = getLargeVisibleStyle(nested, minW, minH);
        if (!nestedStyle) continue;
        const nestedBg = parseRgb(nestedStyle.backgroundColor);
        if (nestedBg && nestedBg.a >= 0.5) {
          return { el: nested, bg: nestedBg };
        }
        break;
      }
      break;
    }

    return null;
  }

  function isDarkPage() {
    if (!document.body || document.documentElement.classList.contains(ACTIVE_CLASS)) {
      return false;
    }
    const hit = sampleBackground();
    if (!hit) return false;

    const bgLum = luminance(hit.bg);
    if (bgLum >= 75) return false;

    const textEl = hit.el === document.documentElement ? document.body : hit.el;
    const textColor =
      parseRgb(getComputedStyle(textEl).color) ||
      parseRgb(getComputedStyle(document.body).color);
    if (!textColor || textColor.a < 0.5) return false;

    const textLum = luminance(textColor);
    return textLum > 140 || textLum - bgLum > 60;
  }

  function clearPendingDetection() {
    if (detectTimer !== null) {
      clearTimeout(detectTimer);
      detectTimer = null;
    }
    if (domReadyListener) {
      document.removeEventListener("DOMContentLoaded", domReadyListener);
      domReadyListener = null;
    }
  }

  function tryAutoApply() {
    if (hasExplicitEntry(explicitRaw) || !globalSettings.autoDetect) return false;
    if (document.documentElement.classList.contains(ACTIVE_CLASS)) return false;

    if (isDarkPage()) {
      applySettings(
        {
          enabled: true,
          preset: globalSettings.defaultPreset,
          preserveMedia: globalSettings.defaultPreserveMedia
        },
        true
      );
      return true;
    }
    return false;
  }

  function runAutoDetect() {
    if (tryAutoApply()) return;
    if (hasExplicitEntry(explicitRaw) || !globalSettings.autoDetect) return;

    // One short fallback check for JS-rendered pages that apply dark styles late.
    detectTimer = setTimeout(() => {
      detectTimer = null;
      tryAutoApply();
    }, 350);
  }

  function scheduleAutoDetect() {
    clearPendingDetection();
    if (hasExplicitEntry(explicitRaw) || !globalSettings.autoDetect) return;

    if (document.readyState === "loading") {
      domReadyListener = () => {
        domReadyListener = null;
        runAutoDetect();
      };
      document.addEventListener("DOMContentLoaded", domReadyListener, { once: true });
    } else if (document.body) {
      runAutoDetect();
    }
  }

  function evaluateState() {
    if (hasExplicitEntry(explicitRaw)) {
      clearPendingDetection();
      applySettings(normalizeSettings(explicitRaw), false);
      return;
    }

    if (!globalSettings.autoDetect) {
      clearPendingDetection();
      applySettings(
        {
          enabled: false,
          preset: globalSettings.defaultPreset,
          preserveMedia: globalSettings.defaultPreserveMedia
        },
        false
      );
      return;
    }

    if (currentState.autoApplied) {
      applySettings(
        {
          enabled: true,
          preset: globalSettings.defaultPreset,
          preserveMedia: globalSettings.defaultPreserveMedia
        },
        true
      );
      return;
    }

    applySettings(
      {
        enabled: false,
        preset: globalSettings.defaultPreset,
        preserveMedia: globalSettings.defaultPreserveMedia
      },
      false
    );
    scheduleAutoDetect();
  }

  const hostname = window.location.hostname;
  if (hostname) {
    chrome.storage.local.get([hostname, GLOBAL_KEY], (result) => {
      explicitRaw = result[hostname];
      globalSettings = normalizeGlobal(result[GLOBAL_KEY]);
      evaluateState();
    });

    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== "local") return;
      let relevant = false;
      if (Object.prototype.hasOwnProperty.call(changes, hostname)) {
        explicitRaw = changes[hostname].newValue;
        relevant = true;
      }
      if (Object.prototype.hasOwnProperty.call(changes, GLOBAL_KEY)) {
        globalSettings = normalizeGlobal(changes[GLOBAL_KEY].newValue);
        relevant = true;
      }
      if (relevant) {
        evaluateState();
      }
    });
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message) return;
    if (message.type === "get-status") {
      sendResponse({ ...currentState });
      return;
    }
    if (message.type === "LIGHT_READER_UPDATE") {
      clearPendingDetection();
      explicitRaw = message.settings;
      applySettings(message.settings, false);
    } else if (message.type === "LIGHT_READER_TOGGLE") {
      clearPendingDetection();
      explicitRaw = Boolean(message.enabled);
      applySettings(explicitRaw, false);
    }
  });
})();
