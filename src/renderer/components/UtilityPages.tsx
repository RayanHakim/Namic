import { useState } from "react";
import {
  Calculator,
  CloudSun,
  MapPin,
  RefreshCw,
  Search,
  Droplets,
  Wind,
  Thermometer,
  Sunrise,
  Sunset
} from "lucide-react";

type WeatherResult = {
  location: string;
  country: string;
  temperature: number;
  feelsLike: number;
  humidity: number;
  wind: number;
  code: number;
  isDay: boolean;
  high: number;
  low: number;
  daily: Array<{
    date: string;
    code: number;
    high: number;
    low: number;
  }>;
};

function weatherDescription(code: number) {
  if (code === 0) return "Cerah";
  if ([1, 2].includes(code)) return "Cerah berawan";
  if (code === 3) return "Berawan";
  if ([45, 48].includes(code)) return "Berkabut";
  if ([51, 53, 55, 56, 57].includes(code)) return "Gerimis";
  if ([61, 63, 65, 66, 67].includes(code)) return "Hujan";
  if ([71, 73, 75, 77].includes(code)) return "Salju";
  if ([80, 81, 82].includes(code)) return "Hujan lokal";
  if ([85, 86].includes(code)) return "Hujan salju";
  if ([95, 96, 99].includes(code)) return "Badai petir";
  return "Kondisi tidak diketahui";
}

function weatherEmoji(code: number, isDay = true) {
  if (code === 0) return isDay ? "☀️" : "🌙";
  if ([1, 2].includes(code)) return isDay ? "🌤️" : "☁️";
  if (code === 3) return "☁️";
  if ([45, 48].includes(code)) return "🌫️";
  if ([51, 53, 55, 56, 57].includes(code)) return "🌦️";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "🌧️";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "❄️";
  if ([95, 96, 99].includes(code)) return "⛈️";
  return "🌡️";
}

export function CalculatorPage() {
  const [display, setDisplay] = useState("0");
  const [stored, setStored] = useState<number | null>(null);
  const [operator, setOperator] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [history, setHistory] = useState("");

  const inputDigit = (digit: string) => {
    if (waiting) {
      setDisplay(digit === "." ? "0." : digit);
      setWaiting(false);
      return;
    }

    if (digit === "." && display.includes(".")) return;

    setDisplay(
      display === "0" && digit !== "."
        ? digit
        : display + digit
    );
  };

  const clear = () => {
    setDisplay("0");
    setStored(null);
    setOperator(null);
    setWaiting(false);
    setHistory("");
  };

  const chooseOperator = (nextOperator: string) => {
    const value = Number(display);

    if (!Number.isFinite(value)) return;

    if (stored !== null && operator && !waiting) {
      const result = calculate(stored, value, operator);
      setDisplay(String(result));
      setStored(result);
    } else {
      setStored(value);
    }

    setOperator(nextOperator);
    setWaiting(true);
    setHistory(`${display} ${nextOperator}`);
  };

  const calculate = (a: number, b: number, op: string) => {
    let result = 0;

    switch (op) {
      case "+": result = a + b; break;
      case "−": result = a - b; break;
      case "×": result = a * b; break;
      case "÷": result = b === 0 ? NaN : a / b; break;
      default: result = b;
    }

    return Number.isFinite(result)
      ? Number(result.toPrecision(12))
      : 0;
  };

  const equals = () => {
    if (stored === null || !operator) return;

    const right = Number(display);
    const result = calculate(stored, right, operator);

    setHistory(`${stored} ${operator} ${right} =`);
    setDisplay(String(result));
    setStored(null);
    setOperator(null);
    setWaiting(true);
  };

  const percent = () => {
    setDisplay(String(Number(display) / 100));
    setWaiting(true);
  };

  const toggleSign = () => {
    setDisplay(String(Number(display) * -1));
  };

  const buttons = [
    { label: "AC", kind: "utility", action: clear },
    { label: "±", kind: "utility", action: toggleSign },
    { label: "%", kind: "utility", action: percent },
    { label: "÷", kind: "operator", action: () => chooseOperator("÷") },
    { label: "7", kind: "", action: () => inputDigit("7") },
    { label: "8", kind: "", action: () => inputDigit("8") },
    { label: "9", kind: "", action: () => inputDigit("9") },
    { label: "×", kind: "operator", action: () => chooseOperator("×") },
    { label: "4", kind: "", action: () => inputDigit("4") },
    { label: "5", kind: "", action: () => inputDigit("5") },
    { label: "6", kind: "", action: () => inputDigit("6") },
    { label: "−", kind: "operator", action: () => chooseOperator("−") },
    { label: "1", kind: "", action: () => inputDigit("1") },
    { label: "2", kind: "", action: () => inputDigit("2") },
    { label: "3", kind: "", action: () => inputDigit("3") },
    { label: "+", kind: "operator", action: () => chooseOperator("+") },
    { label: "0", kind: "zero", action: () => inputDigit("0") },
    { label: ".", kind: "", action: () => inputDigit(".") },
    { label: "=", kind: "equals", action: equals }
  ];

  return (
    <>
      <div className="page-title-block">
        <span>EVERYDAY ESSENTIALS</span>
        <h1>Calculator</h1>
        <p>A clean space for quick calculations.</p>
      </div>

      <div className="calculator-layout">
        <section className="calculator-card">
          <div className="calculator-topline">
            <div className="utility-icon calculator-icon"><Calculator size={19} /></div>
            <span>NAMIC CALCULATOR</span>
            <button onClick={clear} title="Clear"><RefreshCw size={15} /></button>
          </div>

          <div className="calculator-display">
            <span>{history || "READY"}</span>
            <strong>{display.length > 14 ? Number(display).toExponential(5) : display}</strong>
          </div>

          <div className="calculator-keys">
            {buttons.map((button, index) => (
              <button
                key={`${button.label}-${index}`}
                className={`calculator-key ${button.kind}`}
                onClick={button.action}
              >
                {button.label}
              </button>
            ))}
          </div>
          <p className="calculator-footnote">Calculations are performed locally on your device.</p>
        </section>

        <aside className="calculator-side">
          <div className="utility-side-orb">✦</div>
          <span>QUICK & SIMPLE</span>
          <h2>Your everyday math companion.</h2>
          <p>Use the keypad for addition, subtraction, multiplication, division, percentages, and decimals.</p>
        </aside>
      </div>
    </>
  );
}

export function WeatherPage() {
  const [city, setCity] = useState("Jakarta");
  const [result, setResult] = useState<WeatherResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadWeather = async (searchCity = city) => {
    const query = searchCity.trim();
    if (!query) return;

    setLoading(true);
    setError("");

    try {
      const geoUrl =
        "https://geocoding-api.open-meteo.com/v1/search?name=" +
        encodeURIComponent(query) +
        "&count=1&language=id&format=json";

      const geoResponse = await fetch(geoUrl);
      if (!geoResponse.ok) throw new Error("Gagal mencari lokasi.");

      const geo = await geoResponse.json();
      const place = geo.results?.[0];

      if (!place) {
        throw new Error("Lokasi tidak ditemukan. Coba nama kota lain.");
      }

      const params = new URLSearchParams({
        latitude: String(place.latitude),
        longitude: String(place.longitude),
        current: "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day",
        daily: "weather_code,temperature_2m_max,temperature_2m_min",
        forecast_days: "5",
        timezone: "auto"
      });

      const weatherResponse = await fetch(
        `https://api.open-meteo.com/v1/forecast?${params.toString()}`
      );

      if (!weatherResponse.ok) throw new Error("Gagal mengambil data cuaca.");

      const weather = await weatherResponse.json();
      const current = weather.current;
      const daily = weather.daily;

      setResult({
        location: place.name,
        country: place.country || "",
        temperature: current.temperature_2m,
        feelsLike: current.apparent_temperature,
        humidity: current.relative_humidity_2m,
        wind: current.wind_speed_10m,
        code: current.weather_code,
        isDay: current.is_day === 1,
        high: daily.temperature_2m_max[0],
        low: daily.temperature_2m_min[0],
        daily: daily.time.map((date: string, index: number) => ({
          date,
          code: daily.weather_code[index],
          high: daily.temperature_2m_max[index],
          low: daily.temperature_2m_min[index]
        }))
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="page-title-block">
        <span>YOUR WORLD, AT A GLANCE</span>
        <h1>Weather Center</h1>
        <p>Current conditions and a five-day forecast.</p>
      </div>

      <section className="weather-search glass-panel">
        <div className="search-field">
          <Search size={17} />
          <input
            value={city}
            onChange={(event) => setCity(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void loadWeather();
            }}
            placeholder="Search city..."
          />
        </div>
        <button className="weather-search-button" onClick={() => void loadWeather()} disabled={loading}>
          {loading ? <RefreshCw size={16} className="weather-spin" /> : <Search size={16} />}
          {loading ? "Loading..." : "Search weather"}
        </button>
      </section>

      {error && <div className="weather-error">{error}</div>}

      {!result && !loading && !error && (
        <section className="weather-empty glass-panel">
          <CloudSun size={42} />
          <h2>Let's check the sky.</h2>
          <p>Search a city to see its current weather and forecast.</p>
          <button onClick={() => void loadWeather("Jakarta")}>Show Jakarta weather</button>
        </section>
      )}

      {loading && (
        <section className="weather-empty glass-panel">
          <RefreshCw size={28} className="weather-spin" />
          <p>Retrieving weather information...</p>
        </section>
      )}

      {result && !loading && (
        <>
          <section className="weather-hero">
            <div className="weather-hero-copy">
              <div className="weather-location"><MapPin size={15} /> {result.location}, {result.country}</div>
              <div className="weather-temperature">{Math.round(result.temperature)}°</div>
              <h2>{weatherDescription(result.code)}</h2>
              <p>Feels like {Math.round(result.feelsLike)}° · High {Math.round(result.high)}° / Low {Math.round(result.low)}°</p>
            </div>
            <div className="weather-symbol">{weatherEmoji(result.code, result.isDay)}</div>
            <button className="weather-refresh" onClick={() => void loadWeather()} title="Refresh">
              <RefreshCw size={16} />
            </button>
          </section>

          <section className="weather-metrics">
            <div className="weather-metric glass-panel">
              <Droplets size={19} />
              <span>HUMIDITY</span>
              <strong>{result.humidity}%</strong>
            </div>
            <div className="weather-metric glass-panel">
              <Wind size={19} />
              <span>WIND SPEED</span>
              <strong>{Math.round(result.wind)} km/h</strong>
            </div>
            <div className="weather-metric glass-panel">
              <Thermometer size={19} />
              <span>FEELS LIKE</span>
              <strong>{Math.round(result.feelsLike)}°C</strong>
            </div>
          </section>

          <section className="weather-forecast glass-panel">
            <div className="weather-section-title">
              <div><span>COMING UP</span><h2>5-day forecast</h2></div>
              <CloudSun size={20} />
            </div>
            <div className="forecast-list">
              {result.daily.map((day, index) => (
                <div className="forecast-day" key={day.date}>
                  <span>{index === 0 ? "Today" : new Date(`${day.date}T12:00:00`).toLocaleDateString("id-ID", { weekday: "short" })}</span>
                  <strong>{weatherEmoji(day.code)}</strong>
                  <small>{weatherDescription(day.code)}</small>
                  <b>{Math.round(day.high)}° <i>{Math.round(day.low)}°</i></b>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      <p className="weather-attribution">Weather data provided by Open-Meteo. Forecasts are estimates and may change.</p>
    </>
  );
}