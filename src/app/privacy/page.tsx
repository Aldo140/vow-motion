import Link from "next/link";
import { Brand } from "@/components/ui";
import { operatorProfile } from "@/lib/operator";
import { DELETION_GRACE_DAYS } from "@/lib/account-deletion";
import { pageMetadata } from "@/lib/seo";
import { outsideProviders } from "../planners/privacy/content";
import "../data-handling.css";
export const metadata = pageMetadata({
  title: "Privacy information",
  description:
    "How Vow Motion handles the details in your wedding: guest information, messages and consent, photos, storage, and how to access, correct or delete your data.",
  path: "/privacy",
});
export default function Page() {
  const operator = operatorProfile();
  const contact = operator.privacyContact ? (
    <a href={`mailto:${operator.privacyContact}`}>{operator.privacyContact}</a>
  ) : (
    <Link href="/contact">our contact page</Link>
  );
  return (
    <main id="main" className="dh-policy">
      <Brand />
      <h1>Your people’s details matter.</h1>
      <p className="dh-lede">
        This policy explains what Vow Motion stores for a wedding, who can see
        it, and how it is kept, shared and deleted.
      </p>

      <h2>Who we are</h2>
      {operator.configured ? (
        <p>
          Vow Motion is operated by {operator.legalName}
          {operator.address ? `, ${operator.address}` : ""}, under{" "}
          {operator.jurisdiction} law. For privacy questions, requests, or to
          report a concern about your data, contact {contact}.
          {operator.privacyPolicyUrl && (
            <>
              {" "}
              The operator&rsquo;s full privacy policy is at{" "}
              <a href={operator.privacyPolicyUrl}>
                {operator.privacyPolicyUrl}
              </a>
              .
            </>
          )}
          {operator.termsUrl && (
            <>
              {" "}
              Terms of service:{" "}
              <a href={operator.termsUrl}>{operator.termsUrl}</a>.
            </>
          )}
        </p>
      ) : (
        <p className="dh-status" role="note">
          Vow Motion is in a launch preview. Our registered business details
          will be published here before we hold real guest information. Until
          then, privacy questions can be sent through {contact}.
        </p>
      )}

      <h2>Information in a wedding</h2>
      <p>
        The couple, and any planner they work with, add the wedding&rsquo;s
        details and the guest list: names grouped into households, and email,
        phone or postal address where they choose to add them. Guests then
        add their replies: attendance for each event, meal choices, dietary
        notes, answers to the couple&rsquo;s questions, travel requests and
        any photos they share. We use this only to run that wedding.
      </p>

      <h2>What guests see</h2>
      <p>
        Each household receives a private invitation link. It shows that
        household&rsquo;s own invitation, events, reply and seating, and never
        another guest&rsquo;s answers or contact details. Links are stored
        only in hashed form, expire, and can be cancelled and reissued by the
        hosts. Invitation pages are not listed by search engines. Please keep
        your link private.
      </p>

      <h2>Messages and consent</h2>
      <p>
        Guests are opted out of updates until they say yes. Email and text
        updates go only to guests who agreed, each update email includes a
        one-click unsubscribe, and guests can withdraw from their invitation
        at any time. An unsubscribe stays in place even if the guest list is
        re-imported. The invitation itself, reply confirmations and sign-in
        codes are part of the service rather than marketing.
      </p>

      <h2>Photos</h2>
      <p>
        Uploaded images are resized and re-encoded on our server, which
        removes embedded location and camera details. Guests can see their own
        uploads; other guests see only photos approved by the hosts. Photo
        files are kept in private storage and served only after access to the
        wedding or household has been checked.
      </p>

      <h2>Where information is stored</h2>
      <p>These providers each do one job for us:</p>
      <ul>
        {outsideProviders.map((provider) => (
          <li key={provider.name}>
            <strong>{provider.name}</strong>
            {provider.optional ? " (only if enabled)" : ""}: {provider.role}
          </li>
        ))}
      </ul>
      <p>
        We do not sell or rent personal information, show advertising, or use
        third-party trackers. Our pages instruct the browser to load content
        from our own site only.
      </p>

      <h2>Security</h2>
      <p>
        The site is served over HTTPS. Passwords use salted scrypt hashes.
        Session cookies are HTTP-only and expire after seven days. Two-factor
        sign-in with an authenticator app is available. Sign-in, invitation
        lookup and exports are rate-limited, and an activity log records key
        changes to each wedding. Demo workspaces contain fictional data, are
        separate for each visitor, and never send real messages.
      </p>

      <h2>Studio usage measurement</h2>
      <p>
        Studio usage measurements help us understand which steps take effort.
        These contain only predefined action and screen names, counts, elapsed
        time and navigation counts. They do not contain wedding names, guest
        details, answers, messages, invitation links or a persistent tracking
        identifier. Demo measurements are separated. The browser&rsquo;s Do
        Not Track preference disables collection.
      </p>

      <h2>Contact enquiries</h2>
      <p>
        When you use our contact form, we store the details you submit and
        forward your enquiry to the Vow Motion team by email so we can reply.
        Contact enquiries do not sign you up for marketing, and are deleted
        after two years. To ask about an enquiry or request its removal, use{" "}
        {contact}.
      </p>

      <h2>How long we keep information</h2>
      <p>
        Wedding information is kept while the account that owns it is active.
        A daily clean-up removes expired sign-in sessions and invitation
        links, deletes sign-in and lookup codes a week after they expire, and
        deletes demo workspaces and their files after seven days.
      </p>

      <h2>Access, correction and deletion</h2>
      <p>
        Guests can correct their contact details and responses using their
        invitation, and can ask the hosts to remove their information. Hosts
        can remove guests and photos in the Studio. Account owners can export
        everything stored for their weddings, or schedule their account for
        deletion, from Studio, Settings, Privacy centre. Deletion has a{" "}
        {DELETION_GRACE_DAYS}-day grace period you can cancel, then removes
        owned weddings, their guest information and their photo files.
      </p>

      <h2>Your clients and our marketing</h2>
      <p>
        We never use a couple&rsquo;s names, photographs, story or guest
        details in our marketing or examples without written permission.
      </p>

      <h2>Questions</h2>
      <p>
        For any question about this policy, or to make a request about your
        information, contact {contact}. If this policy changes, the updated
        version will be published on this page.
      </p>

      <p className="dh-planner-link">
        Planning weddings for clients?{" "}
        <Link href="/planners/privacy">
          Read data handling for planners
        </Link>
        , a plain-English summary you can pass on to your couples.
      </p>

      <Link href="/" className="dh-back">
        ← Back to Vow Motion
      </Link>
    </main>
  );
}
