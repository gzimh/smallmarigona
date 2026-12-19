import { useState } from "react";
import type { Conditions, Weather } from "@/lib/types";
import { formatDay, formatMinutes, yearLength } from "@/lib/time";
import Forecast, { degrees, WeatherIcon } from "./Forecast";
import { Icon, Villa } from "./MapIcons";
import styles from "./LiveMap.module.css";

const SLIDERS = [
  { key: "rain", label: "Rain", max: 100, scale: 100, unit: "%" },
  { key: "snow", label: "Snow", max: 100, scale: 100, unit: "%" },
  { key: "pm", label: "PM2.5", max: 250, scale: 1, unit: " µg/m³" },
] as const;

interface Props {
  celebration?: string | null;
  conditions: Conditions;
  weather: Weather | null;
  weatherFailed: boolean;
  elevation: number;
  live: boolean;
  playing: boolean;
  onChange: (key: keyof Conditions, value: number) => void;
  onLive: () => void;
  onTogglePlay: () => void;
  traffic: { on: boolean; cars: number; onToggle: () => void } | null;
  open: boolean;
  onToggle: () => void;
}

const FORECAST_KEY = "smallmarigona.weatherCard";

// The panel mounts once the map is ready in the browser.
function initialForecast() {
  try {
    const saved = localStorage.getItem(FORECAST_KEY);
    if (saved !== null) return saved === "1";
  } catch { /* Storage may be disabled. */ }
  return window.matchMedia("(min-width: 901px) and (min-height: 700px)").matches;
}

export default function ControlPanel({
  celebration, conditions, weather, weatherFailed, elevation, live, playing, onChange, onLive, onTogglePlay, traffic, open, onToggle,
}: Props) {
  const [adjusting, setAdjusting] = useState(false);
  const [forecastOpen, setForecastOpen] = useState(initialForecast);
  const minutes = Math.floor(conditions.minutes);
  const time = formatMinutes(minutes);
  const day = formatDay(conditions.year, conditions.day);
  const lastDay = yearLength(conditions.year) - 1;
  const toggleForecast = () => {
    setForecastOpen(!forecastOpen);
    try { localStorage.setItem(FORECAST_KEY, forecastOpen ? "0" : "1"); } catch { /* Storage may be disabled. */ }
  };
  const mode = playing ? "Playing" : "Manual";
  const sky = weather && (
    <WeatherIcon code={weather.code} isDay={weather.isDay} fog={weather.fog} size={open ? 40 : 24} />
  );
  const status = weatherFailed ? "Weather offline" : "Checking weather…";

  return (
    <section className={styles.panel} aria-label="Map controls">
      <header className={styles.header}>
        <Villa />
        <div>
          <h1>Marigona</h1>
          <div className={styles.location}>Preoc, Kosovo</div>
        </div>
        <div className={open ? styles.clock : styles.compactTime}>
          <span>{live && <i className={styles.dot} />}{time}</span>
          {!open && weather && !weatherFailed
            ? <span>{sky}{degrees(weather.temp)}</span>
            : <small>{live ? day : mode}</small>}
        </div>
        <button
          className={styles.expand}
          aria-label={open ? "Hide controls" : "Show controls"}
          aria-expanded={open}
          aria-controls="conditions"
          onClick={onToggle}
        >
          <Icon name={open ? "up" : "down"} />
        </button>
      </header>

      <div id="conditions" hidden={!open}>
        {weather ? (
          <div className={styles.forecast} data-sky={!weather.isDay ? "night" : weather.code < 2 ? "clear" : "cloudy"}>
            <button
              className={styles.summary}
              onClick={toggleForecast}
              aria-expanded={forecastOpen}
              aria-controls="forecast"
              aria-label="Today’s forecast"
              aria-describedby="temperature reading"
            >
              {sky}
              <strong id="temperature">{degrees(weather.temp)}C</strong>
              <span id="reading">
                <span>{!live && !weatherFailed && "Now · "}{weather.desc}</span>
                <small>High {degrees(weather.today.high)} · Low {degrees(weather.today.low)}</small>
              </span>
              <Icon name={forecastOpen ? "up" : "down"} size={16} />
            </button>
            {weatherFailed && <div className={styles.notice}>{status}</div>}
            <div id="forecast" hidden={!forecastOpen}>
              <Forecast weather={weather} failed={weatherFailed} showing={live ? null : `${day}, ${time}`} />
            </div>
          </div>
        ) : (
          <div className={styles.unavailable}>
            <Icon name={elevation < 0 ? "moon" : "sun"} size={20} />
            <strong>{status}</strong>
            <span>Sun {Math.round(elevation)}°</span>
          </div>
        )}
        <input
          className={styles.time}
          id="s-minutes"
          type="range"
          aria-label="Local time"
          aria-valuetext={time}
          min={0}
          max={1439}
          value={minutes}
          onChange={(e) => onChange("minutes", e.target.valueAsNumber)}
        />
        <div className={styles.ticks} aria-hidden="true">
          <span>00</span><span>06</span><span>12</span><span>18</span><span>24</span>
        </div>
        <div className={styles.actions}>
          <button className={styles.live} aria-pressed={live} onClick={onLive}>
            <i className={styles.dot} />{live ? "Live" : "Go live"}
          </button>
          <button className={styles.play} onClick={onTogglePlay}>
            <Icon name={playing ? "pause" : "play"} size={15} />{playing ? "Pause" : "Play a day"}
          </button>
        </div>
        <label className={styles.row}>
          Date
          <input
            type="range"
            aria-label="Date"
            aria-valuetext={day}
            min={0}
            max={lastDay}
            value={conditions.day}
            style={{ backgroundImage: `linear-gradient(to right, var(--pine) ${100 * conditions.day / lastDay}%, var(--line) 0)` }}
            onChange={e => onChange("day", e.target.valueAsNumber)}
          />
          <span>{day}</span>
        </label>
        {celebration && <div className={styles.detail}>{celebration}</div>}
        <button className={styles.setting} onClick={() => setAdjusting(!adjusting)} aria-expanded={adjusting} aria-controls="weather">
          <Icon name="settings" />Weather &amp; air
          <Icon name={adjusting ? "up" : "down"} size={16} />
        </button>
        <div id="weather" hidden={!adjusting}>
          {SLIDERS.map(({ key, label, max, scale, unit }) => {
            const value = Math.round(conditions[key] * scale);
            return (
              <label className={styles.row} key={key}>
                {label}
                <input
                  id={`s-${key}`}
                  type="range"
                  min={0}
                  max={max}
                  aria-label={label}
                  aria-valuetext={value + unit}
                  value={value}
                  style={{ backgroundImage: `linear-gradient(to right, var(--pine) ${100 * value / max}%, var(--line) 0)` }}
                  onChange={(e) => onChange(key, e.target.valueAsNumber / scale)}
                />
                <span>{value}{unit}</span>
              </label>
            );
          })}
          <div className={styles.detail}>
            Sun {Math.round(elevation)}° · {live ? "Local time in Preoc" : "Simulated weather"}
          </div>
        </div>
        {traffic && (
          <button className={styles.setting} role="switch" aria-label="Simulated traffic" aria-checked={traffic.on} onClick={traffic.onToggle}>
            <Icon name="car" />Simulated traffic
            <span className={styles.count}>{traffic.on ? `${traffic.cars} ${traffic.cars === 1 ? "car" : "cars"}` : "Off"}</span>
            <span className={styles.switch} />
          </button>
        )}
      </div>
    </section>
  );
}
