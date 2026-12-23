// Runtime shared by every iframe app: theme sync, storage, lifecycle and system keys.
const host = window.parent;
const OS = host.OS;
const appId = window.frameElement?.closest(".app")?.id;
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const esc = (value) =>
    String(value).replace(/[&<>"']/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const toast = (message) => host.tb_system(message, 2200);

// ===== local JSON storage =====
const store = {
    get(key, fallback) {
        try {
            return JSON.parse(localStorage.getItem(key)) ?? fallback;
        } catch {
            return fallback;
        }
    },
    set(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            host.dispatchEvent(new Event("os:data"));
            return true;
        } catch {
            toast("Storage is full");
            return false;
        }
    },
};

// ===== photos, music and documents (IndexedDB) =====
const files = {
    db: null,
    open() {
        return (this.db ??= new Promise((resolve, reject) => {
            const request = indexedDB.open("originweb", 1);
            request.onupgradeneeded = () => request.result.createObjectStore("files", {keyPath: "id"});
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        }));
    },
    async run(mode, action) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction("files", mode);
            const request = action(tx.objectStore("files"));
            tx.oncomplete = () => resolve(request.result);
            tx.onerror = tx.onabort = () => reject(tx.error);
        });
    },
    async list(kind) {
        const all = await this.run("readonly", (s) => s.getAll());
        return all.filter((f) => !kind || f.kind === kind).sort((a, b) => b.created - a.created);
    },
    async add(blob, name) {
        const kind = blob.type.startsWith("image/") ? "photo" : blob.type.startsWith("audio/") ? "audio" : "file";
        const file = {id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`, kind, name, blob, created: Date.now()};
        await this.run("readwrite", (s) => s.put(file));
        return file;
    },
    remove(id) {
        return this.run("readwrite", (s) => s.delete(id));
    },
    async importFrom(input) {
        let count = 0;
        for (const f of input.files) {
            try {
                await this.add(f, f.name);
                count++;
            } catch {
                toast(`Could not save ${f.name}`);
            }
        }
        input.value = "";
        return count;
    },
    download(file) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(file.blob);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    },
};

// ===== theme =====
function syncTheme() {
    const source = host.getComputedStyle(window.frameElement.parentElement);
    const read = (name) => source.getPropertyValue(name).trim();
    const style = document.documentElement.style;
    style.setProperty("--card", read("--bg-itemBackground"));
    style.setProperty("--page", read("--bg-appbackground"));
    style.setProperty("--text", read("--bg-color"));
    style.setProperty("--accent", read("--bg-colorDark4System"));
    style.setProperty("--accent-soft", read("--bg-colorDark0System"));
    const font = read("--sys-font");
    font ? style.setProperty("--font", font) : style.removeProperty("--font");
    if (font && !document.getElementById("webFonts")) {
        // web fonts are per document: reuse the font links of the main page
        const links = document.createElement("div");
        links.id = "webFonts";
        host.document.querySelectorAll('link[rel="stylesheet"][href*="fonts.googleapis"]').forEach((link) => {
            if (/Inter|Ubuntu|Fredoka/.test(link.href)) links.append(link.cloneNode());
        });
        document.head.append(links);
    }
    style.colorScheme = host.document.getElementById("phone").classList.contains("darkMode") ? "dark" : "light";
}
if (window.frameElement) {
    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(host.document.getElementById("phone"), {attributes: true, attributeFilter: ["class"]});
    observer.observe(host.document.documentElement, {attributes: true, attributeFilter: ["style"]});
}

// ===== lifecycle: called by the system when the app is opened / closed =====
const isAppOpen = () => !!host.document.getElementById(appId)?.classList.contains("open");
function onLifecycle(show, hide = () => {}) {
    let visible = false;
    window.onAppState = (open) => {
        if (open === visible) return;
        visible = open;
        open ? show() : hide();
    };
    if (isAppOpen()) window.onAppState(true);
}

/** `handler` returns true when it has gone one step back inside the app. */
const onBack = (handler) => (window.osBack = () => !!handler());

// System shortcuts keep working while the focus is inside an app.
window.addEventListener("keydown", (e) => OS?.handleKey(e));
