// Screen recording: tile in the Control Center, countdown, floating indicator, preview and settings.
// The browser captures and encodes everything itself (getDisplayMedia → MediaRecorder); while a
// recording runs this script only moves the touch circles and updates the timer once a second.
const Recorder = (window.Recorder = (() => {
    const {h, card, choice, slider, toggle, get, set, live} = Customize;
    const canCapture = !!navigator.mediaDevices?.getDisplayMedia && "MediaRecorder" in window;
    const canCrop = "CropTarget" in window && !!window.BrowserCaptureMediaStreamTrack?.prototype.cropTo;
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const TYPES = {
        mp4: ["video/mp4;codecs=avc1.64002A,mp4a.40.2", "video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4;codecs=avc1.64002A", "video/mp4;codecs=avc1.42E01F", "video/mp4;codecs=avc1", "video/mp4"],
        webm: ["video/webm;codecs=vp8,opus", "video/webm;codecs=vp9,opus", "video/webm"], // VP8 first: it takes less processor time
    };
    const typeOf = (format) => canCapture && TYPES[format].find((type) => MediaRecorder.isTypeSupported(type));

    let state = "idle"; // idle → asking → countdown → recording → saving → idle
    let stream = null,
        media = null,
        parts = [], // finished files of this recording, normally one
        started = 0,
        size = "", // of the captured picture
        sizeSince = 0,
        clock = 0,
        cancelled = false,
        wasStopped = false,
        clip = null, // the last recording: {files: [{blob, url, name}], seconds, saved}
        showing = false; // clean mode for the recorder of the device

    // ================= overlay above the whole page =================
    const layer = h("div", "recLayer");
    layer.innerHTML = '<div class="recArea"></div><div class="recTouches"></div><div class="recCount" hidden><b></b><span></span></div>';
    const [area, touches, count] = layer.children;
    const pill = h("div", "recPill", '<i></i><time>00:00</time><button type="button" aria-label="Stop recording"><i></i>Stop</button>');
    pill.hidden = true;
    pill.setAttribute("role", "status");
    layer.append(pill);
    // Reports the size of the captured picture. The browser changes it while it looks for the best scale.
    const probe = h("video", "recProbe");
    probe.muted = probe.playsInline = true;
    layer.append(probe);
    probe.onresize = () => {
        if (!probe.videoWidth) return;
        const next = probe.videoWidth + "x" + probe.videoHeight;
        if (next === size) return;
        const before = size;
        size = next;
        sizeSince = performance.now();
        // An MP4 file cannot change its size in the middle (the rest would be damaged): start the next file.
        if ((state === "recording" || state === "saving") && media?.state === "recording" && media.mimeType.includes("mp4") && media.pictureSize !== size) {
            if (!before) {
                media.pictureSize = size; // the very first picture
                return void holdSize();
            }
            media.stop();
            begin();
            if (probe.videoHeight < before.split("x")[1] * 0.95) holdSize();
        }
    };
    document.body.append(layer);
    pill.querySelector("button").onclick = () => stop();
    pill.addEventListener("pointerdown", (e) => e.stopPropagation());

    /** The element that the video is cropped to, and a place for the indicator outside of it. */
    function layout() {
        const r = phone.getBoundingClientRect(),
            edge = get().recArea === "frame" ? 16 : 0;
        Object.assign(area.style, {left: r.left - edge + "px", top: r.top - edge + "px", width: r.width + edge * 2 + "px", height: r.height + edge * 2 + "px"});
        Object.assign(count.style, {left: r.left + r.width / 2 + "px", top: r.top + r.height / 2 + "px"});
        const beside = innerWidth - r.right > 170;
        pill.classList.toggle("inside", !beside);
        Object.assign(pill.style, beside ? {left: r.right + 28 + "px", top: r.top + 24 + "px"} : {left: r.left + r.width / 2 + "px", top: r.top + 44 + "px"});
    }
    window.addEventListener("resize", () => state !== "idle" && layout());

    /**
     * Asks for the real pixels of the area and no more: then the browser neither scales the page
     * (that costs smoothness) nor changes the size of the picture in the middle of a recording.
     */
    function pictureSize(whole) {
        const r = whole ? {width: innerWidth, height: innerHeight} : area.getBoundingClientRect(),
            zoom = devicePixelRatio * (get().recSharp && devicePixelRatio < 2 ? 2 : 1),
            side = (length) => ({ideal: Math.round(length * zoom), max: Math.round(length * zoom)});
        return {width: side(r.width), height: side(r.height)};
    }

    // ================= start =================
    async function start() {
        if (state !== "idle") return;
        if (!canCapture) return offerSystemRecorder();
        const cfg = get(),
            whole = cfg.recArea === "tab" || !canCrop;
        // The browser shows its dialog only right after a click, so it is asked before the countdown.
        if (cfg.recArea !== "tab" && !canCrop && !(await confirmWholeTab())) return;
        layout();
        state = "asking";
        cancelled = wasStopped = false;
        paint();
        try {
            stream = await navigator.mediaDevices.getDisplayMedia({
                video: {frameRate: {ideal: cfg.recFps, max: cfg.recFps}, ...pictureSize(whole), displaySurface: "browser", cursor: cfg.recTouches ? "never" : "always"},
                audio: cfg.recSound,
                preferCurrentTab: true,
                selfBrowserSurface: "include",
                surfaceSwitching: "exclude",
            });
        } catch (error) {
            reset();
            tb_system(error.name === "NotAllowedError" ? "Recording cancelled" : "The browser could not start the recording");
            return;
        }
        try {
            const [track] = stream.getVideoTracks();
            track.contentHint = "motion";
            track.addEventListener("ended", stop); // “Stop sharing” of the browser, access taken away
            state = "countdown";
            layout();
            OS.closeOverlay();
            if (!whole) {
                try {
                    await track.cropTo(await CropTarget.fromElement(area));
                } catch {
                    tb_system("Not this tab was chosen: it is recorded as a whole", 3000); // only this tab can be cropped
                }
            }
            size = "";
            sizeSince = performance.now();
            probe.srcObject = stream;
            probe.play().catch(() => {});
            layer.classList.add("live");
            await countdown(cfg.recCountdown);
            if (cancelled || track.readyState === "ended") throw new DOMException("", "AbortError");
            record(cfg);
        } catch (error) {
            reset();
            tb_system(error.name === "AbortError" ? "Recording cancelled" : "The browser could not start the recording");
        }
    }
    /** Later the browser may make the picture larger again: it is then scaled to the present size, so the file stays whole. */
    function holdSize() {
        const [width, height] = size.split("x").map(Number);
        if (height) return stream.getVideoTracks()[0]?.applyConstraints({width: {max: width}, height: {max: height}, frameRate: {max: get().recFps}}).catch(() => {});
    }
    async function countdown(seconds) {
        const [number, hint] = count.children;
        hint.textContent = "Tap to cancel";
        count.hidden = false;
        for (let n = seconds; n > 0 && !cancelled; n--) {
            number.textContent = n;
            number.animate([{transform: "scale(1.5)", opacity: 0}, {transform: "none", opacity: 1, offset: 0.25}, {transform: "none", opacity: 1, offset: 0.75}, {transform: "scale(0.8)", opacity: 0}], {duration: 1000, fill: "forwards"});
            await wait(1000);
        }
        // The size of the picture has to settle, usually it has done so during the countdown.
        number.getAnimations().forEach((animation) => animation.cancel());
        number.textContent = "…";
        const expected = pictureSize(get().recArea === "tab" || !canCrop).height.ideal * 0.93,
            limit = performance.now() + 6000,
            settled = () => size && performance.now() - sizeSince > (size.split("x")[1] >= expected ? 300 : 2500);
        while (!cancelled && !settled() && performance.now() < limit) await wait(100);
        if (!cancelled) await holdSize();
        count.hidden = true;
        if (!cancelled) await caughtUp(); // the last number must not get into the video
    }
    /** Waits until the capture has delivered what is on the screen now: on a slow computer it runs late. */
    function caughtUp() {
        const since = performance.now() + 50;
        const frame = new Promise((resolve) => {
            if (!probe.requestVideoFrameCallback) return setTimeout(resolve, 150);
            const check = (now, {captureTime, presentationTime}) => ((captureTime ?? presentationTime) > since ? resolve() : probe.requestVideoFrameCallback(check));
            probe.requestVideoFrameCallback(check);
        });
        return Promise.race([frame, wait(2500)]);
    }
    count.onclick = () => (cancelled = count.hidden = true);

    // ================= recording =================
    /** Starts a file. All files of one recording use the same stream. */
    function begin() {
        const cfg = get(),
            mimeType = (cfg.recFormat !== "webm" && typeOf("mp4")) || typeOf("webm") || typeOf("mp4") || "",
            chunks = [],
            recorder = new MediaRecorder(stream, {mimeType, videoBitsPerSecond: cfg.recBitrate * 1e6, audioBitsPerSecond: 160000});
        recorder.pictureSize = size;
        recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
        recorder.onstop = () => {
            const type = recorder.mimeType || mimeType || "video/webm";
            if (chunks.length) parts.push(new Blob(chunks, {type: type.split(";")[0]}));
            if (recorder === media) save(); // otherwise the next file is already being written
        };
        recorder.onerror = () => {
            if (recorder !== media) return;
            tb_system("The recording was interrupted");
            stop();
        };
        recorder.start(1000); // in parts of a second, so nothing is lost when the capture breaks
        media = recorder;
    }
    function record(cfg) {
        parts = [];
        begin();
        state = "recording";
        started = performance.now();
        pill.hidden = false;
        tick();
        clock = setInterval(tick, 1000);
        window.addEventListener("beforeunload", warn);
        showTouches(cfg.recTouches);
        paint();
    }
    const time = (seconds) => [seconds / 60, seconds % 60].map((n) => String(Math.floor(n)).padStart(2, "0")).join(":");
    const tick = () => (pill.querySelector("time").textContent = time(Math.round((performance.now() - started) / 1000)));

    async function stop() {
        if (state === "asking" || state === "countdown") cancelled = true;
        if (state !== "recording" || wasStopped) return;
        wasStopped = true;
        state = "saving";
        started = (performance.now() - started) / 1000;
        pill.hidden = true;
        clearInterval(clock);
        showTouches(showing);
        if (stream.active) await caughtUp(); // the last moments are still on their way
        // When the capture has ended by itself, the recorder stops as well and calls `save`.
        if (media?.state && media.state !== "inactive") media.stop();
    }
    function save() {
        if (state === "recording") stop();
        const now = new Date(),
            two = (n) => String(n).padStart(2, "0"),
            date = [now.getFullYear(), two(now.getMonth() + 1), two(now.getDate())].join("-"),
            clockTime = [now.getHours(), now.getMinutes(), now.getSeconds()].map(two).join("-"),
            seconds = started,
            files = parts.map((blob, i) => ({
                blob,
                url: URL.createObjectURL(blob),
                name: `originweb-${date}-${clockTime}${i ? "-" + (i + 1) : ""}.${blob.type.includes("mp4") ? "mp4" : "webm"}`,
            }));
        reset();
        if (!files.length) return tb_system("Nothing was recorded");
        forget();
        clip = {files, seconds, saved: false};
        window.addEventListener("beforeunload", warn);
        paint();
        preview();
    }
    function reset() {
        stream?.getTracks().forEach((track) => track.stop());
        stream = media = null;
        parts = [];
        probe.srcObject = null;
        layer.classList.remove("live");
        state = "idle";
        clearInterval(clock);
        pill.hidden = count.hidden = true;
        showTouches(showing);
        window.removeEventListener("beforeunload", warn);
        paint();
    }
    function warn(e) {
        if (state === "recording" || (clip && !clip.saved)) e.preventDefault();
    }

    // ================= preview =================
    function forget() {
        clip?.files.forEach((file) => URL.revokeObjectURL(file.url));
        clip = null;
        window.removeEventListener("beforeunload", warn);
        paint();
    }
    function preview() {
        if (!clip) return;
        const current = clip,
            video = h("video", "recVideo"),
            info = h("small", "czHint"),
            buttons = h("div", "czUse"),
            remove = h("button", "czButton danger", "Delete"),
            download = h("button", "czButton primary", "Download");
        Object.assign(video, {controls: true, playsInline: true, loop: true, preload: "auto"});
        // Some browsers do not write the length into the file; a jump to the end makes them find it.
        video.onloadedmetadata = () => {
            if (video.duration !== Infinity) return;
            video.ontimeupdate = () => {
                video.ontimeupdate = null;
                video.currentTime = 0;
            };
            video.currentTime = 1e7;
        };
        const {files} = current,
            size = files.reduce((sum, file) => sum + file.blob.size, 0);
        let file = files[0];
        video.src = file.url;
        info.textContent = `${file.name} · ${time(current.seconds)} · ${(size / 1e6).toFixed(1)} MB`;
        const tabs = files.length > 1 && [choice("czSegment", "Part", files.map((f, i) => [i, "Part " + (i + 1)]), () => files.indexOf(file), (i) => ((file = files[i]), (video.src = file.url), window.dispatchEvent(new Event("os:customize")))), h("small", "czHint", "The size of the picture has changed while recording, so there is a file for each size.")];
        buttons.append(remove, download);
        const box = h("div", "czCard");
        box.append(video, buttons, info, ...(tabs || []));
        const sheet = Layers.sheet("Screen recording", box);
        remove.onclick = () => {
            forget();
            Layers.hide(sheet);
            tb_system("Recording deleted");
        };
        download.onclick = () => {
            files.forEach(({url, name}, i) =>
                setTimeout(() => {
                    const link = h("a");
                    link.href = url;
                    link.download = name;
                    link.click();
                }, i * 400)
            );
            current.saved = true;
            tb_system("Saved to your downloads");
        };
        // Closed in another way: the video stays available in Settings.
        new MutationObserver((_, observer) => {
            if (sheet.classList.contains("on")) return;
            observer.disconnect();
            video.pause();
            if (clip === current && !current.saved) tb_system("The video is kept in Settings → Screen recording", 3000);
        }).observe(sheet, {attributes: true, attributeFilter: ["class"]});
    }

    // ================= dialogs =================
    function confirmWholeTab() {
        return new Promise((resolve) => {
            OS.closeOverlay();
            const box = h("div", "czCard", "<p>This browser cannot record only the phone, so the whole tab will be in the video. Chrome and Edge on a computer can crop it.</p>"),
                go = h("button", "czButton primary", "Record the whole tab");
            let answer = false;
            box.append(go);
            const sheet = Layers.sheet("The whole tab will be recorded", box);
            go.onclick = () => {
                answer = true;
                resolve(true); // still inside the click, the browser needs it
                Layers.hide(sheet);
            };
            new MutationObserver((_, observer) => {
                if (sheet.classList.contains("on")) return;
                observer.disconnect();
                if (!answer) resolve(false);
            }).observe(sheet, {attributes: true, attributeFilter: ["class"]});
        });
    }
    function offerSystemRecorder() {
        if (showing) return present(false);
        OS.closeOverlay();
        const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1),
            android = /Android/.test(navigator.userAgent),
            steps = apple
                ? ["Swipe down from the top right corner of your iPhone or iPad.", "Tap the round record button and wait for 3 seconds.", "Return here and show what you want."]
                : android
                  ? ["Swipe down from the top of your phone twice.", "Tap <b>Screen record</b> and start it.", "Return here and show what you want."]
                  : ["Start the screen recorder of your system: <b>Win + G</b> on Windows, <b>⌘ ⇧ 5</b> on a Mac.", "Return here and show what you want."];
        const box = h("div", "czCard", `<p>Use the screen recorder of your device: it is smooth and has sound. OriginWEB will show your touches and hide everything around the phone.</p><ol>${steps.map((step) => `<li>${step}</li>`).join("")}</ol>`),
            go = h("button", "czButton primary", "Get ready");
        box.append(toggle("Show touches", "recTouches"), go, h("small", "czHint", "To finish, tap the recording tile in the Control Center again."));
        const sheet = Layers.sheet("Screen recording", box);
        go.onclick = () => {
            Layers.hide(sheet);
            present(true);
        };
    }
    /** Clean picture for an external recorder: touches on, everything around the phone hidden. */
    function present(value) {
        showing = value;
        document.body.classList.toggle("presenting", value);
        showTouches(value && get().recTouches);
        if (value) document.documentElement.requestFullscreen?.({navigationUI: "hide"}).catch(() => {});
        else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        tb_system(value ? "Ready: start your screen recorder" : "Recording mode is off");
        paint();
    }

    // ================= touches =================
    const points = new Map(); // finger → {el, x, y, frame offset}
    let listening = false;
    const TOUCH = ["touchstart", "touchmove", "touchend", "touchcancel"],
        MOUSE = ["pointerdown", "pointermove", "pointerup", "pointercancel"],
        OPTIONS = {capture: true, passive: true};
    function down(id, x, y, frame) {
        up(id);
        let shift = [0, 0, 1];
        if (frame) {
            const r = frame.getBoundingClientRect();
            shift = [r.left, r.top, r.width / frame.offsetWidth || 1];
        }
        const el = h("i", "recTouch", "<b></b>");
        touches.append(el);
        const point = {el, shift, x: 0, y: 0};
        points.set(id, point);
        move(id, x, y);
        point.tx = point.x;
        point.ty = point.y;
        // The outer element moves and the inner one changes its size, so the two never mix.
        el.firstChild.animate([{scale: 0.4, opacity: 0}, {scale: 1, opacity: 1}], {duration: 110, easing: "ease-out"});
    }
    function move(id, x, y) {
        const point = points.get(id);
        if (!point) return;
        const [left, top, zoom] = point.shift;
        point.x = left + x * zoom;
        point.y = top + y * zoom;
        point.el.style.transform = `translate(${point.x}px, ${point.y}px)`;
        if (point.tx === undefined || Math.hypot(point.x - point.tx, point.y - point.ty) < 16) return;
        // a short trail behind a swipe
        const dot = h("i", "recTouch trail", "<b></b>");
        dot.style.transform = point.el.style.transform;
        point.tx = point.x;
        point.ty = point.y;
        touches.prepend(dot);
        dot.firstChild.animate([{opacity: 0.55, scale: 0.75}, {opacity: 0, scale: 0.2}], {duration: 320, easing: "ease-out"}).onfinish = () => dot.remove();
    }
    function up(id) {
        const point = points.get(id);
        if (!point) return;
        points.delete(id);
        point.el.firstChild.animate([{opacity: 1, scale: 1}, {opacity: 0, scale: 1.5}], {duration: 260, easing: "ease-out", fill: "forwards"}).onfinish = () => point.el.remove();
    }
    function onTouch(e) {
        const frame = this === window ? null : this.frameElement;
        for (const t of e.changedTouches) {
            const id = "t" + t.identifier;
            if (e.type === "touchstart") down(id, t.clientX, t.clientY, frame);
            else if (e.type === "touchmove") move(id, t.clientX, t.clientY);
            else up(id);
        }
    }
    function onMouse(e) {
        if (e.pointerType === "touch") return; // fingers: see onTouch, it goes on while the page scrolls
        const frame = this === window ? null : this.frameElement;
        if (e.type === "pointerdown") down("m", e.clientX, e.clientY, frame);
        else if (e.type === "pointermove") {
            // the finger may leave the app it has started in
            const point = points.get("m");
            if (!point) return;
            if (!e.buttons) return up("m");
            move("m", e.clientX, e.clientY);
        } else up("m");
    }
    function bind(win, value) {
        const action = value ? "addEventListener" : "removeEventListener";
        try {
            for (const type of TOUCH) win[action](type, onTouch, OPTIONS);
            for (const type of MOUSE) win[action](type, onMouse, OPTIONS);
        } catch {
            // a page of another site inside the browser app: its touches cannot be seen
        }
    }
    const bindFrame = (e) => e.target.tagName === "IFRAME" && bind(e.target.contentWindow, true);
    function showTouches(value) {
        if (value === listening) return;
        listening = value;
        bind(window, value);
        for (const frame of phone.querySelectorAll("iframe")) bind(frame.contentWindow, value);
        phone[value ? "addEventListener" : "removeEventListener"]("load", bindFrame, true); // apps opened later
        for (const id of [...points.keys()]) up(id);
    }
    window.addEventListener("os:customize", () => {
        if (state === "recording" || showing) showTouches(get().recTouches);
    });

    // ================= Control Center tile =================
    const isTile = (el) => el?.getAttribute("name") === "screenRecord";
    function paint() {
        const busy = state === "recording" || state === "countdown" || showing;
        for (const tile of gridCC.children) if (isTile(tile)) tile.classList.toggle("active", busy);
        window.dispatchEvent(new Event("os:recorder"));
    }
    controlCenter.addEventListener("click", (e) => {
        const tile = e.target.closest(".grid-cc.main > .item");
        if (!isTile(tile) || controlCenter.classList.contains("editing") || Date.now() < ccSuppressClickUntil) return;
        if (state === "recording") {
            OS.closeOverlay();
            stop();
        } else if (state !== "idle") cancelled = true;
        else start();
    });
    /** Layouts saved before this feature get the tile once, in the first free cell. Called by init.js. */
    function addTile() {
        if (localStorage.getItem("ccRecordTile")) return paint();
        localStorage.setItem("ccRecordTile", "1");
        if ([...gridCC.children].some(isTile)) return;
        for (let row = 1; row <= 8; row++)
            for (let col = 1; col <= 4; col++) {
                if (!ccIsAreaFree(row, col, 1, 1, null)) continue;
                const tile = ControlGlass.make("screenRecord", "1x1");
                tile.style.gridArea = `${row} / ${col} / ${row + 1} / ${col + 1}`;
                gridCC.append(tile);
                if (localStorage.getItem("ccLayout_v1") !== null) saveCCLayout();
                return;
            }
    }

    // ================= settings =================
    Customize.page({
        id: "app_SettingsAppRecorder",
        title: "Screen recording",
        hint: "quality &#x2022; area &#x2022; touches &#x2022; sound",
        icon: "M4 5h11a2 2 0 0 1 2 2v2.500l4-2.500v10l-4-2.500V17a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7c0-1.100.9-2 2-2Zm5.500 3.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7Z",
        after: "app_SettingsAppControlCenter",
        build() {
            const go = h("button", "czButton primary"),
                last = h("button", "czButton", "Open the last recording"),
                note = h("small", "czHint");
            go.onclick = () => (state === "recording" ? stop() : start());
            last.onclick = preview;
            const refresh = () => {
                go.textContent = state === "recording" ? "Stop recording" : showing ? "Leave recording mode" : "Start recording";
                last.hidden = !clip;
            };
            window.addEventListener("os:recorder", refresh);
            refresh();
            const formats = [["auto", "Auto"]];
            if (typeOf("mp4")) formats.push(["mp4", "MP4"]);
            if (typeOf("webm")) formats.push(["webm", "WebM"]);
            note.textContent = canCapture
                ? `This browser records ${typeOf("mp4") ? "MP4" : "WebM"}${canCrop ? "" : " and cannot crop the video to the phone"}. Auto prefers MP4.`
                : "This browser cannot record the screen itself. Start shows how to use the recorder of your device.";
            const parts = [card("Recording", go, last, note)];
            if (canCapture)
                parts.push(
                    card("Area", choice("czSegment", "Area", [["screen", "Screen"], ["frame", "With frame"], ["tab", "Whole tab"]], () => get().recArea, (recArea) => set({recArea}))),
                    card(
                        "Quality",
                        slider("Bitrate", [2, 20, 1], () => get().recBitrate, (recBitrate) => set({recBitrate}), (v) => v + " Mbit/s"),
                        choice("czSegment", "Frames per second", [[60, "60 fps"], [30, "30 fps"]], () => get().recFps, (recFps) => set({recFps})),
                        choice("czSegment", "Format", formats, () => get().recFormat, (recFormat) => set({recFormat})),
                        toggle("Extra sharp", "recSharp", "Double resolution on ordinary monitors, for fast computers")
                    ),
                    card("Countdown", choice("czSegment", "Countdown", [[0, "Off"], [3, "3 s"], [5, "5 s"], [10, "10 s"]], () => get().recCountdown, (recCountdown) => set({recCountdown}))),
                    card("Picture and sound", toggle("Show touches", "recTouches", "Circles under your finger or mouse"), toggle("Sound of the tab", "recSound", "Tick “Share tab audio” in the browser dialog"))
                );
            else parts.push(card("Picture", toggle("Show touches", "recTouches", "Circles under your finger")));
            return parts;
        },
    });

    return {start, stop, addTile, get state() { return state; }};
})());
