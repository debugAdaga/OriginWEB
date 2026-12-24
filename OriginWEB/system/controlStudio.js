// Control Center studio: new tiles and widgets, colours, backdrops, header, animations,
// a separate colour and name for every tile, own layouts, and the page in Settings.
const ControlStudio = (window.ControlStudio = (() => {
    const {h, get, set, live, choice, slider, toggle, card, page, tabs, save} = Customize;
    const {field} = Studio;
    const HEX = /^#[\da-f]{6}$/i;

    // ================= new tiles =================
    const tap = {}; // name → action
    const state = {}; // name → is it on?
    /** A square switch or button. The picture is drawn on a 24 × 24 grid. */
    function addTile(name, label, path, action, isOn) {
        const tile = h("div", "item liquid cc nonActive", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill-rule="evenodd" d="${path}"/></svg><label>${label}</label>`);
        tile.setAttribute("name", name);
        tile.dataset.size = "1x1";
        storeGridCC.append(tile);
        tap[name] = action;
        if (isOn) state[name] = isOn;
    }
    /** A tile with its own contents, repainted by `paint`. */
    const widgets = {};
    function addWidget(name, size, sizes, paint, action) {
        const tile = h("div", "item liquid cc nonActive ccWidget", '<div class="ccFace"></div>');
        tile.setAttribute("name", name);
        tile.dataset.size = size;
        tile.dataset.sizes = sizes;
        storeGridCC.append(tile);
        widgets[name] = paint;
        tap[name] = action;
    }
    const leave = (action) => () => {
        OS.closeOverlay();
        setTimeout(action, 260 * speed);
    };
    const app = (id) => leave(() => HomeStyle.launch(id));
    const filters = new Set();
    const filter = (name) => {
        filters.has(name) ? filters.delete(name) : filters.add(name);
        screenFilter.className = [...filters].join(" ");
    };
    const screenFilter = h("div");
    screenFilter.id = "screenFilter";
    phone.append(screenFilter);
    let wakeLock = null;
    async function keepAwake() {
        try {
            if (wakeLock) await wakeLock.release();
            else {
                wakeLock = await navigator.wakeLock.request("screen");
                wakeLock.onrelease = () => {
                    wakeLock = null;
                    paint();
                };
            }
        } catch {
            tb_system("The browser does not allow this here");
        }
        paint();
    }
    async function fullscreen() {
        try {
            await (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
        } catch {
            tb_system("Full screen is not available here");
        }
    }
    document.addEventListener("fullscreenchange", () => paint());

    addTile("darkMode", "Dark mode", "M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9Z", () => HomeStyle.run("dark"), () => phone.classList.contains("darkMode"));
    addTile("shuffleWallpaper", "Wallpaper", "M4 3h16a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5c0-1.100.9-2 2-2Zm0 14.500 5-6 3.500 4.200 2.500-3.200 5 5V5H4v12.500ZM15.500 9.500a1.800 1.800 0 1 0 0-3.600 1.800 1.800 0 0 0 0 3.600Z", () => HomeStyle.run("shuffle"));
    addTile("liveWallpaper", "Live paper", "m12 2 1.900 5.600L19.500 9.500l-5.600 1.900L12 17l-1.900-5.600L4.500 9.500l5.600-1.900ZM19 15l.9 2.600 2.600.9-2.600.9L19 22l-.9-2.600-2.600-.9 2.600-.9ZM5 15l.7 1.800 1.800.7-1.800.7L5 20l-.7-1.800-1.800-.7 1.800-.7Z", () => {
        const kinds = Effects.KINDS.map(([kind]) => kind),
            next = Effects.KINDS[(kinds.indexOf(get().live) + 1) % kinds.length];
        set({live: next[0]});
        tb_system(`Live wallpaper: ${next[1]}`);
    }, () => get().live !== "none");
    addTile("surprise", "Surprise", "M12 7c-1.500-4-6.500-4-6.500-1 0 .7.3 1.300.8 1.500H3v5h8v-5h2v5h8v-5h-3.300c.5-.2.8-.8.8-1.500 0-3-5-3-6.500 1ZM4 14h7v7H4Zm9 0h7v7h-7Z", () => Studio.surprise());
    addTile("themes", "Studio", "M12 2a10 10 0 1 0 0 20c1.100 0 2-.9 2-2 0-.5-.2-1-.5-1.300-.3-.4-.5-.8-.5-1.300 0-1.100.9-2 2-2h2.400A4.600 4.600 0 0 0 22 10.800C22 5.900 17.500 2 12 2ZM6.500 13a1.500 1.500 0 1 1 0-3 1.500 1.500 0 0 1 0 3Zm3-4.500a1.500 1.500 0 1 1 0-3 1.500 1.500 0 0 1 0 3Zm5 0a1.500 1.500 0 1 1 0-3 1.500 1.500 0 0 1 0 3Z", leave(() => Studio.open()));
    addTile("grayscale", "Greyscale", "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 2.500v15a7.500 7.500 0 0 1 0-15Z", () => filter("grey"), () => filters.has("grey"));
    addTile("invert", "Invert", "M12 2.500s7 7 7 12a7 7 0 0 1-14 0c0-5 7-12 7-12Zm0 4v12.500a4.500 4.500 0 0 0 4.500-4.500c0-2.300-2.300-5.600-4.500-8Z", () => filter("invert"), () => filters.has("invert"));
    addTile("lowPower", "Low power", "M4 7h13a2 2 0 0 1 2 2v1h2v4h-2v1a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9c0-1.100.9-2 2-2Zm1 2.500v5h4v-5Z", () => {
        phone.classList.toggle("lowPower");
        tb_system(phone.classList.contains("lowPower") ? "Low power: effects are paused" : "Effects are back");
        window.dispatchEvent(new Event("os:customize"));
    }, () => phone.classList.contains("lowPower"));
    addTile("fullscreen", "Full screen", "M3 3h7v2.500H5.500V10H3Zm11 0h7v7h-2.500V5.500H14ZM3 14h2.500v4.500H10V21H3Zm15.500 0H21v7h-7v-2.500h4.500Z", fullscreen, () => !!document.fullscreenElement);
    addTile("keepAwake", "Stay awake", "M4 8h13v2h2a3 3 0 0 1 0 6h-2.400A5 5 0 0 1 12 19H9a5 5 0 0 1-5-5Zm13 4v2h2a1 1 0 0 0 0-2ZM7 2h2v4H7Zm4 0h2v4h-2ZM4 20.500h13V22H4Z", keepAwake, () => !!wakeLock);
    addTile("lockScreen", "Lock", "M6 10V7a6 6 0 0 1 12 0v3h1a1.500 1.500 0 0 1 1.500 1.500v8A2.500 2.500 0 0 1 18 22H6a2.500 2.500 0 0 1-2.500-2.500v-8A1.500 1.500 0 0 1 5 10Zm2.500 0h7V7a3.500 3.500 0 0 0-7 0Z", leave(() => isLock || HomeStyle.run("lock")));
    addTile("search", "Search", "M10.500 3a7.500 7.500 0 0 1 6 12l4.700 4.700-1.800 1.800-4.700-4.700a7.500 7.500 0 1 1-4.200-13.800Zm0 2.500a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z", leave(() => HomeStyle.run("search")));
    addTile("camera", "Camera", "M9 4h6l1.500 2.500H20a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.500c0-1.100.9-2 2-2h3.500Zm3 4.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9Z", app("app_camera"));
    addTile("notes", "Notes", "M5 3h14a2 2 0 0 1 2 2v9l-7 7H5a2 2 0 0 1-2-2V5c0-1.100.9-2 2-2Zm2 4v2h10V7Zm0 4v2h6v-2Z", app("app_notes"));
    addTile("alarm", "Clock", "M12 4a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-1.200 4h2.200v4.600l3.200 1.900-1.100 1.900-4.300-2.600ZM5.500 1.500l1.500 1.700-4 3.500-1.500-1.700Zm13 0 4 3.500L21 6.700l-4-3.500Z", app("app_clock"));
    addTile("dice", "Dice", "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5c0-1.100.9-2 2-2Zm2.500 3a1.600 1.600 0 1 0 0 3.200 1.600 1.600 0 0 0 0-3.200Zm9 0a1.600 1.600 0 1 0 0 3.200 1.600 1.600 0 0 0 0-3.200ZM12 10.400a1.600 1.600 0 1 0 0 3.200 1.600 1.600 0 0 0 0-3.200Zm-4.500 4.400a1.600 1.600 0 1 0 0 3.200 1.600 1.600 0 0 0 0-3.200Zm9 0a1.600 1.600 0 1 0 0 3.200 1.600 1.600 0 0 0 0-3.200Z", () => tb_system(`🎲 ${1 + Math.floor(Math.random() * 6)}`));

    const pad = (n) => String(n).padStart(2, "0");
    const clock = () => {
        const now = new Date(),
            hours = get().hour12 ? now.getHours() % 12 || 12 : pad(now.getHours());
        return `${hours}:${pad(now.getMinutes())}`;
    };
    const date = (options) => new Date().toLocaleDateString("en-GB", options);
    addWidget("clockTile", "2x2", "2x1 2x2 4x1", () => `<b>${clock()}</b><small>${date({weekday: "short", day: "numeric", month: "short"})}</small>`, app("app_clock"));
    addWidget("dateTile", "2x1", "2x1 2x2", () => `<em>${date({weekday: "short"})}</em><b>${date({day: "numeric"})}</b><small>${date({month: "short"})}</small>`, app("app_calendar"));
    addWidget("weatherTile", "2x2", "2x1 2x2 4x1", () => {
        const w = Weather.cached,
            now = w && Weather.describe(w.current.weather_code, w.current.is_day),
            city = h("small");
        city.textContent = w ? w.city.name : "Weather";
        return `<span>${now?.icon ?? "🌡️"}</span><b>${w ? Math.round(w.current.temperature_2m) : "--"}°</b>${city.outerHTML}`;
    }, app("app_weather"));
    addWidget("batteryTile", "2x1", "2x1 2x2", () => {
        const level = parseInt(document.querySelector("#battery .batteryNum").textContent) || 100;
        return `<i class="gauge" style="--level:${level}%"></i><b>${level}%</b><small>${document.getElementById("battery").classList.contains("charging") ? "Charging" : "Battery"}</small>`;
    }, () => tap.lowPower());

    // ================= painting =================
    const COLORS = {wifi: "#2f8cff", mobileData: "#2fc46b", airplaneMode: "#ff9f0a", bluetooth: "#3f6bff", share: "#19b7c4", groupConnect: "#19b7c4", soundMode: "#ff5a7a", focus: "#7a5cff", flashlight: "#ffb300", location: "#1fbf75", devices: "#5a7dff", gameMode: "#ff5b3a", nfc: "#17a9b8", speedUp: "#ff8a00", eyeProtection: "#f2b705", boostMode: "#ff3d6e", calculator: "#ff8a00", screenRecord: "#ff3b30", dcDiming: "#8e8e93", darkMode: "#5b5bd6", shuffleWallpaper: "#e0559f", liveWallpaper: "#a05cff", surprise: "#ff4f8b", themes: "#b26bff", grayscale: "#8e8e93", invert: "#36a3ff", lowPower: "#f2b705", fullscreen: "#34b85a", keepAwake: "#b9803f", lockScreen: "#5a7dff", search: "#2f8cff", camera: "#6b7280", notes: "#f5b400", alarm: "#ff7a1a", dice: "#e5484d"};
    const palette = () => (get().ccPalette === "white" && get().ccAccent ? "accent" : get().ccPalette);
    const accent = () => get().accent || "#ff5064";
    function tileColor(name) {
        const own = get().ccTiles[name]?.color;
        if (own) return own;
        return {rainbow: COLORS[name] || "#5a7dff", custom: get().ccColor}[palette()] || accent();
    }
    function paint() {
        const cfg = get(),
            kind = palette();
        for (const tile of gridCC.querySelectorAll(":scope > .item")) {
            const name = getCCName(tile),
                own = cfg.ccTiles[name],
                color = tileColor(name),
                label = tile.querySelector(":scope > label");
            tile.style.setProperty("--tileTint", color);
            tile.style.setProperty("--tileOn", kind === "gradient" && !own?.color ? `linear-gradient(135deg, ${color}, color-mix(in srgb, ${color}, #7a3cff 65%))` : color);
            tile.toggleAttribute("data-tint", !!own?.color);
            if (state[name]) tile.classList.toggle("active", state[name]());
            if (label) {
                label.dataset.text ??= label.textContent;
                const text = own?.label || label.dataset.text;
                if (label.textContent !== text) label.textContent = text;
            }
        }
        for (const [name, face] of Object.entries(widgets)) {
            const html = face();
            for (const el of controlCenter.querySelectorAll(`.ccWidget[name="${name}"] > .ccFace`)) if (el.dataset.html !== html) (el.innerHTML = html), (el.dataset.html = html);
        }
        paintHeader();
    }
    function paintSliders() {
        for (const tile of gridCC.querySelectorAll(".item.slider")) {
            const value = Math.round(parseFloat(tile.querySelector(".sliderIN").style.height)) + "%";
            if (tile.dataset.value !== value) tile.dataset.value = value;
            tile.toggleAttribute("data-high", parseFloat(value) > 85);
        }
    }

    // ================= header and backdrop =================
    const header = h("div", "ccHeader");
    controlCenter.querySelector(".ccBackground").after(header);
    function paintHeader() {
        const {ccHeader, name} = get(),
            lines = {
                clock: [clock(), date({weekday: "long", day: "numeric", month: "long"})],
                greeting: [Customize.hello(), name || date({weekday: "long"})],
                title: ["Controls", `${gridCC.querySelectorAll(":scope > .item.active, :scope > .item > .active").length} on`],
            }[ccHeader] || [];
        if (header.dataset.text === lines.join("|")) return;
        header.dataset.text = lines.join("|");
        header.replaceChildren(...lines.map((line, i) => Object.assign(document.createElement(i ? "small" : "b"), {textContent: line})));
    }
    const background = controlCenter.querySelector(".ccBackground");
    function apply() {
        const cfg = get();
        const data = {palette: palette(), accent: palette() === "white" ? "" : "1", tintall: cfg.ccTintAll ? "1" : "", slider: cfg.ccSlider, values: cfg.ccValues ? "1" : "", glow: cfg.ccGlow ? "1" : ""};
        Object.assign(controlCenter.dataset, data);
        background.dataset.kind = cfg.ccBackdrop;
        controlCenter.style.setProperty("--ccBright", 1 - cfg.ccDim / 100);
        controlCenter.style.setProperty("--ccDim", cfg.ccDim / 100);
        controlCenter.style.setProperty("--ccFill", cfg.ccFill + "%");
        controlCenter.style.setProperty("--ccColor", cfg.ccColor);
        paint();
    }
    /** For one-handed use the tiles move down as far as their number allows. */
    function place() {
        const rows = Math.max(1, ...[...gridCC.querySelectorAll(":scope > .item")].map((el) => getCCGridRect(el).rowEnd - 1)),
            room = phone.offsetHeight - 115 - rows * 60 - 28;
        const down = get().ccPos === "bottom" && !controlCenter.classList.contains("editing") && !phone.matches(".computerMode");
        controlCenter.style.setProperty("--ccShift", (down ? Math.max(0, room) : 0) + "px");
    }
    let timer = 0;
    new MutationObserver(() => {
        const open = controlCenter.classList.contains("open");
        clearInterval(timer);
        if (!controlCenter.classList.contains("editing")) inspect(null);
        if (!open) return;
        place();
        paint();
        paintSliders();
        timer = setInterval(paint, 1000);
    }).observe(controlCenter, {attributes: true, attributeFilter: ["class"]});
    new MutationObserver(() => {
        paint();
        paintSliders();
    }).observe(gridCC, {childList: true});
    // Slider percentages follow the drag; other style changes in the grid are ignored.
    new MutationObserver((list) => list.some((record) => record.target.classList.contains("sliderIN")) && paintSliders()).observe(gridCC, {attributes: true, attributeFilter: ["style"], subtree: true});

    // ================= opening animation =================
    const END = {transform: "none", opacity: 1};
    const ENTER = {
        slide: () => [[{transform: "translateY(-90px)", opacity: 0}, END], {duration: 420}],
        wave: ({row, col}) => [[{transform: "translateY(46px) scale(0.7)", opacity: 0}, {transform: "translateY(-5px) scale(1.03)", opacity: 1, offset: 0.7}, END], {duration: 460, delay: (row + col) * 34}],
        flip: ({row}) => [[{transform: "perspective(500px) rotateX(-90deg)", opacity: 0}, END], {duration: 480, delay: row * 38}],
        zoom: () => [[{transform: "scale(1.7)", opacity: 0}, END], {duration: 380}],
        spin: ({row, col}) => [[{transform: "rotate(-120deg) scale(0.2)", opacity: 0}, END], {duration: 520, delay: (row + col) * 24}],
        fade: () => [[{opacity: 0}, END], {duration: 260}],
    };
    /** Used by openControlsCenter(): [keyframes, timing], or nothing for the standard animation. */
    function entrance(tile) {
        const make = ENTER[get().ccOpen];
        if (!make) return;
        const rect = getCCGridRect(tile),
            [frames, timing] = make({row: rect.rowStart, col: rect.colStart});
        return [frames, {fill: "both", easing: "cubic-bezier(.2,.9,.3,1)", ...timing, duration: timing.duration * speed, delay: (timing.delay || 0) * speed}];
    }

    // ================= taps =================
    controlCenter.addEventListener("click", (e) => {
        const tile = e.target.closest(".grid-cc.main > .item");
        if (!tile || Date.now() < ccSuppressClickUntil) return;
        if (controlCenter.classList.contains("editing")) return e.target.closest(".cc-delete-btn") ? inspect(null) : inspect(tile);
        const action = tap[getCCName(tile)];
        if (!action) return setTimeout(paintHeader);
        action();
        paint();
    });

    // ================= one tile in the editor =================
    const inspector = h("div", "ccInspector");
    inspector.hidden = true;
    controlCenter.append(inspector);
    for (const type of ["pointerdown", "click"]) inspector.addEventListener(type, (e) => e.stopPropagation());
    let selected = null;
    function inspect(tile) {
        selected?.classList.remove("selected");
        selected = tile;
        inspector.hidden = !tile;
        if (!tile) return;
        tile.classList.add("selected");
        const name = getCCName(tile),
            label = tile.querySelector(":scope > label"),
            change = (patch) => {
                const all = {...get().ccTiles},
                    next = {...all[name], ...patch};
                for (const key of Object.keys(next)) if (!next[key]) delete next[key];
                if (Object.keys(next).length) all[name] = next;
                else delete all[name];
                set({ccTiles: all});
            };
        const head = h("header", "", "<b></b>"),
            close = h("button", "", "✕");
        head.firstChild.textContent = label?.dataset.text || name.replace(/([A-Z])/g, " $1").replace("Tile", "").toLowerCase();
        close.setAttribute("aria-label", "Close");
        close.onclick = () => inspect(null);
        head.append(close);
        inspector.replaceChildren(head);

        const colors = h("div", "ccColors");
        for (const color of ["", "#ff453a", "#ff9f0a", "#ffd60a", "#30d158", "#17a9b8", "#0a84ff", "#7a5cff", "#ff5a9e"]) {
            const button = h("button", "", color ? "" : "A");
            button.style.background = color || "";
            button.setAttribute("aria-label", color || "Same as the others");
            button.setAttribute("aria-pressed", (get().ccTiles[name]?.color || "") === color);
            button.onclick = () => {
                change({color});
                inspect(tile);
            };
            colors.append(button);
        }
        const picker = h("input");
        Object.assign(picker, {type: "color", value: tileColor(name)});
        picker.setAttribute("aria-label", "Custom colour");
        picker.oninput = () => change({color: picker.value});
        colors.append(picker);
        if (!tile.matches(".ccWidget, .slider, .music")) inspector.append(colors);

        if (label) {
            const input = h("input", "ccName");
            Object.assign(input, {type: "text", maxLength: 14, placeholder: label.dataset.text, value: get().ccTiles[name]?.label || ""});
            input.setAttribute("aria-label", "Name");
            input.oninput = () => change({label: input.value.trim()});
            input.onkeydown = (e) => e.stopPropagation();
            inspector.append(input);
        }
        const sizes = ControlGlass.sizesOf(tile);
        if (sizes.length > 1) {
            const row = h("div", "ccSizes");
            for (const size of sizes) {
                const button = h("button", "", size.replace("x", " × "));
                button.setAttribute("aria-pressed", size === getCCSize(tile));
                button.onclick = () => {
                    if (size !== getCCSize(tile)) ControlGlass.resize(tile, size);
                    inspect(tile);
                };
                row.append(button);
            }
            inspector.append(row);
        }
    }

    // ================= own layouts =================
    /** The current tiles as data: [name, size, row, column]. */
    const layout = () =>
        getMainItemsCC().map((tile) => {
            const {rowStart, colStart} = getCCGridRect(tile);
            return [getCCName(tile), getCCSize(tile), rowStart, colStart];
        });
    function useLayout(list, name) {
        const taken = new Set(),
            good = [];
        for (const item of list.slice(0, 32)) {
            if (!Array.isArray(item) || typeof item[0] !== "string" || !/^[1-4]x[1-4]$/.test(item[1])) continue;
            const [title, size, row, col] = item,
                [cols, rows] = size.split("x").map(Number);
            if (!(row >= 1 && col >= 1 && row + rows <= 9 && col + cols <= 5) || !Number.isInteger(row) || !Number.isInteger(col)) continue;
            const cells = Array.from({length: cols * rows}, (_, i) => `${row + Math.floor(i / cols)}-${col + (i % cols)}`);
            if (cells.some((cell) => taken.has(cell))) continue;
            cells.forEach((cell) => taken.add(cell));
            good.push([title, size, row, col]);
        }
        if (good.length) ControlGlass.usePreset(name, good);
    }
    const cleanTiles = (tiles) =>
        Object.fromEntries(
            Object.entries(tiles)
                .slice(0, 60)
                .map(([name, tile]) => [name, {...(HEX.test(tile?.color) && {color: tile.color}), ...(typeof tile?.label === "string" && {label: tile.label.slice(0, 14)})}])
        );
    let saved = [];
    try {
        saved = JSON.parse(localStorage.getItem("ccSaved_v1")) || [];
    } catch {
        // damaged list: start again
    }
    const mini = (list) => `<span class="ccMini">${list.map(([, size, row, col]) => `<i style="grid-area:${+row}/${+col}/span ${+size.split("x")[1]}/span ${+size.split("x")[0]}"></i>`).join("")}</span>`;
    const DEFAULT = [...document.getElementById("cc-default-layout").content.querySelectorAll(".item")].map((el) => [el.getAttribute("name"), el.dataset.size, ...el.style.gridArea.split("/").slice(0, 2).map(Number)]);
    function layouts() {
        const el = h("div", "czLooks"),
            row = h("div", "czVibes ccLayouts"),
            add = h("button", "czButton", "Save my layout");
        add.onclick = () => {
            if (saved.length >= 6) return tb_system("Up to 6 layouts. Remove one first.");
            saved.push({name: `Mine ${Math.max(0, ...saved.map((item) => +item.name.replace(/\D/g, "") || 0)) + 1}`, list: layout()});
            store();
        };
        const store = () => {
            save("ccSaved_v1", JSON.stringify(saved));
            window.dispatchEvent(new Event("os:customize"));
        };
        el.append(row, add);
        return live(el, () => {
            const items = [["Default", DEFAULT], ...Object.entries(ControlGlass.PRESETS)].map(([name, list]) => {
                const item = h("div", "", `<button type="button">${mini(list)}<b>${name}</b></button>`);
                item.firstChild.onclick = () => ControlGlass.usePreset(name);
                return item;
            });
            saved.forEach(({name, list}, i) => {
                const item = h("div", "", `<button type="button">${mini(list)}<b></b></button><button type="button" class="remove" aria-label="Remove">✕</button>`);
                item.querySelector("b").textContent = name;
                item.firstChild.onclick = () => useLayout(list, name);
                item.lastChild.onclick = () => {
                    saved.splice(i, 1);
                    store();
                };
                items.push(item);
            });
            row.replaceChildren(...items);
        });
    }

    // ================= settings page =================
    const LOOKS = [["glass", "Liquid"], ["frost", "Frosted"], ["smoke", "Smoke"], ["neon", "Neon"], ["light", "Paper"], ["solid", "Classic"]];
    // [name, preview colours, settings]
    const BASE = {ccAccent: false, ccTintAll: false, ccFill: 0, ccGlow: false, ccBlur: 6, ccDim: 18, ccShape: "round", ccSlider: "white", ccBackdrop: "wallpaper"};
    const STYLES = [
        ["Crystal", "#dfe9ff, #8fb4ff", {ccLook: "glass", ccPalette: "white"}],
        ["Rainbow", "#ff5a7a, #ffc93c 40%, #2f8cff", {ccLook: "frost", ccPalette: "rainbow", ccDim: 35, ccBlur: 18}],
        ["Neon night", "#12061f, #b26bff", {ccLook: "neon", ccPalette: "rainbow", ccGlow: true, ccBackdrop: "black", ccSlider: "accent"}],
        ["Paper", "#fff, #dfe3ea", {ccLook: "light", ccPalette: "accent", ccDim: 5, ccBlur: 20, ccShape: "pill", ccSlider: "accent"}],
        ["Aurora", "#41f0b5, #5b8cff 50%, #c05cff", {ccLook: "glass", ccPalette: "gradient", ccBackdrop: "aurora", ccSlider: "gradient"}],
        ["Graphite", "#1c1c20, #55555f", {ccLook: "smoke", ccPalette: "white", ccDim: 45, ccBlur: 14}],
        ["Candy", "#ffb3d9, #b9a3ff", {ccLook: "frost", ccPalette: "custom", ccColor: "#ff6fae", ccTintAll: true, ccShape: "pill", ccBlur: 16, ccSlider: "gradient"}],
        ["Tinted", "#7a5cff, #2a1b66", {ccLook: "smoke", ccPalette: "accent", ccTintAll: true, ccBackdrop: "accent", ccSlider: "accent"}],
    ];
    function styles() {
        const row = h("div", "czVibes");
        for (const [name, colors, settings] of STYLES) {
            const button = h("button", "", `<span class="ccSwatch" style="background-image:linear-gradient(135deg, ${colors})"><i></i><i></i><i></i></span><b>${name}</b>`);
            button.onclick = () => set({...BASE, ...settings});
            row.append(button);
        }
        return row;
    }
    /** Real tiles in miniature on the real wallpaper. */
    function preview() {
        const picture = (name) => [...storeGridCC.children].find((el) => getCCName(el) === name)?.querySelector("svg").outerHTML.replace("iitem", "") || "",
            tile = (name, extra = "", text = "") => `<div class="ccTile ${extra}" data-name="${name}">${picture(name)}${text && `<span>${text}</span>`}</div>`;
        const stage = h("div", "ccStage", `${tile("wifi", "wide on", "Wi-Fi")}${tile("bluetooth", "on")}${tile("flashlight")}${tile("darkMode")}${tile("themes", "on")}${tile("focus", "wide", "Focus")}`);
        return live(stage, () => {
            const cfg = get();
            Object.assign(stage.dataset, {look: cfg.ccLook, shape: cfg.ccShape, accent: palette() === "white" ? "" : "1", tintall: cfg.ccTintAll ? "1" : "", glow: cfg.ccGlow ? "1" : "", kind: cfg.ccBackdrop});
            stage.style.setProperty("--ccBlur", cfg.ccBlur + "px");
            stage.style.setProperty("--ccDim", cfg.ccDim / 100);
            stage.style.setProperty("--ccFill", cfg.ccFill + "%");
            for (const el of stage.children) {
                const color = tileColor(el.dataset.name);
                el.style.setProperty("--tileTint", color);
                el.style.setProperty("--tileOn", palette() === "gradient" ? `linear-gradient(135deg, ${color}, color-mix(in srgb, ${color}, #7a3cff 65%))` : color);
            }
            requestAnimationFrame(() => {
                for (const el of stage.children)
                    if (ControlGlass.canRefract && cfg.ccLook === "glass" && el.offsetWidth) el.style.setProperty("--lens", `url(#${ControlGlass.lens(el.offsetWidth, el.offsetHeight, Math.round(parseFloat(getComputedStyle(el).borderTopLeftRadius)))})`);
                    else el.style.removeProperty("--lens");
            });
        });
    }
    function edit() {
        HomeStyle.openCC();
        setTimeout(() => !controlCenter.classList.contains("editing") && controlCenterEditorBtn.click(), 450);
    }
    function customColor() {
        const el = h("label", "czToggle ccPick", '<span>Own colour</span><input type="color" aria-label="Own colour">'),
            input = el.lastChild;
        input.oninput = () => set({ccColor: input.value, ccPalette: "custom", ccAccent: false});
        return live(el, () => (input.value = get().ccColor));
    }
    page({
        id: "app_SettingsAppControlCenter",
        title: "Control Center",
        hint: "styles &#x2022; colours &#x2022; tiles &#x2022; layouts",
        icon: "M7 3h10a4 4 0 0 1 0 8H7a4 4 0 0 1 0-8Zm0 2.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6ZM7 13h10a4 4 0 0 1 0 8H7a4 4 0 0 1 0-8Zm10 2.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6Z",
        after: "app_SettingsAppStudio",
        build() {
            const show = h("button", "czButton", "Open"),
                change = h("button", "czButton", "Edit tiles"),
                buttons = h("div", "czUse"),
                reset = h("button", "czButton danger", "Reset names and colours of tiles");
            show.onclick = HomeStyle.openCC;
            change.onclick = edit;
            reset.onclick = () => {
                set({ccTiles: {}});
                tb_system("Tiles have been reset");
            };
            buttons.append(show, change);
            const colour = field("Active tiles", "ccPalette", [["white", "White"], ["accent", "Accent"], ["rainbow", "Rainbow"], ["gradient", "Gradient"], ["custom", "Own"]], (ccPalette) => set({ccPalette, ccAccent: false}));
            live(colour, () => colour.querySelectorAll("button").forEach((button) => button.setAttribute("aria-pressed", button.value === palette())));
            return [
                card("", preview(), buttons),
                tabs([
                    ["Style", card("One-tap styles", styles()), card("Material", choice("czChips", "Material", LOOKS, () => get().ccLook, (ccLook) => set({ccLook})), slider("Tile fill", [0, 70, 1], () => get().ccFill, (ccFill) => set({ccFill}), (v) => v + "%"), toggle("Glow around active tiles", "ccGlow"))],
                    ["Colour", card("Colours", colour, customColor(), toggle("Tint inactive tiles", "ccTintAll")), card("Background", field("Style", "ccBackdrop", [["wallpaper", "Wallpaper"], ["aurora", "Aurora"], ["accent", "Accent"], ["black", "Black"]]), slider("Blur", [0, 30, 1], () => get().ccBlur, (ccBlur) => set({ccBlur}), (v) => v + " px"), slider("Dim", [0, 80, 1], () => get().ccDim, (ccDim) => set({ccDim}), (v) => v + "%"))],
                    [
                        "Tiles",
                        card("Tiles", field("Shape", "ccShape", [["square", "Square"], ["round", "Rounded"], ["pill", "Capsule"]]), toggle("Tile names", "ccLabels"), reset),
                        card("Sliders", field("Colour", "ccSlider", [["white", "White"], ["accent", "Accent"], ["gradient", "Gradient"], ["duo", "Two colours"]]), toggle("Show the percentage", "ccValues")),
                        card("Panel", field("Header", "ccHeader", [["clock", "Clock"], ["greeting", "Greeting"], ["title", "Title"], ["none", "None"]]), field("Opening", "ccOpen", [["pop", "Pop"], ["slide", "Slide"], ["wave", "Wave"], ["flip", "Flip"], ["zoom", "Zoom"], ["spin", "Spin"], ["fade", "Fade"]]), field("Position", "ccPos", [["top", "Top"], ["bottom", "Within reach"]])),
                    ],
                    ["Layouts", card("Layouts", layouts(), h("small", "czHint", "In the editor hold a tile to move it, drag its corner to resize it, tap it to change its colour and name, press + to add more."))],
                ]),
            ];
        },
    });

    window.addEventListener("os:customize", apply);
    apply();
    return {entrance, layout, useLayout, cleanTiles, styles, preview, paint};
})());
