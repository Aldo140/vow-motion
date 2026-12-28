import { rows } from "./db";
import { finderConfig } from "./finder";

export type GuestSeating = {
  /** Every table in this wedding's room, by name, so the plan can be drawn. */
  tables: { id: string; name: string; capacity: number; seated: number }[];
  /** The household's own people and where each one sits. */
  household: { first: string; table_id: string | null }[];
  /** First names of the other guests at the household's table(s). */
  tablemates: Record<string, string[]>;
};

const first = (name: string) => name.trim().split(/\s+/)[0] || "";

/**
 * Seating for one invited household. Scoped to the household's wedding; other
 * guests appear by first name only, and only at the household's own tables.
 * Couples who switch tablemates off in the day-of finder hide them here too.
 */
export async function guestSeating(
  weddingId: string,
  householdId: string,
  settings: unknown,
): Promise<GuestSeating> {
  const [tables, seated] = await Promise.all([
    rows<{ id: string; name: string; capacity: number }>(
      "SELECT id,name,capacity FROM seating_tables WHERE wedding_id=$1 ORDER BY name",
      [weddingId],
    ),
    rows<{
      name: string;
      household_id: string;
      table_id: string;
      is_plus_one: boolean;
    }>(
      "SELECT g.name,g.household_id,g.is_plus_one,s.table_id FROM seat_assignments s JOIN guests g ON g.id=s.guest_id JOIN seating_tables t ON t.id=s.table_id WHERE t.wedding_id=$1 AND g.wedding_id=$1 AND g.status<>'declined'",
      [weddingId],
    ),
  ]);
  const mine = await rows<{ name: string; table_id: string | null }>(
    "SELECT g.name,s.table_id FROM guests g LEFT JOIN seat_assignments s ON s.guest_id=g.id WHERE g.household_id=$1 AND g.wedding_id=$2 AND g.status<>'declined' ORDER BY g.created_at,g.name",
    [householdId, weddingId],
  );
  const myTables = new Set(mine.map((g) => g.table_id).filter(Boolean));
  const tablemates: Record<string, string[]> = {};
  if (finderConfig(settings).tablemates)
    for (const tableId of myTables)
      tablemates[tableId as string] = seated
        .filter(
          (g) =>
            g.table_id === tableId &&
            g.household_id !== householdId &&
            !g.is_plus_one,
        )
        .map((g) => first(g.name))
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b));
  return {
    tables: tables.map((t) => ({
      id: t.id,
      name: t.name,
      capacity: Number(t.capacity) || 8,
      seated: seated.filter((g) => g.table_id === t.id).length,
    })),
    household: mine.map((g) => ({
      first: first(g.name),
      table_id: g.table_id,
    })),
    tablemates,
  };
}
