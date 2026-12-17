import type { CSSProperties, ReactNode } from "react";

/**
 * Symbole als freigestellte FLUX-Bilder aus public/icons/ (siehe README dort). Sie skalieren mit der Schrift.
 * Die SVG-Zeichnungen darunter sind der Ersatz für Namen ohne Bilddatei.
 */
const K = "#2b1608"; // Kontur
const OUT = { stroke: K, strokeWidth: 1.1, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
const GOLD = "#f2c75c";
const GOLD_D = "#b9812e";
const BRONZE = "#c98b3c";
const CREAM = "#fff3d0";

const ICONS: Record<string, ReactNode> = {
  /* ---------- Kartenklassen ---------- */
  gott: (
    <>
      <path d="M14 1.5 5 13h6l-2 9.5L19.5 10H13z" fill={GOLD} {...OUT} />
      <path d="M13 3.5 8 12h4.2l-.9 5.2 5-6.2H12.4z" fill={CREAM} opacity=".55" />
    </>
  ),
  held: (
    <>
      <path d="M12 2 20 5v7c0 5-3.6 8.4-8 10-4.4-1.6-8-5-8-10V5z" fill={BRONZE} {...OUT} />
      <path d="M12 4.6 17.8 6.8V12c0 3.6-2.5 6.2-5.8 7.6C8.700 18.200 6.200 15.600 6.200 12V6.800z" fill={GOLD} stroke={GOLD_D} strokeWidth=".7" />
      <circle cx="12" cy="11.500" r="2.300" fill={BRONZE} {...OUT} strokeWidth=".8" />
    </>
  ),
  monster: (
    <>
      <path d="M5 20c-3-6 5-6 5-10.500C10 6 15 7 14.500 10" fill="none" stroke={K} strokeWidth="5" strokeLinecap="round" />
      <path d="M5 20c-3-6 5-6 5-10.500C10 6 15 7 14.500 10" fill="none" stroke="#5fae62" strokeWidth="3" strokeLinecap="round" />
      <path d="M14.500 10l5.500-2.500-1 4.500z" fill="#5fae62" {...OUT} />
      <circle cx="16.200" cy="9.800" r=".9" fill="#ffe46a" stroke={K} strokeWidth=".5" />
      <path d="M20 7.500l2-.8M19.200 11.800l2 .6" stroke="#d6483a" strokeWidth=".9" strokeLinecap="round" />
    </>
  ),
  titan: (
    <>
      <path d="M1.500 20 9 6l4 7 2.500-3.500L22.500 20z" fill="#8a8aa6" {...OUT} />
      <path d="M9 6l-3 5.600 2 -1 1.600 1.600 1.200-1.400 1.200 2.200z" fill="#f4f6ff" stroke={K} strokeWidth=".6" strokeLinejoin="round" />
      <path d="M15.500 9.500l-2 3.600 1.600-1 1.400 1.600 1.200-1.200z" fill="#f4f6ff" opacity=".9" />
    </>
  ),
  kreatur: (
    <>
      <path d="M2 17c1-8 7-12.500 14-13-1 2-1.500 3-3 4.500 3-.5 5.500-1 8-3-1 7-6 11-13 11.500-2 .2-4 .2-6-.5z" fill="#f3e9d0" {...OUT} />
      <path d="M6.500 14.500c3-.5 6.500-2 9-5.500M9.500 16.200c3-.2 6-1.700 8.500-4.700" fill="none" stroke={GOLD_D} strokeWidth=".9" strokeLinecap="round" />
    </>
  ),

  /* ---------- Reiche ---------- */
  himmel: (
    <>
      <path d="M6.500 19a4.500 4.500 0 0 1-.6-8.900A5.500 5.500 0 0 1 16.500 8.600 4.800 4.800 0 0 1 17.500 19z" fill="#e9f3ff" {...OUT} />
      <path d="M8 16.500h8.500" stroke="#9cc0e6" strokeWidth="1.400" strokeLinecap="round" />
    </>
  ),
  meer: (
    <>
      <path d="M1.500 9c2-2.500 3.500-2.500 5.500 0s3.500 2.500 5.500 0 3.500-2.500 5.500 0 3 2.500 4.500.5" fill="none" stroke={K} strokeWidth="4" strokeLinecap="round" />
      <path d="M1.500 9c2-2.500 3.500-2.500 5.500 0s3.500 2.500 5.500 0 3.500-2.500 5.500 0 3 2.500 4.500.5" fill="none" stroke="#4aa8d8" strokeWidth="2.400" strokeLinecap="round" />
      <path d="M1.500 16c2-2.500 3.500-2.500 5.500 0s3.500 2.500 5.500 0 3.500-2.500 5.500 0 3 2.500 4.500.5" fill="none" stroke={K} strokeWidth="4" strokeLinecap="round" />
      <path d="M1.500 16c2-2.500 3.500-2.500 5.500 0s3.500 2.500 5.500 0 3.500-2.500 5.500 0 3 2.500 4.500.5" fill="none" stroke="#2f86c0" strokeWidth="2.400" strokeLinecap="round" />
    </>
  ),
  erde: (
    <>
      <path d="M4 20C3 10 9 4 20 4c0 11-6 17-14 16" fill="#6dbb5a" {...OUT} />
      <path d="M4 20C9 14 13 11 17 8" fill="none" stroke="#2f6a2a" strokeWidth="1.200" strokeLinecap="round" />
      <path d="M10 14.500l-.2-4M12.800 12.200l.4-3.600" stroke="#2f6a2a" strokeWidth=".8" strokeLinecap="round" />
    </>
  ),
  unterwelt: (
    <>
      <path d="M12 1.500c1 4 6 6.500 6 12.200A6 6 0 0 1 6 13.700c0-2.800 1.500-4 2.700-5.500.4 1.700 1.200 2.500 2 2.800C10.500 7.200 11 4.500 12 1.500z" fill="#ef6a2a" {...OUT} />
      <path d="M12 12c.8 1.800 2.800 2.700 2.800 4.800A2.800 2.800 0 0 1 9.200 17c0-1.200.7-1.700 1.300-2.500.2.700.6 1 .9 1.200.1-1.400.2-2.500.6-3.700z" fill="#ffd45a" />
    </>
  ),

  /* ---------- Werte ---------- */
  strength: (
    <>
      <path d="M5 11V8.500a1.700 1.700 0 0 1 3.400 0V8a1.700 1.700 0 0 1 3.400 0V7.800a1.700 1.700 0 0 1 3.400 0v.700a1.700 1.700 0 0 1 3.400.200V15c0 3.500-2.500 6-6 6h-1.500c-3 0-5.200-2-5.700-5z" fill="#f0b98a" {...OUT} />
      <path d="M8.400 9.500v2.500M11.800 9.300v2.700M15.200 9.500v2.500" stroke="#a8693a" strokeWidth=".8" strokeLinecap="round" />
    </>
  ),
  magic: (
    <>
      <path d="M11 2c.8 4.500 2.500 6.200 7 7-4.500.8-6.200 2.500-7 7-.8-4.500-2.500-6.200-7-7 4.500-.8 6.200-2.500 7-7z" fill={GOLD} {...OUT} />
      <path d="M18.500 14c.4 2.200 1.200 3 3.500 3.500-2.300.4-3.100 1.300-3.500 3.500-.4-2.200-1.200-3.100-3.500-3.500 2.300-.5 3.100-1.300 3.500-3.500z" fill="#d9b6ff" {...OUT} strokeWidth=".8" />
    </>
  ),
  cunning: (
    <>
      <path d="M5 4.500 8.500 7h7L19 4.500V14c0 4.500-3.200 8-7 8s-7-3.500-7-8z" fill="#b98a58" {...OUT} />
      <circle cx="8.800" cy="11" r="3.300" fill={CREAM} {...OUT} strokeWidth=".8" />
      <circle cx="15.200" cy="11" r="3.300" fill={CREAM} {...OUT} strokeWidth=".8" />
      <circle cx="8.800" cy="11" r="1.300" fill={K} />
      <circle cx="15.200" cy="11" r="1.300" fill={K} />
      <path d="M10.800 14.500h2.400L12 17z" fill={GOLD} {...OUT} strokeWidth=".7" />
    </>
  ),
  speed: (
    <>
      <path d="M3 8h10.500a2.700 2.700 0 1 0-2.600-3.400M2 13h15.500a3 3 0 1 1-2.800 4M5 18h6" fill="none" stroke={K} strokeWidth="3.600" strokeLinecap="round" />
      <path d="M3 8h10.500a2.700 2.700 0 1 0-2.600-3.400M2 13h15.500a3 3 0 1 1-2.800 4M5 18h6" fill="none" stroke="#bfe6ff" strokeWidth="1.800" strokeLinecap="round" />
    </>
  ),
  terror: (
    <>
      <path d="M1.500 12C4.500 6.500 8 4.500 12 4.500S19.500 6.500 22.500 12c-3 5.500-6.500 7.500-10.500 7.500S4.500 17.500 1.500 12z" fill="#f4e6ff" {...OUT} />
      <circle cx="12" cy="12" r="4.300" fill="#a23ad1" {...OUT} strokeWidth=".8" />
      <ellipse cx="12" cy="12" rx="1" ry="3.400" fill={K} />
      <circle cx="10.700" cy="10.200" r=".8" fill="#fff" opacity=".8" />
    </>
  ),
  fame: (
    <>
      <path d="M7 3h10v5c0 3.500-2.300 6-5 6s-5-2.500-5-6z" fill={GOLD} {...OUT} />
      <path d="M7 4.500H3.500c0 3 1.500 5 3.800 5.500M17 4.500h3.500c0 3-1.500 5-3.800 5.500" fill="none" stroke={K} strokeWidth="2.600" strokeLinecap="round" />
      <path d="M7 4.500H3.500c0 3 1.500 5 3.800 5.500M17 4.500h3.500c0 3-1.500 5-3.800 5.500" fill="none" stroke={GOLD} strokeWidth="1.200" strokeLinecap="round" />
      <path d="M12 14v4M8 21h8l-1-3H9z" fill={GOLD_D} {...OUT} />
      <path d="M9 4.500v4" stroke={CREAM} strokeWidth="1.200" strokeLinecap="round" opacity=".7" />
    </>
  ),

  /* ---------- Währungen, Werte, Zustände ---------- */
  laurel: (
    <>
      <path d="M12 21C5 18 3 11 5 4M12 21c7-3 9-10 7-17" fill="none" stroke={K} strokeWidth="2.800" strokeLinecap="round" />
      <path d="M12 21C5 18 3 11 5 4M12 21c7-3 9-10 7-17" fill="none" stroke="#6dbb5a" strokeWidth="1.400" strokeLinecap="round" />
      {[[5.500, 7.500, -30], [4.800, 12, -10], [6.800, 16.200, 20], [18.500, 7.500, 30], [19.200, 12, 10], [17.200, 16.200, -20]].map(([x, y, r], i) => (
        <ellipse key={i} cx={x} cy={y} rx="1.800" ry="3" fill="#8bd16f" {...OUT} strokeWidth=".6" transform={`rotate(${r} ${x} ${y})`} />
      ))}
    </>
  ),
  coin: (
    <>
      <circle cx="12" cy="12" r="9.500" fill={GOLD} {...OUT} />
      <circle cx="12" cy="12" r="6.800" fill="none" stroke={GOLD_D} strokeWidth="1" />
      <path d="M12 7.500l1.200 3 3.200.2-2.500 2 .9 3.100-2.800-1.800-2.800 1.800.9-3.100-2.500-2 3.200-.2z" fill={GOLD_D} />
      <path d="M6.500 8.500A6.500 6.500 0 0 1 11 5.500" stroke={CREAM} strokeWidth="1.200" strokeLinecap="round" fill="none" opacity=".8" />
    </>
  ),
  heart: (
    <>
      <path d="M12 21C5 15.500 2.500 12 2.500 8.200A4.800 4.800 0 0 1 12 6.500a4.800 4.800 0 0 1 9.500 1.700C21.500 12 19 15.500 12 21z" fill="#e5443a" {...OUT} />
      <path d="M5.500 8.500a2.500 2.500 0 0 1 2.500-2.200" stroke="#ffb0a0" strokeWidth="1.300" strokeLinecap="round" fill="none" />
    </>
  ),
  drop: (
    <>
      <path d="M12 2C9 7 5 10.500 5 14.500a7 7 0 0 0 14 0C19 10.500 15 7 12 2z" fill="#3fb6e0" {...OUT} />
      <path d="M8.500 14.500a3.500 3.500 0 0 0 2.500 3.300" stroke="#d6f4ff" strokeWidth="1.400" strokeLinecap="round" fill="none" />
    </>
  ),
  hammer: (
    <>
      <path d="M4 21 13.500 11.500" stroke={K} strokeWidth="4.200" strokeLinecap="round" />
      <path d="M4 21 13.500 11.500" stroke="#b07a45" strokeWidth="2.400" strokeLinecap="round" />
      <path d="M10 4.500 15.500 3l6 6-1.500 5.500-3.500-1-6-6z" fill="#9aa3b8" {...OUT} />
      <path d="M12 6.500l5-1.300" stroke="#e4e9f5" strokeWidth="1" strokeLinecap="round" />
    </>
  ),
  temple: (
    <>
      <path d="M2.500 9 12 3l9.500 6z" fill={GOLD} {...OUT} />
      <path d="M4 9.500h16v1.800H4zM3 20.500h18v-2H3z" fill={CREAM} {...OUT} />
      {[5.500, 9.500, 13.500, 17.500].map((x) => (
        <rect key={x} x={x} y="11.500" width="2" height="7" fill={CREAM} {...OUT} strokeWidth=".8" />
      ))}
    </>
  ),
  anchor: (
    <>
      <circle cx="12" cy="4.500" r="2" fill="none" stroke={K} strokeWidth="3.200" />
      <path d="M12 6.500V21M7 11h10M4 14c.5 4 3.500 7 8 7s7.500-3 8-7" fill="none" stroke={K} strokeWidth="3.200" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12" cy="4.500" r="2" fill="none" stroke="#9fc4de" strokeWidth="1.400" />
      <path d="M12 6.500V21M7 11h10M4 14c.5 4 3.500 7 8 7s7.500-3 8-7" fill="none" stroke="#9fc4de" strokeWidth="1.400" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  orb: (
    <>
      <path d="M6 21h12l-2-4H8z" fill={GOLD_D} {...OUT} />
      <circle cx="12" cy="11" r="8" fill="#9a63e0" {...OUT} />
      <path d="M7 10a5.500 5.500 0 0 1 4-4.500" stroke="#e6d1ff" strokeWidth="1.600" strokeLinecap="round" fill="none" />
      <path d="M12 8.500l.8 1.800 1.900.2-1.500 1.200.5 1.900-1.700-1-1.700 1 .5-1.900-1.500-1.200 1.900-.2z" fill={GOLD} />
    </>
  ),
  eye: (
    <>
      <path d="M1.500 12C4.500 6.500 8 4.500 12 4.500s7.500 2 10.500 7.500c-3 5.500-6.500 7.500-10.500 7.500S4.500 17.500 1.500 12z" fill="#fff3d0" {...OUT} />
      <circle cx="12" cy="12" r="4.300" fill="#d6483a" {...OUT} strokeWidth=".8" />
      <circle cx="12" cy="12" r="2" fill={K} />
      <circle cx="10.800" cy="10.800" r=".8" fill="#fff" />
    </>
  ),
  boat: (
    <>
      <path d="M12 2v15" stroke={K} strokeWidth="1.800" strokeLinecap="round" />
      <path d="M12.500 3.500C17 6 19 10 19 14.500h-6.500z" fill={CREAM} {...OUT} />
      <path d="M11.500 5.500C8 8 6 11 5.500 14.500h6z" fill="#e6cf9a" {...OUT} />
      <path d="M3 17h18c-1 3.200-3.500 5-6.500 5h-5C6.500 22 4 20.200 3 17z" fill={BRONZE} {...OUT} />
    </>
  ),
  swords: (
    <>
      <path d="M5 4l14 14M19 4 5 18" stroke={K} strokeWidth="4.400" strokeLinecap="round" />
      <path d="M5 4l14 14M19 4 5 18" stroke="#dfe6f2" strokeWidth="2.200" strokeLinecap="round" />
      <path d="M3.500 16.500 7.500 20.500M20.500 16.500 16.500 20.500M2 22l3-3M22 22l-3-3" stroke={K} strokeWidth="3.600" strokeLinecap="round" />
      <path d="M3.500 16.500 7.500 20.500M20.500 16.500 16.500 20.500M2 22l3-3M22 22l-3-3" stroke={GOLD} strokeWidth="1.600" strokeLinecap="round" />
    </>
  ),
  amphora: (
    <>
      <path d="M9 2.500h6l-.5 3c3.500 1.500 5 4.500 4.500 8-.5 4-3.500 7-7 8-3.500-1-6.500-4-7-8-.5-3.500 1-6.500 4.500-8z" fill="#c8693a" {...OUT} />
      <path d="M4.500 9c1 .5 1 4 3.500 5.500M19.500 9c-1 .5-1 4-3.500 5.500" fill="none" stroke="#c8693a" strokeWidth="1.500" strokeLinecap="round" />
      <path d="M7 11.500h10M7.500 15h9" stroke="#2b1608" strokeWidth="1.200" />
      <path d="M8 8.500c.5-1.200 1.500-2 3-2.200" stroke="#f5a36a" strokeWidth="1.200" strokeLinecap="round" fill="none" />
    </>
  ),
  chain: (
    <>
      <rect x="2" y="8" width="11" height="8" rx="4" fill="none" stroke={K} strokeWidth="4" />
      <rect x="11" y="8" width="11" height="8" rx="4" fill="none" stroke={K} strokeWidth="4" />
      <rect x="2" y="8" width="11" height="8" rx="4" fill="none" stroke="#c9d1e0" strokeWidth="2" />
      <rect x="11" y="8" width="11" height="8" rx="4" fill="none" stroke="#e8edf6" strokeWidth="2" strokeDasharray="14 4" />
    </>
  ),
  cards: (
    <>
      <rect x="3" y="5" width="11" height="16" rx="1.800" fill="#e4d2a8" {...OUT} transform="rotate(-12 8.500 13)" />
      <rect x="10" y="3" width="11" height="16" rx="1.800" fill={CREAM} {...OUT} transform="rotate(8 15.500 11)" />
      <path d="M15.500 8.500l1.200 2.700 2.800.3-2.100 1.900.6 2.800-2.500-1.400-2.500 1.400.6-2.800-2.100-1.900 2.800-.3z" fill={GOLD_D} transform="rotate(8 15.500 11)" />
    </>
  ),
  scroll: (
    <>
      <path d="M7 4h12v13a3 3 0 0 1-3 3H6a3 3 0 0 0 3-3V7a3 3 0 0 0-2-3z" fill={CREAM} {...OUT} />
      <path d="M7 4a3 3 0 0 0-3 3v1.500h5" fill="none" stroke={K} strokeWidth="1.100" strokeLinecap="round" />
      <path d="M11 9h5.500M11 12h5.500M11 15h4" stroke={GOLD_D} strokeWidth="1.200" strokeLinecap="round" />
    </>
  ),
  note: (
    <>
      <path d="M9 17V5l11-2v12" fill="none" stroke={K} strokeWidth="3.600" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M9 17V5l11-2v12" fill="none" stroke={GOLD} strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx="6.500" cy="17.500" rx="3" ry="2.400" fill={GOLD} {...OUT} />
      <ellipse cx="17.500" cy="15.500" rx="3" ry="2.400" fill={GOLD} {...OUT} />
    </>
  ),
  bell: (
    <>
      <path d="M12 3a1.500 1.500 0 0 1 1.500 1.500C16.500 5.500 18 8 18 11v4l2 2.500H4L6 15v-4c0-3 1.500-5.500 4.500-6.500A1.500 1.500 0 0 1 12 3z" fill={GOLD} {...OUT} />
      <path d="M10 20a2 2 0 0 0 4 0z" fill={GOLD_D} {...OUT} />
    </>
  ),
  soundOn: (
    <>
      <path d="M3 9.500h4l5-4.500v14l-5-4.500H3z" fill={GOLD} {...OUT} />
      <path d="M15.500 8.500a5 5 0 0 1 0 7M18.500 5.500a9 9 0 0 1 0 13" fill="none" stroke={K} strokeWidth="3" strokeLinecap="round" />
      <path d="M15.500 8.500a5 5 0 0 1 0 7M18.500 5.500a9 9 0 0 1 0 13" fill="none" stroke={GOLD} strokeWidth="1.300" strokeLinecap="round" />
    </>
  ),
  soundOff: (
    <>
      <path d="M3 9.500h4l5-4.500v14l-5-4.500H3z" fill="#9a8a70" {...OUT} />
      <path d="M15.500 9.500l5 5M20.500 9.500l-5 5" stroke={K} strokeWidth="3.400" strokeLinecap="round" />
      <path d="M15.500 9.500l5 5M20.500 9.500l-5 5" stroke="#e5443a" strokeWidth="1.600" strokeLinecap="round" />
    </>
  ),
  honey: (
    <>
      <path d="M6 9h12l1 3c.5 5-1.500 9-7 9s-7.500-4-7-9z" fill="#e89a1c" {...OUT} />
      <path d="M5 7.500c0-1.500 1.500-2.500 7-2.500s7 1 7 2.500S17.500 9 12 9 5 9 5 7.500z" fill={GOLD} {...OUT} />
      <path d="M9 9v3.500a1.200 1.200 0 0 0 2.400 0V9" fill="#ffd45a" />
      <path d="M7.500 13c0 2 .8 3.500 2 4.500" stroke="#ffe9a0" strokeWidth="1.300" strokeLinecap="round" fill="none" />
    </>
  ),
  olive: (
    <>
      <path d="M3 20C8 17 13 12 20 4" fill="none" stroke={K} strokeWidth="2.800" strokeLinecap="round" />
      <path d="M3 20C8 17 13 12 20 4" fill="none" stroke="#9a8f5a" strokeWidth="1.200" strokeLinecap="round" />
      {[[8, 13.500, -50], [12, 10, -50], [16, 6.500, -50], [7.500, 17, 40], [11.500, 13.500, 40], [15.500, 9.500, 40]].map(([x, y, r], i) => (
        <ellipse key={i} cx={x} cy={y} rx="1.700" ry="3.200" fill="#9bc85a" {...OUT} strokeWidth=".6" transform={`rotate(${r} ${x} ${y})`} />
      ))}
    </>
  ),
  fleece: (
    <>
      <path d="M6 4a3 3 0 0 1 4.500-1A3 3 0 0 1 15 3a3 3 0 0 1 3.500 3 3 3 0 0 1 1 4 3 3 0 0 1-1 4 3 3 0 0 1-2 4.500c0 1.500-.5 3-1.500 4.500-1-1-1.500-1.500-2-3-.500 1.500-1 2-2 3-1-1.500-1.500-3-1.500-4.500A3 3 0 0 1 6.500 14a3 3 0 0 1-1-4 3 3 0 0 1 0-4z" fill={GOLD} {...OUT} />
      <path d="M8.500 8a2 2 0 0 1 3 0M12.500 11a2 2 0 0 1 3 0M8.500 13.500a2 2 0 0 1 3 0" stroke={GOLD_D} strokeWidth="1" strokeLinecap="round" fill="none" />
    </>
  ),
  thread: (
    <>
      <circle cx="12" cy="12" r="8.500" fill="#d6483a" {...OUT} />
      <path d="M5 9c4 2 10 2 14 0M4.500 13c4.500 2.500 10.500 2.500 15 0M6 16.500c3.500 1.800 8.500 1.800 12 0" fill="none" stroke="#ffb0a0" strokeWidth="1.100" />
      <path d="M12 3.500c4-1 7.500.5 9 3" fill="none" stroke="#d6483a" strokeWidth="1.400" strokeLinecap="round" />
    </>
  ),
  bow: (
    <>
      <path d="M6 3c9 2 14 8 14 18" fill="none" stroke={K} strokeWidth="3.600" strokeLinecap="round" />
      <path d="M6 3c9 2 14 8 14 18" fill="none" stroke="#b07a45" strokeWidth="1.800" strokeLinecap="round" />
      <path d="M6 3 20 21" stroke="#fff3d0" strokeWidth="1" />
      <path d="M8 16l11-11" stroke={K} strokeWidth="2.200" strokeLinecap="round" />
      <path d="M8 16l11-11" stroke="#e4d2a8" strokeWidth="1" strokeLinecap="round" />
      <path d="M19.500 4.500 16.500 5.500 18.500 7.500z" fill="#dfe6f2" {...OUT} strokeWidth=".6" />
    </>
  ),
  flask: (
    <>
      <path d="M9.500 2.500h5v6l5 9.500c.7 1.500-.3 3-2 3H6.500c-1.700 0-2.700-1.500-2-3l5-9.500z" fill="#e9f6ff" {...OUT} />
      <path d="M6.600 15.500h10.800l1.800 3.500c.4.900-.2 1.800-1.200 1.800H6c-1 0-1.600-.9-1.200-1.800z" fill="#6fdc7a" {...OUT} strokeWidth=".8" />
      <circle cx="10.500" cy="17.500" r=".9" fill="#d8ffd8" />
      <path d="M8.500 2.500h7" stroke={K} strokeWidth="1.800" strokeLinecap="round" />
    </>
  ),
  lock: (
    <>
      <path d="M7.500 11V8a4.500 4.500 0 0 1 9 0v3" fill="none" stroke={K} strokeWidth="3.200" />
      <path d="M7.500 11V8a4.500 4.500 0 0 1 9 0v3" fill="none" stroke="#c9d1e0" strokeWidth="1.400" />
      <rect x="4.500" y="10.500" width="15" height="11" rx="2" fill={GOLD} {...OUT} />
      <circle cx="12" cy="15" r="1.600" fill={K} />
      <path d="M12 15.500v3" stroke={K} strokeWidth="1.500" strokeLinecap="round" />
    </>
  ),
  chest: (
    <>
      <path d="M3 10a9 5 0 0 1 18 0v2H3z" fill={BRONZE} {...OUT} />
      <rect x="3" y="12" width="18" height="9" rx="1.200" fill="#a8672a" {...OUT} />
      <path d="M3 12h18" stroke={GOLD} strokeWidth="1.600" />
      <rect x="10" y="10.500" width="4" height="5" rx=".8" fill={GOLD} {...OUT} strokeWidth=".8" />
      <path d="M8 6c1-.8 2.500-1 4-1" stroke="#f5c98a" strokeWidth="1.100" strokeLinecap="round" fill="none" />
    </>
  ),
  skull: (
    <>
      <path d="M12 2.500c-4.500 0-8 3-8 7.500 0 2.800 1.300 4.700 3 5.800V19h10v-3.200c1.700-1.100 3-3 3-5.800 0-4.500-3.500-7.500-8-7.500z" fill="#e8ecd0" {...OUT} />
      <circle cx="8.500" cy="10.500" r="2.200" fill={K} />
      <circle cx="15.500" cy="10.500" r="2.200" fill={K} />
      <path d="M12 12.500l-1.200 2.500h2.400zM9.500 19v2M12 19v2M14.500 19v2" stroke={K} strokeWidth="1.100" strokeLinecap="round" />
    </>
  ),
  dizzy: (
    <>
      <circle cx="12" cy="12" r="9" fill="none" stroke={K} strokeWidth="3.200" strokeDasharray="4 3" strokeLinecap="round" />
      <circle cx="12" cy="12" r="9" fill="none" stroke="#ffd45a" strokeWidth="1.500" strokeDasharray="4 3" strokeLinecap="round" />
      <path d="M12 7l1.200 3 3-.2-2.400 1.900.9 3L12 13.200 9.300 14.700l.9-3L7.800 9.800l3-.2z" fill="#ffd45a" {...OUT} strokeWidth=".7" />
    </>
  ),
  burn: (
    <>
      <path d="M12 2c.6 3.200 4.800 5.200 4.800 10.200A4.800 4.800 0 0 1 12 17a4.800 4.800 0 0 1-4.800-4.800c0-2 1-3.200 2-4.200.2 1.400.8 2.200 1.600 2.600C10.600 8 11 5 12 2z" fill="#f08a2e" {...OUT} />
      <path d="M12 8.500c.3 2 2.200 3 2.200 5A2.200 2.200 0 0 1 12 15.700a2.200 2.200 0 0 1-2.200-2.200c0-1.200.8-1.800 1.300-2.500.3.800.6 1.100.9 1.200z" fill="#ffd45a" stroke={K} strokeWidth=".6" strokeLinejoin="round" />
    </>
  ),
  frost: (
    <>
      <g stroke={K} strokeWidth="3.400" strokeLinecap="round">
        <path d="M12 2.500v19M3.800 7.200l16.400 9.600M3.800 16.800l16.400-9.600" />
      </g>
      <g stroke="#bfeaff" strokeWidth="1.600" strokeLinecap="round">
        <path d="M12 2.500v19M3.800 7.200l16.400 9.600M3.800 16.800l16.400-9.600" />
        <path d="M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500" fill="none" />
      </g>
    </>
  ),
  sleep: (
    <>
      <path d="M4 5h8l-8 8h8M13 12h6l-6 6.500h6" fill="none" stroke={K} strokeWidth="3.600" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 5h8l-8 8h8M13 12h6l-6 6.500h6" fill="none" stroke="#bcd7ff" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  phone: (
    <>
      <rect x="6.500" y="2" width="11" height="20" rx="2.600" fill="#3a3550" {...OUT} />
      <rect x="8" y="4.500" width="8" height="13.500" rx="1" fill="#8fc6ff" />
      <path d="M10 11a2.500 2.500 0 1 1 1 2.200M10 13.500v-2.500h2.500" fill="none" stroke={K} strokeWidth="1.100" strokeLinecap="round" />
      <circle cx="12" cy="20" r=".8" fill="#9a94b8" />
    </>
  ),
  dagger: (
    <>
      <path d="M19.500 2.500 20 7 10 17l-3-3z" fill="#dfe6f2" {...OUT} />
      <path d="M6 12.500l5.500 5.500M3.500 20.500l5-5" stroke={K} strokeWidth="3.600" strokeLinecap="round" />
      <path d="M6 12.500l5.500 5.500M3.500 20.500l5-5" stroke={GOLD} strokeWidth="1.600" strokeLinecap="round" />
    </>
  ),
  horn: (
    <>
      <path d="M3 9.500v5l5 .5 11 5V4L8 9z" fill={GOLD} {...OUT} />
      <path d="M8 15l1.500 5h2.500L11 16.500" fill={GOLD_D} {...OUT} />
      <path d="M21 8.500c1 2 1 5 0 7" fill="none" stroke={K} strokeWidth="2.800" strokeLinecap="round" />
      <path d="M21 8.500c1 2 1 5 0 7" fill="none" stroke={GOLD} strokeWidth="1.200" strokeLinecap="round" />
    </>
  ),
  stop: (
    <>
      <path d="M8 2h8l6 6v8l-6 6H8l-6-6V8z" fill="#d6483a" {...OUT} />
      <path d="M8.500 4h7l4.500 4.500v7L15.500 20h-7L4 15.500v-7z" fill="none" stroke="#ff9d90" strokeWidth=".9" />
      <path d="M7 12h10" stroke={CREAM} strokeWidth="2.400" strokeLinecap="round" />
    </>
  ),
  heal: (
    <>
      <path d="M12 21C5 15.500 2.500 12 2.500 8.200A4.800 4.800 0 0 1 12 6.500a4.800 4.800 0 0 1 9.500 1.700C21.500 12 19 15.500 12 21z" fill="#58c26f" {...OUT} />
      <path d="M12 9.500v6M9 12.500h6" stroke={CREAM} strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  wing: (
    <>
      <path d="M2 14c0-6 5-10 12-11-1 2-1.500 3-3 4.500 3-.2 6-.8 9-3-.5 6-4 10-8.500 11.500l-2 .2c-1.500 2-3.500 3-5.500 3 1-1.500 1.500-2.500 1.500-4.200-2 0-3-.5-3-1z" fill="#f3e9d0" {...OUT} />
      <path d="M7 12.500c3-.5 6-2 8-5M9 14.500c3-.3 5.500-1.700 7.500-4" fill="none" stroke={GOLD_D} strokeWidth=".9" strokeLinecap="round" />
    </>
  ),
  sparkle: (
    <>
      <path d="M12 2c.9 5.500 3.500 8.100 9 9-5.500.9-8.100 3.500-9 9-.9-5.500-3.500-8.100-9-9 5.500-.9 8.100-3.500 9-9z" fill={GOLD} {...OUT} />
      <path d="M12 5.500c.6 3.500 2.200 5.200 5.500 5.800" stroke={CREAM} strokeWidth="1" strokeLinecap="round" fill="none" opacity=".8" />
    </>
  ),

  /* ---------- Treffer- und Wirkungseffekte ---------- */
  /** Zerbersten einer besiegten Figur: Scherben, die vom Mittelpunkt wegfliegen. */
  shatter: (
    <>
      <g stroke="#7a4a14" strokeWidth=".9" strokeLinejoin="round">
      <path d="M15.4 12.2L20.5 16.2L14.6 14.2z" fill="#f2c75c" />
      <path d="M14.2 14.6L17.2 22.8L12.2 15.4z" fill="#fff3d0" />
      <path d="M11.8 15.4L8.9 21.0L9.8 14.6z" fill="#f2c75c" />
      <path d="M9.4 14.2L0.7 15.9L8.6 12.2z" fill="#fff3d0" />
      <path d="M8.6 11.8L3.0 8.9L9.4 9.8z" fill="#f2c75c" />
      <path d="M9.8 9.4L6.8 1.2L11.8 8.6z" fill="#fff3d0" />
      <path d="M12.2 8.6L16.2 3.5L14.2 9.4z" fill="#f2c75c" />
      <path d="M14.6 9.8L22.8 6.8L15.4 11.8z" fill="#fff3d0" />
      </g>
      <circle cx="12" cy="12" r="1.900" fill="#fffdf0" stroke="#7a4a14" strokeWidth=".6" />
    </>
  ),
};

export type IconName = keyof typeof ICONS | (string & {});

/** Namen, zu denen ein Bild unter public/icons/<name>.webp liegt. */
const RASTER = new Set(
  "amphora anchor bell boat bow burst cards chain chest coin cunning dagger dizzy drop erde eye fame flask fleece gott hammer heal heart held himmel honey horn kreatur laurel lock magic meer monster note olive orb phone scroll skull sleep soundOff soundOn sparkle speed stop strength swords temple terror thread titan unterwelt wing".split(" "),
);

const src = (name: string) => `${import.meta.env.BASE_URL}icons/${name}.webp`;

/** Ein Symbol als Bild, sonst als Inline-SVG. Unbekannte Namen werden nicht gezeichnet. */
export function Icon({ name, className, title }: { name: string; className?: string; title?: string }) {
  if (RASTER.has(name)) {
    return (
      <img className={`ico ico-img ${className ?? ""}`} src={src(name)} alt={title ?? ""} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} draggable={false} />
    );
  }
  const body = ICONS[name];
  if (!body) return null;
  return (
    <svg className={`ico ${className ?? ""}`} viewBox="0 0 24 24" width="1em" height="1em" role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      {body}
    </svg>
  );
}

/** Flugbahnen der Splitter: Ziel (dx, dy in em), Drehung, Verzögerung und Dauer in Sekunden. */
const SHARDS = [
  [0, -2.1, 160, 0.04, 0.62],
  [1.55, -1.45, -200, 0.08, 0.7],
  [2.05, 0.1, 240, 0.02, 0.56],
  [1.35, 1.4, -150, 0.1, 0.68],
  [-0.1, 1.8, 210, 0.05, 0.6],
  [-1.5, 1.35, -230, 0.12, 0.66],
  [-2.1, -0.15, 180, 0.03, 0.58],
  [-1.4, -1.5, -170, 0.09, 0.71],
] as const;

/** Zerstörung einer Figur: Lichtblitz, Schockring und wegfliegende Splitter. */
export function ShatterFx() {
  return (
    <span className="shatter-fx" aria-hidden="true">
      <span className="shatter-ring" />
      <img className="shatter-core" src={src("burst")} alt="" draggable={false} />
      {SHARDS.map(([dx, dy, rot, delay, dur], i) => (
        <img
          key={i}
          className="shatter-bit"
          src={src("burst")}
          alt=""
          draggable={false}
          style={{ "--dx": `${dx}em`, "--dy": `${dy}em`, "--rot": `${rot}deg`, animationDelay: `${delay}s`, animationDuration: `${dur}s` } as CSSProperties}
        />
      ))}
    </span>
  );
}

/** Alle verfügbaren Symbolnamen (für Vorschau und Tests). */
export const ICON_NAMES = Object.keys(ICONS);
