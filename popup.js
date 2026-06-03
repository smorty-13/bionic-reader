const slider = document.getElementById("pct");
const pctValue = document.getElementById("pctValue");
const dimSlider = document.getElementById("dim");
const dimValue = document.getElementById("dimValue");
const preview = document.getElementById("preview");
const toggleBtn = document.getElementById("toggle");

const PREVIEW_WORDS = "Bionic reading bolds the start of every word".split(" ");

// Same cut rule the page uses, so the preview matches reality.
function cut(len, percent) {
  if (len <= 1) return len;
  return Math.max(1, Math.min(len, Math.round(len * (percent / 100))));
}

function renderPreview(percent, visibilityPct) {
  preview.textContent = "";
  PREVIEW_WORDS.forEach((word, i) => {
    if (i > 0) preview.appendChild(document.createTextNode(" "));
    const c = cut(word.length, percent);
    const b = document.createElement("b");
    b.textContent = word.slice(0, c);
    preview.appendChild(b);
    const rest = document.createElement("span");
    rest.style.opacity = String(visibilityPct / 100);
    rest.textContent = word.slice(c);
    preview.appendChild(rest);
  });
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

function isInjectable(url = "") {
  return !(/^(chrome|brave|edge|about|chrome-extension|moz-extension):/i.test(url) ||
           url.startsWith("https://chrome.google.com/webstore"));
}

// Runs in the page. action: "toggle" (flip on/off) or "refresh" (only re-apply
// with new strength if it's already on).
function bionicAction(percent, opacity, action) {
  const ATTR = "data-bionic-applied";
  const STYLE_ID = "bionic-reader-style";
  const SKIP_TAGS = new Set([
    "SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT", "SELECT",
    "CODE", "PRE", "KBD", "SAMP"
  ]);

  function cut(len) {
    if (len <= 1) return len;
    return Math.max(1, Math.min(len, Math.round(len * (percent / 100))));
  }

  function remove() {
    document.querySelectorAll("b.bionic-fix, span.bionic-rest").forEach((el) => {
      const parent = el.parentNode;
      if (!parent) return;
      parent.replaceChild(document.createTextNode(el.textContent), el);
      parent.normalize();
    });
    document.getElementById(STYLE_ID)?.remove();
    document.documentElement.removeAttribute(ATTR);
  }

  function styleCss() {
    // Relative weight bump on the prefix (works even when text is already
    // bold), plus a dimmable suffix so contrast survives at any base weight.
    return "b.bionic-fix { font-weight: bolder; } " +
           ".bionic-rest { opacity: " + opacity + "; }";
  }

  function apply() {
    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }
    style.textContent = styleCss();

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
        if (parent.isContentEditable) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    const textNodes = [];
    let node;
    while ((node = walker.nextNode())) textNodes.push(node);

    const wordRe = /[A-Za-zÀ-ɏЀ-ӿ]+/g;
    textNodes.forEach((tn) => {
      const text = tn.nodeValue;
      let lastIndex = 0;
      let match;
      let changed = false;
      const frag = document.createDocumentFragment();

      while ((match = wordRe.exec(text)) !== null) {
        const word = match[0];
        const start = match.index;
        if (start > lastIndex) {
          frag.appendChild(document.createTextNode(text.slice(lastIndex, start)));
        }
        const c = cut(word.length);
        const b = document.createElement("b");
        b.className = "bionic-fix";
        b.textContent = word.slice(0, c);
        frag.appendChild(b);
        if (c < word.length) {
          const rest = document.createElement("span");
          rest.className = "bionic-rest";
          rest.textContent = word.slice(c);
          frag.appendChild(rest);
        }
        lastIndex = start + word.length;
        changed = true;
      }

      if (changed) {
        if (lastIndex < text.length) frag.appendChild(document.createTextNode(text.slice(lastIndex)));
        tn.parentNode.replaceChild(frag, tn);
      }
    });

    document.documentElement.setAttribute(ATTR, "true");
  }

  const on = document.documentElement.hasAttribute(ATTR);

  if (action === "refresh") {
    if (on) { remove(); apply(); }       // update strength live
    return on;
  }

  // toggle
  if (on) { remove(); return false; }
  apply();
  return true;
}

async function runInPage(percent, opacity, action) {
  const tab = await getActiveTab();
  if (!tab?.id || !isInjectable(tab.url)) return;
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: bionicAction,
      args: [percent, opacity, action]
    });
  } catch (err) {
    console.error("Bionic Reader:", err);
  }
}

// --- wire up UI ---
const currentPercent = () => Number(slider.value);
const currentOpacity = () => Number(dimSlider.value) / 100;

function syncPreview() {
  renderPreview(currentPercent(), Number(dimSlider.value));
}

slider.addEventListener("input", () => {
  pctValue.textContent = `${slider.value}%`;
  syncPreview();
});

dimSlider.addEventListener("input", () => {
  dimValue.textContent = `${dimSlider.value}%`;
  syncPreview();
});

// Persist + live-refresh when the user lets go of either slider.
function persistAndRefresh() {
  const percent = currentPercent();
  const opacity = currentOpacity();
  chrome.storage.local.set({ percent, opacity });
  runInPage(percent, opacity, "refresh");
}
slider.addEventListener("change", persistAndRefresh);
dimSlider.addEventListener("change", persistAndRefresh);

toggleBtn.addEventListener("click", () => {
  runInPage(currentPercent(), currentOpacity(), "toggle");
});

// Load saved values on open.
chrome.storage.local.get({ percent: 45, opacity: 0.6 }).then(({ percent, opacity }) => {
  slider.value = percent;
  pctValue.textContent = `${percent}%`;
  const visPct = Math.round(opacity * 100);
  dimSlider.value = visPct;
  dimValue.textContent = `${visPct}%`;
  syncPreview();
});
