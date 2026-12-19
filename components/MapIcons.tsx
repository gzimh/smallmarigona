const paths = {
  map: "M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2ZM9 3v16m6-14v16",
  globe: "M7 17a8 8 0 1 1 10 0M6 17h12l2 4H4Zm6-11v8m-3.5-6 7 4m-7 0 7-4",
  up: "m6 15 6-6 6 6",
  down: "m6 9 6 6 6-6",
  close: "m6 6 12 12M6 18 18 6",
  plus: "M5 12h14M12 5v14",
  minus: "M5 12h14",
  reset: "M9 4H5a1 1 0 0 0-1 1v4m11-5h4a1 1 0 0 1 1 1v4M4 15v4a1 1 0 0 0 1 1h4m11-5v4a1 1 0 0 1-1 1h-4M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z",
  info: "M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20ZM12 16v-5h-1m1-4v.3",
  pin: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z",
  settings: "M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Zm7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z",
  car: "M4 11l2-5q.4-1 2-1h8q1.6 0 2 1l2 5M4 11h16l1 2v4H3v-4zM4 17v2h2v-2m12 0v2h2v-2M6 14h1m10 0h1M3 10h1m16 0h1",
  play: "M6.5 4 19 12 6.5 20Z",
  pause: "M6 5h3v14H6zM15 5h3v14h-3z",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4",
  moon: "M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z",
  cloud: "M7 18a5 5 0 0 1-1-10 6.5 6.5 0 0 1 12 2 4 4 0 0 1 0 8Z",
  rain: "M5 14a4 4 0 0 1 1-8 6.5 6.5 0 0 1 12 2 3.5 3.5 0 0 1 1 6M9 14l-2 5m7-5-3 8m7-5-1 3",
  snow: "M12 2v20M9 4l3 3 3-3M9 20l3-3 3 3M3 7l18 10M3 17 21 7M3 11l4-2-1-4m12 14-1-4 4-2M3 13l4 2-1 4M18 5l-1 4 4 2",
};

export function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} fill={name === "play" || name === "pause" ? "currentColor" : "none"} />
    </svg>
  );
}

/** A villa in the same projection as the map. */
export function Villa() {
  return (
    <svg aria-hidden="true" width="52" height="46" viewBox="0 0 64 56" strokeLinejoin="round">
      <path fill="#95a35c" d="m1 38 32-16 30 15-32 17Z" />
      <path fill="#bec87a" d="m1 36 32-16 30 15-32 17Z" />
      <path fill="#71844b" d="m14 38 14-15 28 11-16 11-11 3Z" />
      <path stroke="#685039" strokeWidth="2" d="M9 25v12m46-13v10" />
      <path fill="#40644a" d="M9 7c-2 0-11 31 0 26 9 1 2-26 0-26Zm46-4c-2 0-10 29 0 27 10 0 2-27 0-27Z" />
      <path fill="#76954e" d="M9 7Q-1 32 8 31ZM55 3q-10 24-1 25Z" />
      <path fill="#fff0ca" d="M14 22v14l17 9V30l-9-14Z" />
      <path fill="#dab990" d="M31 30v15l19-10V21Z" />
      <path fill="#935039" d="M12 23 22 11l11 21-11-15-10 9Z" />
      <path fill="#e2814d" d="m22 11 20-9 11 19-20 11Z" />
      <path fill="#b45337" d="m33 30 20-11v3L33 33Z" />
      <path fill="#93674c" d="m38 13 4 2V7l-4-2Z" />
      <path fill="#fff0ca" d="m42 15 3-2V5l-3 2Z" />
      <path fill="#535950" d="m20 39 5 3v-9l-5-3Zm1-16 3 2v4l-3-2Zm14 10 4-2v6l-4 2Zm9-5 4-2v6l-4 2Z" />
      <path fill="#537346" d="M39 43q-1-8 5-6 4-8 6-1Z" />
    </svg>
  );
}
