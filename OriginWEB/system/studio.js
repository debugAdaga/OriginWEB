// Home studio: a sheet over the live home screen where every change is visible at once.
// The same sections are also a page in Settings. Complete looks can be saved, mixed at random and shared as text.
const Studio = (window.Studio = (() => {
    const {get, set, h, live, choice, slider, toggle, card, controls, page, tabs, save, DEFAULTS, GALLERY, setGallery, setWallpaper, glass, corner} = Customize;
    const any = (list) => list[Math.floor(Math.random() * list.length)];

    /** A named row of options; `key` is a setting from customize.js. */
    function field(label, key, options, write = (value) => set({[key]: value})) {
        const el = h("div", "czField", `<span>${label}</span>`);
        el.append(choice("czChips", label, options, () => get()[key], write));
        return el;
    }

    // ================= complete styles =================
    // [name, wallpaper from the gallery, settings, glass, icon radius]
    const PLAIN = {live: "none", iconFx: "none", iconIdle: "none", iconTap: "none", touchFx: "none", dock: "glass", dockRadius: 32, dots: "dots", labelColor: "auto", labelBold: false, battery: "pill", statusLook: "clear", lockFx: "none", widgetLook: "color", font: "", hue: 0, saturation: 100, blur: 0, dim: 0, ccLook: "glass", ccPalette: "white", ccAccent: false, ccTintAll: false, ccGlow: false, ccBackdrop: "wallpaper", ccSlider: "white", ccFill: 0, ccBlur: 6, ccDim: 18, ccShape: "round"};
    const VIBES = [
        ["Minimal", "summit", {icons: "clear", dock: "clear", dots: "bar", widgetLook: "glass", battery: "text", ccLook: "frost", ccPalette: "white", iconTap: "flash", mode: "dark"}, 0.05, 22],
        ["Neon", "amethyst", {icons: "dark", iconFx: "neon", live: "stars", dock: "line", dots: "line", touchFx: "sparks", lockFx: "neon", ccLook: "neon", ccPalette: "accent", ccGlow: true, ccBackdrop: "black", labelBold: true, mode: "dark"}, 0.2, 17],
        ["Cute", "candy", {icons: "pastel", iconFx: "outline", iconIdle: "sway", iconTap: "jelly", live: "hearts", touchFx: "hearts", font: "fredoka", dots: "bar", lockFx: "gradient", ccLook: "light", ccPalette: "rainbow", ccShape: "pill", mode: "light"}, 0.15, 24],
        ["Nature", "leaves", {icons: "pastel", iconFx: "shadow", live: "leaves", dock: "solid", touchFx: "ripple", widgetLook: "glass", ccPalette: "accent", ccLook: "frost", mode: "light"}, 0.3, 20],
        ["Aurora", "moonlake", {icons: "clear", live: "aurora", dock: "glass", iconFx: "glow", lockFx: "gradient", widgetLook: "glass", ccPalette: "gradient", ccBackdrop: "aurora", ccSlider: "gradient", mode: "dark"}, 0.1, 18],
        ["Winter", "clouds", {icons: "color", live: "snow", iconFx: "shadow", dock: "glass", dots: "dots", iconTap: "shake", lockFx: "glow", ccPalette: "accent", mode: "light"}, 0.15, 17],
        ["Hacker", "shadow", {icons: "tinted", live: "matrix", iconFx: "outline", dock: "line", font: "mono", dots: "numbers", battery: "bar", lockFx: "neon", accent: "#34b85a", tint: "#34b85a", dim: 60, ccLook: "neon", ccPalette: "accent", ccBackdrop: "black", mode: "dark"}, 0.2, 8],
        ["Party", "sunset", {icons: "color", live: "confetti", iconIdle: "shine", iconTap: "spin", touchFx: "stars", dock: "accent", lockFx: "gradient", widgetLook: "glass", ccPalette: "rainbow", ccLook: "smoke", ccGlow: true, mode: "light"}, 0.15, 28],
    ];
    const paper = (file) => `url('/OriginWEB/originData/wallpaper/pinterest/${file}.jpg')`;
    function useVibe([name, file, settings, amount, radius]) {
        setGallery(GALLERY.find(([f]) => f === file));
        glass.set(amount);
        corner.set(radius);
        set({...PLAIN, ...settings, vibe: name});
    }
    /** Everything at random, but still from values that go together. */
    function surprise() {
        const all = {
            icons: ["default", "color", "pastel", "tinted", "clear", "dark"], iconFx: ["none", "shadow", "glow", "outline", "neon"], iconIdle: ["none", "none", "sway", "breathe", "shine"], iconTap: ["jelly", "spin", "shake", "flash"],
            live: Effects.KINDS.map(([kind]) => kind), dock: ["glass", "clear", "solid", "line", "accent"], dots: ["dots", "line", "bar", "numbers"], touchFx: ["none", "ripple", "sparks", "hearts", "stars"], lockFx: ["none", "gradient", "glow", "outline", "neon"],
            widgetLook: ["color", "glass"], battery: ["pill", "ring", "bar", "text"], font: ["", "", "inter", "ubuntu", "fredoka"], mode: ["light", "dark"],
            ccLook: ["glass", "frost", "smoke", "neon", "light"], ccPalette: ["white", "accent", "rainbow", "gradient"], ccBackdrop: ["wallpaper", "wallpaper", "aurora", "accent", "black"], ccShape: ["round", "pill", "square"], ccOpen: ["pop", "slide", "wave", "flip", "zoom"], ccSlider: ["white", "accent", "gradient"],
        };
        const patch = Object.fromEntries(Object.entries(all).map(([key, values]) => [key, any(values)]));
        useVibe(["Surprise", any(GALLERY)[0], patch, Math.random() * 0.4, any([8, 17, 20, 24, 28])]);
        tb_system("A new look is ready ✨");
    }
    function vibes() {
        const row = h("div", "czVibes");
        for (const vibe of VIBES) {
            const button = h("button", "", `<span style="background-image:${paper(vibe[1])}"><i></i><i></i><i></i></span><b>${vibe[0]}</b>`);
            button.onclick = () => useVibe(vibe);
            button.name = vibe[0];
            row.append(button);
        }
        return live(row, () => [...row.children].forEach((button) => button.setAttribute("aria-pressed", button.name === get().vibe)));
    }

    // ================= saving and sharing =================
    const SAFE = {accent: /^(#[\da-f]{6})?$/i, tint: /^(#[\da-f]{6})?$/i, ccColor: /^#[\da-f]{6}$/i};
    const wallpaper = (name) => localStorage.getItem(name) || "";
    /** The complete look of the phone. Own pictures are too long for a text code, `own` keeps them. */
    function capture(own) {
        const cfg = get();
        for (const key of Object.keys(cfg)) if (key === "name" || key.startsWith("rec")) delete cfg[key];
        const picture = (name) => (own || !wallpaper(name).includes("data:") ? wallpaper(name) : "");
        return {v: 1, cfg, home: picture("wallpaperHome"), lock: picture("wallpaperLock"), glass: glass.get(), corner: corner.get(), cc: ControlStudio.layout()};
    }
    /** Takes only known settings of the right type: the code may come from another person. */
    function restore(data) {
        if (data?.v !== 1 || typeof data.cfg !== "object" || !data.cfg) throw new Error("Not a look");
        const patch = {...PLAIN};
        for (const [key, value] of Object.entries(data.cfg)) {
            if (!Object.hasOwn(DEFAULTS, key) || key === "name" || key.startsWith("rec") || typeof value !== typeof DEFAULTS[key]) continue;
            if (SAFE[key] && !SAFE[key].test(value)) continue;
            if (typeof value === "number" && !Number.isFinite(value)) continue;
            if (typeof value === "string" && value.length > 40) continue;
            patch[key] = value;
        }
        if (patch.ccTiles) patch.ccTiles = ControlStudio.cleanTiles(patch.ccTiles);
        const own = (url) => (/^url\(["']?(\/OriginWEB\/[\w./-]+|data:image\/[\w+]+;base64,[\w+/=]+)["']?\)$/.test(url) ? url : "");
        setWallpaper(own(data.lock), own(data.home));
        glass.set(Math.min(1, Math.max(0, +data.glass || 0)));
        corner.set(Math.min(30, Math.max(0, +data.corner || 17)));
        set({...patch, vibe: ""});
        if (Array.isArray(data.cc)) ControlStudio.useLayout(data.cc, "your layout");
    }
    const encode = (data) => btoa(Array.from(new TextEncoder().encode(JSON.stringify(data)), (byte) => String.fromCharCode(byte)).join(""));
    const decode = (text) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(text.trim()), (char) => char.charCodeAt(0))));

    let looks = [];
    try {
        looks = JSON.parse(localStorage.getItem("looks_v1")) || [];
    } catch {
        // damaged list: start again
    }
    const looksChanged = () => {
        save("looks_v1", JSON.stringify(looks));
        window.dispatchEvent(new Event("os:customize"));
    };
    function myLooks() {
        const el = h("div", "czLooks"),
            list = h("div", "czVibes"),
            add = h("button", "czButton", "Save the current look");
        add.onclick = () => {
            if (looks.length >= 8) return tb_system("Up to 8 looks. Remove one first.");
            const number = Math.max(0, ...looks.map((look) => +look.name.replace(/\D/g, "") || 0)) + 1;
            looks.push({name: `Look ${number}`, data: capture(true)});
            looksChanged();
        };
        el.append(list, add);
        return live(el, () => {
            list.replaceChildren(
                ...looks.map((look, i) => {
                    const item = h("div", "", '<button type="button"><span><i></i><i></i><i></i></span><b></b></button><button type="button" class="remove" aria-label="Remove">✕</button>');
                    item.querySelector("span").style.backgroundImage = look.data.home || "var(--bg-wallpaperHome)";
                    item.querySelector("b").textContent = look.name;
                    item.firstChild.onclick = () => restore(look.data);
                    item.lastChild.onclick = () => {
                        looks.splice(i, 1);
                        looksChanged();
                    };
                    return item;
                })
            );
            list.hidden = !looks.length;
        });
    }
    function sharing() {
        const el = h("div", "czShare", '<textarea class="czInput" rows="3" spellcheck="false" aria-label="Look code" placeholder="Paste a code here"></textarea><div class="czUse"></div>'),
            text = el.firstChild,
            copy = h("button", "czButton", "Copy my code"),
            use = h("button", "czButton", "Apply code");
        text.onkeydown = (e) => e.stopPropagation();
        copy.onclick = async () => {
            text.value = encode(capture(false));
            text.select();
            try {
                await navigator.clipboard.writeText(text.value);
                tb_system("Copied. Send it to a friend!");
            } catch {
                tb_system("Select the text and copy it");
            }
        };
        use.onclick = () => {
            try {
                restore(decode(text.value));
                tb_system("Look applied");
            } catch {
                tb_system("This code is damaged");
            }
        };
        el.lastChild.append(copy, use);
        return el;
    }

    // ================= sections =================
    function widgets() {
        const el = h("div", "czChips");
        for (const [id, name] of HomeStyle.WIDGETS) {
            const button = h("button", "", name);
            button.onclick = () => HomeStyle.setWidget(id, !HomeStyle.isWidget(id));
            button.app = id;
            el.append(button);
        }
        return live(el, () => [...el.children].forEach((button) => button.setAttribute("aria-pressed", HomeStyle.isWidget(button.app))));
    }
    const actions = (names) => names.map((name) => [name, HomeStyle.ACTIONS[name][0]]);
    const withInput = (label, key, max, placeholder) => {
        const input = h("input", "czInput");
        Object.assign(input, {type: "text", maxLength: max, placeholder, value: get()[key]});
        input.setAttribute("aria-label", label);
        input.oninput = () => set({[key]: input.value});
        input.onkeydown = (e) => e.key !== "Escape" && e.stopPropagation();
        const el = h("div", "czField", `<span>${label}</span>`);
        el.append(input);
        return el;
    };
    function sections() {
        const random = h("button", "czButton primary", "✨ Surprise me");
        random.onclick = surprise;
        return {
            Style: [card("One-tap styles", vibes(), random), card("My looks", myLooks()), card("Share a look", sharing())],
            Wallpaper: [
                card("Pictures", controls.gallery(), field("Change by itself", "shuffle", [["off", "Never"], ["unlock", "Every unlock"], ["hourly", "Every hour"], ["daily", "Every day"]])),
                card(
                    "Live wallpaper",
                    choice("czChips", "Live wallpaper", Effects.KINDS, () => get().live, (kind) => set({live: kind})),
                    slider("Amount", [10, 120, 5], () => get().liveCount, (liveCount) => set({liveCount}), (v) => v + "%"),
                    slider("Speed", [0.3, 2.5, 0.1], () => get().liveSpeed, (liveSpeed) => set({liveSpeed}), (v) => "×" + v),
                    toggle("On the lock screen too", "liveLock")
                ),
            ],
            Icons: [
                card("Look", controls.icons(), controls.shape(), field("Edges", "iconFx", [["none", "None"], ["shadow", "Shadow"], ["glow", "Glow"], ["outline", "Outline"], ["neon", "Neon"]])),
                card("Motion", field("All the time", "iconIdle", [["none", "Still"], ["sway", "Sway"], ["breathe", "Breathe"], ["shine", "Shine"]]), field("On tap", "iconTap", [["none", "None"], ["jelly", "Jelly"], ["spin", "Spin"], ["shake", "Shake"], ["flash", "Flash"]])),
                card("Names", field("Colour", "labelColor", [["auto", "Auto"], ["white", "White"], ["black", "Black"], ["accent", "Accent"], ["none", "Hidden"]]), toggle("Bold", "labelBold"), toggle("Shadow", "labelShadow")),
                card("Grid", field("Columns × rows", "homeGrid", [["4x6", "4 × 6"], ["4x7", "4 × 7"], ["5x6", "5 × 6"], ["5x7", "5 × 7"]]), h("small", "czHint", "Changes the phone; tablets and computers have their own grid.")),
            ],
            Dock: [
                card("Dock", field("Style", "dock", [["glass", "Glass"], ["clear", "Invisible"], ["solid", "Solid"], ["line", "Outline"], ["accent", "Accent"], ["float", "Floating"]]), slider("Corners", [0, 40, 1], () => get().dockRadius, (dockRadius) => set({dockRadius}), (v) => v + " px"), toggle("Magnify under the finger", "dockZoom")),
                card("Page indicator", field("Style", "dots", [["dots", "Dots"], ["line", "Lines"], ["bar", "Bar"], ["numbers", "Numbers"], ["none", "Hidden"]])),
            ],
            Widgets: [card("Show as a widget", widgets(), field("Style", "widgetLook", [["color", "Colour"], ["glass", "Glass"]]), h("small", "czHint", "You can also hold an app on the home screen and choose the 2 × 2 size."))],
            Lock: [
                card("Clock", field("Effect", "lockFx", [["none", "None"], ["gradient", "Gradient"], ["glow", "Glow"], ["outline", "Outline"], ["neon", "Neon"]])),
                card("Under the clock", toggle("Weather", "lockWeather"), toggle("Battery", "lockBattery"), toggle("Next event", "lockEvent"), toggle("Quote of the day", "lockQuote")),
                card("Corner buttons", field("Left", "lockLeft", actions(HomeStyle.SHORTCUTS)), field("Right", "lockRight", actions(HomeStyle.SHORTCUTS))),
            ],
            Touch: [
                card("Under the finger", field("Effect", "touchFx", Effects.TOUCH)),
                card("Gestures on the home screen", field("Swipe up", "gestureUp", actions(["library", "search", "control", "recents", "shuffle", "none"])), field("Swipe down", "gestureDown", actions(["search", "control", "library", "lock", "none"])), field("Long press", "gestureHold", actions(["studio", "control", "shuffle", "dark", "lock", "none"]))),
                card("Status bar", field("Battery", "battery", [["pill", "Pill"], ["ring", "Ring"], ["bar", "Bar"], ["text", "Percent"]]), field("Style", "statusLook", [["clear", "Clear"], ["bold", "Bold"], ["accent", "Accent"]]), withInput("Text next to the clock", "statusText", 10, "Up to 10 characters")),
            ],
        };
    }

    // ================= the sheet =================
    let panel = null;
    function open(tab) {
        if (panel || isLock) return;
        OS.closeOverlay();
        if (currentOpeningElApp) closeApp();
        Layers.hideAll();
        panel = h("div", "", '<section role="dialog" aria-label="Home studio"><i class="grab"></i><header><b>Home studio</b><span></span></header><div class="studioBody"></div></section>');
        panel.id = "studio";
        const sheet = panel.firstChild,
            body = panel.querySelector(".studioBody"),
            done = h("button", "done", "Done");
        const parts = tabs(Object.entries(sections()).map(([title, cards]) => [title, ...cards]));
        body.append(parts);
        sheet.querySelector("header").after(parts.querySelector(".czTabBar"));
        sheet.querySelector(".czTabBar").addEventListener("click", () => (body.scrollTop = 0));
        const chosen = tab && [...sheet.querySelectorAll(".czTabBar button")].find((button) => button.textContent === tab);
        chosen?.click();
        if (chosen) requestAnimationFrame(() => chosen.click()); // again when it has a size: brings the tab into view
        done.onclick = () => Layers.hide(panel);
        panel.querySelector("header span").append(done);
        sheet.addEventListener("pointerdown", (e) => e.stopPropagation());
        // The handle: pull down to close, up for a taller sheet.
        const grab = panel.querySelector(".grab");
        grab.onpointerdown = (e) => {
            grab.setPointerCapture(e.pointerId);
            grab.onpointermove = (m) => (sheet.style.translate = `0 ${Math.max(0, m.clientY - e.clientY)}px`);
            grab.onpointerup = grab.onpointercancel = (m) => {
                grab.onpointermove = null;
                sheet.style.translate = "";
                if (m.clientY - e.clientY > 70) Layers.hide(panel);
                else sheet.classList.toggle("tall", m.clientY - e.clientY < -20 || (Math.abs(m.clientY - e.clientY) < 5 && !sheet.classList.contains("tall")));
            };
        };
        const el = panel;
        Layers.show(el, () => {
            panel = null;
            setTimeout(() => el.remove(), 400);
        });
    }

    page({
        id: "app_SettingsAppStudio",
        title: "Home studio",
        hint: "styles &#x2022; live wallpaper &#x2022; dock &#x2022; widgets &#x2022; lock screen",
        icon: "M5 3h5a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5c0-1.100.9-2 2-2Zm12.500-.5 1.300 3.700L22.500 7.500l-3.700 1.300-1.300 3.700-1.300-3.700-3.700-1.300 3.700-1.300ZM5 14h5a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3c0-1.100.9-2 2-2Zm11 0h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2v-3c0-1.100.9-2 2-2Z",
        after: "app_SettingsAppAppearance",
        build() {
            const start = h("button", "czButton primary", "Edit on the home screen");
            start.onclick = () => open();
            return [card("", h("div", "studioHero", "<b>Your phone, your way</b>See every change live on the home screen"), start), tabs(Object.entries(sections()).map(([title, cards]) => [title, ...cards]))];
        },
    });
    // The older editor of the home screen gets a shortcut too.
    const button = h("div", "liquid", "Studio");
    button.setAttribute("name", "studio");
    button.onclick = () => {
        closeEditorHomeScreen();
        setTimeout(open, 650 * speed);
    };
    document.querySelector(".editorHomeScreen top left").append(button);

    return {open, field, vibes, surprise, VIBES, useVibe, capture, restore};
})());
