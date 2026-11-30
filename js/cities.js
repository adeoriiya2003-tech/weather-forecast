(function () {
  const api = window.WeatherAPI;
  const form = document.querySelector("#cities-search-form");
  const input = document.querySelector("#cities-search");
  const results = document.querySelector("#city-results");
  const favorites = document.querySelector("#favorite-cities");
  const status = document.querySelector("#cities-status");
  const comparisonStatus = document.querySelector("#comparison-status");

  function setStatus(message, state = "loading") {
    status.textContent = message;
    status.dataset.state = state;
    status.hidden = !message;
  }

  function cityKey(city) {
    return `${city.name.toLowerCase()}|${city.latitude.toFixed(3)}|${city.longitude.toFixed(3)}`;
  }

  function createCityCard(city, saved, weather) {
    const card = document.createElement("article");
    card.className = "city-card";
    card.dataset.cityKey = cityKey(city);
    card.weatherData = weather;
    const top = document.createElement("div");
    top.className = "city-card-top";
    const nameGroup = document.createElement("div");
    const name = document.createElement("h3");
    name.textContent = city.name;
    const country = document.createElement("p");
    country.className = "subtle-text";
    country.textContent = city.country || "Local forecast";
    nameGroup.append(name, country);
    const icon = document.createElement("i");
    icon.className = `fa-solid fa-${api.weatherIcon(weather.current.weather_code)} weather-icon-medium`;
    icon.setAttribute("aria-hidden", "true");
    top.append(nameGroup, icon);
    const summary = document.createElement("div");
    summary.className = "city-weather-summary";
    const temp = document.createElement("strong");
    temp.textContent = `${api.temperature(weather.current.temperature_2m)}${api.temperatureUnit()}`;
    const condition = document.createElement("span");
    condition.textContent = api.describeWeather(
      weather.current.weather_code,
    )[0];
    summary.append(temp, condition);
    const actions = document.createElement("div");
    actions.className = "city-card-actions";
    const select = document.createElement("button");
    select.type = "button";
    select.className = "button button-secondary button-small";
    select.innerHTML =
      '<i class="fa-solid fa-location-crosshairs" aria-hidden="true"></i> Use city';
    select.addEventListener("click", () => {
      api.setActiveCity(city);
      setStatus(`${city.name} is now your active city.`, "success");
    });
    const favorite = document.createElement("button");
    favorite.type = "button";
    favorite.className = "button button-quiet button-small";
    favorite.innerHTML = saved
      ? '<i class="fa-solid fa-heart" aria-hidden="true"></i> Remove'
      : '<i class="fa-regular fa-heart" aria-hidden="true"></i> Save';
    favorite.setAttribute(
      "aria-label",
      `${saved ? "Remove" : "Save"} ${city.name} ${saved ? "from" : "to"} favorites`,
    );
    favorite.addEventListener("click", () => toggleFavorite(city));
    actions.append(select, favorite);
    card.append(top, summary, actions);
    return card;
  }

  function toggleFavorite(city) {
    const list = api.getFavorites();
    const key = cityKey(city);
    const exists = list.some((item) => cityKey(item) === key);
    const next = exists
      ? list.filter((item) => cityKey(item) !== key)
      : [...list, city];
    api.saveFavorites(next);
    updateSearchCards();
    renderFavorites();
    if (!exists)
      setStatus(`${city.name} added to your saved cities.`, "success");
    else setStatus(`${city.name} removed from your saved cities.`, "success");
  }

  function updateSearchCards() {
    const savedKeys = new Set(api.getFavorites().map(cityKey));
    results.querySelectorAll(".city-card").forEach((card) => {
      const cityIsSaved = savedKeys.has(card.dataset.cityKey);
      const favoriteButton = card.querySelector(
        ".city-card-actions .button-quiet",
      );
      const temperature = card.querySelector(".city-weather-summary strong");
      if (favoriteButton) {
        favoriteButton.innerHTML = cityIsSaved
          ? '<i class="fa-solid fa-heart" aria-hidden="true"></i> Remove'
          : '<i class="fa-regular fa-heart" aria-hidden="true"></i> Save';
        const cityName = card.querySelector("h3").textContent;
        favoriteButton.setAttribute(
          "aria-label",
          `${cityIsSaved ? "Remove" : "Save"} ${cityName} ${cityIsSaved ? "from" : "to"} favorites`,
        );
      }
      if (temperature && card.weatherData) {
        temperature.textContent = `${api.temperature(card.weatherData.current.temperature_2m)}${api.temperatureUnit()}`;
      }
    });
  }

  async function renderFavorites() {
    const saved = api.getFavorites();
    favorites.replaceChildren();
    if (!saved.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.innerHTML =
        '<i class="fa-regular fa-bookmark" aria-hidden="true"></i>';
      const message = document.createElement("p");
      message.textContent =
        "Your saved cities will appear here. Search for a city and save it to start comparing conditions.";
      empty.append(message);
      favorites.append(empty);
      comparisonStatus.textContent =
        "Save a few cities to compare live conditions side by side.";
      return;
    }
    comparisonStatus.textContent = `${saved.length} saved ${saved.length === 1 ? "city" : "cities"} · live conditions`;
    // Load each saved city's forecast concurrently for a quicker comparison view.
    const cards = await Promise.all(
      saved.map(async (city) => {
        try {
          return createCityCard(city, true, await api.getForecast(city));
        } catch (error) {
          return createErrorCard(city, error.message);
        }
      }),
    );
    cards.forEach((card) => favorites.append(card));
  }

  function createErrorCard(city, message) {
    const card = document.createElement("article");
    card.className = "city-card city-card-error";
    const title = document.createElement("h3");
    title.textContent = city.name;
    const error = document.createElement("p");
    error.className = "subtle-text";
    error.textContent = message || "Weather could not be loaded.";
    const remove = document.createElement("button");
    remove.className = "button button-quiet button-small";
    remove.type = "button";
    remove.textContent = "Remove";
    remove.addEventListener("click", () => toggleFavorite(city));
    card.append(title, error, remove);
    return card;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const query = input.value.trim();
    if (query.length < 2) {
      setStatus("Enter at least two letters to search for a city.", "error");
      input.focus();
      return;
    }
    setStatus("Searching cities and loading current weather…");
    results.replaceChildren();
    try {
      const matches = await api.searchCities(query, 6);
      if (!matches.length) {
        setStatus(
          `No matching cities for “${query}”. Check the spelling and try again.`,
          "error",
        );
        return;
      }
      const cards = await Promise.all(
        matches.map(async (city) => {
          try {
            const saved = api
              .getFavorites()
              .some((item) => cityKey(item) === cityKey(city));
            return createCityCard(city, saved, await api.getForecast(city));
          } catch (error) {
            return createErrorCard(city, error.message);
          }
        }),
      );
      cards.forEach((card) => results.append(card));
      setStatus(
        `${matches.length} ${matches.length === 1 ? "city" : "cities"} found.`,
        "success",
      );
    } catch (error) {
      setStatus(
        error.message ||
          "City search failed. Check your connection and try again.",
        "error",
      );
    }
  });

  window.addEventListener("storage", (event) => {
    if (event.key === "skyline.favoriteCities") renderFavorites();
    if (event.key === "skyline.settings") {
      updateSearchCards();
      renderFavorites();
    }
  });
  window.addEventListener("weather:settingschange", () => {
    updateSearchCards();
    renderFavorites();
  });
  renderFavorites();
})();
