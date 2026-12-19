import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const url = process.env.MAP_URL || "http://127.0.0.1:3000/";
const forecast = {
  current: {
    time: "2026-01-05T08:15", temperature_2m: 2, apparent_temperature: -1,
    relative_humidity_2m: 81, wind_speed_10m: 11, wind_direction_10m: 225,
    weather_code: 61, rain: 1, is_day: 1,
  },
  hourly: {
    time: ["08", "09", "10", "11", "12", "13"].map(hour => `2026-01-05T${hour}:00`),
    temperature_2m: [1, 3, 5, 5, 6, 7], weather_code: [61, 3, 45, 2, 1, 0], is_day: [1, 1, 1, 1, 1, 1],
  },
  daily: {
    sunrise: ["2026-01-05T07:00"], sunset: ["2026-01-05T16:12"],
    temperature_2m_max: [7], temperature_2m_min: [-2],
    precipitation_probability_max: [75], precipitation_sum: [4.5],
  },
};

let browser;
before(async () => {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: process.platform === "darwin" ? ["--use-angle=metal"] : [],
  });
});
after(async () => browser?.close());

async function openMap(t, width, height, { snow = false, air = true } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce", hasTouch: true });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  page.setDefaultTimeout(10000);
  await page.route("https://api.open-meteo.com/**", route => route.fulfill({
    json: { ...forecast, current: { ...forecast.current, snow_depth: snow ? 0.03 : 0 } },
  }));
  await page.route("https://air-quality-api.open-meteo.com/**", route => air
    ? route.fulfill({ json: { current: { pm2_5: 34, european_aqi: 54 } } })
    : route.abort());
  await page.goto(url);
  const panel = page.getByRole("region", { name: "Map controls" });
  const button = name => panel.getByRole("button", { name, exact: true });
  const slider = name => panel.getByRole("slider", { name });
  const summary = button("Today’s forecast");
  await panel.waitFor();
  return { page, panel, button, slider, summary };
}

test("The live forecast stays independent of the map sliders", async t => {
  const { page, panel, button, slider, summary } = await openMap(t, 1360, 850);
  await summary.waitFor();
  assert.equal(await summary.getAttribute("aria-expanded"), "true");
  const hours = panel.getByRole("list", { name: "Hourly forecast" }).getByRole("listitem");
  assert.equal(await hours.count(), 6);
  assert.match(await hours.first().innerText(), /Now\s+2°/);
  for (const reading of ["High 7° · Low -2°", "Humidity 81%", "11 km/h", "from SW", "Moderate",
    "PM2.5 34 µg/m³", "75%", "4.5 mm expected", "07:00", "16:12", "08:15 · Open-Meteo"]) {
    assert.ok((await panel.innerText()).includes(reading), reading);
  }
  const bounds = await panel.boundingBox();
  assert.ok(bounds.width * bounds.height <= 292 * 373 + 300 * 456);
  await slider("Date").press("Home");
  await slider("Local time").press("End");
  await panel.getByText("Now in Prishtinë · Map shows 1 Jan, 23:59").waitFor();
  await button("Weather & air").click();
  await slider("PM2.5").press("End");
  await slider("Rain").press("Home");
  await slider("Snow").press("End");
  assert.equal(await slider("PM2.5").inputValue(), "250");
  await panel.getByText("PM2.5 34 µg/m³").waitFor();
  await button("Go live").click();
  assert.equal(await slider("PM2.5").inputValue(), "34");
  await summary.press("Enter");
  assert.equal(await hours.count(), 0);
  await page.reload();
  await summary.waitFor();
  assert.equal(await summary.getAttribute("aria-expanded"), "false");
});

test("A phone starts folded and keeps weather and traffic in one scrollable panel", async t => {
  const { panel, button, summary, slider } = await openMap(t, 390, 844, { snow: true, air: false });
  await panel.locator("header").getByText("2°", { exact: true }).waitFor();
  assert.ok((await panel.boundingBox()).height <= 65);
  await button("Show controls").tap();
  assert.equal(await summary.getAttribute("aria-expanded"), "false");
  assert.ok(await panel.evaluate(el => el.scrollHeight <= el.clientHeight));
  await summary.tap();
  await panel.getByText("3 cm").waitFor();
  await panel.getByText("Unavailable").waitFor();
  assert.ok((await panel.boundingBox()).height <= 371);
  await button("Weather & air").tap();
  await slider("Snow").press("End");
  const traffic = panel.getByRole("switch", { name: "Simulated traffic" });
  await traffic.tap();
  assert.equal(await traffic.getAttribute("aria-checked"), "false");
  await button("Hide controls").tap();
  assert.ok((await panel.boundingBox()).height <= 65);
  await button("Show controls").tap();
  await summary.tap();
  assert.equal(await slider("Snow").inputValue(), "100");
});
