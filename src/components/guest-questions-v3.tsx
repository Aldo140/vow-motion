"use client";
import type { GuestData } from "@/lib/types";
import { guestFirstNamesLine } from "@/lib/guest-display";
import { formatDate } from "@/lib/worlds";
import { useMemo, useState, type ReactNode } from "react";
import { guestConcierge } from "./guest-concierge";
import { useArrival } from "./guest-travel-v3";

type Locale = "en" | "es";
type Topic = "day" | "travel" | "reply";
type Item = { id: string; topic: Topic; q: string; a: ReactNode };

const topicOf = (question: string): Topic =>
  /hotel|stay|airport|fly|shuttle|car|park|travel|aloj|aeropuerto|transporte|coche|viaje/i.test(
    question,
  )
    ? "travel"
    : /reply|rsvp|respond|deadline|bring|guest|plus|respuesta|responder|acompañante/i.test(
          question,
        )
      ? "reply"
      : "day";

/**
 * Everything guests write to ask, in one place: the couple's own answers from
 * the Studio first, then the answers the invitation already knows (who is
 * invited, what to wear to each moment, when to reply by).
 */
export default function GuestQuestions({
  data,
  locale,
  onContact,
}: {
  data: GuestData;
  locale: Locale;
  onContact?: () => void;
}) {
  const [ref, arrived] = useArrival<HTMLElement>();
  const [topic, setTopic] = useState<Topic | "all">("all");
  const en = locale === "en";
  const items = useMemo(() => {
    const list: Item[] = [];
    const asked = (pattern: RegExp) =>
      list.some((item) => pattern.test(item.q));
    for (const faq of data.faqs ?? []) {
      const q = locale === "es" && faq.question_es ? faq.question_es : faq.question;
      list.push({
        id: faq.id,
        topic: topicOf(faq.question),
        q,
        a: locale === "es" && faq.answer_es ? faq.answer_es : faq.answer,
      });
    }
    const names = guestFirstNamesLine(data.guests, locale);
    if (!asked(/bring|acompañante/i) && names)
      list.push({
        id: "who",
        topic: "reply",
        q: en ? "Who is my invitation for?" : "¿Para quién es mi invitación?",
        a: en
          ? `This invitation is for ${names}. Everyone we have room for is named in your RSVP; if you have a question about it, just write to us.`
          : `Esta invitación es para ${names}. Todas las personas para las que tenemos sitio aparecen en tu respuesta; si tienes dudas, escríbenos.`,
      });
    const dressed = [...data.events]
      .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))
      .filter((event) => event.dress_code);
    if (!asked(/wear|dress|visto|pongo|vestimenta/i))
      list.push({
        id: "wear",
        topic: "day",
        q: en ? "What should I wear?" : "¿Qué me pongo?",
        a: dressed.length ? (
          <ul className="fq3-dress">
            {dressed.map((event) => (
              <li key={event.id}>
                <b>
                  {locale === "es" && event.title_es ? event.title_es : event.title}
                </b>
                <span>{event.dress_code}</span>
              </li>
            ))}
          </ul>
        ) : en ? (
          "Something that makes you feel like yourself."
        ) : (
          "Algo que te haga sentir bien."
        ),
      });
    if (!asked(/reply by|deadline|hasta cuándo|fecha límite/i) && data.wedding.rsvp_deadline)
      list.push({
        id: "deadline",
        topic: "reply",
        q: en ? "When do I need to reply by?" : "¿Hasta cuándo puedo responder?",
        a: en
          ? `By ${formatDate(data.wedding.rsvp_deadline, locale)}, so we can give final numbers to the venue. It takes about a minute.`
          : `Antes del ${formatDate(data.wedding.rsvp_deadline, locale)}, para dar los números finales. Te llevará un minuto.`,
      });
    if (!asked(/change|update|cambiar|actualizar/i))
      list.push({
        id: "change",
        topic: "reply",
        q: en ? "Can I change my answer later?" : "¿Puedo cambiar mi respuesta?",
        a: en
          ? "Of course. Come back to this invitation any time before the deadline and update your reply, your meal or a note for us."
          : "Claro. Vuelve a esta invitación cuando quieras antes de la fecha límite y actualiza tu respuesta, tu menú o una nota.",
      });
    for (const [index, extra] of (guestConcierge(data)?.questions ?? []).entries()) {
      const q = extra.q[locale];
      if (!list.some((item) => item.q === q))
        list.push({ id: "concierge-" + index, topic: extra.topic, q, a: extra.a[locale] });
    }
    return list;
  }, [data, locale, en]);
  const topics: [Topic | "all", string][] = (
    [
      ["all", en ? "Everything" : "Todo"],
      ["day", en ? "The day" : "El día"],
      ["travel", en ? "Getting there" : "El viaje"],
      ["reply", en ? "Your reply" : "Tu respuesta"],
    ] as [Topic | "all", string][]
  ).filter(([key]) => key === "all" || items.some((item) => item.topic === key));
  const shown = items.filter((item) => topic === "all" || item.topic === topic);
  return (
    <section
      className="fq3"
      id="faqs"
      tabIndex={-1}
      ref={ref}
      data-in={arrived || undefined}
      aria-labelledby="fq3-title"
    >
      <div className="fq3-intro">
        <h2 id="fq3-title">
          {en ? "Good questions." : "Buenas preguntas."}
        </h2>
        <p>
          {en
            ? "What guests usually write to ask, answered before you have to."
            : "Lo que los invitados suelen preguntar, respondido antes de que tengas que hacerlo."}
        </p>
        <div
          className="fq3-topics"
          role="group"
          aria-label={en ? "Show questions about" : "Mostrar preguntas sobre"}
        >
          {topics.map(([key, label]) => (
            <button
              type="button"
              key={key}
              aria-pressed={topic === key}
              onClick={() => setTopic(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="fq3-list">
        <ul>
          {shown.map((item) => (
            <li key={item.id}>
              <details name="guest-faq">
                <summary>
                  <span>{item.q}</span>
                  <i aria-hidden="true" />
                </summary>
                <div className="fq3-answer">
                  {typeof item.a === "string" ? <p>{item.a}</p> : item.a}
                </div>
              </details>
            </li>
          ))}
        </ul>
        {onContact && (
          <div className="fq3-ask">
            <p>
              {en ? "Something we haven't covered?" : "¿Algo que no hayamos cubierto?"}
            </p>
            <button type="button" onClick={onContact}>
              {en ? "Ask us directly" : "Pregúntanos"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
