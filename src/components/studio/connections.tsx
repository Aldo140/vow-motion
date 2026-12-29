"use client";
import {
  CheckCircleIcon,
  CopyIcon,
  DownloadSimpleIcon,
  FileCsvIcon,
  KeyIcon,
  LightningIcon,
  LockIcon,
  PaperPlaneTiltIcon,
  UploadSimpleIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { api } from "../ui";
import { IntegrationGrid } from "./integrations";
import type { PanelProps } from "./shared";
import "./connections.css";

// Vow Motion keeps the guest side of a wedding; a planner's CRM keeps the
// client side. This page is where the two meet: a signed webhook for every
// reply, ready-made recipes, and spreadsheets that drop into other tools.

type EventKey =
  | "rsvp.submitted"
  | "rsvp.changed"
  | "household.declined"
  | "guest_list.changed";
const EVENTS: { key: EventKey; label: string; hint: string }[] = [
  { key: "rsvp.submitted", label: "A household replies", hint: "First RSVP from an invitation" },
  { key: "rsvp.changed", label: "A household changes its reply", hint: "Meal, attendance or answers edited" },
  { key: "household.declined", label: "A household declines", hint: "Nobody in the party can come" },
  { key: "guest_list.changed", label: "The guest list changes", hint: "Guests added, edited or removed in the Studio" },
];
const eventLabel = (key: string) =>
  EVENTS.find((e) => e.key === key)?.label ?? key;

type Webhook = {
  id: string;
  destination: string;
  events: EventKey[];
  include_contact: boolean;
  enabled: boolean;
  created_at: string;
  secret_rotated_at: string;
};
type Delivery = {
  id: string;
  event: string;
  status: "pending" | "delivered" | "failed" | "simulated" | "skipped";
  test: boolean;
  attempts: number;
  response_status: number | null;
  error: string | null;
  created_at: string;
};
type State = { demo: boolean; webhook: Webhook | null; deliveries: Delivery[] };
type TestResult = {
  simulated: boolean;
  status: string;
  response_status?: number;
  error?: string;
  headers?: Record<string, string>;
  payload: unknown;
};

const SAMPLE_URL = "https://hooks.zapier.com/hooks/catch/1234567/abcdefg/";

const when = (iso: string) =>
  new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="cx-copy"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1800);
      }}
    >
      {done ? <CheckCircleIcon size={16} weight="fill" /> : <CopyIcon size={16} />}
      {done ? "Copied" : label}
    </button>
  );
}

function Recipe({
  title,
  tool,
  children,
  note,
}: {
  title: string;
  tool: string;
  children: ReactNode;
  note?: ReactNode;
}) {
  return (
    <article className="cx-recipe">
      <span className="cx-tool">{tool}</span>
      <h3>{title}</h3>
      <ol>{children}</ol>
      {note && <p className="cx-recipe-note">{note}</p>}
    </article>
  );
}

export function Connections({ data, notify }: PanelProps) {
  const w = data.wedding;
  const base = (item: string) =>
    `/api/studio/connections/${item}?wedding=${w.id}`;
  const canEdit = data.role !== "viewer";
  const [state, setState] = useState<State | null>(null);
  const [url, setUrl] = useState("");
  const [events, setEvents] = useState<EventKey[]>([
    "rsvp.submitted",
    "rsvp.changed",
    "household.declined",
  ]);
  const [contact, setContact] = useState(false);
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState("");
  const [test, setTest] = useState<TestResult | null>(null);

  const load = useCallback(async () => {
    if (!canEdit) return;
    try {
      const next = (await api(base("webhook"))) as State;
      setState(next);
      if (next.webhook) {
        setEvents(next.webhook.events);
        setContact(next.webhook.include_contact);
      }
    } catch (e) {
      notify((e as Error).message, "error");
    }
    // base depends only on the wedding id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w.id, canEdit]);
  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  const run = async (name: string, work: () => Promise<void>) => {
    setBusy(name);
    try {
      await work();
    } catch (e) {
      notify((e as Error).message, "error");
    } finally {
      setBusy("");
    }
  };
  const toggle = (key: EventKey) =>
    setEvents((list) =>
      list.includes(key) ? list.filter((k) => k !== key) : [...list, key],
    );

  const hook = state?.webhook;
  const exportHref = (sheet?: string) =>
    `/api/studio/export?wedding=${w.id}${sheet ? `&sheet=${sheet}` : ""}`;

  return (
    <div className="cx">
      <header className="cx-hero">
        <div className="cx-hero-copy">
          <h1>Connections</h1>
          <p>
            Vow Motion keeps the guest side of the wedding: replies, meals,
            dietary notes and seats. Your CRM keeps the client side. Here is
            how the two work together, without anyone retyping a list.
          </p>
        </div>
        <ol className="cx-flow" aria-label="How a reply travels">
          <li>
            <b>Guest replies</b>
            <span>on their private invitation</span>
          </li>
          <li>
            <b>Vow Motion</b>
            <span>signs and sends it</span>
          </li>
          <li>
            <b>Zapier, Make or n8n</b>
            <span>catches it</span>
          </li>
          <li>
            <b>Sheet, Slack, email or CRM</b>
            <span>where you already work</span>
          </li>
        </ol>
        <nav className="cx-ways" aria-label="On this page">
          <a href="#cx-live">
            <LightningIcon size={22} weight="duotone" />
            <b>Send every reply automatically</b>
            <span>A signed webhook, set up in two minutes</span>
          </a>
          <a href="#cx-recipes">
            <PaperPlaneTiltIcon size={22} weight="duotone" />
            <b>Ready-made recipes</b>
            <span>Google Sheets, Slack, email, your CRM</span>
          </a>
          <a href="#cx-exports">
            <FileCsvIcon size={22} weight="duotone" />
            <b>Spreadsheets in and out</b>
            <span>Exports and the import guide</span>
          </a>
        </nav>
      </header>

      <section className="cx-section" aria-labelledby="cx-works-title">
        <div className="cx-section-head">
          <h2 id="cx-works-title">Works with</h2>
          <p>
            How each tool connects today. Planning CRMs do not accept guest
            lists through any API, so we say exactly which route each one uses.
          </p>
        </div>
        <IntegrationGrid
          destination={state?.webhook?.destination ?? null}
          enabled={Boolean(state?.webhook?.enabled)}
        />
      </section>

      <section id="cx-live" className="cx-section cx-live">
        <div className="cx-section-head">
          <h2>Send every reply automatically</h2>
          <p>
            Paste a webhook address from Zapier (Catch Hook), Make, n8n or your
            own server. Each reply arrives within seconds as signed JSON: the
            household, each guest&rsquo;s attendance per event, their meal,
            dietary notes and answers.
          </p>
        </div>

        {!canEdit ? (
          <p className="cx-muted">
            Only the couple and their planner can see or change where replies
            are sent.
          </p>
        ) : !state ? (
          <div className="cx-card cx-loading" aria-busy="true">
            Loading your connection…
          </div>
        ) : (
          <div className="cx-grid">
            <div className="cx-card cx-setup">
              {state.demo && (
                <p className="cx-demo">
                  This is a sample wedding, so nothing leaves Vow Motion. Tests
                  show you the exact message your Zap would receive.
                </p>
              )}
              {secret && (
                <div className="cx-secret" role="status">
                  <KeyIcon size={20} weight="duotone" />
                  <div>
                    <b>Your signing secret, shown once</b>
                    <p>
                      Save it in your Zap or server to check that a message
                      really came from Vow Motion. We will not show it again.
                    </p>
                    <code>{secret}</code>
                    <div className="cx-row">
                      <CopyButton text={secret} label="Copy secret" />
                      <button
                        type="button"
                        className="cx-link"
                        onClick={() => setSecret("")}
                      >
                        I have saved it
                      </button>
                    </div>
                  </div>
                </div>
              )}
              {hook ? (
                <div className="cx-connected">
                  <div className="cx-status">
                    <span className={"cx-dot" + (hook.enabled ? " on" : "")} />
                    <div>
                      <b>{hook.enabled ? "Sending replies to" : "Paused"}</b>
                      <span className="cx-dest">{hook.destination}</span>
                    </div>
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void run("save", async () => {
                        const body: Record<string, unknown> = {
                          events,
                          include_contact: contact,
                        };
                        if (url.trim()) body.url = url.trim();
                        await api(base("webhook"), "PATCH", body);
                        setUrl("");
                        await load();
                        notify("Connection saved.");
                      });
                    }}
                  >
                    <EventPicker events={events} toggle={toggle} />
                    <ContactToggle contact={contact} setContact={setContact} />
                    <label className="cx-field">
                      <span>Change the address (optional)</span>
                      <input
                        type="url"
                        inputMode="url"
                        placeholder="https://hooks.zapier.com/…"
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                      />
                    </label>
                    <div className="cx-actions">
                      <button
                        className="cx-btn cx-btn-dark"
                        disabled={!!busy || !events.length}
                      >
                        {busy === "save" ? "Saving…" : "Save changes"}
                      </button>
                      <button
                        type="button"
                        className="cx-btn"
                        disabled={!!busy}
                        onClick={() =>
                          run("test", async () => {
                            const result = (await api(base("test"), "POST", {
                              event: events.includes("rsvp.submitted")
                                ? "rsvp.submitted"
                                : events[0],
                            })) as TestResult;
                            setTest(result);
                            await load();
                            notify(
                              result.simulated
                                ? "Test simulated. Here is exactly what would be sent."
                                : result.status === "delivered"
                                  ? "Test delivered."
                                  : "The test did not arrive. See the details below.",
                              result.simulated || result.status === "delivered"
                                ? "success"
                                : "error",
                            );
                          })
                        }
                      >
                        <PaperPlaneTiltIcon size={16} />
                        {busy === "test" ? "Sending…" : "Send a test"}
                      </button>
                    </div>
                  </form>
                  <div className="cx-quiet-actions">
                    <button
                      type="button"
                      className="cx-link"
                      disabled={!!busy}
                      onClick={() =>
                        run("pause", async () => {
                          await api(base("webhook"), "PATCH", {
                            enabled: !hook.enabled,
                          });
                          await load();
                        })
                      }
                    >
                      {hook.enabled ? "Pause sending" : "Resume sending"}
                    </button>
                    <button
                      type="button"
                      className="cx-link"
                      disabled={!!busy}
                      onClick={() =>
                        run("rotate", async () => {
                          if (
                            !window.confirm(
                              "Replace the signing secret? Messages signed with the old one will stop verifying.",
                            )
                          )
                            return;
                          const r = (await api(base("rotate"), "POST", {})) as {
                            secret: string;
                          };
                          setSecret(r.secret);
                          await load();
                        })
                      }
                    >
                      Replace secret
                    </button>
                    <button
                      type="button"
                      className="cx-link cx-danger"
                      disabled={!!busy}
                      onClick={() =>
                        run("delete", async () => {
                          if (!window.confirm("Stop sending replies to this address?"))
                            return;
                          await api(base("webhook"), "DELETE");
                          setTest(null);
                          setSecret("");
                          await load();
                          notify("Connection removed.");
                        })
                      }
                    >
                      Disconnect
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  className="cx-new"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void run("create", async () => {
                      const r = (await api(base("webhook"), "POST", {
                        url: url.trim(),
                        events,
                        include_contact: contact,
                      })) as { secret: string };
                      setSecret(r.secret);
                      setUrl("");
                      await load();
                      notify("Connected. Send a test to see it work.");
                    });
                  }}
                >
                  <label className="cx-field">
                    <span>Webhook address</span>
                    <input
                      type="url"
                      inputMode="url"
                      required
                      placeholder="https://hooks.zapier.com/hooks/catch/…"
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                    />
                    <small>Secure https addresses only.</small>
                  </label>
                  {state.demo && !url && (
                    <button
                      type="button"
                      className="cx-link cx-sample"
                      onClick={() => setUrl(SAMPLE_URL)}
                    >
                      Use a sample Zapier address
                    </button>
                  )}
                  <EventPicker events={events} toggle={toggle} />
                  <ContactToggle contact={contact} setContact={setContact} />
                  <button
                    className="cx-btn cx-btn-dark"
                    disabled={!!busy || !events.length || !url.trim()}
                  >
                    <LightningIcon size={16} weight="fill" />
                    {busy === "create" ? "Connecting…" : "Connect"}
                  </button>
                </form>
              )}
            </div>

            <div className="cx-side">
              <div className="cx-card">
                <h3>Recent deliveries</h3>
                {state.deliveries.length ? (
                  <ul className="cx-log">
                    {state.deliveries.map((d) => (
                      <li key={d.id}>
                        <span className={"cx-pill " + d.status}>
                          {d.status === "delivered"
                            ? "Delivered"
                            : d.status === "simulated"
                              ? "Simulated"
                              : d.status === "failed"
                                ? "Failed"
                                : d.status === "skipped"
                                  ? "Skipped"
                                  : "Sending"}
                        </span>
                        <div>
                          <b>
                            {eventLabel(d.event)}
                            {d.test ? " · test" : ""}
                          </b>
                          <small>
                            {when(d.created_at)}
                            {d.response_status ? ` · HTTP ${d.response_status}` : ""}
                            {d.attempts > 1 ? ` · ${d.attempts} tries` : ""}
                            {d.error && d.status !== "delivered" ? ` · ${d.error}` : ""}
                          </small>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="cx-muted">
                    Nothing sent yet. Deliveries appear here with their status
                    and time; the log keeps outcomes only, never guest details.
                  </p>
                )}
              </div>
              <div className="cx-card cx-safety">
                <h3>
                  <LockIcon size={18} weight="duotone" /> How it stays safe
                </h3>
                <ul>
                  <li>Only https addresses on the public internet; private and local networks are refused.</li>
                  <li>
                    Every message is signed with HMAC-SHA256 in the{" "}
                    <code>X-VowMotion-Signature</code> header.
                  </li>
                  <li>5 second timeout, up to 3 tries, no redirects followed.</li>
                  <li>Emails and phone numbers are left out unless you switch them on.</li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {test && (
          <div className="cx-card cx-test" aria-live="polite">
            <div className="cx-test-head">
              <h3>
                {test.simulated
                  ? "Simulated test: exactly what your Zap would receive"
                  : test.status === "delivered"
                    ? `Test delivered${test.response_status ? ` (HTTP ${test.response_status})` : ""}`
                    : "Test did not arrive"}
              </h3>
              <CopyButton text={JSON.stringify(test.payload, null, 2)} label="Copy JSON" />
            </div>
            {!test.simulated && test.status !== "delivered" && (
              <p className="cx-warn">
                <WarningCircleIcon size={18} /> {test.error || "No response."}{" "}
                Check the address is still turned on in Zapier or Make.
              </p>
            )}
            {test.headers && (
              <pre className="cx-code cx-headers">
                {Object.entries(test.headers)
                  .map(([k, v]) => `${k}: ${v}`)
                  .join("\n")}
              </pre>
            )}
            <pre className="cx-code">{JSON.stringify(test.payload, null, 2)}</pre>
          </div>
        )}

        <details className="cx-dev">
          <summary>For developers: checking the signature</summary>
          <p>
            The header reads <code>t=&lt;unix seconds&gt;,v1=&lt;hex&gt;</code>.
            Compute HMAC-SHA256 of <code>t + &quot;.&quot; + raw body</code>{" "}
            with your secret and compare. Reject messages older than five
            minutes. <code>X-VowMotion-Delivery</code> is unique per message,
            so you can ignore repeats.
          </p>
          <pre className="cx-code">{`import { createHmac, timingSafeEqual } from "node:crypto";

function fromVowMotion(rawBody, header, secret) {
  const { t, v1 } = Object.fromEntries(
    header.split(",").map((p) => p.split("=")),
  );
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const expected = createHmac("sha256", secret)
    .update(t + "." + rawBody)
    .digest("hex");
  return timingSafeEqual(Buffer.from(expected), Buffer.from(v1));
}`}</pre>
        </details>
      </section>

      <section id="cx-recipes" className="cx-section">
        <div className="cx-section-head">
          <h2>Ready-made recipes</h2>
          <p>
            Plain steps you can follow in Zapier today. Make and n8n work the
            same way with their own webhook trigger.
          </p>
        </div>
        <div className="cx-recipes">
          <Recipe tool="Zapier · Google Sheets" title="Every reply into a Google Sheet">
            <li>In Zapier, create a Zap. Trigger: <b>Webhooks by Zapier</b>, event <b>Catch Hook</b>. Copy the address it gives you.</li>
            <li>Paste that address above and press <b>Connect</b>, then <b>Send a test</b>.</li>
            <li>Back in Zapier, press <b>Test trigger</b>. The sample reply appears.</li>
            <li>Action: <b>Google Sheets</b>, <b>Create Multiple Spreadsheet Rows</b>. Map <i>guests name</i>, <i>status</i>, <i>attending events</i>, <i>meal</i> and <i>dietary</i> to your columns, one row per guest.</li>
            <li>Turn the Zap on. Each new reply now adds its guests to the sheet.</li>
          </Recipe>
          <Recipe tool="Zapier · Slack or Gmail" title="Tell me when a household declines">
            <li>Create a Zap with <b>Webhooks by Zapier</b> → <b>Catch Hook</b> and connect it above. Tick only <b>A household declines</b>.</li>
            <li>Send a test, then press <b>Test trigger</b> in Zapier.</li>
            <li>Action: <b>Slack</b> → <b>Send Channel Message</b>, or <b>Gmail</b> → <b>Send Email</b>.</li>
            <li>Write the message, for example: <i>&ldquo;household name declined for wedding names&rdquo;</i>, choosing the fields from the sample.</li>
          </Recipe>
          <Recipe
            tool="HoneyBook · Aisle Planner · Dubsado"
            title="Keep your CRM in the loop"
            note={
              <>
                Honest note: these tools take clients, projects and leads
                through Zapier, not guest lists. HoneyBook&rsquo;s Zapier
                actions create clients and projects; Aisle Planner&rsquo;s
                create events, leads and weddings. So guest details live in the
                Sheet, and your CRM gets a short pointer to it.
              </>
            }
          >
            <li>Set up the Google Sheet recipe first, so every guest has a home.</li>
            <li>Add a second Zap on <b>A household declines</b> (or on every reply) that creates a task in the tool you check daily, such as Asana, Google Tasks or your calendar, with the sheet&rsquo;s link.</li>
            <li>If your CRM lists a &ldquo;note&rdquo; or &ldquo;task&rdquo; action in Zapier, use it instead and paste the household name and sheet link.</li>
            <li>For Aisle Planner&rsquo;s own guest list, use the <b>By Individual</b> export below when numbers are final.</li>
          </Recipe>
        </div>
        <p className="cx-fine">
          Zapier&rsquo;s webhook step is part of its paid plans. Make and n8n
          also offer webhook triggers.
        </p>
      </section>

      <section id="cx-exports" className="cx-section">
        <div className="cx-section-head">
          <h2>Spreadsheets in and out</h2>
          <p>
            Every export opens in Excel, Numbers or Google Sheets. Nothing is
            locked in.
          </p>
        </div>
        <div className="cx-exports">
          <a className="cx-export cx-export-feature" href={base("export")}>
            <DownloadSimpleIcon size={22} />
            <div>
              <b>Guest list, by individual</b>
              <p>
                One row per guest with their party beside them, first and last
                name split, attendance for each event, meal, dietary needs,
                table and your RSVP questions. Matches Aisle Planner&rsquo;s{" "}
                <i>By Individual</i> layout once you paste it into their
                template.
              </p>
            </div>
          </a>
          {(
            [
              ["", "Full guest report", "Contact details, household, RSVP, meal, dietary needs and table."],
              ["kitchen", "Kitchen sheet", "Covers per meal, dietary list by table, covers by table."],
              ["placecards", "Place cards", "Attending guests A to Z with table and meal."],
              ["shuttle", "Shuttle list", "Who needs a seat, by household."],
            ] as const
          ).map(([sheet, title, copy]) => (
            <a key={title} className="cx-export" href={exportHref(sheet || undefined)}>
              <DownloadSimpleIcon size={20} />
              <div>
                <b>{title}</b>
                <p>{copy}</p>
              </div>
            </a>
          ))}
        </div>

        <div className="cx-card cx-import">
          <div>
            <h3>
              <UploadSimpleIcon size={20} weight="duotone" /> Bringing a list in
            </h3>
            <ol>
              <li>Export the guest list from your CRM, Aisle Planner or a spreadsheet as CSV.</li>
              <li>
                Open <Link href={`/studio/guests?wid=${w.id}`}>Guest list</Link>{" "}
                and choose <b>Import guests</b>.
              </li>
              <li>Check the column matches we suggest, fix anything flagged, then import.</li>
            </ol>
          </div>
          <div>
            <h4>Columns we read</h4>
            <ul className="cx-columns">
              <li><b>Name</b> or <b>First name</b> + <b>Last name</b></li>
              <li><b>Email</b></li>
              <li><b>Phone</b> or Mobile</li>
              <li><b>Household</b>, Family or Group</li>
              <li><b>Tags</b>, Relationship or Category</li>
            </ul>
            <p className="cx-muted">
              Guests who share a household name get one invitation link
              together.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

function EventPicker({
  events,
  toggle,
}: {
  events: EventKey[];
  toggle: (k: EventKey) => void;
}) {
  return (
    <fieldset className="cx-events">
      <legend>Send when</legend>
      {EVENTS.map((e) => (
        <label key={e.key} className={events.includes(e.key) ? "on" : ""}>
          <input
            type="checkbox"
            checked={events.includes(e.key)}
            onChange={() => toggle(e.key)}
          />
          <span>
            <b>{e.label}</b>
            <small>{e.hint}</small>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function ContactToggle({
  contact,
  setContact,
}: {
  contact: boolean;
  setContact: (v: boolean) => void;
}) {
  return (
    <label className="cx-switch">
      <input
        type="checkbox"
        role="switch"
        checked={contact}
        onChange={(e) => setContact(e.target.checked)}
      />
      <span>
        <b>Include guest emails and phone numbers</b>
        <small>Off by default. Turn on only if the place you send to needs them.</small>
      </span>
    </label>
  );
}
