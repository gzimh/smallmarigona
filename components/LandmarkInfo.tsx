import type { Landmark } from "@/lib/map/landmarks";
import styles from "./LiveMap.module.css";

export function LandmarkBody({ lm }: { lm: Landmark }) {
  return (
    <div className={styles.landmark}>
      <p>{lm.summary}</p>
      <ul>
        {lm.links.map((link) => (
          <li key={link.url}>
            <a href={link.url} target="_blank" rel="noopener noreferrer">
              {link.title} ↗
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
