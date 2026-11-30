(function () {
  const city = window.WeatherAPI.getActiveCity();
  const locationLabels = document.querySelectorAll("[data-active-city]");
  const pageName = document.body.dataset.page;

  function cityLabel(value) {
    return value.country ? `${value.name}, ${value.country}` : value.name;
  }

  function updateCityLabels(value) {
    locationLabels.forEach((label) => {
      label.textContent =
        label.dataset.cityOnly === "true" ? value.name : cityLabel(value);
    });
  }

  updateCityLabels(city);
  window.addEventListener("weather:citychange", (event) =>
    updateCityLabels(event.detail),
  );
  window.addEventListener("storage", (event) => {
    if (event.key === "skyline.activeCity")
      updateCityLabels(window.WeatherAPI.getActiveCity());
  });

  document.querySelectorAll(".nav-link").forEach((link) => {
    if (link.dataset.page === pageName) {
      link.classList.add("is-active");
      link.setAttribute("aria-current", "page");
    }
  });

  const year = document.querySelector("[data-current-year]");
  if (year) year.textContent = String(new Date().getFullYear());
})();
