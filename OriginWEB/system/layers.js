// Stack of full-screen panels above the home screen (folder, app library, recents, sheets).
// The Back button and Esc always close the top one, see navigation.js.
const Layers = (window.Layers = (() => {
    const stack = [];

    /** Shows a panel; `onHide` runs when it is closed in any way. */
    function show(el, onHide) {
        if (stack.some((layer) => layer.el === el)) return;
        if (!el.isConnected) phone.append(el);
        stack.push({el, onHide});
        el.inert = false;
        el.offsetHeight; // start the transition from the hidden state
        el.classList.add("on");
        phone.classList.add("layered");
    }
    function hide(el = stack.at(-1)?.el) {
        const index = stack.findIndex((layer) => layer.el === el);
        if (index < 0) return false;
        const [layer] = stack.splice(index, 1);
        el.classList.remove("on");
        el.inert = true;
        phone.classList.toggle("layered", stack.length > 0);
        layer.onHide?.();
        return true;
    }
    function hideAll() {
        while (stack.length) hide();
    }
    function panel(id, className = "") {
        const el = document.createElement("div");
        el.id = id;
        el.className = "layer " + className;
        el.inert = true;
        el.addEventListener("pointerdown", (e) => e.stopPropagation());
        return el;
    }

    /** Bottom sheet with a title. `content` is an element or a list of elements. */
    function sheet(title, ...content) {
        const el = panel("sheet");
        el.innerHTML = '<div class="sheetBody" role="dialog" aria-modal="true"><header><b></b><button type="button" aria-label="Close">✕</button></header></div>';
        const body = el.firstChild;
        body.setAttribute("aria-label", title);
        body.querySelector("b").textContent = title;
        body.append(...content);
        body.querySelector("button").onclick = () => hide(el);
        el.onclick = (e) => e.target === el && hide(el);
        show(el, () => setTimeout(() => el.remove(), 350));
        return el;
    }
    return {show, hide, hideAll, panel, sheet, any: () => stack.length > 0, isOpen: (el) => stack.some((layer) => layer.el === el)};
})());
