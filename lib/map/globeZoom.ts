import { smoothstep } from "../sun";
import type { MapRenderer } from "./renderer";

// The illustration and its cutout in the painted scenery share this projection.
// Shearing the ground keeps vertical edges of the houses upright.
export const estate = { size: .96, drop: .088, slope: -.22, depth: .92 };
export const globeDiameter = (width: number, height: number) => Math.min(.94 * width, .8 * height);

/** From the whole globe (0) to the map overview (1), then ordinary point-centred map zoom. */
export class GlobeZoom {
  private position: number;
  private target: number;
  private speed = 20;
  private anchor: [number, number] = [0, 0];
  private idle = 0;
  private homeScale = 1;
  private homeX = 0;
  private startScale = 1;
  private focus: [number, number] = [0, 0];
  private last = -1;

  constructor(private view: MapRenderer, private world: HTMLElement, private scene: HTMLElement, globe: boolean) {
    this.position = this.target = globe ? 0 : 1;
  }

  get blur() { return smoothstep(.78, 1, this.position); }
  get inGlobe() { return this.position < 1; }

  resize(inset: number) {
    const v = this.view;
    v.home();
    this.startScale = globeDiameter(v.width, v.height) * estate.size / v.imageW;
    this.homeScale = Math.max(v.minZoom, this.startScale * 1.55,
      Math.min((v.width - inset) / v.imageW, v.height / (.75 * v.imageH)));
    // At the widest aspect ratios the backdrop has no room to shift sideways.
    this.homeX = Math.max(0, Math.min(inset / 2, this.homeScale * v.imageW - v.width / 2));
    this.last = -1;
    this.home();
  }

  home() {
    const v = this.view;
    this.focus = [this.homeX, 0];
    v.lookAt(v.imageW / 2 - this.homeX / this.homeScale, v.imageH / 2, this.homeScale);
  }

  private get travel() { return Math.log(this.homeScale / this.startScale); }

  /** Continue from the current scale, including when returning from a single roof. */
  toggle() {
    if (!this.inGlobe) {
      this.position = Math.max(1, Math.log(this.view.scale / this.startScale) / this.travel);
      this.anchor = [innerWidth / 2, innerHeight / 2];
    }
    this.target = this.inGlobe ? 1 : 0;
    this.speed = 6;
  }

  zoom(x: number, y: number, factor: number) {
    if (!Number.isFinite(factor) || factor <= 0) return;
    const v = this.view;
    if (this.position === 1 && this.target === 1) {
      if (v.scale * factor >= this.homeScale) {
        v.zoomAt(x, y, factor);
        return;
      }
      this.position = this.target = Math.max(1, Math.log(v.scale / this.startScale) / this.travel);
    }
    this.anchor = [x, y];
    // Keep the part of a fast pinch that carries us past the glass.
    this.target = Math.max(0, this.target + Math.log(factor) / this.travel);
    this.idle = 0;
    this.speed = 20;
  }

  /** Update the live camera and the glass together, once per animation frame. */
  update(dt: number) {
    this.idle += dt;
    // Let the view settle on the map if a gesture ends halfway through the fade.
    if (this.idle > .24 && this.target > .6 && this.target < 1) {
      this.target = 1;
      this.speed = 10;
    }
    const previous = this.position;
    if (previous !== this.target) {
      const delta = this.target - previous;
      this.position += delta * (1 - Math.exp(-this.speed * Math.min(dt, .06)));
      if (Math.abs(delta) < .003 || matchMedia("(prefers-reduced-motion: reduce)").matches) this.position = this.target;
    }
    const v = this.view;
    if (previous >= 1 && this.position < 1) {
      v.zoomAt(...this.anchor, this.homeScale / v.scale);
      const [x, y] = v.toCanvas(v.imageW / 2, v.imageH / 2);
      this.focus = [x - v.width / 2, y - v.height / 2];
    }
    const p = Math.min(1, this.position);
    if (p !== this.last) this.project(p);
    if (this.position > 1) {
      const scale = this.startScale * Math.exp(this.travel * this.position);
      v.zoomAt(...this.anchor, scale / v.scale);
      if (this.position === this.target) this.position = this.target = 1;
    }
    return 1 - smoothstep(.34, .88, p);
  }

  private project(p: number) {
    const opacity = 1 - smoothstep(.54, .88, p);
    this.last = p;
    const v = this.view;
    const { width, height, dpr } = v;
    const diameter = globeDiameter(width, height);
    const zoom = (this.homeScale / this.startScale) ** p;
    const pan = smoothstep(.24, 1, p);
    const x = this.focus[0] * pan;
    const y = this.focus[1] * pan + (estate.drop * diameter - .04 * height) * (1 - pan);
    // Straighten the street grid as the glass leaves the screen. Enlarge the backing
    // canvas just enough to cover the corners behind the dissolving forest.
    const upright = smoothstep(.42, .78, p);
    const slope = estate.slope * (1 - upright);
    const depth = estate.depth + (1 - estate.depth) * upright;
    const cover = 1 + smoothstep(.12, .32, p) * ((1 + Math.abs(slope) * width / height) / depth - 1);
    v.scale = this.startScale * zoom / cover;
    v.off = [v.imageW / 2 - (width / 2 + x / cover) / v.scale,
      v.imageH / 2 - (height / 2 + (y - slope * x) / (depth * cover)) / v.scale];
    this.world.style.setProperty("--blur", this.blur > 0 ? "block" : "none");
    this.world.style.transform = upright === 1 ? "" : `matrix(${cover},${slope * cover},0,${depth * cover},0,0)`;

    // The painted snow already has the initial slope. Apply only the difference.
    const stretch = depth / estate.depth;
    this.scene.style.setProperty("--origin", `50% ${(height * .46 + diameter * estate.drop) / dpr}px`);
    const tilt = zoom * (slope - estate.slope * stretch);
    const dy = (y + height * .04 - diameter * estate.drop) / dpr;
    this.scene.style.setProperty("--terrain", `matrix(${zoom},${tilt},0,${zoom * stretch},${x / dpr},${dy})`);
    this.scene.style.setProperty("--snow", String(opacity));
    // Reveal the fields from the centre outward as the glass passes the viewer.
    const reveal = smoothstep(.39, .85, p);
    this.scene.style.setProperty("--opening", `${(reveal * .88 - .22) * diameter / dpr}px`);
    this.scene.style.setProperty("--feather", `${.22 * diameter / dpr}px`);
    // The glass is much closer than the streets. Its rim passes us first.
    const shell = zoom * (1 + 4 * p * p);
    this.scene.style.setProperty("--shell", `translateX(${x/dpr}px) scale(${shell})`);
    this.scene.style.setProperty("--reflection", String(1 - smoothstep(.33, .66, p)));
    this.world.style.setProperty("--glass", String(opacity));
  }
}
