(function () {
  const api = window.WeatherAPI;
  const status = document.querySelector("#forecast-status");
  const heading = document.querySelector("#forecast-city");
  const temperatureUnit = document.querySelector("#forecast-temperature-unit");
  const hourly = document.querySelector("#forecast-hourly");
  const daily = document.querySelector("#forecast-days");
  const searchForm = document.querySelector("#forecast-search-form");
  const searchInput = document.querySelector("#forecast-search");
  let activeCity = api.getActiveCity();
  let latestForecast = null;

  function setStatus(message, state = "loading") {
    status.textContent = message;
    status.dataset.state = state;
    status.hidden = !message;
  }

  function render(data) {
    latestForecast = data;
    const settings = api.getSettings();
    temperatureUnit.textContent = `°${api.temperatureUnit(settings)}`;
    heading.textContent = `${activeCity.name}${activeCity.country ? `, ${activeCity.country}` : ""}`;
    hourly.replaceChildren();
    const first = Math.max(
      0,
      data.hourly.time.findIndex((time) => time >= data.current.time),
    );
    data.hourly.time.slice(first, first + 24).forEach((time, offset) => {
      const index = first + offset;
      const card = document.createElement("article");
      card.className = "forecast-hour-card";
      const top = document.createElement("div");
      top.className = "forecast-hour-top";
      const timeLabel = document.createElement("span");
      timeLabel.textContent =
        offset === 0
          ? "Now"
          : api.formatTime(time, data.timezone, settings, {
              minute: "2-digit",
            });
      const icon = document.createElement("i");
      icon.className = `fa-solid fa-${api.weatherIcon(data.hourly.weather_code[index])}`;
      icon.setAttribute("aria-hidden", "true");
      top.append(timeLabel, icon);
      const temp = document.createElement("strong");
      temp.textContent = api.temperature(
        data.hourly.temperature_2m[index],
        settings,
      );
      const description = document.createElement("span");
      description.className = "subtle-text";
      description.textContent = api.describeWeather(
        data.hourly.weather_code[index],
      )[0];
      const rain = document.createElement("span");
      rain.className = "forecast-rain";
      rain.innerHTML = '<i class="fa-solid fa-droplet" aria-hidden="true"></i>';
      rain.append(
        document.createTextNode(
          ` ${data.hourly.precipitation_probability?.[index] ?? 0}%`,
        ),
      );
      card.append(top, temp, description, rain);
      hourly.append(card);
    });

    daily.replaceChildren();
    data.daily.time.forEach((date, index) => {
      const row = document.createElement("article");
      row.className = "forecast-day-row";
      const day = document.createElement("strong");
      day.textContent =
        index === 0
          ? "Today"
          : api.formatDate(`${date}T12:00:00`, data.timezone, {
              weekday: "long",
              month: "short",
              day: "numeric",
            });
      const icon = document.createElement("i");
      icon.className = `fa-solid fa-${api.weatherIcon(data.daily.weather_code[index])}`;
      icon.setAttribute("aria-hidden", "true");
      const condition = document.createElement("span");
      condition.className = "forecast-day-condition";
      condition.textContent = api.describeWeather(
        data.daily.weather_code[index],
      )[0];
      const chance = document.createElement("span");
      chance.className = "forecast-day-rain";
      chance.innerHTML = `<i class="fa-solid fa-droplet" aria-hidden="true"></i> ${data.daily.precipitation_probability_max?.[index] ?? 0}%`;
      const track = document.createElement("div");
      track.className = "temperature-range";
      const low = document.createElement("span");
      low.textContent = api.temperature(
        data.daily.temperature_2m_min[index],
        settings,
      );
      const bar = document.createElement("span");
      bar.className = "temperature-range-bar";
      bar.setAttribute("aria-hidden", "true");
      const high = document.createElement("strong");
      high.textContent = api.temperature(
        data.daily.temperature_2m_max[index],
        settings,
      );
      track.append(low, bar, high);
      row.append(day, icon, condition, chance, track);
      daily.append(row);
    });
    setStatus("");
  }

  async function load(city = activeCity) {
    activeCity = city;
    setStatus("Loading forecast…");
    try {
      render(await api.getForecast(city));
    } catch (error) {
      setStatus(
        error.message ||
          "Unable to load the forecast. Check your connection and try again.",
        "error",
      );
    }
  }

  searchForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const query = searchInput.value.trim();
    if (query.length < 2) {
      setStatus("Enter at least two letters to search for a city.", "error");
      return;
    }
    setStatus("Finding city…");
    try {
      const [city] = await api.searchCities(query, 1);
      if (!city)
        return setStatus(
          `No city found for “${query}”. Try another name.`,
          "error",
        );
      api.setActiveCity(city);
      await load(city);
    } catch (error) {
      setStatus(error.message || "City search failed.", "error");
    }
  });

  window.addEventListener("weather:citychange", (event) => load(event.detail));
  window.addEventListener("storage", (event) => {
    if (event.key === "skyline.settings" && latestForecast)
      render(latestForecast);
  });
  window.addEventListener("weather:settingschange", () => {
    if (latestForecast) render(latestForecast);
  });
  load();
})();
