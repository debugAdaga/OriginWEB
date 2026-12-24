// Home screen folders. A folder is a normal launcher icon (it can be moved, resized and placed in
// the dock) whose apps are real .iconApp elements inside its .folderBody, so opening, saving the
// layout and dragging work the same way as for icons on a page.
const Folders = (window.Folders = (() => {
    const KEY = "folders_v1"; // folder id → name
    const MAX = 4; // largest side of a folder, in cells
    let names = {};
    try {
        names = JSON.parse(localStorage.getItem(KEY)) || {};
    } catch {
        // damaged data: folders get the default name
    }
    const saveNames = () => localStorage.setItem(KEY, JSON.stringify(names));
    const body = (folder) => folder.querySelector(":scope > .folderBody");
    const apps = (folder) => [...body(folder).children];
    const all = () => [...document.querySelectorAll(".iconApp.folder")];
    const inFolder = (icon) => !!icon.parentElement?.classList.contains("folderBody");

    // ================= building =================
    function build(id, name = "Folder") {
        const folder = document.createElement("div");
        folder.className = "iconApp folder";
        folder.dataset.app = id;
        for (let r = 1; r <= MAX; r++) for (let c = 1; c <= MAX; c++) folder.dataset[`support${r}x${c}`] = "1";
        folder.innerHTML = `<div class="folderBody" id="${id}_body"></div><label></label>`;
        folder.querySelector("label").textContent = names[id] ??= name;
        folder.addEventListener("pointerdown", (e) => e.target === folder && hold(folder, e));

        // The launcher keeps the size of each icon on its app window as well.
        const stub = document.createElement("div");
        stub.id = id;
        stub.className = "app folderStub";
        allAppScreen.append(stub);
        new MutationObserver(() => paint(folder)).observe(folder, {attributes: true, attributeFilter: ["data-size"]});
        new MutationObserver(() => paint(folder)).observe(body(folder), {childList: true});
        return folder;
    }
    /** Same handling as for the other icons in init.js: tap opens, long press starts moving. */
    function hold(icon, e) {
        e.preventDefault();
        holdTimer = setTimeout(() => {
            holdTimer = null;
            if (!currentOpeningEl) drag(icon, e);
        }, 500);
        icon.addEventListener("pointerup", pointerUpIcon);
        window.addEventListener("pointercancel", clearTimeoutHoldTimer);
        window.addEventListener("mousemove", clearTimeoutHoldTimer);
    }
    function drag(icon, e) {
        startDrag(icon, e);
        document.addEventListener("touchmove", pointerMovingIcon, {passive: false});
        document.addEventListener("touchend", pointerUpIconWhileDragIcon, {passive: false});
        document.addEventListener("pointermove", pointerMovingIcon, {passive: false});
        document.addEventListener("pointerup", pointerUpIconWhileDragIcon, {passive: false});
        window.removeEventListener("mousemove", clearTimeoutHoldTimer);
    }
    /** Number of small icons that fit: 3×3 in the smallest folder, larger ones when it is stretched. */
    function paint(folder) {
        const [rows, cols] = (folder.dataset.size || "1x1").split("x").map(Number),
            big = rows * cols > 1,
            side = (cells) => (!big ? 3 : cells === 1 ? 1 : Math.floor(cells * 1.5)),
            across = side(cols),
            down = side(rows),
            count = body(folder).children.length,
            fits = across * down,
            hidden = big && count > fits ? count - fits + 1 : 0;
        folder.classList.toggle("big", big);
        folder.style.setProperty("--across", across);
        folder.style.setProperty("--down", down);
        apps(folder).forEach((icon, i) => icon.classList.toggle("beyond", i >= (hidden ? fits - 1 : fits)));
        if (hidden) body(folder).dataset.more = "+" + hidden;
        else delete body(folder).dataset.more;
    }
    /** Puts an icon into a folder; it always takes one cell there. */
    function enter(folder, icon) {
        if (icon.dataset.size) {
            applyIconBackgroundBySize(icon, "1x1");
            delete icon.dataset.size;
            delete document.getElementById(icon.dataset.app)?.dataset.size;
        }
        icon.style.gridArea = "";
        for (const key of ["unlocka", "unlocks", "unlockt"]) delete icon.dataset[key];
        body(folder).append(icon);
        Icons.update(icon);
    }

    // ================= saved layout =================
    /** Creates the folders of a saved layout before the launcher puts the icons in their places. */
    function restore(layout) {
        for (const icons of Object.values(layout))
            for (const id of Object.keys(icons))
                if (id.startsWith("folder_") && !document.getElementById(id)) document.getElementById("appScreen1").append(build(id));
    }
    /** Removes empty folders and cleans up icons that have just been put into one. */
    function tidy() {
        for (const folder of all()) {
            if (!apps(folder).length) {
                document.getElementById(folder.dataset.app)?.remove();
                folder.remove();
                continue;
            }
            for (const icon of apps(folder)) if (icon.style.gridArea || icon.dataset.size) enter(folder, icon);
            paint(folder);
        }
        const used = new Set(all().map((folder) => folder.dataset.app));
        for (const id in names) if (!used.has(id)) delete names[id];
        saveNames();
        invalidateIconsCache();
    }
    async function commit() {
        tidy();
        await cleanupEmptyScreens();
        saveAppLayout();
        await updateAppPosNoRemove();
    }

    // ================= dropping an icon on another one =================
    let target = null;
    function setTarget(el) {
        if (el === target) return;
        target?.classList.remove("mergeHover");
        target = el;
        target?.classList.add("mergeHover");
        if (target) navigator.vibrate?.(8);
    }
    /** Finds the icon or folder under the middle of the dragged icon. */
    function hover(dragged, x, y) {
        let found = null;
        if (!dragged.classList.contains("folder"))
            for (const container of getContainers())
                for (const icon of container.querySelectorAll(":scope > .iconApp")) {
                    if (icon === dragged) continue;
                    const isFolder = icon.classList.contains("folder");
                    if (!isFolder && (icon.dataset.size || dragged.dataset.size || inFolder(dragged))) continue;
                    const r = icon.getBoundingClientRect(),
                        zone = isFolder ? 0.38 : 0.27; // the rest of the cell moves the icon aside
                    if (Math.abs(x - r.left - r.width / 2) < r.width * zone && Math.abs(y - r.top - r.height / 2) < r.height * zone) found = icon;
                }
        setTarget(found);
        return found;
    }
    /** Called on release; returns true when the icon has gone into a folder. */
    function drop(dragged) {
        const el = target;
        setTarget(null);
        if (!el) return false;
        if (el.classList.contains("folder")) enter(el, dragged);
        else {
            const folder = build("folder_" + Date.now(), guessName([el, dragged]));
            folder.style.gridArea = el.style.gridArea;
            el.before(folder);
            enter(folder, el);
            enter(folder, dragged);
            folder.animate([{transform: "scale(0.7)"}, {transform: "scale(1.12)"}, {transform: "none"}], {duration: 380, easing: "ease-out"});
        }
        return true;
    }
    function guessName(icons) {
        const groups = icons.map((icon) => Nav.category(icon.dataset.app));
        return groups.every((group) => group === groups[0]) ? groups[0] : "Folder";
    }

    // ================= actions =================
    async function add(folder, icon) {
        enter(folder, icon);
        await commit();
    }
    async function create(icons, name) {
        const folder = build("folder_" + Date.now(), name || guessName(icons));
        await placeInFreeCell(folder);
        icons.forEach((icon) => enter(folder, icon));
        await commit();
        return folder;
    }
    async function takeOut(icon) {
        icon.style.gridArea = "";
        await placeInFreeCell(icon);
        await commit();
    }
    async function ungroup(folder) {
        for (const icon of apps(folder)) await placeInFreeCell(icon);
        await commit();
    }
    function rename(folder, name) {
        names[folder.dataset.app] = name || "Folder";
        folder.querySelector(":scope > label").textContent = names[folder.dataset.app];
        saveNames();
    }

    // ================= opened folder =================
    const view = Layers.panel("folderView");
    view.innerHTML =
        '<input type="text" maxlength="20" aria-label="Folder name" spellcheck="false" autocomplete="off"><div class="folderPane"><div class="appGrid"></div></div><div class="folderTools"><button type="button" class="liquid" data-do="edit">Edit</button><button type="button" class="liquid" data-do="add">+ Add apps</button></div>';
    const title = view.querySelector("input"),
        grid = view.querySelector(".appGrid");
    let shown = null;

    function open(folder) {
        shown = folder;
        title.value = names[folder.dataset.app];
        view.classList.remove("editing");
        const r = folder.getBoundingClientRect(),
            p = phone.getBoundingClientRect();
        view.style.setProperty("--from", `${r.left + r.width / 2 - p.left - p.width / 2}px ${r.top + r.height / 2 - p.top - p.height / 2}px`);
        fillView();
        folder.classList.add("opened");
        Layers.show(view, () => {
            folder.classList.remove("opened");
            title.blur();
            shown = null;
        });
    }
    function fillView() {
        const editing = view.classList.contains("editing");
        view.querySelector('[data-do="edit"]').textContent = editing ? "Done" : "Edit";
        grid.replaceChildren(
            ...apps(shown).map((icon) => {
                const button = appButton(icon, () => {
                    if (view.classList.contains("editing")) {
                        takeOut(icon).then(() => (shown?.isConnected ? fillView() : Layers.hide(view)));
                        return;
                    }
                    Genie.from(icon.dataset.app, button.querySelector("i"));
                    Layers.hide(view);
                    openApp(icon);
                });
                if (editing) button.setAttribute("aria-label", `Take ${Icons.name(icon)} out of the folder`);
                // Long press: take the app out and keep moving it.
                let timer = 0;
                button.addEventListener("pointerdown", (e) => {
                    const start = [e.clientX, e.clientY];
                    timer = setTimeout(() => {
                        window.removeEventListener("pointermove", moved);
                        Layers.hide(view);
                        drag(icon, e);
                    }, 450);
                    const moved = (m) => Math.hypot(m.clientX - start[0], m.clientY - start[1]) > 8 && clearTimeout(timer);
                    window.addEventListener("pointermove", moved);
                    window.addEventListener("pointerup", () => (clearTimeout(timer), window.removeEventListener("pointermove", moved)), {once: true});
                });
                return button;
            })
        );
    }
    title.oninput = () => shown && rename(shown, title.value.trim());
    title.onkeydown = (e) => {
        if (e.key === "Enter") title.blur();
        if (e.key !== "Escape") e.stopPropagation();
    };
    view.onclick = (e) => {
        const action = e.target.closest("[data-do]")?.dataset.do;
        if (action === "edit") {
            view.classList.toggle("editing");
            fillView();
        } else if (action === "add") pick(shown);
        else if (e.target === view) Layers.hide(view);
    };

    function appButton(icon, action) {
        const button = document.createElement("button");
        button.type = "button";
        button.innerHTML = "<i></i><span></span>";
        button.lastChild.textContent = Icons.name(icon);
        Icons.image(icon).then((url) => (button.firstChild.style.backgroundImage = `url("${url}")`));
        button.onclick = action;
        return button;
    }
    /** Sheet with check marks: which apps are in the folder. Without a folder it creates one. */
    function pick(folder, preselected = []) {
        const list = document.createElement("div"),
            chosen = new Set(folder ? apps(folder) : preselected),
            save = Customize.h("button", "czButton primary", folder ? "Save" : "Create folder"),
            card = Customize.h("div", "czCard");
        list.className = "appGrid picking";
        const icons = getAllIcons()
            .filter((icon) => !icon.classList.contains("folder"))
            .sort((a, b) => Icons.name(a).localeCompare(Icons.name(b)));
        const refresh = () => (save.disabled = !chosen.size);
        for (const icon of icons) {
            const button = appButton(icon, () => {
                chosen.has(icon) ? chosen.delete(icon) : chosen.add(icon);
                button.setAttribute("aria-pressed", chosen.has(icon));
                refresh();
            });
            button.setAttribute("aria-pressed", chosen.has(icon));
            list.append(button);
        }
        refresh();
        save.onclick = async () => {
            save.disabled = true;
            if (!folder) {
                Layers.hide();
                const made = await create([...chosen]);
                Layers.hideAll();
                scrollAppScreen.scrollTo({left: made.parentElement.offsetLeft - 15, behavior: "smooth"});
                return;
            }
            for (const icon of apps(folder)) if (!chosen.has(icon)) await placeInFreeCell(icon);
            for (const icon of chosen) if (icon.parentElement !== body(folder)) enter(folder, icon);
            await commit();
            Layers.hide();
            if (shown?.isConnected) fillView();
        };
        card.append(list, save);
        Layers.sheet(folder ? "Apps in the folder" : "New folder", card);
    }

    // ================= long press menu and resize handle =================
    /** Extends the preview of a pressed icon (appScreen.js → startDrag). */
    function decorate(preview, icon) {
        const menu = preview.querySelector(".containerPreview"),
            isFolder = icon.classList.contains("folder"),
            item = (text, path, action) => {
                const button = document.createElement("button");
                button.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${path}"/></svg>${text}`;
                button.onclick = () => {
                    pointerUpIconWhileDragIconForBlurApp();
                    action();
                };
                return button;
            };
        const PEN = "M3 17.2V21h3.8L17.8 9.9l-3.7-3.7L3 17.2ZM20.7 7a1 1 0 0 0 0-1.4l-2.3-2.3a1 1 0 0 0-1.4 0l-1.8 1.8 3.7 3.7L20.7 7Z",
            BOX = "M4 5h6l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7c0-1.1.9-2 2-2Z";
        if (isFolder) {
            menu.firstElementChild.lastChild.textContent = " ungroup";
            menu.prepend(item("open", BOX, () => open(icon)));
            const copy = body(icon).cloneNode(true);
            copy.removeAttribute("id");
            for (const el of copy.children) {
                el.removeAttribute("data-app"); // the launcher searches icons by this attribute
                el.classList.replace("iconApp", "miniIcon");
            }
            preview.classList.add("folder", ...(icon.classList.contains("big") ? ["big"] : []));
            preview.style.setProperty("--across", icon.style.getPropertyValue("--across"));
            preview.style.setProperty("--down", icon.style.getPropertyValue("--down"));
            preview.prepend(copy);
        } else {
            menu.prepend(item("edit", PEN, () => Icons.edit(icon.dataset.app)));
            if (!inFolder(icon)) menu.children[1].before(item("folder", BOX, () => pick(null, [icon])));
        }
        if (inFolder(icon)) {
            menu.querySelectorAll('button[onclick*="extendIcon"], button[onclick*="narrowIcon"]').forEach((button) => button.remove());
            return;
        }
        if (icon.dataset.size) preview.dataset.size = icon.dataset.size;

        const grip = document.createElement("div");
        grip.className = "resizeGrip";
        grip.setAttribute("aria-label", "Drag to resize");
        preview.append(grip);
        grip.addEventListener("pointerdown", (e) => stretch(e, grip, preview, icon));
    }
    function stretch(e, grip, preview, icon) {
        e.stopPropagation();
        e.preventDefault();
        grip.setPointerCapture(e.pointerId);
        const box = preview.getBoundingClientRect(),
            cell = icon.parentElement.getBoundingClientRect(),
            inDock = icon.parentElement === favApp,
            [rows0, cols0] = (icon.dataset.size || "1x1").split("x").map(Number),
            pitchX = cell.width / COLS,
            pitchY = inDock ? pitchX : cell.height / ROWS,
            possible = (r, c) => r <= (inDock ? 1 : ROWS) && c <= COLS && (r * c === 1 || icon.dataset[`image${r}x${c}`] || icon.dataset[`support${r}x${c}`]);
        let rows = rows0,
            cols = cols0;
        preview.querySelector(".containerPreview").classList.add("hidden");
        grip.onpointermove = (m) => {
            const width = Math.max(40, box.width + m.clientX - e.clientX),
                height = Math.max(40, box.height + m.clientY - e.clientY);
            preview.animate([{width: width + "px", height: height + "px"}], {duration: 0, fill: "forwards"});
            const c = Math.max(1, Math.round((width / 1.1 - 45) / pitchX) + 1),
                r = Math.max(1, Math.round((height / 1.1 - 45) / pitchY) + 1);
            // the nearest size this icon supports
            let best = Infinity;
            for (let y = 1; y <= MAX; y++)
                for (let x = 1; x <= MAX; x++) {
                    const far = Math.hypot(y - r, x - c);
                    if (far < best && possible(y, x)) (best = far), (rows = y), (cols = x);
                }
            grip.dataset.size = `${cols}×${rows}`;
        };
        grip.onpointerup = grip.onpointercancel = () => {
            grip.onpointermove = grip.onpointerup = grip.onpointercancel = null;
            if (rows === rows0 && cols === cols0) return pointerUpIconWhileDragIconForBlurApp();
            if (rows * cols === 1) return narrowIcon(icon);
            const before = icon.dataset.size;
            makeRoom(icon, rows, cols);
            extendIcon(icon, rows, cols); // finishes the preview itself unless there is no room
            if (icon.dataset.size === before) pointerUpIconWhileDragIconForBlurApp();
        };
    }

    /** Moves the icons that are in the way of a larger icon to free cells, on the next pages if needed. */
    function makeRoom(icon, rows, cols) {
        const page = icon.parentElement;
        if (page === favApp) return;
        const cs = getComputedStyle(icon),
            row = Math.min(parseInt(cs.gridRowStart), ROWS - rows + 1),
            col = Math.min(parseInt(cs.gridColumnStart), COLS - cols + 1);
        const pushed = [...page.querySelectorAll(":scope > .iconApp")].filter((other) => {
            if (other === icon) return false;
            const [h, w] = (other.dataset.size || "1x1").split("x").map(Number),
                o = getComputedStyle(other),
                r = parseInt(o.gridRowStart),
                c = parseInt(o.gridColumnStart);
            return r < row + rows && r + h > row && c < col + cols && c + w > col;
        });
        if (!pushed.length) return;
        icon.style.gridArea = `${row} / ${col} / ${row + rows} / ${col + cols}`;
        const rects = pushed.map((other) => other.getBoundingClientRect());
        pushed.forEach((other) => other.remove());
        pushed.forEach(async (other, i) => {
            await placeInFreeCell(other);
            const now = other.getBoundingClientRect();
            other.animate([{transform: `translate(${rects[i].left - now.left}px, ${rects[i].top - now.top}px)`}, {transform: "none"}], {duration: 350, easing: "cubic-bezier(.2,.9,.3,1)"});
            saveAppLayout();
        });
    }

    return {restore, tidy, hover, drop, open, ungroup, add, create, pick, all, inFolder, decorate, appButton, names, get target() { return target; }};
})());
