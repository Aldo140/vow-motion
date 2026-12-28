import type { GuestData } from "@/lib/types";

// The travel concierge a planner would write for out-of-town guests. A planner
// showcase ships with one for its region; every other wedding falls back to the
// travel items the couple entered in the Studio.
type Text = { en: string; es: string };
export type TipIcon = "shell" | "drum" | "fork" | "bridge" | "sun";
export type Concierge = {
  note: Text;
  airports: { code: string; name: string; drive: Text; hint: Text }[];
  neighbourhoods: { name: string; drive: Text; line: Text }[];
  onTheDay: Text;
  tips: { icon: TipIcon; title: Text; line: Text }[];
  weather: { days: string; nights: string; water: string; sunset: Text };
  registry: Record<string, Text>;
  registryNote: Text;
  questions: { topic: "day" | "travel" | "reply"; q: Text; a: Text }[];
};

const concierges: Record<string, Concierge> = {
  "ever-after-unscripted": {
    note: {
      en: "Come early, stay late. The key is at its best in March: warm days, cool sand and sunsets worth the flight. Everything you need to get here is on this page.",
      es: "Llega pronto y quédate un poco más. Marzo es el mejor mes en la isla: días cálidos, arena fresca y atardeceres que valen el vuelo. Todo lo que necesitas para llegar está aquí.",
    },
    airports: [
      {
        code: "SRQ",
        name: "Sarasota Bradenton",
        drive: { en: "25 min", es: "25 min" },
        hint: { en: "The closest, and the easiest", es: "La más cercana y cómoda" },
      },
      {
        code: "PIE",
        name: "St. Pete–Clearwater",
        drive: { en: "60 min", es: "60 min" },
        hint: { en: "Often the best fares", es: "A menudo, los mejores precios" },
      },
      {
        code: "TPA",
        name: "Tampa International",
        drive: { en: "75 min", es: "75 min" },
        hint: { en: "The most direct flights", es: "Más vuelos directos" },
      },
    ],
    neighbourhoods: [
      {
        name: "Siesta Key Village",
        drive: { en: "5 min to the sand", es: "5 min a la arena" },
        line: {
          en: "Walkable, lively, full of seafood and live music. Our pick if you want to step out the door into the weekend.",
          es: "Se recorre a pie, con marisco y música en vivo. Nuestra opción si quieres salir de la puerta directo al fin de semana.",
        },
      },
      {
        name: "Crescent & Turtle Beach",
        drive: { en: "10 min", es: "10 min" },
        line: {
          en: "Quieter, with condos and beach rentals. Lovely for families and anyone staying the week.",
          es: "Más tranquilo, con apartamentos y casas de playa. Ideal para familias o para quedarse la semana.",
        },
      },
      {
        name: "Lido Key & St. Armands",
        drive: { en: "20 min", es: "20 min" },
        line: {
          en: "Hotels on the Gulf, a circle of shops and cafés, and a short hop to downtown Sarasota.",
          es: "Hoteles frente al golfo, tiendas y cafés en St. Armands, y el centro de Sarasota muy cerca.",
        },
      },
    ],
    onTheDay: {
      en: "Plan to arrive 30 minutes before the vows. The beach lot fills fast on spring Saturdays, so take the shuttle if you can: there is a box for it in your RSVP.",
      es: "Llega 30 minutos antes de los votos. El aparcamiento de la playa se llena los sábados de primavera, así que usa el transporte si puedes: puedes pedirlo en tu respuesta.",
    },
    tips: [
      {
        icon: "shell",
        title: { en: "The sand stays cool", es: "La arena no quema" },
        line: {
          en: "Siesta's sand is almost pure quartz, so it stays cool underfoot even in full sun. Bare feet are welcome at the vows.",
          es: "La arena de Siesta es casi cuarzo puro y se mantiene fresca incluso al sol. Puedes ir descalzo a la ceremonia.",
        },
      },
      {
        icon: "drum",
        title: { en: "Sunday drum circle", es: "Tambores del domingo" },
        line: {
          en: "Staying Sunday? Locals gather on Siesta Beach to drum the sun down. Bring the leftover champagne.",
          es: "¿Te quedas el domingo? Los vecinos se reúnen en la playa para despedir el sol a ritmo de tambor.",
        },
      },
      {
        icon: "fork",
        title: { en: "Dinner in the Village", es: "Cena en el Village" },
        line: {
          en: "Grouper sandwiches, fish tacos and key lime pie, all within a few blocks. Book ahead on Friday night.",
          es: "Sándwich de mero, tacos de pescado y tarta de lima, todo a pocas calles. Reserva para el viernes.",
        },
      },
      {
        icon: "bridge",
        title: { en: "Two bridges onto the key", es: "Dos puentes a la isla" },
        line: {
          en: "Siesta Drive in the north, Stickney Point in the south. March is high season, so leave 15 extra minutes.",
          es: "Siesta Drive al norte y Stickney Point al sur. Marzo es temporada alta: calcula 15 minutos extra.",
        },
      },
      {
        icon: "sun",
        title: { en: "Pack a light wrap", es: "Trae un chal ligero" },
        line: {
          en: "Warm afternoons, breezy evenings by the water. Reef-safe sunscreen for the beach, a wrap for dinner.",
          es: "Tardes cálidas y noches con brisa junto al mar. Protector solar para la playa y un chal para la cena.",
        },
      },
    ],
    weather: {
      days: "77°",
      nights: "61°",
      water: "71°",
      sunset: { en: "7:40 pm", es: "19:40" },
    },
    registry: {
      "A little something for the home": {
        en: "We are slowly filling our first house near the bay. A few useful, lasting things.",
        es: "Estamos llenando poco a poco nuestra primera casa junto a la bahía. Cosas útiles y duraderas.",
      },
      "The honeymoon fund": {
        en: "Two weeks in Portugal, eating our way down the coast. Every contribution becomes a memory.",
        es: "Dos semanas en Portugal recorriendo la costa. Cada aportación se convierte en un recuerdo.",
      },
    },
    registryNote: {
      en: "Please don't carry gifts to the beach. Anything you send goes straight to our home.",
      es: "Por favor, no lleves regalos a la playa. Lo que envíes llegará directamente a casa.",
    },
    questions: [
      {
        topic: "day",
        q: { en: "What happens if it rains?", es: "¿Y si llueve?" },
        a: {
          en: "The terrace has a covered pavilion just above the beach. If the sky looks doubtful we will move the vows there and let you know here by noon on the day.",
          es: "La terraza tiene un pabellón cubierto sobre la playa. Si el cielo no acompaña, los votos se harán allí y te avisaremos aquí antes del mediodía.",
        },
      },
      {
        topic: "day",
        q: { en: "What shoes should I wear on the sand?", es: "¿Qué calzado llevo a la arena?" },
        a: {
          en: "Flat sandals, or nothing at all. There will be a basket for shoes at the edge of the sand, and the terrace for dinner is paved.",
          es: "Sandalias planas o ir descalzo. Habrá una cesta para el calzado junto a la arena, y la terraza de la cena está pavimentada.",
        },
      },
      {
        topic: "travel",
        q: { en: "Is there a shuttle?", es: "¿Hay transporte?" },
        a: {
          en: "Yes. A shuttle loops between Siesta Key Village and the beach before the ceremony and runs back after the last dance. Ask for a seat in your RSVP.",
          es: "Sí. Un transporte circula entre Siesta Key Village y la playa antes de la ceremonia y vuelve tras el último baile. Pide tu plaza en la respuesta.",
        },
      },
      {
        topic: "travel",
        q: { en: "Do I need a car?", es: "¿Necesito coche?" },
        a: {
          en: "Not if you stay on the key: the Village is walkable and the free Siesta Key Breeze trolley runs the length of the island. Rent one if you are staying on the mainland.",
          es: "No si te alojas en la isla: el Village se recorre a pie y el tranvía gratuito Siesta Key Breeze recorre toda la isla. Alquila uno si te quedas en tierra firme.",
        },
      },
      {
        topic: "day",
        q: { en: "Can I take photos?", es: "¿Puedo hacer fotos?" },
        a: {
          en: "Please keep phones away during the vows so everyone is really there. After that, photograph everything and add your favourites to the album on this page.",
          es: "Guarda el móvil durante los votos para vivirlos de verdad. Después, fotografía todo y sube tus favoritas al álbum de esta página.",
        },
      },
    ],
  },
};

export function guestConcierge(data: GuestData): Concierge | null {
  const key = data.wedding.settings?.showcase;
  return typeof key === "string" && Object.hasOwn(concierges, key)
    ? concierges[key]
    : null;
}
