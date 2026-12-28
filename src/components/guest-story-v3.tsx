"use client";
import { guestFirstNamesLine } from "@/lib/guest-display";
import type { GuestData } from "@/lib/types";
import { weddingBotanical } from "@/lib/wedding-design";
import { formatDate } from "@/lib/worlds";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useId, useMemo, useRef } from "react";
import { CherryBlossomMark } from "./guest-botanical";
import WeddingPhoto from "./wedding-photo";
gsap.registerPlugin(useGSAP, ScrollTrigger);

/** The couple's story, told as a letter. The words light up as the guest
 * reads down the page, and beside them sits a keepsake: for a planner
 * showcase, a hand-drawn map of where the couple met; for every other
 * wedding, the couple's own story photograph. */

// Showcases are fictional couples whose story we know, so their keepsake can
// be drawn rather than photographed. Keyed by the showcase key in settings.
const sandbarMaps: Record<string, true> = { "ever-after-unscripted": true };

function splitSentences(text: string) {
  return (text.match(/[^.!?]+[.!?]+["”’)]*|[^.!?]+$/g) ?? [text])
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function GuestStoryV3({
  data,
  locale,
  heading,
}: {
  data: GuestData;
  locale: "en" | "es";
  heading: string;
}) {
  const root = useRef<HTMLElement>(null);
  const story =
    locale === "es" && typeof data.wedding.settings.story_es === "string"
      ? data.wedding.settings.story_es
      : data.wedding.story;
  const sentences = useMemo(() => splitSentences(story || ""), [story]);
  const [first, second] = data.wedding.names.split(" & ");
  const showcase =
    typeof data.wedding.settings.showcase === "string"
      ? data.wedding.settings.showcase
      : "";
  const drawn = !!sandbarMaps[showcase];
  const blossom = weddingBotanical(data.wedding.settings) === "cherry-blossom";

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const words = gsap.utils.toArray<HTMLElement>(".story3-word");
        if (words.length)
          gsap.fromTo(
            words,
            { opacity: 0.14 },
            {
              opacity: 1,
              ease: "none",
              stagger: 0.08,
              scrollTrigger: {
                trigger: ".story3-words",
                start: "top 82%",
                end: "bottom 58%",
                scrub: 0.6,
              },
            },
          );
        gsap.from(".story3-hello, .story3-heading", {
          y: 34,
          opacity: 0,
          duration: 1.1,
          ease: "power3.out",
          stagger: 0.12,
          scrollTrigger: { trigger: ".story3-head", start: "top 85%" },
        });
        gsap.from(".story3-sign > *", {
          y: 24,
          opacity: 0,
          duration: 1,
          ease: "power3.out",
          stagger: 0.12,
          scrollTrigger: { trigger: ".story3-sign", start: "top 90%" },
        });
        const keepsake = root.current?.querySelector(".story3-keepsake");
        if (!keepsake) return;
        if (!drawn) {
          gsap.fromTo(
            keepsake,
            { rotation: -7, y: 40 },
            {
              rotation: -2,
              y: -20,
              ease: "none",
              scrollTrigger: {
                trigger: keepsake,
                start: "top bottom",
                end: "bottom top",
                scrub: 1,
              },
            },
          );
          return;
        }
        // The map draws itself as the guest reads: coast first, then the
        // water, then the two of them paddling out to the sandbar.
        const draw = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: keepsake,
            start: "top 80%",
            end: "+=640",
            scrub: 0.8,
          },
        });
        draw
          .fromTo(
            ".map-ink",
            { strokeDashoffset: 1 },
            { strokeDashoffset: 0, duration: 1.4, stagger: 0.12 },
          )
          .from(
            ".map-wash",
            { opacity: 0, duration: 0.8, stagger: 0.1 },
            0.3,
          )
          .from(".map-detail", { opacity: 0, duration: 0.6, stagger: 0.03 }, 0.7)
          .from(".map-bar", { opacity: 0, scale: 0.8, svgOrigin: "238 330", duration: 0.5 }, 1.1)
          .fromTo(
            ".map-track-mask",
            { strokeDashoffset: 1 },
            { strokeDashoffset: 0, duration: 1, stagger: 0.15 },
            1.4,
          )
          .from(".map-board", { opacity: 0, duration: 0.3, stagger: 0.15 }, 1.4)
          .from(
            ".map-x",
            { scale: 0, svgOrigin: "234 324", duration: 0.35, ease: "back.out(3)" },
            2.4,
          )
          .from(".map-label", { opacity: 0, y: 10, duration: 0.5, stagger: 0.12 }, 1.6)
          .from(".map-paw", { opacity: 0, duration: 0.2, stagger: 0.08 }, 2.6)
          .from(
            ".map-heart",
            { scale: 0, svgOrigin: "352 300", duration: 0.4, ease: "back.out(3)" },
            2.9,
          );
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [drawn, sentences.length, locale] },
  );

  return (
    <section
      id="story"
      ref={root}
      className={`story3 ${drawn ? "story3-drawn" : "story3-photo"}`}
      aria-labelledby="story3-heading"
    >
      <header className="story3-head">
        <p className="story3-hello">
          {locale === "en" ? "Dearest " : "Para "}
          {guestFirstNamesLine(data.guests, locale)},
        </p>
        <h2 className="story3-heading" id="story3-heading">
          {heading}
        </h2>
      </header>
      <div className="story3-body">
        <div className="story3-aside">
          {drawn ? (
            <SandbarMap
              first={first || ""}
              second={second || ""}
              locale={locale}
              date={formatDate(data.wedding.date, locale, {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
              blossom={blossom}
            />
          ) : (
            <figure className="story3-keepsake story3-polaroid">
              <WeddingPhoto placement="story" alt="" loading="lazy" />
              <figcaption>
                {locale === "en"
                  ? "One of our favourite days"
                  : "Uno de nuestros días favoritos"}
              </figcaption>
            </figure>
          )}
        </div>
        <div className="story3-letter">
          <p className="sr-only">{story}</p>
          <div className="story3-words" aria-hidden="true">
            {sentences.map((sentence, si) => (
              <p
                key={si}
                className={`story3-sentence${
                  si === sentences.length - 1 && sentences.length > 1
                    ? " story3-last"
                    : ""
                }${si === 0 ? " story3-first" : ""}`}
              >
                {sentence.split(/\s+/).map((word, wi) => (
                  <span className="story3-word" key={wi}>
                    {word}{" "}
                  </span>
                ))}
              </p>
            ))}
          </div>
          <div className="story3-sign">
            <span className="story3-with">
              {locale === "en" ? "With all our love," : "Con todo nuestro cariño,"}
            </span>
            <span className="story3-names">
              {first}
              {second ? (
                <>
                  <i> &amp; </i>
                  {second}
                </>
              ) : null}
            </span>
            {blossom && !drawn && (
              <CherryBlossomMark className="story3-blossom" />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** A hand-inked map of the stretch of Siesta Key where the couple met.
 * Every line is drawn as a path, roughened by a displacement filter so it
 * reads as pen on paper rather than a vector chart. Decorative: the
 * figure's label carries what it shows. */
function SandbarMap({
  first,
  second,
  locale,
  date,
  blossom,
}: {
  first: string;
  second: string;
  locale: "en" | "es";
  date: string;
  blossom: boolean;
}) {
  const id = useId().replace(/:/g, "");
  const en = locale === "en";
  const a = first.split(" ")[0],
    b = second.split(" ")[0];
  const waves = [
    [70, 150], [150, 110], [210, 190], [110, 250], [60, 360], [160, 420],
    [90, 520], [200, 560], [250, 470], [140, 640], [230, 690], [280, 610],
    [40, 700], [300, 130],
  ];
  const palms = [
    [418, 92, -6], [404, 168, 4], [388, 250, -3], [362, 420, 5], [348, 520, -4],
    [334, 610, 3],
  ];
  const paws = [
    [360, 352, 8], [354, 370, -4], [358, 390, 10], [351, 408, -2], [355, 428, 9],
    [348, 446, -3],
  ];
  return (
    <figure
      className="story3-keepsake story3-map"
      role="img"
      aria-label={
        en
          ? `A hand-drawn map of Siesta Key, Florida, marking the sandbar where ${a} and ${b} met and the beach where they will marry.`
          : `Un mapa dibujado a mano de Siesta Key, Florida, con el banco de arena donde ${a} y ${b} se conocieron y la playa donde se casarán.`
      }
    >
      <svg
        className="story3-map-art"
        viewBox="0 0 600 760"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <filter id={`ink-${id}`} x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" />
            <feDisplacementMap in="SourceGraphic" scale="3.2" />
          </filter>
          <filter id={`wash-${id}`} x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="3" seed="3" />
            <feDisplacementMap in="SourceGraphic" scale="18" />
            <feGaussianBlur stdDeviation="2.4" />
          </filter>
          <mask id={`track-a-${id}`} maskUnits="userSpaceOnUse">
            <path
              className="map-track-mask"
              pathLength={1}
              d="M352 214C320 222 300 250 274 278 258 296 246 310 236 320"
            />
          </mask>
          <mask id={`track-b-${id}`} maskUnits="userSpaceOnUse">
            <path
              className="map-track-mask"
              pathLength={1}
              d="M340 446C302 432 290 402 272 374 260 354 248 338 238 328"
            />
          </mask>
        </defs>

        {/* watercolour washes */}
        <g filter={`url(#wash-${id})`}>
          <path
            className="map-wash map-wash-gulf"
            d="M20 30C120 18 260 26 380 22 366 160 350 300 336 430 322 560 306 650 292 740L24 740C14 520 26 260 20 30Z"
          />
          <path
            className="map-wash map-wash-sand"
            d="M398 18C380 110 372 190 360 270 348 350 342 420 330 500 318 580 310 660 296 744L338 744C352 668 372 600 388 520 400 450 420 380 430 300 440 220 452 150 470 70 476 46 470 26 462 18Z"
          />
          <path
            className="map-wash map-wash-bay"
            d="M470 30C460 150 440 260 426 380 410 500 380 620 350 744L548 744C558 600 540 440 556 300 566 180 548 90 560 30Z"
          />
          <ellipse
            className="map-wash map-wash-bar"
            cx="238"
            cy="330"
            rx="78"
            ry="26"
            transform="rotate(-14 238 330)"
          />
        </g>

        <g className="map-lines" filter={`url(#ink-${id})`}>
          {/* coastlines */}
          <path
            className="map-ink"
            pathLength={1}
            d="M398 18C380 110 372 190 360 270 348 350 342 420 330 500 318 580 310 660 296 744"
          />
          <path
            className="map-ink"
            pathLength={1}
            d="M462 18C470 26 476 46 470 70 452 150 440 220 430 300 420 380 400 450 388 520 372 600 352 668 338 744"
          />
          <path
            className="map-ink map-ink-soft"
            pathLength={1}
            d="M560 18C548 90 572 160 556 250 540 340 566 420 552 520 540 610 560 680 550 744"
          />
          {/* the road down the key */}
          <path
            className="map-detail map-road"
            d="M440 40C424 160 410 280 392 400 378 500 356 610 322 744"
          />
          {/* beach hatching */}
          {[60, 120, 180, 240, 300, 360, 420, 480, 540, 600, 660, 710].map((y) => {
            const x = 398 - y * 0.135;
            return (
              <path
                key={y}
                className="map-detail"
                d={`M${x + 6} ${y}l9 -5M${x + 10} ${y + 12}l8 -4`}
              />
            );
          })}
          {/* mainland grass tufts */}
          {[80, 200, 330, 470, 610].map((y, i) => (
            <path
              key={y}
              className="map-detail map-tuft"
              d={`M${574 + (i % 2) * 6} ${y}c-1-5-4-8-7-9M${574 + (i % 2) * 6} ${y}c0-6 1-10 3-13M${574 + (i % 2) * 6} ${y}c2-4 5-6 8-6`}
            />
          ))}
          {/* waves on the Gulf */}
          {waves.map(([x, y], i) => (
            <path
              key={i}
              className="map-detail map-wave"
              d={`M${x} ${y}q7 -7 14 0t14 0`}
            />
          ))}
          {/* palms along the key */}
          {palms.map(([x, y, r], i) => (
            <g
              key={i}
              className="map-detail map-palm"
              transform={`translate(${x} ${y}) rotate(${r})`}
            >
              <path d="M0 0C1 -6 1 -12 -1 -18" />
              <path d="M-1 -18C-7 -21 -11 -19 -14 -15M-1 -18C4 -23 9 -22 12 -18M-1 -18C-3 -24 -7 -26 -10 -27M-1 -18C2 -25 6 -27 9 -27" />
            </g>
          ))}
          {/* compass */}
          <g className="map-detail map-compass" transform="translate(86 92)">
            <path d="M0 34V-34M-26 0H26" />
            <path d="M0 -34-7 -18M0 -34 7 -18" />
            <path d="M-9 9 0 -2 9 9" />
          </g>
          {/* the sandbar, stippled */}
          <g className="map-bar">
            <ellipse
              cx="238"
              cy="330"
              rx="74"
              ry="23"
              transform="rotate(-14 238 330)"
              className="map-bar-edge"
            />
            {[
              [196, 340], [212, 346], [228, 334], [250, 322], [266, 316], [280, 318],
              [206, 330], [240, 340], [258, 330], [222, 322], [190, 352], [272, 306],
            ].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="1.6" className="map-dot" />
            ))}
          </g>
          {/* two paddleboards, two dashed courses, one meeting point */}
          <path
            className="map-track"
            mask={`url(#track-a-${id})`}
            d="M352 214C320 222 300 250 274 278 258 296 246 310 236 320"
          />
          <path
            className="map-track"
            mask={`url(#track-b-${id})`}
            d="M340 446C302 432 290 402 272 374 260 354 248 338 238 328"
          />
          <g className="map-board" transform="translate(350 206) rotate(-30)">
            <rect x="-14" y="-4" width="28" height="8" rx="4" />
            <path d="M-6 0H6" />
          </g>
          <g className="map-board" transform="translate(344 454) rotate(28)">
            <rect x="-14" y="-4" width="28" height="8" rx="4" />
            <path d="M-6 0H6" />
          </g>
          <g className="map-x">
            <path d="M224 314 244 334M244 314 224 334" />
          </g>
          {/* pointer from the note to the X */}
          <path className="map-detail map-pointer" d="M138 270C170 268 196 282 214 306M206 300l9 7-2 -11" />
          {/* paw prints of a rescued dog, trotting the shoreline */}
          {paws.map(([x, y, r], i) => (
            <g
              key={i}
              className="map-paw"
              transform={`translate(${x} ${y}) rotate(${r})`}
            >
              <ellipse cx="0" cy="2" rx="2.6" ry="2.2" />
              <circle cx="-2.6" cy="-2.2" r="1" />
              <circle cx="0" cy="-3.4" r="1" />
              <circle cx="2.6" cy="-2.2" r="1" />
            </g>
          ))}
          {/* the heart on the beach */}
          <g className="map-heart">
            <path d="M352 306C343 299 340 293 344 289 347 286 351 288 352 291 353 288 357 286 360 289 364 293 361 299 352 306Z" />
          </g>
        </g>

        {/* lettering */}
        <g className="map-lettering">
          <text className="map-label map-n" x="80" y="48">
            N
          </text>
          <text className="map-label map-note" x="34" y="242">
            {en ? "where we met" : "donde nos conocimos"}
          </text>
          <text className="map-label map-note-sm" x="40" y="266">
            {en ? "(and both fell in)" : "(y los dos nos caímos)"}
          </text>
          <text className="map-label map-name map-halo" x="286" y="196">
            {a}
          </text>
          <text className="map-label map-name map-halo" x="268" y="488">
            {b}
          </text>
          <text className="map-label map-small" x="168" y="384" transform="rotate(-14 168 384)">
            {en ? "the sandbar" : "el banco de arena"}
          </text>
          <text className="map-label map-gulf" x="70" y="470" transform="rotate(-82 70 470)">
            {en ? "the Gulf" : "el Golfo"}
          </text>
          <text className="map-label map-island map-halo" x="346" y="680" transform="rotate(-80 346 680)">
            Siesta Key
          </text>
          <text className="map-label map-small map-halo" x="372" y="292">
            {en ? "here, again" : "aquí, otra vez"}
          </text>
          <text className="map-label map-date map-halo" x="372" y="312">
            {date}
          </text>
          <text className="map-label map-title" x="34" y="684">
            {en ? "Where it began" : "Donde empezó"}
          </text>
          <text className="map-label map-small" x="38" y="714">
            {en ? "Siesta Key, Florida. Not to scale." : "Siesta Key, Florida. Sin escala."}
          </text>
        </g>
      </svg>
      {blossom && <CherryBlossomMark className="story3-map-blossom" />}
    </figure>
  );
}
