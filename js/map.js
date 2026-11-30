(function () {
  const api = window.WeatherAPI;
  const status = document.querySelector("#map-status");
  const form = document.querySelector("#map-search-form");
  const input = document.querySelector("#map-search");
  const mapElement = document.querySelector("#weather-map");
  let map;
  let markers = [];

  function setStatus(message, state = "loading") {
    status.textContent = message;
    status.dataset.state = state;
    status.hidden = !message;
  }

  function markerIcon(code) {
    const icon = api.weatherIcon(code);
    const colors = {
      sun: "#f6c65b",
      "cloud-sun": "#f2bc61",
      cloud: "#a8bbc9",
      smog: "#9caebc",
      "cloud-rain": "#73c3e5",
      "cloud-showers-heavy": "#65b6df",
      snowflake: "#9ad9ed",
      "cloud-bolt": "#ed9870",
    };
    const color = colors[icon] || "#a8bbc9";
    return L.divIcon({
      className: "weather-map-pin",
      html: `<span style="--pin-color:${color}"><i class="fa-solid fa-${icon}" aria-hidden="true"></i></span>`,
      iconSize: [42, 48],
      iconAnchor: [21, 45],
      popupAnchor: [0, -40],
    });
  }

  async function addCityMarker(city, isActive) {
    try {
      const data = await api.getForecast(city);
      const condition = api.describeWeather(data.current.weather_code)[0];
      const marker = L.marker([city.latitude, city.longitude], {
        icon: markerIcon(data.current.weather_code),
        keyboard: true,
      }).addTo(map);
      const popup = document.createElement("div");
      popup.className = "map-popup";
      const title = document.createElement("strong");
      title.textContent = `${city.name}${city.country ? `, ${city.country}` : ""}`;
      const weather = document.createElement("span");
      weather.textContent = `${api.temperature(data.current.temperature_2m)}${api.temperatureUnit()} · ${condition}`;
      const role = document.createElement("small");
      role.textContent = isActive ? "Active location" : "Saved city";
      popup.append(title, weather, role);
      marker.bindPopup(popup);
      markers.push(marker);
      return marker;
    } catch (error) {
      return null;
    }
  }

  async function refreshMap(focusActive = false) {
    setStatus("Loading weather for your locations…");
    markers.forEach((marker) => marker.remove());
    markers = [];
    const active = api.getActiveCity();
    const locations = [
      active,
      ...api
        .getFavorites()
        .filter(
          (city) =>
            Math.abs(city.latitude - active.latitude) > 0.001 ||
            Math.abs(city.longitude - active.longitude) > 0.001,
        ),
    ];
    const added = await Promise.all(
      locations.map((city, index) => addCityMarker(city, index === 0)),
    );
    const visibleMarkers = added.filter(Boolean);
    if (visibleMarkers.length) {
      const group = L.featureGroup(visibleMarkers);
      if (focusActive || visibleMarkers.length === 1)
        map.setView(visibleMarkers[0].getLatLng(), 8);
      else map.fitBounds(group.getBounds().pad(0.18), { maxZoom: 8 });
      setStatus("");
    } else {
      setStatus(
        "Weather could not be loaded for these locations. Check your connection and try again.",
        "error",
      );
    }
  }

  if (!window.L) {
    setStatus(
      "The map library did not load. Check your connection and refresh the page.",
      "error",
    );
    return;
  }

  map = L.map(mapElement, { zoomControl: true, scrollWheelZoom: true }).setView(
    [6.5244, 3.3792],
    5,
  );
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 20,
  }).addTo(map);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const query = input.value.trim();
    if (query.length < 2) {
      setStatus("Enter at least two letters to search for a city.", "error");
      input.focus();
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
    } catch (error) {
      setStatus(
        error.message || "City search failed. Please try again.",
        "error",
      );
    }
  });
  window.addEventListener("weather:citychange", () => refreshMap(true));
  window.addEventListener("storage", (event) => {
    if (
      event.key === "skyline.favoriteCities" ||
      event.key === "skyline.activeCity" ||
      event.key === "skyline.settings"
    )
      refreshMap();
  });
  window.addEventListener("weather:settingschange", () => refreshMap());
  refreshMap();
})();
