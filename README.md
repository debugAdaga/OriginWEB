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
- `OriginWEB/system/icons.js` – repaints icon pictures in the chosen look and colour, icon editor (`Icons` API)
- `OriginWEB/system/folders.js` – home screen folders, resize handle for icons (`Folders` API)
- `OriginWEB/system/navigation.js` – Back, recent apps, app library, navigation gestures (`Nav` API)
- `OriginWEB/system/motion.js` – animation styles for apps and home screen pages
- `OriginWEB/system/genie.js` – the "iOS 27" app animation: spring-driven windows that can be caught at any moment
- `OriginWEB/system/recorder.js` – screen recording: tile, countdown, touches, preview, settings (`Recorder` API)
- `OriginWEB/system/controlGlass.js` – Control Center glass, tile sizes and layouts (`ControlGlass` API)
- `OriginWEB/system/effects.js` – live wallpapers and touch effects (`Effects` API)
- `OriginWEB/system/homeStyle.js` – home and lock screen extras: widgets, grid, shortcuts, gesture actions (`HomeStyle` API)
- `OriginWEB/system/studio.js` – Home studio: one-tap styles, saved looks, share codes (`Studio` API)
- `OriginWEB/system/controlStudio.js` – extra Control Center tiles, styles, tile editor, saved layouts, its settings page (`ControlStudio` API)
- `OriginWEB/system/egg.js` – a surprise in Settings → About
- `OriginWEB/system/layers.js` – full-screen panels and bottom sheets used by the scripts above (`Layers` API)
- `OriginWEB/originData/wallpaper/pinterest/` – wallpapers found on Pinterest; the rights belong to their authors
- `OriginWEB/shared/` – theme, storage and lifecycle helpers used by the apps
- `OriginWEB/appData/<app id>/html/html.html` – one page per app, loaded in an iframe on first use

An app can support Back by calling `onBack(handler)`; the handler returns true after going one step back.

To add an app: create its `html.html`, add its icon and `<div class="app">` to `index.html`,
and add its name to `FRAME_APPS` in `system/system.js`.

Notes, photos and music stay in the browser (localStorage and IndexedDB).
Weather uses open-meteo.com; the camera needs `https` or `localhost`.
