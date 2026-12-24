// Live wallpapers (particles on a canvas behind the icons) and effects under the finger.
// The drawing stops whenever the wallpaper cannot be seen, so it costs nothing inside apps.
const Effects = (window.Effects = (() => {
    const {get, live, h} = Customize;
    const KINDS = [
        ["none", "Off"],
        ["snow", "Snow"],
        ["rain", "Rain"],
        ["stars", "Stars"],
        ["fireflies", "Fireflies"],
        ["bubbles", "Bubbles"],
        ["petals", "Petals"],
        ["leaves", "Leaves"],
        ["hearts", "Hearts"],
        ["confetti", "Confetti"],
        ["aurora", "Aurora"],
        ["matrix", "Matrix"],
    ];
    const between = (a, b) => a + Math.random() * (b - a),
        pick = (list) => list[Math.floor(Math.random() * list.length)];
    const accent = () => get().accent || "#ff5064";

    // Every particle is a small picture drawn once, moving it is cheap.
    const sprites = new Map();
    function sprite(key, size, draw) {
        if (sprites.has(key)) return sprites.get(key);
        const canvas = Object.assign(document.createElement("canvas"), {width: size, height: size}),
            g = canvas.getContext("2d");
        g.translate(size / 2, size / 2);
        draw(g, size / 2);
        sprites.set(key, canvas);
        return canvas;
    }
    const glow = (color) =>
        sprite("glow" + color, 64, (g, r) => {
            const fill = g.createRadialGradient(0, 0, 0, 0, 0, r);
            fill.addColorStop(0, "#fff");
            fill.addColorStop(0.18, color);
            fill.addColorStop(1, color + "00");
            g.fillStyle = fill;
            g.fillRect(-r, -r, r * 2, r * 2);
        });
    const cloud = (color) =>
        sprite("cloud" + color, 256, (g, r) => {
            const fill = g.createRadialGradient(0, 0, 0, 0, 0, r);
            fill.addColorStop(0, color + "aa");
            fill.addColorStop(1, color + "00");
            g.fillStyle = fill;
            g.fillRect(-r, -r, r * 2, r * 2);
        });
    const shape = (key, color, path) =>
        sprite(key + color, 48, (g) => {
            g.fillStyle = color;
            g.fill(new Path2D(path));
        });
    const HEART = "M0 17C-26-2-17-19-8-19-3-19 0-14 0-11 0-14 3-19 8-19 17-19 26-2 0 17Z",
        PETAL = "M0 20C-14 8-13-10-4-20L0-15 4-20C13-10 14 8 0 20Z",
        LEAF = "M0 22C-18 10-14-12 0-22 14-12 18 10 0 22Z";
    const flake = () =>
        sprite("flake", 32, (g, r) => {
            const fill = g.createRadialGradient(0, 0, 0, 0, 0, r);
            fill.addColorStop(0, "#fff");
            fill.addColorStop(0.45, "rgba(255,255,255,.85)");
            fill.addColorStop(1, "rgba(255,255,255,0)");
            g.fillStyle = fill;
            g.fillRect(-r, -r, r * 2, r * 2);
        });
    const bubble = () =>
        sprite("bubble", 96, (g, r) => {
            const fill = g.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 0.95);
            fill.addColorStop(0, "rgba(255,255,255,.35)");
            fill.addColorStop(0.6, "rgba(255,255,255,.05)");
            fill.addColorStop(0.93, "rgba(200,235,255,.4)");
            fill.addColorStop(1, "rgba(255,255,255,0)");
            g.fillStyle = fill;
            g.beginPath();
            g.arc(0, 0, r * 0.95, 0, 7);
            g.fill();
            g.fillStyle = "rgba(255,255,255,.8)";
            g.beginPath();
            g.ellipse(-r * 0.4, -r * 0.45, r * 0.15, r * 0.09, -0.7, 0, 7);
            g.fill();
        });

    // How particles appear: size, speed (pixels per second), rotation. `up`: they rise.
    const falling = (image, size, vy, sway, spin = 0) => (p) => Object.assign(p, {image: image(), size: between(...size), vy: between(...vy), sway: between(0, sway), spin: between(-spin, spin), alpha: between(0.55, 1)});
    const MAKE = {
        snow: falling(flake, [4, 13], [18, 55], 16),
        petals: falling(() => shape("petal", pick(["#ffc4dd", "#ff9fc6", "#ffdcea"]), PETAL), [9, 19], [22, 50], 34, 1.6),
        leaves: falling(() => shape("leaf", pick(["#e0a03a", "#c8642c", "#8fae4a", "#f0c65a"]), LEAF), [11, 22], [26, 58], 40, 1.8),
        confetti: falling(() => shape("paper", pick(["#ff5a7a", "#ffc93c", "#3ddc97", "#4d9dff", "#b26bff"]), "M-9-16H9V16H-9Z"), [6, 12], [40, 95], 20, 5),
        hearts: (p) => falling(() => shape("heart", pick(["#ff5a8a", "#ff8fb1", "#ff3d6e"]), HEART), [9, 22], [-52, -20], 22, 0.4)(p),
        bubbles: falling(bubble, [8, 40], [-48, -14], 18),
        rain: (p) => Object.assign(p, {vy: between(430, 760), length: between(9, 22), alpha: between(0.2, 0.55)}),
        stars: (p) => Object.assign(p, {image: glow(pick(["#cfe0ff", "#fff2c9", "#e2ccff"])), size: between(3, 13), beat: between(0.5, 2.2), alpha: 1}),
        fireflies: (p) => Object.assign(p, {image: glow(pick(["#ffe27a", "#d5ff7a"])), size: between(9, 24), beat: between(0.6, 1.8), wander: between(9, 26), alpha: 1}),
        aurora: (p) => Object.assign(p, {image: cloud(pick([accent(), "#41f0b5", "#5b8cff", "#c05cff"])), size: between(190, 330), beat: between(0.12, 0.3), wander: between(40, 80), alpha: 0.5}),
        matrix: (p) => Object.assign(p, {vy: between(70, 170), text: Array.from({length: 12}, () => pick([..."アイウエオカキクケコサシスセソ0123456789"])), alpha: between(0.35, 1)}),
    };
    const SHARE = {rain: 1.6, stars: 1.5, fireflies: 0.5, bubbles: 0.45, hearts: 0.45, petals: 0.5, leaves: 0.45, aurora: 0.1, matrix: 0.4};

    /** Runs the chosen effect inside `host`; `visible()` tells whether drawing makes sense now. */
    function create(host, visible) {
        const canvas = h("canvas", "liveCanvas"),
            g = canvas.getContext("2d");
        canvas.setAttribute("aria-hidden", "true");
        host.append(canvas);
        let kind = "none",
            list = [],
            W = 0,
            H = 0,
            frame = 0,
            last = 0,
            slow = 0;
        function reset(p, anywhere) {
            p.t = between(0, 100);
            p.angle = between(0, 6);
            p.x = between(0, W);
            MAKE[kind](p);
            const margin = p.size || p.length || 0;
            p.y = anywhere || !p.vy ? between(0, H) : p.vy > 0 ? -margin : H + margin;
            return p;
        }
        function fit() {
            const cfg = get(),
                ratio = Math.min(2, devicePixelRatio || 1);
            if (host.clientWidth !== W || host.clientHeight !== H || cfg.live !== kind) list = [];
            W = host.clientWidth;
            H = host.clientHeight;
            kind = MAKE[cfg.live] ? cfg.live : "none";
            const width = Math.round(W * ratio),
                height = Math.round(H * ratio);
            if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, {width, height});
            g.setTransform(ratio, 0, 0, ratio, 0, 0);
            if (kind === "none" || !W) return (list = []);
            const amount = Math.max(kind === "aurora" ? 3 : 1, Math.round((cfg.liveCount * (SHARE[kind] || 1) * W * H) / 172000));
            while (list.length < amount) list.push(reset({}, true));
            list.length = amount;
        }
        function draw(now) {
            frame = 0;
            if (!canvas.isConnected) return;
            if (kind === "none" || !visible()) {
                g.clearRect(0, 0, W, H);
                if (kind !== "none") slow = setTimeout(wake, 300); // look again a little later
                return;
            }
            const dt = Math.min(0.05, (now - last) / 1000) * get().liveSpeed;
            last = now;
            g.clearRect(0, 0, W, H);
            if (kind === "matrix") g.font = "600 11px ui-monospace, monospace";
            if (kind === "rain") {
                g.strokeStyle = "#dcecff";
                g.lineWidth = 1.1;
            }
            for (const p of list) {
                p.t += dt;
                if (p.vy) p.y += p.vy * dt;
                p.angle += (p.spin || 0) * dt;
                const margin = p.text ? 160 : p.size || p.length;
                if (p.vy > 0 ? p.y > H + margin : p.vy < 0 && p.y < -margin) reset(p, false);
                let {x, y, alpha} = p;
                if (p.sway) x += Math.sin(p.t * 1.1) * p.sway;
                if (p.wander) {
                    x += Math.sin(p.t * 0.5) * p.wander + Math.sin(p.t * 0.23) * p.wander;
                    y += Math.cos(p.t * 0.37) * p.wander;
                }
                if (p.beat) alpha *= 0.55 + 0.45 * Math.sin(p.t * p.beat * 2);
                g.globalAlpha = Math.max(0, alpha);
                if (p.image) {
                    if (p.spin) {
                        g.save();
                        g.translate(x, y);
                        g.rotate(p.angle);
                        g.scale(Math.cos(p.t * 1.7) * 0.4 + 0.6, 1); // turning over in the air
                        g.drawImage(p.image, -p.size / 2, -p.size / 2, p.size, p.size);
                        g.restore();
                    } else g.drawImage(p.image, x - p.size / 2, y - p.size / 2, p.size, p.size);
                } else if (p.length) {
                    g.beginPath();
                    g.moveTo(x, y);
                    g.lineTo(x - p.length * 0.12, y + p.length);
                    g.stroke();
                } else if (p.text) {
                    p.text.forEach((char, i) => {
                        g.globalAlpha = p.alpha * (1 - i / 12);
                        g.fillStyle = i ? "#3dff8b" : "#e9fff2";
                        g.fillText(char, x, y - i * 12);
                    });
                }
            }
            g.globalAlpha = 1;
            frame = requestAnimationFrame(draw);
        }
        function wake() {
            clearTimeout(slow);
            if (frame || kind === "none") return;
            last = performance.now();
            frame = requestAnimationFrame(draw);
        }
        live(canvas, () => {
            fit();
            if (kind === "none") g.clearRect(0, 0, W, H);
            wake();
        });
        new ResizeObserver(() => {
            fit();
            wake();
        }).observe(host);
        return canvas;
    }

    const busy = () => document.hidden || !isOn || phone.classList.contains("lowPower") || (phone.classList.contains("layered") && !document.querySelector("#studio.on")) || controlCenter.classList.contains("open") || !!document.getElementById("setup");
    create(wallpaperHome, () => !busy() && !isLock && !currentOpeningElApp);
    const lockPaper = document.getElementById("wallpaperLock"),
        lockHost = h("div", "lockLive");
    lockPaper.after(lockHost);
    create(lockHost, () => !busy() && isLock && get().liveLock);

    // ================= under the finger =================
    const TOUCH = [["none", "Off"], ["ripple", "Ripple"], ["sparks", "Sparks"], ["hearts", "Hearts"], ["stars", "Stars"]];
    const layer = h("div", "touchFx");
    phone.append(layer);
    phone.addEventListener(
        "pointerdown",
        (e) => {
            const kind = get().touchFx;
            if (kind === "none" || !e.isPrimary || phone.classList.contains("lowPower")) return;
            const box = phone.getBoundingClientRect(),
                zoom = box.width / phone.offsetWidth || 1;
            const add = (className, html, frames, duration) => {
                const el = h("i", className, html);
                el.style.left = (e.clientX - box.left) / zoom + "px";
                el.style.top = (e.clientY - box.top) / zoom + "px";
                layer.append(el);
                el.animate(frames, {duration, easing: "cubic-bezier(.15,.7,.3,1)", fill: "forwards"}).onfinish = () => el.remove();
            };
            if (kind === "ripple") return add("ring", "", [{scale: 0.1, opacity: 0.9}, {scale: 1, opacity: 0}], 620);
            const count = kind === "sparks" ? 12 : 7;
            for (let i = 0; i < count; i++) {
                const angle = (i / count) * Math.PI * 2 + between(-0.3, 0.3),
                    far = between(26, 62);
                add(kind, kind === "hearts" ? "♥" : kind === "stars" ? "★" : "", [{translate: "0 0", scale: 1, opacity: 1}, {translate: `${Math.cos(angle) * far}px ${Math.sin(angle) * far + (kind === "sparks" ? 0 : -18)}px`, scale: 0.2, opacity: 0}], between(480, 820));
            }
        },
        true
    );

    return {KINDS, TOUCH, create};
})());
