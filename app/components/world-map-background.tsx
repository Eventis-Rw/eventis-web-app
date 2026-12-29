// Embossed obsidian worldwide continent map artwork.
// Zero API keys, zero external runtime requests.

export function WorldMapBackground() {
  return (
    <div className="cs-tile-map" aria-hidden>
      <div className="cs-world-stage">
        {/* eslint-disable-next-line @next/next/no-img-element -- local embossed obsidian world map */}
        <img
          src="/media/contact-world-map.png"
          alt=""
          draggable={false}
          className="cs-world-img"
        />
      </div>
    </div>
  );
}
