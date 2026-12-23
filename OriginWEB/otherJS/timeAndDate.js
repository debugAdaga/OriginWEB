// Changed by Settings → Appearance (system/customize.js).
const clockFormat = {hour12: false, seconds: false};

function updateTimeQueryAll(elements) {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const hours = clockFormat.hour12 ? String(now.getHours() % 12 || 12) : pad(now.getHours());
    const time = `${hours}:${pad(now.getMinutes())}`;
    const date = now.toLocaleDateString("en-US", {weekday: "long", month: "short", day: "numeric"});
    elements.forEach((el) => {
        const text = clockFormat.seconds && el.id === "statusClock" ? `${time}:${pad(now.getSeconds())}` : time;
        if (el.textContent !== text) el.textContent = text;
    });
    document.querySelectorAll(".dateText").forEach((el) => {
        if (el.textContent !== date) el.textContent = date;
    });
}

const AllClockMain = document.querySelectorAll(".clockMain");
updateTimeQueryAll(AllClockMain);
setInterval(() => updateTimeQueryAll(AllClockMain), 1000);
