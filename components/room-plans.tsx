import type { ProductFitDetail } from "@/lib/types";

const FONT = "var(--font-mono)";

export function MiniFitPlan({
  lengthCm,
  widthCm,
  clearanceCm,
  fit,
  label,
  compact = false,
  className,
}: {
  lengthCm: number;
  widthCm: number;
  clearanceCm: number;
  fit?: ProductFitDetail;
  label?: string;
  compact?: boolean;
  className?: string;
}) {
  const W = 260;
  const H = 184;
  const maxW = 196;
  const maxH = 130;
  const safeLength = Number.isFinite(lengthCm) && lengthCm > 0 ? lengthCm : 300;
  const safeWidth = Number.isFinite(widthCm) && widthCm > 0 ? widthCm : 280;
  const safeClearance = Number.isFinite(clearanceCm) && clearanceCm >= 0 ? clearanceCm : 0;

  const scale = Math.min(maxW / safeLength, maxH / safeWidth);
  const rw = safeLength * scale;
  const rh = safeWidth * scale;
  const rx = (W - rw) / 2 + (compact ? 0 : 3);
  const ry = (H - rh) / 2 + (compact ? 0 : 1);
  const inset = Math.min(Math.min(rw, rh) * 0.2, safeClearance * scale);
  const ux = rx + inset;
  const uy = ry + inset;
  const uw = Math.max(4, rw - 2 * inset);
  const uh = Math.max(4, rh - 2 * inset);

  const fits = Boolean(fit?.fits);
  const productW = fit ? Math.min(uw, Math.max(6, fit.placed_width_cm * scale)) : 0;
  const productD = fit ? Math.min(uh, Math.max(6, fit.placed_depth_cm * scale)) : 0;
  const gap = fit?.fits ? 5 : 0;

  const title = label ?? "Denah ruang dengan area bersih dan furnitur";
  const productFill = fits ? "#0058A3" : "#A4261D";

  return (
    <svg
      className={className}
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={title}
      style={{ width: "100%", height: "auto" }}
    >
      <title>{title}</title>
      <rect x="0" y="0" width={W} height={H} fill="transparent" />

      {/* Room outline */}
      <rect x={rx} y={ry} width={rw} height={rh} rx={7} fill="#FFFFFF" stroke="#0058A3" strokeWidth={3} />

      {/* Wall hatch marks */}
      <path
        d={`M${rx + rw - 34} ${ry + rh} A 34 34 0 0 0 ${rx + rw} ${ry + rh - 34}`}
        fill="none"
        stroke="#0058A3"
        strokeWidth={1.3}
        strokeDasharray="3 4"
        opacity={0.65}
      />

      {/* Usable area after room clearance */}
      <rect
        x={ux}
        y={uy}
        width={uw}
        height={uh}
        rx={3}
        fill="#EAF3FB"
        stroke="#0058A3"
        strokeWidth={1.2}
        strokeDasharray="4 4"
        opacity={0.95}
      />

      {/* Product footprint to scale */}
      {fit ? (
        <>
          <rect
            x={ux + (fits ? gap : 2)}
            y={uy + (fits ? gap : 2)}
            width={fits ? Math.max(4, productW - gap) : Math.min(uw - 4, Math.max(8, productW * 0.55))}
            height={fits ? Math.max(4, productD - gap) : Math.min(uh - 4, Math.max(8, productD * 0.55))}
            rx={4}
            fill={productFill}
            stroke="#0E2236"
            strokeWidth={1.8}
            opacity={fits ? 1 : 0.82}
          />
          {fits ? (
            <path
              d={`M${ux + gap + 5} ${uy + gap + (productD - gap) / 2} h${Math.max(4, productW - gap - 10)}`}
              stroke="#FFDB0A"
              strokeWidth={2.4}
              strokeLinecap="round"
            />
          ) : (
            <path
              d={`M${ux + 9} ${uy + 9} l10 10 M${ux + 19} ${uy + 9} l-10 10`}
              stroke="#A4261D"
              strokeWidth={2.2}
              strokeLinecap="round"
            />
          )}
        </>
      ) : (
        <path
          d={`M${rx + rw * 0.32} ${ry + rh * 0.5} h${rw * 0.36} M${rx + rw * 0.5} ${ry + rh * 0.32} v${rh * 0.36}`}
          stroke="#0058A3"
          strokeWidth={1.4}
          strokeLinecap="round"
          opacity={0.35}
        />
      )}

      {!compact ? (
        <>
          {/* Dimension: length (bottom) */}
          <path
            d={`M${rx} ${ry + rh + 12} H${rx + rw} M${rx} ${ry + rh + 8} v8 M${rx + rw} ${ry + rh + 8} v8`}
            stroke="#0E2236"
            strokeWidth={1.1}
          />
          <rect x={rx + rw / 2 - 30} y={ry + rh + 4} width={60} height={16} fill="#EAF3FB" />
          <text
            x={rx + rw / 2}
            y={ry + rh + 16}
            textAnchor="middle"
            fontFamily={FONT}
            fontSize={10}
            fontWeight={600}
            fill="#0E2236"
          >
            {Math.round(safeLength)} cm
          </text>

          {/* Dimension: width (left) */}
          <path
            d={`M${rx - 13} ${ry} V${ry + rh}`}
            stroke="#0E2236"
            strokeWidth={1.1}
          />
          <text
            x={rx - 18}
            y={ry + rh / 2}
            textAnchor="middle"
            fontFamily={FONT}
            fontSize={10}
            fontWeight={600}
            fill="#0E2236"
            transform={`rotate(-90 ${rx - 18} ${ry + rh / 2})`}
          >
            {Math.round(safeWidth)} cm
          </text>
        </>
      ) : null}
    </svg>
  );
}

export function RoomBlueprint({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 560 452"
      role="img"
      aria-label="Blueprint ruang tamu 320 kali 280 sentimeter berisi sofa, meja kopi, rak buku, dan TV bench yang muat dengan clearance 50 sentimeter"
      style={{ width: "100%", height: "auto" }}
    >
      <defs>
        <pattern id="rf-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(255,255,255,0.28)" strokeWidth="1.4" />
        </pattern>
      </defs>

      {/* dimension lines */}
      <g stroke="#DCEBFA" strokeWidth="1.3" fill="none">
        <path d="M74 66H470M74 58v16M470 58v16" />
        <path d="M48 88V390M40 88h16M40 390h16" />
      </g>
      <rect x="226" y="52" width="92" height="26" rx="7" fill="#004C8F" />
      <text x="272" y="69" textAnchor="middle" fontFamily={FONT} fontSize="12" fontWeight="600" fill="#FFFFFF">
        320 cm
      </text>
      <text
        x="34"
        y="239"
        textAnchor="middle"
        fontFamily={FONT}
        fontSize="12"
        fontWeight="600"
        fill="#DCEBFA"
        transform="rotate(-90 34 239)"
      >
        280 cm
      </text>

      {/* room shell */}
      <rect x="74" y="88" width="396" height="302" rx="12" fill="rgba(255,255,255,0.05)" stroke="#FFFFFF" strokeWidth="5" />
      <rect x="88" y="102" width="368" height="274" rx="6" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="1.6" strokeDasharray="7 7" />

      {/* clearance band hints */}
      <rect x="74" y="88" width="14" height="302" fill="url(#rf-hatch)" />
      <rect x="74" y="88" width="396" height="14" fill="url(#rf-hatch)" />

      {/* door swing */}
      <path d="M416 390 A 54 54 0 0 0 470 336" fill="none" stroke="#FFDB0A" strokeWidth="2" strokeDasharray="4 5" />
      <path d="M416 390H470V336" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />

      {/* sofa */}
      <g>
        <rect x="118" y="158" width="132" height="54" rx="12" fill="rgba(255,255,255,0.14)" stroke="#FFFFFF" strokeWidth="2.6" />
        <path d="M132 158v54M236 158v54M184 158v54" stroke="rgba(255,255,255,0.65)" strokeWidth="1.8" />
        <rect x="148" y="168" width="26" height="20" rx="5" fill="#FFDB0A" stroke="#0E2236" strokeWidth="1.6" transform="rotate(-6 161 178)" />
        <text x="184" y="192" textAnchor="middle" fontFamily={FONT} fontSize="10.5" fontWeight="600" fill="#FFFFFF">
          SOFA
        </text>
        <path d="M118 222v14M250 222v14" stroke="#DCEBFA" strokeWidth="1.4" />
        <text x="184" y="240" textAnchor="middle" fontFamily={FONT} fontSize="9.5" fill="#BFDDF6">
          146 × 96 cm
        </text>
      </g>

      {/* bookshelf along top */}
      <g>
        <rect x="284" y="112" width="116" height="30" rx="6" fill="rgba(255,255,255,0.1)" stroke="#FFFFFF" strokeWidth="2.2" />
        <path d="M303 112v30M322 112v30M341 112v30M360 112v30M379 112v30" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
        <text x="398" y="158" textAnchor="middle" fontFamily={FONT} fontSize="9.5" fill="#BFDDF6">
          RAK BUKU
        </text>
      </g>

      {/* coffee table */}
      <g>
        <rect x="286" y="204" width="84" height="50" rx="10" fill="rgba(255,219,10,0.16)" stroke="#FFDB0A" strokeWidth="2.6" />
        <text x="328" y="228" textAnchor="middle" fontFamily={FONT} fontSize="10" fontWeight="600" fill="#FFE776">
          MEJA KOPI
        </text>
        <text x="328" y="243" textAnchor="middle" fontFamily={FONT} fontSize="9" fill="#FFE776">
          90 × 55 cm
        </text>
      </g>

      {/* TV bench along right wall */}
      <g>
        <rect x="424" y="178" width="32" height="112" rx="7" fill="rgba(255,255,255,0.12)" stroke="#FFFFFF" strokeWidth="2.4" />
        <path d="M424 214h32M424 252h32" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" />
        <text
          x="412"
          y="238"
          textAnchor="middle"
          fontFamily={FONT}
          fontSize="9.5"
          fill="#BFDDF6"
          transform="rotate(-90 412 238)"
        >
          TV BENCH 180 cm
        </text>
      </g>

      {/* plant / circulation marker */}
      <g>
        <circle cx="382" cy="336" r="17" fill="rgba(255,255,255,0.1)" stroke="#FFFFFF" strokeWidth="1.8" strokeDasharray="3 4" />
        <path d="M382 344v-16M382 334c-7-2-9-8-9-8 6 0 9 3 9 8ZM382 338c6-2 8-7 8-7-5 0-8 2-8 7Z" fill="none" stroke="#FFDB0A" strokeWidth="1.8" strokeLinecap="round" />
      </g>

      {/* yellow pin markers */}
      <g>
        <circle cx="88" cy="102" r="6" fill="#FFDB0A" stroke="#0E2236" strokeWidth="1.6" />
        <circle cx="456" cy="376" r="6" fill="#FFDB0A" stroke="#0E2236" strokeWidth="1.6" />
      </g>

      {/* footer legend inside drawing */}
      <g fontFamily={FONT} fontSize="10" fill="#DCEBFA">
        <line x1="74" y1="426" x2="106" y2="426" stroke="#FFFFFF" strokeWidth="1.6" strokeDasharray="4 4" />
        <text x="114" y="430">ruang bersih 220 × 180 cm</text>
        <line x1="330" y1="426" x2="362" y2="426" stroke="#FFDB0A" strokeWidth="2.4" />
        <text x="370" y="430">furnitur lolos cek</text>
      </g>
    </svg>
  );
}
