import { DELETION_GRACE_DAYS } from "@/lib/account-deletion";
import { REAUTH_MINUTES } from "@/lib/mfa";

/*
 * Every line on /planners/privacy is a claim a planner will repeat to a
 * couple, so each one is tied to the code that makes it true. When behaviour
 * changes, change the sentence here. Numbers that live in code are imported
 * rather than retyped; the rest are noted beside the line with where to check.
 */

export const collected = [
  {
    from: "The couple or planner",
    what: "Account name, email and a password (stored only as a salted hash). The wedding itself: names, date, venues, events, schedule, travel notes, story and the photographs you choose to add.",
    why: "To sign you in and to build the invitation guests open.",
  },
  {
    from: "The guest list",
    what: "Guest names grouped into households. Email, phone or postal address only where you add them. Tags and private notes for your team.",
    why: "To send each household its own invitation and keep seating and exports accurate.",
  },
  {
    from: "Guests, when they reply",
    what: "Attendance for each event they are invited to, meal choice, dietary needs, answers to the questions you set, travel or shuttle requests, contact corrections, messaging permission, and any photos they upload.",
    why: "So you have a reply you can plan from, and the caterer, transport and stationer get what they need.",
  },
  {
    from: "The Studio",
    what: "A log of key changes made to the wedding, and counts of which setup steps are used.",
    why: "So your team can see what changed, and so we can make setup easier.",
  },
] as const;

// src/lib/seed.ts issueInvitationToken: 2 years, previews 1 hour.
// src/app/api/[...path]/route.ts lookup: 10-minute emailed code.
// src/app/i/[token]/page.tsx and src/app/w/[slug]/page.tsx: robots noindex.
export const guestView = [
  "Each household opens a private link made just for them. There is no account to create and no app to install.",
  "The page shows that household’s invitation, their own events, their own reply and, once you seat them, their own table. Never another guest’s answers or contact details.",
  "Links are stored only in scrambled (hashed) form, expire after two years, and can be cancelled and reissued from the Studio if one is forwarded by mistake.",
  "A guest who loses their link can ask for a code by email; it works once and expires after ten minutes.",
  "Photos a guest uploads are visible to them and to you. Other guests see a photo only after the couple approves it.",
  "Invitation pages are marked so search engines do not list them.",
] as const;

// src/lib/auth.ts access(): viewer is read-only. route.ts: collaborators,
// domains, publishing, privacy settings and the password need owner/partner;
// ownership transfer needs owner. src/lib/validation.ts role enum.
export const roles = [
  {
    name: "Owner",
    can: "The account that created the wedding. Everything below, plus transferring ownership and deleting the account.",
  },
  {
    name: "Partner",
    can: "The other half of the couple. Edits everything, invites collaborators, publishes the invitation and sets its privacy.",
  },
  {
    name: "Planner",
    can: "Works on guests, replies, seating, messages and design. Cannot publish, change privacy settings or add people.",
  },
  {
    name: "Viewer",
    can: "Can look but not change anything. Useful for a venue coordinator or a parent.",
  },
] as const;

// Hosting: vercel.json. Database: src/lib/db.ts (DATABASE_URL, Neon in
// production per the deployment notes). Photos: src/lib/photo-storage.ts,
// access "private". Email and SMS: src/lib/providers.ts. Payments:
// src/lib/providers.ts STRIPE_* and checkout().
export const outsideProviders = [
  {
    name: "Vercel",
    role: "Hosts the website and runs the application.",
    optional: false,
  },
  {
    name: "Neon",
    role: "The PostgreSQL database that holds the guest list, replies and seating.",
    optional: false,
  },
  {
    name: "Vercel Blob",
    role: "Private photo storage. Files are never public; each one is handed over only after the request has been checked against the wedding or household it belongs to.",
    optional: false,
  },
  {
    name: "Resend or AgentMail",
    role: "Delivers invitation emails, reply confirmations, sign-in codes and the updates guests opted into. Whichever one is connected; never both at once.",
    optional: false,
  },
  {
    name: "Twilio",
    role: "Sends text messages, only to guests who agreed to receive updates.",
    optional: true,
  },
  {
    name: "Stripe",
    role: "Takes card payments on its own secure page. Card numbers never reach us.",
    optional: true,
  },
  {
    name: "Your own webhook (Zapier, Make or n8n)",
    role: "Only if the planner connects one in Studio. Reply updates go to the address the planner chose, signed so it can be verified. Guest emails and phone numbers are left out unless the planner switches them on.",
    optional: true,
  },
] as const;

// src/proxy.ts CSP; src/lib/auth.ts sessions, scrypt, rateLimit, audit;
// src/lib/mfa.ts; src/app/api/auth/[action]/route.ts export reauth;
// route.ts sharp() re-encoding drops embedded metadata.
export const security = [
  "Every page is served over HTTPS, and cannot be embedded inside another website.",
  "Passwords are stored as salted scrypt hashes, never as text. Sign-in sessions use secure, HTTP-only cookies that expire after seven days.",
  "Optional two-factor sign-in with an authenticator app, with one-time backup codes.",
  `Downloading a full data export asks for the password again, within the last ${REAUTH_MINUTES} minutes.`,
  "Private invitation links are hashed, expire, and can be revoked.",
  "Sign-in, guest lookup, exports and other sensitive actions are rate-limited, so they cannot be guessed at speed.",
  "An activity log records key changes to each wedding, and the Studio shows the latest of them.",
  "Uploaded photos are re-encoded on our server, which removes embedded location and camera details.",
] as const;

// src/lib/account-export.ts, src/lib/account-deletion.ts,
// src/app/api/worker/route.ts (runs daily, vercel.json crons).
export const retention = [
  {
    when: "Any time",
    what: "Download the guest list, kitchen sheet, place cards and shuttle list as spreadsheets, or a complete export of every wedding the account owns. Remove a guest or a photo whenever you like.",
  },
  {
    when: "When an account is deleted",
    what: `Nothing is removed for ${DELETION_GRACE_DAYS} days, so a mistaken request can be cancelled. Then the account’s weddings, every guest and reply in them, and their photo files are deleted.`,
  },
  {
    when: "Every day",
    what: "An automatic clean-up removes expired sign-in sessions and invitation links, deletes sign-in and lookup codes a week after they expire, and deletes demo workspaces and their files after seven days.",
  },
  {
    when: "After two years",
    what: "Messages sent through our contact form are deleted.",
  },
] as const;
