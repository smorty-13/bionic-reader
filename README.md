# Bionic Reader (Brave / Chrome extension)

Click the toolbar icon to open the popup, then **Toggle on this page** to apply
**bionic reading** — the leading letters of each word are bolded to guide your
eye. Toggle again to undo.

Two sliders control the look:

- **Bold strength** (20–80%) — how many leading letters of each word get bolded.
- **Rest-of-word visibility** (30–100%) — opacity of the *un*-bolded tail of each
  word. Lower = more dimmed (stronger contrast); 100% = no dimming.

Both settings are saved, a live preview shows the effect, and if bionic reading
is already on, moving either slider re-applies it instantly.

Nothing runs on a page until you click toggle (it uses `activeTab`), so it
only activates where you choose.

To stay readable even on **already-bold** text (headings, `<strong>`, etc.),
the prefix uses a *relative* weight bump (`font-weight: bolder`) and the rest of
each word is slightly dimmed (`opacity: 0.6`) — so the fixation contrast holds
at any base font weight.

## Install in Brave (unpacked / developer mode)

1. Open `brave://extensions` in the address bar.
2. Turn on **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select the `bionic-reader-extension` folder.
4. Pin the icon: click the puzzle-piece icon in the toolbar → pin **Bionic Reader**.
5. Open any article and click the icon to toggle.

> Same steps work in Chrome/Edge at `chrome://extensions` / `edge://extensions`.

## Files

- `manifest.json` — MV3 config (activeTab + scripting + storage, no host permissions).
- `popup.html` / `popup.js` — the popup UI (strength slider + toggle) and the
  page-injection logic.
- `icons/` — toolbar icons.

## Notes / limits

- Won't run on browser-internal pages (`brave://`, `chrome://`, the Web Store).
- Skips `code`, `pre`, inputs, and editable fields so it doesn't mangle them.
- It transforms the DOM live; a page re-render (SPA navigation) may drop the
  formatting — just click the icon again.

## Tuning the bold amount

Use the **Bold strength** slider in the popup. To change its range or default,
edit the `min`/`max`/`value` on the `#pct` input in `popup.html` (and the
default in the `chrome.storage.local.get({ percent: 45 })` call in `popup.js`).
