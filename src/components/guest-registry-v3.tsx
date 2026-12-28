"use client";
import type { GuestData } from "@/lib/types";
import { weddingBotanical } from "@/lib/wedding-design";
import type { CSSProperties } from "react";
import { CherryBlossomMark } from "./guest-botanical";
import { guestConcierge } from "./guest-concierge";
import { copy } from "./guest/copy";
import { useArrival } from "./guest-travel-v3";
import { Arrow } from "./ui";

type Locale = "en" | "es";

// A drawing for each kind of gift, picked from the words the couple used.
function giftArt(title: string) {
  const value = title.toLowerCase();
  if (/honeymoon|trip|travel|luna|viaje|fund|fondo/.test(value)) return "trip";
  if (/home|house|casa|hogar|kitchen|cocina/.test(value)) return "home";
  if (/charity|cause|donat|benéf|ong/.test(value)) return "cause";
  return "gift";
}
const art: Record<ReturnType<typeof giftArt>, string> = {
  home: "M14 52V28L40 8 66 28V52ZM32 52V36H48V52M8 32 40 6 72 32M54 14V8H60V19",
  trip: "M10 30C22 26 34 24 48 21L62 6C65 3 69 5 67 9L60 22 74 24 80 17H84L81 29 85 40H81L74 32 60 34 66 48C67 52 63 53 60 50L46 35C33 34 20 33 10 30ZM14 56C24 52 34 58 44 54S64 52 74 56",
  cause:
    "M40 56C26 46 12 36 12 22 12 13 19 8 26 8 33 8 38 13 40 18 42 13 47 8 54 8 61 8 68 13 68 23 68 36 54 46 40 56ZM28 26H52M40 14V40",
  gift: "M12 26H68V36H12ZM16 36V58H64V36M40 26V58M40 26C34 14 22 12 22 20 22 25 32 26 40 26 48 26 58 25 58 20 58 12 46 14 40 26Z",
};

export default function GuestRegistry({
  data,
  locale,
}: {
  data: GuestData;
  locale: Locale;
}) {
  const [ref, arrived] = useArrival<HTMLElement>();
  const concierge = guestConcierge(data);
  const blossom = weddingBotanical(data.wedding.settings) === "cherry-blossom";
  const en = locale === "en";
  if (!data.registry.length) return null;
  return (
    <section
      className="rg3"
      id="registry"
      ref={ref}
      data-in={arrived || undefined}
      aria-labelledby="rg3-title"
    >
      <div className="rg3-intro">
        {blossom && <CherryBlossomMark className="rg3-blossom" />}
        <h2 id="rg3-title">{copy[locale].gifts}</h2>
        <p>
          {en
            ? "Truly. Having you there is everything. For those who have asked, here are a few things for our next chapter."
            : "De verdad: tenerte allí lo es todo. Para quienes nos han preguntado, algunas ideas para nuestra próxima etapa."}
        </p>
        {concierge && <p className="rg3-aside">{concierge.registryNote[locale]}</p>}
      </div>
      <ul className="rg3-tags">
        {data.registry.map((item, index) => {
          const kind = giftArt(item.title);
          const line = concierge?.registry[item.title]?.[locale];
          return (
            <li key={item.id} style={{ "--rg3-i": index } as CSSProperties}>
              <a href={item.url} target="_blank" rel="noreferrer" className="rg3-tag">
                <span className="rg3-eyelet" aria-hidden="true" />
                <span className="rg3-art" aria-hidden="true">
                  <svg viewBox="0 0 90 64" fill="none" focusable="false">
                    <path d={art[kind]} />
                  </svg>
                </span>
                <span className="rg3-name">{item.title}</span>
                {line && <span className="rg3-line">{line}</span>}
                <span className="rg3-open">
                  {en ? "Open the list" : "Ver la lista"}
                  <Arrow diagonal size={15} />
                  <span className="gt3-sr">
                    {en ? "(opens in a new tab)" : "(se abre en otra pestaña)"}
                  </span>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
