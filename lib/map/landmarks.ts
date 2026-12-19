import type { BuildingsFile } from "../types";
import { projectToImage } from "./buildings";
import type { MapRenderer } from "./renderer";

/** public/data/landmarks.json (curated in pipeline/landmarks.json, positioned by export_web.py). */
export interface Landmark {
  id: string;
  name: string;
  local?: string;
  kind: string;
  summary: string;
  links: { title: string; url: string; lang: string }[];
  /** Clickable building this landmark is, if any (index into buildings.json, 1-based). */
  building?: number;
  e: number;
  n: number;
  h: number;
}

export interface LandmarksFile {
  about?: string;
  landmarks: Landmark[];
}

/** Position the landmark buttons above the blur, in the same order as the map data. */
export class LandmarkLayer {
  private last = "";
  private points: [number, number][];

  constructor(readonly file: LandmarksFile, private view: MapRenderer, buildings: BuildingsFile) {
    this.points = file.landmarks.map(lm => projectToImage(buildings, lm.e, lm.n, lm.h));
  }

  update(container: HTMLDivElement | null) {
    if (!container) {
      this.last = "";
      return;
    }
    const { width, height, dpr, off, scale } = this.view;
    const key = [width, height, dpr, ...off, scale].join();
    if (key === this.last) return;
    this.last = key;

    const gap = 13;
    const placed: DOMRect[] = [];
    const points = this.points.map(p => {
      const [x, y] = this.view.toCanvas(...p);
      return { x: Math.round(x / dpr), y: Math.round(y / dpr) };
    });
    const buttons = Array.from(container.querySelectorAll("button"));
    const sizes = buttons.map(button => {
      const label = button.querySelector("span")!;
      return { label, w: label.offsetWidth, h: label.offsetHeight };
    });

    buttons.forEach((button, i) => {
      const { x, y } = points[i];
      const { label, w, h } = sizes[i];
      const visible = x >= 0 && x <= width / dpr && y >= 0 && y <= height / dpr;
      button.style.visibility = visible ? "visible" : "hidden";
      if (!visible) return;
      button.style.transform = `translate(${x}px, ${y}px)`;

      // Try all four sides, leaving space for the other pins and their labels.
      const left = Math.round(Math.max(4, Math.min(x - w / 2, width / dpr - w - 4)));
      const top = Math.round(y - h / 2);
      const box = [
        new DOMRect(left, y - gap - h, w, h),
        new DOMRect(x + gap, top, w, h),
        new DOMRect(left, y + gap, w, h),
        new DOMRect(x - gap - w, top, w, h),
      ].find(({ left: l, top: t, right: r, bottom: b }) => {
        if (l < 0 || t < 0 || r > width / dpr || b > height / dpr) return false;
        if (points.some(p => p.x > l - gap && p.x < r + gap && p.y > t - gap && p.y < b + gap)) return false;
        return !placed.some(q => l < q.right + 5 && r > q.left - 5 && t < q.bottom + 5 && b > q.top - 5);
      });
      label.style.visibility = box ? "inherit" : "hidden";
      if (box) {
        placed.push(box);
        label.style.transform = `translate(${box.x - x}px, ${box.y - y}px)`;
      }
    });
  }

  forBuilding(buildingId: number): Landmark | null {
    return this.file.landmarks.find((l) => l.building === buildingId) ?? null;
  }
}
