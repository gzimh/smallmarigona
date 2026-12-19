import { useState } from "react";
import type { Conditions, Weather } from "@/lib/types";
import { formatMinutes } from "@/lib/time";
import { Icon, Villa } from "./MapIcons";
import styles from "./LiveMap.module.css";

const SLIDERS = [
  { key: "rain", label: "Rain", max: 100, scale: 100, unit: "%" },
  { key: "snow", label: "Snow", max: 100, scale: 100, unit: "%" },
  { key: "pm", label: "PM2.5", max: 250, scale: 1, unit: " µg/m³" },
] as const;

interface Props {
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

function weatherIcon(desc: string, night: boolean) {
  if (desc.includes("snow")) return "snow";
  if (/rain|shower|drizzle|storm/.test(desc)) return "rain";
  if (desc.includes("clear")) return night ? "moon" : "sun";
  return "cloud";
}

export default function ControlPanel({
  conditions, weather, weatherFailed, elevation, live, playing, onChange, onLive, onTogglePlay, traffic, open, onToggle,
}: Props) {
  const [adjusting, setAdjusting] = useState(false);
  const minutes = Math.floor(conditions.minutes);
  const time = formatMinutes(minutes);
  const night = elevation < 0;
  const status = !live ? (playing ? "Playing" : "Manual") : weatherFailed ? "Weather offline" : "Checking weather…";

  return (
    <section className={styles.panel} aria-label="Map controls">
      <header className={styles.header}>
        <Villa />
        <div>
          <h1>Marigona</h1>
          <div className={styles.location}>Preoc, Kosovo</div>
        </div>
        {!open && <span className={styles.compactTime}>{live && <i className={styles.dot} />}{time}</span>}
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
        <div className={styles.clock}>
          <label htmlFor="s-minutes">{time}</label>
          <div className={styles.summary}>
            {live && weather && !weatherFailed ? (
              <>
                <Icon name={weatherIcon(weather.desc, night)} size={22} />
                <div><strong>{Math.round(weather.temp)}°C</strong><div>{weather.desc}</div></div>
              </>
            ) : (
              <>
                <Icon name={night ? "moon" : "sun"} size={20} />
                <div><strong>{status}</strong><div>Sun {Math.round(elevation)}°</div></div>
              </>
            )}
          </div>
        </div>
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
          {live && weather && (
            <div className={styles.detail}>
              Sun {Math.round(elevation)}° · {weatherFailed ? "Last known weather" : "Local time in Preoc"}
            </div>
          )}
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
