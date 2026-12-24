// Look and feel of the phone: theme, glass, accent, icons, font, wallpaper effects, greeting.
// Builds Settings → Appearance and gives the same live controls to the welcome screen (setup.js).
const Customize = (window.Customize = (() => {
    const KEY = "customize_v1";
    const WALLPAPERS = "/OriginWEB/originData/wallpaper/";
    const DEFAULTS = {mode: "light", accent: "", icons: "default", font: "", blur: 0, dim: 0, hour12: false, seconds: false, speed: 1, name: "", greet: true,
        tint: "", motionApp: "fluid", motionPage: "slide", ccLook: "glass", ccShape: "round", ccBlur: 6, ccAccent: false, ccLabels: true,
        recArea: "screen", recBitrate: 8, recFps: 60, recFormat: "auto", recCountdown: 3, recTouches: true, recSound: false, recSharp: false,
        // home screen, see homeStyle.js and effects.js
        live: "none", liveCount: 50, liveSpeed: 1, liveLock: true, hue: 0, saturation: 100, dock: "glass", dockRadius: 32, dockZoom: false,
        iconFx: "none", iconIdle: "none", iconTap: "none", touchFx: "none", labelColor: "auto", labelBold: false, labelShadow: false, dots: "dots",
        battery: "pill", statusLook: "clear", statusText: "", lockFx: "none", lockWeather: false, lockBattery: false, lockEvent: false, lockQuote: false, shuffle: "off",
        lockLeft: "flashlight", lockRight: "camera", widgetLook: "color", gestureUp: "library", gestureDown: "search", gestureHold: "studio", homeGrid: "4x6", vibe: "",
        // Control Center, see controlStudio.js
        ccPalette: "white", ccColor: "#7a5cff", ccTintAll: false, ccFill: 0, ccDim: 18, ccBackdrop: "wallpaper", ccHeader: "clock", ccOpen: "pop", ccPos: "top",
        ccSlider: "white", ccValues: true, ccGlow: false, ccTiles: {}};

    const FONTS = {
        "": ["Default", "inherit"],
        inter: ["Inter", '"Inter", system-ui, sans-serif'],
        ubuntu: ["Ubuntu", '"Ubuntu", system-ui, sans-serif'],
        fredoka: ["Fredoka", '"Fredoka", system-ui, sans-serif'],
        serif: ["Serif", 'Georgia, "Times New Roman", serif'],
        mono: ["Mono", 'ui-monospace, Consolas, "DejaVu Sans Mono", monospace'],
    };
    const ACCENTS = ["", "#ff7a1a", "#f2b705", "#34b85a", "#17a9b8", "#2f7df6", "#8a5cf5", "#e0559f", "#8e8e93"];
    // [name, lock wallpaper, home wallpaper, accent, icon style, dark mode, glass 0…1]
    const THEMES = [
        ["Origin", "wallpaper_1.png", "wallpaper_2.png", "", "default", "light", 0],
        ["Aurora", "wallpaper_4.png", "wallpaper_4.png", "#17a9b8", "clear", "light", 0.25],
        ["Ocean", "coloros15/wallpaper_14.jpg", "coloros15/wallpaper_14.jpg", "#2f7df6", "tinted", "dark", 0.35],
        ["Desert", "coloros15/wallpaper_10.jpg", "coloros15/wallpaper_10.jpg", "#ff7a1a", "default", "light", 0.4],
        ["Forest", "coloros15/wallpaper_12.jpg", "coloros15/wallpaper_12.jpg", "#34b85a", "tinted", "light", 0.45],
        ["Titanium", "coloros15/wallpaper_2.jpg", "coloros15/wallpaper_2.jpg", "#8e8e93", "dark", "dark", 0.2],
    ];

    // Wallpapers found on Pinterest, each with its own colours: [file, name, accent, icon look, icon tint, dark mode, glass]
    const GALLERY = [
        ["bubbles", "Bubbles", "#3491cb", "color", "#2f8fcf", "dark", 0.1],
        ["amethyst", "Amethyst", "#8535ca", "tinted", "#b98cff", "dark", 0.15],
        ["candy", "Candy", "#618dd1", "pastel", "#7a86e0", "light", 0.1],
        ["mint", "Mint", "#2fa99d", "pastel", "#2fa99d", "light", 0.1],
        ["rose", "Rose", "#c65379", "color", "#c76b88", "light", 0.15],
        ["clouds", "Clouds", "#9a5bd0", "pastel", "#a05ccf", "light", 0.1],
        ["sunset", "Sunset", "#db6857", "color", "#e07a5f", "light", 0.15],
        ["moonlake", "Moon lake", "#1a6ae5", "color", "#1d6be0", "dark", 0.1],
        ["summit", "Summit", "#5b78e0", "tinted", "#c9d6ff", "dark", 0.1],
        ["leaves", "Leaves", "#5f8f68", "pastel", "#5f8f68", "light", 0.3],
        ["lavender", "Lavender", "#e28450", "tinted", "#ffb27a", "dark", 0.15],
        ["shadow", "Violet", "#9b5bb0", "color", "#8f62ad", "light", 0.15],
    ];

    /** Home screen grid of a device; on the phone it can be changed by the user. */
    window.homeGrid = (type, cols, rows) => (type === "phone" && /^[45]x[67]$/.test(cfg.homeGrid) ? cfg.homeGrid.split("x") : [cols, rows]);

    const rootEl = document.documentElement;
    const css = (name, value) => (value === "" ? rootEl.style.removeProperty(name) : rootEl.style.setProperty(name, value));
    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
    function save(key, value) {
        try {
            localStorage.setItem(key, value);
        } catch {
            tb_system("Storage is full");
        }
    }

    let cfg = {...DEFAULTS, mode: localStorage.getItem("darkMode") === "1" ? "dark" : "light"};
    try {
        Object.assign(cfg, JSON.parse(localStorage.getItem(KEY)));
    } catch {
        // damaged settings: keep the defaults
    }

    // ================= applying =================
    const systemDark = matchMedia("(prefers-color-scheme: dark)");
    const wantsDark = () => cfg.mode === "dark" || (cfg.mode === "auto" && systemDark.matches);

    const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const mix = (color, target, part) => `rgb(${color.map((c) => Math.round(c + (target - c) * part)).join(", ")})`;
    function applyAccent() {
        const shades = [0.55, 0.45, 0.35, 0.18, 0, -0.08, -0.25]; // > 0 lighter, < 0 darker
        shades.forEach((part, i) =>
            css(`--bg-colorDark${i}System`, cfg.accent ? mix(rgb(cfg.accent), part > 0 ? 255 : 0, Math.abs(part)) : "")
        );
    }

    const wallpaperFx = document.createElement("div");
    wallpaperFx.id = "wallpaperFx";
    wallpaperHome.append(wallpaperFx);

    const greeting = document.createElement("div");
    greeting.className = "greetText";
    lockContent.firstElementChild.append(greeting);
    function hello() {
        const hour = new Date().getHours();
        return hour < 5 ? "Good night" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : hour < 23 ? "Good evening" : "Good night";
    }
    function paintGreeting() {
        const text = cfg.greet && cfg.name ? `${hello()}, ${cfg.name}` : "";
        if (greeting.textContent !== text) greeting.textContent = text;
    }

    function apply() {
        const dark = wantsDark();
        phone.classList.toggle("darkMode", dark);
        document.getElementById("toggleDarkMode")?.classList.toggle("active", dark);
        save("darkMode", dark ? "1" : "0");

        applyAccent();
        phone.dataset.icons = cfg.icons;
        css("--icon-tint", cfg.tint || cfg.accent);
        Icons.configure(cfg.icons, cfg.tint || cfg.accent || "#ff5064");
        phone.classList.toggle("customFont", !!cfg.font);
        css("--sys-font", cfg.font ? FONTS[cfg.font]?.[1] ?? "" : "");

        const colors = `${cfg.hue ? ` hue-rotate(${cfg.hue}deg)` : ""}${cfg.saturation !== 100 ? ` saturate(${cfg.saturation}%)` : ""}`;
        wallpaperFx.style.backdropFilter = (cfg.blur ? `blur(${cfg.blur}px)` : "") + colors;
        wallpaperFx.style.background = `rgba(0, 0, 0, ${cfg.dim / 100})`;

        speed = cfg.speed; // appScreen.js: duration factor of scripted animations
        css("--bg-speedAnimation", String(cfg.speed));

        clockFormat.hour12 = cfg.hour12;
        clockFormat.seconds = cfg.seconds;
        updateTimeQueryAll(AllClockMain);
        paintGreeting();
    }
    const changed = () => window.dispatchEvent(new Event("os:customize"));
    function set(patch) {
        Object.assign(cfg, patch);
        save(KEY, JSON.stringify(cfg));
        apply();
        changed();
    }

    // Glass, icon radius and wallpapers already have their own storage keys, used by init.js.
    const glass = {
        get: () => clamp((parseFloat(localStorage.getItem("liquidOpacity")) || 0) / 20, 0, 1),
        paint: () => css("--glass", glass.get().toFixed(3)),
        set(value) {
            const percent = (value * 20).toFixed(1);
            save("liquidOpacity", percent + "%");
            css("--bg-liquidOpacity", percent + "%");
            document.getElementById("inputRangeLiquidOpacity").value = percent;
            if (phone.classList.contains("noLiquid")) {
                phone.classList.remove("noLiquid");
                save("turnLiquidOff", "0");
                document.getElementById("toggle_turnLiquidOff").classList.add("active");
                document.querySelectorAll("[notWorkBy='toggle_turnLiquidOff']").forEach((el) => el.classList.remove("notWork"));
            }
            glass.paint();
            changed();
        },
    };
    const corner = {
        get: () => +(localStorage.getItem("borderRadiusIcon") || 17),
        set(value) {
            save("borderRadiusIcon", value);
            css("--bg-borderRadiusIcon", value + "px");
            document.getElementById("inputRangeIconBRadius").value = value;
            updateAppPosNoRemove();
            changed();
        },
    };
    /** Pass null to keep the lock or home wallpaper. */
    function setWallpaper(lock, home) {
        if (home) {
            save("wallpaperHome", home);
            css("--bg-wallpaperHome", home);
        }
        if (!lock) return;
        save("wallpaperLock", lock);
        css("--bg-wallpaperLock", lock);
        wallpaperLock.classList.remove("video");
        removeVideoCanvas("wallpaperLock");
        paintLockBackground(lock);
    }
    /** The lock screen shows the average wallpaper colour around the picture (as in the wallpaper settings). */
    function paintLockBackground(wallpaper) {
        colorMediumImg(wallpaper.slice(5, -2)).then(
            (color) => {
                if (localStorage.getItem("wallpaperLock") !== wallpaper) return; // replaced meanwhile
                originColorWallpaperLock = color;
                darkerColorWallpaperLock = darkerOrBrighterColor(color, 0.5);
                document.getElementById("colorMediumWallpaperButton").style.backgroundColor = color;
                wallpaperLockColorPre.style.cssText = `background: linear-gradient( ${darkerColorWallpaperLock}, ${originColorWallpaperLock});`;
            },
            () => {}
        );
    }
    const themeUrl = (file) => `url("${WALLPAPERS}${file}")`;
    function setTheme([, lock, home, accent, icons, mode, amount]) {
        setWallpaper(themeUrl(lock), themeUrl(home));
        glass.set(amount);
        set({accent, icons, mode, tint: ""});
    }
    function setGallery([file, , accent, icons, tint, mode, amount]) {
        const url = themeUrl(`pinterest/${file}.jpg`);
        setWallpaper(url, url);
        glass.set(amount);
        set({accent, icons, tint, mode});
    }

    /** The strongest colour of the wallpaper: saturated pixels vote for their hue. */
    async function accentFromWallpaper() {
        const url = getComputedStyle(rootEl).getPropertyValue("--bg-wallpaperHome").trim().replace(/^url\(["']?(.*?)["']?\)$/, "$1");
        const img = new Image();
        img.src = url;
        await img.decode();
        const g = Object.assign(document.createElement("canvas"), {width: 40, height: 80}).getContext("2d");
        g.drawImage(img, 0, 0, 40, 80);
        const {data} = g.getImageData(0, 0, 40, 80),
            votes = new Array(24).fill(0);
        for (let i = 0; i < data.length; i += 4) {
            const [r, green, b] = [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255],
                max = Math.max(r, green, b),
                range = max - Math.min(r, green, b);
            if (range < 0.06) continue;
            const angle = max === r ? ((green - b) / range + 6) % 6 : max === green ? (b - r) / range + 2 : (r - green) / range + 4;
            votes[Math.floor(angle * 4) % 24] += (range * range) / max;
        }
        const best = votes.indexOf(Math.max(...votes));
        if (votes[best] < 1) return "#8e8e93";
        const hue = best * 15 + 7.5;
        const channel = (n) => {
            const k = (n + hue / 30) % 12; // HSL → RGB with fixed saturation 72 % and lightness 54 %
            return Math.round(255 * (0.54 - 0.72 * 0.46 * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
                .toString(16)
                .padStart(2, "0");
        };
        return "#" + channel(0) + channel(8) + channel(4);
    }

    // ================= controls (shared with setup.js) =================
    function h(tag, className = "", html = "") {
        const el = document.createElement(tag);
        el.className = className;
        el.innerHTML = html;
        if (tag === "button") el.type = "button";
        return el;
    }
    /** Runs `paint` now and after each change for as long as the element is on the page. */
    function live(el, paint) {
        paint();
        const update = () => (el.isConnected ? paint() : window.removeEventListener("os:customize", update));
        window.addEventListener("os:customize", update);
        return el;
    }
    /** Row of buttons with a single choice. `options` = [[value, html, ariaLabel?], …] */
    function choice(className, label, options, get, write) {
        const row = h("div", className);
        row.setAttribute("role", "group");
        row.setAttribute("aria-label", label);
        for (const [value, html, name] of options) {
            const button = h("button", "", html);
            if (name) button.setAttribute("aria-label", name);
            button.value = value;
            button.onclick = () => write(value);
            row.append(button);
        }
        return live(row, () => {
            for (const button of row.children) button.setAttribute("aria-pressed", button.value === String(get()));
        });
    }
    function slider(label, [min, max, step], get, write, format) {
        const el = h("label", "czSlider", `<span>${label}<output></output></span><input type="range" min="${min}" max="${max}" step="${step}">`);
        const input = el.querySelector("input");
        input.oninput = () => write(+input.value);
        return live(el, () => {
            if (document.activeElement !== input || +input.value !== get()) input.value = get();
            el.querySelector("output").textContent = format(get());
        });
    }
    function toggle(label, key, hint = "") {
        const el = h("button", "czToggle", `<span>${label}${hint && `<small>${hint}</small>`}</span><i class="toggleBtn"></i>`);
        el.setAttribute("role", "switch");
        el.onclick = () => set({[key]: !cfg[key]});
        return live(el, () => {
            el.setAttribute("aria-checked", cfg[key]);
            el.querySelector("i").classList.toggle("active", cfg[key]);
        });
    }
    const icon = (file, style = "") => `<i class="czIcon" data-file="${file}" data-look="${style}"></i>`;

    const controls = {
        mode() {
            const screen = (kind) => `<span class="miniPhone ${kind}"><i></i><i></i><i></i></span>`;
            return choice(
                "czModes",
                "Theme",
                [
                    ["light", screen("light") + "Light"],
                    ["dark", screen("dark") + "Dark"],
                    ["auto", screen("auto") + "Auto"],
                ],
                () => cfg.mode,
                (mode) => set({mode})
            );
        },
        glass() {
            const el = h("div", "czGlass");
            el.append(
                h(
                    "div",
                    "glassStage",
                    `<div class="liquid note noActiveAnim"><b>OriginOS</b>Your glass, your way</div>
                     <div class="liquid dock noActiveAnim">${icon("com.android.bbkcalculator")}${icon("com.android.filemanager")}${icon("com.android.bbkmusic")}${icon("com.android.settings")}</div>`
                ),
                slider("Liquid Glass", [0, 1, 0.01], glass.get, glass.set, (v) => (v < 0.05 ? "Clear" : v > 0.95 ? "Tinted" : Math.round(v * 100) + "%"))
            );
            el.append(h("div", "czEnds", "<span>Clear</span><span>Tinted</span>"));
            return live(el, () => Icons.fill(el));
        },
        accent() {
            const el = h("div", "czAccent");
            const row = choice(
                "czSwatches",
                "Accent colour",
                ACCENTS.map((color) => [color, `<i style="background:${color || "#ff5064"}"></i>`, color || "Default accent"]),
                () => cfg.accent,
                (accent) => set({accent})
            );
            const custom = h("label", "czCustom", '<input type="color" aria-label="Custom accent colour">');
            const picker = custom.firstChild;
            picker.oninput = () => set({accent: picker.value});
            row.append(custom);
            const match = h("button", "czLink", "Match wallpaper");
            match.onclick = () =>
                accentFromWallpaper().then(
                    (accent) => set({accent}),
                    () => tb_system("Could not read the wallpaper")
                );
            el.append(row, match);
            return live(el, () => {
                picker.value = cfg.accent || "#ff5064";
                custom.classList.toggle("on", !ACCENTS.includes(cfg.accent));
            });
        },
        icons() {
            const el = choice(
                "czIconStyles",
                "Icon style",
                Icons.LOOKS.map(([look, title]) => [look, icon("com.android.bbkmusic", look) + title]),
                () => cfg.icons,
                (icons) => set({icons})
            );
            return live(el, () => Icons.fill(el));
        },
        /** Colour of repainted icons; the first swatch follows the accent colour. */
        tint() {
            const el = h("div", "czAccent");
            const row = choice(
                "czSwatches",
                "Icon colour",
                ACCENTS.map((color) => [color, color ? `<i style="background:${color}"></i>` : '<i class="auto">A</i>', color || "Same as accent"]),
                () => cfg.tint,
                (tint) => set({tint, icons: /tinted|color|pastel/.test(cfg.icons) ? cfg.icons : "color"})
            );
            const custom = h("label", "czCustom", '<input type="color" aria-label="Custom icon colour">'),
                picker = custom.firstChild,
                match = h("button", "czLink", "Colour from wallpaper");
            picker.onchange = () => set({tint: picker.value, icons: /tinted|color|pastel/.test(cfg.icons) ? cfg.icons : "color"});
            match.onclick = () =>
                accentFromWallpaper().then(
                    (tint) => set({tint, icons: /tinted|color|pastel/.test(cfg.icons) ? cfg.icons : "color"}),
                    () => tb_system("Could not read the wallpaper")
                );
            row.append(custom);
            el.append(row, match);
            return live(el, () => {
                picker.value = cfg.tint || cfg.accent || "#ff5064";
                custom.classList.toggle("on", !ACCENTS.includes(cfg.tint));
            });
        },
        gallery() {
            const row = h("div", "czGallery");
            for (const item of GALLERY) {
                const button = h("button", "", `<span><i style="background:${item[2]}"></i><i style="background:${item[4]}"></i></span>${item[1]}`);
                button.firstChild.style.backgroundImage = themeUrl(`pinterest/${item[0]}.jpg`);
                button.item = item;
                button.onclick = () => setGallery(item);
                row.append(button);
            }
            return live(row, () => {
                const now = localStorage.getItem("wallpaperHome");
                for (const button of row.children) button.setAttribute("aria-pressed", now === themeUrl(`pinterest/${button.item[0]}.jpg`));
            });
        },
        speed: () =>
            choice(
                "czSegment",
                "Animation speed",
                [
                    [1.6, "Relaxed"],
                    [1, "Normal"],
                    [0.6, "Fast"],
                ],
                () => cfg.speed,
                (speed) => set({speed})
            ),
        shape: () =>
            choice(
                "czSegment",
                "Icon shape",
                [
                    [8, "Square"],
                    [17, "Rounded"],
                    [22, "Soft"],
                    [28, "Circle"],
                ],
                corner.get,
                corner.set
            ),
        themes() {
            const row = h("div", "czThemes");
            for (const theme of THEMES) {
                const button = h("button", "", `<span><i style="background:${theme[3] || "#ff5064"}"></i></span>${theme[0]}`);
                button.firstChild.style.backgroundImage = themeUrl(theme[2]);
                button.theme = theme;
                button.onclick = () => setTheme(theme);
                row.append(button);
            }
            return live(row, () => {
                for (const button of row.children)
                    button.setAttribute(
                        "aria-pressed",
                        cfg.accent === button.theme[3] && (localStorage.getItem("wallpaperHome") || themeUrl("wallpaper_2.png")) === themeUrl(button.theme[2])
                    );
            });
        },
        name() {
            const input = h("input", "czInput");
            Object.assign(input, {type: "text", maxLength: 24, placeholder: "Your name", autocomplete: "given-name", value: cfg.name});
            input.setAttribute("aria-label", "Your name");
            input.oninput = () => set({name: input.value.trim()});
            input.onkeydown = (e) => e.key !== "Enter" && e.stopPropagation();
            return input;
        },
    };

    // ================= wallpaper maker =================
    function wallpaperMaker() {
        const el = h("div", "czMaker", '<canvas width="540" height="1200"></canvas><div></div>');
        const canvas = el.firstChild,
            side = el.lastChild,
            g = canvas.getContext("2d");
        let colors = ["#1b1464", "#e8468c", "#ffb35c"],
            style = "aurora",
            seed = Math.random();
        const random = (i) => {
            const x = Math.sin((seed + 1) * 999 + i * 77.7) * 43758.5453;
            return x - Math.floor(x);
        };
        function draw() {
            const {width: W, height: H} = canvas;
            g.globalAlpha = 1;
            const base = g.createLinearGradient(0, 0, W * random(9), H);
            colors.forEach((color, i) => base.addColorStop(i / 2, color));
            g.fillStyle = style === "linear" ? base : colors[0];
            g.fillRect(0, 0, W, H);
            if (style === "aurora")
                for (let i = 0; i < 7; i++) {
                    const x = random(i) * W,
                        y = random(i + 20) * H,
                        r = (0.5 + random(i + 40) * 0.6) * W,
                        spot = g.createRadialGradient(x, y, 0, x, y, r);
                    spot.addColorStop(0, colors[1 + (i % 2)] + "cc");
                    spot.addColorStop(1, colors[1 + (i % 2)] + "00");
                    g.fillStyle = spot;
                    g.fillRect(0, 0, W, H);
                }
            if (style === "waves")
                for (let i = 0; i < 6; i++) {
                    const top = H * (0.3 + i * 0.12),
                        fill = g.createLinearGradient(0, top - 80, 0, top + 420);
                    fill.addColorStop(0, colors[1 + (i % 2)]);
                    fill.addColorStop(1, colors[0]);
                    g.globalAlpha = 0.8;
                    g.fillStyle = fill;
                    g.beginPath();
                    g.moveTo(0, H);
                    for (let x = 0; x <= W; x += 6) g.lineTo(x, top + Math.sin(x / (90 + random(i) * 90) + random(i + 5) * 7) * (30 + random(i + 9) * 50));
                    g.lineTo(W, H);
                    g.fill();
                }
        }
        const pickers = h("div", "czPickers");
        colors.forEach((color, i) => {
            const input = h("input");
            Object.assign(input, {type: "color", value: color});
            input.setAttribute("aria-label", `Colour ${i + 1}`);
            input.oninput = () => {
                colors[i] = input.value;
                draw();
            };
            pickers.append(input);
        });
        const styles = h("div", "czSegment");
        for (const name of ["aurora", "waves", "linear"]) {
            const button = h("button", "", name[0].toUpperCase() + name.slice(1));
            button.setAttribute("aria-pressed", name === style);
            button.onclick = () => {
                style = name;
                for (const b of styles.children) b.setAttribute("aria-pressed", b === button);
                draw();
            };
            styles.append(button);
        }
        const shuffle = h("button", "czLink", "Shuffle"),
            use = h("div", "czUse");
        shuffle.onclick = () => {
            seed = Math.random();
            const hue = Math.random() * 360,
                pen = document.createElement("canvas").getContext("2d");
            colors = [`hsl(${hue}, 65%, 20%)`, `hsl(${hue + 40 + Math.random() * 60}, 75%, 55%)`, `hsl(${hue + 130 + Math.random() * 60}, 85%, 68%)`].map((c) => {
                pen.fillStyle = c; // the canvas converts any CSS colour to #rrggbb
                return pen.fillStyle;
            });
            colors.forEach((color, i) => (pickers.children[i].value = color));
            draw();
        };
        for (const [label, toLock, toHome] of [
            ["Lock", true, false],
            ["Home", false, true],
            ["Both", true, true],
        ]) {
            const button = h("button", "czButton", label);
            button.setAttribute("aria-label", `Set as wallpaper: ${label}`);
            button.onclick = () => {
                const url = `url("${canvas.toDataURL("image/jpeg", 0.9)}")`;
                setWallpaper(toLock && url, toHome && url);
                changed();
                tb_system("Wallpaper set");
            };
            use.append(button);
        }
        side.append(pickers, styles, shuffle, use);
        draw();
        return el;
    }

    /** Splits a long page: `groups` = [[title, ...cards], …], only one group is visible. */
    function tabs(groups) {
        const el = h("div", "czTabs"),
            bar = h("div", "czSegment czTabBar"),
            panes = groups.map(([, ...cards]) => {
                const pane = h("div", "czPane");
                pane.append(...cards);
                return pane;
            });
        const show = (index) => {
            panes.forEach((pane, i) => (pane.hidden = i !== index));
            [...bar.children].forEach((button, i) => button.setAttribute("aria-pressed", i === index));
        };
        groups.forEach(([title], i) => {
            const button = h("button", "", title);
            button.onclick = () => {
                show(i);
                const scroller = el.closest(".scrollYSettings"),
                    above = scroller ? el.getBoundingClientRect().top - scroller.getBoundingClientRect().top : 0;
                if (above < 0) scroller.scrollTop += above; // the start of the new section
                bar.scrollTo({left: button.offsetLeft - (bar.clientWidth - button.offsetWidth) / 2, behavior: "smooth"});
            };
            bar.append(button);
        });
        el.append(bar, ...panes);
        el.show = (child) => show(Math.max(0, panes.findIndex((pane) => pane.contains(child))));
        show(0);
        return el;
    }

    // ================= Settings → Appearance =================
    function buildPanel() {
        const panel = h("div", "appInApp", '<div class="backBtnForAppInApp">Appearance</div><div class="scrollYSettings"><div class="scrollContent czPanel"></div></div>');
        panel.id = "app_SettingsAppAppearance";
        const content = panel.querySelector(".scrollContent");
        const groups = {Wallpaper: [], Colour: [], Icons: [], More: []};
        let group = "Wallpaper";
        const add = (...parts) => groups[group].push(card(...parts));
        add("Wallpapers with matching colours", controls.gallery());
        add("Themes", controls.themes());
        group = "Colour";
        add("Mode", controls.mode());
        add("Liquid Glass", controls.glass());
        add("Accent colour", controls.accent());
        group = "Icons";
        add("Icons", controls.icons(), controls.shape());
        add("Icon colour", controls.tint());
        group = "Wallpaper";
        add(
            "Home wallpaper",
            slider("Blur", [0, 24, 1], () => cfg.blur, (blur) => set({blur}), (v) => v + " px"),
            slider("Dim", [0, 70, 1], () => cfg.dim, (dim) => set({dim}), (v) => v + "%"),
            slider("Hue", [0, 360, 5], () => cfg.hue, (hue) => set({hue}), (v) => v + "°"),
            slider("Saturation", [0, 200, 5], () => cfg.saturation, (saturation) => set({saturation}), (v) => v + "%")
        );
        add("Create a wallpaper", wallpaperMaker());
        group = "More";
        add(
            "System font",
            choice(
                "czSegment wrap fonts",
                "System font",
                Object.entries(FONTS).map(([key, [name, family]]) => [key, `<span style='font-family:${family} !important'>${name}</span>`]),
                () => cfg.font,
                (font) => set({font})
            )
        );
        add("Clock", toggle("12-hour clock", "hour12"), toggle("Show seconds", "seconds", "In the status bar"));
        add("Animation speed", controls.speed());
        const name = controls.name();
        add("Personal greeting", live(name, () => document.activeElement !== name && (name.value = cfg.name)), toggle("Greet me on the lock screen", "greet"));

        const replay = h("button", "czButton", "Show welcome screen again"),
            reset = h("button", "czButton danger", "Reset appearance");
        replay.onclick = () => {
            closeApp();
            setTimeout(() => Setup.open().then(() => unlockAnimWA()), 600);
        };
        let armed = 0;
        reset.onclick = () => {
            if (Date.now() - armed > 3000) {
                armed = Date.now();
                reset.textContent = "Tap again to reset";
                setTimeout(() => (reset.textContent = "Reset appearance"), 3000);
                return;
            }
            armed = 0;
            reset.textContent = "Reset appearance";
            setTheme(THEMES[0]);
            corner.set(17);
            set({...DEFAULTS, name: cfg.name});
            tb_system("Appearance reset");
        };
        add("", replay, reset);
        content.append(tabs(Object.entries(groups).map(([title, cards]) => [title, ...cards])));

        document.querySelector("#app_settings .appDisplay").append(panel);
        addItem(panel.id, "Appearance", "wallpapers &#x2022; themes &#x2022; icons &#x2022; fonts &#x2022; greeting", "M12 2a10 10 0 1 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4A4.6 4.6 0 0 0 22 10.8C22 5.9 17.5 2 12 2ZM6.5 13a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm3-4.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm3 4.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z", "app_SettingsAppAbout");
    }
    /** Adds a line to the main list of Settings, after the line that opens `after`. */
    function addItem(id, title, hint, path, after) {
        const item = h(
            "div",
            "settingsItem brTop brBottom",
            `<div class="settingsIcon"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${path}"/></svg></div>
             <div class="sortByY"><div class="settingsText">${title}</div><div class="settingsTextSmall">${hint}</div></div>
             <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -960 960 960"><path d="M320-39 210-148l332-332-332-332 110-110 441 442L320-39Z"/></svg>`
        );
        item.dataset.openappid = id;
        document.querySelector(`#contentScrollYSettingsMain [data-openappid="${after}"]`).after(item);
    }
    /** A complete Settings page made of cards, used by other system scripts. */
    function page({id, title, hint, icon: path, after, build}) {
        const panel = h("div", "appInApp", `<div class="backBtnForAppInApp">${title}</div><div class="scrollYSettings"><div class="scrollContent czPanel"></div></div>`);
        panel.id = id;
        panel.querySelector(".scrollContent").append(...build());
        document.querySelector("#app_settings .appDisplay").append(panel);
        addItem(id, title, hint, path, after);
    }
    function card(title, ...parts) {
        const el = h("section", "czCard", title && `<h4>${title}</h4>`);
        el.append(...parts);
        return el;
    }

    buildPanel();
    apply();
    glass.paint();
    if (!localStorage.getItem(KEY)) save(KEY, JSON.stringify(cfg));

    // ================= keeping in sync with the older settings pages =================
    systemDark.addEventListener("change", () => cfg.mode === "auto" && set({}));
    document.getElementById("toggleDarkMode").addEventListener("click", (e) =>
        setTimeout(() => set({mode: phone.classList.contains("darkMode") ? "dark" : "light"}))
    );
    document.getElementById("inputRangeLiquidOpacity").addEventListener("input", (e) => glass.set(e.target.value / 20));
    document.getElementById("inputRangeIconBRadius").addEventListener("input", () => setTimeout(changed));
    setInterval(paintGreeting, 30000);

    return {get: () => ({...cfg}), set, controls, h, live, hello, choice, slider, toggle, card, page, tabs, save, DEFAULTS, FONTS, GALLERY, themeUrl, setWallpaper, setGallery, glass, corner, accentFromWallpaper};
})());
