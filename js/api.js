// Keep implementation details private; expose only shared helpers to page scripts.
(function () {
  const STORAGE_KEYS = {
    activeCity: "skyline.activeCity",
    favorites: "skyline.favoriteCities",
    settings: "skyline.settings",
  };

  const DEFAULT_CITY = {
    name: "Lagos",
    country: "Nigeria",
    countryCode: "NG",
    latitude: 6.5244,
    longitude: 3.3792,
  };

  const DEFAULT_SETTINGS = {
    temperatureUnit: "celsius",
    windUnit: "kmh",
    timeFormat: "24",
  };

  const WEATHER_TYPES = {
    0: ["Clear sky", "sun"],
    1: ["Mainly clear", "sun"],
    2: ["Partly cloudy", "cloud-sun"],
    3: ["Overcast", "cloud"],
    45: ["Fog", "smog"],
    48: ["Rime fog", "smog"],
    51: ["Light drizzle", "cloud-rain"],
    53: ["Drizzle", "cloud-rain"],
    55: ["Dense drizzle", "cloud-showers-heavy"],
    56: ["Freezing drizzle", "cloud-rain"],
    57: ["Heavy freezing drizzle", "cloud-showers-heavy"],
    61: ["Light rain", "cloud-rain"],
    63: ["Rain", "cloud-rain"],
    65: ["Heavy rain", "cloud-showers-heavy"],
    66: ["Freezing rain", "cloud-rain"],
    67: ["Heavy freezing rain", "cloud-showers-heavy"],
    71: ["Light snow", "snowflake"],
    73: ["Snow", "snowflake"],
    75: ["Heavy snow", "snowflake"],
    77: ["Snow grains", "snowflake"],
    80: ["Light showers", "cloud-showers-heavy"],
    81: ["Showers", "cloud-showers-heavy"],
    82: ["Violent showers", "cloud-showers-heavy"],
    85: ["Snow showers", "snowflake"],
    86: ["Heavy snow showers", "snowflake"],
    95: ["Thunderstorm", "cloud-bolt"],
    96: ["Thunderstorm with hail", "cloud-bolt"],
    99: ["Severe thunderstorm", "cloud-bolt"],
  };

  function readStorage(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value === null ? fallback : JSON.parse(value);
    } catch (error) {
      // Browsers may block storage, and outdated values should not stop the app.
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      return false;
    }
  }

  function isValidCity(city) {
    return Boolean(
      city &&
      typeof city.name === "string" &&
      Number.isFinite(Number(city.latitude)) &&
      Number.isFinite(Number(city.longitude)),
    );
  }

  function normalizeCity(city) {
    return {
      name: city.name,
      country: city.country || "",
      countryCode: city.countryCode || city.country_code || "",
      latitude: Number(city.latitude),
      longitude: Number(city.longitude),
    };
  }

  function getActiveCity() {
    const stored = readStorage(STORAGE_KEYS.activeCity, null);
    return normalizeCity(isValidCity(stored) ? stored : DEFAULT_CITY);
  }

  function setActiveCity(city) {
    if (!isValidCity(city)) return false;
    const normalized = normalizeCity(city);
    writeStorage(STORAGE_KEYS.activeCity, normalized);
    window.dispatchEvent(
      new CustomEvent("weather:citychange", { detail: normalized }),
    );
    return true;
  }

  function getFavorites() {
    const stored = readStorage(STORAGE_KEYS.favorites, []);
    if (!Array.isArray(stored)) return [];
    const uniqueCities = new Map();
    stored
      .filter(isValidCity)
      .map(normalizeCity)
      .forEach((city) => {
        const key = `${city.name.toLowerCase()}|${city.latitude.toFixed(3)}|${city.longitude.toFixed(3)}`;
        if (!uniqueCities.has(key)) uniqueCities.set(key, city);
      });
    return [...uniqueCities.values()];
  }

  function saveFavorites(cities) {
    return writeStorage(
      STORAGE_KEYS.favorites,
      cities.filter(isValidCity).map(normalizeCity),
    );
  }

  function getSettings() {
    const stored = readStorage(STORAGE_KEYS.settings, {});
    const preferences = stored && typeof stored === "object" ? stored : {};
    return {
      temperatureUnit: ["celsius", "fahrenheit"].includes(
        preferences.temperatureUnit,
      )
        ? preferences.temperatureUnit
        : DEFAULT_SETTINGS.temperatureUnit,
      windUnit: ["kmh", "ms"].includes(preferences.windUnit)
        ? preferences.windUnit
        : DEFAULT_SETTINGS.windUnit,
      timeFormat: ["12", "24"].includes(preferences.timeFormat)
        ? preferences.timeFormat
        : DEFAULT_SETTINGS.timeFormat,
    };
  }

  function saveSettings(settings) {
    return writeStorage(STORAGE_KEYS.settings, {
      ...DEFAULT_SETTINGS,
      ...settings,
    });
  }

  async function searchCities(query, count = 8) {
    const cleanQuery = query.trim();
    if (cleanQuery.length < 2) return [];
    const params = new URLSearchParams({
      name: cleanQuery,
      count: String(count),
      language: "en",
      format: "json",
    });
    const response = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?${params}`,
    );
    if (!response.ok)
      throw new Error(
        "City search is temporarily unavailable. Please try again.",
      );
    const data = await response.json();
    if (!data || (data.results !== undefined && !Array.isArray(data.results)))
      throw new Error("The city search returned an unexpected response.");
    return (data.results || []).map(normalizeCity).filter(isValidCity);
  }

  async function getForecast(city) {
    if (!isValidCity(city))
      throw new Error("Choose a valid city to load its weather.");
    const params = new URLSearchParams({
      latitude: String(city.latitude),
      longitude: String(city.longitude),
      current:
        "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m",
      hourly: "temperature_2m,weather_code,precipitation_probability",
      daily:
        "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
      timezone: "auto",
      forecast_days: "7",
    });
    // Await the response before validating its status and the JSON weather fields.
    const response = await fetch(
      `https://api.open-meteo.com/v1/forecast?${params}`,
    );
    if (!response.ok)
      throw new Error(
        "Weather data is temporarily unavailable. Please try again.",
      );
    const data = await response.json();
    if (
      !data ||
      !data.current ||
      !data.hourly ||
      !data.daily ||
      !Array.isArray(data.hourly.time) ||
      !Array.isArray(data.daily.time)
    ) {
      throw new Error(
        "The weather service returned incomplete data. Please try again.",
      );
    }
    return data;
  }

  function describeWeather(code) {
    return WEATHER_TYPES[Number(code)] || ["Conditions unavailable", "cloud"];
  }

  function temperature(value, settings = getSettings()) {
    if (!Number.isFinite(Number(value))) return "--";
    // Open-Meteo returns Celsius, so convert the value as well as its unit.
    const converted =
      settings.temperatureUnit === "fahrenheit"
        ? (Number(value) * 9) / 5 + 32
        : Number(value);
    return `${Math.round(converted)}°`;
  }

  function temperatureUnit(settings = getSettings()) {
    return settings.temperatureUnit === "fahrenheit" ? "F" : "C";
  }

  function windSpeed(value, settings = getSettings()) {
    if (!Number.isFinite(Number(value))) return "--";
    if (settings.windUnit === "ms")
      return `${(Number(value) / 3.6).toFixed(1)} m/s`;
    return `${Math.round(Number(value))} km/h`;
  }

  function formatTime(value, timezone, settings = getSettings(), options = {}) {
    const localMatch =
      typeof value === "string" &&
      value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    const hourCycle = settings.timeFormat === "24" ? "h23" : "h12";
    if (localMatch) {
      // timezone=auto returns local wall-clock timestamps without a UTC offset.
      const [, year, month, day, hour, minute] = localMatch;
      const localDate = new Date(
        Date.UTC(
          Number(year),
          Number(month) - 1,
          Number(day),
          Number(hour),
          Number(minute),
        ),
      );
      return new Intl.DateTimeFormat(undefined, {
        hour: "numeric",
        minute: "2-digit",
        hourCycle,
        timeZone: "UTC",
        ...options,
      }).format(localDate);
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "--";
    return new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      hourCycle,
      timeZone: timezone || "UTC",
      ...options,
    }).format(date);
  }

  function formatDate(value, timezone, options = {}) {
    const localDate =
      typeof value === "string" &&
      /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2})?$/.test(value);
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "--";
    return new Intl.DateTimeFormat(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
      timeZone: localDate ? "UTC" : timezone || "UTC",
      ...options,
    }).format(date);
  }

  function weatherIcon(code) {
    return describeWeather(code)[1];
  }

  window.WeatherAPI = {
    DEFAULT_CITY,
    DEFAULT_SETTINGS,
    describeWeather,
    formatDate,
    formatTime,
    getActiveCity,
    getFavorites,
    getForecast,
    getSettings,
    saveFavorites,
    saveSettings,
    searchCities,
    setActiveCity,
    temperature,
    temperatureUnit,
    weatherIcon,
    windSpeed,
  };
})();
