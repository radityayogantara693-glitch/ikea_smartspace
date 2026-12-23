import type { CSSProperties } from "react";

const INK = "#0E2236";
const BLUE = "#0058A3";
const BLUE_SOFT = "#CFE3F4";
const YELLOW = "#FFDB0A";
const WHITE = "#FFFFFF";

const STYLE_TINTS: Record<string, string> = {
  Minimalis: "#E9EEF0",
  Modern: "#E1ECF6",
  Scandinavian: "#F0E9DC",
  Industrial: "#E4E7EA",
};

export function styleTint(style: string): string {
  return STYLE_TINTS[style] ?? "#E9EEF0";
}

const SHADOW = <ellipse cx="110" cy="133" rx="78" ry="6.5" fill="rgba(14,34,54,0.09)" />;
const STROKE = {
  stroke: INK,
  strokeWidth: 2.4,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

function Sofa() {
  return (
    <>
      {SHADOW}
      <path d="M54 52c0-9 7-15 16-15h80c9 0 16 6 16 15v34H54V52Z" fill={WHITE} {...STROKE} />
      <path d="M52 66c0-7 6-12 13-12s13 5 13 12v28H52V66Z" fill={BLUE} {...STROKE} />
      <path d="M142 66c0-7 6-12 13-12s13 5 13 12v28h-26V66Z" fill={BLUE} {...STROKE} />
      <path d="M78 86h64v18a6 6 0 0 1-6 6H84a6 6 0 0 1-6-6V86Z" fill={BLUE_SOFT} {...STROKE} />
      <path d="M110 86v24" {...STROKE} strokeWidth={2} />
      <rect x="58" y="60" width="26" height="24" rx="6" fill={YELLOW} {...STROKE} transform="rotate(-8 71 72)" />
      <path d="M62 112v17M158 112v17" {...STROKE} />
    </>
  );
}

function Armchair() {
  return (
    <>
      {SHADOW}
      <path d="M80 34c-12 0-20 9-20 21v42c0 7 5 12 12 12h76c7 0 12-5 12-12V55c0-12-8-21-20-21H80Z" fill={WHITE} {...STROKE} />
      <path d="M92 42c-6 0-10 5-10 11v18h56V53c0-6-4-11-10-11H92Z" fill={BLUE_SOFT} {...STROKE} strokeWidth={2} />
      <path d="M56 80c0-6 4-10 10-10s10 4 10 10v22c0 6 5 10 11 10h46c6 0 11-4 11-10V80c0-6 4-10 10-10s10 4 10 10v30c0 9-7 16-16 16H72c-9 0-16-7-16-16V80Z" fill={BLUE} {...STROKE} />
      <path d="M80 116 68 133M140 116l12 17M86 116l-4 17M134 116l4 17" {...STROKE} strokeWidth={3} />
      <path d="M76 116c-9 0-12 8-8 17M144 116c9 0 12 8 8 17" {...STROKE} />
    </>
  );
}

function OfficeChair() {
  return (
    <>
      {SHADOW}
      <rect x="84" y="24" width="52" height="60" rx="20" fill={WHITE} {...STROKE} />
      <path d="M94 38c4-5 28-5 32 0M94 52c4-5 28-5 32 0M96 66c4-4 24-4 28 0" stroke={INK} strokeWidth={1.6} strokeLinecap="round" opacity={0.55} />
      <rect x="92" y="30" width="36" height="10" rx="5" fill={YELLOW} {...STROKE} strokeWidth={2} />
      <path d="M74 92c0-7 5-12 12-12h48c7 0 12 5 12 12v5H74v-5Z" fill={BLUE} {...STROKE} />
      <path d="M62 86c0-4 3-7 7-7s7 3 7 7v10H62V86ZM144 86c0-4 3-7 7-7s7 3 7 7v10h-14V86Z" fill={BLUE_SOFT} {...STROKE} strokeWidth={2} />
      <path d="M110 97v19" {...STROKE} strokeWidth={3.2} />
      <path d="M110 116 78 126M110 116l32 10M110 116v15M110 116l-19 15M110 116l19 15" {...STROKE} strokeWidth={2.8} />
      <circle cx="78" cy="128" r="4" fill={INK} />
      <circle cx="142" cy="128" r="4" fill={INK} />
      <circle cx="110" cy="133" r="4" fill={INK} />
    </>
  );
}

function CoffeeTable() {
  return (
    <>
      {SHADOW}
      <rect x="42" y="68" width="136" height="12" rx="5" fill={WHITE} {...STROKE} />
      <path d="M54 80v46M166 80v46M62 104h96" {...STROKE} strokeWidth={3} />
      <rect x="62" y="97" width="96" height="7" rx="3.5" fill={BLUE} {...STROKE} strokeWidth={2.2} />
      <rect x="64" y="52" width="34" height="8" rx="2" fill={YELLOW} {...STROKE} strokeWidth={2} />
      <rect x="70" y="43" width="28" height="8" rx="2" fill={BLUE_SOFT} {...STROKE} strokeWidth={2} />
      <path d="M132 52h20v12a6 6 0 0 1-6 6h-8a6 6 0 0 1-6-6V52ZM152 55h5a4 4 0 0 1 0 8h-5" fill={BLUE} {...STROKE} strokeWidth={2.2} />
    </>
  );
}

function Desk() {
  return (
    <>
      {SHADOW}
      <rect x="28" y="70" width="164" height="11" rx="4" fill={WHITE} {...STROKE} />
      <rect x="44" y="81" width="10" height="50" fill={BLUE} {...STROKE} />
      <rect x="118" y="81" width="62" height="46" rx="4" fill={BLUE} {...STROKE} />
      <path d="M118 96h62M118 111h62M153 89v8M153 103v8" stroke={WHITE} strokeWidth={2.4} strokeLinecap="round" />
      <path d="M64 70V46c0-2 1-3 3-3h46c2 0 3 1 3 3v24" fill={BLUE_SOFT} {...STROKE} />
      <path d="M69 49h42v16H69z" fill={WHITE} stroke={INK} strokeWidth={1.8} />
      <rect x="78" y="53" width="14" height="4" rx="2" fill={YELLOW} />
      <rect x="128" y="56" width="20" height="14" rx="3" fill={YELLOW} {...STROKE} strokeWidth={2.2} />
      <path d="M158 64c0-4-4-4-4 0s4 4 4 0" fill="none" stroke={INK} strokeWidth={2} />
    </>
  );
}

function Bookshelf() {
  return (
    <>
      {SHADOW}
      <rect x="62" y="22" width="96" height="110" rx="4" fill={WHITE} {...STROKE} />
      <path d="M62 58h96M62 90h96" {...STROKE} />
      <rect x="70" y="32" width="9" height="26" fill={BLUE} />
      <rect x="80" y="36" width="8" height="22" fill={YELLOW} />
      <rect x="89" y="31" width="10" height="27" fill={BLUE_SOFT} />
      <rect x="100" y="38" width="7" height="20" fill={INK} opacity={0.65} />
      <path d="M110 58l12-24 6 3-12 21z" fill={BLUE} />
      <rect x="128" y="34" width="9" height="24" fill={YELLOW} />
      <rect x="138" y="40" width="10" height="18" fill={BLUE_SOFT} />
      <rect x="70" y="68" width="24" height="22" rx="3" fill={BLUE_SOFT} />
      <rect x="96" y="68" width="26" height="22" rx="3" fill={WHITE} stroke={INK} strokeWidth={2} />
      <rect x="124" y="67" width="26" height="23" rx="3" fill={YELLOW} />
      <rect x="70" y="98" width="36" height="26" rx="3" fill={WHITE} stroke={INK} strokeWidth={2} />
      <rect x="110" y="100" width="40" height="22" rx="3" fill={BLUE} />
      <path d="M120 111h20" stroke={YELLOW} strokeWidth={3} strokeLinecap="round" />
    </>
  );
}

function CubeShelf() {
  return (
    <>
      {SHADOW}
      <rect x="56" y="46" width="108" height="80" rx="5" fill={WHITE} {...STROKE} />
      <path d="M110 46v80M56 86h108" {...STROKE} />
      <rect x="63" y="53" width="40" height="26" rx="3" fill={BLUE} />
      <path d="M73 66h20" stroke={YELLOW} strokeWidth={3} strokeLinecap="round" />
      <rect x="117" y="53" width="40" height="26" rx="3" fill={YELLOW} />
      <rect x="63" y="93" width="40" height="26" rx="3" fill={BLUE_SOFT} />
      <path d="M73 100h20M73 107h14" stroke={INK} strokeWidth={2} strokeLinecap="round" />
      <rect x="117" y="93" width="40" height="26" rx="3" fill={WHITE} stroke={INK} strokeWidth={2} />
      <circle cx="137" cy="106" r="7" fill={BLUE_SOFT} stroke={INK} strokeWidth={2} />
    </>
  );
}

function Trolley() {
  return (
    <>
      {SHADOW}
      <path d="M70 34v92M150 34v92" {...STROKE} strokeWidth={3.4} />
      <rect x="62" y="40" width="96" height="22" rx="4" fill={BLUE_SOFT} {...STROKE} />
      <rect x="62" y="70" width="96" height="22" rx="4" fill={WHITE} {...STROKE} />
      <rect x="62" y="100" width="96" height="22" rx="4" fill={BLUE} {...STROKE} />
      <path d="M62 46h96M62 76h96M62 106h96" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
      <path d="M80 62v8M96 62v8M128 92v8M140 92v8" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
      <circle cx="74" cy="128" r="5" fill={INK} />
      <circle cx="146" cy="128" r="5" fill={INK} />
      <rect x="82" y="28" width="16" height="12" rx="3" fill={YELLOW} {...STROKE} strokeWidth={2} transform="rotate(-12 90 34)" />
    </>
  );
}

function Sideboard() {
  return (
    <>
      {SHADOW}
      <rect x="38" y="72" width="144" height="46" rx="5" fill={WHITE} {...STROKE} />
      <path d="M86 72v46M134 72v46" {...STROKE} />
      <circle cx="78" cy="95" r="3" fill={INK} />
      <circle cx="94" cy="95" r="3" fill={INK} />
      <circle cx="126" cy="95" r="3" fill={INK} />
      <circle cx="142" cy="95" r="3" fill={INK} />
      <path d="M48 118v12M172 118v12" {...STROKE} strokeWidth={3} />
      <rect x="50" y="46" width="10" height="26" rx="2" fill={BLUE} />
      <rect x="62" y="52" width="8" height="20" rx="2" fill={YELLOW} />
      <path d="M98 72V58c0-5 4-9 9-9h20c5 0 9 4 9 9v14" fill={BLUE_SOFT} {...STROKE} strokeWidth={2.2} />
      <path d="M150 72V58c0-4 3-8 8-8h12c4 0 8 4 8 8v14" fill={BLUE} {...STROKE} strokeWidth={2.2} />
      <path d="M160 60c6-7 12-7 16-2" stroke={YELLOW} strokeWidth={2.6} strokeLinecap="round" />
    </>
  );
}

function Bed() {
  return (
    <>
      {SHADOW}
      <rect x="44" y="38" width="132" height="68" rx="10" fill={WHITE} {...STROKE} />
      <path d="M80 42v42M110 42v42M140 42v42" stroke={INK} strokeWidth={1.4} opacity={0.28} />
      <rect x="34" y="92" width="152" height="22" rx="8" fill={BLUE} {...STROKE} />
      <path d="M114 92h72v10a12 12 0 0 1-12 12h-60V92Z" fill={BLUE_SOFT} {...STROKE} />
      <rect x="56" y="72" width="42" height="22" rx="9" fill={WHITE} {...STROKE} />
      <rect x="92" y="74" width="38" height="20" rx="9" fill={YELLOW} {...STROKE} />
      <path d="M42 114v18M178 114v18" {...STROKE} strokeWidth={3.2} />
    </>
  );
}

function Wardrobe() {
  return (
    <>
      {SHADOW}
      <rect x="68" y="20" width="84" height="112" rx="4" fill={WHITE} {...STROKE} />
      <path d="M110 20v112" {...STROKE} />
      <rect x="111" y="23" width="38" height="106" fill={BLUE_SOFT} opacity={0.55} />
      <path d="M104 70v18M116 70v18" stroke={INK} strokeWidth={2.8} strokeLinecap="round" />
      <path d="M64 20h92" {...STROKE} strokeWidth={3.4} />
      <path d="M76 132v4M144 132v4" {...STROKE} strokeWidth={3.2} />
      <rect x="78" y="30" width="22" height="8" rx="2" fill={YELLOW} opacity={0.9} />
    </>
  );
}

function DiningTable() {
  return (
    <>
      {SHADOW}
      <path d="M58 70V46c0-5 4-9 9-9h22c5 0 9 4 9 9v24" fill={YELLOW} {...STROKE} />
      <path d="M124 70V46c0-5 4-9 9-9h22c5 0 9 4 9 9v24" fill={BLUE_SOFT} {...STROKE} />
      <rect x="34" y="68" width="152" height="11" rx="4" fill={WHITE} {...STROKE} />
      <path d="M48 79 38 130M172 79l10 51M86 79v48M134 79v48" {...STROKE} strokeWidth={3} />
      <path d="M94 46h32v10H94z" fill={BLUE} {...STROKE} strokeWidth={2} />
      <path d="M104 40c0-6 12-6 12 0" fill="none" stroke={INK} strokeWidth={2.2} />
      <circle cx="56" cy="62" r="6" fill={WHITE} {...STROKE} strokeWidth={2} />
    </>
  );
}

function TvBench() {
  return (
    <>
      {SHADOW}
      <rect x="62" y="22" width="96" height="54" rx="5" fill={WHITE} {...STROKE} />
      <rect x="69" y="29" width="82" height="40" rx="2" fill={BLUE_SOFT} stroke={INK} strokeWidth={1.8} />
      <path d="M78 60l16-15 11 10 9-8 22 13z" fill={BLUE} opacity={0.8} />
      <circle cx="139" cy="37" r="4" fill={YELLOW} />
      <path d="M104 76v9M116 76v9M96 86h28" {...STROKE} strokeWidth={3} />
      <rect x="38" y="92" width="144" height="28" rx="5" fill={BLUE} {...STROKE} />
      <path d="M86 92v28M134 92v28" stroke={WHITE} strokeWidth={2.2} opacity={0.75} />
      <rect x="48" y="100" width="28" height="12" rx="2" fill={YELLOW} />
      <path d="M50 120v12M170 120v12" {...STROKE} strokeWidth={3} />
      <circle cx="110" cy="106" r="3" fill={YELLOW} />
    </>
  );
}

export function FurnitureDrawing({ category, sku = "", className }: { category: string; sku?: string; className?: string }) {
  let drawing: React.ReactNode;
  switch (category) {
    case "Sofa":
      drawing = <Sofa />;
      break;
    case "Kursi":
      drawing = sku.toUpperCase().startsWith("MARKUS") ? <OfficeChair /> : <Armchair />;
      break;
    case "Meja Kopi":
      drawing = <CoffeeTable />;
      break;
    case "Meja Kerja":
      drawing = <Desk />;
      break;
    case "Rak Buku":
      drawing = <Bookshelf />;
      break;
    case "Penyimpanan":
      if (sku.toUpperCase().startsWith("RASKOG")) drawing = <Trolley />;
      else if (sku.toUpperCase().startsWith("FORHOJA")) drawing = <Sideboard />;
      else drawing = <CubeShelf />;
      break;
    case "Tempat Tidur":
      drawing = <Bed />;
      break;
    case "Lemari":
      drawing = <Wardrobe />;
      break;
    case "Meja Makan":
      drawing = <DiningTable />;
      break;
    case "TV Bench":
      drawing = <TvBench />;
      break;
    default:
      drawing = <CubeShelf />;
  }
  return (
    <svg className={className} viewBox="0 0 220 150" aria-hidden="true" focusable="false">
      {drawing}
    </svg>
  );
}

export function ProductThumb({
  category,
  style,
  sku,
  badge,
  sizeLabel,
  className,
  styleOverride,
}: {
  category: string;
  style: string;
  sku?: string;
  badge?: React.ReactNode;
  sizeLabel?: string;
  className?: string;
  styleOverride?: CSSProperties;
}) {
  return (
    <div
      className={`product-thumb ${className ?? ""}`}
      style={{ background: styleTint(style), ...styleOverride }}
    >
      {badge ? <div className="product-thumb-tag">{badge}</div> : null}
      <FurnitureDrawing category={category} sku={sku} className="illu" />
      {sizeLabel ? <span className="product-thumb-size mono">{sizeLabel}</span> : null}
    </div>
  );
}
