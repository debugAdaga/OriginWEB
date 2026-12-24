// Control Centre: Liquid Glass tiles with refraction at the edges, tile resizing, presets and settings.
const ControlGlass = (window.ControlGlass = (() => {
    const {h, choice, slider, toggle, card, get, set, live} = Customize;
    const PITCH_X = 58, // one cell with its gap, see controlsCenter.css
        PITCH_Y = 60;

    const background = document.createElement("div");
    background.className = "ccBackground";
    controlCenter.prepend(background);

    // ================= tiles =================
    const store = () => [...document.getElementById("cc-default-layout").content.querySelectorAll(".item"), ...storeGridCC.querySelectorAll(":scope > .item")];
    const isSimple = (tile) => !!tile.querySelector(":scope > svg") && !tile.matches(".slider, .music, .ringMode, .wifi");
    function sizesOf(tile) {
        if (tile.classList.contains("slider")) return ["1x2", "1x3", "1x4", "2x2"];
        if (tile.classList.contains("music")) return ["2x2", "4x2"];
        if (tile.classList.contains("wifi")) return ["2x2", "4x2"];
        if (tile.classList.contains("ringMode")) return ["2x1"];
        return isSimple(tile) ? ["1x1", "2x1", "2x2"] : [tile.dataset.size];
    }
    /** Adjusts the markup of a simple tile to its size. */
    function shape(tile) {
        if (!isSimple(tile)) return tile;
        const wide = tile.dataset.size !== "1x1",
            svg = tile.querySelector(":scope > svg"),
            on = tile.classList.contains("active") || svg.classList.contains("active");
        tile.classList.toggle("style2x1_1", wide);
        tile.classList.add("resized");
        if (svg.classList.contains("iitem")) tile.classList.remove("nonActive"); // the whole tile is the switch now
        svg.classList.remove("iitem");
        tile.classList.toggle("active", on);
        svg.classList.remove("active");
        return tile;
    }
    /** A tile that is not in the store with this size (it has been resized by the user). */
    function make(name, size) {
        const source = store().find((el) => getCCName(el) === name && getCCSize(el) === size) || store().find((el) => getCCName(el) === name);
        if (!source) return null;
        const tile = source.cloneNode(true),
            resized = getCCSize(source) !== size;
        delete tile.dataset.ccId;
        tile.classList.remove("notWork");
        tile.setAttribute("data-size", size);
        return resized ? shape(tile) : tile;
    }
    /** Moves the tiles under a larger tile to free cells; changes nothing when they do not fit. */
    function pushAside(tile, row, col, rows, cols, area) {
        const others = getMainItemsCC().filter((el) => el !== tile),
            pushed = others.filter((el) => {
                const r = getCCGridRect(el);
                return r.rowStart < row + rows && r.rowEnd > row && r.colStart < col + cols && r.colEnd > col;
            }),
            old = [tile, ...pushed].map((el) => [el, el.style.gridArea, el.getBoundingClientRect()]),
            placed = [tile, ...others.filter((el) => !pushed.includes(el))];
        tile.style.gridArea = area;
        for (const el of pushed) {
            const [w, h] = getCCSize(el).split("x").map(Number);
            let free = null;
            for (let r = 1; r <= 9 - h && !free; r++) for (let c = 1; c <= 5 - w && !free; c++) if (ccIsAreaFree(r, c, h, w, el, placed)) free = [r, c];
            if (!free) {
                old.forEach(([item, value]) => (item.style.gridArea = value));
                return false;
            }
            el.style.gridArea = `${free[0]} / ${free[1]} / ${free[0] + h} / ${free[1] + w}`;
            placed.push(el);
        }
        for (const [el, , from] of old.slice(1)) {
            const now = el.getBoundingClientRect();
            el.animate([{translate: `${from.left - now.left}px ${from.top - now.top}px`}, {translate: "0 0"}], {duration: 320, easing: "cubic-bezier(.2,.9,.3,1)"});
        }
        return true;
    }
    function resize(tile, size) {
        const [cols, rows] = size.split("x").map(Number),
            rect = getCCGridRect(tile);
        const spots = [
            [rect.rowStart, rect.colStart],
            [rect.rowStart, rect.colStart - cols + 1],
            [rect.rowStart - rows + 1, rect.colStart],
        ].filter(([r, c]) => r > 0 && c > 0 && c + cols <= 5 && r + rows <= 9);
        let spot = spots.find(([r, c]) => ccIsAreaFree(r, c, rows, cols, tile));
        const before = tile.getBoundingClientRect(),
            area = (r, c) => `${r} / ${c} / ${r + rows} / ${c + cols}`;
        if (spot) tile.style.gridArea = area(...spot);
        else if (!(spot = spots.find(([r, c]) => pushAside(tile, r, c, rows, cols, area(r, c))))) return tb_system("Not enough empty space.");
        tile.setAttribute("data-size", size);
        delete tile.dataset.ccId;
        shape(tile);
        const after = tile.getBoundingClientRect();
        tile.animate([{scale: `${before.width / after.width} ${before.height / after.height}`, transformOrigin: "0 0"}, {scale: 1, transformOrigin: "0 0"}], {duration: 260, easing: "cubic-bezier(.3,1.4,.5,1)"});
        saveCCLayout();
        updateCCStoreNotWork();
        refract();
    }

    // Resize handles while the panel is being edited.
    function handles() {
        for (const tile of getMainItemsCC()) {
            const editing = controlCenter.classList.contains("editing"),
                handle = tile.querySelector(".ccGrip");
            if (!editing) handle?.remove();
            else if (!handle && sizesOf(tile).length > 1) {
                const grip = document.createElement("div");
                grip.className = "ccGrip";
                grip.addEventListener("pointerdown", (e) => stretch(e, grip, tile));
                grip.addEventListener("click", (e) => e.stopPropagation());
                tile.append(grip);
            }
        }
    }
    function stretch(e, grip, tile) {
        e.stopPropagation();
        e.preventDefault();
        grip.setPointerCapture(e.pointerId);
        const [cols0, rows0] = getCCSize(tile).split("x").map(Number);
        let size = getCCSize(tile);
        const ghost = h("div", "ccGhost");
        tile.append(ghost);
        grip.onpointermove = (m) => {
            const cols = cols0 + (m.clientX - e.clientX) / PITCH_X,
                rows = rows0 + (m.clientY - e.clientY) / PITCH_Y;
            size = sizesOf(tile)
                .map((s) => [s, Math.hypot(s.split("x")[0] - cols, s.split("x")[1] - rows)])
                .sort((a, b) => a[1] - b[1])[0][0];
            const [c, r] = size.split("x");
            ghost.style.width = c * PITCH_X - 13 + "px";
            ghost.style.height = r * PITCH_Y - 15 + "px";
        };
        grip.onpointerup = grip.onpointercancel = () => {
            grip.onpointermove = grip.onpointerup = grip.onpointercancel = null;
            ghost.remove();
            if (size !== getCCSize(tile)) resize(tile, size);
        };
    }
    new MutationObserver(() => {
        handles();
        if (controlCenter.classList.contains("open")) refract();
    }).observe(controlCenter, {attributes: true, attributeFilter: ["class"]});
    new MutationObserver(handles).observe(gridCC, {childList: true});

    // ================= presets =================
    // name, size, row, column
    const PRESETS = {
        Focus: [["wifi", "2x1", 1, 1], ["bluetooth", "2x1", 1, 3], ["brightnessSlider", "2x2", 2, 1], ["soundSlider", "2x2", 2, 3], ["focus", "2x1", 4, 1], ["ringMode", "2x1", 4, 3], ["flashlight", "1x1", 5, 1], ["calculator", "1x1", 5, 2], ["eyeProtection", "1x1", 5, 3], ["location", "1x1", 5, 4], ["screenRecord", "1x1", 6, 1]],
        Media: [["music", "4x2", 1, 1], ["soundSlider", "1x3", 3, 1], ["brightnessSlider", "1x3", 3, 2], ["bluetooth", "2x2", 3, 3], ["ringMode", "2x1", 5, 3], ["wifi", "2x1", 6, 1], ["share", "2x1", 6, 3], ["screenRecord", "2x1", 7, 1]],
        Compact: ["wifi", "mobileData", "bluetooth", "location", "flashlight", "calculator", "eyeProtection", "gameMode", "nfc", "devices", "focus", "share"].map((name, i) => [name, "1x1", 1 + Math.floor(i / 4), 1 + (i % 4)]).concat([["brightnessSlider", "1x2", 4, 1], ["soundSlider", "1x2", 4, 2], ["music", "2x2", 4, 3], ["screenRecord", "1x1", 6, 1]]),
    };
    function rebuild(layout) {
        const wasEditing = controlCenter.classList.contains("editing");
        if (wasEditing) controlCenterEditorBtn.click();
        gridCC.replaceChildren();
        for (const [name, size, row, col, node] of layout) {
            const tile = node || make(name, size);
            if (!tile) continue;
            const [cols, rows] = size.split("x").map(Number);
            tile.style.gridArea = `${row} / ${col} / ${row + rows} / ${col + cols}`;
            gridCC.append(tile);
        }
        ensureCCItemIds(gridCC);
        refreshCCSliderRefs();
        saveCCLayout();
        updateCCStoreNotWork();
    }
    function usePreset(name) {
        if (PRESETS[name]) rebuild(PRESETS[name]);
        else {
            gridCC.replaceChildren(...[...document.getElementById("cc-default-layout").content.querySelectorAll(".item")].map((el) => el.cloneNode(true)));
            ensureCCItemIds(gridCC);
            refreshCCSliderRefs();
            saveCCLayout();
            updateCCStoreNotWork();
        }
        OS.paintMusic();
        if (controlCenter.classList.contains("open")) {
            // new tiles are invisible until the opening animation has been played
            for (const tile of getMainItemsCC()) tile.animate([{transform: "scale(0.6)", opacity: 0}, {transform: "scale(1)", opacity: 1}], {duration: 350, fill: "forwards", easing: "ease-out"});
            addDragVolumeAndBrightnessEvents();
            refract();
        }
        tb_system(`Control Center: ${name}`);
    }

    // ================= glass =================
    // Chromium can use an SVG filter as a backdrop: the map bends the background at the tile edges
    // like a lens. Other browsers show the same tiles without the bending.
    const canRefract = /Chrom(e|ium)\//.test(navigator.userAgent) && CSS.supports("backdrop-filter", "url(#a)");
    const defs = document.createElement("div");
    defs.innerHTML = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"></svg>';
    phone.append(defs);
    function lens(width, height, radius) {
        const id = `lens-${width}-${height}-${radius}`;
        if (document.getElementById(id)) return id;
        const canvas = document.createElement("canvas"),
            g = canvas.getContext("2d"),
            image = g.createImageData((canvas.width = width), (canvas.height = height)),
            rim = Math.min(width, height) * 0.34,
            r = Math.min(radius, width / 2, height / 2);
        for (let y = 0, i = 0; y < height; y++)
            for (let x = 0; x < width; x++, i += 4) {
                // signed distance to the rounded rectangle and the direction to its edge
                const px = x + 0.5 - width / 2,
                    py = y + 0.5 - height / 2,
                    qx = Math.abs(px) - width / 2 + r,
                    qy = Math.abs(py) - height / 2 + r,
                    corner = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)),
                    inside = -(corner + Math.min(Math.max(qx, qy), 0) - r);
                let nx, ny;
                if (qx > 0 && qy > 0) (nx = qx / corner), (ny = qy / corner);
                else qx > qy ? ((nx = 1), (ny = 0)) : ((nx = 0), (ny = 1));
                const bend = Math.pow(Math.max(0, 1 - Math.max(0, inside) / rim), 2.2);
                image.data[i] = 128 - Math.sign(px) * nx * bend * 127;
                image.data[i + 1] = 128 - Math.sign(py) * ny * bend * 127;
                image.data[i + 2] = 128;
                image.data[i + 3] = 255;
            }
        g.putImageData(image, 0, 0);
        defs.firstChild.insertAdjacentHTML(
            "beforeend",
            `<filter id="${id}" x="0" y="0" width="${width}" height="${height}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${canvas.toDataURL()}" x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="none" result="map"/><feGaussianBlur in="SourceGraphic" stdDeviation="1.2" result="soft"/><feDisplacementMap in="soft" in2="map" scale="46" xChannelSelector="R" yChannelSelector="G"/></filter>`
        );
        return id;
    }
    function refract() {
        const on = canRefract && get().ccLook === "glass" && !phone.classList.contains("noLiquid");
        for (const tile of controlCenter.querySelectorAll(".grid-cc.main > .item, .edit > .item")) {
            const width = tile.offsetWidth,
                height = tile.offsetHeight;
            if (!on || !width) tile.style.removeProperty("--lens");
            else tile.style.setProperty("--lens", `url(#${lens(width, height, Math.round(parseFloat(getComputedStyle(tile).borderTopLeftRadius)) || 0)})`);
        }
    }
    // The highlight on the glass follows the finger.
    controlCenter.addEventListener("pointermove", (e) => {
        const tile = e.target.closest?.(".item");
        if (!tile) return;
        const r = tile.getBoundingClientRect();
        tile.style.setProperty("--lx", `${((e.clientX - r.left) / r.width) * 100}%`);
        tile.style.setProperty("--ly", `${((e.clientY - r.top) / r.height) * 100}%`);
    });

    function apply() {
        const cfg = get();
        Object.assign(controlCenter.dataset, {look: cfg.ccLook, shape: cfg.ccShape, accent: cfg.ccAccent ? "1" : "", labels: cfg.ccLabels ? "1" : "0"});
        controlCenter.style.setProperty("--ccBlur", cfg.ccBlur + "px");
        if (controlCenter.classList.contains("open")) setTimeout(refract, 350);
    }
    window.addEventListener("os:customize", apply);
    apply();

    // ================= settings page =================
    Customize.page({
        id: "app_SettingsAppControlCenter",
        title: "Control Center",
        hint: "glass &#x2022; tile shape &#x2022; layouts",
        icon: "M7 3h10a4 4 0 0 1 0 8H7a4 4 0 0 1 0-8Zm0 2.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6ZM7 13h10a4 4 0 0 1 0 8H7a4 4 0 0 1 0-8Zm10 2.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6Z",
        after: "app_SettingsAppAppearance",
        build() {
            const stage = h(
                "div",
                "ccStage",
                '<div class="ccTile wide"><svg viewBox="0 0 24 24"><path d="M12 18.5 9.5 16a3.5 3.5 0 0 1 5 0L12 18.5Zm-5-5a7 7 0 0 1 10 0l-1.5 1.5a5 5 0 0 0-7 0L7 13.500Zm-3-3a11.300 11.300 0 0 1 16 0L18.500 12a9.200 9.200 0 0 0-13 0L4 10.500Z"/></svg><span>Wi-Fi</span></div><div class="ccTile on"><svg viewBox="0 0 24 24"><path d="M8 2h8v4l-2 4v12h-4V10L8 6V2Z"/></svg></div><div class="ccTile"><svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 1 7 7c0 5-7 13-7 13S5 14 5 9a7 7 0 0 1 7-7Zm0 4.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5Z"/></svg></div>'
            );
            live(stage, () => {
                const cfg = get();
                Object.assign(stage.dataset, {look: cfg.ccLook, shape: cfg.ccShape, accent: cfg.ccAccent ? "1" : ""});
                stage.style.setProperty("--ccBlur", cfg.ccBlur + "px");
                requestAnimationFrame(() => {
                    for (const tile of stage.querySelectorAll(".ccTile"))
                        if (canRefract && cfg.ccLook === "glass" && tile.offsetWidth)
                            tile.style.setProperty("--lens", `url(#${lens(tile.offsetWidth, tile.offsetHeight, Math.round(parseFloat(getComputedStyle(tile).borderTopLeftRadius)))})`);
                });
            });
            const open = h("button", "czButton", "Open and edit tiles");
            open.onclick = () => {
                openControlsCenter();
                isOpen_cc = true;
                removeEventListener_cc();
                setTimeout(() => !controlCenter.classList.contains("editing") && controlCenterEditorBtn.click(), 450);
            };
            const presets = h("div", "czSegment");
            for (const name of ["Default", ...Object.keys(PRESETS)]) {
                const button = h("button", "", name);
                button.onclick = () => usePreset(name);
                presets.append(button);
            }
            return [
                card("Preview", stage),
                card(
                    "Material",
                    choice("czSegment", "Material", [["glass", "Liquid"], ["frost", "Frosted"], ["solid", "Classic"]], () => get().ccLook, (ccLook) => set({ccLook})),
                    slider("Background blur", [0, 30, 1], () => get().ccBlur, (ccBlur) => set({ccBlur}), (v) => v + " px")
                ),
                card(
                    "Tiles",
                    choice("czSegment", "Tile shape", [["square", "Square"], ["round", "Rounded"], ["pill", "Capsule"]], () => get().ccShape, (ccShape) => set({ccShape})),
                    toggle("Accent colour for active tiles", "ccAccent"),
                    toggle("Tile names", "ccLabels")
                ),
                card("Layout", presets, open, h("small", "czHint", "In the editor hold a tile to move it, drag its corner to resize it, press + to add more."))
            ];
        },
    });

    return {make, usePreset};
})());
