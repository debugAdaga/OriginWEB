// "iOS 27" animation style: the app window is a full-size layer that a spring moves with `transform`.
// The side next to the icon runs on its own spring, which bends the window into a soft genie shape
// (a perspective matrix); `clip-path` only rounds the corners and crops the content near the icon.
// Every window has its own state, so an animation can be caught or turned around at any moment.
// animation.js calls these functions; with the other styles they do nothing and return false.
const Genie = (window.Genie = (() => {
    const DAMPING = 0.84; // a barely visible bounce
    const OPEN = 14.5,
        CLOSE = 13.5,
        HOLD = 55; // stiffness (rad/s): opening, closing, following the finger
    const DROP = 0.07; // how much the home screen shrinks
    const windows = new Map(); // app element → state
    const on = () => phone.dataset.motion === "ios";
    const mix = (a, b, t) => a + (b - a) * t;
    const smooth = (from, to, x) => {
        const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
        return t * t * (3 - 2 * t);
    };
    let frame = 0,
        last = 0,
        backScale = 1,
        origin = null; // {id, rect}: a button elsewhere that the next window grows from

    // ================= measuring (once per animation, never per frame) =================
    /** Position inside the phone, as if the home screen was not shrunk at the moment. */
    function place(el, scaled = true) {
        const box = allApp.getBoundingClientRect(),
            zoom = box.width / allApp.offsetWidth || 1,
            r = el.getBoundingClientRect(),
            k = scaled ? backScale : 1,
            W = allApp.offsetWidth,
            H = allApp.offsetHeight;
        return {
            x: W / 2 + ((r.left + r.width / 2 - box.left) / zoom - W / 2) / k,
            y: H / 2 + ((r.top + r.height / 2 - box.top) / zoom - H / 2) / k,
            w: r.width / zoom / k,
            h: r.height / zoom / k,
        };
    }
    function target(icon) {
        const page = icon.closest(".appScreen");
        // The window hides the home screen, so its page can be changed without anybody noticing.
        if (page && page !== currentAppScreen) scrollAppScreen.scrollTo({left: page.offsetLeft - (scrollAppScreen.clientWidth - page.offsetWidth) / 2, behavior: "instant"});
        const hidden = getComputedStyle(icon).visibility === "hidden", // does not fit into the small folder
            el = hidden ? icon.closest(".folder") : icon,
            rect = place(el),
            radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
        return {...rect, r: Math.min((radius * rect.w) / (el.offsetWidth || rect.w), rect.w / 2, rect.h / 2)};
    }
    /** A copy of the icon that covers the window while it is small. */
    function cover(icon) {
        const el = document.createElement("div"),
            wasHidden = icon.classList.contains(HIDDEN_CLASS);
        icon.classList.remove(HIDDEN_CLASS);
        const cs = getComputedStyle(icon);
        el.className = "genieIcon";
        el.style.background = cs.background;
        for (const child of icon.querySelectorAll(":scope > .liveWidget, :scope > .dynamicIcon")) el.append(child.cloneNode(true));
        icon.classList.toggle(HIDDEN_CLASS, wasHidden);
        return el;
    }

    // ================= state =================
    const CHANNELS = ["x", "y", "w", "h", "n"]; // centre, size, width of the side next to the icon
    function create(app, icon, from) {
        const W = allApp.offsetWidth,
            H = allApp.offsetHeight,
            home = target(icon),
            state = {app, icon, home, W, H, R: parseFloat(getComputedStyle(phone).borderTopLeftRadius) || 0, display: getAppDisplay(app), pos: {}, speed: {}, goal: {}, mode: "", done: null, samples: []};
        from ??= home;
        for (const key of CHANNELS) (state.pos[key] = key === "n" ? from.w : from[key]), (state.speed[key] = 0);
        state.icons = cover(icon);
        state.icons.style.width = home.w + "px";
        state.icons.style.height = home.h + "px";
        state.shadow = document.createElement("div");
        state.shadow.className = "genieShadow";
        app.before(state.shadow);
        app.append(state.icons);
        app.classList.add("genieRun");
        phone.classList.add("genieBusy");
        windows.set(app, state);
        return state;
    }
    const full = (s) => ({x: s.W / 2, y: s.H / 2, w: s.W, h: s.H, n: s.W});
    function send(state, mode) {
        state.mode = mode;
        state.goal = mode === "open" ? full(state) : {...state.home, n: state.home.w};
        state.app.classList.toggle("genieClosing", mode === "close");
        run();
    }
    function run() {
        if (frame) return;
        last = performance.now();
        frame = requestAnimationFrame(tick);
    }
    const progress = (s) => (s.pos.w - s.home.w) / Math.max(1, s.W - s.home.w);

    // ================= every frame: numbers in, styles out =================
    function step(state, time) {
        const factor = state.mode === "drag" ? 1 : Math.max(0.2, speed),
            base = (state.mode === "drag" ? HOLD : state.mode === "open" ? OPEN : CLOSE) / factor,
            damping = state.mode === "drag" ? 1 : DAMPING,
            count = Math.max(1, Math.ceil(time / 0.004)),
            dt = time / count;
        let moving = false;
        for (const key of CHANNELS) {
            // the side next to the icon is late when opening and leads when closing
            const w = key !== "n" ? base : state.mode === "open" ? base * 0.8 : state.mode === "close" ? base * 1.3 : base;
            for (let i = 0; i < count; i++) {
                state.speed[key] += (w * w * (state.goal[key] - state.pos[key]) - 2 * damping * w * state.speed[key]) * dt;
                state.pos[key] += state.speed[key] * dt;
            }
            if (Math.abs(state.goal[key] - state.pos[key]) > 0.4 || Math.abs(state.speed[key]) > 16) moving = true;
        }
        return moving;
    }
    function draw(state) {
        const {pos, home, W, H} = state,
            w = Math.max(6, pos.w),
            h = Math.max(6, pos.h),
            p = progress(state),
            t = Math.min(1, Math.max(0, p)),
            near = Math.min(w * 1.03, Math.max(w * 0.76, pos.n)),
            below = home.y > H / 2,
            top = below ? w : near,
            bottom = below ? near : w,
            V = Math.min(H, (h * W) / w), // visible height of the content
            bend = top / bottom - 1, // 1 + bend = perspective divisor at the lower side
            k = bend / V,
            sx = top / W,
            sy = (h * (1 + bend)) / V,
            left = pos.x,
            up = pos.y - h / 2,
            radius = mix(home.r, state.R, t);
        state.app.style.transform = `matrix3d(${sx},0,0,0,${left * k},${sy + up * k},0,${k},0,0,1,0,${left - (sx * W) / 2},${up},0,1)`;
        state.app.style.clipPath = `inset(0 0 ${H - V}px 0 round ${(radius * W) / w}px / ${(radius * V) / h}px)`;
        state.icons.style.transform = `scale(${W / home.w}, ${V / home.h})`;
        state.icons.style.opacity = 1 - smooth(0.05, 0.24, p);
        state.display.style.opacity = smooth(0, 0.14, p);
        state.shadow.style.transform = `translate(${left - w / 2}px, ${up}px) scale(${w / W}, ${h / H})`;
        state.shadow.style.opacity = smooth(0, 0.35, p) * (1 - smooth(0.8, 1, p));
    }
    /** Home screen behind the windows: only scale and the opacity of a constant blur change. */
    function back(p) {
        backScale = 1 - DROP * Math.min(1, Math.max(0, p));
        const H = allApp.offsetHeight;
        for (const el of [scrollAppScreen, favApp]) {
            if (el === favApp) el.style.transformOrigin = `50% ${H / 2 - favTop}px`;
            el.style.transform = `scale(${backScale})`;
        }
        blurAllApp.style.opacity = Math.min(1, Math.max(0, p));
    }
    let favTop = 0;
    function tick(now) {
        const time = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
        last = now;
        let shown = currentOpeningElApp && !windows.has(currentOpeningElApp) ? 1 : 0;
        const finished = [];
        for (const state of windows.values()) {
            const moving = step(state, time);
            draw(state);
            shown = Math.max(shown, progress(state));
            if (!moving && state.mode !== "drag") finished.push(state);
        }
        back(shown);
        for (const state of finished) finish(state);
        frame = windows.size ? requestAnimationFrame(tick) : 0;
        if (!frame) clean();
    }
    function finish(state) {
        const {done} = state;
        remove(state);
        done?.();
    }
    function remove(state) {
        windows.delete(state.app);
        state.icons.remove();
        state.shadow.remove();
        state.app.classList.remove("genieRun", "genieClosing");
        state.app.style.transform = state.app.style.clipPath = state.display.style.opacity = "";
    }
    /** Nothing moves any more: the classes of the launcher describe the picture from here on. */
    function clean() {
        for (const el of [scrollAppScreen, favApp]) el.style.transform = el.style.transformOrigin = "";
        blurAllApp.style.opacity = "";
        backScale = 1;
        phone.classList.remove("genieBusy");
    }
    const prepare = () => windows.size || (favTop = favApp.offsetTop);

    // ================= called by the launcher =================
    /** A window starts to open. Returns false when another style is chosen. */
    function open(app, icon) {
        if (!on()) return false;
        prepare();
        let state = windows.get(app);
        if (!state) {
            const from = origin?.id === app.id ? origin.rect : null;
            state = create(app, icon, from);
            draw(state);
        }
        origin = null;
        state.done = null;
        send(state, "open");
        return true;
    }
    /** A window that is still closing gets another task: it goes on to full size from where it is. */
    function keep(app) {
        const state = windows.get(app);
        if (!state) return;
        state.done = null;
        send(state, "open");
    }
    function close(app, icon, done) {
        if (!on()) return false;
        prepare();
        const state = windows.get(app) || create(app, icon, {x: allApp.offsetWidth / 2, y: allApp.offsetHeight / 2, w: allApp.offsetWidth, h: allApp.offsetHeight});
        state.home = target(icon);
        const v = state.mode === "drag" && velocity(state);
        if (v) {
            state.speed.x = v.x;
            state.speed.y = v.y;
        }
        state.done = done;
        send(state, "close");
        draw(state);
        return true;
    }
    /** The finger on the navigation bar has moved by (x, up). */
    function drag(app, icon, up, x) {
        if (!on()) return false;
        prepare();
        const state = windows.get(app) || create(app, icon, {x: allApp.offsetWidth / 2, y: allApp.offsetHeight / 2, w: allApp.offsetWidth, h: allApp.offsetHeight}),
            {W, H} = state,
            lift = Math.max(up, 0),
            size = Math.max(0.36, 1 - (lift / H) * 0.92),
            h = H * size,
            w = W * size;
        state.samples.push([performance.now(), x, up]);
        if (state.samples.length > 8) state.samples.shift();
        state.mode = "drag";
        state.goal = {x: W / 2 + x * mix(0.35, 1, smooth(0, 90, lift)), y: H - lift * 0.86 - h / 2, w, h, n: w};
        run();
        return true;
    }
    /** px/s of the finger during the last moments before the release. */
    function velocity(state) {
        const now = performance.now(),
            list = state.samples.filter(([time]) => now - time < 90);
        state.samples = [];
        if (list.length < 2) return {x: 0, y: 0};
        const [t0, x0, y0] = list[0],
            [t1, x1, y1] = list.at(-1),
            dt = Math.max(8, t1 - t0) / 1000,
            limit = (v) => Math.max(-3500, Math.min(3500, v));
        return {x: limit((x1 - x0) / dt), y: limit((y0 - y1) / dt)};
    }
    /** Released too early to close: the window returns to full size. */
    function release(app) {
        if (!on()) return false;
        const state = windows.get(app);
        if (state?.mode === "drag") {
            state.samples = [];
            send(state, "open");
        }
        return true;
    }
    /** Another animation takes the window over; returns the transform it has at the moment. */
    function cancel(app) {
        const state = windows.get(app);
        if (!state) return "";
        const now = state.app.style.transform;
        remove(state);
        return now;
    }
    /** Continues from the place where the window is now, e.g. from a card of the recent apps. */
    function adopt(app) {
        if (!on() || windows.has(app)) return;
        prepare();
        const icon = document.querySelector(`.iconApp[data-app="${app.id}"]`);
        if (icon) send(create(app, icon, place(app, false)), "open");
    }
    /** The next window of this app grows from `el` (a button in a folder or in the app library). */
    function from(id, el) {
        if (on() && el?.offsetWidth) origin = {id, rect: place(el, false)};
        setTimeout(() => (origin = null), 100);
    }

    // A closing window can be tapped: it opens again.
    allApp.addEventListener(
        "pointerdown",
        (e) => {
            const app = e.target.closest?.(".app.genieClosing"),
                state = app && windows.get(app);
            if (!state || currentOpeningElApp) return;
            e.stopPropagation();
            e.preventDefault();
            openApp(state.icon);
        },
        true
    );
    // The style was changed in the middle of an animation.
    window.addEventListener("os:customize", () => {
        if (on()) return;
        for (const state of [...windows.values()]) finish(state);
    });

    return {on, open, keep, close, drag, release, cancel, adopt, from};
})());
