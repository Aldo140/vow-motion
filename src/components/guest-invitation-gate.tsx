"use client";
import WeddingPhoto from "./wedding-photo";

import Link from "next/link";
import { useRef, useState } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import type { GuestData } from "@/lib/types";
import { formatDate, getWorld } from "@/lib/worlds";
import { Arrow } from "./ui";
import { weddingIdentity } from "@/lib/identity";
import { useHydrated } from "./use-hydrated";
import { weddingBotanical } from "@/lib/wedding-design";
import { guestFirstNamesLine } from "@/lib/guest-display";
import {
  CherryBlossomBranch,
  CherryBlossomDrift,
  CherryBlossomPetals,
} from "./guest-botanical";

gsap.registerPlugin(useGSAP);

const ARRIVAL_KEY = "vow-arrival";

/** The opening hands the guest to the invitation through a wash of light; the
 * hero reads this once so it can settle out of that same light. */
export function markArrival() {
  try {
    sessionStorage.setItem(ARRIVAL_KEY, String(Date.now()));
  } catch {}
}
export function takeArrival() {
  try {
    const at = Number(sessionStorage.getItem(ARRIVAL_KEY));
    sessionStorage.removeItem(ARRIVAL_KEY);
    return at > 0 && Date.now() - at < 4000;
  } catch {
    return false;
  }
}

/** Pressed wax, cast in two halves along a hand-broken line so it can crack
 * open. Both halves carry the monogram; together they read as one seal. */
export function WaxSeal({
  initials,
  className = "",
}: {
  initials: string;
  className?: string;
}) {
  return (
    <span className={`wax-seal ${className}`} aria-hidden="true">
      <span className="wax-pool" />
      <span className="wax-half wax-half-a">
        <i>{initials}</i>
      </span>
      <span className="wax-half wax-half-b">
        <i>{initials}</i>
      </span>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={`wax-fleck wax-fleck-${i}`} />
      ))}
    </span>
  );
}

/** The seal breaking: a press, a crack, two halves falling away. */
export function breakSeal(
  timeline: gsap.core.Timeline,
  scope: string,
  at = 0,
) {
  return timeline
    .to(`${scope} .wax-seal`, { scale: 0.9, duration: 0.12, ease: "power2.in" }, at)
    .to(`${scope} .wax-seal`, { scale: 1, duration: 0.1, ease: "power2.out" }, at + 0.12)
    .to(`${scope} .wax-pool`, { opacity: 0, scale: 1.2, duration: 0.3 }, at + 0.14)
    .to(
      `${scope} .wax-half-a`,
      { x: -16, y: 46, rotation: -34, duration: 0.7, ease: "power2.in" },
      at + 0.16,
    )
    .to(
      `${scope} .wax-half-b`,
      { x: 18, y: 54, rotation: 28, duration: 0.74, ease: "power2.in" },
      at + 0.16,
    )
    .to(
      `${scope} .wax-half`,
      { opacity: 0, duration: 0.24, ease: "none" },
      at + 0.62,
    )
    .fromTo(
      `${scope} .wax-fleck`,
      { opacity: 1, scale: 1 },
      {
        x: (i) => [-34, 30, -18, 40, -42, 14][i],
        y: (i) => [-26, -32, 30, 12, 6, 40][i],
        scale: 0.4,
        opacity: 0,
        duration: 0.6,
        ease: "power3.out",
      },
      at + 0.16,
    );
}

export default function GuestInvitationGate({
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
  const world = getWorld(data.wedding.world),
    voice = world.voice[locale];
  const blossom = weddingBotanical(data.wedding.settings) === "cherry-blossom";
  const initials =
    weddingIdentity(data.wedding.settings).monogram ||
    data.wedding.names
      .split(" & ")
      .map((name) => name.trim()[0])
      .filter(Boolean)
      .join(" & ");
  const shortNames = data.wedding.names
    .split(" & ")
    .map((name) => name.trim().split(" ")[0])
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
    const phone = window.matchMedia("(max-width: 768px)").matches;
    const lift = phone ? -170 : -210;
    root.current?.classList.add("is-opening");
    const tl = gsap.timeline({
      defaults: { ease: "power3.out" },
      onComplete: () => {
        markArrival();
        onOpen();
      },
    });
    breakSeal(tl, ".envelope-open", 0);
    tl
      // The label steps aside so the seal has the stage.
      .to(".envelope-open-label", { opacity: 0, y: 10, duration: 0.22 }, 0)
      // The envelope answers the touch: a small lift, as if picked up.
      .to(".invitation-envelope", { y: -6, duration: 0.18, ease: "power2.out" }, 0.05)
      .to(".invitation-envelope", { y: 0, duration: 0.5, ease: "power2.inOut" }, 0.23)
      // The flap lifts on its hinge and shows its printed liner.
      .to(".envelope-flap", { rotationX: -178, duration: 0.85, ease: "power2.inOut" }, 0.34)
      .to(".flap-shade", { opacity: 0.55, duration: 0.42, ease: "power1.in" }, 0.34)
      .to(".flap-shade", { opacity: 0, duration: 0.42, ease: "power1.out" }, 0.76)
      .set(".envelope-flap", { zIndex: 0 }, 0.76)
      .set(".envelope-letter", { zIndex: 1 }, 0.76)
      // The breeze catches the resting petals as the envelope opens.
      .to(
        ".opening-bough",
        { rotation: "+=4", duration: 0.5, yoyo: true, repeat: 1, ease: "sine.inOut" },
        0.3,
      )
      .to(
        ".cherry-resting-petal",
        {
          x: () => gsap.utils.random(-60, 90),
          y: () => gsap.utils.random(-140, -40),
          rotation: () => gsap.utils.random(-260, 380),
          stagger: 0.04,
          duration: 1.2,
          ease: "power2.out",
        },
        0.4,
      )
      .to(".cherry-resting-petal", { opacity: 0, duration: 0.4, stagger: 0.04 }, 1.1)
      .fromTo(
        ".opening-gust .gust-petal",
        { opacity: 0, x: 0, y: 0, rotation: 0, scale: 0.4 },
        {
          opacity: 1,
          scale: 1,
          x: (i) => [-170, 150, -90, 200, -230, 70, 120, -40][i] * (phone ? 0.7 : 1),
          y: (i) => [-260, -230, -330, -150, -120, -360, -300, -200][i] * (phone ? 0.8 : 1),
          rotation: (i) => [-220, 260, -140, 320, -300, 180, 240, -160][i],
          duration: 1.5,
          stagger: 0.05,
          ease: "power2.out",
        },
        0.55,
      )
      .to(".opening-gust .gust-petal", { opacity: 0, duration: 0.5, stagger: 0.04 }, 1.55)
      // The card rises out of its pocket...
      .set(".invitation-envelope", { zIndex: 6 }, 0.95)
      .to(".envelope-letter", { y: lift, duration: 0.95, ease: "power2.inOut" }, 0.95)
      .to(".envelope-photograph", { x: phone ? -60 : -140, rotation: -20, opacity: 0, duration: 0.9, ease: "power2.in" }, 0.95)
      .to(".opening-dedication, .opening-postscript, .opening-from, .gate-top", { opacity: 0, duration: 0.5 }, 1)
      // ...then is drawn forward into the light while the envelope falls away.
      .set(".envelope-letter", { zIndex: 6 }, 1.85)
      .to(
        ".envelope-liner, .envelope-pocket, .envelope-flap, .envelope-address, .envelope-open",
        { y: "+=110", opacity: 0, duration: 0.7, ease: "power2.in" },
        1.85,
      )
      .to(".envelope-letter", { y: lift + 70, scale: phone ? 1.16 : 1.28, rotation: 0, duration: 0.85, ease: "power2.inOut" }, 1.85)
      .to(".opening-bough", { x: 60, y: -40, opacity: 0, duration: 0.8, ease: "power2.in" }, 1.85)
      .to(".gate-glow", { opacity: 1, scale: 1.6, duration: 0.9, ease: "power2.in" }, 1.6)
      .to(".opening-light", { opacity: 1, duration: 0.55, ease: "power1.in" }, 2.3);
  });

  return (
    <main id="main" ref={root} className="invitation-gate crafted-opening opening-v3">
      <WeddingPhoto
        className="gate-background"
        placement="opening"
        alt=""
        fetchPriority="high"
      />
      <div className="gate-atmosphere" aria-hidden="true">
        <span className="gate-glow" />
      </div>
      {blossom && <CherryBlossomDrift className="gate-drift" />}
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
      <div className="envelope-composition">
        {blossom && (
          <>
            <CherryBlossomBranch className="opening-bough" budding />
            <CherryBlossomPetals className="opening-petals" />
          </>
        )}
        <figure className="envelope-photograph" aria-hidden="true">
          <WeddingPhoto placement="invitation" alt="" />
          <figcaption>{data.wedding.location}</figcaption>
        </figure>
        <div className="invitation-envelope">
          <div className="envelope-liner" aria-hidden="true" />
          <div className="envelope-letter">
            <span>{voice.kicker}</span>
            <h1>{data.wedding.names}</h1>
            <p>{formatDate(data.wedding.date, locale)}</p>
            <small>{data.wedding.location}</small>
          </div>
          <div className="envelope-pocket" aria-hidden="true" />
          <div className="envelope-flap" aria-hidden="true">
            <span className="flap-face flap-front">
              <span className="flap-shade" />
            </span>
            <span className="flap-face flap-back" />
          </div>
          <button
            className="envelope-open"
            onClick={(event) => open(event.detail !== 0)}
            disabled={busy || !hydrated}
            aria-label={
              locale === "en" ? "Open your invitation" : "Abre tu invitación"
            }
          >
            <WaxSeal initials={initials} className="opening-wax-seal" />
            <span className="envelope-open-label">
              {locale === "en" ? "Open your invitation" : "Abre tu invitación"}
              <Arrow size={16} />
            </span>
          </button>
          <div className="envelope-address">
            <span>
              {locale === "en" ? "Handpicked for" : "Con cariño, para"}
            </span>
            <p>{guestFirstNamesLine(data.guests, locale)}</p>
          </div>
        </div>
        {blossom && (
          <div className="opening-gust" aria-hidden="true">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <svg key={i} className={`gust-petal gust-${i}`} viewBox="0 0 32 42" focusable="false">
                <path d="M16 40C6 31 1 22 3 12 4 4 13 1 17 6L20 10 24 6C32 12 28 28 16 40Z" />
              </svg>
            ))}
          </div>
        )}
      </div>
      <p className="opening-from" aria-hidden="true">
        <span>{shortNames}</span>
        <i>{formatDate(data.wedding.date, locale)}</i>
      </p>
      <p className="opening-postscript">{voice.closing}</p>
      <small className="gate-bottom">
        {world.name.toUpperCase()} · VOW MOTION
      </small>
      <span className="opening-light" aria-hidden="true" />
    </main>
  );
}
