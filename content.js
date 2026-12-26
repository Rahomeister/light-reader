(() => {
  const STYLE_ID = "light-reader-style";
  const ACTIVE_CLASS = "light-reader-active";

  // Fallback dark background on html inverts to a soft light background on pages without an explicit html background.
  const CSS = `
html.${ACTIVE_CLASS} {
  filter: invert(0.92) hue-rotate(180deg) !important;
  background-color: #111;
  min-height: 100%;
}

html.${ACTIVE_CLASS} :is(img, video, picture, canvas, iframe, [style*="background-image"]:empty) {
  filter: invert(1) hue-rotate(180deg) !important;
}

html.${ACTIVE_CLASS} picture :is(img, video, picture, canvas, iframe, [style*="background-image"]:empty) {
  filter: none !important;
}
`;

  function applyTheme(enabled) {
    const root = document.documentElement;
    const existing = document.getElementById(STYLE_ID);

    if (enabled) {
      root.classList.add(ACTIVE_CLASS);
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
      if (result[hostname]) {
        applyTheme(true);
      }
    });

    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === "local" && Object.prototype.hasOwnProperty.call(changes, hostname)) {
        applyTheme(Boolean(changes[hostname].newValue));
      }
    });
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (message && message.type === "LIGHT_READER_TOGGLE") {
      applyTheme(Boolean(message.enabled));
    }
  });
})();
