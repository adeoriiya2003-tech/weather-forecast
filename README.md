# Skylight Weather

A responsive five-page weather website built with HTML, CSS, and vanilla JavaScript. Live current conditions and forecasts come from Open-Meteo; the site needs no API key, backend, or package installation.

## Project structure

```text
weather-website/
|-- index.html          Dashboard and current conditions
|-- forecast.html       Hourly and seven-day forecast
|-- cities.html         City search, saved places, and comparison
|-- map.html            Interactive map of active and saved places
|-- settings.html       Display preferences
|-- css/
|   `-- style.css       Shared responsive design system
|-- js/
|   |-- api.js          Open-Meteo requests, formatting, and storage helpers
|   |-- app.js          Shared navigation and active-city labels
|   |-- dashboard.js    Dashboard data and location controls
|   |-- forecast.js     Detailed forecast view
|   |-- cities.js       City search and saved-city comparison
|   |-- map.js          Leaflet map and live weather markers
|   `-- settings.js     Preference controls and persistence
```

## Run locally

Open the folder in VS Code and start it with the **Live Server** extension: right-click `index.html` and choose **Open with Live Server**. A local static server is required for reliable browser geolocation and to avoid browser restrictions on local files.

Any static server works. For example, if Python is installed, run this in the project folder:

```sh
python -m http.server 8000
```

Then visit `http://localhost:8000`. The API requests and external map, font, and icon libraries require an internet connection.

## Weather data

`js/api.js` requests city names, countries, and coordinates from the [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api), then uses those coordinates with the [Open-Meteo Forecast API](https://open-meteo.com/en/docs) for current, hourly, and daily weather. Requests use `timezone=auto` so each forecast is displayed in its location's local time. Weather codes follow the WMO interpretation table included in the Forecast API documentation.

The API returns temperatures in Celsius by default. The shared formatter converts those values to Fahrenheit when selected; wind speed is similarly converted from km/h to m/s. Search and forecast responses are checked for HTTP errors and incomplete data, with errors announced in the relevant page.

## External libraries and services

- [Font Awesome 6.5.2](https://cdnjs.com/libraries/font-awesome), via cdnjs, for interface and weather icons.
- [Leaflet 1.9.4](https://leafletjs.com/), via unpkg, for the interactive map.
- [OpenStreetMap tiles](https://www.openstreetmap.org/copyright), styled darker in the browser. Map attribution is shown on the map.
- [Google Fonts](https://fonts.google.com/), using DM Sans and Manrope.
- [Open-Meteo](https://open-meteo.com/) for geocoding and weather data.

## Browser storage and limitations

The active city, saved cities, and preferences are stored in `localStorage` on the current browser and device. Weather values are live API readings, not sample data. The free APIs may have availability or usage limits; a network failure is reported in the interface.

Browser geolocation requires permission and generally a secure context such as `localhost` or HTTPS. If it is unavailable or denied, use the city search. Map tiles, fonts, and icons come from third-party services and need an internet connection. The map displays weather at selected city locations; it is not a weather-radar or satellite layer.
