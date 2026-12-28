"use client";
import type { Event } from "@/lib/types";
import { formatDate } from "@/lib/worlds";
import { useGSAP } from "@gsap/react";
import {
  ArrowUpRightIcon,
  CalendarPlusIcon,
  MapPinIcon,
  SneakerMoveIcon,
  SparkleIcon,
  TShirtIcon,
} from "@phosphor-icons/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef } from "react";
import { CherryBlossomMark } from "./guest-botanical";
gsap.registerPlugin(useGSAP, ScrollTrigger);

type Locale = "en" | "es";
type Light = "morning" | "day" | "golden" | "dusk" | "night";
type Scene = "toast" | "arch" | "cup" | "sun";

/** The light a moment happens in, read from its hour in the venue's own timezone. */
function lightOf(event: Event): Light {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: event.timezone,
      hour: "numeric",
      hourCycle: "h23",
    }).format(new Date(event.starts_at)),
  );
  if (hour < 11) return "morning";
  if (hour < 15) return "day";
  if (hour < 17.5) return "golden";
  if (hour < 20) return "dusk";
  return "night";
}

const LIGHT_LABEL: Record<Light, Record<Locale, string>> = {
  morning: { en: "Morning light", es: "Luz de la mañana" },
  day: { en: "Midday sun", es: "Sol de mediodía" },
  golden: { en: "Golden hour", es: "La hora dorada" },
  dusk: { en: "As the sun sets", es: "Al atardecer" },
  night: { en: "Under the stars", es: "Bajo las estrellas" },
};

function sceneOf(title: string): Scene {
  if (/ceremon|vows|boda|wedding/i.test(title)) return "arch";
  if (/brunch|breakfast|desayuno|coffee|caf[eé]/i.test(title)) return "cup";
  if (
    /welcome|drinks|c[oó]ctel|cocktail|aperitivo|bienvenid|reception|dinner|cena|party|fiesta/i.test(
      title,
    )
  )
    return "toast";
  return "sun";
}

/** Guests in the Americas read clocks in twelve hours; everywhere else, twenty-four. */
function clock(value: string, zone: string, locale: Locale) {
  const twelve = locale === "en" && zone.startsWith("America/");
  const parts = new Intl.DateTimeFormat(
    twelve ? "en-US" : locale === "es" ? "es-ES" : "en-GB",
    {
      timeZone: zone,
      hour: "numeric",
      minute: "2-digit",
      hour12: twelve,
    },
  ).formatToParts(new Date(value));
  const time = parts
    .filter(
      (p) =>
        p.type === "hour" ||
        p.type === "minute" ||
        (p.type === "literal" && p.value.includes(":")),
    )
    .map((p) => p.value)
    .join("");
  const period =
    parts.find((p) => p.type === "dayPeriod")?.value.toLowerCase() ?? "";
  return { time, period };
}

function range(event: Event, locale: Locale) {
  const start = clock(event.starts_at, event.timezone, locale);
  if (
    !event.ends_at ||
    Date.parse(event.ends_at) <= Date.parse(event.starts_at)
  )
    return `${start.time}${start.period ? " " + start.period : ""}`;
  const end = clock(event.ends_at, event.timezone, locale);
  const startPeriod =
    start.period && start.period !== end.period ? " " + start.period : "";
  return `${start.time}${startPeriod} – ${end.time}${end.period ? " " + end.period : ""}`;
}

/** Small, honest advice drawn only from what the couple wrote about the moment. */
function goodToKnow(event: Event, light: Light, locale: Locale) {
  const text = `${event.venue} ${event.description} ${event.dress_code}`;
  const tips: string[] = [];
  if (/\b(sand|arena|on the beach|en la playa)\b/i.test(text))
    tips.push(
      locale === "en"
        ? "Heels sink in sand. Flat sandals or bare feet are kinder."
        : "Los tacones se hunden en la arena. Mejor sandalias planas o pies descalzos.",
    );
  if (light === "dusk" || light === "golden")
    tips.push(
      locale === "en"
        ? "Bring a light layer for when the breeze turns cool after sunset."
        : "Trae una capa ligera para cuando refresque tras la puesta de sol.",
    );
  if (light === "morning" || light === "day")
    tips.push(
      locale === "en"
        ? "Sunglasses. The light here is generous."
        : "Gafas de sol. Aquí la luz es generosa.",
    );
  return tips.slice(0, 2);
}

/** Hand-inked scenes: drawn once, by hand, for each kind of moment. */
function SceneArt({ scene }: { scene: Scene }) {
  return (
    <svg
      className={`weekend-scene scene-${scene}`}
      viewBox="0 0 320 220"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <circle
        className="scene-sun"
        cx={scene === "cup" ? 236 : 160}
        cy={scene === "cup" ? 62 : 132}
        r={scene === "cup" ? 26 : 44}
      />
      <path
        className="scene-sea"
        d="M0 150c40-1.4 80 .6 124-.4 48-1.1 98 1 150-.2 18-.4 32 .2 46 .6V220H0Z"
      />
      <path
        className="scene-ink scene-horizon"
        d="M14 150c38-1.6 74 .8 112-.4 46-1.3 92 1.1 136-.3 16-.4 30 .2 44 .5"
      />
      <path
        className="scene-ink scene-wave"
        d="M206 159c9-4 17-4 25 0s16 4 24 0M262 167c8-3.6 15-3.6 22 0"
      />
      <path className="scene-ink scene-wave" d="M120 163c6-2.6 11-2.6 17 0" />
      {scene === "toast" && (
        <g className="scene-ink">
          <path d="M118 60c-1 14 6 26 20 27 13 .6 20-11 19-26-13 1-26 .6-39-1Z" />
          <path d="M138 87c.6 15-.4 30-1.6 44M124 133c8-2.4 17-2.6 26-.4" />
          <path d="M163 64c1 14 10 24 24 22 13-2 18-14 15-28-13 3-26 5-39 6Z" />
          <path d="M187 86c3 15 5 29 5.6 43M178 132c8-3 17-4 26-2" />
          <path
            className="scene-spark"
            d="M160 40v-12M150 44l-7-8M170 44l7-9"
          />
        </g>
      )}
      {scene === "arch" && (
        <g className="scene-ink">
          <path d="M104 150c-1-38 0-70 2-104M216 150c1-36 .4-70-1.6-104" />
          <path d="M96 48c40-5 86-6 128-1.4" />
          <path
            className="scene-drape"
            d="M108 50c10 22 8 44-2 62M108 50c18 12 38 15 56 10 18 5 36 1 50-10M212 50c-8 20-6 40 2 58"
          />
          <path
            className="scene-bloom"
            d="M100 46c-6-6-3-14 4-13 2-7 11-6 12 1 7 1 7 10 0 12-3 6-12 6-16 0ZM208 44c-5-6-2-13 5-12 3-6 11-5 12 2 6 2 5 10-1 12-4 5-12 4-16-2Z"
          />
        </g>
      )}
      {scene === "cup" && (
        <g className="scene-ink">
          <path d="M112 96c2 22 12 36 34 37 22 .4 32-14 34-37-22 2-46 2-68 0Z" />
          <path d="M180 104c14-2 18 14 2 20" />
          <path d="M100 136c26 5 66 6 94 0" />
          <path
            className="scene-steam"
            d="M134 84c-8-10 6-16-2-28M150 82c-7-10 6-17-1-30M166 84c-6-9 5-14-1-24"
          />
          <path
            className="scene-citrus"
            d="M222 120a20 20 0 1 0 40 0 20 20 0 1 0-40 0M242 102v36M226 112l32 16M226 128l32-16"
          />
        </g>
      )}
    </svg>
  );
}

export default function GuestProgrammeV3({
  days,
  locale,
  token,
  heading,
  calendarLabel,
  directionsLabel,
  blossom,
}: {
  days: { label: string; moments: Event[] }[];
  locale: Locale;
  token: string;
  heading: string;
  calendarLabel: string;
  directionsLabel: string;
  blossom: boolean;
}) {
  const root = useRef<HTMLElement>(null);
  const moments = days.flatMap((d) => d.moments);
  const first = moments[0];
  const t = (en: string, es: string) => (locale === "en" ? en : es);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // The sun sinks into the Gulf as the guest reads down the weekend.
        gsap.fromTo(
          ".weekend-sky-sun",
          { yPercent: -45 },
          {
            yPercent: 18,
            ease: "none",
            scrollTrigger: {
              trigger: ".weekend-head",
              start: "top 85%",
              end: "bottom top",
              scrub: 1,
            },
          },
        );
        gsap.from(".weekend-head-copy > *", {
          y: 26,
          opacity: 0,
          duration: 0.9,
          stagger: 0.08,
          ease: "power3.out",
          scrollTrigger: {
            trigger: ".weekend-head",
            start: "top 78%",
            once: true,
          },
        });
        gsap.from(".weekend-glance li", {
          y: 20,
          opacity: 0,
          duration: 0.7,
          stagger: 0.09,
          ease: "power3.out",
          scrollTrigger: {
            trigger: ".weekend-glance",
            start: "top 88%",
            once: true,
          },
        });
        gsap.utils.toArray<HTMLElement>(".weekend-moment").forEach((card) => {
          const tl = gsap.timeline({
            scrollTrigger: { trigger: card, start: "top 82%", once: true },
            onStart: () => card.classList.add("is-drawn"),
          });
          tl.from(card.querySelector(".weekend-sky"), {
            clipPath: "inset(18% 12% 18% 12% round 28px)",
            duration: 1.1,
            ease: "power3.inOut",
          })
            .from(
              card.querySelector(".weekend-time"),
              { y: 40, opacity: 0, duration: 0.8, ease: "power3.out" },
              "-=0.6",
            )
            .from(
              card.querySelectorAll(".weekend-detail > *"),
              {
                y: 18,
                opacity: 0,
                duration: 0.6,
                stagger: 0.06,
                ease: "power2.out",
              },
              "-=0.6",
            );
          gsap.to(card.querySelector(".scene-sun"), {
            y: 18,
            ease: "none",
            scrollTrigger: {
              trigger: card,
              start: "top bottom",
              end: "bottom top",
              scrub: 1,
            },
          });
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  if (!first) return null;
  const startDay = formatDate(first.starts_at, locale, {
    timeZone: first.timezone,
    weekday: "long",
  });
  const last = moments[moments.length - 1];
  const endDay = formatDate(last.starts_at, locale, {
    timeZone: last.timezone,
    weekday: "long",
  });

  return (
    <section
      className="guest-weekend"
      id="programme"
      tabIndex={-1}
      ref={root}
      aria-labelledby="weekend-title"
    >
      <header className="weekend-head">
        <div className="weekend-sky-art" aria-hidden="true">
          <span className="weekend-sky-sun" />
          <span className="weekend-sky-sea" />
          {blossom && <CherryBlossomMark className="weekend-blossom" />}
        </div>
        <div className="weekend-head-copy">
          <p className="weekend-kicker">
            {days.length > 1
              ? t(`${startDay} to ${endDay}`, `De ${startDay} a ${endDay}`)
              : formatDate(first.starts_at, locale, {
                  timeZone: first.timezone,
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
          </p>
          <h2 id="weekend-title">{heading}</h2>
          <p className="weekend-lede">
            {t(
              "Where to be, when to be there and what to wear. Everything you need for the weekend, in one place.",
              "Dónde estar, a qué hora y qué ponerte. Todo lo que necesitas para el fin de semana, en un solo lugar.",
            )}
          </p>
          <a
            className="weekend-button weekend-button-solid"
            href={"/api/guest/calendar?token=" + token}
          >
            <CalendarPlusIcon size={19} aria-hidden="true" />
            {t("Save the whole weekend", "Guardar todo el fin de semana")}
          </a>
        </div>
      </header>

      <nav
        className="weekend-glance"
        aria-label={t(
          "The weekend at a glance",
          "El fin de semana de un vistazo",
        )}
      >
        <ol>
          {moments.map((event) => (
            <li key={event.id}>
              <a href={`#moment-${event.id}`}>
                <span className="glance-day">
                  {formatDate(event.starts_at, locale, {
                    timeZone: event.timezone,
                    weekday: "short",
                    day: "numeric",
                  })}
                </span>
                <strong>
                  {locale === "es" && event.title_es
                    ? event.title_es
                    : event.title}
                </strong>
                <span className="glance-time">
                  {(({ time, period }) =>
                    `${time}${period ? " " + period : ""}`)(
                    clock(event.starts_at, event.timezone, locale),
                  )}
                </span>
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <ol className="weekend-moments">
        {days.map(({ label, moments: dayMoments }) =>
          dayMoments.map((event, index) => {
            const light = lightOf(event);
            const scene = sceneOf(event.title);
            const tips = goodToKnow(event, light, locale);
            const start = clock(event.starts_at, event.timezone, locale);
            const title =
              locale === "es" && event.title_es ? event.title_es : event.title;
            const maps =
              "https://www.google.com/maps/search/?api=1&query=" +
              encodeURIComponent(
                [event.venue, event.address].filter(Boolean).join(" "),
              );
            return (
              <li
                key={event.id}
                id={`moment-${event.id}`}
                className={`weekend-moment light-${light}${scene === "arch" ? " is-main" : ""}`}
                tabIndex={-1}
              >
                <div className="weekend-sky">
                  <SceneArt scene={scene} />
                  <p className="weekend-light">{LIGHT_LABEL[light][locale]}</p>
                  <time className="weekend-time" dateTime={event.starts_at}>
                    <span className="weekend-day">
                      {index === 0 ? label : ""}
                    </span>
                    <span className="weekend-clock">
                      {start.time}
                      {start.period && <small>{start.period}</small>}
                    </span>
                  </time>
                </div>
                <div className="weekend-detail">
                  <h3>{title}</h3>
                  {event.description && (
                    <p className="weekend-description">{event.description}</p>
                  )}
                  <dl className="weekend-facts">
                    <div className="fact-when">
                      <dt>
                        <SparkleIcon size={18} aria-hidden="true" />
                        {t("When", "Cuándo")}
                      </dt>
                      <dd>{range(event, locale)}</dd>
                    </div>
                    {event.venue && (
                      <div className="fact-where">
                        <dt>
                          <MapPinIcon size={18} aria-hidden="true" />
                          {t("Where", "Dónde")}
                        </dt>
                        <dd>
                          {event.venue}
                          {event.address && <span>{event.address}</span>}
                        </dd>
                      </div>
                    )}
                    {event.dress_code && (
                      <div className="fact-wear">
                        <dt>
                          <TShirtIcon size={18} aria-hidden="true" />
                          {t("Wear", "Vestimenta")}
                        </dt>
                        <dd>{event.dress_code}</dd>
                      </div>
                    )}
                    {tips.length > 0 && (
                      <div className="weekend-tips">
                        <dt>
                          <SneakerMoveIcon size={18} aria-hidden="true" />
                          {t("Good to know", "Conviene saber")}
                        </dt>
                        <dd>
                          {tips.map((tip) => (
                            <span key={tip}>{tip}</span>
                          ))}
                        </dd>
                      </div>
                    )}
                  </dl>
                  <div className="weekend-actions">
                    <a
                      className="weekend-button weekend-button-solid"
                      href={maps}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <MapPinIcon size={18} aria-hidden="true" />
                      {directionsLabel}
                      <ArrowUpRightIcon size={15} aria-hidden="true" />
                    </a>
                    <a
                      className="weekend-button"
                      href={`/api/guest/calendar/${event.id}?token=${token}`}
                    >
                      <CalendarPlusIcon size={18} aria-hidden="true" />
                      {calendarLabel}
                      <span className="sr-only">: {title}</span>
                    </a>
                  </div>
                </div>
              </li>
            );
          }),
        )}
      </ol>
    </section>
  );
}
