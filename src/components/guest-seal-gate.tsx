"use client";
import { weddingBotanical } from "@/lib/wedding-design";
import { guestFirstNamesLine } from "@/lib/guest-display";
import {
  CherryBlossomBranch,
  CherryBlossomDrift,
  CherryBlossomPetals,
} from "./guest-botanical";
import { WaxSeal, breakSeal, markArrival } from "./guest-invitation-gate";
import WeddingPhoto from "./wedding-photo";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import type { GuestData } from "@/lib/types";
import { formatDate, getWorld } from "@/lib/worlds";
import { weddingIdentity } from "@/lib/identity";
import { useHydrated } from "./use-hydrated";

gsap.registerPlugin(useGSAP);

// The sealed opening. Where the crafted envelope lays a suite out on a table,
// this one puts a single pressed envelope in the guest's hand: the paper is
// printed with a botanical repeat drawn in the world's own ink, and the only
// thing to do is break the seal.
export default function GuestSealGate({
  data,
  locale,
  onLocaleChange,
  onOpen,
  onSimple,
}: {
  data: GuestData;
  locale: "en" | "es";
  onLocaleChange: () => void;
  onOpen: () => void;
  onSimple: () => void;
}) {
  const root = useRef<HTMLElement>(null);
  const hydrated = useHydrated();
  const opening = useRef(false);
  const [busy, setBusy] = useState(false);
  const patternId = useId();
  const world = getWorld(data.wedding.world),
    voice = world.voice[locale];
  const initials =
    weddingIdentity(data.wedding.settings).monogram ||
    data.wedding.names
      .split(" & ")
      .map((name) => name.trim()[0])
      .filter(Boolean)
      .join(" & ");

  const { contextSafe } = useGSAP(() => {}, { scope: root });

  const open = contextSafe((animate: boolean) => {
    if (opening.current) return;
    opening.current = true;
    setBusy(true);
    if (
      !animate ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      onOpen();
      return;
    }
    // The seal cracks in two, the flap lifts, the card rises into the light.
    root.current?.classList.add("is-opening");
    const tl = gsap.timeline({
      defaults: { ease: "power3.out" },
      onComplete: () => {
        markArrival();
        onOpen();
      },
    });
    breakSeal(tl, ".seal-break", 0);
    tl.to(".seal-instruction", { opacity: 0, duration: 0.2 }, 0)
      .to(
        ".sealed-bough",
        { rotation: "+=4", duration: 0.5, yoyo: true, repeat: 1, ease: "sine.inOut" },
        0.3,
      )
      .to(
        ".cherry-resting-petal",
        {
          x: () => gsap.utils.random(-60, 90),
          y: () => gsap.utils.random(-140, -40),
          rotation: () => gsap.utils.random(-260, 380),
          stagger: 0.05,
          duration: 1.2,
          ease: "power2.out",
        },
        0.4,
      )
      .to(".cherry-resting-petal", { opacity: 0, duration: 0.4, stagger: 0.05 }, 1.1)
      .to(".seal-flap", { rotationX: -172, duration: 0.85, ease: "power2.inOut" }, 0.34)
      .to(".seal-card", { y: -96, duration: 0.8, ease: "power2.inOut" }, 0.9)
      .to(".opening-dedication, .gate-top", { opacity: 0, duration: 0.5 }, 1)
      .to(".seal-card", { scale: 1.12, duration: 0.8, ease: "power2.inOut" }, 1.6)
      .to(".seal-envelope", { y: 40, duration: 0.8, ease: "power2.in" }, 1.6)
      .to(".gate-glow", { opacity: 1, scale: 1.6, duration: 0.9, ease: "power2.in" }, 1.4)
      .to(".opening-light", { opacity: 1, duration: 0.55, ease: "power1.in" }, 2.05);
  });

  return (
    <main id="main" ref={root} className="invitation-gate sealed-opening">
      <WeddingPhoto
        className="gate-background"
        placement="opening"
        alt=""
        fetchPriority="high"
      />
      <div className="gate-atmosphere" aria-hidden="true">
        <span className="gate-glow" />
      </div>
      {weddingBotanical(data.wedding.settings) === "cherry-blossom" && (
        <CherryBlossomDrift className="gate-drift" />
      )}
      <div className="gate-top">
        <Link href="/">VOW MOTION</Link>
        <button
          className="gate-simple-link"
          disabled={!hydrated}
          onClick={onSimple}
        >
          {locale === "en" ? "Prefer a simpler view?" : "¿Prefieres algo más simple?"}
        </button>
        <button
          disabled={!hydrated}
          onClick={onLocaleChange}
          aria-label={locale === "en" ? "Ver en español" : "View in English"}
        >
          {locale === "en" ? "ES" : "EN"}
        </button>
      </div>

      <p className="opening-dedication">{voice.arrival}</p>

      <div className="seal-envelope">
        {weddingBotanical(data.wedding.settings) === "cherry-blossom" && (
          <>
            <CherryBlossomBranch className="sealed-bough" budding />
            <CherryBlossomPetals className="sealed-petals" />
          </>
        )}
        {/* The botanical repeat is drawn rather than photographed, so every
            world prints the same paper in its own ink. */}
        <svg className="seal-pattern" aria-hidden="true" focusable="false">
          <defs>
            <pattern
              id={patternId}
              width="58"
              height="82"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(-8)"
            >
              <g
                fill="none"
                stroke="currentColor"
                strokeWidth="1.1"
                strokeLinecap="round"
              >
                <path d="M29 12c0 14-7 22-7 34s7 16 7 24" />
                <path d="M29 22c-6-3-11-1-13 4 5 3 10 2 13-4Z" />
                <path d="M29 22c6-3 11-1 13 4-5 3-10 2-13-4Z" />
                <path d="M29 40c-6-3-11-1-13 4 5 3 10 2 13-4Z" />
                <path d="M29 40c6-3 11-1 13 4-5 3-10 2-13-4Z" />
                <circle cx="29" cy="62" r="2.4" />
              </g>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${patternId})`} />
        </svg>

        <div className="seal-flap" aria-hidden="true">
          <svg className="seal-pattern" aria-hidden="true" focusable="false">
            <rect width="100%" height="100%" fill={`url(#${patternId})`} />
          </svg>
        </div>

        <button
          className="envelope-open seal-break"
          onClick={(event) => open(event.detail !== 0)}
          disabled={busy || !hydrated}
          aria-label={
            locale === "en" ? "Open your invitation" : "Abre tu invitación"
          }
        >
          <WaxSeal initials={initials} className="seal-wax" />
          <span className="seal-instruction" aria-hidden="true">
            {locale === "en" ? "Break the seal" : "Rompe el sello"}
          </span>
        </button>

        <div className="seal-card">
          <span>{voice.kicker}</span>
          <h1>{data.wedding.names}</h1>
          <p>{formatDate(data.wedding.date, locale)}</p>
          <small>{data.wedding.location}</small>
        </div>

        <p className="seal-script" aria-hidden="true">
          {voice.script}
        </p>

        {/* The envelope is addressed, so the household's names sit on the
            paper rather than over the photograph behind it. */}
        <div className="seal-address">
          <span>{locale === "en" ? "Handpicked for" : "Con cariño, para"}</span>
          <p>
            {guestFirstNamesLine(data.guests, locale)}
          </p>
        </div>
      </div>

      <small className="gate-bottom">
        {world.name.toUpperCase()} · VOW MOTION
      </small>
      <span className="opening-light" aria-hidden="true" />
    </main>
  );
}
