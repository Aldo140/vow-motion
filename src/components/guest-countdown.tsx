"use client";

import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef, useState } from "react";
gsap.registerPlugin(useGSAP, ScrollTrigger);

// The wait, counted. The digits tick for everyone; the reading for assistive
// technology is a single settled sentence rather than a stream of seconds.
// The plain line suits the simple view; the invitation itself sets the wait
// as a sunset, the days sitting on the horizon like the sun going down.
export default function GuestCountdown({
  target,
  locale,
  married,
  variant = "line",
  location,
  calendarHref,
}: {
  target: string;
  locale: "en" | "es";
  married: boolean;
  variant?: "line" | "sunset";
  location?: string;
  calendarHref?: string;
}) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const to = Date.parse(target);
  // Render nothing until the client knows the time, so the server and the
  // first paint agree and the number never flickers a wrong value.
  if (now === null || Number.isNaN(to)) return null;

  const remaining = to - now;
  const done = married || remaining <= 0;
  if (variant === "sunset")
    return (
      <SunsetCountdown
        remaining={done ? 0 : remaining}
        locale={locale}
        location={location}
        calendarHref={calendarHref}
      />
    );
  if (done)
    return (
      <p className="countdown-past">
        {locale === "en" ? "We are married." : "Ya nos casamos."}
      </p>
    );

  const seconds = Math.floor(remaining / 1000),
    parts = [
      [Math.floor(seconds / 86400), locale === "en" ? "days" : "días"],
      [Math.floor(seconds / 3600) % 24, locale === "en" ? "hours" : "horas"],
      [Math.floor(seconds / 60) % 60, locale === "en" ? "minutes" : "minutos"],
      [seconds % 60, locale === "en" ? "seconds" : "segundos"],
    ] as [number, string][];

  return (
    <div className="guest-countdown">
      <span className="countdown-label">
        {locale === "en" ? "Until we do" : "Hasta el gran día"}
      </span>
      <p className="countdown-figures" aria-hidden="true">
        {parts.map(([value, label], index) => (
          <span key={label}>
            <b>{String(value).padStart(2, "0")}</b>
            <small>{label}</small>
            {index < parts.length - 1 && <i aria-hidden="true">·</i>}
          </span>
        ))}
      </p>
      <p className="sr-only">
        {locale === "en"
          ? `${parts[0][0]} days until the wedding.`
          : `Faltan ${parts[0][0]} días para la boda.`}
      </p>
    </div>
  );
}

function SunsetCountdown({
  remaining,
  locale,
  location,
  calendarHref,
}: {
  remaining: number;
  locale: "en" | "es";
  location?: string;
  calendarHref?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const en = locale === "en";
  const married = remaining <= 0;
  const seconds = Math.floor(remaining / 1000),
    days = Math.floor(seconds / 86400),
    hours = Math.floor(seconds / 3600) % 24,
    minutes = Math.floor(seconds / 60) % 60,
    secs = seconds % 60;
  const place = location?.split(",")[0]?.trim();

  // The sun sinks a little as the guest scrolls past, and the days rise to
  // meet the horizon the first time they arrive.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          ".wait3-sun",
          { yPercent: -18 },
          {
            yPercent: 26,
            ease: "none",
            scrollTrigger: {
              trigger: root.current,
              start: "top bottom",
              end: "bottom top",
              scrub: 1,
            },
          },
        );
        gsap.from(".wait3-days", {
          yPercent: 40,
          opacity: 0,
          duration: 1.4,
          ease: "power3.out",
          scrollTrigger: { trigger: root.current, start: "top 75%" },
        });
        gsap.from(".wait3-lead, .wait3-sleeps, .wait3-clock, .wait3-hold", {
          y: 22,
          opacity: 0,
          duration: 1,
          ease: "power3.out",
          stagger: 0.12,
          delay: 0.3,
          scrollTrigger: { trigger: root.current, start: "top 70%" },
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  if (married)
    return (
      <div className="wait3 wait3-married" ref={root}>
        <p className="wait3-lead">
          {en ? "The sun has set on the wait." : "La espera ya terminó."}
        </p>
        <p className="wait3-days">{en ? "We are married." : "Ya nos casamos."}</p>
      </div>
    );

  const unit = (n: number, one: string, many: string) => (n === 1 ? one : many);
  const clock: [number, string][] = [
    [hours, en ? unit(hours, "hour", "hours") : unit(hours, "hora", "horas")],
    [minutes, en ? unit(minutes, "minute", "minutes") : unit(minutes, "minuto", "minutos")],
    [secs, en ? unit(secs, "second", "seconds") : unit(secs, "segundo", "segundos")],
  ];

  return (
    <div className="wait3" ref={root}>
      <p className="wait3-lead" aria-hidden="true">
        {en ? "Only" : "Solo"}
      </p>
      <div className="wait3-stage" aria-hidden="true">
        <span className="wait3-sun" />
        <svg className="wait3-birds" viewBox="0 0 150 60">
          <path d="M10 30q8-9 15 0q7-9 15 0" />
          <path d="M62 14q6-7 11 0q5-7 11 0" />
          <path d="M104 38q5-5 9 0q4-5 9 0" />
        </svg>
        <p className="wait3-days">{days}</p>
      </div>
      <div className="wait3-sea">
        <div className="wait3-horizon" aria-hidden="true">
          <div className="wait3-glints">
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>
        <p className="wait3-sleeps" aria-hidden="true">
          {en
            ? `${unit(days, "sleep", "sleeps")} until we say “I do”`
            : `${unit(days, "noche", "noches")} para decir “sí, quiero”`}
          {place && <em>{en ? `in ${place}` : `en ${place}`}</em>}
        </p>
        <ul className="wait3-clock" aria-hidden="true">
          {clock.map(([value, label], i) => (
            <li key={label + i}>
              <b>
                <span
                  className={i === 2 ? "wait3-tick" : undefined}
                  key={i === 2 ? value : undefined}
                >
                  {String(value).padStart(2, "0")}
                </span>
              </b>
              <small>{label}</small>
            </li>
          ))}
        </ul>
        <p className="sr-only">
          {en
            ? `${days} days until the wedding.`
            : `Faltan ${days} días para la boda.`}
        </p>
        {calendarHref && (
          <a className="wait3-hold" href={calendarHref}>
            {en ? "Hold the date in your calendar" : "Guarda la fecha en tu calendario"}
          </a>
        )}
      </div>
    </div>
  );
}
