"use client";
import {
  FileCsvIcon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "../ui";
import { brandMarks, type BrandMark } from "./brand-marks";
import type { PanelProps } from "./shared";
import "./connections.css";

// The tools a planner already uses, each with how it actually connects. CRMs
// do not store guest replies through any API, so they are labelled by the
// honest route (via Zapier / Make, or by file), never as a native sync.

export type Status = "Connected" | "Set up" | "Export";
type Integration = {
  key: string;
  name: string;
  mark?: BrandMark;
  /** Official app icon from the brand's own site, for tools simple-icons lacks. */
  image?: string;
  fallback?: ReactNode;
  how: string;
  /** Host suffixes that mean this tool is the live webhook destination. */
  hosts?: string[];
  base: "webhook" | "recipe" | "export";
};

export const integrations: Integration[] = [
  { key: "zapier", name: "Zapier", mark: brandMarks.zapier, how: "Signed webhook (Catch Hook)", hosts: ["zapier.com"], base: "webhook" },
  { key: "make", name: "Make", mark: brandMarks.make, how: "Signed webhook", hosts: ["make.com", "integromat.com"], base: "webhook" },
  { key: "n8n", name: "n8n", mark: brandMarks.n8n, how: "Signed webhook", hosts: ["n8n.cloud", "n8n.io"], base: "webhook" },
  { key: "googlesheets", name: "Google Sheets", mark: brandMarks.googlesheets, how: "Every reply as a row, via Zapier or Make", base: "recipe" },
  { key: "airtable", name: "Airtable", mark: brandMarks.airtable, how: "Replies as records, via Zapier or Make", base: "recipe" },
  { key: "gmail", name: "Gmail", mark: brandMarks.gmail, how: "Decline alerts, via Zapier or Make", base: "recipe" },
  { key: "slack", name: "Slack", image: "/images/brands/slack.webp", how: "Decline alerts, via Zapier or Make", base: "recipe" },
  { key: "honeybook", name: "HoneyBook", image: "/images/brands/honeybook.webp", how: "Task or note via Zapier; guests stay in your Sheet", base: "recipe" },
  { key: "dubsado", name: "Dubsado", image: "/images/brands/dubsado.webp", how: "Task or note via Zapier; guests stay in your Sheet", base: "recipe" },
  { key: "17hats", name: "17hats", image: "/images/brands/17hats.webp", how: "Task or note via Zapier; guests stay in your Sheet", base: "recipe" },
  { key: "aisleplanner", name: "Aisle Planner", image: "/images/brands/aisleplanner.webp", how: "By Individual guest export, paste into their template", base: "export" },
  { key: "csv", name: "Excel & CSV", fallback: <FileCsvIcon size={20} weight="duotone" />, how: "Import a list, export any sheet", base: "export" },
];

export function statusFor(item: Integration, destination: string | null, enabled: boolean): Status {
  if (item.base === "export") return "Export";
  if (item.base === "webhook" && destination && enabled) {
    const host = destination.split("/")[0].toLowerCase();
    if (item.hosts?.some((h) => host === h || host.endsWith("." + h))) return "Connected";
  }
  return "Set up";
}

export function Mark({ item, size = 22 }: { item: Integration; size?: number }) {
  if (item.image)
    return (
      <span className="cx-mark cx-mark-image">
        <img src={item.image} alt={item.name} width={size + 6} height={size + 6} loading="lazy" />
      </span>
    );
  return item.mark ? (
    <span className="cx-mark" style={{ ["--brand" as string]: item.mark.hex }}>
      <svg viewBox="0 0 24 24" width={size} height={size} role="img" aria-label={item.mark.title}>
        <path d={item.mark.path} fill="currentColor" />
      </svg>
    </span>
  ) : (
    <span className="cx-mark cx-mark-neutral" aria-hidden="true">
      {item.fallback}
    </span>
  );
}

/** Loads the live webhook destination so each tile can say if it is connected. */
export function useWebhookDestination(weddingId: string, canEdit: boolean) {
  const [state, setState] = useState<{ destination: string | null; enabled: boolean }>({
    destination: null,
    enabled: false,
  });
  useEffect(() => {
    if (!canEdit) return;
    let live = true;
    api(`/api/studio/connections/webhook?wedding=${weddingId}`)
      .then((r: { webhook: { destination: string; enabled: boolean } | null }) => {
        if (live)
          setState({ destination: r.webhook?.destination ?? null, enabled: Boolean(r.webhook?.enabled) });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [weddingId, canEdit]);
  return state;
}

/** The full grid on the Connections page. */
export function IntegrationGrid({
  destination,
  enabled,
}: {
  destination: string | null;
  enabled: boolean;
}) {
  return (
    <ul className="cx-tiles" aria-label="Tools Vow Motion works with">
      {integrations.map((item) => {
        const status = statusFor(item, destination, enabled);
        return (
          <li key={item.key} className="cx-tile">
            <Mark item={item} />
            <div>
              <b>{item.name}</b>
              <small>{item.how}</small>
            </div>
            <span className={"cx-state " + status.toLowerCase().replace(" ", "-")}>{status}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** A compact "Works with" strip for the Studio overview. */
export function WorksWith({ data }: Pick<PanelProps, "data">) {
  const w = data.wedding;
  const { destination, enabled } = useWebhookDestination(w.id, data.role !== "viewer");
  const connected = integrations.filter(
    (i) => statusFor(i, destination, enabled) === "Connected",
  );
  return (
    <section className="cx-strip" aria-labelledby="cx-strip-title">
      <div className="cx-strip-head">
        <h2 id="cx-strip-title">Works with your tools</h2>
        <p>
          {connected.length
            ? `Replies are flowing to ${connected.map((c) => c.name).join(", ")}.`
            : "Replies go out by signed webhook through Zapier, Make or n8n, and by CSV."}
        </p>
        <Link className="cx-strip-link" href={`/studio/connections?wid=${w.id}`}>
          See connections
        </Link>
      </div>
      <ul className="cx-strip-marks">
        {integrations.map((item) => {
          const status = statusFor(item, destination, enabled);
          return (
            <li
              key={item.key}
              title={`${item.name}: ${item.how}`}
              className={status === "Connected" ? "on" : undefined}
            >
              <Mark item={item} size={20} />
              <span>{item.name}</span>
              {status === "Connected" && <i className="cx-strip-on">Connected</i>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
