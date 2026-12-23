# OriginWEB

OriginOS-style phone, tablet, desktop and foldable simulator that runs in the browser. No build step.

```bash
python3 -m http.server 8080   # run from the repository root, then open http://localhost:8080
```

Add `#tablet`, `#computer` or `#fold` to the address to change the device.

## Structure

- `OriginWEB/system/` – Spotlight, alarms, widgets, control centre actions, keyboard shortcuts (`OS` API)
- `OriginWEB/system/customize.js` – Settings → Appearance: themes, glass, icons, fonts, wallpaper maker (`Customize` API)
- `OriginWEB/system/setup.js` – welcome screen; shown until `localStorage.setup_done` is set, replay it from Appearance
- `OriginWEB/shared/` – theme, storage and lifecycle helpers used by the apps
- `OriginWEB/appData/<app id>/html/html.html` – one page per app, loaded in an iframe on first use

To add an app: create its `html.html`, add its icon and `<div class="app">` to `index.html`,
and add its name to `FRAME_APPS` in `system/system.js`.

Notes, photos and music stay in the browser (localStorage and IndexedDB).
Weather uses open-meteo.com; the camera needs `https` or `localhost`.
