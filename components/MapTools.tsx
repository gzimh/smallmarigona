import { useRef } from "react";
import { Icon } from "./MapIcons";
import styles from "./LiveMap.module.css";

interface Props {
  globe: boolean;
  onMode: () => void;
  onZoom: (factor: number) => void;
  onHome: () => void;
  labels: boolean;
  onToggleLabels?: () => void;
  googleTraffic: boolean;
}

export default function MapTools({ globe, onMode, onZoom, onHome, labels, onToggleLabels, googleTraffic }: Props) {
  const info = useRef<HTMLDialogElement>(null);
  return (
    <>
      <div className={styles.tools} role="group" aria-label="Map view">
        <button className={styles.mode} onClick={onMode}>
          <Icon name={globe ? "map" : "globe"} size={19} />{globe ? "Explore map" : "Snow globe"}
        </button>
        {!globe && (
          <>
            {onToggleLabels && (
              <button aria-label="Landmark labels" aria-pressed={labels} title={labels ? "Hide landmarks" : "Show landmarks"} onClick={onToggleLabels}>
                <Icon name="pin" size={20} />
              </button>
            )}
            <button aria-label="Reset view" title="Reset view" onClick={onHome}><Icon name="reset" size={20} /></button>
          </>
        )}
        <button aria-label="Zoom in" title="Zoom in (+)" onClick={() => onZoom(1.4)}><Icon name="plus" size={21} /></button>
        <button aria-label="Zoom out" title="Zoom out (−)" onClick={() => onZoom(1 / 1.4)}><Icon name="minus" size={21} /></button>
      </div>
      <button className={styles.credit} onClick={() => info.current?.showModal()} aria-label="Map help and credits" aria-haspopup="dialog">
        <Icon name="info" size={15} />Google · © OpenStreetMap · Open-Meteo
      </button>
      <dialog className={styles.about} ref={info} aria-labelledby="about-title" onClick={e => {
        if (e.target === info.current) info.current.close();
      }}>
        <div>
          <button className={styles.close} aria-label="Close" onClick={() => info.current?.close()}><Icon name="close" /></button>
          <h2 id="about-title">Explore Marigona</h2>
          <p>Tap the glass to stir the snow. Zoom in to explore the streets, then zoom out to bring the globe back.</p>
          <p>Drag to move around. Scroll, pinch or use the zoom buttons to look closer. Select a building or a pin to see what’s there.</p>
          <p>Use the arrow keys to move, + and − to zoom, and Esc to close a card.</p>
          <p>Play a day in 30 seconds or adjust the time and weather yourself. Choose <b>Go live</b> to return to local conditions.</p>
          <h3>About the map</h3>
          <p>This private prototype shows Marigona Residence in Preoc, near Prishtinë. {googleTraffic ? "The cars follow a simulation based on Google’s typical weekly traffic." : "The moving cars are simulated."}</p>
          <p>Imagery from Google Photorealistic 3D Tiles (Google, Landsat / Copernicus, Airbus). Roads and buildings © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>. Weather and air quality from <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a>.</p>
        </div>
      </dialog>
    </>
  );
}
