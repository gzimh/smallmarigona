import type { Weather } from "@/lib/types";
import styles from "./Forecast.module.css";

type Kind = "sun" | "moon" | "partSun" | "partMoon" | "cloud" | "rain" | "snow" | "storm" | "fog";

const labels: Record<Kind, string> = {
  sun: "Sunny", moon: "Clear", partSun: "Partly cloudy", partMoon: "Partly cloudy",
  cloud: "Cloudy", rain: "Rain", snow: "Snow", storm: "Thunderstorm", fog: "Fog",
};

function kindOf(code: number, day: boolean, fog = 0): Kind {
  if (code >= 95) return "storm";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if (code === 45 || code === 48 || fog > 0.5) return "fog";
  if (code === 3) return "cloud";
  if (code === 1 || code === 2) return day ? "partSun" : "partMoon";
  return day ? "sun" : "moon";
}

/** Multicolour weather glyphs (yellow sun, white clouds, blue rain), drawn on a 36 unit grid. */
export function WeatherIcon({ code, isDay, fog, size = 28 }: {
  code: number; isDay: boolean; fog?: number; size?: number;
}) {
  const kind = kindOf(code, isDay, fog);
  const sunRays = (cx: number, cy: number, r: number) =>
    [0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
      const t = (a * Math.PI) / 180;
      return <line key={a} x1={cx + Math.cos(t) * (r + 2.4)} y1={cy + Math.sin(t) * (r + 2.4)}
        x2={cx + Math.cos(t) * (r + 4.6)} y2={cy + Math.sin(t) * (r + 4.6)} stroke="#f5ac28" strokeWidth={2} strokeLinecap="round" />;
    });
  const sun = (cx: number, cy: number, r: number) => (
    <g>{sunRays(cx, cy, r)}<circle cx={cx} cy={cy} r={r} fill="#f5ac28" /></g>
  );
  const moon = (cx: number, cy: number, r: number) => (
    <path fill="#688398" d={`M${cx + r * 0.35} ${cy - r} A${r} ${r} 0 1 0 ${cx + r} ${cy + r * 0.5} A${r * 0.78} ${r * 0.78} 0 0 1 ${cx + r * 0.35} ${cy - r} Z`} />
  );
  const cloud = (dx = 0, dy = 0, k = 1, fill = "#f8fcff") => (
    <path fill={fill} stroke="#7a99ab" strokeWidth="1.35" transform={`translate(${dx} ${dy}) scale(${k})`}
      d="M9.5 28h16.5a6 6 0 0 0 .9-11.9A8 8 0 0 0 11.6 14 6.9 6.9 0 0 0 9.5 28z" />
  );
  const drops = (n: number, col = "#448bcc") => (
    <g stroke={col} strokeWidth={2.2} strokeLinecap="round">
      {Array.from({ length: n }, (_, i) => <line key={i} x1={12 + i * 6} y1={28} x2={10.5 + i * 6} y2={32.5} />)}
    </g>
  );
  return (
    <svg viewBox="0 0 36 36" width={size} height={size} role="img" aria-label={labels[kind]} className={styles.glyph}>
      {kind === "sun" && sun(18, 18, 6.5)}
      {kind === "moon" && moon(16, 18, 8.5)}
      {kind === "partSun" && <>{sun(13, 12, 4.6)}{cloud(7, 8, 0.82)}</>}
      {kind === "partMoon" && <>{moon(11, 11, 6.5)}{cloud(7, 8, 0.82)}</>}
      {kind === "cloud" && <>{cloud(-3, -4, 0.75, "#99afbf")}{cloud(1, 1)}</>}
      {kind === "rain" && <>{cloud(0, -5)}{drops(3)}</>}
      {kind === "snow" && <>{cloud(0, -5)}<g fill="#6593b4">{[12, 18, 24].map((x, i) => <circle key={x} cx={x} cy={i === 1 ? 32 : 29.5} r={1.6} />)}</g></>}
      {kind === "storm" && <>{cloud(0, -5, 1, "#dfe3ea")}<path fill="#f5ac28" d="M19.5 23l-6 8h4.2l-2.2 5.5 7-9h-4.5z" /></>}
      {kind === "fog" && <g stroke="#7892a5" strokeWidth={2.2} strokeLinecap="round" opacity={0.9}>
        <line x1="7" y1="13" x2="29" y2="13" /><line x1="10" y1="19" x2="26" y2="19" /><line x1="7" y1="25" x2="29" y2="25" /></g>}
    </svg>
  );
}

const compass = (deg: number) => ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round((((deg % 360) + 360) % 360) / 45) % 8];

/** Fall back to the PM2.5 reading when the European index is missing. */
function air(aqi: number | null, pm: number | null): [string, string] {
  const v = aqi ?? (pm === null ? null : pm * 2);
  if (v === null) return ["Unavailable", "#aaa"];
  if (v <= 20) return ["Good", "#4a965d"];
  if (v <= 40) return ["Fair", "#9fb744"];
  if (v <= 60) return ["Moderate", "#f5ac28"];
  if (v <= 80) return ["Poor", "#ed892f"];
  if (v <= 100) return ["Very poor", "#ff5a4f"];
  return ["Extremely poor", "#c24dff"];
}

// Keep the local air advice tied to the reading, even when the map clock changes.
function airTip(pm: number, hhmm: string | undefined) {
  if (pm < 25) return null;
  const h = Number((hhmm ?? "12").slice(0, 2));
  if (h >= 16 || h < 6) return "Smoky tonight. Keep windows shut.";
  if (h >= 11 && h < 15) return "Best time today to air the house";
  return "Air the house around midday";
}

export const degrees = (v: number | null | undefined) => (v === null || v === undefined ? "–" : `${Math.round(v)}°`);

/** Where the sun is between sunrise and sunset, 0..1 (null at night). */
function dayProgress(sunrise: string, sunset: string, now: string | undefined) {
  const m = (s: string) => (s ? Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5)) : NaN);
  const a = m(sunrise), b = m(sunset), n = m(now ?? "");
  if (!(b > a) || Number.isNaN(n) || n < a || n > b) return null;
  return (n - a) / (b - a);
}

interface Props {
  weather: Weather;
  failed: boolean;
  showing: string | null;
}

export default function Forecast({ weather, failed, showing }: Props) {
  const { today, hours, windDir, windKmh, humidity, snowDepth, pm, updated } = weather;
  const [quality, colour] = air(weather.aqi, pm);
  const tip = pm !== null && airTip(pm, updated);
  const sun = dayProgress(today.sunrise, today.sunset, updated);
  const snow = snowDepth >= 0.005;
  return (
    <div className={styles.forecast}>
      {hours.length > 0 && (
        <ol aria-label="Hourly forecast" className={styles.hours}>
          {hours.map((hour, i) => (
            <li key={i}>
              <span>{i === 0 ? "Now" : hour.time}</span>
              <WeatherIcon code={i === 0 ? weather.code : hour.code} isDay={i === 0 ? weather.isDay : hour.isDay} size={26} />
              <strong>{degrees(i === 0 ? weather.temp : hour.temp)}</strong>
            </li>
          ))}
        </ol>
      )}
      <dl className={styles.readings}>
        <div>
          <dt>Feels like</dt>
          <dd>{degrees(weather.feels)}</dd>
          <dd>Humidity {humidity === null ? "–" : `${Math.round(humidity)}%`}</dd>
        </div>
        <div>
          <dt>Wind</dt>
          <dd>{windKmh === null ? "–" : Math.round(windKmh)} <small>km/h</small></dd>
          {windDir !== null && (
            <dd>
              <svg viewBox="0 0 10 10" width={10} height={10} aria-hidden style={{ transform: `rotate(${windDir + 180}deg)` }}>
                <path fill="currentColor" d="M5 0 9 9 5 7 1 9z" />
              </svg>{" "}
              from {compass(windDir)}
            </dd>
          )}
        </div>
        <div>
          <dt>Air quality</dt>
          <dd><i style={{ background: colour }} />{quality}</dd>
          <dd>PM2.5 {pm === null ? "–" : `${Math.round(pm)} µg/m³`}</dd>
        </div>
        <div>
          <dt>{snow ? "Snow" : "Rain today"}</dt>
          <dd>{snow ? <>{Math.round(snowDepth * 100)} <small>cm</small></> : today.rainChance === null ? "–" : `${today.rainChance}%`}</dd>
          <dd>{snow ? "on the ground" : today.rainMm === null ? "chance" : `${today.rainMm.toFixed(1)} mm expected`}</dd>
        </div>
      </dl>
      {tip && <div className={styles.tip}>{tip}</div>}
      {today.sunrise && today.sunset && (
        <div className={styles.sun}>
          <span title="Sunrise">↑ {today.sunrise}</span>
          <svg viewBox="0 0 100 24" width={100} height={24} aria-hidden>
            <path d="M2 22 Q50 -8 98 22" fill="none" stroke="currentColor" strokeWidth={1.3} strokeDasharray="2 3" />
            {sun !== null && <circle cx={2 + 96 * sun} cy={22 - 60 * sun * (1 - sun)} r={4} fill="#e7a12b" />}
          </svg>
          <span title="Sunset">{today.sunset} ↓</span>
        </div>
      )}
      <div className={styles.source}>
        {showing && !failed
          ? `Now in Prishtinë · Map shows ${showing}`
          : `${failed ? "Last known weather" : "Updated"} ${updated} · Open-Meteo`}
      </div>
    </div>
  );
}
