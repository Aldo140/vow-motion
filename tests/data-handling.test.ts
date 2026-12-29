import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// /planners/privacy and /privacy make promises a planner repeats to couples.
// These tests tie each promise to the code that keeps it, so a behaviour
// change that would make the page untrue fails here first.

const root = process.cwd();
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const content = read("src/app/planners/privacy/content.ts");
const plannerPage = read("src/app/planners/privacy/page.tsx");
const policyPage = read("src/app/privacy/page.tsx");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx|css)$/.test(name) ? [full] : [];
  });
}

describe("data handling claims", () => {
  it("invitation links expire after two years and previews after an hour", () => {
    expect(read("src/lib/seed.ts")).toMatch(
      /interval '1 hour' ELSE interval '2 years'/,
    );
    expect(content).toContain("expire after two years");
  });

  it("lookup codes last ten minutes and are single use", () => {
    const api = read("src/app/api/[...path]/route.ts");
    expect(api).toMatch(/verification_challenges\(.*now\(\)\+interval '10 minutes'/);
    expect(api).toMatch(/SET consumed=true WHERE id=\$1 AND consumed=false/);
    expect(content).toContain("expires after ten minutes");
  });

  it("the daily clean-up matches the retention described", () => {
    const worker = read("src/app/api/worker/route.ts");
    expect(worker).toMatch(/is_demo AND created_at < now\(\) - interval '7 days'/);
    expect(worker).toMatch(/contact_enquiries WHERE created_at < now\(\) - interval '2 years'/);
    expect(worker).toMatch(/expires_at < now\(\) - interval '7 days'/);
    expect(read("vercel.json")).toMatch(/"path": "\/api\/worker"/);
    expect(content).toContain("demo workspaces and their files after seven days");
    expect(content).toContain("After two years");
  });

  it("names the region the functions are configured for", () => {
    expect(JSON.parse(read("vercel.json")).regions).toEqual(["iad1"]);
    expect(plannerPage).toContain("Washington, D.C. region");
  });

  it("lists every outside provider the code can send data to", () => {
    const providers = read("src/lib/providers.ts");
    for (const [env, name] of [
      ["RESEND_API_KEY", "Resend"],
      ["AGENTMAIL_API_KEY", "AgentMail"],
      ["TWILIO_ACCOUNT_SID", "Twilio"],
      ["STRIPE_SECRET_KEY", "Stripe"],
    ]) {
      expect(providers).toContain(env);
      expect(content).toContain(name);
    }
    expect(read("src/lib/photo-storage.ts")).toMatch(/access: "private"/);
  });

  it("keeps third-party scripts, fonts and connections out of every page", () => {
    const proxy = read("src/proxy.ts");
    expect(proxy).toContain(`"default-src 'self'"`);
    expect(proxy).toContain(`"connect-src 'self'"`);
    expect(proxy).toContain(`"font-src 'self'"`);
    const trackers =
      /googletagmanager|google-analytics|gtag\(|fbq\(|connect\.facebook|hotjar|mixpanel|posthog|clarity\.ms|@vercel\/analytics|segment\.(io|com)/i;
    for (const file of sourceFiles(path.join(root, "src")))
      expect(readFileSync(file, "utf8"), file).not.toMatch(trackers);
  });

  it("only messages guests who opted in, and unsubscribes outlive imports", () => {
    expect(read("src/lib/messaging-audience.ts")).toMatch(/g\.consent === true/);
    expect(read("migrations/001_initial.sql")).toMatch(/consent boolean DEFAULT false/);
    expect(read("migrations/012_delivery_events.sql")).toContain("unsubscribed_at");
  });

  it("viewers are read-only and only the couple can add people or publish", () => {
    const auth = read("src/lib/auth.ts");
    expect(auth).toMatch(/write && role === "viewer"/);
    const api = read("src/app/api/[...path]/route.ts");
    expect(api).toMatch(/\["collaborators", "domains"\]\.includes\(action\) &&\s*!\["owner", "partner"\]\.includes\(role\)/);
    expect(read("src/lib/pilot-api.ts")).toMatch(/Only the couple can publish/);
  });

  it("never hardcodes a contact address or shows developer notes publicly", () => {
    for (const page of [plannerPage, policyPage, content]) {
      expect(page).not.toMatch(/[\w.+-]+@[\w-]+\.[a-z]{2,}/i);
      expect(page).not.toMatch(/docs\/|\.md\b|LEGAL-CHECKLIST/);
    }
    expect(plannerPage).toContain("operator.privacyContact");
    expect(policyPage).toContain("operator.privacyContact");
  });
});
