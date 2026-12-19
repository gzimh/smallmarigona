import type { Building } from "@/lib/types";
import type { Landmark } from "@/lib/map/landmarks";
import { LandmarkBody } from "./LandmarkInfo";
import { Icon } from "./MapIcons";
import styles from "./LiveMap.module.css";

interface Props {
  building?: Building;
  landmark: Landmark | null;
  onClose: () => void;
}

export default function BuildingCard({ building: b, landmark, onClose }: Props) {
  // Landmark summaries can give a more accurate floor count than the height estimate.
  const floors = b?.levels || (!landmark && b?.levels_est);
  const title = landmark?.name || b?.name || b?.addr || b?.use;
  return (
    <aside className={styles.card} aria-labelledby="place">
      <button className={styles.close} aria-label="Close details" onClick={onClose}><Icon name="close" /></button>
      <div className={styles.kicker}>{landmark?.kind || (title !== b?.use ? b?.use : "Building details")}</div>
      <h2 id="place">{title}</h2>
      {landmark?.local && landmark.local !== title && <p className={styles.muted}>{landmark.local}</p>}
      {b && (
        <>
          {b.addr && b.addr !== title && <p>{b.addr}</p>}
          <p className={styles.muted}>
            {b.start && `Built ${b.start} · `}
            {!!floors && `${b.levels ? "" : "About "}${floors} ${Number(floors) === 1 ? "floor" : "floors"} · `}
            {Math.round(b.height)} m ({Math.round(b.height * 3.28084)} ft) tall
          </p>
          {b.inside.length > 0 && <p>Inside · {b.inside.join(", ")}</p>}
        </>
      )}
      {landmark && <LandmarkBody lm={landmark} />}
      {b && (
        <div className={styles.source}>
          Building details from <a href={`https://www.openstreetmap.org/${b.osm}`} target="_blank" rel="noopener noreferrer">OpenStreetMap ↗</a>. Height estimated from Google 3D tiles.
        </div>
      )}
    </aside>
  );
}
