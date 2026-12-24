// System navigation: Back, Home, recent apps, app library and the gestures that open them.
const Nav = (window.Nav = (() => {
    const $ = (selector, root = document) => root.querySelector(selector);

    // ================= app categories =================
    const GROUPS = {
        Productivity: ["app_notes", "app_calendar", "app_files", "app_calculator", "app_clock"],
        "Photo & media": ["app_camera", "app_gallery", "app_music"],
        Entertainment: ["app_games"],
        Internet: ["app_browser", "app_weather"],
        System: ["app_settings", "app_compass"],
    };
    const category = (id) => Object.keys(GROUPS).find((name) => GROUPS[name].includes(id)) || "Other";
    const iconOf = (id) => $(`.iconApp[data-app="${id}"]`);
    const realApps = () => getAllIcons().filter((icon) => !icon.classList.contains("folder"));

    // ================= back and home =================
    function back() {
        if (isLock) return;
        if (dragTarget) return pointerUpIconWhileDragIconForBlurApp();
        if (Layers.any()) return Layers.hide();
        if (OS.closeOverlay()) return; // search, control centre
        const app = currentOpeningElApp;
        if (!app) {
            if (allApp.classList.contains("scaleForEdit")) $(".editorHomeScreen [name='done']").click();
            return;
        }
        if (app.querySelector("iframe")?.contentWindow?.osBack?.()) return; // the app went one step back
        const pages = [...app.querySelectorAll(".appInApp.open")].filter((page) => !page.querySelector(".appInApp.open"));
        const button = pages.at(-1)?.querySelector(":scope > .backBtnForAppInApp, .backBtnForAppInApp");
        if (button) return button.click();
        window.focus();
        closeApp();
    }
    function home() {
        if (isLock) return;
        const wasInRecents = Layers.isOpen(recentsEl);
        Layers.hideAll();
        OS.closeOverlay();
        if (currentOpeningElApp) closeApp();
        else if (!wasInRecents) scrollAppScreen.scrollTo({left: 0, behavior: "smooth"});
    }

    // ================= recent apps: the real app windows become cards =================
    const recent = []; // ids, the latest first
    const recentsEl = Layers.panel("recents");
    recentsEl.innerHTML = '<div class="cards"></div><p>No recent apps</p><button type="button" class="clearAll liquid">Clear all</button>';
    const cards = $(".cards", recentsEl);
    const SCALE = 0.64;
    let position = 0, // index of the card in the middle, fractional while scrolling
        leaving = null;

    function opened(id) {
        const index = recent.indexOf(id);
        if (index >= 0) recent.splice(index, 1);
        recent.unshift(id);
        recent.length = Math.min(recent.length, 12);
    }
    function place(animated = true) {
        const step = phone.offsetWidth * SCALE + 14;
        for (const card of cards.children) {
            const i = recent.indexOf(card.id.slice(5)),
                x = (position - i) * step,
                lift = card.lift || 0,
                transform = `translate(${x.toFixed(1)}px, ${(lift - 6).toFixed(1)}px) scale(${SCALE})`;
            card.style.transform = transform;
            card.app.style.setProperty("--card", transform);
            for (const el of [card, card.app]) el.classList.toggle("still", !animated);
        }
    }
    function openRecents() {
        if (isLock || Layers.isOpen(recentsEl) || dragTarget) return;
        Layers.hideAll();
        OS.closeOverlay();
        for (let i = recent.length - 1; i >= 0; i--) if (!document.getElementById(recent[i]) || !iconOf(recent[i])) recent.splice(i, 1);

        // stop a running nav drag
        dragging = false;
        cancelAnimationFrame(rafId);
        rafId = deltaX = deltaY = 0;

        cards.replaceChildren();
        for (const id of recent) {
            const card = document.createElement("div"),
                app = document.getElementById(id);
            card.id = "card_" + id;
            card.className = "card";
            card.app = app;
            card.innerHTML = '<header><i></i><b></b></header><button type="button" class="openCard"></button><button type="button" class="closeCard">✕</button>';
            const title = Icons.name(iconOf(id));
            $("b", card).textContent = title;
            $(".openCard", card).setAttribute("aria-label", "Open " + title);
            $(".closeCard", card).setAttribute("aria-label", "Close " + title);
            Icons.image(iconOf(id)).then((url) => ($("i", card).style.backgroundImage = `url("${url}")`));
            $(".openCard", card).onclick = () => Date.now() - swiped > 250 && activate(id);
            $(".closeCard", card).onclick = () => kill(id);
            cards.append(card);
        }
        recentsEl.classList.toggle("empty", !recent.length);
        const current = currentOpeningElApp;
        // From the home screen the last app is in the middle; from an app it is the previous one's neighbour.
        position = 0;
        leaving = null;
        for (const id of recent) {
            const app = document.getElementById(id);
            Genie.cancel(app);
            app.style.transform = app.style.transition = "";
            app.style.pointerEvents = "";
            app.classList.add("recent");
            if (app !== current) app.animate([{opacity: 0}, {opacity: 1}], {duration: 220, easing: "ease-out"});
        }
        phone.classList.add("recentsOn");
        place();
        Layers.show(recentsEl, closeRecents);
    }
    /** Runs whenever the layer is closed. `leaving` = id of the app to continue with, null = home. */
    function closeRecents() {
        const next = leaving;
        phone.classList.remove("recentsOn");
        const still = ["ios", "fade"].includes(phone.dataset.motion); // the closed windows of these styles have full size
        for (const card of cards.children) {
            if (still && card.app.id !== next && card.app !== currentOpeningElApp) {
                card.app.classList.remove("recent", "still");
                card.app.style.removeProperty("--card");
                continue;
            }
            if (card.app === currentOpeningElApp) Genie.adopt(card.app);
            card.app.classList.remove("recent", "still");
            card.app.style.removeProperty("--card");
            if (card.app.id !== next && card.app !== currentOpeningElApp) card.app.animate([{opacity: 1}, {opacity: 0}], {duration: 120});
        }
        if (!next && currentOpeningElApp) closeApp();
        leaving = null;
    }
    function activate(id) {
        if (currentOpeningElApp?.id !== id) {
            retire();
            setupOpenById(id, "");
            runOpenScript(id);
        }
        leaving = id;
        Layers.hide(recentsEl);
    }
    /** Takes the open app off the screen without the closing animation. */
    function retire() {
        const app = currentOpeningElApp,
            icon = currentOpeningEl;
        if (!app) return;
        currentOpeningElApp = currentOpeningEl = null;
        clearTimer(timeOutOpeningApp, app.id);
        cancelStoredAnimation(app);
        setOpenClasses(app, false);
        app.style.pointerEvents = "";
        getAppDisplay(app).style.display = "";
        hideIcon(icon, false);
        setScrollPointerEvents(true);
        runCloseScript(app.id);
    }
    function kill(id) {
        const card = document.getElementById("card_" + id),
            app = document.getElementById(id);
        if (!card || card.dying) return;
        card.dying = true;
        card.lift = -phone.offsetHeight * 0.9;
        place();
        setTimeout(() => {
            if (currentOpeningElApp === app) retire();
            app.classList.remove("recent", "still");
            card.remove();
            recent.splice(recent.indexOf(id), 1);
            OS.unloadApp(id);
            position = Math.min(position, Math.max(0, recent.length - 1));
            recentsEl.classList.toggle("empty", !recent.length);
            place();
            if (!recent.length) setTimeout(() => Layers.hide(recentsEl), 350);
        }, 260);
    }
    $(".clearAll", recentsEl).onclick = () => [...recent].forEach((id, i) => setTimeout(kill, i * 70, id));

    // swiping: sideways scrolls, up closes a card
    let grab = null,
        swiped = 0;
    recentsEl.addEventListener("pointerdown", (e) => {
        if (e.target.closest(".clearAll, .closeCard")) return;
        grab = {x: e.clientX, y: e.clientY, from: position, card: e.target.closest(".card"), axis: "", at: Date.now()};
    });
    window.addEventListener("pointermove", (e) => {
        if (!grab) return;
        const dx = e.clientX - grab.x,
            dy = e.clientY - grab.y;
        if (!grab.axis && Math.hypot(dx, dy) > 7) grab.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
        if (!grab.axis) return;
        swiped = Date.now();
        if (grab.axis === "x") position = grab.from + dx / (phone.offsetWidth * SCALE + 14);
        else if (grab.card) grab.card.lift = Math.min(dy, 30);
        place(false);
    });
    const release = (e) => {
        if (!grab) return;
        const {card, axis, x, y, from, at} = grab,
            dy = e.clientY - y;
        grab = null;
        if (!axis) return;
        if (axis === "x") {
            const flick = (e.clientX - x) / Math.max(1, Date.now() - at) > 0.35 ? 0.4 : (e.clientX - x) / Math.max(1, Date.now() - at) < -0.35 ? -0.4 : 0;
            position = Math.min(Math.max(0, recent.length - 1), Math.max(0, Math.round(position + flick)));
            if (Math.abs(position - from) > 3) position = Math.round(position);
        } else if (card) {
            if (dy < -90) return kill(card.id.slice(5));
            card.lift = 0;
        } else if (dy < -40) return home();
        place();
    };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    recentsEl.addEventListener("wheel", (e) => {
        e.preventDefault();
        if (Date.now() - swiped < 220) return;
        swiped = Date.now() - 60;
        position = Math.min(Math.max(0, recent.length - 1), Math.max(0, position + Math.sign(e.deltaY || -e.deltaX)));
        place();
    });
    recentsEl.addEventListener("click", (e) => {
        if ((e.target === recentsEl || e.target === cards) && Date.now() - swiped > 250) Layers.hide(recentsEl);
    });

    // ================= app library =================
    const library = Layers.panel("library");
    library.innerHTML =
        '<div class="libTop"><input type="text" placeholder="Search apps" aria-label="Search apps" autocomplete="off" spellcheck="false"><div class="libTabs" role="tablist"><button type="button" role="tab" data-tab="groups">Categories</button><button type="button" role="tab" data-tab="list">A–Z</button></div></div><div class="libBody"></div>';
    const search = $("input", library),
        content = $(".libBody", library);
    let tab = localStorage.getItem("libraryTab") || "groups";

    const run = (icon, button) => {
        Genie.from(icon.dataset.app, button?.querySelector("i"));
        Layers.hideAll();
        if (currentOpeningElApp?.id !== icon.dataset.app) openAppByID(icon.dataset.app);
    };
    function item(icon) {
        const button = Folders.appButton(icon, () => Date.now() - held > 500 && run(icon, button));
        let timer = 0;
        const stop = () => clearTimeout(timer);
        button.onpointerdown = () => {
            stop();
            timer = setTimeout(() => {
                held = Date.now() + 100000; // the click after a long press is ignored
                window.addEventListener("pointerup", () => setTimeout(() => (held = 0), 50), {once: true});
                appMenu(icon);
            }, 480);
        };
        button.onpointerup = button.onpointerleave = button.onpointercancel = stop;
        button.oncontextmenu = (e) => (e.preventDefault(), stop(), appMenu(icon));
        return button;
    }
    let held = 0;
    function paintLibrary() {
        const query = search.value.trim().toLowerCase(),
            icons = realApps().sort((a, b) => Icons.name(a).localeCompare(Icons.name(b)));
        for (const button of library.querySelectorAll("[data-tab]")) button.setAttribute("aria-selected", button.dataset.tab === tab);
        const section = (title, list, className = "") => {
            const el = document.createElement("section"),
                grid = document.createElement("div");
            el.className = className;
            if (title) el.append(Object.assign(document.createElement("h4"), {textContent: title}));
            grid.className = "appGrid";
            grid.append(...list.map(item));
            el.append(grid);
            return el;
        };
        if (query) {
            const found = icons.filter((icon) => Icons.name(icon).toLowerCase().includes(query));
            content.replaceChildren(found.length ? section("", found, "plain") : Object.assign(document.createElement("p"), {textContent: "Nothing found"}));
            return;
        }
        if (tab === "list") {
            const letters = Map.groupBy ? Map.groupBy(icons, (icon) => Icons.name(icon)[0]?.toUpperCase()) : new Map([["All", icons]]);
            content.replaceChildren(...[...letters].map(([letter, list]) => section(letter, list, "row")));
            return;
        }
        const suggestions = [...recent.map(iconOf).filter(Boolean), ...icons.filter((icon) => !recent.includes(icon.dataset.app))].slice(0, 4);
        const parts = [section("Suggestions", suggestions, "wide")];
        for (const name of [...Object.keys(GROUPS), "Other"]) {
            const list = icons.filter((icon) => category(icon.dataset.app) === name);
            if (list.length) parts.push(section(name, list));
        }
        content.replaceChildren(...parts);
    }
    function openLibrary() {
        if (isLock || dragTarget) return;
        OS.closeOverlay();
        search.value = "";
        paintLibrary();
        content.scrollTop = 0;
        Layers.show(library, () => search.blur());
    }
    search.oninput = paintLibrary;
    search.onkeydown = (e) => {
        if (e.key === "Enter") content.querySelector(".appGrid button")?.click();
        if (e.key !== "Escape") e.stopPropagation();
    };
    library.onclick = (e) => {
        const next = e.target.closest("[data-tab]")?.dataset.tab;
        if (!next) return;
        localStorage.setItem("libraryTab", (tab = next));
        paintLibrary();
    };
    // pulling the list down closes the library
    let pull = null;
    library.addEventListener("pointerdown", (e) => (pull = content.scrollTop <= 0 && !e.target.closest("input") ? e.clientY : null));
    library.addEventListener("pointermove", (e) => {
        if (pull === null || e.clientY - pull < 70) return;
        pull = null;
        held = Date.now() + 100000;
        window.addEventListener("pointerup", () => setTimeout(() => (held = 0), 50), {once: true});
        Layers.hide(library);
    });
    library.addEventListener("pointerup", () => (pull = null));

    /** Long press on an app in the library. */
    function appMenu(icon) {
        const card = Customize.h("div", "czCard menuList"),
            id = icon.dataset.app,
            line = (text, action, className = "") => {
                const button = Customize.h("button", className);
                button.textContent = text;
                button.onclick = action;
                card.append(button);
            };
        line("Open", () => run(icon));
        line("Edit icon", () => (Layers.hide(), Icons.edit(id)));
        for (const folder of Folders.all())
            if (!folder.contains(icon))
                line(`Add to “${Folders.names[folder.dataset.app]}”`, async () => {
                    await Folders.add(folder, icon);
                    Layers.hide();
                    tb_system("Added to the folder");
                });
        line("New folder with this app", () => (Layers.hide(), Folders.pick(null, [icon])));
        line("Show on the Home Screen", () => {
            Layers.hideAll();
            const page = icon.closest(".appScreen");
            if (page) scrollAppScreen.scrollTo({left: page.offsetLeft - 15, behavior: "smooth"});
            const el = Folders.inFolder(icon) ? icon.closest(".folder") : icon;
            setTimeout(() => el.animate([{transform: "none"}, {transform: "scale(1.25)"}, {transform: "none"}, {transform: "scale(1.15)"}, {transform: "none"}], 900), 350);
        });
        Layers.sheet(Icons.name(icon), card);
    }

    // ================= gestures =================
    // Navigation bar: up = home (launcher code), up and hold = recents, sideways = previous app.
    let gesture = null;
    nav.addEventListener("pointerdown", (e) => {
        if (isLock || nav.className !== "swipe") return;
        gesture = {x: e.clientX, y: e.clientY, app: currentOpeningElApp, timer: 0};
    });
    window.addEventListener("pointermove", (e) => {
        if (!gesture) return;
        clearTimeout(gesture.timer);
        if (gesture.y - e.clientY > 50)
            gesture.timer = setTimeout(() => {
                gesture = null;
                openRecents();
            }, 230);
    });
    const endGesture = (e) => {
        if (!gesture) return;
        const {x, y, app, timer} = gesture,
            dx = e.clientX - x,
            up = y - e.clientY;
        clearTimeout(timer);
        gesture = null;
        if (up > 35 && Layers.any()) home();
        else if (up > 35 && !app) openLibrary();
        else if (app && up < 40 && Math.abs(dx) > 60 && recent.length > 1) switchTo(dx > 0 ? 1 : recent.length - 1);
    };
    window.addEventListener("pointerup", endGesture);
    window.addEventListener("pointercancel", endGesture);
    function switchTo(index) {
        const id = recent[index];
        if (id && iconOf(id) && document.getElementById(id)) openAppByID(id);
    }

    // Three buttons: recents, home, back.
    const [recentsBtn, homeBtn, backBtn] = nav.querySelectorAll("button");
    [
        [recentsBtn, "Recent apps", () => (Layers.isOpen(recentsEl) ? Layers.hide(recentsEl) : openRecents())],
        [homeBtn, "Home", home],
        [backBtn, "Back", back],
    ].forEach(([button, title, action]) => {
        button.type = "button";
        button.setAttribute("aria-label", title);
        button.onclick = (e) => {
            e.stopPropagation();
            if (nav.className === "buttonStyle") action();
        };
    });

    // Swipe from the left or right edge = back.
    for (const side of ["left", "right"]) {
        const edge = document.createElement("div");
        edge.className = "backEdge " + side;
        edge.innerHTML = '<i><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></i>';
        const arrow = edge.firstChild;
        let start = null;
        const distance = (e) => Math.max(0, (e.clientX - start[0]) * (side === "left" ? 1 : -1));
        edge.onpointerdown = (e) => {
            start = [e.clientX, e.clientY];
            edge.setPointerCapture(e.pointerId);
            arrow.style.top = `${e.clientY - edge.getBoundingClientRect().top - 24}px`;
        };
        edge.onpointermove = (e) => {
            if (!start) return;
            const pulled = Math.min(1, distance(e) / 45);
            arrow.style.setProperty("--pull", pulled.toFixed(2));
            arrow.classList.toggle("ready", pulled === 1);
        };
        edge.onpointerup = edge.onpointercancel = (e) => {
            const go = start && e.type === "pointerup" && distance(e) > 40;
            start = null;
            arrow.style.setProperty("--pull", 0);
            arrow.classList.remove("ready");
            if (go) back();
        };
        phone.append(edge);
    }

    return {back, home, opened, recents: openRecents, library: openLibrary, category};
})());
