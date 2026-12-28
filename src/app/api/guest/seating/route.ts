import { NextResponse, type NextRequest } from "next/server";
import { guestData } from "@/lib/data";
import { HttpError } from "@/lib/auth";
import { guestSeating } from "@/lib/guest-seating";

export const runtime = "nodejs";

/**
 * The guest's own "where am I sitting?" view. The private invitation token is
 * the only key: it resolves to one household in one wedding, and the answer
 * never reaches past that wedding's room.
 */
export async function GET(request: NextRequest) {
  try {
    const raw = request.nextUrl.searchParams.get("token") || "";
    const data = await guestData(raw);
    return NextResponse.json(
      await guestSeating(
        data.wedding.id,
        data.guests[0]?.household_id ?? "",
        data.wedding.settings,
      ),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return NextResponse.json(
      { error: "Seating unavailable" },
      { status: error instanceof HttpError ? error.status : 500 },
    );
  }
}
