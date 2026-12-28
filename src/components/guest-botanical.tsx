import { useId, type CSSProperties } from "react";

/** Hand-drawn stationery artwork. Fixed, authored specimens: every bloom,
 * bud, leaf and falling petal below was placed by hand, never generated.
 * The ink is drawn twice (a filled wash and a loose pencil line slightly off
 * register) and passed through a faint paper-grain wobble, so the branch reads
 * as gouache on cotton paper rather than vector clip art.
 * All artwork is decorative; words and controls stay in the invitation DOM. */

/** One sakura petal: broad, softly cupped, with the notch at its tip. */
const PETAL =
  "M0 3C-5-1-15-9-16-18-17-23-13-28-8-28-4-28-2-25 0-23 3-27 7-29 11-27 17-24 18-20 15-14 11-7 5-1 0 3Z";
const PETAL_WIDE =
  "M0 3C-7-1-17-8-18-17-19-24-14-29-8-29-4-29-2-26 0-24 2-27 6-30 11-29 18-27 20-20 17-13 12-6 6-1 0 3Z";
const PETAL_VEINS =
  "M0 0C-4-8-9-14-10-20M0 0C3-7 7-13 9-19M0-3-1-19M-3-9-6-22M3-8 5-22";

/** The defs every drawing shares: the petal wash runs from a blush heart out
 * to a paper-white edge, and the grain filter gives every line a hand wobble. */
function InkDefs({ id }: { id: string }) {
  return (
    <defs>
      <radialGradient
        id={`${id}-petal`}
        cx="50%"
        cy="100%"
        r="105%"
        fx="50%"
        fy="96%"
      >
        <stop className="ink-stop-heart" offset="0" />
        <stop className="ink-stop-blush" offset="0.38" />
        <stop className="ink-stop-light" offset="0.82" />
        <stop className="ink-stop-edge" offset="1" />
      </radialGradient>
      <linearGradient id={`${id}-bud`} x1="0" y1="1" x2="0" y2="0">
        <stop className="ink-stop-bud-base" offset="0" />
        <stop className="ink-stop-bud-tip" offset="1" />
      </linearGradient>
      <linearGradient id={`${id}-leaf`} x1="0" y1="0" x2="1" y2="1">
        <stop className="ink-stop-leaf-a" offset="0" />
        <stop className="ink-stop-leaf-b" offset="1" />
      </linearGradient>
      <filter
        id={`${id}-hand`}
        x="-5%"
        y="-5%"
        width="110%"
        height="110%"
        colorInterpolationFilters="sRGB"
      >
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.035"
          numOctaves="2"
          seed="7"
          result="grain"
        />
        <feDisplacementMap
          in="SourceGraphic"
          in2="grain"
          scale="2.2"
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </filter>
    </defs>
  );
}

function Blossom({
  id,
  x = 0,
  y = 0,
  scale = 1,
  rotate = 0,
  bud = false,
  open = 1,
  delay = 0,
}: {
  id: string;
  x?: number;
  y?: number;
  scale?: number;
  rotate?: number;
  bud?: boolean;
  /** How far the petals have opened: 1 is full bloom, lower is cupped. */
  open?: number;
  delay?: number;
}) {
  const style = { "--bloom-delay": `${delay}ms` } as CSSProperties;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}>
      {bud ? (
        <g className="blossom-bud-group" style={style}>
          <path
            className="blossom-calyx"
            d="M0 6C-5 2-7-3-5-6L0-2 5-6C7-3 5 2 0 6Z"
          />
          <path
            className="blossom-bud"
            fill={`url(#${id}-bud)`}
            d="M0 2C-11-6-11-18-4-23L0-20 4-24C12-18 11-6 0 2Z"
          />
          <path
            className="blossom-sketch"
            d="M0 2.6C-10.4-5.6-10.2-17.4-3.6-22.4M4.4-23.4C11.6-17.4 10.4-6 .6 2.2"
          />
          <path className="blossom-vein" d="M0 1C-3-7-2-14 0-20M0 1C3-6 4-12 3-19" />
        </g>
      ) : (
        <g className="blossom-bloom" style={style}>
          <path
            className="blossom-calyx"
            d="M0 0-5 9-1 5 3 10 2 4 9 6 3 0 8-6 1-2 0-9-2-2-9-4-3 1-8 6Z"
          />
          {[0, 72, 144, 216, 288].map((angle, i) => (
            <g
              key={angle}
              transform={`rotate(${angle + [0, -6, 4, -3, 5][i]}) scale(${
                [1, 0.88, 1.05, 0.95, 0.9][i] * (0.72 + open * 0.28)
              } ${0.78 + open * 0.22})`}
            >
              <path
                className={`blossom-petal blossom-petal-${i % 2}`}
                fill={`url(#${id}-petal)`}
                d={i % 2 ? PETAL_WIDE : PETAL}
              />
              <path
                className="blossom-sketch"
                transform="translate(.7 -.5)"
                d={i % 2 ? PETAL_WIDE : PETAL}
              />
              <path className="blossom-vein" d={PETAL_VEINS} />
            </g>
          ))}
          <circle className="blossom-eye" r="5.5" cy="0.5" />
          <g className="blossom-stamens" fill="none">
            <path d="M0 1Q-2-5-7-9M0 1Q3-5 2-12M0 1Q7 0 10-5M0 1Q4 8 9 7M0 1Q-4 7-3 11M0 1Q-6 0-11 3M0 0-5-13M0 0 7-11M0 0 13 1M0 0 4 12M0 0-9 8M0 0-12-4" />
            {[
              [-7, -9],
              [2, -12],
              [10, -5],
              [9, 7],
              [-3, 11],
              [-11, 3],
              [-5, -13],
              [7, -11],
              [13, 1],
              [4, 12],
              [-9, 8],
              [-12, -4],
            ].map(([cx, cy]) => (
              <circle key={`${cx},${cy}`} cx={cx} cy={cy} r="1.05" />
            ))}
          </g>
          <circle className="blossom-heart" r="2.1" cy="1" />
        </g>
      )}
    </g>
  );
}

function Leaf({
  id,
  x,
  y,
  rotate,
  scale = 1,
}: {
  id: string;
  x: number;
  y: number;
  rotate: number;
  scale?: number;
}) {
  return (
    <g
      className="cherry-leaf-group"
      transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}
    >
      <path
        className="cherry-young-leaf"
        fill={`url(#${id}-leaf)`}
        d="M0 0C8-6 22-9 34-6 41-4 46 0 48 2 40 5 30 9 19 8 9 7 3 4 0 0Z"
      />
      <path
        className="blossom-sketch"
        d="M.6.4C9-5.4 22.4-8.6 34.4-5.4 41-3.4 45.6.6 47.4 2.4"
      />
      <path
        className="blossom-vein leaf-vein"
        d="M0 0C14 0 30 1 47 2M12 1 18-5M20 1 27-5M28 2 34-4M15 2 21 7M24 2 30 7"
      />
    </g>
  );
}

// [x, y, scale, rotate, open]
const blooms = [
  [109, 94, 0.8, -26, 0.85],
  [156, 103, 1, 12, 1],
  [197, 130, 0.83, 40, 0.9],
  [206, 191, 1.08, -12, 1],
  [252, 168, 0.78, 22, 0.75],
  [300, 206, 1.05, 38, 1],
  [336, 140, 0.85, -7, 0.95],
  [350, 99, 0.7, 18, 0.7],
  [398, 191, 0.92, -32, 1],
  [413, 266, 1.16, 4, 1],
  [448, 225, 0.82, 31, 0.85],
  [491, 303, 0.86, -20, 0.9],
  [238, 277, 0.95, 19, 1],
  [289, 292, 0.72, -14, 0.8],
  [138, 215, 0.72, 12, 0.85],
  [372, 120, 0.62, 48, 0.6],
  [182, 166, 0.6, -40, 0.65],
  [430, 300, 0.66, 66, 0.7],
] as const;

const buds = [
  [82, 60, 0.6, -40],
  [267, 111, 0.6, -20],
  [172, 239, 0.58, -125],
  [327, 120, 0.5, -60],
  [462, 251, 0.52, 30],
  [222, 300, 0.5, -150],
  [125, 70, 0.46, -10],
] as const;

const leaves = [
  [356, 238, -150, 0.7],
  [458, 316, 160, 0.62],
  [318, 214, -70, 0.55],
  [226, 192, 150, 0.6],
] as const;

/** The pedicel of each flower: a short stalk back toward the bough it grew
 * from, so blooms hang from the wood instead of floating beside it. */
function pedicel(x: number, y: number, i: number) {
  // Nearest point on the main bough (107,86 → 650,462).
  const ax = 107,
    ay = 86,
    dx = 543,
    dy = 376;
  const t = Math.max(
    0,
    Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)),
  );
  const nx = ax + t * dx - x,
    ny = ay + t * dy - y;
  const len = Math.hypot(nx, ny) || 1;
  const reach = Math.min(len, 16 + (i % 3) * 6);
  const ex = x + (nx / len) * reach,
    ey = y + (ny / len) * reach;
  const bend = (i % 2 ? 1 : -1) * 4;
  return `M${x.toFixed(1)} ${y.toFixed(1)}Q${((x + ex) / 2 + bend).toFixed(1)} ${(
    (y + ey) / 2 -
    bend
  ).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
}

export function CherryBlossomBranch({
  className = "",
  budding = false,
}: {
  className?: string;
  budding?: boolean;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg
      className={`cherry-branch ${className}`}
      viewBox="0 0 640 480"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <InkDefs id={id} />
      <g filter={`url(#${id}-hand)`}>
        <g className="cherry-wood">
          <path
            className="cherry-trunk"
            d="M650 462C576 407 520 363 461 320L452 316C411 283 366 252 321 222L313 218C254 178 182 134 107 86 186 132 257 176 317 215L325 219C370 249 415 279 456 311L465 316C524 358 580 402 650 455Z"
          />
          <path
            className="cherry-trunk-light"
            d="M640 450C575 402 520 360 462 318M450 310C410 280 366 250 322 220M310 214C250 175 190 138 120 94"
          />
          <path
            className="cherry-limb"
            d="M430 290C403 250 388 201 359 145L350 99M396 261C398 221 418 216 448 225M323 218C292 218 266 200 252 168M280 193C266 167 281 145 282 124M279 192C239 191 219 200 188 214L138 215M372 254C342 282 289 282 238 277M505 341C506 321 499 308 491 303M199 143C183 110 165 101 156 103M154 115 109 94"
          />
          <path
            className="blossom-sketch cherry-limb-sketch"
            d="M431 292C404 251 390 203 361 147M397 263C399 223 419 218 449 227M324 220C293 220 267 202 253 170M372 256C342 284 289 284 238 279"
          />
          <path
            className="cherry-twig"
            d="M359 145 336 140M399 219 398 191M306 279 289 292M244 191 206 191M220 156 197 130M191 213 172 239M282 124 267 111M107 86 82 60M365 132 372 120M337 140 327 120M200 160 182 166M456 268 462 251M432 297 430 300M240 282 222 300M118 80 125 70"
          />
          {blooms.map(([x, y], i) => (
            <path key={i} className="cherry-pedicel" d={pedicel(x, y, i)} />
          ))}
          <path
            className="cherry-bark"
            d="M618 435 604 425M600 428 592 422M537 374 524 364M520 366 514 362M470 322 461 317M411 281 403 275M398 276 392 272M357 243 351 238M282 196 276 192M240 170 234 166M190 140 185 137M160 120 155 117"
          />
          <path
            className="cherry-knot"
            d="M455 314C458 309 465 310 466 315 465 320 458 320 455 314ZM319 218C321 214 326 215 327 219 326 223 321 223 319 218Z"
          />
        </g>
        {leaves.map(([x, y, rotate, scale], i) => (
          <Leaf key={i} id={id} x={x} y={y} rotate={rotate} scale={scale} />
        ))}
        {blooms.map(([x, y, scale, rotate, open], i) => (
          <Blossom
            key={i}
            id={id}
            x={x}
            y={y}
            scale={scale * (budding ? 0.7 : 0.8)}
            rotate={rotate}
            open={open}
            bud={budding && i % 4 !== 0}
            delay={i * 70}
          />
        ))}
        {buds.map(([x, y, scale, rotate], i) => (
          <Blossom
            key={`bud-${i}`}
            id={id}
            x={x}
            y={y}
            scale={scale}
            rotate={rotate}
            bud
            delay={blooms.length * 70 + i * 60}
          />
        ))}
      </g>
    </svg>
  );
}

/** A pressed specimen for saved replies and occasional Studio milestones. */
export function CherryBlossomMark({
  className = "",
  budding = false,
}: {
  className?: string;
  budding?: boolean;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg
      className={`cherry-mark ${className}`}
      viewBox="0 0 100 126"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <InkDefs id={id} />
      <path
        className="cherry-specimen-stem"
        d="M52 114C60 89 54 66 45 42M56 88 74 67M52 66 31 62"
      />
      <path
        className="cherry-leaf"
        d="M53 86C35 87 24 77 24 67 37 65 50 73 53 86Z"
      />
      <path className="blossom-vein" d="M52 85 29 71" />
      <Blossom id={id} x={45} y={40} scale={0.9} rotate={-12} bud={budding} />
      <Blossom id={id} x={75} y={62} scale={0.42} rotate={29} bud />
      <Blossom id={id} x={31} y={61} scale={0.34} rotate={-70} bud />
    </svg>
  );
}

/** Five resting petals, placed by hand on paper. */
export function CherryBlossomPetals({
  className = "",
}: {
  className?: string;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <div className={`cherry-petals ${className}`} aria-hidden="true">
      <svg className="cherry-ink-defs" width="0" height="0" focusable="false">
        <InkDefs id={id} />
      </svg>
      {[0, 1, 2, 3, 4].map((index) => (
        <svg
          key={index}
          className={`cherry-resting-petal petal-${index}`}
          viewBox="0 0 32 42"
          fill="none"
          focusable="false"
        >
          <path
            className="blossom-petal"
            fill={`url(#${id}-petal)`}
            d="M17 39C7 30 1 22 3 12 4 4 13 1 18 6L21 10 25 6C33 12 28 27 17 39Z"
          />
          <path
            className="blossom-sketch"
            d="M17.6 38.4C7.8 29.6 1.8 21.8 3.6 12.2 4.8 4.6 13.4 1.8 18.4 6.6M25.4 6.6C33 12.6 28.4 26.6 18 38"
          />
          <path className="blossom-vein" d="M17 37C14 28 13 21 15 14M17 33C19 26 21 19 22 13" />
        </svg>
      ))}
    </div>
  );
}

// [left %, size px, fall seconds, delay seconds, sway px, depth]
// depth: 0 far (small, soft), 1 mid, 2 near (large, out of focus).
const drift = [
  [6, 14, 17, -2, 46, 1],
  [14, 9, 21, -11, 30, 0],
  [23, 22, 13, -6, 70, 2],
  [31, 11, 19, -15, 38, 0],
  [40, 15, 16, -9, 54, 1],
  [49, 8, 23, -3, 26, 0],
  [57, 17, 15, -13, 60, 1],
  [64, 10, 20, -7, 34, 0],
  [72, 26, 12, -1, 80, 2],
  [79, 13, 18, -10, 44, 1],
  [87, 9, 22, -16, 28, 0],
  [94, 16, 14, -5, 52, 1],
  [18, 12, 18, -17, 40, 1],
  [68, 12, 19, -19, 40, 1],
] as const;

/** Petals carried on a breeze across the whole scene. Authored, not random:
 * each petal has its own lane, size, depth of field and pace. */
export function CherryBlossomDrift({
  className = "",
  count = drift.length,
}: {
  className?: string;
  count?: number;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <div className={`cherry-drift ${className}`} aria-hidden="true">
      <svg className="cherry-ink-defs" width="0" height="0" focusable="false">
        <InkDefs id={id} />
      </svg>
      {drift.slice(0, count).map(([left, size, fall, delay, sway, depth], i) => (
        <span
          key={i}
          className={`drift-lane drift-depth-${depth}`}
          style={
            {
              "--left": `${left}%`,
              "--size": `${size}px`,
              "--fall": `${fall}s`,
              "--delay": `${delay}s`,
              "--sway": `${sway}px`,
              "--spin": `${i % 2 ? -1 : 1}`,
              "--order": `${(i * 5) % drift.length}`,
            } as CSSProperties
          }
        >
          <svg
            className="drift-petal"
            viewBox="0 0 32 42"
            fill="none"
            focusable="false"
          >
            <path
              className="blossom-petal"
              fill={`url(#${id}-petal)`}
              d={
                i % 3 === 0
                  ? "M16 40C6 31 1 22 3 12 4 4 13 1 17 6L20 10 24 6C32 12 28 28 16 40Z"
                  : i % 3 === 1
                    ? "M16 40C8 33 2 24 4 13 5 6 12 3 16 7L18 9 21 6C30 10 27 28 16 40Z"
                    : "M16 40C5 30 2 20 5 11 7 5 14 3 16 8L19 11 24 7C31 13 26 29 16 40Z"
              }
            />
            <path className="blossom-vein" d="M16 38C13 29 12 21 14 13" />
          </svg>
        </span>
      ))}
    </div>
  );
}
