"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChairIcon,
  MagnifyingGlassMinusIcon,
  MagnifyingGlassPlusIcon,
} from "@phosphor-icons/react";
import type { GuestData } from "@/lib/types";
import type { GuestSeating } from "@/lib/guest-seating";
import { weddingBotanical } from "@/lib/wedding-design";
import { Modal } from "./ui";

type Locale = "en" | "es";
type Slot = { x: number; y: number; r: number };
type Plan = {
  w: number;
  h: number;
  slots: Slot[];
  dance: { x: number; y: number; w: number; h: number };
  couple: { x: number; y: number; w: number };
  door: { x: number; y: number };
  bar: { x: number; y: number };
};

/* Small deterministic randomness, so every hand-drawn line wobbles the same
   way on every visit and on the server and client alike. */
function prng(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const f = (n: number) => Math.round(n * 10) / 10;

/** A closed, slightly uneven loop through points, like a pen stroke. */
function loop(points: [number, number][]) {
  const n = points.length;
  let d = `M${f(points[0][0])},${f(points[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n],
      p1 = points[i],
      p2 = points[(i + 1) % n],
      p3 = points[(i + 2) % n];
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)},${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)},${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])},${f(p2[1])}`;
  }
  return d + "Z";
}

function roughCircle(
  cx: number,
  cy: number,
  r: number,
  seed: string,
  wobble = 0.045,
) {
  const rnd = prng(seed);
  const start = rnd() * Math.PI;
  return loop(
    Array.from({ length: 11 }, (_, i) => {
      const a = start + (i / 11) * Math.PI * 2;
      const rr = r * (1 + (rnd() - 0.5) * wobble * 2);
      return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr] as [number, number];
    }),
  );
}

function roughRect(
  x: number,
  y: number,
  w: number,
  h: number,
  seed: string,
  j = 1.6,
  corner = 0.18,
) {
  const rnd = prng(seed);
  const p = (px: number, py: number) =>
    [px + (rnd() - 0.5) * j, py + (rnd() - 0.5) * j] as [number, number];
  const k = corner < 1 ? Math.min(w, h) * corner : corner;
  return loop([
    p(x + k, y),
    p(x + w / 2, y),
    p(x + w - k, y),
    p(x + w, y + k),
    p(x + w, y + h / 2),
    p(x + w, y + h - k),
    p(x + w - k, y + h),
    p(x + w / 2, y + h),
    p(x + k, y + h),
    p(x, y + h - k),
    p(x, y + h / 2),
    p(x, y + k),
  ]);
}

/** A room outline: straight walls that bow and overshoot a touch, like ink. */
function sketchRoom(x: number, y: number, w: number, h: number, seed: string) {
  const rnd = prng(seed);
  const j = () => (rnd() - 0.5) * 3;
  const c: [number, number][] = [
    [x + j(), y + j()],
    [x + w + j(), y + j()],
    [x + w + j(), y + h + j()],
    [x + j(), y + h + j()],
  ];
  let d = `M${f(c[0][0])},${f(c[0][1])}`;
  for (let i = 1; i <= 4; i++) {
    const a = c[i - 1],
      b = c[i % 4];
    d += `Q${f((a[0] + b[0]) / 2 + j())},${f((a[1] + b[1]) / 2 + j())} ${f(b[0])},${f(b[1])}`;
  }
  return d + "Z";
}

/** Lays out any number of round tables around the dance floor. */
function planFor(count: number): Plan {
  const w = 360;
  if (count <= 5) {
    const L = { x: 72, y: 214, r: 30 },
      R = { x: 288, y: 214, r: 30 },
      B = { x: 180, y: 338, r: 30 },
      BL = { x: 80, y: 342, r: 30 },
      BR = { x: 280, y: 342, r: 30 };
    const slots = [[B], [L, R], [L, R, B], [L, R, BL, BR], [L, R, BL, B, BR]][
      Math.max(0, count - 1)
    ];
    return {
      w,
      h: 448,
      slots:
        count >= 5
          ? slots.map((s, i) =>
              i >= 2 ? { ...s, r: 26, x: [72, 180, 288][i - 2] } : s,
            )
          : slots,
      dance: { x: 180, y: 214, w: 112, h: 92 },
      couple: { x: 180, y: 100, w: 124 },
      door: { x: 180, y: 436 },
      bar: { x: 40, y: 412 },
    };
  }
  const rest = count - 2;
  const cols = rest <= 6 ? 3 : 4;
  const r = cols === 3 ? 27 : 22;
  const step = cols === 3 ? 92 : 78;
  const xs = cols === 3 ? [72, 180, 288] : [52, 138.7, 221.3, 308];
  const slots: Slot[] = [
    { x: 58, y: 206, r },
    { x: 302, y: 206, r },
  ];
  for (let i = 0; i < rest; i++)
    slots.push({ x: xs[i % cols], y: 318 + Math.floor(i / cols) * step, r });
  const last = slots[slots.length - 1].y;
  const h = last + 110;
  return {
    w,
    h,
    slots,
    dance: { x: 180, y: 206, w: 124, h: 92 },
    couple: { x: 180, y: 100, w: 124 },
    door: { x: 180, y: h - 12 },
    bar: { x: 40, y: h - 36 },
  };
}

function coupleFirstNames(names: string) {
  const parts = names.split(/\s*(?:&|\by\b|\band\b)\s*/i).filter(Boolean);
  if (parts.length < 2) return names;
  return parts.map((p) => p.trim().split(/\s+/)[0]).join(" & ");
}

function joinNames(names: string[], locale: Locale) {
  if (names.length <= 1) return names[0] || "";
  return (
    names.slice(0, -1).join(", ") +
    (locale === "en" ? " & " : " y ") +
    names[names.length - 1]
  );
}

function useSeating(token: string) {
  const [state, setState] = useState<{
    data: GuestSeating | null;
    failed: boolean;
  }>({ data: null, failed: false });
  useEffect(() => {
    let alive = true;
    fetch("/api/guest/seating?token=" + encodeURIComponent(token), {
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((data: GuestSeating) => alive && setState({ data, failed: false }))
      .catch(() => alive && setState({ data: null, failed: true }));
    return () => {
      alive = false;
    };
  }, [token]);
  return state;
}

/** Where the table sits in the room, in a sentence a guest can follow. */
function placeHint(slot: Slot, plan: Plan, locale: Locale) {
  const side =
    slot.x < plan.w / 3
      ? "left"
      : slot.x > (plan.w * 2) / 3
        ? "right"
        : "centre";
  const beside = Math.abs(slot.y - plan.dance.y) < 40;
  if (locale === "es") {
    const lado =
      side === "left"
        ? "a la izquierda"
        : side === "right"
          ? "a la derecha"
          : "en el centro";
    return beside
      ? `Junto a la pista de baile, ${lado}.`
      : `Pasada la pista de baile, ${lado}, cerca de la entrada.`;
  }
  return beside
    ? `Beside the dance floor, on the ${side}.`
    : side === "centre"
      ? "Just past the dance floor, straight ahead as you walk in."
      : `On the ${side} as you walk in, past the dance floor.`;
}

function FloorPlan({
  seating,
  plan,
  mine,
  zoom,
  couple,
  water,
  petals,
  locale,
}: {
  seating: GuestSeating;
  plan: Plan;
  mine: Set<string>;
  zoom: boolean;
  couple: string;
  water: boolean;
  petals: boolean;
  locale: Locale;
}) {
  const { w, h, slots, dance, couple: head, door, bar } = plan;
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const target = seating.tables.findIndex((t) => mine.has(t.id));
  const focus = target >= 0 ? slots[target] : null;
  const scale = 1.75;
  const tx = focus
    ? Math.min(0, Math.max(w - w * scale, w / 2 - focus.x * scale))
    : 0;
  const ty = focus
    ? Math.min(0, Math.max(h - h * scale, h / 2 - focus.y * scale))
    : 0;
  const householdAt = (tableId: string) =>
    seating.household.filter((g) => g.table_id === tableId).length;
  const path = focus
    ? `M${door.x},${door.y - 8} C${door.x + (focus.x - door.x) * 0.95},${door.y - 18} ${focus.x + (focus.x === door.x ? 0 : Math.sign(focus.x - door.x) * 30)},${focus.y + focus.r + 90} ${focus.x + (focus.x === door.x ? 0 : Math.sign(focus.x - door.x) * 30)},${focus.y + focus.r + 38}`
    : "";
  const tableName = (name: string) =>
    name.length > 13 ? name.slice(0, 12) + "…" : name;
  return (
    <svg
      className="tf-plan"
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={
        locale === "en"
          ? "Illustrated floor plan of the reception" +
            (focus ? ", with your table highlighted." : ".")
          : "Plano ilustrado de la recepción" +
            (focus ? ", con tu mesa resaltada." : ".")
      }
    >
      <defs>
        <pattern
          id={uid + "parquet"}
          width="12"
          height="12"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <path d="M0 0V12M6 0V12" className="tf-parquet-line" />
        </pattern>
        {focus && (
          <mask
            id={uid + "walk"}
            maskUnits="userSpaceOnUse"
            x={0}
            y={0}
            width={w}
            height={h}
          >
            <path className="tf-path-mask" d={path} pathLength={1} />
          </mask>
        )}
        <clipPath id={uid + "room"}>
          <path d={sketchRoom(8, 8, w - 16, h - 16, "room")} />
        </clipPath>
      </defs>
      <g
        className="tf-zoom"
        style={{
          transform:
            zoom && focus
              ? `translate(${tx}px, ${ty}px) scale(${scale})`
              : "none",
        }}
      >
        <path
          className="tf-room"
          d={sketchRoom(8, 8, w - 16, h - 16, "room")}
        />
        <g clipPath={`url(#${uid}room)`}>
          {water ? (
            <g className="tf-water">
              <path
                className="tf-water-fill"
                d={`M0,0H${w}V44C${w * 0.8},54 ${w * 0.62},38 ${w * 0.45},48S${w * 0.12},40 0,50Z`}
              />
              {[22, 34].map((y, i) => (
                <path
                  key={y}
                  className="tf-wave"
                  d={`M${20 + i * 26},${y}c10,-5 18,-5 26,0s16,5 26,0M${214 + i * 22},${y + 4}c10,-5 18,-5 26,0s16,5 26,0`}
                />
              ))}
              <circle className="tf-sun-glow" cx={w - 58} cy={30} r={24} />
              <circle className="tf-sun" cx={w - 58} cy={30} r={13} />
              <text
                className="tf-zone"
                x={w / 2 - 40}
                y={30}
                textAnchor="middle"
              >
                {locale === "en" ? "The water" : "El mar"}
              </text>
            </g>
          ) : (
            <g className="tf-garden">
              {Array.from({ length: 11 }, (_, i) => (
                <path
                  key={i}
                  className="tf-shrub"
                  d={roughCircle(
                    18 + i * 33,
                    26 + (i % 2) * 5,
                    13 + (i % 3) * 2,
                    "shrub" + i,
                    0.14,
                  )}
                />
              ))}
            </g>
          )}
        </g>

        {/* Festoon lights strung over the dance floor. */}
        <g className="tf-lights" aria-hidden="true">
          {[0].map((row) => {
            const y0 = dance.y - dance.h / 2 - 26 + row * (dance.h + 40);
            const sag = 16;
            const x0 = 24,
              x1 = w - 24;
            return (
              <g key={row}>
                <path
                  className="tf-wire"
                  d={`M${x0},${y0} Q${w / 2},${y0 + sag * 2} ${x1},${y0}`}
                />
                {Array.from({ length: 13 }, (_, i) => {
                  const t = (i + 0.5) / 13;
                  const bx = x0 + (x1 - x0) * t;
                  const by = y0 + sag * 2 * 2 * t * (1 - t);
                  return (
                    <circle
                      key={i}
                      className="tf-bulb"
                      cx={f(bx)}
                      cy={f(by + 3)}
                      r={2.2}
                      style={{
                        animationDelay: ((i * 37 + row * 90) % 260) * 10 + "ms",
                      }}
                    />
                  );
                })}
              </g>
            );
          })}
        </g>

        {/* The couple's table, facing the room. */}
        <g className="tf-head tf-in" style={{ animationDelay: "120ms" }}>
          {[0, 1].map((i) => (
            <circle
              key={i}
              className="tf-chair is-couple"
              cx={head.x - 13 + i * 26}
              cy={head.y - 18}
              r={5.5}
            />
          ))}
          <path
            className="tf-head-table"
            d={roughRect(head.x - head.w / 2, head.y - 10, head.w, 20, "head")}
          />
          <text
            className="tf-label"
            x={head.x}
            y={head.y + 4.5}
            textAnchor="middle"
          >
            {couple}
          </text>
        </g>

        {/* Dance floor */}
        <g className="tf-in" style={{ animationDelay: "200ms" }}>
          <path
            className="tf-dance"
            d={roughRect(
              dance.x - dance.w / 2,
              dance.y - dance.h / 2,
              dance.w,
              dance.h,
              "dance",
              2,
            )}
          />
          <path
            className="tf-dance-hatch"
            fill={`url(#${uid}parquet)`}
            d={roughRect(
              dance.x - dance.w / 2 + 6,
              dance.y - dance.h / 2 + 6,
              dance.w - 12,
              dance.h - 12,
              "dance-in",
              1.4,
            )}
          />
          <text
            className="tf-zone tf-zone-floor"
            x={dance.x}
            y={dance.y + 4}
            textAnchor="middle"
          >
            {locale === "en" ? "Dance floor" : "Pista de baile"}
          </text>
        </g>

        {/* Bar and the way in */}
        <g className="tf-in" style={{ animationDelay: "260ms" }}>
          <path
            className="tf-bar"
            d={roughRect(bar.x - 22, bar.y - 9, 44, 18, "bar")}
          />
          <text className="tf-zone" x={bar.x} y={bar.y + 4} textAnchor="middle">
            Bar
          </text>
          <path
            className="tf-door"
            d={`M${door.x - 26},${door.y + 6}q26,-14 52,0`}
          />
          <text className="tf-zone" x={door.x + 34} y={door.y + 1}>
            {locale === "en" ? "Way in" : "Entrada"}
          </text>
        </g>

        {focus && (
          <path className="tf-path" d={path} mask={`url(#${uid}walk)`} />
        )}

        {seating.tables.map((table, index) => {
          const slot = slots[index];
          if (!slot) return null;
          const yours = mine.has(table.id);
          const chairs = Math.max(2, Math.min(12, table.capacity));
          const own = householdAt(table.id);
          return (
            <g
              key={table.id}
              className={"tf-table tf-in" + (yours ? " is-yours" : "")}
              style={{ animationDelay: 300 + index * 70 + "ms" }}
            >
              {yours && (
                <circle
                  className="tf-halo"
                  cx={slot.x}
                  cy={slot.y}
                  r={slot.r + 20}
                />
              )}
              {Array.from({ length: chairs }, (_, i) => {
                const a = -Math.PI / 2 + (i / chairs) * Math.PI * 2;
                const state =
                  yours && i < own
                    ? " is-you"
                    : i < table.seated
                      ? " is-taken"
                      : "";
                return (
                  <circle
                    key={i}
                    className={"tf-chair" + state}
                    cx={f(slot.x + Math.cos(a) * (slot.r + 9))}
                    cy={f(slot.y + Math.sin(a) * (slot.r + 9))}
                    r={slot.r > 24 ? 5 : 4.2}
                  />
                );
              })}
              <path
                className="tf-top"
                d={roughCircle(slot.x, slot.y, slot.r, table.id)}
              />
              {yours && (
                <path
                  className="tf-heart"
                  d={`M${slot.x},${slot.y + 7}c-9,-6 -13,-10 -13,-15c0,-4 3,-7 7,-7c3,0 5,2 6,4c1,-2 3,-4 6,-4c4,0 7,3 7,7c0,5 -4,9 -13,15z`}
                />
              )}
              <text
                className="tf-name"
                x={slot.x}
                y={slot.y + slot.r + 29}
                textAnchor="middle"
              >
                {tableName(table.name)}
              </text>
            </g>
          );
        })}

        {focus && (
          <g
            className="tf-pin"
            style={{
              transformOrigin: `${focus.x}px ${focus.y - focus.r - 22}px`,
            }}
          >
            <path
              className="tf-pin-tag"
              d={`M${focus.x - 34},${focus.y - focus.r - 48}h68a6,6 0 0 1 6,6v12a6,6 0 0 1 -6,6h-28l-6,7l-6,-7h-28a6,6 0 0 1 -6,-6v-12a6,6 0 0 1 6,-6z`}
            />
            <text
              className="tf-pin-text"
              x={focus.x}
              y={focus.y - focus.r - 33}
              textAnchor="middle"
            >
              {locale === "en" ? "You’re here" : "Tu mesa"}
            </text>
          </g>
        )}

        {focus && petals && (
          <g className="tf-petals" aria-hidden="true">
            {Array.from({ length: 7 }, (_, i) => {
              const rnd = prng("petals" + i * 7919 + focus.x);
              rnd();
              // Scattered around the sides and below, clear of the tag above.
              const a =
                -0.2 * Math.PI + (i / 6) * 1.4 * Math.PI + (rnd() - 0.5) * 0.3;
              const dist = focus.r + 26 + rnd() * 34;
              const x = focus.x + Math.cos(a) * dist;
              const y = focus.y + Math.sin(a) * dist * 0.8;
              return (
                <path
                  key={i}
                  className="tf-petal"
                  style={{
                    animationDelay: 900 + i * 160 + "ms",
                  }}
                  transform={`rotate(${Math.round(rnd() * 360)} ${f(x)} ${f(y)})`}
                  d={`M${f(x)},${f(y)}c-5.5,-4 -7,-12.5 -1.5,-17c1.5,2 3.5,2.8 5.5,0.7c5,5.6 2.8,12.6 -4,16.3z`}
                />
              );
            })}
          </g>
        )}
      </g>
    </svg>
  );
}

/** The plan and everything a guest needs to find their seat. */
export function TableFinderPanel({
  data,
  locale,
}: {
  data: GuestData;
  locale: Locale;
}) {
  const { data: seating, failed } = useSeating(data.token);
  const [zoom, setZoom] = useState(false);
  const plan = useMemo(
    () => planFor(seating?.tables.length ?? 0),
    [seating?.tables.length],
  );
  const mine = useMemo(
    () =>
      new Set(
        (seating?.household ?? [])
          .map((g) => g.table_id)
          .filter((id): id is string => Boolean(id)),
      ),
    [seating],
  );

  if (!seating) {
    // Without the plan, the pass still knows the table name.
    const fallback = data.guests.find((g) => g.table_name)?.table_name;
    return (
      <div className="tf-panel is-loading" aria-busy={!failed}>
        {failed ? (
          <p className="tf-lede">
            {fallback
              ? (locale === "en" ? "Your table: " : "Tu mesa: ") + fallback
              : locale === "en"
                ? "Your table will appear here soon."
                : "Tu mesa aparecerá aquí pronto."}
          </p>
        ) : (
          <div className="tf-skeleton" />
        )}
      </div>
    );
  }

  const tables = seating.tables.filter((t) => mine.has(t.id));
  const primary = tables[0];
  const slot = primary ? plan.slots[seating.tables.indexOf(primary)] : null;
  const people = seating.household.map((g) => g.first).filter(Boolean);
  const mates = primary ? (seating.tablemates[primary.id] ?? []) : [];
  const split = tables.length > 1;
  const water = data.wedding.world === "riviera";
  const petals = weddingBotanical(data.wedding.settings) === "cherry-blossom";

  return (
    <div className={"tf-panel" + (primary ? " is-seated" : "")}>
      <div className="tf-stage">
        <div className="tf-frame">
          <FloorPlan
            seating={seating}
            plan={plan}
            mine={mine}
            zoom={zoom}
            couple={coupleFirstNames(data.wedding.names)}
            water={water}
            petals={petals}
            locale={locale}
          />
        </div>
        {slot && (
          <button
            type="button"
            className="tf-zoom-toggle"
            aria-pressed={zoom}
            onClick={() => setZoom((z) => !z)}
          >
            {zoom ? (
              <MagnifyingGlassMinusIcon size={18} />
            ) : (
              <MagnifyingGlassPlusIcon size={18} />
            )}
            {zoom
              ? locale === "en"
                ? "Whole room"
                : "Toda la sala"
              : locale === "en"
                ? "Closer look"
                : "Acercar"}
          </button>
        )}
      </div>
      <div className="tf-copy" aria-live="polite">
        {primary && slot ? (
          <>
            <p className="tf-kicker">
              {joinNames(people, locale)}
              {locale === "en"
                ? ", you’re seated at"
                : people.length > 1
                  ? ", os sentáis en"
                  : ", te sientas en"}
            </p>
            <h3 className="tf-table-name">
              {split ? tables.map((t) => t.name).join(" · ") : primary.name}
            </h3>
            <p className="tf-lede">{placeHint(slot, plan, locale)}</p>
            {split && (
              <ul className="tf-split">
                {seating.household
                  .filter((g) => g.table_id)
                  .map((g, i) => (
                    <li key={i}>
                      <strong>{g.first}</strong>
                      {seating.tables.find((t) => t.id === g.table_id)?.name}
                    </li>
                  ))}
              </ul>
            )}
            <div className="tf-company">
              <h4>
                {locale === "en" ? "At your table" : "En tu mesa"}
                <span>
                  {primary.seated}/{primary.capacity}{" "}
                  {locale === "en" ? "seats" : "sillas"}
                </span>
              </h4>
              <ul>
                {seating.household
                  .filter((g) => g.table_id === primary.id)
                  .map((g, i) => (
                    <li key={"h" + i} className="is-you">
                      {g.first}
                    </li>
                  ))}
                {mates.map((name, i) => (
                  <li key={"m" + i}>{name}</li>
                ))}
              </ul>
              {mates.length > 0 && (
                <p>
                  {locale === "en"
                    ? "A few friendly faces to say hello to."
                    : "Algunas caras amigas a las que saludar."}
                </p>
              )}
            </div>
          </>
        ) : (
          <>
            <p className="tf-kicker">
              {locale === "en" ? "Where you’ll sit" : "Dónde te sentarás"}
            </p>
            <h3 className="tf-table-name is-pending">
              {locale === "en"
                ? "Your table is being set"
                : "Estamos preparando tu mesa"}
            </h3>
            <p className="tf-lede">
              {locale === "en"
                ? "The seating plan is still coming together. Your table will light up here, and on your pass, as soon as it is chosen."
                : "El plano de mesas aún se está preparando. Tu mesa aparecerá aquí, y en tu pase, en cuanto esté elegida."}
            </p>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * "Where am I sitting?" Shown once the household has a seat. The dock variant
 * opens the plan in its own sheet; the pass variant unfolds it in place.
 */
export default function GuestTableFinder({
  data,
  locale,
  variant = "dock",
}: {
  data: GuestData;
  locale: Locale;
  variant?: "dock" | "pass";
}) {
  const [open, setOpen] = useState(false);
  const [host, setHost] = useState<Element | null>(null);
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    section.current?.scrollIntoView({
      behavior: still ? "auto" : "smooth",
      block: "start",
    });
  }, [open]);
  const seated = data.guests.some((g) => g.table_name);
  if (!seated) return null;
  const label = locale === "en" ? "Find your table" : "Encuentra tu mesa";

  if (variant === "pass")
    return (
      <section ref={section} className={"tf-pass" + (open ? " is-open" : "")}>
        <button
          type="button"
          className="table-finder-open"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <ChairIcon size={20} />
          <span>
            {open
              ? locale === "en"
                ? "Hide the floor plan"
                : "Ocultar el plano"
              : label}
          </span>
        </button>
        {open && <TableFinderPanel data={data} locale={locale} />}
      </section>
    );

  return (
    <>
      <button
        type="button"
        className="table-finder-trigger"
        onClick={(event) =>
          setHost(
            event.currentTarget.closest(".guest-experience") ?? document.body,
          )
        }
        aria-label={label}
      >
        <ChairIcon size={18} />
        <span>{locale === "en" ? "Your table" : "Tu mesa"}</span>
      </button>
      {host &&
        // The dock styles its own buttons; the sheet lives beside it instead,
        // still inside the guest page so it keeps the wedding's colours.
        createPortal(
          <Modal
            title={label}
            onClose={() => setHost(null)}
            wide
            className="guest-paper-dialog table-finder-dialog"
          >
            <TableFinderPanel data={data} locale={locale} />
          </Modal>,
          host,
        )}
    </>
  );
}
