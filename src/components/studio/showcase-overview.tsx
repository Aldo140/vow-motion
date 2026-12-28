"use client";
import Link from "next/link";
import { formatDate } from "@/lib/worlds";
import WeddingPhoto from "../wedding-photo";
import { Arrow } from "../ui";
import type { PanelProps } from "./shared";

// A planner showcase opens on one plain page: where the replies stand, what the
// kitchen needs, and the few places a planner would actually click. Everything
// else in the Studio stays out of the way until the planner goes looking for it.
export function ShowcaseOverview({ data }: PanelProps) {
  const w = data.wedding,
    key = String(w.settings.showcase || ""),
    studio = data.wedding.settings.identity as { plannerName?: string } | undefined;
  const href = (section: string) => `/studio/${section}?wid=${w.id}`;
  const attending = data.guests.filter((g) => g.status === "attending"),
    declined = data.guests.filter((g) => g.status === "declined"),
    waiting = data.guests.filter((g) => g.status === "pending");
  const replied = new Set(
    data.guests.filter((g) => g.status !== "pending").map((g) => g.household_id),
  );
  const meals = new Map<string, number>();
  for (const g of attending) {
    const meal = g.meal || "Not chosen yet";
    meals.set(meal, (meals.get(meal) || 0) + 1);
  }
  const dietary = attending.filter((g) => g.dietary.trim());
  const tiles = [
    ["rsvps", "RSVPs and meals", "Who is coming to each event, what they will eat, and any allergies."],
    ["guests", "Guest list", "Every household, with its own private invitation link. Import or export by CSV."],
    ["seating", "Seating", "Drag guests onto tables. Table sizes are checked as you go."],
    ["messages", "Reminders", "Nudge only the households who have not replied yet."],
  ] as const;
  return (
    <div className="showcase-overview">
      <header className="showcase-intro">
        <p>{studio?.plannerName ? `A sample wedding for ${studio.plannerName}` : "A sample wedding"}</p>
        <h1>{w.names}</h1>
        <span>
          {formatDate(w.date)} · {w.location}
        </span>
        <p className="showcase-lede">
          This is what you would see as the planner. The couple and guests are made up, so click
          anything and change whatever you like.
        </p>
      </header>

      <section className="showcase-numbers" aria-label="Replies so far">
        {[
          [`${replied.size} of ${data.households.length}`, "households replied"],
          [attending.length, "guests coming"],
          [waiting.length, "still to reply"],
          [declined.length, "can’t make it"],
        ].map(([n, label]) => (
          <Link href={href("rsvps")} key={label}>
            <strong>{n}</strong>
            <span>{label}</span>
          </Link>
        ))}
      </section>

      <div className="showcase-pair">
        <section className="showcase-card">
          <h2>For the kitchen</h2>
          <p>Meal choices from guests who are coming.</p>
          <ul>
            {[...meals].map(([meal, n]) => (
              <li key={meal}>
                <span>{meal}</span>
                <b>{n}</b>
              </li>
            ))}
            {!meals.size && <li>No meals chosen yet.</li>}
          </ul>
          <p className="showcase-note">
            {dietary.length} {dietary.length === 1 ? "guest has" : "guests have"} a dietary note.{" "}
            <a href={`/api/studio/export?wedding=${w.id}`}>Download the full list (CSV)</a>
          </p>
        </section>

        <section className="showcase-card showcase-invite">
          <WeddingPhoto wedding={w} placement="invitation" alt="" />
          <div>
            <h2>What guests see</h2>
            <p>Each household opens its own invitation, replies, and picks meals. No app or login.</p>
            <a className="button" href={key ? `/for/${key}` : href("invitations")}>
              Open the guest invitation <Arrow size={15} />
            </a>
          </div>
        </section>
      </div>

      <section className="showcase-tiles" aria-label="Try these">
        <h2>Try these</h2>
        <div>
          {tiles.map(([section, title, text]) => (
            <Link href={href(section)} key={section}>
              <b>
                {title} <Arrow size={14} />
              </b>
              <span>{text}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
