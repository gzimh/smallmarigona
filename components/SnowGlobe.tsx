import { useEffect, useLayoutEffect, useRef } from "react";
import { drawShell, drawTerrain } from "@/lib/map/globe";
import { globeDiameter } from "@/lib/map/globeZoom";
import styles from "./LiveMap.module.css";

export default function SnowGlobe({ night, mask, shake }: {
  night: boolean;
  mask: HTMLCanvasElement | null;
  shake: number;
}) {
  const terrain = useRef<HTMLCanvasElement>(null);
  const surround = useRef<HTMLCanvasElement>(null);
  const flakes = useRef<HTMLCanvasElement>(null);
  const impulse = useRef(0);

  useLayoutEffect(() => {
    const prepare = (canvas: HTMLCanvasElement) => {
      const width = globeDiameter(innerWidth, innerHeight);
      const dpr = Math.min(2, window.devicePixelRatio);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      const g = canvas.getContext("2d")!;
      const scale = width * dpr / 1000;
      g.translate(innerWidth * .5 * dpr, innerHeight * .46 * dpr);
      g.scale(scale, scale);
      return g;
    };
    const paint = () => {
      const size = globeDiameter(innerWidth, innerHeight);
      drawTerrain(prepare(terrain.current!), night, mask);
      drawShell(prepare(surround.current!), innerWidth * 1000 / size, innerHeight * 1000 / size);
    };
    paint();
    window.addEventListener("resize", paint);
    return () => window.removeEventListener("resize", paint);
  }, [night, mask]);

  useEffect(() => { if (shake) impulse.current = 1; }, [shake]);

  useEffect(() => {
    const canvas = flakes.current!;
    const g = canvas.getContext("2d")!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const particles = Array.from({ length: 775 }, () => {
      const radius = 485 * Math.sqrt(Math.random());
      const angle = Math.random() * Math.PI * 2;
      return {
        radius, angle, y: (Math.random() - .5) * 960,
        size: .8 + Math.random() ** 3 * 3.15, speed: 15 + Math.random() * 35,
        phase: Math.random() * Math.PI * 2,
      };
    });
    let raf = 0, last = 0;
    const tick = (now: number) => {
      const dt = Math.min(.05, (now - last) / 1000);
      last = now;
      const force = impulse.current;
      impulse.current *= Math.exp(-dt * 1.1);
      g.clearRect(0,0,1000,1000);
      g.fillStyle = "white";
      for (const p of particles) {
        const wave = Math.sin(p.phase + now * .001);
        p.angle += dt * (.05 * wave + force * (1.6 + p.speed / 40));
        p.y += dt * (p.speed - force * (280 + 160 * wave));
        if (p.y > 490) p.y -= 980;
        if (p.y < -490) p.y += 980;
        const x = p.radius * Math.cos(p.angle), z = p.radius * Math.sin(p.angle);
        const distance = Math.hypot(x,p.y,z);
        if (distance > 490 || p.y > 391 || (z < 0 && p.y > -140)) continue;
        const size = p.size * (1 + z / 600);
        g.globalAlpha = Math.min(1,(490-distance)/55) * (.63 + z/1700);
        g.beginPath();
        g.arc(500+x,500+p.y,size,0,2*Math.PI);
        g.fill();
      }
      if (!reduced.matches) raf = requestAnimationFrame(tick);
    };
    const reset = () => {
      cancelAnimationFrame(raf);
      tick(performance.now());
    };
    reset();
    reduced.addEventListener("change", reset);
    return () => {
      cancelAnimationFrame(raf);
      reduced.removeEventListener("change", reset);
    };
  }, []);

  return (
    <>
      <canvas className={styles.terrain} ref={terrain} aria-hidden="true" />
      <canvas className={styles.flakes} width={1000} height={1000} ref={flakes} aria-hidden="true" />
      <canvas className={styles.surround} ref={surround} aria-hidden="true" />
    </>
  );
}
