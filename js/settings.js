(function () {
  const api = window.WeatherAPI;
  const form = document.querySelector("#settings-form");
  const status = document.querySelector("#settings-status");
  const defaultsButton = document.querySelector("#restore-defaults");
  const controls = {
    temperatureUnit: form.elements.temperatureUnit,
    windUnit: form.elements.windUnit,
    timeFormat: form.elements.timeFormat,
  };

  function applySettings(settings) {
    controls.temperatureUnit.value = settings.temperatureUnit;
    controls.windUnit.value = settings.windUnit;
    controls.timeFormat.value = settings.timeFormat;
  }

  function announce(message) {
    status.textContent = message;
    status.hidden = false;
    window.clearTimeout(announce.timeout);
    announce.timeout = window.setTimeout(() => {
      status.hidden = true;
    }, 3500);
  }

  form.addEventListener("change", () => {
    const settings = {
      temperatureUnit: controls.temperatureUnit.value,
      windUnit: controls.windUnit.value,
      timeFormat: controls.timeFormat.value,
    };
    api.saveSettings(settings);
    window.dispatchEvent(
      new CustomEvent("weather:settingschange", { detail: settings }),
    );
    announce("Preferences saved.");
  });

  defaultsButton.addEventListener("click", () => {
    api.saveSettings(api.DEFAULT_SETTINGS);
    applySettings(api.DEFAULT_SETTINGS);
    window.dispatchEvent(
      new CustomEvent("weather:settingschange", {
        detail: api.DEFAULT_SETTINGS,
      }),
    );
    announce("Default preferences restored.");
  });

  window.addEventListener("storage", (event) => {
    if (event.key === "skyline.settings") applySettings(api.getSettings());
  });
  applySettings(api.getSettings());
})();
