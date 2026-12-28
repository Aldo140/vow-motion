"use client";
import type { GuestData } from "@/lib/types";
import { guestFirstNamesLine } from "@/lib/guest-display";
import { resolveWeddingMedia } from "@/lib/wedding-design";
import { formatDate } from "@/lib/worlds";
import { useEffect, useState, type CSSProperties } from "react";
import { guestConcierge, type TipIcon } from "./guest-concierge";
import { copy } from "./guest/copy";
import { Arrow } from "./ui";

type Locale = "en" | "es";
const maps = (query: string) =>
  "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(query);

/** Sets data-in on the element the first time it scrolls into view. */
export function useArrival<T extends HTMLElement>() {
  const [node, setNode] = useState<T | null>(null);
  const [arrived, setArrived] = useState(false);
  useEffect(() => {
    if (!node || arrived) return;
    if (!("IntersectionObserver" in window)) {
      setArrived(true);
      return;
    }
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setArrived(true);
          watcher.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    watcher.observe(node);
    return () => watcher.disconnect();
  }, [node, arrived]);
  return [setNode, arrived] as const;
}

export default function GuestTravel({
  data,
  locale,
}: {
  data: GuestData;
  locale: Locale;
}) {
  const [ref, arrived] = useArrival<HTMLElement>();
  const concierge = guestConcierge(data);
  const t = (text: { en: string; es: string }) => text[locale];
  const place = data.wedding.location.split(",")[0].trim();
  const photo = resolveWeddingMedia(data.wedding, "venue", data.token).src;
  const hotels = data.travel.filter((item) => item.type === "hotel");
  const transport = data.travel.filter((item) => item.type === "transport");
  const others = data.travel.filter(
    (item) => item.type !== "hotel" && item.type !== "transport",
  );
  const main =
    data.events.find((event) => event.title === "The wedding") ??
    [...data.events].sort(
      (a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at),
    )[0];
  const names = guestFirstNamesLine(data.guests, locale);
  const household = data.household;
  const letters = place.toUpperCase();
  const lettersStyle = {
    "--gt3-photo": `url("${photo}")`,
    "--gt3-len": Math.max(letters.length, 6),
    "--gt3-word": Math.max(...letters.split(" ").map((word) => word.length), 4),
  } as CSSProperties;
  const en = locale === "en";

  return (
    <section
      className="gt3"
      id="travel"
      ref={ref}
      data-in={arrived || undefined}
      aria-labelledby="gt3-title"
    >
      <header className="gt3-head">
        <h2 id="gt3-title" className="gt3-title">
          <span className="gt3-greeting">
            {en ? "Greetings from" : "Saludos desde"}
          </span>
          <span className="gt3-letters" style={lettersStyle}>
            {letters.split(" ").map((word, index) => (
              <span className="gt3-word" key={index}>
                {word}{" "}
              </span>
            ))}
          </span>
        </h2>
        <p className="gt3-lede">{copy[locale].journey}</p>
      </header>

      <div className="gt3-card">
        <figure className="gt3-map">
          {concierge ? (
            <SiestaMap locale={locale} />
          ) : (
            <RouteMap
              locale={locale}
              arrive={transport[0]?.address || (en ? "Arrive" : "Llegada")}
              stay={hotels[0]?.title || (en ? "Your stay" : "Alojamiento")}
              celebrate={main?.venue || place}
            />
          )}
          <figcaption className="gt3-sr">
            {concierge
              ? en
                ? "An illustrated map: fly into Sarasota Bradenton airport, drive about 25 minutes south and cross the Siesta Drive bridge onto Siesta Key, where the vows are on the beach."
                : "Mapa ilustrado: llega al aeropuerto de Sarasota Bradenton, conduce unos 25 minutos al sur y cruza el puente de Siesta Drive hasta Siesta Key, donde los votos son en la playa."
              : en
                ? "An illustrated route from arrival to your stay and the celebration."
                : "Una ruta ilustrada desde la llegada hasta el alojamiento y la celebración."}
          </figcaption>
        </figure>
        <div className="gt3-back">
          <div className="gt3-stamp" aria-hidden="true">
            <Stamp />
            <span>{place}</span>
          </div>
          <div className="gt3-postmark" aria-hidden="true">
            <svg viewBox="0 0 120 120" fill="none">
              <circle cx="60" cy="60" r="50" />
              <circle cx="60" cy="60" r="42" />
            </svg>
            <span>
              {formatDate(data.wedding.date, locale, {
                day: "numeric",
                month: "short",
              })}
              <b>{data.wedding.date.slice(0, 4)}</b>
            </span>
          </div>
          <p className="gt3-note">
            {concierge
              ? t(concierge.note)
              : en
                ? "We would love you to make a little journey of it. Everything you need to get here is on this page."
                : "Nos encantaría que hicieras de esto un pequeño viaje. Todo lo que necesitas para llegar está aquí."}
          </p>
          <p className="gt3-sign">{data.wedding.names}</p>
          <address className="gt3-to">
            <span>{en ? "To" : "Para"}</span>
            <b>{names || household}</b>
            {names && household && <i>{household}</i>}
            <i>
              {en ? "See you in " : "Nos vemos en "}
              {place}
            </i>
          </address>
        </div>
      </div>

      <div className="gt3-guide">
        <article className="gt3-leg">
          <span className="gt3-leg-mark" aria-hidden="true">
            <Doodle icon="plane" />
          </span>
          <h3>{en ? "Getting here" : "Cómo llegar"}</h3>
          {concierge ? (
            <ul className="gt3-airports">
              {concierge.airports.map((airport) => (
                <li key={airport.code}>
                  <b>{airport.code}</b>
                  <span>
                    {airport.name}
                    <small>{t(airport.hint)}</small>
                  </span>
                  <em>{t(airport.drive)}</em>
                </li>
              ))}
            </ul>
          ) : null}
          {transport.map((item) => (
            <div className="gt3-detail" key={item.id}>
              {!concierge && <h4>{item.title}</h4>}
              {!concierge && <p>{item.description}</p>}
              <a
                href={item.url || maps(item.address)}
                target="_blank"
                rel="noreferrer"
                className="gt3-link"
              >
                {copy[locale].directions}
                <Arrow diagonal size={15} />
              </a>
            </div>
          ))}
        </article>

        <article className="gt3-leg">
          <span className="gt3-leg-mark" aria-hidden="true">
            <Doodle icon="key" />
          </span>
          <h3>{hotels[0]?.title || (en ? "Where to stay" : "Dónde alojarse")}</h3>
          {hotels.map((item) => (
            <div className="gt3-detail" key={item.id}>
              <p>{item.description}</p>
            </div>
          ))}
          {concierge && (
            <ul className="gt3-areas">
              {concierge.neighbourhoods.map((area) => (
                <li key={area.name}>
                  <h4>
                    {area.name}
                    <small>{t(area.drive)}</small>
                  </h4>
                  <p>{t(area.line)}</p>
                </li>
              ))}
            </ul>
          )}
          {hotels[0] && (
            <a
              href={hotels[0].url || maps("hotels " + data.wedding.location)}
              target="_blank"
              rel="noreferrer"
              className="gt3-link"
            >
              {en ? "Find your stay" : "Encuentra alojamiento"}
              <Arrow diagonal size={15} />
            </a>
          )}
          {!hotels.length && !transport.length && (
            <p>
              {en
                ? "Travel details will be shared by your hosts."
                : "Los anfitriones compartirán los detalles del viaje."}
            </p>
          )}
        </article>

        <article className="gt3-leg">
          <span className="gt3-leg-mark" aria-hidden="true">
            <Doodle icon="heart" />
          </span>
          <h3>{en ? "On the day" : "El gran día"}</h3>
          {concierge && <p className="gt3-day">{t(concierge.onTheDay)}</p>}
          {main && (
            <div className="gt3-detail">
              <h4>{main.venue}</h4>
              {main.address && main.address !== main.venue && (
                <p className="gt3-muted">{main.address}</p>
              )}
              <a
                href={maps(main.venue + " " + main.address)}
                target="_blank"
                rel="noreferrer"
                className="gt3-link"
              >
                {copy[locale].directions}
                <Arrow diagonal size={15} />
              </a>
            </div>
          )}
          {concierge && (
            <dl className="gt3-weather">
              <div>
                <dt>{en ? "Days" : "Día"}</dt>
                <dd>{concierge.weather.days}</dd>
              </div>
              <div>
                <dt>{en ? "Nights" : "Noche"}</dt>
                <dd>{concierge.weather.nights}</dd>
              </div>
              <div>
                <dt>{en ? "The Gulf" : "El golfo"}</dt>
                <dd>{concierge.weather.water}</dd>
              </div>
              <div>
                <dt>{en ? "Sunset" : "Atardecer"}</dt>
                <dd>{t(concierge.weather.sunset)}</dd>
              </div>
            </dl>
          )}
        </article>
      </div>

      {others.length > 0 && (
        <div className="gt3-extras">
          {others.map((item) => (
            <article key={item.id}>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
              {item.price && <small>{item.price}</small>}
              {(item.url || item.address) && (
                <a
                  href={item.url || maps(item.address)}
                  target="_blank"
                  rel="noreferrer"
                  className="gt3-link"
                >
                  {copy[locale].directions}
                  <Arrow diagonal size={15} />
                </a>
              )}
            </article>
          ))}
        </div>
      )}

      {concierge && (
        <div className="gt3-tips">
          <h3 className="gt3-tips-title">
            {en ? "Little things locals know" : "Lo que saben los de aquí"}
          </h3>
          <ul>
            {concierge.tips.map((tip, index) => (
              <li
                key={tip.icon}
                style={{ "--gt3-i": index } as CSSProperties}
              >
                <span className="gt3-tip-art" aria-hidden="true">
                  <Doodle icon={tip.icon} />
                </span>
                <h4>{t(tip.title)}</h4>
                <p>{t(tip.line)}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** A postage stamp drawn for the wedding: a lifeguard hut under a low sun. */
function Stamp() {
  return (
    <svg viewBox="0 0 88 104" fill="none">
      <rect className="gt3-stamp-sky" x="8" y="8" width="72" height="88" />
      <circle className="gt3-stamp-sun" cx="44" cy="52" r="16" />
      <path className="gt3-stamp-sea" d="M8 60C20 57 30 62 44 59S68 57 80 60V96H8Z" />
      <path className="gt3-stamp-sand" d="M8 78C26 72 50 74 80 80V96H8Z" />
      <path
        className="gt3-stamp-ink"
        d="M54 56L62 50 70 56M56 56V66H68V56M57 66 55 80M67 66 69 80M54 72H70M58 60H66"
      />
      <path className="gt3-stamp-ink" d="M14 66C18 65 21 67 25 66M30 69C34 68 37 70 41 69" />
    </svg>
  );
}

/** Small ink drawings used as markers. Drawn, not icon-font. */
function Doodle({ icon }: { icon: TipIcon | "plane" | "key" | "heart" }) {
  const paths: Record<typeof icon, string> = {
    plane:
      "M6 27C14 24 22 22 31 20L41 9C43 7 46 8 45 11L40 21 49 22 53 17H56L54 25 57 33H54L49 28 40 29 44 39C45 42 42 43 40 41L31 30C22 29 13 29 6 27Z",
    key: "M16 38C9 38 5 33 5 27S9 16 16 16 26 21 26 27 22 38 16 38ZM14 27C14 25 15 24 16 24S18 25 18 27 17 29 16 29 14 28 14 27ZM26 27H56M48 27V35M41 27V33",
    heart:
      "M30 50C18 41 6 32 6 20 6 12 12 7 18 7 24 7 28 11 30 16 32 11 36 7 42 7 49 7 55 12 54 21 53 32 42 41 30 50Z",
    shell:
      "M30 50C17 50 7 42 6 30 5 19 15 9 30 8 45 9 55 19 54 30 53 42 43 50 30 50ZM30 50 30 9M30 50 17 13M30 50 43 13M30 50 9 23M30 50 51 23M24 50 22 56H38L36 50",
    drum: "M10 18C10 13 20 10 30 10S50 13 50 18 40 26 30 26 10 23 10 18ZM10 18V42C10 47 20 50 30 50S50 47 50 42V18M10 24 50 42M50 24 10 42M42 4 33 14M52 8 41 15",
    fork: "M16 6V22C16 27 20 29 20 29V54M24 6V22C24 27 20 29 20 29M20 6V22M44 54V32C36 30 36 18 38 12 40 6 44 6 44 6V32",
    bridge:
      "M2 40H58M6 40C6 26 18 20 30 20S54 26 54 40M14 40V31M22 40V24M30 40V20M38 40V24M46 40V31M2 48C8 46 12 50 18 48S28 46 34 48 46 50 58 47",
    sun: "M30 42C23 42 18 37 18 30S23 18 30 18 42 23 42 30 37 42 30 42ZM30 4V11M30 49V56M4 30H11M49 30H56M12 12 17 17M43 43 48 48M48 12 43 17M17 43 12 48",
  };
  return (
    <svg viewBox="0 0 60 60" fill="none" focusable="false">
      <path d={paths[icon]} />
    </svg>
  );
}

/** The showcase map: Sarasota Bay, the barrier keys and the drive from SRQ. */
function SiestaMap({ locale }: { locale: Locale }) {
  const en = locale === "en";
  const route =
    "M384 86C392 128 372 160 368 196C364 232 356 260 336 280C322 284 310 282 300 280C296 292 294 304 292 318";
  return (
    <svg
      className="gt3-svg"
      viewBox="0 0 480 560"
      fill="none"
      role="img"
      aria-label={
        en
          ? "Illustrated map of Siesta Key and Sarasota"
          : "Mapa ilustrado de Siesta Key y Sarasota"
      }
    >
      <defs>
        <filter id="gt3-ink" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" />
          <feDisplacementMap in="SourceGraphic" scale="3.2" />
        </filter>
        <pattern id="gt3-sand" width="9" height="9" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="3" r="0.7" />
          <circle cx="6.5" cy="7.5" r="0.5" />
        </pattern>
        <mask id="gt3-route-mask">
          <path className="gt3-route-draw" d={route} pathLength={1} />
        </mask>
      </defs>
      <rect className="gt3-water" width="480" height="560" />
      <g className="gt3-waves">
        <path d="M40 120C48 116 56 124 64 120S80 116 88 120" />
        <path d="M110 70C118 66 126 74 134 70S150 66 158 70" />
        <path d="M60 230C68 226 76 234 84 230S100 226 108 230" />
        <path d="M150 380C158 376 166 384 174 380S190 376 198 380" />
        <path d="M30 470C38 466 46 474 54 470S70 466 78 470" />
        <path d="M180 500C188 496 196 504 204 500S220 496 228 500" />
        <path d="M208 300C214 297 220 303 226 300" />
      </g>
      <g filter="url(#gt3-ink)">
        <path
          className="gt3-land"
          d="M318 0C312 60 330 100 320 150C312 190 326 222 318 252C332 282 344 320 346 360C350 410 358 460 352 512L356 560H480V0Z"
        />
        <path className="gt3-sanddots" d="M318 0C312 60 330 100 320 150C312 190 326 222 318 252C332 282 344 320 346 360C350 410 358 460 352 512L356 560H480V0Z" />
        <path
          className="gt3-land"
          d="M214 0C228 40 246 90 264 140C268 150 262 154 256 146C238 104 218 54 202 0Z"
        />
        <path
          className="gt3-land"
          d="M272 172C282 182 290 210 290 232C290 240 282 240 280 232C276 214 270 192 266 180C264 172 268 168 272 172Z"
        />
        <path
          className="gt3-land gt3-key"
          d="M278 260C294 256 306 268 308 288C314 328 324 378 332 428C334 444 324 448 318 436C304 392 290 342 280 302C274 284 268 264 278 260Z"
        />
        <path className="gt3-bridge" d="M304 281L334 279M325 393L350 391" />
      </g>
      <g className="gt3-palm" transform="translate(410 300)">
        <path d="M0 40C2 24 4 12 2 0M2 0C-8 -4 -16 0 -20 8M2 0C10 -6 20 -4 24 4M2 0C-4 -10 -2 -18 4 -22M2 0C8 -10 16 -12 22 -10" />
      </g>
      <g className="gt3-palm" transform="translate(436 420) scale(.8)">
        <path d="M0 40C2 24 4 12 2 0M2 0C-8 -4 -16 0 -20 8M2 0C10 -6 20 -4 24 4M2 0C-4 -10 -2 -18 4 -22M2 0C8 -10 16 -12 22 -10" />
      </g>
      <g className="gt3-boat" transform="translate(120 170)">
        <path d="M-18 20H20L14 28H-12Z" />
        <path d="M0 18V-16L18 16ZM-2 18V-8L-16 16Z" />
      </g>
      <g className="gt3-sunset" transform="translate(70 520)">
        <path d="M-40 0A40 40 0 0 1 40 0" />
        <path d="M0 -52V-62M-36 -38-43 -45M36 -38 43 -45M-52 -6H-62M52 -6H62" />
      </g>
      <path className="gt3-route" d={route} mask="url(#gt3-route-mask)" />
      <g className="gt3-pin gt3-pin-1" transform="translate(384 80)">
        <circle r="15" />
        <path
          transform="translate(-10 -10) scale(.34)"
          d="M6 27C14 24 22 22 31 20L41 9C43 7 46 8 45 11L40 21 49 22 53 17H56L54 25 57 33H54L49 28 40 29 44 39C45 42 42 43 40 41L31 30C22 29 13 29 6 27Z"
        />
      </g>
      <g className="gt3-pin gt3-pin-2 gt3-dot" transform="translate(358 214)">
        <circle r="5" />
      </g>
      <g className="gt3-pin gt3-pin-3 gt3-dot" transform="translate(300 279)">
        <circle r="5" />
      </g>
      <g className="gt3-pin gt3-pin-4 gt3-heart" transform="translate(290 326)">
        <path d="M0 14C-8 8-15 2-15-5-15-10-11-13-7-13-3-13-1-10 0-7 1-10 3-13 7-13 11-13 15-10 15-5 15 2 8 8 0 14Z" />
      </g>
      <g className="gt3-labels">
        <text x="404" y="74">SRQ</text>
        <text className="gt3-small" x="404" y="96">
          {en ? "airport" : "aeropuerto"}
        </text>
        <text x="372" y="219">Sarasota</text>
        <text className="gt3-italic" x="236" y="276" textAnchor="end">
          Siesta Key Village
        </text>
        <text className="gt3-italic gt3-strong" x="270" y="352" textAnchor="end">
          {en ? "the vows" : "los votos"}
        </text>
        <text className="gt3-italic" x="258" y="210" textAnchor="end">
          Lido Key
        </text>
        <text className="gt3-italic" x="232" y="120" textAnchor="end">
          Longboat Key
        </text>
        <text className="gt3-sea" x="40" y="410" transform="rotate(-8 40 410)">
          {en ? "the Gulf" : "el golfo"}
        </text>
        <text className="gt3-small" x="132" y="466">
          {en ? "sunset this way" : "por aquí, el atardecer"}
        </text>
      </g>
      <g className="gt3-chip" transform="translate(394 150)">
        <rect x="-4" y="-18" width="78" height="30" rx="15" />
        <text x="35" y="2" textAnchor="middle">
          25 min
        </text>
      </g>
      <g className="gt3-compass" transform="translate(420 500)">
        <path d="M0 -26 7 0 0 26-7 0Z" />
        <path className="gt3-compass-n" d="M0 -26 7 0H-7Z" />
        <text x="0" y="-32" textAnchor="middle">
          N
        </text>
      </g>
    </svg>
  );
}

/** Every other wedding: a drawn road from arrival, to the stay, to the party. */
function RouteMap({
  locale,
  arrive,
  stay,
  celebrate,
}: {
  locale: Locale;
  arrive: string;
  stay: string;
  celebrate: string;
}) {
  const en = locale === "en";
  const route = "M70 470C150 470 180 400 150 340S170 230 260 240 380 220 360 150 390 80 420 80";
  const clip = (value: string) => (value.length > 26 ? value.slice(0, 25) + "…" : value);
  return (
    <svg
      className="gt3-svg"
      viewBox="0 0 480 560"
      fill="none"
      role="img"
      aria-label={en ? "Illustrated route" : "Ruta ilustrada"}
    >
      <defs>
        <mask id="gt3-route-mask">
          <path className="gt3-route-draw" d={route} pathLength={1} />
        </mask>
      </defs>
      <rect className="gt3-water gt3-meadow" width="480" height="560" />
      <g className="gt3-hills">
        <path className="gt3-land" d="M0 520C80 480 160 500 240 470S400 440 480 470V560H0Z" />
        <path d="M0 190C60 160 120 170 170 150S260 130 320 150" />
        <path d="M200 60C240 44 280 50 320 40" />
      </g>
      <g className="gt3-sunset" transform="translate(80 120)">
        <circle r="26" />
      </g>
      <path className="gt3-route" d={route} mask="url(#gt3-route-mask)" />
      <g className="gt3-pin gt3-pin-1" transform="translate(70 470)">
        <circle r="9" />
      </g>
      <g className="gt3-pin gt3-pin-3 gt3-dot" transform="translate(260 240)">
        <circle r="7" />
      </g>
      <g className="gt3-pin gt3-pin-4 gt3-heart" transform="translate(420 80)">
        <path d="M0 14C-8 8-15 2-15-5-15-10-11-13-7-13-3-13-1-10 0-7 1-10 3-13 7-13 11-13 15-10 15-5 15 2 8 8 0 14Z" />
      </g>
      <g className="gt3-labels">
        <text className="gt3-italic" x="94" y="476">
          {clip(arrive)}
        </text>
        <text className="gt3-italic" x="250" y="276" textAnchor="middle">
          {clip(stay)}
        </text>
        <text className="gt3-italic gt3-strong" x="440" y="124" textAnchor="end">
          {clip(celebrate)}
        </text>
      </g>
    </svg>
  );
}
