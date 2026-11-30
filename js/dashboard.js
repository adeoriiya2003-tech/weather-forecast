(function () {
  const api = window.WeatherAPI;
  const elements = {
    form: document.querySelector("#city-search-form"),
    input: document.querySelector("#city-search"),
    location: document.querySelector("#current-location"),
    status: document.querySelector("#dashboard-status"),
    city: document.querySelector("#weather-city"),
    country: document.querySelector("#weather-country"),
    date: document.querySelector("#local-date"),
    clock: document.querySelector("#local-clock"),
    condition: document.querySelector("#current-condition"),
    icon: document.querySelector("#current-icon"),
    temperature: document.querySelector("#current-temperature"),
    unit: document.querySelector("#temperature-unit"),
    feels: document.querySelector("#feels-like"),
    highLow: document.querySelector("#today-high-low"),
    humidity: document.querySelector("#humidity-value"),
    wind: document.querySelector("#wind-value"),
    precipitation: document.querySelector("#precipitation-value"),
    apparent: document.querySelector("#apparent-value"),
    hourly: document.querySelector("#hourly-list"),
    daily: document.querySelector("#daily-preview"),
  };
  let activeCity = api.getActiveCity();
  let latestForecast = null;

  function showStatus(message, type = "loading") {
    elements.status.textContent = message;
    elements.status.dataset.state = type;
    elements.status.hidden = !message;
  }

  function setWeatherIcon(element, code, extraClass = "") {
    element.className =
      `fa-solid fa-${api.weatherIcon(code)} ${extraClass}`.trim();
    element.setAttribute("aria-hidden", "true");
  }

  function renderForecast(data) {
    latestForecast = data;
    const settings = api.getSettings();
    const current = data.current;
    const today = data.daily;
    const [description] = api.describeWeather(current.weather_code);
    elements.city.textContent = activeCity.name;
    elements.country.textContent = activeCity.country || "Local forecast";
    elements.date.textContent = api.formatDate(new Date(), data.timezone);
    elements.condition.textContent = description;
    elements.temperature.textContent = api.temperature(
      current.temperature_2m,
      settings,
    );
    elements.unit.textContent = api.temperatureUnit(settings);
    elements.unit.setAttribute(
      "aria-label",
      settings.temperatureUnit === "fahrenheit" ? "Fahrenheit" : "Celsius",
    );
    elements.feels.textContent = api.temperature(
      current.apparent_temperature,
      settings,
    );
    elements.highLow.textContent = `${api.temperature(today.temperature_2m_max[0], settings)} / ${api.temperature(today.temperature_2m_min[0], settings)}`;
    elements.humidity.textContent = `${Math.round(current.relative_humidity_2m)}%`;
    elements.wind.textContent = api.windSpeed(current.wind_speed_10m, settings);
    elements.precipitation.textContent = `${Number(current.precipitation).toFixed(1)} mm`;
    elements.apparent.textContent = api.temperature(
      current.apparent_temperature,
      settings,
    );
    setWeatherIcon(elements.icon, current.weather_code);

    const startIndex = Math.max(
      0,
      data.hourly.time.findIndex((time) => time >= data.current.time),
    );
    const upcoming = data.hourly.time.slice(startIndex, startIndex + 8);
    elements.hourly.replaceChildren();
    upcoming.forEach((time, offset) => {
      const index = startIndex + offset;
      const item = document.createElement("article");
      item.className = "hour-item";
      const hour = document.createElement("span");
      hour.className = "hour-label";
      hour.textContent =
        offset === 0 ? "Now" : api.formatTime(time, data.timezone, settings);
      const icon = document.createElement("i");
      icon.className = `fa-solid fa-${api.weatherIcon(data.hourly.weather_code[index])} weather-small-icon`;
      icon.setAttribute("aria-hidden", "true");
      const temp = document.createElement("strong");
      temp.textContent = api.temperature(
        data.hourly.temperature_2m[index],
        settings,
      );
      const chance = document.createElement("span");
      chance.className = "hour-rain";
      chance.textContent = `${data.hourly.precipitation_probability?.[index] ?? 0}%`;
      chance.setAttribute("aria-label", "precipitation probability");
      item.append(hour, icon, temp, chance);
      elements.hourly.append(item);
    });

    elements.daily.replaceChildren();
    today.time.slice(0, 5).forEach((date, index) => {
      const row = document.createElement("div");
      row.className = "daily-row";
      const day = document.createElement("span");
      day.textContent =
        index === 0
          ? "Today"
          : new Intl.DateTimeFormat(undefined, {
              weekday: "short",
              timeZone: "UTC",
            }).format(new Date(`${date}T12:00:00Z`));
      const icon = document.createElement("i");
      icon.className = `fa-solid fa-${api.weatherIcon(today.weather_code[index])} weather-small-icon`;
      icon.setAttribute("aria-hidden", "true");
      const condition = document.createElement("span");
      condition.className = "daily-condition";
      condition.textContent = api.describeWeather(today.weather_code[index])[0];
      const rain = document.createElement("span");
      rain.className = "daily-rain";
      rain.textContent = `${today.precipitation_probability_max?.[index] ?? 0}%`;
      const range = document.createElement("strong");
      const high = document.createElement("span");
      high.textContent = api.temperature(
        today.temperature_2m_max[index],
        settings,
      );
      const low = document.createElement("span");
      low.className = "muted-temp";
      low.textContent = api.temperature(
        today.temperature_2m_min[index],
        settings,
      );
      range.append(high, low);
      row.append(day, icon, condition, rain, range);
      elements.daily.append(row);
    });
    showStatus("");
  }

  async function loadWeather(city = activeCity) {
    activeCity = city;
    showStatus("Loading live forecast…", "loading");
    try {
      renderForecast(await api.getForecast(city));
    } catch (error) {
      showStatus(
        error.message ||
          "Unable to load weather. Check your connection and try again.",
        "error",
      );
    }
  }

  async function chooseCity(query) {
    showStatus("Finding city…", "loading");
    try {
      const matches = await api.searchCities(query, 1);
      if (!matches.length) {
        showStatus(
          `No city found for “${query.trim()}”. Try another name.`,
          "error",
        );
        return;
      }
      activeCity = matches[0];
      api.setActiveCity(activeCity);
      await loadWeather(activeCity);
    } catch (error) {
      showStatus(
        error.message || "City search failed. Please try again.",
        "error",
      );
    }
  }

  elements.form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (elements.input.value.trim().length < 2) {
      showStatus("Enter at least two letters to search for a city.", "error");
      elements.input.focus();
      return;
    }
    chooseCity(elements.input.value);
  });

  elements.location.addEventListener("click", () => {
    if (!navigator.geolocation) {
      showStatus(
        "Location is not supported by this browser. You can search for a city instead.",
        "error",
      );
      return;
    }
    showStatus("Requesting your location…", "loading");
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const locatedCity = {
          name: "Your location",
          country: "",
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        api.setActiveCity(locatedCity);
        await loadWeather(locatedCity);
      },
      () =>
        showStatus(
          "Location access was denied or unavailable. Search for a city instead.",
          "error",
        ),
      { timeout: 10000, maximumAge: 300000 },
    );
  });

  window.addEventListener("weather:citychange", (event) => {
    if (
      event.detail.latitude !== activeCity.latitude ||
      event.detail.longitude !== activeCity.longitude
    )
      loadWeather(event.detail);
  });
  window.addEventListener("storage", (event) => {
    if (event.key === "skyline.settings" && latestForecast)
      renderForecast(latestForecast);
  });
  window.addEventListener("weather:settingschange", () => {
    if (latestForecast) renderForecast(latestForecast);
  });

  function updateClock() {
    if (latestForecast)
      elements.clock.textContent = api.formatTime(
        new Date(),
        latestForecast.timezone,
        api.getSettings(),
        { minute: "2-digit" },
      );
  }
  loadWeather();
  window.setInterval(updateClock, 30000);
})();
