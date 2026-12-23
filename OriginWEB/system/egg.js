// Easter egg: tap the big "OriginOS 6" picture in Settings → About → About this version.
// The figure is made of drops: touch to push them, hold to pull them in, tap for the next shape.
(() => {
    const SHAPES = ["6", "OS", "♥", "vivo", "∞", ":)"];
    const COUNT = 1500;
    const el = Layers.panel("egg");
    el.innerHTML = '<canvas></canvas><p></p><button type="button" class="closeEgg liquid" aria-label="Close">✕</button>';
    const canvas = el.firstChild,
        text = el.querySelector("p"),
        g = canvas.getContext("2d");
    let W, H, scale, drops, bubbles, frame = 0, shape = 0, taps = 0, hue = 200;
    let finger = null; // {x, y, since}

    function targets(word) {
        const c = document.createElement("canvas"),
            t = c.getContext("2d", {willReadFrequently: true});
        c.width = 260;
        c.height = 340;
        t.textAlign = "center";
        t.textBaseline = "middle";
        let size = 330;
        do t.font = `800 ${(size -= 10)}px "Noto Sans", system-ui, sans-serif`;
        while (t.measureText(word).width > 235);
        t.fillText(word, 130, 170);
        const data = t.getImageData(0, 0, 260, 340).data,
            points = [];
        for (let y = 0; y < 340; y += 2) for (let x = 0; x < 260; x += 2) if (data[(y * 260 + x) * 4 + 3] > 128) points.push([x - 130, y - 170]);
        const k = (W * 0.84) / 260;
        return Array.from({length: COUNT}, () => {
            const [x, y] = points[Math.floor(Math.random() * points.length)];
            return [W / 2 + (x + Math.random() * 2) * k, H * 0.45 + (y + Math.random() * 2) * k];
        });
    }
    function morph(next) {
        shape = next % SHAPES.length;
        targets(SHAPES[shape]).forEach((home, i) => (drops[i].home = home));
    }
    function start() {
        scale = Math.min(2, devicePixelRatio || 1);
        W = phone.offsetWidth;
        H = phone.offsetHeight;
        canvas.width = W * scale;
        canvas.height = H * scale;
        taps = 0;
        text.textContent = "Origin 6 · touch the water";
        drops = Array.from({length: COUNT}, () => ({x: Math.random() * W, y: H + Math.random() * H * 0.6, vx: 0, vy: 0, r: 0.9 + Math.random() * 1.9, shade: Math.random(), home: [0, 0]}));
        bubbles = Array.from({length: 26}, () => ({x: Math.random() * W, y: Math.random() * H, r: 2 + Math.random() * 9, v: 0.2 + Math.random() * 0.6}));
        morph(0);
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(tick);
    }
    function tick(now) {
        frame = requestAnimationFrame(tick);
        const t = now / 1000;
        g.setTransform(scale, 0, 0, scale, 0, 0);
        const sea = g.createLinearGradient(0, 0, 0, H);
        sea.addColorStop(0, `hsl(${hue}, 75%, 34%)`);
        sea.addColorStop(0.55, `hsl(${hue + 22}, 72%, 17%)`);
        sea.addColorStop(1, `hsl(${hue + 45}, 70%, 6%)`);
        g.fillStyle = sea;
        g.fillRect(0, 0, W, H);

        // light rays from the surface
        g.globalCompositeOperation = "screen";
        for (let i = 0; i < 5; i++) {
            const x = W * (0.1 + i * 0.22) + Math.sin(t * 0.3 + i * 2) * 26,
                ray = g.createLinearGradient(0, 0, 0, H * 0.75);
            ray.addColorStop(0, "rgba(190, 235, 255, 0.13)");
            ray.addColorStop(1, "rgba(190, 235, 255, 0)");
            g.fillStyle = ray;
            g.beginPath();
            g.moveTo(x - 10, 0);
            g.lineTo(x + 16, 0);
            g.lineTo(x + 70 + i * 8, H * 0.75);
            g.lineTo(x - 40, H * 0.75);
            g.fill();
        }
        g.strokeStyle = "rgba(255, 255, 255, 0.35)";
        g.lineWidth = 0.8;
        for (const b of bubbles) {
            b.y -= b.v;
            if (b.y < -12) (b.y = H + 12), (b.x = Math.random() * W);
            const x = b.x + Math.sin(t + b.r) * 5;
            g.beginPath();
            g.arc(x, b.y, b.r, 0, 7);
            g.stroke();
            g.beginPath();
            g.arc(x, b.y, b.r * 0.65, 3.5, 4.6);
            g.stroke();
        }

        const holding = finger && now - finger.since > 380;
        for (const d of drops) {
            const wave = Math.sin(t * 1.6 + d.home[1] * 0.022) * 3.2;
            let ax = (d.home[0] + wave - d.x) * 0.016,
                ay = (d.home[1] + Math.cos(t * 1.3 + d.home[0] * 0.02) * 2.6 - d.y) * 0.016;
            if (finger) {
                const dx = d.x - finger.x,
                    dy = d.y - finger.y,
                    far = Math.hypot(dx, dy) || 1;
                if (holding) {
                    // whirlpool
                    const pull = Math.min(1, 70 / far);
                    ax += (-dx / far) * 0.55 * pull + (-dy / far) * 0.75 * pull;
                    ay += (-dy / far) * 0.55 * pull + (dx / far) * 0.75 * pull;
                } else if (far < 62) {
                    const push = (1 - far / 62) * 2.4;
                    ax += (dx / far) * push;
                    ay += (dy / far) * push;
                }
            }
            d.vx = (d.vx + ax) * 0.9;
            d.vy = (d.vy + ay) * 0.9;
            d.x += d.vx;
            d.y += d.vy;
            const speed = Math.min(1, Math.hypot(d.vx, d.vy) / 7);
            g.fillStyle = `hsla(${hue + d.shade * 70 - 20 + speed * 90}, 95%, ${64 + d.shade * 18 + speed * 12}%, 0.8)`;
            g.beginPath();
            g.arc(d.x, d.y, d.r * (1 + speed * 0.5), 0, 7);
            g.fill();
        }
        g.globalCompositeOperation = "source-over";
    }
    function burst(x, y, power) {
        for (const d of drops) {
            const dx = d.x - x,
                dy = d.y - y,
                far = Math.hypot(dx, dy) || 1,
                kick = power / (1 + far / 60);
            d.vx += (dx / far) * kick * (0.6 + Math.random());
            d.vy += (dy / far) * kick * (0.6 + Math.random());
        }
    }
    const at = (e) => {
        const r = canvas.getBoundingClientRect();
        return {x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height};
    };
    canvas.addEventListener("pointerdown", (e) => {
        canvas.setPointerCapture(e.pointerId);
        finger = {...at(e), since: performance.now(), from: at(e)};
    });
    canvas.addEventListener("pointermove", (e) => {
        const p = at(e);
        if (finger) Object.assign(finger, p);
    });
    canvas.addEventListener("pointerup", () => {
        if (!finger) return;
        const {x, y, since, from} = finger,
            held = performance.now() - since > 380;
        finger = null;
        if (held) return burst(x, y, 26);
        if (Math.hypot(x - from.x, y - from.y) > 10) return;
        taps++;
        burst(x, y, 12);
        hue = (hue + 37) % 360;
        morph(shape + 1);
        text.textContent = ["Hold for a whirlpool", "Nice!", "Deeper…", "6 taps for 6", "One more", "Origin 6 · made of water"][taps - 1] || "";
        // the old secret of this page: nine taps switch on the developer mode
        if (phone.classList.contains("devModOn")) return;
        if (taps === 9) {
            phone.classList.add("devModOn");
            text.textContent = "You are now a developer 🎉";
            burst(W / 2, H * 0.45, 40);
        } else if (taps > 6) text.textContent = `${9 - taps} more to become a developer`;
    });
    canvas.addEventListener("pointercancel", () => (finger = null));
    el.querySelector("button").onclick = () => Layers.hide(el);

    document.getElementById("app_settings").addEventListener(
        "click",
        (e) => {
            if (e.target.id !== "OriginOSocean") return;
            e.stopImmediatePropagation();
            start();
            Layers.show(el, () => setTimeout(() => !Layers.isOpen(el) && cancelAnimationFrame(frame), 400));
        },
        true
    );
})();
