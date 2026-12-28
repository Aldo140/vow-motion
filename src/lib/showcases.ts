import { db, rows, transaction } from "./db";
import { id, token, passwordHash } from "./auth";
import { createWedding } from "./seed";

// A planner showcase is a private demo wedding prepared for one planning studio:
// a fictional couple in the planner's own region, credited to the studio, so a
// planner can judge the product on a wedding that looks like their work without
// any of their real clients being used. Every visit gets its own demo workspace.
export type Showcase = {
  key: string;
  studio: string;
  greeting: string;
  names: string;
  date: string;
  rsvpDeadline: string;
  location: string;
  timezone: string;
  story: string;
  storyEs: string;
  ceremony: { venue: string; description: string; dress: string };
  welcome: { title: string; titleEs: string; venue: string; description: string; dress: string };
  farewell: { venue: string; description: string };
  hotel: { title: string; description: string };
  arrival: { description: string; address: string };
  tables: string[];
  firstHousehold: { name: string; guests: [string, string] };
  note: string;
  // Hand-painted illustrations that ship with the site, one per photo
  // placement, so the demo never shows a real couple or a stock photo.
  media: Record<"opening" | "invitation" | "story" | "venue" | "details", string>;
  design: {
    world: "riviera" | "maison" | "notte";
    opening: "envelope" | "seal";
    botanical: "cherry-blossom" | "none";
  };
};

export const showcases: Record<string, Showcase> = {
  "ever-after-unscripted": {
    key: "ever-after-unscripted",
    studio: "Ever After Unscripted",
    greeting: "Amanda",
    names: "Lucía Navarro & Owen Bell",
    design: { world: "riviera", opening: "envelope", botanical: "cherry-blossom" },
    date: "2027-03-20",
    rsvpDeadline: "2027-02-19",
    location: "Siesta Key, Florida",
    timezone: "America/New_York",
    story:
      "We met on a sandbar off Siesta Key, both pretending we knew how to paddleboard. Six years, one rescued dog and far too many sunsets later, we are coming back to the same stretch of sand to promise each other the rest. We would love you to be there.",
    storyEs:
      "Nos conocimos en un banco de arena frente a Siesta Key, fingiendo que sabíamos remar de pie. Seis años, un perro rescatado y demasiados atardeceres después, volvemos a la misma playa para prometernos el resto. Nos encantaría que estuvieras allí.",
    ceremony: {
      venue: "On the sand at Siesta Key Beach",
      description:
        "Vows at golden hour with our feet in the sand, then dinner on the terrace as the sun goes down over the Gulf.",
      dress: "Garden formal. Flat shoes for the sand.",
    },
    welcome: {
      title: "Sunset drinks",
      titleEs: "Copas al atardecer",
      venue: "The beach pavilion",
      description: "A cold drink, a warm breeze and a first hello before the big day.",
      dress: "Resort casual",
    },
    farewell: {
      venue: "The Gulf-view terrace",
      description: "Coffee, citrus and slow goodbyes before you head home.",
    },
    hotel: {
      title: "Stay on the key",
      description:
        "We suggest staying on Siesta Key or Lido Key, a short drive from the beach. Book directly with your preferred hotel; accommodation is not included.",
    },
    arrival: {
      description:
        "Fly into Sarasota Bradenton International (SRQ), about 25 minutes by car to Siesta Key. Tampa International is around 75 minutes away. Let us know in your RSVP if you need the shuttle.",
      address: "Sarasota Bradenton International Airport",
    },
    tables: ["Sand Dollar", "Heron", "Sea Oat"],
    firstHousehold: { name: "Navarro household", guests: ["Elena Navarro", "Marco Navarro"] },
    note: "We cannot wait to see you on the sand. Please let us know your plans by the RSVP deadline.",
    media: {
      // Welcome drinks under string lights, behind the sealed envelope.
      opening: "/images/showcase/sunset-pavilion.webp",
      // The blossom-garlanded arch on the sand at golden hour.
      invitation: "/images/showcase/ceremony-arch.webp",
      // Two paddleboards on a sandbar, a portrait for the story polaroid.
      story: "/images/showcase/paddleboards-sandbar.webp",
      // A Siesta Key postcard: lifeguard tower, quartz sand, the Gulf.
      venue: "/images/showcase/siesta-key-beach.webp",
      // A place setting with citrus and cherry blossom.
      details: "/images/showcase/reception-table.webp",
    },
  },
};

export function getShowcase(key: string) {
  return Object.hasOwn(showcases, key) ? showcases[key] : null;
}

export async function createShowcaseDemo(showcase: Showcase) {
  const userId = id();
  await (
    await db()
  ).query(
    "INSERT INTO users(id,email,name,password_hash,is_demo) VALUES($1,$2,$3,$4,true)",
    [userId, `demo-${userId}@example.invalid`, showcase.greeting, await passwordHash(token())],
  );
  const weddingId = await createWedding(
    userId,
    {
      names: showcase.names,
      date: showcase.date,
      location: showcase.location,
      world: showcase.design.world,
      timezone: showcase.timezone,
    },
    true,
  );
  await transaction(async (c) => {
    await c.query(
      "UPDATE weddings SET story=$1, rsvp_deadline=$2, settings=$3, opening=$5 WHERE id=$4",
      [
        showcase.story,
        showcase.rsvpDeadline,
        JSON.stringify({
          story_es: showcase.storyEs,
          identity: { plannerName: showcase.studio, showPlanner: true, accent: "teal" },
          showcase: showcase.key,
          botanical: showcase.design.botanical,
          showcase_media: showcase.media,
        }),
        weddingId,
        showcase.design.opening,
      ],
    );
    await c.query(
      "UPDATE events SET venue=$1, description=$2, dress_code=$3 WHERE wedding_id=$4 AND title='The wedding'",
      [showcase.ceremony.venue, showcase.ceremony.description, showcase.ceremony.dress, weddingId],
    );
    await c.query(
      "UPDATE events SET title=$1, title_es=$2, venue=$3, description=$4, dress_code=$5 WHERE wedding_id=$6 AND visibility='private'",
      [
        showcase.welcome.title,
        showcase.welcome.titleEs,
        showcase.welcome.venue,
        showcase.welcome.description,
        showcase.welcome.dress,
        weddingId,
      ],
    );
    await c.query(
      "UPDATE events SET venue=$1, description=$2 WHERE wedding_id=$3 AND title='Farewell brunch'",
      [showcase.farewell.venue, showcase.farewell.description, weddingId],
    );
    await c.query(
      "UPDATE travel_items SET title=$1, description=$2 WHERE wedding_id=$3 AND type='hotel'",
      [showcase.hotel.title, showcase.hotel.description, weddingId],
    );
    await c.query(
      "UPDATE travel_items SET description=$1, address=$2 WHERE wedding_id=$3 AND type='transport'",
      [showcase.arrival.description, showcase.arrival.address, weddingId],
    );
    const tables = (
      await c.query<{ id: string }>(
        "SELECT id FROM seating_tables WHERE wedding_id=$1 ORDER BY name",
        [weddingId],
      )
    ).rows;
    for (const [index, table] of tables.entries())
      if (showcase.tables[index])
        await c.query("UPDATE seating_tables SET name=$1 WHERE id=$2", [
          showcase.tables[index],
          table.id,
        ]);
    const household = (
      await c.query<{ id: string }>(
        // The first seeded household has not replied yet, so the visitor can.
        "SELECT id FROM households WHERE wedding_id=$1 AND name='Williams household' LIMIT 1",
        [weddingId],
      )
    ).rows[0];
    if (household) {
      await c.query("UPDATE households SET name=$1 WHERE id=$2", [
        showcase.firstHousehold.name,
        household.id,
      ]);
      const guests = (
        await c.query<{ id: string }>(
          "SELECT id FROM guests WHERE household_id=$1 ORDER BY name DESC",
          [household.id],
        )
      ).rows;
      for (const [index, guest] of guests.entries()) {
        const name = showcase.firstHousehold.guests[index];
        if (name)
          await c.query("UPDATE guests SET name=$1, email=$2 WHERE id=$3", [
            name,
            name.toLowerCase().replaceAll(" ", ".") + "@example.com",
            guest.id,
          ]);
      }
      // Seat the visiting household so the table finder has something to show.
      const seat = (await c.query<{ id: string }>(
        "SELECT id FROM seating_tables WHERE wedding_id=$1 AND name=$2",
        [weddingId, showcase.tables[0]])).rows[0];
      if (seat) for (const guest of guests)
        await c.query("INSERT INTO seat_assignments(guest_id,table_id) VALUES($1,$2) ON CONFLICT(guest_id) DO UPDATE SET table_id=excluded.table_id", [guest.id, seat.id]);
    }
    await c.query("UPDATE messages SET body=$1 WHERE wedding_id=$2", [showcase.note, weddingId]);
  });
  return { userId, weddingId };
}

export async function showcaseWedding(ownerId: string, key: string) {
  return (
    await rows<{ id: string }>(
      "SELECT id FROM weddings WHERE owner_id=$1 AND settings->>'showcase'=$2 ORDER BY created_at LIMIT 1",
      [ownerId, key],
    )
  )[0];
}
