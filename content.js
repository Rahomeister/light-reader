(() => {
  const STYLE_ID = "light-reader-style";
  const ACTIVE_CLASS = "light-reader-active";
  const PRESERVE_MEDIA_CLASS = "light-reader-preserve-media";
  const PRESETS = ["light", "paper", "eink"];
  const PRESET_CLASSES = PRESETS.map((p) => `light-reader-preset-${p}`);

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

  function applySettings(raw) {
    const settings = normalizeSettings(raw);
    const root = document.documentElement;
    const existing = document.getElementById(STYLE_ID);

    root.classList.remove(...PRESET_CLASSES, PRESERVE_MEDIA_CLASS);

    if (settings.enabled) {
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
    } else {
      root.classList.remove(ACTIVE_CLASS);
      if (existing) {
        existing.remove();
      }
    }
  }

  const hostname = window.location.hostname;
  if (hostname) {
    chrome.storage.local.get(hostname, (result) => {
      const settings = normalizeSettings(result[hostname]);
      if (settings.enabled) {
        applySettings(settings);
      }
    });

    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === "local" && Object.prototype.hasOwnProperty.call(changes, hostname)) {
        applySettings(changes[hostname].newValue);
      }
    });
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (!message) return;
    if (message.type === "LIGHT_READER_UPDATE") {
      applySettings(message.settings);
    } else if (message.type === "LIGHT_READER_TOGGLE") {
      applySettings(Boolean(message.enabled));
    }
  });
})();
