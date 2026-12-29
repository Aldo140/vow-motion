"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArmchairIcon,
  BellRingingIcon,
  CookingPotIcon,
  DownloadSimpleIcon,
  EnvelopeOpenIcon,
  UploadSimpleIcon,
} from "@phosphor-icons/react";
import { formatDate } from "@/lib/worlds";
import { Arrow } from "../ui";
import type { PanelProps } from "./shared";
import { WorksWith } from "./integrations";
import "@/app/data-handling.css";

// A planner showcase opens on one page a planner can read in seconds: where the
// replies stand, what the caterer needs, who still has to answer, and how the
// guest list goes in and out of the tools she already uses.

const reduced = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function useCountUp(target: number, delay = 0) {
  const [value, setValue] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (reduced()) {
      from.current = target;
      const t = setTimeout(() => setValue(target), 0);
      return () => clearTimeout(t);
    }
    const start = from.current,
      duration = 1100;
    let frame = 0,
      began = 0;
    const tick = (now: number) => {
      if (!began) began = now + delay;
      const p = Math.min(1, Math.max(0, (now - began) / duration));
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(start + (target - start) * eased));
      if (p < 1) frame = requestAnimationFrame(tick);
      else from.current = target;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, delay]);
  return value;
}

function Count({ value, delay }: { value: number; delay?: number }) {
  const shown = useCountUp(value, delay);
  return (
    <span aria-hidden="true" className="sc-num">
      {shown}
    </span>
  );
}

// "Sea bass, Sea bass" reads as a typo; "2 Sea bass" reads as an order.
const mealSummary = (meals: string[]) => {
  const counts = new Map<string, number>();
  for (const m of meals) counts.set(m, (counts.get(m) || 0) + 1);
  return [...counts].map(([m, n]) => (n > 1 ? `${n} ${m}` : m)).join(", ");
};

type Reply = {
  id: string;
  name: string;
  people: string[];
  coming: number;
  declined: number;
  meals: string[];
  notes: string[];
  waiting: boolean;
};

export function ShowcaseOverview({ data, refresh }: PanelProps) {
  const w = data.wedding,
    key = String(w.settings.showcase || ""),
    studio = (w.settings.identity as { plannerName?: string } | undefined)?.plannerName;
  const href = (section: string) => `/studio/${section}?wid=${w.id}`;
  const exportHref = (sheet?: string) =>
    `/api/studio/export?wedding=${w.id}${sheet ? `&sheet=${sheet}` : ""}`;
  const guestHref = key ? `/for/${key}` : href("invitations");

  // Replies arrive from guests' own invitations, so keep the page current
  // while it is open: a reply sent from the guest view shows up here.
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);
  useEffect(() => {
    const update = () => {
      if (document.visibilityState === "visible") void refreshRef.current();
    };
    const timer = setInterval(update, 15000);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, []);

  const attending = data.guests.filter((g) => g.status === "attending"),
    declined = data.guests.filter((g) => g.status === "declined");
  const households: Reply[] = data.households.map((h) => {
    const people = data.guests.filter((g) => g.household_id === h.id);
    return {
      id: h.id,
      name: h.name,
      people: people.map((g) => g.name.split(" ")[0]),
      coming: people.filter((g) => g.status === "attending").length,
      declined: people.filter((g) => g.status === "declined").length,
      meals: people.filter((g) => g.status === "attending" && g.meal).map((g) => g.meal),
      notes: people.filter((g) => g.dietary.trim()).map((g) => g.dietary.trim()),
      waiting: people.length > 0 && people.every((g) => g.status === "pending"),
    };
  });
  const replied = households.filter((h) => !h.waiting && h.people.length),
    waiting = households.filter((h) => h.waiting);
  const total = data.households.length || 1;
  // The showcase link opens the invitation as its first household; invite the
  // planner to reply as them while that household is still waiting.
  const tryHousehold = key
    ? waiting.find((h) => /navarro/i.test(h.name)) || null
    : null;

  // Mark a household that replied while this page was open.
  const seen = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<string[]>([]);
  const repliedKey = replied.map((h) => h.id).join(",");
  useEffect(() => {
    const ids = new Set(repliedKey ? repliedKey.split(",") : []);
    if (seen.current) {
      const added = [...ids].filter((id) => !seen.current?.has(id));
      if (added.length) {
        const t = setTimeout(() => setFresh((f) => [...added, ...f]), 0);
        seen.current = ids;
        return () => clearTimeout(t);
      }
    }
    seen.current = ids;
  }, [repliedKey]);
  const feed = [
    ...replied.filter((h) => fresh.includes(h.id)),
    ...replied.filter((h) => !fresh.includes(h.id)),
  ];

  const meals = new Map<string, number>();
  for (const g of attending) {
    const meal = g.meal || "Not chosen yet";
    meals.set(meal, (meals.get(meal) || 0) + 1);
  }
  const mealRows = [...meals].sort((a, b) => b[1] - a[1]);
  const dietary = attending.filter((g) => g.dietary.trim());
  const seated = attending.filter((g) => g.table_id || g.table_name).length;
  const seats = data.tables.reduce((n, t) => n + (t.capacity || 0), 0);

  const ring = 2 * Math.PI * 54;
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setDrawn(true), 120);
    return () => clearTimeout(t);
  }, []);
  const share = replied.length / total;

  return (
    <div className="sc">
      <section className="sc-hero" aria-labelledby="sc-title">
        <div className="sc-hero-copy">
          <p className="sc-kicker">
            {studio ? `Prepared for ${studio}` : "Prepared for you"}
            <span>Sample couple</span>
          </p>
          <h1 id="sc-title">{w.names}</h1>
          <p className="sc-when">
            {formatDate(w.date)} · {w.location}
          </p>
          <p className="sc-lede">
            Every household replies from its own invitation. You see it here,
            ready for the caterer, the seating chart and your CRM.
          </p>
          <div className="sc-actions">
            <a className="sc-btn sc-btn-light" href={guestHref}>
              <EnvelopeOpenIcon size={18} weight="duotone" /> See what guests see
            </a>
            <a className="sc-btn sc-btn-ghost" href={exportHref()} download>
              <DownloadSimpleIcon size={18} /> Guest list CSV
            </a>
          </div>
        </div>

        <Link href={href("rsvps")} className="sc-ring" aria-label={`${replied.length} of ${data.households.length} households have replied. Open RSVPs.`}>
          <svg viewBox="0 0 128 128" aria-hidden="true">
            <circle cx="64" cy="64" r="54" className="sc-ring-track" />
            <circle
              cx="64"
              cy="64"
              r="54"
              className="sc-ring-fill"
              strokeDasharray={ring}
              strokeDashoffset={drawn ? ring * (1 - share) : ring}
            />
          </svg>
          <div>
            <strong>
              <Count value={replied.length} />
              <small>/{data.households.length}</small>
            </strong>
            <span>households replied</span>
          </div>
        </Link>

        <ul className="sc-stats" aria-label="Replies so far">
          {(
            [
              [attending.length, "guests coming", "rsvps"],
              [waiting.length, waiting.length === 1 ? "household to chase" : "households to chase", "messages"],
              [declined.length, "can’t make it", "rsvps"],
              [dietary.length, dietary.length === 1 ? "dietary note" : "dietary notes", "rsvps"],
            ] as const
          ).map(([n, label, to], i) => (
            <li key={label}>
              <Link href={href(to)}>
                <Count value={n} delay={200 + i * 120} />
                <span className="sr-only">{n} </span>
                <span>{label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="sc-grid">
        <section className="sc-card sc-feed" aria-labelledby="sc-feed-title">
          <header>
            <h2 id="sc-feed-title">Replies</h2>
            <span className="sc-live">
              <i aria-hidden="true" /> Updates as guests answer
            </span>
          </header>
          <ol>
            {feed.map((h, i) => (
              <li
                key={h.id}
                className={fresh.includes(h.id) ? "is-new" : ""}
                style={{ animationDelay: `${0.25 + i * 0.09}s` }}
              >
                <span className="sc-avatar" aria-hidden="true">
                  {h.name.slice(0, 1)}
                </span>
                <div>
                  <b>{h.name.replace(/ household$/, "")}</b>
                  <span>
                    {h.coming
                      ? `${h.people.join(" & ")} · ${mealSummary(h.meals) || "meal to choose"}`
                      : `${h.people.join(" & ")} sent their regrets`}
                  </span>
                  {h.notes.length > 0 && <em>{h.notes.join(", ")}</em>}
                </div>
                <span className={"sc-chip " + (h.coming ? "yes" : "no")}>
                  {fresh.includes(h.id)
                    ? "Just replied"
                    : h.coming
                      ? `${h.coming} coming`
                      : "Declined"}
                </span>
              </li>
            ))}
            {!feed.length && <li className="sc-empty">No replies yet.</li>}
          </ol>
        </section>

        <div className="sc-side">
          <section className="sc-card sc-kitchen" aria-labelledby="sc-kitchen-title">
            <header>
              <CookingPotIcon size={22} weight="duotone" aria-hidden="true" />
              <h2 id="sc-kitchen-title">For the caterer</h2>
            </header>
            <ul>
              {mealRows.map(([meal, n], i) => (
                <li key={meal}>
                  <div>
                    <span>{meal}</span>
                    <b>{n}</b>
                  </div>
                  <i
                    aria-hidden="true"
                    style={{
                      ["--w" as string]: `${(n / (attending.length || 1)) * 100}%`,
                      animationDelay: `${0.4 + i * 0.12}s`,
                    }}
                  />
                </li>
              ))}
              {!mealRows.length && <li>No meals chosen yet.</li>}
            </ul>
            {dietary.length > 0 && (
              <p className="sc-diet">
                {dietary.map((g) => (
                  <span key={g.id}>
                    {g.name.split(" ")[0]}: {g.dietary}
                  </span>
                ))}
              </p>
            )}
            <a className="sc-btn sc-btn-dark" href={exportHref("kitchen")} download>
              <DownloadSimpleIcon size={17} /> Kitchen sheet CSV
            </a>
          </section>

          <section className="sc-card sc-chase" aria-labelledby="sc-chase-title">
            <header>
              <BellRingingIcon size={22} weight="duotone" aria-hidden="true" />
              <h2 id="sc-chase-title">
                {waiting.length
                  ? `Still waiting on ${waiting.length}`
                  : "Everyone has replied"}
              </h2>
            </header>
            {waiting.length > 0 && (
              <>
                <p className="sc-names">
                  {waiting.map((h) => h.name.replace(/ household$/, "")).join(", ")}
                </p>
                <Link className="sc-btn sc-btn-dark" href={href("messages")}>
                  Send them a reminder <Arrow size={15} />
                </Link>
              </>
            )}
          </section>
          {tryHousehold && (
            <section className="sc-card sc-try" aria-labelledby="sc-try-title">
              <h2 id="sc-try-title">Try it in a minute</h2>
              <p>
                Open the invitation as the {tryHousehold.name.replace(/ household$/, "")} household,
                reply, then come back. Their answer shows up here in Replies.
              </p>
              <a className="sc-btn sc-btn-dark" href={guestHref}>
                <EnvelopeOpenIcon size={17} weight="duotone" /> Reply as a guest
              </a>
            </section>
          )}
        </div>
      </div>

      <div className="sc-pair">
        <Link href={href("seating")} className="sc-card sc-seating">
          <header>
            <ArmchairIcon size={22} weight="duotone" aria-hidden="true" />
            <h2>Seating</h2>
            <Arrow size={16} />
          </header>
          <p>
            <strong>{seated}</strong> of {attending.length} guests seated across{" "}
            {data.tables.length} tables. Drag to move anyone; table sizes are
            checked as you go.
          </p>
          <div className="sc-tables" aria-hidden="true">
            {data.tables.map((t) => {
              const at = attending.filter(
                (g) => g.table_id === t.id || g.table_name === t.name,
              ).length;
              const cap = Math.max(t.capacity || 0, at, 1);
              return (
                <figure key={t.id}>
                  <div className="sc-table">
                    {Array.from({ length: cap }, (_, i) => (
                      <i
                        key={i}
                        className={i < at ? "on" : ""}
                        style={{
                          transform: `rotate(${(360 / cap) * i}deg) translateY(-37px)`,
                          animationDelay: `${0.5 + i * 0.05}s`,
                        }}
                      />
                    ))}
                    <span>{at}</span>
                  </div>
                  <figcaption>{t.name}</figcaption>
                </figure>
              );
            })}
          </div>
          {seats > 0 && <small>{seats} seats in total</small>}
        </Link>

        <section className="sc-card sc-downloads" aria-labelledby="sc-dl-title">
          <header>
            <DownloadSimpleIcon size={22} weight="duotone" aria-hidden="true" />
            <h2 id="sc-dl-title">Hand-offs, one tap each</h2>
          </header>
          <ul>
            {(
              [
                ["Guest list", "Names, emails, households, replies, meals. Ready for your CRM.", undefined],
                ["Kitchen sheet", "Covers per meal, dietary notes, covers by table.", "kitchen"],
                ["Place cards", "Every guest with table and meal, for your stationer.", "placecards"],
                ["Shuttle list", "Who asked for the hotel shuttle.", "shuttle"],
              ] as const
            ).map(([title, text, sheet]) => (
              <li key={title}>
                <a href={exportHref(sheet)} download>
                  <div>
                    <b>{title}</b>
                    <span>{text}</span>
                  </div>
                  <em>CSV</em>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <WorksWith data={data} />

      <section className="sc-fit" aria-labelledby="sc-fit-title">
        <div className="sc-fit-copy">
          <h2 id="sc-fit-title">How it fits your workflow</h2>
          <p>
            Your planning software stays where it is. Vow Motion handles the
            invitation and the replies, then hands you clean files.
          </p>
          <ul>
            <li>
              <UploadSimpleIcon size={20} aria-hidden="true" />
              <b>Bring your list in</b>
              <span>Import a CSV from Excel, Google Sheets or your CRM export.</span>
            </li>
            <li>
              <EnvelopeOpenIcon size={20} aria-hidden="true" />
              <b>Guests reply</b>
              <span>
                Each household gets a private link. No app, no login. Meals and
                dietary notes come with the reply.
              </span>
            </li>
            <li>
              <DownloadSimpleIcon size={20} aria-hidden="true" />
              <b>Take it back out</b>
              <span>Export CSVs whenever you need them, as often as you like.</span>
            </li>
          </ul>
          <p className="sc-honest">
            Planning CRMs do not take guest replies through any API, so there
            is no direct sync. Every reply can be sent automatically through
            Zapier, Make or n8n, and files go in and out by CSV.
          </p>
        </div>
        <div className="sc-price">
          <div>
            <span>Your first pilot wedding</span>
            <strong>Free</strong>
          </div>
          <div>
            <span>Then, founding partner rate</span>
            <strong>
              $325 <small>CAD per wedding</small>
            </strong>
          </div>
          <a className="sc-btn sc-btn-light" href={guestHref}>
            Open the guest invitation <Arrow size={15} />
          </a>
        </div>
      </section>

      <section className="sc-privacy" aria-labelledby="sc-privacy-title">
        <div>
          <h2 id="sc-privacy-title">Privacy, in short</h2>
          <p>
            Guests see only their own household, through a private link. No
            ads, no trackers, nothing sold. Export or delete everything
            whenever you like, and your clients never appear in our marketing
            without written permission.
          </p>
        </div>
        <a href="/planners/privacy">How we handle data</a>
      </section>
    </div>
  );
}
