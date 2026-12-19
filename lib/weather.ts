import type { Weather } from "./types";

const WMO: Record<number, string> = {
  0: "clear", 1: "mostly clear", 2: "partly cloudy", 3: "overcast", 45: "fog", 48: "fog",
  51: "drizzle", 53: "drizzle", 55: "drizzle", 61: "light rain", 63: "rain", 65: "heavy rain",
  66: "freezing rain", 67: "freezing rain", 71: "light snow", 73: "snow", 75: "heavy snow", 77: "snow grains",
  80: "showers", 81: "showers", 82: "heavy showers", 85: "snow showers", 86: "snow showers",
  95: "thunderstorm", 96: "thunderstorm", 99: "thunderstorm",
};

/** Hours and minutes of an Open-Meteo local time ("2026-12-08T07:12" -> "07:12"). */
const clock = (iso: string | undefined) => (iso ? iso.slice(11, 16) : "");

/** Current weather and the next six hours in Prishtinë time. */
export async function fetchWeather(lat: number, lon: number): Promise<Weather> {
  const [f, a] = await Promise.all([
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
        "&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,rain,snowfall,snow_depth," +
        "weather_code,wind_speed_10m,wind_direction_10m,visibility,is_day" +
        "&hourly=temperature_2m,weather_code,is_day&forecast_hours=6" +
        "&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,precipitation_sum" +
        "&forecast_days=1&timezone=Europe%2FBelgrade",
    ).then((r) => r.json()),
    fetch(
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=pm2_5,european_aqi`,
    ).then((r) => r.json()).catch(() => null),
  ]);
  const c = f.current;
  if (c?.temperature_2m == null || c.weather_code == null) throw new Error("Weather unavailable");
  const d = f.daily ?? {};
  const wet = c.rain || c.precipitation || 0;
  const code: number = c.weather_code;
  const vis: number = c.visibility ?? 20000;
  const hourly = f.hourly ?? {};
  const times: string[] = hourly.time ?? [];
  const hours = times.slice(0, 6).map((time, i) => ({
    time: time.slice(11, 13),
    temp: hourly.temperature_2m?.[i] ?? null,
    code: hourly.weather_code?.[i] ?? c.weather_code,
    isDay: hourly.is_day?.[i] === 1,
  }));
  return {
    temp: c.temperature_2m,
    desc: WMO[code] || `weather ${code}`,
    code,
    rain: wet > 0 ? Math.min(1, 0.35 + wet / 4) : 0,
    snow: Math.max(Math.min(1, (c.snow_depth || 0) / 0.05), c.snowfall > 0 ? 0.6 : 0),
    snowDepth: c.snow_depth ?? 0,
    fog: Math.max(code === 45 || code === 48 ? 0.7 : 0, Math.min(1, Math.max(0, (2500 - vis) / 2200))),
    windKmh: c.wind_speed_10m ?? null,
    windDir: c.wind_direction_10m ?? null,
    pm: a?.current?.pm2_5 ?? null,
    aqi: a?.current?.european_aqi ?? null,
    feels: c.apparent_temperature ?? null,
    humidity: c.relative_humidity_2m ?? null,
    isDay: c.is_day === 1,
    today: {
      high: d.temperature_2m_max?.[0] ?? null,
      low: d.temperature_2m_min?.[0] ?? null,
      sunrise: clock(d.sunrise?.[0]),
      sunset: clock(d.sunset?.[0]),
      rainChance: d.precipitation_probability_max?.[0] ?? null,
      rainMm: d.precipitation_sum?.[0] ?? null,
    },
    updated: clock(c.time),
    hours,
  };
}
