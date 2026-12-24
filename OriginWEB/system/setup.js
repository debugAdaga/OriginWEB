// Welcome screen: hand-written "hello", then a short set-up with live previews.
const Setup = (window.Setup = (() => {
    const {h, live, controls, get, hello} = Customize;
    const HELLO =
        "M-293.58-104.62S-103.61-205.49-60-366.25c9.13-32.45,9-58.31,0-74-10.72-18.82-49.69-33.21-75.55,31.94-27.82,70.11-52.22,377.24-44.11,322.48s34-176.24,99.89-183.19c37.66-4,49.55,23.58,52.83,47.92a117.06,117.06,0,0,1-3,45.32c-7.17,27.28-20.47,97.67,33.51,96.86,66.93-1,131.91-53.89,159.55-84.49,31.1-36.17,31.1-70.64,19.27-90.25-16.74-29.92-69.47-33-92.79,16.73C62.78-179.86,98.7-93.8,159-81.63S302.7-99.55,393.3-269.92c29.86-58.16,52.85-114.71,46.14-150.08-7.44-39.21-59.74-54.5-92.87-8.7-47,65-61.78,266.62-34.74,308.53S416.62-58,481.52-130.31s133.2-188.56,146.54-256.23c14-71.15-56.94-94.64-88.4-47.32C500.53-375,467.58-229.49,503.3-127a73.73,73.73,0,0,0,23.43,33.67c25.49,20.23,55.1,16,77.46,6.32a111.25,111.25,0,0,0,30.44-19.87c37.73-34.23,29-36.71,64.58-127.53C724-284.3,785-298.63,821-259.13a71,71,0,0,1,13.69,22.56c17.68,46,6.81,80-6.81,107.89-12,24.62-34.56,42.72-61.45,47.91-23.06,4.45-48.37-.35-66.48-24.27a78.88,78.88,0,0,1-12.66-25.8c-14.75-51,4.14-88.76,11-101.41,6.18-11.39,37.26-69.61,103.42-42.24,55.71,23.05,100.66-23.31,100.66-23.31";
    const HINTS = [
        ["en", "Swipe up to start"],
        ["ru", "Проведите вверх, чтобы начать"],
        ["es", "Desliza hacia arriba para empezar"],
        ["zh", "向上轻扫以开始"],
        ["fr", "Balayez vers le haut pour commencer"],
    ];
    const {choice, toggle, set} = Customize,
        {field} = Studio;
    const panel = (...parts) => {
        const el = h("div", "panel");
        el.append(...parts);
        return el;
    };
    // [emoji, title, text, contents]
    const STEPS = [
        ["🎨", "Find your style", "One tap changes the whole phone. Fine-tune it on the next pages.", (go) => [homePreview(), Studio.vibes(), express(go)]],
        ["🌗", "Choose your look", "Light, dark, or let it follow your device.", () => [homePreview(), controls.mode()]],
        ["🖼️", "Pick a wallpaper", "Accent colour and icons are repainted to match it.", () => [homePreview(), controls.gallery()]],
        ["❄️", "Bring it to life", "A live wallpaper moves behind your icons.", () => [homePreview(), choice("czChips", "Live wallpaper", Effects.KINDS, () => get().live, (kind) => set({live: kind}))]],
        ["💧", "Liquid Glass", "From crystal clear to fully tinted. Drag to see it change.", () => [controls.glass()]],
        ["✨", "Icons and dock", "Choose a style, a colour and a shape.", () => [homePreview(), panel(controls.icons(), controls.shape(), field("Edges", "iconFx", [["none", "None"], ["shadow", "Shadow"], ["glow", "Glow"], ["outline", "Outline"], ["neon", "Neon"]]), field("Dock", "dock", [["glass", "Glass"], ["clear", "Invisible"], ["solid", "Solid"], ["line", "Outline"], ["accent", "Accent"]]), controls.tint())]],
        ["🎛️", "Control Center", "Swipe down from the top right corner to open it.", () => [ControlStudio.preview(), ControlStudio.styles(), panel(field("Opening", "ccOpen", [["pop", "Pop"], ["slide", "Slide"], ["wave", "Wave"], ["flip", "Flip"], ["zoom", "Zoom"]]))]],
        ["🔒", "Lock screen", "What would you like to see at a glance?", () => [greetPreview(), panel(field("Clock", "lockFx", [["none", "Plain"], ["gradient", "Gradient"], ["glow", "Glow"], ["outline", "Outline"], ["neon", "Neon"]]), toggle("Weather", "lockWeather"), toggle("Battery", "lockBattery"), toggle("Next event", "lockEvent"), toggle("Quote of the day", "lockQuote"))]],
        ["👋", "What’s your name?", "We’ll greet you on the lock screen. You can leave it empty.", () => [greetPreview(), controls.name()]],
    ];

    /** Straight to the last question when one style is enough. */
    function express(go) {
        const button = h("button", "expressBtn", "This is enough, skip the details");
        button.onclick = () => go(STEPS.length - 1);
        return button;
    }
    const icons = (files) => files.map((file) => `<i class="czIcon" data-file="${file}"></i>`).join("");
    const text = (selector) => document.querySelector(`#lockContent ${selector}`).textContent;
    /** A small phone that shows the real settings, live wallpaper included. */
    function homePreview() {
        const el = h("div", "mockPhone", `<b></b><small></small><div class="mockGrid">${icons(["com.vivo.weather", "com.android.notes", "com.android.camera", "com.vivo.gallery", "com.android.filemanager", "com.vivo.game", "com.bbk.calendar", "com.android.bbkcalculator"])}</div><div class="mockDock">${icons(["com.vivo.browser", "com.android.bbkmusic", "com.vivo.gallery", "com.android.settings"])}</div>`);
        Effects.create(el, () => true);
        return live(el, () => {
            el.children[0].textContent = text(".lockClock");
            el.children[1].textContent = text(".dateText");
            Icons.fill(el);
        });
    }
    function greetPreview() {
        const el = h("div", "lockStage", '<small></small><b class="lockClock"></b><span></span><p class="lockRow"></p>');
        Effects.create(el, () => get().liveLock);
        return live(el, () => {
            const [date, time, hi, row] = el.children;
            date.textContent = text(".dateText");
            time.textContent = text(".lockClock");
            hi.textContent = get().name ? `${hello()}, ${get().name}` : hello();
            row.replaceChildren(...[...document.querySelectorAll("#lockContent .lockRow span")].map((chip) => chip.cloneNode(true)));
        });
    }

    let current = null;
    /** Shows the welcome screen; resolves when it has been finished or skipped. */
    function open() {
        return (current ??= new Promise((resolve) => {
            let step = -1; // -1 = hello, STEPS.length = the final page
            const el = h(
                "div",
                "",
                `<div class="setupPaper"></div><div class="setupBg"><i></i><i></i><i></i></div>
                 <div class="setupTop"><button type="button" class="back liquid" aria-label="Back">‹</button><div class="dots" aria-hidden="true">${"<i></i>".repeat(STEPS.length)}</div><button type="button" class="skip">Set up later</button></div>
                 <div class="setupPage"></div>
                 <button type="button" class="next liquid"></button>`
            );
            el.id = "setup";
            el.tabIndex = -1;
            el.setAttribute("role", "dialog");
            el.setAttribute("aria-label", "Welcome");
            const page = el.querySelector(".setupPage"),
                back = el.querySelector(".back"),
                next = el.querySelector(".next"),
                dots = el.querySelectorAll(".dots i");
            let hintTimer = 0;

            function show(target) {
                const forward = target > step;
                step = target;
                clearInterval(hintTimer);
                el.classList.toggle("onHello", step < 0);
                el.classList.toggle("onEnd", step === STEPS.length);
                dots.forEach((dot, i) => {
                    dot.classList.toggle("on", i === step);
                    dot.classList.toggle("past", i < step);
                });
                const content = h("div", `content ${forward ? "forward" : "backward"}`);
                if (step < 0) {
                    content.innerHTML = `<div class="helloTime"><b>${text(".lockClock")}</b><span>${text(".dateText")}</span></div><svg class="hello" viewBox="0 0 1230.94 414.57" role="img" aria-label="hello"><defs><linearGradient id="helloInk" gradientUnits="userSpaceOnUse" x1="-300" y1="0" x2="920" y2="0"><stop stop-color="#fff"/><stop offset=".35" stop-color="#ffe1ec"/><stop offset=".7" stop-color="#dcd6ff"/><stop offset="1" stop-color="#fff"/></linearGradient></defs><path pathLength="1" transform="translate(311.08 476.02)" d="${HELLO}"/></svg><p class="helloLine">A phone that looks like you</p>`;
                    let i = 0;
                    const hint = () => {
                        const [lang, words] = HINTS[i++ % HINTS.length];
                        next.lang = lang;
                        next.innerHTML = `<span>${words}</span>`;
                    };
                    hint();
                    hintTimer = setInterval(hint, 2800);
                } else {
                    next.lang = "en";
                    if (step === STEPS.length) {
                        const name = get().name;
                        content.append(h("div", "badge", '<img src="/OriginWEB/originData/OriginOS6LogoSquareRounded.png" alt="">'), h("h2"), h("p", "", "Everything is set. A few things worth knowing:"),
                            h("div", "tips", [["👆", "Hold an empty place on the home screen to open the studio"], ["🎛️", "Swipe down from the top right for the Control Center"], ["🔍", "Swipe down for search, up for all apps"], ["🎲", "Settings → Home studio → Surprise me"]].map(([emoji, tip], i) => `<div style="--i:${i}"><i>${emoji}</i>${tip}</div>`).join("")));
                        content.querySelector("h2").textContent = name ? `Welcome, ${name}` : "Welcome to OriginOS";
                        next.textContent = "Get started";
                    } else {
                        const [emoji, title, about, build] = STEPS[step];
                        const head = h("div", "stepHead", `<i>${emoji}</i>`);
                        head.append(h("h2", "", title));
                        content.append(head, h("p", "", about), ...build(show));
                        next.textContent = "Continue";
                    }
                }
                page.replaceChildren(content);
                el.focus({preventScroll: true}); // Enter continues, see onKey
            }
            const forward = () => (step >= STEPS.length ? finish() : show(step + 1));
            function finish() {
                if (el.classList.contains("leaving")) return;
                el.classList.add("leaving");
                clearInterval(hintTimer);
                window.removeEventListener("keydown", onKey, true);
                localStorage.setItem("setup_done", "1");
                setTimeout(() => {
                    el.remove();
                    current = null;
                    resolve();
                }, 550);
            }
            function onKey(e) {
                if ((e.key === "Enter" && (e.target === el || e.target.type === "text")) || (e.key === " " && e.target === el)) {
                    e.preventDefault();
                    forward();
                }
                if (e.key === "Escape" && step >= 0) show(step - 1);
                e.stopPropagation(); // no system shortcuts behind the welcome screen
            }
            window.addEventListener("keydown", onKey, true);

            next.onclick = forward;
            back.onclick = () => show(step - 1);
            el.querySelector(".skip").onclick = finish;

            // Swipe up on "hello" (and on the last page) works like the button.
            let startY = null;
            el.addEventListener("pointerdown", (e) => {
                e.stopPropagation();
                startY = step < 0 || step === STEPS.length ? e.clientY : null;
            });
            el.addEventListener("pointermove", (e) => {
                if (startY === null || startY - e.clientY < 50) return;
                startY = null;
                swiped = Date.now();
                forward();
            });
            // The click that ends a swipe must not press the button of the next page.
            let swiped = 0;
            el.addEventListener("click", (e) => Date.now() - swiped < 400 && e.stopPropagation(), true);

            phone.append(el);
            show(-1);
        }));
    }
    return {open, needed: () => localStorage.getItem("setup_done") !== "1"};
})());
