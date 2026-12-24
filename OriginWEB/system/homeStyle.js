// Home and lock screen style: dock, grid, icon effects, widgets, status bar, clock effects,
// lock screen widgets and shortcuts, wallpaper shuffle and gestures. Settings live in customize.js.
const HomeStyle = (window.HomeStyle = (() => {
    const {get, set, h, GALLERY, themeUrl, setWallpaper} = Customize;
    const any = (list) => list[Math.floor(Math.random() * list.length)];

    // ================= attributes for studio.css =================
    const ATTRIBUTES = {dock: "dock", iconFx: "iconfx", iconIdle: "idle", labelColor: "label", dots: "dots", battery: "battery", statusLook: "status", lockFx: "clockfx", widgetLook: "widgets"};
    const label = h("span", "statusText");
    document.getElementById("statusClock").after(label);
    function apply() {
        const cfg = get();
        for (const [key, name] of Object.entries(ATTRIBUTES)) phone.dataset[name] = cfg[key];
        phone.classList.toggle("labelBold", cfg.labelBold);
        phone.classList.toggle("labelShadow", cfg.labelShadow);
        phone.style.setProperty("--dockRadius", cfg.dockRadius + "px");
        if (label.textContent !== cfg.statusText) label.textContent = cfg.statusText;
        paintLock();
        paintShortcuts();
        applyGrid();
    }

    // ================= actions (gestures, lock shortcuts, Control Center) =================
    async function shuffleWallpaper() {
        const now = localStorage.getItem("wallpaperHome"),
            [file, name, accent, , tint] = any(GALLERY.filter(([f]) => themeUrl(`pinterest/${f}.jpg`) !== now)),
            url = themeUrl(`pinterest/${file}.jpg`),
            img = new Image();
        img.src = url.slice(5, -2);
        await img.decode().catch(() => {}); // no flash while the picture is loading
        setWallpaper(url, url);
        set({accent, tint});
        localStorage.setItem("shuffled_at", Date.now());
        return name;
    }
    const ACTIONS = {
        none: ["Nothing", () => {}],
        search: ["Search", () => OS.openSpotlight()],
        library: ["App library", () => Nav.library()],
        control: ["Control Center", () => openCC()],
        studio: ["Home studio", () => Studio.open()],
        recents: ["Recent apps", () => Nav.recents()],
        shuffle: ["New wallpaper", () => shuffleWallpaper().then((name) => tb_system(`Wallpaper: ${name}`))],
        dark: ["Dark mode", () => set({mode: phone.classList.contains("darkMode") ? "light" : "dark"})],
        lock: ["Lock screen", () => (powerOff(), showLockScreen())],
        flashlight: ["Flashlight", () => document.body.classList.toggle("flashlight")],
        camera: ["Camera", () => launch("app_camera")],
        notes: ["Notes", () => launch("app_notes")],
        music: ["Music", () => launch("app_music")],
    };
    const run = (name) => ACTIONS[name]?.[1]();
    function openCC() {
        openControlsCenter();
        isOpen_cc = true;
        removeEventListener_cc();
    }
    function launch(id) {
        if (!isLock) return openAppByID(id);
        // The password, if there is one, is asked first.
        showPasswordScreen(() => {
            hiddenLockScreen();
            setTimeout(() => openAppByID(id), 700 * speed);
        });
    }

    // A long press on an empty place of the home screen.
    let hold = 0,
        from = null;
    allAppScreen.addEventListener("pointerdown", (e) => {
        if (!e.target.classList.contains("appScreen") || currentOpeningElApp || !e.isPrimary) return;
        from = [e.clientX, e.clientY];
        hold = setTimeout(() => {
            if (dragTarget || isLock || Layers.any()) return;
            navigator.vibrate?.(12);
            run(get().gestureHold);
        }, 600);
    });
    const release = () => clearTimeout(hold);
    window.addEventListener("pointermove", (e) => from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 8 && release());
    for (const type of ["pointerup", "pointercancel"]) window.addEventListener(type, release);

    // ================= lock screen =================
    const row = h("p", "lockRow"),
        QUOTES = ["Make today count.", "Small steps, every day.", "Stay curious.", "Less, but better.", "Breathe. You’ve got this.", "Create something small.", "Look up at the sky."];
    lockContent.firstElementChild.append(row);
    function paintLock() {
        const cfg = get(),
            parts = [];
        const chip = (text) => parts.push(Object.assign(document.createElement("span"), {textContent: text}));
        if (cfg.lockWeather) {
            const w = Weather.cached,
                now = w && Weather.describe(w.current.weather_code, w.current.is_day);
            chip(w ? `${now.icon} ${Math.round(w.current.temperature_2m)}° ${w.city.name}` : "🌡️ --°");
        }
        if (cfg.lockBattery) chip(`${document.querySelector("#battery").classList.contains("charging") ? "⚡" : "🔋"} ${parseInt(document.querySelector("#battery .batteryNum").textContent) || 100}%`);
        if (cfg.lockEvent) {
            const today = new Date(),
                iso = [today.getFullYear(), today.getMonth() + 1, today.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
            let next;
            try {
                next = JSON.parse(localStorage.getItem("calendar_events") || "[]").filter((e) => e.date >= iso).sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")))[0];
            } catch {
                // damaged calendar data: no event
            }
            chip("📅 " + (next ? `${next.date === iso ? next.time || "Today" : next.date.slice(5).split("-").reverse().join(".")} ${next.name}` : "No events"));
        }
        if (cfg.lockQuote) chip(`“${QUOTES[new Date().getDate() % QUOTES.length]}”`);
        if (row.textContent !== parts.map((el) => el.textContent).join("")) row.replaceChildren(...parts);
    }
    setInterval(paintLock, 30000);

    const SHORTCUTS = {
        none: "",
        flashlight: null, // the pictures from index.html
        camera: null,
        dark: "M480-120q-150 0-255-105T120-480q0-150 105-255t255-105q14 0 27.500 1t26.500 3q-41 29-65.500 75.500T444-660q0 90 63 153t153 63q55 0 101-24.500t75-65.500q2 13 3 26.500t1 27.500q0 150-105 255T480-120Z",
        shuffle: "M560-160v-80h104L537-367l57-57 126 126v-102h80v240H560Zm-344 0-56-56 504-504H560v-80h240v240h-80v-104L216-160Zm151-377L160-744l56-56 207 207-56 56Z",
        notes: "M200-120q-33 0-56.500-23.500T120-200v-560q0-33 23.500-56.500T200-840h560q33 0 56.500 23.500T840-760v360L560-120H200Zm80-280h200v-80H280v80Zm0-160h400v-80H280v80Zm240 360 240-240H520v240Z",
        music: "M400-120q-66 0-113-47t-47-113q0-66 47-113t113-47q23 0 42.500 5.500T480-418v-422h240v160H560v400q0 66-47 113t-113 47Z",
    };
    const buttons = [...document.querySelectorAll("#lockScreen .bottomBtn .circle")];
    [SHORTCUTS.flashlight, SHORTCUTS.camera] = buttons.map((button) => button.innerHTML);
    const picture = (name) => (/^M/.test(SHORTCUTS[name] || "") ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -960 960 960"><path d="${SHORTCUTS[name]}"/></svg>` : SHORTCUTS[name] || "");
    function paintShortcuts() {
        [get().lockLeft, get().lockRight].forEach((name, i) => {
            if (buttons[i].dataset.action === name) return;
            buttons[i].dataset.action = name;
            buttons[i].innerHTML = picture(name);
            buttons[i].setAttribute("aria-label", ACTIONS[name]?.[0] || "");
        });
    }
    for (const button of buttons) {
        button.setAttribute("role", "button");
        button.addEventListener("click", (e) => {
            e.stopPropagation(); // two quick taps on a button do not turn the screen off
            if (isOn) run(button.dataset.action);
        });
    }

    // ================= wallpaper shuffle =================
    const PERIODS = {hourly: 3600e3, daily: 864e5};
    function shuffleIfDue() {
        const period = PERIODS[get().shuffle];
        if (period && !document.hidden && Date.now() - (localStorage.getItem("shuffled_at") || 0) > period) shuffleWallpaper();
    }
    setInterval(shuffleIfDue, 60000);
    let wasHidden = allAppScreen.classList.contains("hidden");
    phone.classList.toggle("locked", wasHidden);
    new MutationObserver(() => {
        const hidden = allAppScreen.classList.contains("hidden");
        if (wasHidden === hidden) return;
        wasHidden = hidden;
        phone.classList.toggle("locked", hidden);
        if (hidden && get().shuffle === "unlock") shuffleWallpaper(); // ready before the next unlock
        else if (hidden) shuffleIfDue();
    }).observe(allAppScreen, {attributes: true, attributeFilter: ["class"]});

    // ================= grid =================
    let grid = get().homeGrid;
    async function applyGrid() {
        const wanted = get().homeGrid;
        if (wanted === grid) return;
        grid = wanted;
        if (deviceType !== "phone") return;
        [COLS, ROWS] = homeGrid("phone", 4, 6).map(String);
        root.style.setProperty("--appscreen-grid-col", COLS);
        root.style.setProperty("--appscreen-grid-row", ROWS);
        for (const icon of document.querySelectorAll(".appScreen > .iconApp")) {
            const {gridRowStart, gridColumnStart} = getComputedStyle(icon),
                [rows, cols] = (icon.dataset.size || "1x1").split("x").map(Number);
            if (+gridRowStart + rows - 1 > ROWS || +gridColumnStart + cols - 1 > COLS) await placeInFreeCell(icon);
        }
        const outside = [...favApp.querySelectorAll(":scope > .iconApp")].filter((icon) => +getComputedStyle(icon).gridColumnStart > COLS);
        for (const icon of outside) await placeInFreeCell(icon);
        await updateGap();
        settle();
    }
    /** After icons have been moved by a script. */
    function settle() {
        invalidateScreenCache();
        invalidateIconsCache();
        buildDots();
        updateAppPositions(() => {}, true);
        saveAppLayout();
    }

    // ================= widgets =================
    const WIDGETS = [["app_weather", "Weather"], ["app_calendar", "Calendar"], ["app_clock", "Clock"], ["app_music", "Music"], ["app_notes", "Notes"], ["app_gallery", "Photo"], ["app_settings", "Battery"]];
    const iconOf = (id) => document.querySelector(`#allAppIconScreen .iconApp[data-app="${id}"]`);
    const isWidget = (id) => iconOf(id)?.dataset.size === "2x2";
    async function setWidget(id, on) {
        const icon = iconOf(id),
            app = document.getElementById(id);
        if (!icon) return tb_system("This app is in a folder or has been removed.");
        if (on) {
            if (!applyIconBackgroundBySize(icon, "2x2")) icon.dataset.support2x2 = "1";
            const inDock = icon.parentElement === favApp,
                {gridRowStart: r, gridColumnStart: c} = getComputedStyle(icon);
            icon.dataset.size = app.dataset.size = "2x2";
            const spot = !inDock && [[+r, +c], [+r, c - 1], [r - 1, +c], [r - 1, c - 1]].find(([y, x]) => y > 0 && x > 0 && y < ROWS && x < COLS && isAreaFree(icon.parentElement, y, x, 2, 2, icon));
            if (spot) icon.style.gridArea = `${spot[0]} / ${spot[1]} / ${spot[0] + 2} / ${spot[1] + 2}`;
            else await placeInFreeCell(icon);
            icon.scrollIntoView({behavior: "smooth", inline: "center", block: "nearest"});
        } else {
            const {gridRowStart, gridColumnStart} = getComputedStyle(icon);
            delete icon.dataset.size;
            delete app.dataset.size;
            icon.style.gridArea = `${gridRowStart} / ${gridColumnStart}`;
            applyIconBackgroundBySize(icon, "1x1");
        }
        updateBgIcon(icon);
        window.Icons?.update(icon);
        settle();
        window.dispatchEvent(new Event("os:customize"));
    }

    // ================= dock magnifier and tap animation =================
    function magnify(x) {
        for (const icon of favApp.querySelectorAll(":scope > .iconApp")) {
            const r = icon.getBoundingClientRect(),
                near = x === null ? 0 : Math.max(0, 1 - Math.abs(x - r.left - r.width / 2) / 80);
            icon.style.setProperty("--zoom", (1 + 0.28 * near * near * (3 - 2 * near)).toFixed(3));
        }
    }
    favApp.addEventListener("pointermove", (e) => get().dockZoom && !dragTarget && magnify(e.clientX));
    for (const type of ["pointerleave", "pointercancel"]) favApp.addEventListener(type, () => magnify(null));

    const TAPS = {
        jelly: [[{scale: "var(--s)"}, {scale: "calc(var(--s) * 1.14) calc(var(--s) * 0.86)"}, {scale: "calc(var(--s) * 0.92) calc(var(--s) * 1.08)"}, {scale: "var(--s)"}], 420],
        spin: [[{rotate: "0deg"}, {rotate: "360deg"}], 480],
        shake: [[{rotate: "0deg"}, {rotate: "-9deg"}, {rotate: "8deg"}, {rotate: "-5deg"}, {rotate: "0deg"}], 360],
        flash: [[{filter: "brightness(1)"}, {filter: "brightness(1.9)"}, {filter: "brightness(1)"}], 380],
    };
    allAppScreen.addEventListener("pointerdown", (e) => {
        const tap = TAPS[get().iconTap],
            icon = tap && e.target.closest(".iconApp");
        if (icon) icon.animate(tap[0], {duration: tap[1] * speed, easing: "ease-out"});
    });

    window.addEventListener("os:customize", apply);
    apply();
    return {ACTIONS, SHORTCUTS: Object.keys(SHORTCUTS), WIDGETS, isWidget, setWidget, shuffleWallpaper, run, openCC, launch};
})());
