import type { Metadata } from "next";
import Link from "next/link";
import MarketingNavigation from "@/components/marketing-navigation";
import MarketingFooter from "@/components/marketing-footer";
import { operatorProfile } from "@/lib/operator";
import { DELETION_GRACE_DAYS } from "@/lib/account-deletion";
import { pageMetadata } from "@/lib/seo";
import {
  collected,
  guestView,
  outsideProviders,
  retention,
  roles,
  security,
} from "./content";
import "../../data-handling.css";

export const metadata: Metadata = pageMetadata({
  title: "Data handling for wedding planners",
  description:
    "What Vow Motion collects from couples and guests, who can see it, where it is stored, how it is protected, and how it is exported and deleted. Plain answers a planner can pass on.",
  path: "/planners/privacy",
  card: "planners",
  shareTitle: "Data handling, for planners · Vow Motion",
});

const sections = [
  ["collect", "What we collect"],
  ["guests", "What guests see"],
  ["team", "Who on your team sees what"],
  ["where", "Where it is stored"],
  ["security", "How it is protected"],
  ["tracking", "No ads, no trackers"],
  ["messages", "Messages and consent"],
  ["retention", "Export and deletion"],
  ["roles", "Your role and ours"],
  ["marketing", "Your clients in our marketing"],
  ["contact", "Questions and agreements"],
] as const;

export default function Page() {
  const operator = operatorProfile();
  return (
    <div className="dh-page">
      <MarketingNavigation homeLinks />
      <main id="main" className="dh">
        <header className="dh-hero">
          <p className="dh-kicker">For planners</p>
          <h1>
            How your couples&rsquo; details
            <br />
            <em>are looked after.</em>
          </h1>
          <p className="dh-lede">
            Plain answers to the questions couples ask before they hand over a
            guest list. Everything here describes what the product does today,
            and you are welcome to pass it on.
          </p>
          {!operator.configured && (
            <p className="dh-status" role="note">
              Vow Motion is in a launch preview. Our registered business
              details and privacy contact will appear on this page before we
              hold a real guest list.
            </p>
          )}
        </header>

        <section className="dh-short" aria-labelledby="dh-short-title">
          <h2 id="dh-short-title">In short</h2>
          <ul>
            <li>
              Each household opens a private link to its own invitation. No
              account, no app, and no view of anyone else&rsquo;s reply.
            </li>
            <li>
              You and your couple decide what goes in. We use it only to run
              the wedding: send the invitation, collect replies, make your
              exports.
            </li>
            <li>
              No selling, no advertising, and no third-party trackers on any
              page.
            </li>
            <li>
              Export everything at any time. Deleting an account is final after{" "}
              {DELETION_GRACE_DAYS} days, including the photo files.
            </li>
          </ul>
        </section>

        <div className="dh-body">
          <nav className="dh-index" aria-label="On this page">
            <p>On this page</p>
            <ul>
              {sections.map(([id, label]) => (
                <li key={id}>
                  <a href={`#${id}`}>{label}</a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="dh-sections">
            <section id="collect" aria-labelledby="collect-title">
              <h2 id="collect-title">What we collect, and why</h2>
              <p>
                Only what a wedding needs. Most of it is typed in by you or the
                couple; the rest comes from guests answering their invitation.
              </p>
              <div className="dh-table" role="table" aria-label="What we collect">
                <div className="dh-row dh-row-head" role="row">
                  <span role="columnheader">From</span>
                  <span role="columnheader">What</span>
                  <span role="columnheader">Why</span>
                </div>
                {collected.map((row) => (
                  <div className="dh-row" role="row" key={row.from}>
                    <b role="rowheader">{row.from}</b>
                    <span role="cell">{row.what}</span>
                    <span role="cell">{row.why}</span>
                  </div>
                ))}
              </div>
            </section>

            <section id="guests" aria-labelledby="guests-title">
              <h2 id="guests-title">What guests see</h2>
              <p>
                A guest sees their own household and nothing else. The private
                link is the key, so it is the one thing worth keeping private.
              </p>
              <ul className="dh-list">
                {guestView.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </section>

            <section id="team" aria-labelledby="team-title">
              <h2 id="team-title">Who on your team sees what</h2>
              <p>
                Access is by invitation to a named email address, and only
                once that address has been verified. Each person gets one role.
              </p>
              <dl className="dh-roles">
                {roles.map((role) => (
                  <div key={role.name}>
                    <dt>{role.name}</dt>
                    <dd>{role.can}</dd>
                  </div>
                ))}
              </dl>
              <p className="dh-aside">
                If you create the wedding in your own account, you are its
                owner, and can later transfer ownership to the couple.
              </p>
            </section>

            <section id="where" aria-labelledby="where-title">
              <h2 id="where-title">Where it is stored</h2>
              <p>
                A short list of established providers, each doing one job.
                Nothing else receives guest details.
              </p>
              <dl className="dh-providers">
                {outsideProviders.map((provider) => (
                  <div key={provider.name}>
                    <dt>
                      {provider.name}
                      {provider.optional && <small>Only if enabled</small>}
                    </dt>
                    <dd>{provider.role}</dd>
                  </div>
                ))}
              </dl>
              <p className="dh-aside">
                The application runs in Vercel&rsquo;s Washington, D.C. region
                (United States). The regions of each storage provider are being
                confirmed and will be listed here.
              </p>
            </section>

            <section id="security" aria-labelledby="security-title">
              <h2 id="security-title">How it is protected</h2>
              <ul className="dh-list">
                {security.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </section>

            <section id="tracking" aria-labelledby="tracking-title">
              <h2 id="tracking-title">No selling, no ads, no trackers</h2>
              <p>
                We do not sell or rent data, show advertising, or build
                profiles of guests. Every page tells the browser to load
                scripts, fonts and images from our own site only, so
                advertising and analytics tags from other companies cannot run.
              </p>
              <p>
                The Studio counts which steps people use and how long they
                take, to make setup easier. Those counts hold no wedding
                names, guest details, answers or messages, and are switched
                off when a browser asks not to be tracked. Guest invitations
                are not measured this way.
              </p>
            </section>

            <section id="messages" aria-labelledby="messages-title">
              <h2 id="messages-title">Messages and consent</h2>
              <ul className="dh-list">
                <li>
                  Guests start opted out. Email or text updates go only to
                  guests who said yes on their invitation.
                </li>
                <li>
                  Every update email carries a one-click unsubscribe. A guest
                  can also change their mind from their invitation at any
                  time.
                </li>
                <li>
                  An unsubscribe is permanent: re-importing a spreadsheet does
                  not quietly opt that guest back in.
                </li>
                <li>
                  The invitation itself, reply confirmations and sign-in codes
                  are part of the service rather than marketing, so they
                  reach a guest whether or not they opted in to updates.
                </li>
                <li>
                  Demo weddings never send a real email or text.
                </li>
              </ul>
            </section>

            <section id="retention" aria-labelledby="retention-title">
              <h2 id="retention-title">Export and deletion</h2>
              <p>
                The data belongs to the wedding. You can take it out, or take
                it away, without asking us.
              </p>
              <dl className="dh-retention">
                {retention.map((row) => (
                  <div key={row.when}>
                    <dt>{row.when}</dt>
                    <dd>{row.what}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section id="roles" aria-labelledby="roles-title">
              <h2 id="roles-title">Your role and ours</h2>
              <p>
                You and your couple decide what goes into the wedding, who is
                invited and who on your team has access. We store and process
                that information on your behalf, only to run the wedding you
                set up: delivering invitations, collecting replies, keeping
                seating and producing your exports. We do not use it for
                anything else.
              </p>
            </section>

            <section id="marketing" aria-labelledby="marketing-title">
              <h2 id="marketing-title">Your clients in our marketing</h2>
              <p>
                Never without written permission. We do not use a couple&rsquo;s
                names, photographs, story or guest details in our marketing,
                examples or case studies unless they, and you, have agreed in
                writing. Our demos use fictional couples and our own imagery.
              </p>
            </section>

            <section id="contact" aria-labelledby="contact-title" className="dh-contact">
              <h2 id="contact-title">Questions and data processing agreements</h2>
              <p>
                If your agency or your couple needs a data processing
                agreement, or has a question this page does not answer, ask
                us and we will reply personally.
              </p>
              {operator.privacyContact ? (
                <p>
                  <a
                    className="button primary"
                    href={`mailto:${operator.privacyContact}?subject=${encodeURIComponent("Data processing agreement")}`}
                  >
                    Email {operator.privacyContact}
                  </a>
                </p>
              ) : (
                <p>
                  <Link className="button primary" href="/contact">
                    Ask through the contact page
                  </Link>
                </p>
              )}
              {operator.configured && (
                <p className="dh-aside">
                  Vow Motion is operated by {operator.legalName}
                  {operator.address ? `, ${operator.address}` : ""}, under{" "}
                  {operator.jurisdiction} law.
                </p>
              )}
              <p className="dh-aside">
                The full policy is on our <Link href="/privacy">privacy page</Link>.
              </p>
            </section>
          </div>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
