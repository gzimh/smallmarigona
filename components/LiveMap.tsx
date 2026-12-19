"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BuildingOverlay, BuildingPicker } from "@/lib/map/buildings";
import { HeightField } from "@/lib/map/heightfield";
import { LandmarkLayer, type Landmark, type LandmarksFile } from "@/lib/map/landmarks";
import { PerimeterBlur } from "@/lib/map/perimeterBlur";
import { MapRenderer, pickTileFormat } from "@/lib/map/renderer";
import { TiledData, TileLoader } from "@/lib/map/tiles";
import { lightingFor, sunElevation } from "@/lib/sun";
import { dateForMinutes, localMinutesNow, localWeekdayNow } from "@/lib/time";
import { profileAt, typicalDemand, weatherEffect, type TrafficProfile } from "@/lib/traffic/demand";
import { RoadNetwork, type RoadsFile } from "@/lib/traffic/network";
import { TrafficRenderer } from "@/lib/traffic/render";
import { TrafficSim } from "@/lib/traffic/sim";
import type { Building, BuildingsFile, Conditions, MapMeta, Weather } from "@/lib/types";
import { fetchWeather } from "@/lib/weather";
import BuildingCard from "./BuildingCard";
import CloudIntro, { introOver, introScale } from "./CloudIntro";
import ControlPanel from "./ControlPanel";
import SnowGlobe from "./SnowGlobe";
import { GlobeZoom, globeDiameter } from "@/lib/map/globeZoom";
import MapTools from "./MapTools";
import { Villa } from "./MapIcons";
import styles from "./LiveMap.module.css";

const compactQuery = "(max-width: 900px), (max-height: 520px)";
const compact = () => window.matchMedia(compactQuery).matches;

const DATA = "/data";
const PLAY_MINUTES_PER_SECOND = 48; // a full day in 30 s
/** Traffic runs this many times faster than real time while playing a day (a timelapse). */
const TIMELAPSE_SPEED = 25;
/** Simulated seconds advanced per substep (keeps car following stable at high speed). */
const SIM_SUBSTEP = 0.1;
const WEATHER_REFRESH_MS = 10 * 60 * 1000;
const CLOCK_REFRESH_MS = 30 * 1000;
const CLICK_SLOP_PX = 5;
/** Photo frame: redraw at most this often (a Raspberry Pi doesn't need 60 fps of a slow world). */
const FRAME_FPS = 30;
/** Photo frame: reload once a day (picks up new versions, clears any slow leak). */
const FRAME_RELOAD_MS = 24 * 60 * 60 * 1000;

type LoadState = { kind: "loading" } | { kind: "missing" } | { kind: "error"; message: string } | { kind: "ready" };

const smogFromPm = (pm: number) => Math.min(1, Math.max(0, (pm - 12) / 160));
const getJson = <T,>(url: string): Promise<T | null> => fetch(url).then((r) => (r.ok ? (r.json() as Promise<T>) : null)).catch(() => null);


interface World {
  buildings: BuildingsFile;
  picker: BuildingPicker;
  landmarks: LandmarkLayer | null;
}

/**
 * Marigona, illustrated, with live sun, weather and traffic, inside a blurred photo of its surroundings.
 * `frame`: photo-frame mode — no controls or interaction, a slow camera drift, always live.
 */
export default function LiveMap({ frame = false }: { frame?: boolean }) {
  const mapCanvas = useRef<HTMLCanvasElement>(null);
  const overlayCanvas = useRef<HTMLCanvasElement>(null);
  const blurLayer = useRef<HTMLDivElement>(null);
  const renderer = useRef<MapRenderer | null>(null);
  const worldRef = useRef<World | null>(null);

  const [load, setLoad] = useState<LoadState>({ kind: "loading" });
  const [meta, setMeta] = useState<MapMeta | null>(null);
  const [places, setPlaces] = useState<Landmark[]>([]);
  const [labels, setLabels] = useState(true);
  const pins = useRef<HTMLDivElement>(null);
  const pickVersion = useRef(0);
  const [conditions, setConditions] = useState<Conditions>({ minutes: 0, rain: 0, snow: 0, pm: 10 });
  const [live, setLive] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [weather, setWeather] = useState<Weather | null>(null);
  const [weatherFailed, setWeatherFailed] = useState(false);
  const [selected, setSelected] = useState<{ building?: Building; landmark: Landmark | null } | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [globe, setGlobe] = useState(!frame);
  const [shake, setShake] = useState(0);
  const [mask, setMask] = useState<HTMLCanvasElement | null>(null);
  const worldLayer = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const camera = useRef<GlobeZoom | null>(null);
  const [trafficAvailable, setTrafficAvailable] = useState(false);
  const [trafficOn, setTrafficOn] = useState(true);
  const [cars, setCars] = useState(0);
  const [trafficSource, setTrafficSource] = useState<"google" | "typical">("typical");
  const [dim, setDim] = useState(0);
  // the opening fall through the clouds: when it started (performance.now()), and whether it's over
  const [introStart, setIntroStart] = useState<number | null>(null);
  const [introDone, setIntroDone] = useState(false);
  const introStartRef = useRef<number | null>(null);

  // Mirrors of state for the animation loop and event handlers (which must not re-subscribe every change).
  const conditionsRef = useRef(conditions);
  const liveRef = useRef(live);
  const playingRef = useRef(playing);
  const weatherRef = useRef(weather);
  const trafficOnRef = useRef(trafficOn);
  const selectedRef = useRef(0);
  const hoveredRef = useRef(0);
  useEffect(() => { trafficOnRef.current = trafficOn; }, [trafficOn]);
  useEffect(() => { conditionsRef.current = conditions; }, [conditions]);
  useEffect(() => { liveRef.current = live; }, [live]);
  useEffect(() => { playingRef.current = playing; }, [playing]);
  useEffect(() => { weatherRef.current = weather; }, [weather]);

  const applyLive = useCallback((w: Weather | null) => {
    setConditions({ minutes: localMinutesNow(), rain: w?.rain ?? 0, snow: w?.snow ?? 0, pm: w?.pm ?? 10 });
  }, []);

  /** A landmark can be a building or a point on the map. Both share one card and URL. */
  const select = useCallback((target: number | Landmark | null) => {
    pickVersion.current++;
    const world = worldRef.current;
    const id = typeof target === "number" ? target : target?.building;
    const building = id ? world?.buildings.buildings[id - 1] : undefined;
    const landmark = typeof target === "number" ? world?.landmarks?.forBuilding(target) ?? null : target;
    if ((building || landmark) && compact()) setPanelOpen(false);
    selectedRef.current = building?.id ?? 0;
    setSelected(building || landmark ? { building, landmark } : null);
    const hash = building ? `#b=${building.osm}` : landmark ? `#l=${landmark.id}` : "";
    history.replaceState(null, "", location.pathname + location.search + hash);
  }, []);

  // ------------------------------------------------------------------ setup, data, render loop
  useEffect(() => {
    const canvas = mapCanvas.current!;
    const ov = overlayCanvas.current!;
    let cancelled = false;
    let raf = 0;
    const timers: ReturnType<typeof setInterval>[] = [];
    const cleanups: (() => void)[] = [];

    let view: MapRenderer;
    try {
      view = new MapRenderer(canvas);
    } catch (e) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reporting a one-off init failure
      setLoad({ kind: "error", message: (e as Error).message });
      return;
    }
    renderer.current = view;
    let blur: PerimeterBlur | null = null;

    (async () => {
      const m = await getJson<MapMeta>(`${DATA}/meta.json`);
      if (cancelled) return;
      if (!m?.pyramid?.layers?.day || !m.tiles) return setLoad({ kind: "missing" });
      const startInGlobe = !frame && !location.hash && !new URLSearchParams(location.search).has("perimeter");
      const zoom = new GlobeZoom(view, worldLayer.current!, scene.current!, startInGlobe);
      camera.current = zoom;
      setGlobe(startInGlobe);
      const L = m.layers, TILES = `${DATA}/tiles/${m.tiles}`;
      const loader = new TileLoader(8);
      const format = await pickTileFormat(m.pyramid.formats);
      if (cancelled) return;
      view.setPyramid(m.size, m.pyramid, TILES, loader, format);
      const image = (file: string) => fetch(`${DATA}/${file}`).then((r) => r.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: "none" }));
      // the surroundings under the map (without them the map just ends at its edge)
      const backdrop = m.backdrop;
      const backdropLoaded = backdrop
        ? image(backdrop.file).then((img) => { if (!cancelled) view.setBackdrop(img, backdrop.rect); img.close(); }).catch(() => {})
        : null;
      // the blur layer on top: clear inside the neighbourhood's perimeter, more blurred further out
      // (?perimeter also draws the perimeter line)
      const per = m.perimeter;
      let perimeterLoaded: Promise<void> | null = null;
      if (per && blurLayer.current) {
        const el = blurLayer.current;
        perimeterLoaded = image(per.file).then((img) => {
          if (cancelled) return img.close();
          blur = new PerimeterBlur(el, img, per.rect, m.mpp, new URLSearchParams(location.search).has("perimeter"), m.size);
          setMask(blur.globeMask);
          img.close();
        }).catch(() => {});
      }
      const [bf, roads, profile, parked, lmFile] = await Promise.all([
        getJson<BuildingsFile>(`${DATA}/${L.buildings}`),
        L.roads ? getJson<RoadsFile>(`${DATA}/${L.roads}`) : null,
        L.trafficProfile ? getJson<TrafficProfile>(`${DATA}/${L.trafficProfile}`) : null,
        L.parkedCars ? getJson<{ cars: [number, number, number, number, string | null][] }>(`${DATA}/${L.parkedCars}`) : null,
        L.landmarks ? getJson<LandmarksFile>(`${DATA}/${L.landmarks}`) : null,
      ]);
      if (cancelled) return;
      if (!bf) return setLoad({ kind: "missing" });
      const octx = ov.getContext("2d")!;
      let weekday = localWeekdayNow();
      const phone = Math.min(window.innerWidth, window.innerHeight) < 700;

      const idTiles = new TiledData(loader, `${TILES}/idmap`, m.data.idmap);
      const heightTiles = m.data.height ? new TiledData(loader, `${TILES}/height`, m.data.height) : null;
      const overlay = new BuildingOverlay(ov, bf, view);
      const landmarks = lmFile ? new LandmarkLayer(lmFile, view, bf) : null;
      worldRef.current = { buildings: bf, picker: new BuildingPicker(idTiles), landmarks };
      let sim: TrafficSim | null = null, traffic: TrafficRenderer | null = null;
      if (roads) {
        const net = new RoadNetwork(roads);
        sim = new TrafficSim(net);
        // phones: fewer simulated cars (they're tiny on a small screen, and it saves battery)
        if (phone) sim.densityScale = 0.65;
        traffic = new TrafficRenderer(sim, net, view, heightTiles ? new HeightField(heightTiles) : null);
        if (parked) traffic.setParkedCars(parked.cars);
        setTrafficAvailable(true);
      }
      if (profile) setTrafficSource("google");
      // debug hooks for scripted checks (.context probes)
      Object.assign(window as unknown as Record<string, unknown>, { __kosmapsTraffic: sim, __kosmapsView: view, __kosmapsLoader: loader });

      const trafficInputs = () => {
        const c = conditionsRef.current;
        const w = weatherEffect(c.rain, c.snow);
        // Google's typical week if it was harvested, else the hand-tuned profile
        const base = profile ? profileAt(profile, c.minutes, weekday) : { demand: typicalDemand(c.minutes, weekday), speed: 1 };
        return { demand: base.demand * w.demand, speedFactor: base.speed * w.speed };
      };

      const resize = () => {
        view.resize(canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio);
        overlay.resize();
        if (frame) view.home();
        else zoom.resize(compact() ? 0 : 292 * view.dpr);
      };
      resize();
      const observer = new ResizeObserver(resize);
      observer.observe(canvas);
      cleanups.push(() => observer.disconnect());

      setMeta(m);
      if (!frame) {
        setPlaces(lmFile?.landmarks ?? []);
        const size = window.matchMedia(compactQuery);
        const adjustPanel = () => setPanelOpen(!zoom.inGlobe && !size.matches);
        adjustPanel();
        size.addEventListener("change", adjustPanel);
        cleanups.push(() => size.removeEventListener("change", adjustPanel));
        const lmHash = location.hash.match(/l=([a-z_]+)/);
        const lm = lmHash && landmarks?.file.landmarks.find((l) => l.id === lmHash[1]);
        if (lm) select(lm);
        const hash = location.hash.match(/b=([a-z]+\/\d+)/);
        const b = hash && bf.buildings.find((x) => x.osm === hash[1]);
        if (b) select(b.id);
      }
      applyLive(null);
      conditionsRef.current = { ...conditionsRef.current, minutes: localMinutesNow() };
      sim?.seedCars(trafficInputs());
      setLoad({ kind: "ready" });

      const refreshWeather = async () => {
        try {
          const w = await fetchWeather(m.lat, m.lon);
          if (cancelled) return;
          weatherRef.current = w;
          setWeather(w);
          setWeatherFailed(false);
          if (liveRef.current) applyLive(w);
        } catch {
          if (!cancelled) setWeatherFailed(true);   // offline: the sun and traffic still follow the clock
        }
      };
      refreshWeather();
      timers.push(setInterval(refreshWeather, WEATHER_REFRESH_MS));
      timers.push(setInterval(() => {
        weekday = localWeekdayNow();
        if (liveRef.current) setConditions((c) => ({ ...c, minutes: localMinutesNow() }));
      }, CLOCK_REFRESH_MS));
      if (sim && !frame) {
        setCars(sim.cars.length);
        timers.push(setInterval(() => setCars(sim.cars.length), 1000));
      }

      let wasGlobe = startInGlobe;
      const introRef = { done: false };
      let last = performance.now();
      let timeScale = 1;
      let lastDim = -1;
      const t0 = last;
      const tick = (now: number) => {
        raf = requestAnimationFrame(tick);
        if (frame && now - last < 1000 / FRAME_FPS - 2) return;
        const dt = (now - last) / 1000;
        last = now;
        const t = (now - t0) / 1000;
        if (playingRef.current) {
          const c = { ...conditionsRef.current, minutes: (conditionsRef.current.minutes + dt * PLAY_MINUTES_PER_SECOND) % 1440 };
          conditionsRef.current = c;
          setConditions(c);
        }
        // the intro: zoom in from further out to the home view while the clouds part
        const intro = !introRef.done;
        if (frame) {
          if (intro) introRef.done = introOver(introStartRef.current, now);
          // a slow drift around the home view: never still, never far
          view.home();
          const S = m.size;
          const s = view.scale * (1.04 + 0.03 * Math.sin(t / 97));
          view.lookAt(S / 2 + S * 0.015 * Math.sin(t / 71), S / 2 + S * 0.012 * Math.sin(t / 53 + 1),
            intro ? introScale(introStartRef.current, now, s, view.minZoom) : s);
        } else if (!startInGlobe && !introRef.done) {
          introRef.done = introOver(introStartRef.current, now);
          zoom.home();
          const home = view.scale;
          view.lookAt(view.off[0] + view.width / home / 2, view.off[1] + view.height / home / 2,
            introScale(introStartRef.current, now, home, view.minZoom));
        }
        const glass = frame ? 0 : zoom.update(dt);
        if (wasGlobe !== zoom.inGlobe) {
          wasGlobe = zoom.inGlobe;
          setGlobe(wasGlobe);
          setPanelOpen(!wasGlobe && !compact());
          hoveredRef.current = 0;
          pickVersion.current++;
          canvas.style.cursor = "";
          if (wasGlobe && location.hash) select(null);
          if (!wasGlobe) setShake(0);
        }
        const c = conditionsRef.current;
        const elev = sunElevation(dateForMinutes(c.minutes), m.lat, m.lon);
        const { nightK } = lightingFor(elev);
        const uniforms = { nightK, rain: c.rain, snow: c.snow + glass * Math.max(0, .68 - c.snow), smog: smogFromPm(c.pm), time: t };
        view.draw(uniforms, zoom.inGlobe);
        if (zoom.blur > 0) blur?.update(view, zoom.blur);
        // photo frame: dim the screen at night so it doesn't light up the room
        if (frame) {
          const d = Math.round(nightK * 45) / 100;
          if (d !== lastDim) { lastDim = d; setDim(d); }
        }

        octx.clearRect(0, 0, ov.width, ov.height);
        // timelapse: ease the traffic speed up / down when play starts / stops
        timeScale += ((playingRef.current ? TIMELAPSE_SPEED : 1) - timeScale) * Math.min(1, dt * 3);
        const simDt = trafficOnRef.current ? Math.min(1, dt * timeScale) : 0;   // cap: a backgrounded tab returns with a huge dt
        if (sim && simDt > 0) {
          const inputs = trafficInputs();
          for (let left = simDt; left > 1e-6; left -= SIM_SUBSTEP) sim.step(Math.min(SIM_SUBSTEP, left), inputs);
        }
        // CPU data tiles (building ids for clicks, heights for hiding cars) for what's on screen
        const [vx, vy] = view.off, vw = view.width / view.scale, vh = view.height / view.scale;
        if (!frame) idTiles.prefetch(vx, vy, vx + vw, vy + vh);
        heightTiles?.prefetch(vx, vy, vx + vw, vy + vh);
        // parked cars are scenery and always drawn; the Traffic button only hides moving vehicles
        traffic?.draw(octx, simDt, uniforms, trafficOnRef.current);
        overlay.draw(selectedRef.current, hoveredRef.current);
        if (!frame) landmarks?.update(pins.current);
      };
      raf = requestAnimationFrame(tick);

      // start the fall through the clouds once the map, its surroundings and the blur are on screen
      // (or after a few seconds, whatever is still loading)
      Promise.race([
        Promise.all([view.ready, backdropLoaded, perimeterLoaded]),
        new Promise((r) => setTimeout(r, 6000)),
      ]).then(() => {
        if (cancelled) return;
        introStartRef.current = performance.now();
        setIntroStart(introStartRef.current);
        (window as unknown as Record<string, unknown>).__kosmapsIntroStart = introStartRef.current;
      });

      if (frame) {
        // keep the screen on; the browser drops the lock when the tab is hidden, so take it again
        let lock: WakeLockSentinel | null = null;
        const wake = async () => {
          try { if (document.visibilityState === "visible") lock = await navigator.wakeLock?.request("screen"); } catch { /* not supported */ }
        };
        wake();
        document.addEventListener("visibilitychange", wake);
        const reload = setTimeout(() => location.reload(), FRAME_RELOAD_MS);
        cleanups.push(() => {
          document.removeEventListener("visibilitychange", wake);
          clearTimeout(reload);
          lock?.release().catch(() => {});
        });
      }
    })().catch((e) => {
      if (!cancelled) setLoad({ kind: "error", message: (e as Error).message });
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      timers.forEach(clearInterval);
      cleanups.forEach((f) => f());
      view.dispose();
      blur?.dispose();
      camera.current = null;
      renderer.current = null;
      worldRef.current = null;
    };
  }, [applyLive, select, frame]);

  // ------------------------------------------------------------------ input: pan, zoom, pick
  const pointers = useRef(new Map<number, [number, number]>());
  const pinchDist = useRef<number | null>(null);
  const pinTap = useRef(false);
  const downAt = useRef<[number, number] | null>(null);

  useEffect(() => {
    if (frame || !introDone) return;
    const overMap = (e: Event) => e.target === mapCanvas.current || scene.current?.contains(e.target as Node)
      || pins.current?.contains(e.target as Node) || e.target === worldLayer.current?.parentElement;
    const onWheel = (e: WheelEvent) => {
      if (!overMap(e)) return;
      e.preventDefault();
      const step = e.ctrlKey ? .01 : e.deltaMode === 1 ? .05 : e.deltaMode === 2 ? .7 : .0025;
      camera.current?.zoom(e.clientX, e.clientY, Math.exp(Math.max(-2, Math.min(2, -e.deltaY * step))));
    };
    // Safari reports a cumulative scale for trackpad pinches. Touchscreens use the pointer pair below.
    let gestureScale = 1;
    const onGesture = (event: Event) => {
      if (!overMap(event)) return;
      event.preventDefault();
      const e = event as MouseEvent & { scale: number };
      if (event.type === "gesturestart") gestureScale = 1;
      else if (pointers.current.size < 2 && e.scale > 0) {
        camera.current?.zoom(e.clientX, e.clientY, e.scale / gestureScale);
        gestureScale = e.scale;
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector("dialog[open]")) return;
      if (e.key === "Escape") return select(0);
      if (e.target instanceof HTMLInputElement || (e.target instanceof Element && e.target.closest("aside"))) return;
      const v = renderer.current;
      if (!v) return;
      if (e.key === "+" || e.key === "=") camera.current?.zoom(innerWidth / 2, innerHeight / 2, 1.25);
      if (e.key === "-") camera.current?.zoom(innerWidth / 2, innerHeight / 2, .8);
      if (camera.current?.inGlobe) return;
      const step = 120 / v.scale;
      if (e.key === "ArrowLeft") v.off[0] -= step;
      if (e.key === "ArrowRight") v.off[0] += step;
      if (e.key === "ArrowUp") v.off[1] -= step;
      if (e.key === "ArrowDown") v.off[1] += step;
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("gesturestart", onGesture, { passive: false });
    window.addEventListener("gesturechange", onGesture, { passive: false });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("gesturestart", onGesture);
      window.removeEventListener("gesturechange", onGesture);
      window.removeEventListener("keydown", onKey);
    };
  }, [select, introDone, frame]);

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement | HTMLButtonElement>) => {
    if (e.button !== 0) return;
    pickVersion.current++;
    pinTap.current = false;
    // Keep the same capture target when the glass or a label disappears mid-pinch.
    const capture = camera.current?.inGlobe || pointers.current.size ? mapCanvas.current! : e.currentTarget;
    capture.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
    downAt.current = pointers.current.size === 1 ? [e.clientX, e.clientY] : null;
    if (pointers.current.size === 2) {
      // Transfer a pinch that started on a pin to the canvas before hiding the pins.
      for (const id of pointers.current.keys()) mapCanvas.current!.setPointerCapture(id);
      const [a, b] = [...pointers.current.values()];
      pinchDist.current = Math.hypot(a[0] - b[0], a[1] - b[1]);
    }
    if (!camera.current?.inGlobe) e.currentTarget.style.cursor = "grabbing";
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement | HTMLButtonElement>) => {
    const ptrs = pointers.current;
    const prev = ptrs.get(e.pointerId);
    if (!prev) {
      if (camera.current?.inGlobe || ptrs.size || e.currentTarget !== mapCanvas.current) return;
      const px = renderer.current?.imagePixelAt(e.clientX, e.clientY);
      hoveredRef.current = px ? worldRef.current?.picker.at(...px) ?? 0 : 0;
      e.currentTarget.style.cursor = hoveredRef.current ? "pointer" : "grab";
      return;
    }
    const start = downAt.current;
    if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) >= CLICK_SLOP_PX) downAt.current = null;
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 1 && !camera.current?.inGlobe) renderer.current?.panBy(e.clientX - prev[0], e.clientY - prev[1]);
    else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinchDist.current && d) camera.current?.zoom((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, d / pinchDist.current);
      pinchDist.current = d;
    }
  };

  const onPointerUp = async (e: React.PointerEvent<HTMLCanvasElement | HTMLButtonElement>) => {
    if (!pointers.current.delete(e.pointerId)) return;
    pinchDist.current = null;
    e.currentTarget.style.cursor = "";
    const d = downAt.current;
    downAt.current = null;
    if (e.type === "pointercancel" || !d || Math.hypot(e.clientX - d[0], e.clientY - d[1]) >= CLICK_SLOP_PX) return;
    if (camera.current?.inGlobe) {
      if (Math.hypot(e.clientX - innerWidth / 2, e.clientY - innerHeight * .46) < globeDiameter(innerWidth, innerHeight) / 2) {
        setShake(n => n + 1);
      }
      return;
    }
    if (e.currentTarget !== mapCanvas.current) {
      pinTap.current = true;
      return;
    }
    // At overview zoom the ID tiles load on demand. Keep the first tap while its tile arrives.
    const version = pickVersion.current;
    const px = renderer.current?.imagePixelAt(e.clientX, e.clientY);
    const id = px && await worldRef.current?.picker.loadAt(...px);
    if (worldRef.current && version === pickVersion.current) select(id && id !== selectedRef.current ? id : 0);
  };

  const gestures = { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp };

  // ------------------------------------------------------------------ UI
  const onSlider = (key: keyof Conditions, value: number) => {
    setConditions((c) => ({ ...c, [key]: value }));
    setLive(false);
    if (key === "minutes") setPlaying(false);
  };

  const elevation = meta ? sunElevation(dateForMinutes(conditions.minutes), meta.lat, meta.lon) : 0;
  const ready = load.kind === "ready" && introDone;
  const failed = load.kind === "missing" || load.kind === "error";

  return (
    <div className={`${styles.root} ${frame ? styles.frame : globe ? styles.inGlobe : ""}`}>
      <div className={styles.world} ref={worldLayer}>
        <canvas
          ref={mapCanvas}
          className={elevation < 0 ? `${styles.map} ${styles.night}` : styles.map}
          aria-label="Illustrated map of Marigona Residence"
          {...(!frame && ready && {
            ...gestures,
            onPointerLeave: () => { hoveredRef.current = 0; },
            onDoubleClick: (e: React.MouseEvent) => camera.current?.zoom(e.clientX, e.clientY, 2),
          })}
        />
        <canvas aria-hidden="true" ref={overlayCanvas} className={styles.overlay} />
        <div ref={blurLayer} className={styles.blur} />
      </div>
      {frame && dim > 0 && <div className={styles.dim} style={{ opacity: dim }} />}

      <div ref={scene} className={styles.scene} hidden={!globe}>
        {globe && load.kind === "ready" && <SnowGlobe night={elevation < 0} mask={mask} shake={shake} />}
        {globe && ready && (
          <button className={styles.shake} aria-label="Shake snow globe" {...gestures}
            onClick={e => { if (!e.detail) setShake(n => n + 1); }} />
        )}
      </div>

      {failed && (
        <div className={styles.message} role="alert">
          <div>
            <Villa />
            <h1>Couldn’t load Marigona</h1>
            {load.kind === "missing" ? (
              <p>Check your connection and try again. If you’re running the app locally, put the exported map files in <code>public/data/</code>. The README explains how to export them.</p>
            ) : <p>{load.message}</p>}
            <button className={styles.play} onClick={() => location.reload()}>Try again</button>
          </div>
        </div>
      )}

      {!frame && ready && meta && (
        <>
          {!globe && labels && (
            <div className={styles.pins} ref={pins}>
              {places.map(lm => (
                <button
                  key={lm.id}
                  aria-label={lm.name}
                  aria-pressed={selected?.landmark?.id === lm.id}
                  {...gestures}
                  onPointerEnter={() => { hoveredRef.current = lm.building ?? 0; }}
                  onPointerLeave={() => { hoveredRef.current = 0; }}
                  onClick={e => {
                    if (e.detail === 0 || pinTap.current) select(selected?.landmark?.id === lm.id ? null : lm);
                  }}
                >
                  <span>{lm.name}</span>
                </button>
              ))}
            </div>
          )}
          <ControlPanel
            open={panelOpen}
            onToggle={() => {
              if (!panelOpen && compact() && selected) select(0);
              setPanelOpen(!panelOpen);
            }}
            conditions={conditions}
            weather={weather}
            weatherFailed={weatherFailed}
            elevation={elevation}
            live={live}
            playing={playing}
            onChange={onSlider}
            onLive={() => {
              setLive(true);
              setPlaying(false);
              applyLive(weatherRef.current);
            }}
            onTogglePlay={() => {
              setPlaying(!playing);
              setLive(false);
            }}
            traffic={trafficAvailable ? { on: trafficOn, cars, onToggle: () => setTrafficOn(!trafficOn) } : null}
          />
          <MapTools
            globe={globe}
            onMode={() => camera.current?.toggle()}
            onZoom={(factor) => camera.current?.zoom(innerWidth / 2, innerHeight / 2, factor)}
            onHome={() => camera.current?.home()}
            labels={labels}
            onToggleLabels={places.length ? () => {
              setLabels(!labels);
              hoveredRef.current = 0;
            } : undefined}
            googleTraffic={trafficSource === "google"}
          />
          {selected && (
            <BuildingCard
              key={selected.building?.id ?? selected.landmark?.id}
              building={selected.building}
              landmark={selected.landmark}
              onClose={() => select(0)}
            />
          )}
        </>
      )}

      {!introDone && !failed && <CloudIntro start={introStart} onDone={() => setIntroDone(true)} />}
      {frame && ready && <div className={styles.credit}>Google · OpenStreetMap · Open-Meteo</div>}
    </div>
  );
}
