// System layer on top of the launcher: iframe apps, Spotlight, alarms, widgets,
// control centre actions, battery and keyboard shortcuts. Iframe apps use it as `parent.OS`.
const OS = (window.OS = (() => {
    const $ = (selector, root = document) => root.querySelector(selector);
    const esc = (value) =>
        String(value).replace(/[&<>"']/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
    const read = (key, fallback) => {
        try {
            return JSON.parse(localStorage.getItem(key)) ?? fallback;
        } catch {
            return fallback;
        }
    };

    // ================= iframe apps (loaded on first use) =================
    const FRAME_APPS = new Set(
        ["browser", "camera", "clock", "compass", "gallery", "files", "music", "weather", "calendar", "notes", "games"].map(
            (name) => "app_" + name
        )
    );
    const isFrameApp = (id) => FRAME_APPS.has(id);

    /** Creates the app iframe if needed; resolves with its window once it is ready. */
    function loadApp(id) {
        if (!isFrameApp(id)) return Promise.resolve(null);
        const display = $(`#${id} .appDisplay`);
        return (display.ready ??= new Promise((resolve) => {
            const frame = document.createElement("iframe");
            frame.title = id.replace("app_", "");
            frame.allow = "camera; geolocation; accelerometer; gyroscope; magnetometer; autoplay; fullscreen";
            frame.style.cssText = "position:absolute;inset:0;width:100%;height:100%;border:0";
            frame.onload = () => resolve(frame.contentWindow);
            frame.src = `/OriginWEB/appData/${id}/html/html.html`;
            display.replaceChildren(frame);
        }));
    }
    /** Closes an app for good (recent apps): the next start loads it again. */
    function unloadApp(id) {
        const display = $(`#${id} .appDisplay`);
        if (!isFrameApp(id) || !display?.ready) return;
        display.querySelector("iframe")?.contentWindow?.onAppState?.(false);
        display.replaceChildren();
        delete display.ready;
        if (id === "app_music" && music.playing) setMusic({name: "Not playing", cover: "", playing: false});
        if (id === "app_clock") clockIsland.hide();
    }
    const notifyApp = (id, open) => loadApp(id).then((win) => win?.onAppState?.(open));

    /** Opens an app and then runs `action(appWindow)`, e.g. to show a certain note. */
    async function openWith(id, action) {
        openAppByID(id);
        const win = await loadApp(id);
        if (win && action) action(win);
    }

    // ================= sound =================
    let audio;
    function beep() {
        audio ??= new (window.AudioContext || window.webkitAudioContext)();
        audio.resume();
        for (const [i, pitch] of [880, 1109, 1319].entries()) {
            const o = audio.createOscillator(),
                g = audio.createGain(),
                at = audio.currentTime + i * 0.16;
            o.frequency.value = pitch;
            g.gain.setValueAtTime(0.25 * Math.max(0.15, volume()), at);
            g.gain.exponentialRampToValueAtTime(0.001, at + 0.3);
            o.connect(g).connect(audio.destination);
            o.start(at);
            o.stop(at + 0.32);
        }
    }
    const volume = () => Math.min(1, Math.max(0, vmGetValue_volume() / 100));

    // ================= alarms and timers =================
    const ringScreen = document.createElement("div");
    ringScreen.id = "ringScreen";
    ringScreen.hidden = true;
    ringScreen.setAttribute("role", "alertdialog");
    ringScreen.innerHTML =
        '<span></span><b></b><button class="stop">Stop</button><button class="snooze">Snooze 5 min</button>';
    phone.append(ringScreen);
    let ringing = 0;
    function ring(title, text) {
        if (!isOn) powerOn();
        $("span", ringScreen).textContent = title;
        $("b", ringScreen).textContent = text;
        ringScreen.hidden = false;
        clearInterval(ringing);
        ringing = setInterval(beep, 1100);
        beep();
        navigator.vibrate?.([300, 200, 300]);
        $(".stop", ringScreen).onclick = stopRinging;
        $(".snooze", ringScreen).onclick = () => {
            stopRinging();
            setTimeout(() => ring(title, text), 5 * 60000);
            tb_system("Snoozed for 5 minutes");
        };
    }
    function stopRinging() {
        clearInterval(ringing);
        ringScreen.hidden = true;
        navigator.vibrate?.(0);
    }
    function checkAlarms() {
        const now = new Date(),
            time = now.toTimeString().slice(0, 5),
            stamp = now.toDateString() + time,
            alarms = read("alarms_v1", []),
            due = alarms.filter((a) => a.on && a.time === time && a.fired !== stamp && a.id < now - now.getSeconds() * 1000);
        if (!due.length) return;
        due.forEach((a) => (a.fired = stamp));
        localStorage.setItem("alarms_v1", JSON.stringify(alarms));
        ring("Alarm", time);
    }
    setInterval(checkAlarms, 1000);

    // ================= island =================
    const clockButtons = document.querySelectorAll("island .buttons.clock button");
    const clockIsland = {
        stop: null,
        toggle: null,
        show(stop, toggle) {
            this.stop = stop;
            this.toggle = toggle;
            addIsland("clock", "app_clock", "00:00", "");
        },
        update(text, running) {
            updateIsland("app_clock", "text", text);
            clockButtons[1].dataset.btn = running ? "pause" : "resume";
        },
        hide: () => dropIsland("app_clock"),
    };
    clockButtons[0].addEventListener("click", () => clockIsland.stop?.());
    clockButtons[1].addEventListener("click", () => clockIsland.toggle?.());
    function dropIsland(id) {
        const wasOpen = islandMain.classList.contains("open");
        if (wasOpen) closeIsland();
        setTimeout(removeIsland, wasOpen ? 520 : 0, id);
    }

    // ================= music: island + control centre =================
    const ICONS = {
        prev: "M142-162v-636h136v636H142Zm676 0L340-480l478-318v636Z",
        play: "M240-120v-720l560 360-560 360Z",
        pause: "M540-128v-705h272v705H540Zm-392 0v-705h272v705H148Z",
        next: "M682-162v-636h136v636H682Zm-540 0v-636l478 318-478 318Z",
    };
    const icon = (name) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -960 960 960"><path d="${ICONS[name]}"/></svg>`;
    let music = {name: "Not playing", cover: "", playing: false},
        musicIslandTimer = 0;
    const control = async (action) => (await loadApp("app_music")).player[action]();
    const islandButtons = document.querySelectorAll("island .buttons.music button");
    ["prev", "toggle", "next"].forEach((action, i) => {
        islandButtons[i].setAttribute("aria-label", action);
        islandButtons[i].addEventListener("click", () => control(action));
    });
    function paintMusic() {
        islandButtons[0].innerHTML = icon("prev");
        islandButtons[1].innerHTML = icon(music.playing ? "pause" : "play");
        islandButtons[2].innerHTML = icon("next");
        window.dispatchEvent(new CustomEvent("os:music", {detail: music}));
        document.querySelectorAll('.controlCenter .grid-cc.main .item[name="music"]').forEach((tile) => {
            $(".trackName", tile).textContent = music.name;
            $(".trackImg", tile).style.background = music.cover;
            $("button:nth-of-type(2) path", tile)?.setAttribute("d", ICONS[music.playing ? "pause" : "play"]);
        });
    }
    function setMusic(state) {
        music = state;
        paintMusic();
        clearTimeout(musicIslandTimer);
        if (music.playing) {
            addIsland("music", "app_music", music.name, music.cover);
            updateIsland("app_music", "text", music.name);
            updateIsland("app_music", "image", music.cover);
        } else musicIslandTimer = setTimeout(() => dropIsland("app_music"), 6000); // paused for a while
    }

    // ================= control centre =================
    const eyeFilter = document.createElement("div");
    eyeFilter.id = "eyeFilter";
    phone.append(eyeFilter);
    function closeCC() {
        if (!controlCenter.classList.contains("open")) return;
        isOpen_cc = false;
        closeControlsCenter(true);
        controlCenter.style.transition = "";
        controlCenter.style.backdropFilter = "none";
        const token = ccAnimToken;
        setTimeout(() => token === ccAnimToken && (controlCenter.style.display = "none"), 400);
    }
    const editing = () => controlCenter.classList.contains("editing");
    // Capture phase: the tiles stop propagation of clicks on their inner buttons.
    controlCenter.addEventListener(
        "click",
        (e) => {
            const tile = e.target.closest('.grid-cc.main .item[name="music"]');
            if (!tile || editing() || Date.now() < ccSuppressClickUntil) return;
            const index = [...tile.querySelectorAll("button")].indexOf(e.target.closest("button"));
            if (index >= 0) control(["prev", "toggle", "next"][index]);
            else {
                closeCC();
                openAppByID("app_music");
            }
        },
        true
    );
    controlCenter.addEventListener("click", (e) => {
        const tile = e.target.closest(".grid-cc.main > .item");
        if (!tile || editing() || Date.now() < ccSuppressClickUntil) return;
        const name = tile.getAttribute("name"),
            on = tile.classList.contains("active");
        if (name === "flashlight") document.body.classList.toggle("flashlight", on);
        if (name === "eyeProtection") eyeFilter.classList.toggle("on", on);
        if (name === "calculator") {
            closeCC();
            openAppByID("app_calculator");
        }
    });
    new MutationObserver(() => controlCenter.classList.contains("open") && paintMusic()).observe(controlCenter, {
        attributes: true,
        attributeFilter: ["class"],
    });

    // ================= battery =================
    navigator
        .getBattery?.()
        .then((battery) => {
            const el = document.getElementById("battery");
            const paint = () => {
                const level = Math.round(battery.level * 100);
                $(".batteryNum", el).textContent = level;
                el.style.setProperty("--level", level + "%");
                el.classList.toggle("charging", battery.charging);
                el.classList.toggle("low", !battery.charging && level <= 20);
            };
            battery.onlevelchange = battery.onchargingchange = paint;
            paint();
        })
        .catch(() => {});

    // ================= widgets =================
    const widgets = {};
    for (const name of ["weather", "calendar", "clock", "music", "notes", "gallery", "settings"]) {
        const host = $(`.iconApp[data-app="app_${name}"]`);
        if (!host) continue;
        widgets[name] = document.createElement("div");
        widgets[name].className = "liveWidget " + name;
        host.prepend(widgets[name]);
    }
    function paintWidgets() {
        const w = Weather.cached;
        if (widgets.weather) {
            const c = w?.current,
                now = c && Weather.describe(c.weather_code, c.is_day);
            widgets.weather.className = "liveWidget weather " + (!c ? "" : !c.is_day ? "night" : c.weather_code > 2 ? "grey" : "");
            widgets.weather.innerHTML = c
                ? `<span class="cut">${esc(w.city.name)}</span><b>${Math.round(c.temperature_2m)}°</b><div class="bottom">${now.icon} ${now.text}<br>H:${Math.round(w.daily.temperature_2m_max[0])}° L:${Math.round(w.daily.temperature_2m_min[0])}°</div>`
                : '<span>Weather</span><b>--°</b><div class="bottom">Tap to open</div>';
        }
        if (widgets.calendar) {
            const now = new Date(),
                pad = (n) => String(n).padStart(2, "0"),
                today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
                time = now.toTimeString().slice(0, 5),
                next = read("calendar_events", [])
                    .filter((e) => e.date > today || (e.date === today && (!e.time || e.time >= time)))
                    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];
            const when = next && (next.date === today ? next.time || "Today" : next.date.slice(5).split("-").reverse().join("."));
            widgets.calendar.innerHTML = `<em>${now.toLocaleDateString("en-US", {weekday: "long"})}</em><b>${now.getDate()}</b><div class="bottom">${
                next ? `<div class="cut">${esc(next.name)}</div>${when}` : "No events"
            }</div>`;
        }
    }
    /** Widgets of the other apps, they repaint only when their data has changed. */
    function paintAppWidgets() {
        const put = (name, html) => widgets[name] && widgets[name].dataset.html !== html && ((widgets[name].innerHTML = html), (widgets[name].dataset.html = html));
        const now = new Date();
        put("clock", `<div class="dial"><i style="rotate:${now.getHours() * 30 + now.getMinutes() / 2}deg"></i><i style="rotate:${now.getMinutes() * 6}deg"></i></div>`);
        put("music", `<div class="cover" style="${esc(music.cover ? `background:${music.cover}` : "")}"></div><strong class="cut">${esc(music.name)}</strong><div>${music.playing ? "Playing" : "Paused"}</div>`);
        const note = read("notes_v1", [])[0];
        put("notes", `<strong>Notes</strong><div class="lines">${note ? `<b>${esc(note.title || "Untitled")}</b>${esc(String(note.text || "").slice(0, 90))}` : "Tap to write your first note"}</div>`);
        put("gallery", '<div class="bottom"><strong>Wallpaper</strong><br>of the day</div>');
        const level = document.querySelector("#battery .batteryNum").textContent;
        put("settings", `<div class="gauge" style="--level:${parseInt(level) || 0}%"><span>${esc(level)}<small>%</small></span></div><div class="bottom">Battery</div>`);
    }
    setInterval(paintAppWidgets, 15000);
    window.addEventListener("os:music", paintAppWidgets);
    window.addEventListener("os:data", paintAppWidgets);
    paintAppWidgets();
    const refreshWeather = () => Weather.load().then(paintWidgets, () => {});
    window.addEventListener("os:data", paintWidgets);
    setInterval(paintWidgets, 60000);
    setInterval(refreshWeather, 30 * 60000);
    paintWidgets();
    refreshWeather();

    // ================= spotlight =================
    const spotlight = document.createElement("div");
    spotlight.id = "spotlight";
    spotlight.innerHTML =
        '<input type="text" placeholder="Search apps, notes, web…" aria-label="Search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go"><div class="results"></div>';
    phone.append(spotlight);
    const input = $("input", spotlight),
        results = $(".results", spotlight);
    const spotlightOpen = () => spotlight.classList.contains("open");
    function openSpotlight() {
        if (isLock || !ringScreen.hidden || dragTarget) return;
        closeCC();
        input.value = "";
        search();
        spotlight.classList.add("open");
        input.focus({preventScroll: true});
    }
    function closeSpotlight() {
        spotlight.classList.remove("open");
        input.blur();
    }
    function calculate(text) {
        const expression = text.replace(/,/g, ".").replace(/[×x]/g, "*").replace(/[÷:]/g, "/").replace(/\^/g, "**");
        if (!/^[\d\s.()+*/%-]+$/.test(expression) || !/\d\s*[-+*/%]/.test(expression)) return null; // digits and operators only
        try {
            const value = Function(`"use strict"; return (${expression})`)();
            return Number.isFinite(value) ? +value.toPrecision(12) : null;
        } catch {
            return null;
        }
    }
    function hit(title, subtitle, action) {
        const b = document.createElement("button");
        b.className = "hit";
        b.innerHTML = `${esc(title)}<small>${esc(subtitle)}</small>`;
        b.onclick = () => {
            closeSpotlight();
            action();
        };
        results.append(b);
    }
    function search() {
        const q = input.value.trim(),
            lower = q.toLowerCase();
        results.innerHTML = "";
        const answer = calculate(q);
        if (answer !== null)
            hit(`= ${answer}`, "Tap to copy", () =>
                navigator.clipboard?.writeText(String(answer)).then(
                    () => tb_system("Copied"),
                    () => {}
                )
            );
        const apps = [...document.querySelectorAll(".iconApp:not(.folder)")].filter((el) => Icons.name(el).toLowerCase().includes(lower));
        if (apps.length) {
            const grid = document.createElement("div");
            grid.className = "apps";
            for (const el of apps) {
                const b = document.createElement("button");
                b.innerHTML = `<i></i><span>${esc(Icons.name(el))}</span>`;
                Icons.image(el).then((url) => ($("i", b).style.backgroundImage = `url("${url}")`));
                b.onclick = () => {
                    closeSpotlight();
                    if (currentOpeningElApp?.id !== el.dataset.app) openAppByID(el.dataset.app);
                };
                grid.append(b);
            }
            results.append(grid);
        }
        if (!q) return;
        const timer = lower.match(/^(?:timer\s*)?(\d{1,3})\s*(?:min|m|мин)\w*$/);
        if (timer) hit(`Start a ${timer[1]} min timer`, "Clock", () => openWith("app_clock", (win) => { win.openTab("timer"); win.startTimer(timer[1] * 60000); }));
        for (const n of read("notes_v1", []).filter((n) => (n.title + " " + n.text).toLowerCase().includes(lower)).slice(0, 4))
            hit(n.title || "Untitled", "Note", () => openWith("app_notes", (win) => win.openNote(n.id)));
        for (const e of read("calendar_events", []).filter((e) => e.name.toLowerCase().includes(lower)).slice(0, 3))
            hit(e.name, `Event · ${e.date} ${e.time}`, () => openAppByID("app_calendar"));
        hit(q, "Search in Browser", () => openWith("app_browser", (win) => win.goTo(q)));
        results.querySelector("button")?.classList.add("selected");
    }
    input.addEventListener("input", search);
    input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") results.querySelector("button.selected")?.click();
    });
    spotlight.addEventListener("pointerdown", (e) => e.stopPropagation());
    results.addEventListener("click", (e) => e.target === results && closeSpotlight());

    // Swipe down on an empty part of the home screen.
    let swipe = null;
    allAppScreen.addEventListener("pointerdown", (e) => {
        swipe = e.target.classList.contains("appScreen") && !currentOpeningElApp ? [e.clientX, e.clientY] : null;
    });
    window.addEventListener("pointermove", (e) => {
        if (!swipe) return;
        const dx = Math.abs(e.clientX - swipe[0]),
            dy = e.clientY - swipe[1];
        if (dx > 40) swipe = null;
        else if (dy > 45) {
            swipe = null;
            HomeStyle.run(Customize.get().gestureDown);
        } else if (dy < -45) {
            swipe = null;
            HomeStyle.run(Customize.get().gestureUp);
        }
    });
    window.addEventListener("pointerup", () => (swipe = null));

    // ================= keyboard =================
    /** Also called by iframe apps, so shortcuts work while an app has the focus. */
    function handleKey(e) {
        if ((e.ctrlKey || e.metaKey) && e.code === "KeyK") {
            e.preventDefault();
            window.focus();
            return spotlightOpen() ? closeSpotlight() : openSpotlight();
        }
        if (e.key === "Escape") {
            if (!ringScreen.hidden) stopRinging();
            else Nav.back();
            return;
        }
        const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
        if (typing || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
        if (e.code === "KeyL") powerBtnEvent();
        if (e.code === "KeyM") control("toggle");
        if (e.code === "KeyH") Nav.home();
        if (e.code === "KeyA") Nav.library();
        if (e.code === "KeyR") Nav.recents();
    }
    window.addEventListener("keydown", handleKey);

    const help = document.createElement("div");
    help.id = "helpPanel";
    help.innerHTML =
        '<button type="button">Search</button><span><kbd>Ctrl</kbd> <kbd>K</kbd> search &nbsp;(or swipe down)</span><span><kbd>Esc</kbd> back &nbsp;<kbd>H</kbd> home</span><span><kbd>A</kbd> all apps &nbsp;(or swipe up)</span><span><kbd>R</kbd> recent apps</span><span><kbd>M</kbd> play / pause music</span><span><kbd>L</kbd> lock / unlock</span>';
    $("button", help).onclick = openSpotlight;
    document.getElementById("in4").append(help);

    /** Closes search or the control centre; tells whether there was something to close. */
    function closeOverlay() {
        const open = spotlightOpen() || controlCenter.classList.contains("open");
        closeSpotlight();
        closeCC();
        return open;
    }

    return {paintMusic, unloadApp, closeOverlay, isFrameApp, loadApp, notifyApp, volume, ring, clockIsland, setMusic, handleKey, openSpotlight};
})());
