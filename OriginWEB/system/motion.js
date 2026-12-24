// Animation styles: how apps open and close, and how home screen pages turn.
// The styles themselves are CSS rules in launcher.css, chosen by data attributes of #phone.
(() => {
    const {h, choice, card, get, set, live} = Customize;
    const APP = [
        ["fluid", "Fluid"],
        ["ios", "iOS 27"],
        ["spring", "Spring"],
        ["gentle", "Gentle"],
        ["snappy", "Snappy"],
        ["flip", "Flip"],
        ["fade", "Fade"],
    ];
    const PAGE = [
        ["slide", "Slide"],
        ["cube", "Cube"],
        ["depth", "Depth"],
        ["tilt", "Tilt"],
        ["fade", "Fade"],
        ["wave", "Wave"],
    ];

    // ================= page turning =================
    const EFFECTS = {
        cube: (p) => [`perspective(700px) rotateY(${p * 70}deg)`, p > 0 ? "0% 50%" : "100% 50%", 1],
        depth: (p) => (p < 0 ? [`translateX(${-p * 92}%) scale(${1 + p * 0.3})`, "", 1 + p * 1.3] : ["", "", 1]),
        tilt: (p) => [`perspective(900px) rotateY(${p * -32}deg) scale(${1 - Math.abs(p) * 0.16})`, "", 1],
        fade: (p) => [`translateX(${-p * 60}%) scale(${1 - Math.abs(p) * 0.08})`, "", 1 - Math.abs(p) * 1.6],
    };
    function turnPages() {
        const effect = get().motionPage,
            width = scrollAppScreen.clientWidth,
            center = scrollAppScreen.scrollLeft + width / 2;
        for (const screen of getAppScreens()) {
            const p = (screen.offsetLeft + screen.offsetWidth / 2 - center) / width,
                still = effect === "slide" || Math.abs(p) < 0.004 || Math.abs(p) > 1.2 || dragTarget;
            const [transform, origin, opacity] = still || !EFFECTS[effect] ? ["", "", ""] : EFFECTS[effect](p);
            screen.style.transform = transform;
            screen.style.transformOrigin = origin;
            screen.style.opacity = opacity === "" ? "" : Math.max(0, opacity);
            const waving = effect === "wave" && !still;
            if (!waving && !screen.waving) continue;
            screen.waving = waving;
            for (const icon of screen.querySelectorAll(":scope > .iconApp"))
                icon.style.translate = waving ? `0 ${(Math.sin(p * 3 + parseInt(icon.style.gridColumnStart || 1) * 0.9) * Math.sin(Math.abs(p) * Math.PI) * 46).toFixed(1)}px` : "";
        }
    }
    scrollAppScreen.addEventListener("scroll", turnPages, {passive: true});

    // ================= settings =================
    function demo() {
        const el = h("div", "motionDemo", '<div class="demoPhone"><i></i><i></i><i></i><i></i><i></i><i></i><b></b></div>');
        const app = el.querySelector("b");
        let timer = 0;
        const play = () => {
            clearTimeout(timer);
            app.classList.remove("open");
            timer = setTimeout(() => {
                app.classList.add("open");
                timer = setTimeout(() => app.classList.remove("open"), 1200);
            }, 350);
        };
        el.onclick = play;
        live(el, () => {
            if (el.dataset.motion === get().motionApp) return;
            el.dataset.motion = get().motionApp;
            play();
        });
        return el;
    }
    const content = document.querySelector("#app_SettingsAppAnimation .scrollContent");
    content.prepend(
        card(
            "Opening and closing apps",
            demo(),
            choice("czSegment wrap", "Opening and closing apps", APP, () => get().motionApp, (motionApp) => set({motionApp}))
        ),
        card(
            "Turning Home Screen pages",
            choice("czSegment wrap", "Turning Home Screen pages", PAGE, () => get().motionPage, (motionPage) => set({motionPage}))
        ),
        card("Speed", Customize.controls.speed())
    );
    content.classList.add("czPanel");

    const apply = () => (phone.dataset.motion = get().motionApp);
    window.addEventListener("os:customize", apply);
    apply();
})();
