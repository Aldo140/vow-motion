import { NextRequest, NextResponse } from "next/server";
import { currentUser, session, rateLimit, HttpError, clientIp } from "@/lib/auth";
import { issueToken } from "@/lib/seed";
import { rows } from "@/lib/db";
import { createShowcaseDemo, getShowcase, showcaseWedding } from "@/lib/showcases";
export const dynamic = "force-dynamic";
// A private showcase for one planning studio: /for/<studio> opens a guest
// invitation for its demo wedding, and /for/<studio>?view=studio opens the
// planner Studio on the same wedding. Each visitor gets a separate workspace.
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ planner: string }> },
) {
  const showcase = getShowcase((await params).planner);
  if (!showcase) return NextResponse.redirect(new URL("/planners", req.url));
  let user = await currentUser();
  if (user && !user.is_demo) return NextResponse.redirect(new URL("/studio", req.url));
  let weddingId = user ? (await showcaseWedding(user.id, showcase.key))?.id : undefined;
  if (!weddingId) {
    try {
      await rateLimit("demo:" + clientIp(req), 30);
    } catch (error) {
      if (error instanceof HttpError && error.status === 429)
        return NextResponse.redirect(new URL("/login?demo=busy", req.url));
      throw error;
    }
    const created = await createShowcaseDemo(showcase);
    await session(created.userId);
    user = await currentUser();
    weddingId = created.weddingId;
  }
  if (req.nextUrl.searchParams.get("view") === "studio")
    return NextResponse.redirect(new URL("/studio?wid=" + encodeURIComponent(weddingId), req.url));
  const household = (
    await rows<{ id: string }>(
      "SELECT id FROM households WHERE wedding_id=$1 AND name=$2 LIMIT 1",
      [weddingId, showcase.firstHousehold.name],
    )
  )[0];
  if (!household) return NextResponse.redirect(new URL("/studio?wid=" + encodeURIComponent(weddingId), req.url));
  const raw = await issueToken(weddingId, household.id);
  return NextResponse.redirect(new URL("/i/" + raw, req.url));
}
