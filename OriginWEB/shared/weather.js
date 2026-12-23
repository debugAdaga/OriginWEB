// Weather data (open-meteo.com, no key required). Used by the Weather app and the home screen widget.
const Weather = {
    codes: [
        [[0], "Clear", "☀️"],
        [[1, 2], "Partly cloudy", "⛅"],
        [[3], "Overcast", "☁️"],
        [[45, 48], "Fog", "🌫️"],
        [[51, 53, 55, 56, 57], "Drizzle", "🌦️"],
        [[61, 63, 65, 66, 67, 80, 81, 82], "Rain", "🌧️"],
        [[71, 73, 75, 77, 85, 86], "Snow", "🌨️"],
        [[95, 96, 99], "Thunderstorm", "⛈️"],
    ],
    describe(code, isDay = 1) {
        const [, text, icon] = this.codes.find(([list]) => list.includes(code)) ?? [[], "—", "🌡️"];
        return {text, icon: !isDay && code <= 1 ? "🌙" : icon};
    },
    read(key) {
        try {
            return JSON.parse(localStorage.getItem(key));
        } catch {
            return null;
        }
    },
    get city() {
        return this.read("weather_city");
    },
    set city(value) {
        localStorage.setItem("weather_city", JSON.stringify(value));
        localStorage.removeItem("weather_cache");
    },
    get cached() {
        return this.read("weather_cache");
    },
    async json(url) {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
    },
    async search(name) {
        const data = await this.json(
            `https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&name=${encodeURIComponent(name)}`
        );
        return (data.results ?? []).map((r) => ({
            name: r.name,
            region: [r.admin1, r.country].filter(Boolean).join(", "),
            lat: r.latitude,
            lon: r.longitude,
        }));
    },
    // Without a saved city, guess it from the time zone so no location permission is needed.
    async defaultCity() {
        const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
        const guess = zone.includes("/") ? zone.split("/").pop().replaceAll("_", " ") : "London";
        return (await this.search(guess))[0] ?? {name: "London", region: "United Kingdom", lat: 51.5, lon: -0.12};
    },
    async load(force = false) {
        const cached = this.cached;
        if (!force && cached && Date.now() - cached.time < 20 * 60000) return cached;
        const city = this.city ?? (await this.defaultCity());
        const data = await this.json(
            `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&timezone=auto&forecast_days=7` +
                "&current=temperature_2m,apparent_temperature,relative_humidity_2m,is_day,weather_code,wind_speed_10m,surface_pressure" +
                "&hourly=temperature_2m,weather_code,is_day,precipitation_probability" +
                "&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max"
        );
        const result = {time: Date.now(), city, current: data.current, hourly: data.hourly, daily: data.daily};
        localStorage.setItem("weather_cache", JSON.stringify(result));
        return result;
    },
};
