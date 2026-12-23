// Icon looks. Instead of tinting the whole picture, the icon is split into its plate and its
// glyph on a canvas, and both parts are painted again in the chosen colours.
const Icons = (window.Icons = (() => {
    const PACKS = "/OriginWEB/originData/iconPacks/";
    const LOOKS = [
        ["default", "Default"],
        ["dark", "Dark"],
        ["clear", "Clear"],
        ["tinted", "Tinted"],
        ["color", "Colour"],
        ["pastel", "Pastel"],
    ];
    const KEY = "iconEdits_v1";
    let edits = {}; // app id → {name, image, pack, look, tint}
    try {
        edits = JSON.parse(localStorage.getItem(KEY)) || {};
    } catch {
        // damaged data: icons keep their original look
    }
    let look = "default",
        tint = "#ff5064";

    // ================= colour helpers =================
    const parse = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    const lum = (c) => (c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114) / 255;
    const saturation = (c) => {
        const max = Math.max(...c);
        return max ? (max - Math.min(...c)) / max : 0;
    };
    const smooth = (x, a, b) => {
        const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
        return t * t * (3 - 2 * t);
    };
    const WHITE = [255, 255, 255],
        BLACK = [0, 0, 0];

    // ================= recolouring =================
    const pictures = new Map();
    function picture(url) {
        if (!pictures.has(url))
            pictures.set(
                url,
                new Promise((resolve, reject) => {
                    const img = new Image();
                    img.onload = () => resolve(img);
                    img.onerror = reject;
                    img.src = url;
                })
            );
        return pictures.get(url);
    }

    const done = new Map();
    /** Resolves with the URL of the repainted picture (or the same URL for the default look). */
    function recolor(url, style, color) {
        if (style === "default" || !url) return Promise.resolve(url);
        const key = [url.length > 200 ? url.slice(-80) + url.length : url, style, /tinted|color|pastel/.test(style) ? color : ""].join("|");
        if (!done.has(key)) done.set(key, picture(url).then((img) => paint(img, style, parse(color))).catch(() => (done.delete(key), url)));
        return done.get(key);
    }

    function paint(img, style, color) {
        const k = 176 / Math.max(1, Math.min(img.naturalWidth, img.naturalHeight)),
            W = Math.round(img.naturalWidth * k),
            H = Math.round(img.naturalHeight * k),
            canvas = document.createElement("canvas");
        canvas.width = W;
        canvas.height = H;
        const g = canvas.getContext("2d", {willReadFrequently: true});
        g.drawImage(img, 0, 0, W, H);
        const image = g.getImageData(0, 0, W, H),
            px = image.data;

        // The plate colour is estimated from the four inner corners (they are free of the glyph).
        const unit = Math.min(W, H);
        const sample = (cx, cy) => {
            const sum = [0, 0, 0];
            let n = 0;
            for (let y = -3; y <= 3; y++)
                for (let x = -3; x <= 3; x++) {
                    const i = ((Math.round(cy) + y) * W + Math.round(cx) + x) * 4;
                    if (px[i + 3] < 200) continue;
                    for (let c = 0; c < 3; c++) sum[c] += px[i + c];
                    n++;
                }
            return n ? sum.map((v) => v / n) : null;
        };
        const inset = unit * 0.16,
            corners = [sample(inset, inset), sample(W - inset, inset), sample(inset, H - inset), sample(W - inset, H - inset)],
            known = corners.find(Boolean) || WHITE,
            [tl, tr, bl, br] = corners.map((c) => c || known),
            plate = mix(mix(tl, tr, 0.5), mix(bl, br, 0.5), 0.5),
            plateLum = lum(plate),
            plateSat = saturation(plate);

        // Distance of each pixel from the plate, normalised by its strongest values.
        const distance = new Float32Array(W * H),
            inner = [];
        for (let y = 0, p = 0; y < H; y++) {
            const v = y / H,
                left = mix(tl, bl, v),
                right = mix(tr, br, v);
            for (let x = 0; x < W; x++, p++) {
                const i = p * 4;
                if (px[i + 3] < 200) continue;
                const u = x / W;
                let d = 0;
                for (let c = 0; c < 3; c++) {
                    const diff = px[i + c] - (left[c] + (right[c] - left[c]) * u);
                    d += diff * diff;
                }
                distance[p] = Math.sqrt(d);
                if (x > inset && x < W - inset && y > inset && y < H - inset && p % 3 === 0) inner.push(distance[p]);
            }
        }
        inner.sort((a, b) => a - b);
        const strongest = Math.max(45, inner[Math.floor(inner.length * 0.95)] || 45);

        const lightPlate = plateLum > 0.82 && plateSat < 0.2;
        let top, bottom, plateAlpha = 1;
        if (style === "dark" || style === "tinted") (top = [50, 50, 54]), (bottom = [18, 18, 20]);
        if (style === "color") (top = mix(color, WHITE, 0.16)), (bottom = mix(color, BLACK, 0.2));
        if (style === "pastel") (top = mix(color, WHITE, 0.84)), (bottom = mix(color, WHITE, 0.66));
        if (style === "clear") (top = WHITE), (bottom = WHITE), (plateAlpha = 0.2);
        const bright = mix(color, WHITE, lum(color) < 0.45 ? 0.38 : 0.12),
            deep = mix(color, BLACK, lum(color) > 0.6 ? 0.62 : 0.45),
            vivid = plateSat > 0.25 ? mix(plate, WHITE, plateLum < 0.4 ? 0.3 : 0.05) : WHITE;

        for (let y = 0, p = 0; y < H; y++)
            for (let x = 0; x < W; x++, p++) {
                const i = p * 4,
                    opaque = px[i + 3] >= 200,
                    source = [px[i], px[i + 1], px[i + 2]],
                    light = lum(source),
                    back = mix(top, bottom, y / H);
                let m = opaque ? smooth(distance[p] / strongest, 0.1, 0.62) : 0,
                    front;
                // Shading of the glyph: on a white plate darker means stronger, elsewhere lighter does.
                const shade = lightPlate ? 1 - light * 0.35 : 0.62 + light * 0.38;
                if (style === "dark") {
                    const own = saturation(source) > 0.32 || plateLum < 0.3;
                    front = own ? source : lightPlate ? mix(source, WHITE, light < 0.5 ? 0.85 : 0) : mix(BLACK, vivid, 0.55 + light * 0.45);
                } else if (style === "tinted") front = mix(BLACK, bright, shade);
                else if (style === "pastel") front = mix(deep, back, (1 - shade) * 0.8);
                else front = WHITE;
                if (style === "color" || style === "clear") m *= shade;
                const a = plateAlpha + (1 - plateAlpha) * m;
                for (let c = 0; c < 3; c++) px[i + c] = back[c] + (front[c] - back[c]) * m;
                px[i + 3] = 255 * a;
            }
        g.putImageData(image, 0, 0);
        return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(URL.createObjectURL(blob)) : reject()), "image/png"));
    }

    // ================= launcher icons =================
    const editOf = (id) => edits[id] || {};
    function source(icon, size = icon.dataset.size || "1x1") {
        const {image, pack} = editOf(icon.dataset.app);
        if (image) return image;
        const file = icon.dataset["image" + size];
        if (file && file !== "1") return `${PACKS}${pack || iconType}/${file}`;
        const other = icon.dataset["support" + size];
        if (other && other !== "1") return other;
        return icon.style.backgroundImage.replace(/^url\(["']?(.*?)["']?\)$/, "$1");
    }
    const styleOf = (id) => [editOf(id).look || look, editOf(id).tint || tint];
    /** Square picture of an app for lists: recents, library, folders, search. */
    const image = (icon) => recolor(source(icon, "1x1"), ...styleOf(icon.dataset.app));

    async function update(icon) {
        const id = icon.dataset.app;
        if (!id || icon.classList.contains("folder")) return;
        const [style, color] = styleOf(id),
            edit = editOf(id),
            custom = style !== "default" || edit.image || edit.pack;
        icon.dataset.look = style;
        icon.style.setProperty("--tint", color);
        const url = custom ? await recolor(source(icon), style, color) : "";
        if (icon.dataset.look !== style) return; // changed meanwhile
        if (url) icon.style.setProperty("--icon-image", `url("${url}")`);
        icon.toggleAttribute("data-painted", !!url);
        if (document.getElementById("dynamicAppPos")?.sheet && document.getElementById(id) && icon.isConnected) updateBgIcon(icon);
    }
    function name(icon) {
        const label = icon.querySelector(":scope > label");
        if (!label) return "";
        label.dataset.original ??= label.textContent.trim();
        return editOf(icon.dataset.app).name || label.dataset.original;
    }
    function rename(icon) {
        const label = icon.querySelector(":scope > label"),
            text = name(icon);
        if (label && label.textContent !== text) label.textContent = text;
    }
    function updateAll() {
        for (const icon of document.querySelectorAll(".iconApp:not(.folder)")) {
            rename(icon);
            update(icon);
        }
    }
    /** Called by customize.js with the system-wide look. */
    function configure(newLook, newTint) {
        if (newLook === look && newTint === tint) return;
        look = newLook;
        tint = newTint;
        updateAll();
    }

    /** Fills sample pictures: <i class="czIcon" data-file="…" data-look="…">. */
    function fill(root) {
        for (const el of root.querySelectorAll(".czIcon[data-file]")) {
            const url = `${PACKS}${iconType}/${el.dataset.file}.png`,
                style = el.dataset.look || look;
            recolor(url, style, tint).then((painted) => (el.style.backgroundImage = `url("${painted}")`));
        }
    }

    // ================= editing one icon =================
    function setEdit(id, patch) {
        const next = {...edits[id], ...patch};
        for (const key in next) if (!next[key]) delete next[key];
        if (Object.keys(next).length) edits[id] = next;
        else delete edits[id];
        try {
            localStorage.setItem(KEY, JSON.stringify(edits));
        } catch {
            tb_system("Storage is full");
        }
        const icon = document.querySelector(`.iconApp[data-app="${id}"]`);
        rename(icon);
        update(icon);
        window.dispatchEvent(new Event("os:icons"));
    }
    async function upload(file) {
        const url = URL.createObjectURL(file);
        try {
            const img = await picture(url),
                canvas = document.createElement("canvas"),
                side = Math.min(img.naturalWidth, img.naturalHeight),
                g = canvas.getContext("2d");
            canvas.width = canvas.height = 192;
            // Pictures of the packs have an empty margin, the launcher enlarges them to 120 %.
            g.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 15, 15, 162, 162);
            return canvas.toDataURL("image/webp", 0.85);
        } finally {
            pictures.delete(url);
            URL.revokeObjectURL(url);
        }
    }
    function edit(id) {
        const icon = document.querySelector(`.iconApp[data-app="${id}"]`),
            {h} = Customize,
            preview = h("div", "editPreview", '<i class="czIcon"></i>'),
            input = h("input", "czInput"),
            looks = h("div", "czIconStyles"),
            packs = h("div", "czSegment"),
            colors = h("div", "czSwatches"),
            buttons = h("div", "czUse"),
            file = h("input");
        name(icon);
        Object.assign(input, {type: "text", maxLength: 20, value: name(icon), placeholder: icon.querySelector("label").dataset.original});
        input.setAttribute("aria-label", "Icon name");
        input.onkeydown = (e) => e.key !== "Escape" && e.stopPropagation();
        input.oninput = () => {
            const text = input.value.trim();
            setEdit(id, {name: text === input.placeholder ? "" : text});
        };
        file.type = "file";
        file.accept = "image/*";
        file.hidden = true;
        file.onchange = async () => {
            if (!file.files[0]) return;
            try {
                setEdit(id, {image: await upload(file.files[0]), pack: ""});
                repaint();
            } catch {
                tb_system("Could not read this picture");
            }
            file.value = "";
        };
        const press = (button, on) => button.setAttribute("aria-pressed", on);
        for (const [key, title] of [["", "As system"], ...LOOKS]) {
            const button = h("button", "", `<i class="czIcon"></i>${title}`);
            button.onclick = () => (setEdit(id, {look: key}), repaint());
            button.key = key;
            looks.append(button);
        }
        for (const [key, title] of [
            ["exquisite_icons", "Exquisite"],
            ["flat_icons", "Flat"],
        ]) {
            const button = h("button", "", title);
            button.onclick = () => (setEdit(id, {pack: key === iconType ? "" : key, image: ""}), repaint());
            button.key = key;
            packs.append(button);
        }
        const photo = h("button", "", "Own picture…");
        photo.onclick = () => file.click();
        packs.append(photo);
        for (const color of ["", "#ff7a1a", "#f2b705", "#34b85a", "#17a9b8", "#2f7df6", "#8a5cf5", "#e0559f", "#8e8e93"]) {
            const button = h("button", "", color ? `<i style="background:${color}"></i>` : '<i class="auto">A</i>');
            button.setAttribute("aria-label", color || "System colour");
            button.key = color;
            button.onclick = () => (setEdit(id, {tint: color, look: /tinted|color|pastel/.test(styleOf(id)[0]) ? editOf(id).look : "color"}), repaint());
            colors.append(button);
        }
        const reset = h("button", "czButton danger", "Reset"),
            ready = h("button", "czButton", "Done");
        reset.onclick = () => {
            setEdit(id, {name: "", image: "", pack: "", look: "", tint: ""});
            input.value = input.placeholder;
            repaint();
        };
        ready.onclick = () => Layers.hide();
        buttons.append(reset, ready);

        function repaint() {
            const current = editOf(id);
            image(icon).then((url) => (preview.firstChild.style.backgroundImage = `url("${url}")`));
            preview.firstChild.dataset.look = styleOf(id)[0];
            for (const button of looks.children) {
                button.firstChild.dataset.look = button.key || look;
                press(button, (current.look || "") === button.key);
                recolor(source(icon, "1x1"), button.key || look, styleOf(id)[1]).then((url) => (button.firstChild.style.backgroundImage = `url("${url}")`));
            }
            for (const button of packs.children) press(button, button === photo ? !!current.image : !current.image && (current.pack || iconType) === button.key);
            for (const button of colors.children) press(button, (current.tint || "") === button.key);
        }
        repaint();
        const card = h("div", "czCard");
        card.append(preview, input, h("h4", "", "Look"), looks, h("h4", "", "Colour"), colors, h("h4", "", "Picture"), packs, buttons, file);
        Layers.sheet("Edit icon", card);
    }

    return {LOOKS, recolor, configure, update, updateAll, fill, image, name, edit};
})());
