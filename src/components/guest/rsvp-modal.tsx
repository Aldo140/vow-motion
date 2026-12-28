"use client";
import { Arrow, Field, Modal, Notice, Submit, api } from "@/components/ui";
import type { Guest, GuestData } from "@/lib/types";
import { eventTime, formatDate } from "@/lib/worlds";
import { isPlaceholderGuestName } from "@/lib/momentum";
import { weddingBotanical } from "@/lib/wedding-design";
import {
  CalendarPlusIcon,
  CheckIcon,
  PencilSimpleLineIcon,
} from "@phosphor-icons/react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { CherryBlossomMark } from "@/components/guest-botanical";
import { copy } from "./copy";
import {
  WeddingUpdatesFields,
  type WeddingUpdatesContact,
} from "./wedding-updates-fields";

type Locale = "en" | "es";

/**
 * The dinner menu a guest chooses from. `value` is what is stored and what the
 * Studio counts, so it must never change; the rest is presentation only.
 */
export const RSVP_MENU = [
  {
    value: "Beef fillet",
    name: { en: "Beef fillet", es: "Filete de ternera" },
    description: {
      en: "Slow-roasted fillet, crushed potatoes, charred greens and a red wine jus.",
      es: "Filete asado lentamente, patatas machacadas, verduras a la brasa y jugo de vino tinto.",
    },
    mark: "",
  },
  {
    value: "Sea bass",
    name: { en: "Sea bass", es: "Lubina" },
    description: {
      en: "Pan-seared sea bass, citrus butter, shaved fennel and herbed new potatoes.",
      es: "Lubina a la plancha, mantequilla de cítricos, hinojo y patatas nuevas a las hierbas.",
    },
    mark: "",
  },
  {
    value: "Garden risotto",
    name: { en: "Garden risotto", es: "Risotto de la huerta" },
    description: {
      en: "Spring pea and lemon risotto, aged parmesan and pea shoots.",
      es: "Risotto de guisantes y limón, parmesano curado y brotes tiernos.",
    },
    mark: "V",
  },
  {
    value: "Vegan plate",
    name: { en: "Vegan plate", es: "Plato vegano" },
    description: {
      en: "Roasted cauliflower, romesco, herbed farro and seasonal greens.",
      es: "Coliflor asada, romesco, farro a las hierbas y verduras de temporada.",
    },
    mark: "VG",
  },
] as const;
export const RSVP_KIDS_MEAL = {
  value: "Children’s meal",
  name: { en: "Little ones’ plate", es: "Menú infantil" },
  description: {
    en: "Buttered pasta or crispy chicken, fruit, and a small sweet treat.",
    es: "Pasta con mantequilla o pollo crujiente, fruta y un pequeño dulce.",
  },
  mark: "",
} as const;

export function mealLabel(value: string, locale: Locale) {
  const dish = [...RSVP_MENU, RSVP_KIDS_MEAL].find((d) => d.value === value);
  return dish ? dish.name[locale] : value;
}

/** Common needs a guest can tap instead of type. Stored in English for the hosts. */
const DIETARY = [
  { value: "Vegetarian", es: "Vegetariano" },
  { value: "Vegan", es: "Vegano" },
  { value: "Gluten free", es: "Sin gluten" },
  { value: "Dairy free", es: "Sin lácteos" },
  { value: "Nut allergy", es: "Alergia a frutos secos" },
  { value: "Shellfish allergy", es: "Alergia al marisco" },
] as const;

function splitDietary(text: string) {
  const tags: string[] = [];
  const rest: string[] = [];
  for (const part of text.split(/[;,]\s*/)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const known = DIETARY.find(
      (d) => d.value.toLowerCase() === trimmed.toLowerCase(),
    );
    if (known && !tags.includes(known.value)) tags.push(known.value);
    else rest.push(trimmed);
  }
  return { tags, note: rest.join(", ") };
}
function joinDietary(tags: string[], note: string) {
  return [tags.join(", "), note.trim()].filter(Boolean).join("; ");
}

/** A short, plain-language tag so a guest never has to guess who a row is for. */
function guestRoleTag(guest: Guest, locale: Locale) {
  if (guest.is_child) return locale === "en" ? "Child" : "Niño/a";
  if (guest.is_plus_one)
    return isPlaceholderGuestName(guest.name)
      ? locale === "en"
        ? "Your plus-one"
        : "Tu acompañante"
      : locale === "en"
        ? "Plus-one"
        : "Acompañante";
  return "";
}
function firstName(name: string) {
  return name.split(" ")[0] || name;
}
function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

type Response = {
  guest_id: string;
  event_id: string;
  attending: boolean;
  meal: string;
  dietary: string;
  name?: string;
  answers: Record<string, string>;
};
type Step = "plans" | "table" | "touches" | "done";

/** A one-time fall of petals for the confirmation. Never loops. */
const PETALS = Array.from({ length: 14 }, (_, i) => ({
  x: (i * 37 + 11) % 100,
  delay: ((i * 0.23) % 1.6).toFixed(2),
  drift: ((i % 2 ? 1 : -1) * (18 + ((i * 13) % 40))).toFixed(0),
  spin: ((i % 3 ? 1 : -1) * (120 + ((i * 47) % 220))).toFixed(0),
  size: 14 + ((i * 7) % 15),
  rest: 6 + ((i * 29) % 84),
}));

export function RsvpModal({
  data,
  locale,
  onClose,
  onSaved,
  onPass,
  onContact,
}: {
  data: GuestData;
  locale: Locale;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onPass: () => void;
  onContact: () => void;
}) {
  const c = copy[locale],
    en = locale === "en",
    [step, setStep] = useState<Step>("plans"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [missing, setMissing] = useState<string[]>([]),
    body = useRef<HTMLDivElement>(null);
  const blossom = weddingBotanical(data.wedding.settings) === "cherry-blossom";
  const events = useMemo(
    () => data.events.filter((e) => e.rsvp_required),
    [data.events],
  );
  const eventTitle = (id: string) => {
    const event = data.events.find((e) => e.id === id);
    return event
      ? locale === "es" && event.title_es
        ? event.title_es
        : event.title
      : "";
  };
  const key = "vow-rsvp-" + data.token;
  const initial: Response[] = useMemo(
    () =>
      data.guests.flatMap((g) =>
        events.map((e) => {
          const saved = data.responses.find(
            (r) => r.guest_id === g.id && r.event_id === e.id,
          );
          const savedMeal =
            saved?.meal ||
            data.responses.find((r) => r.guest_id === g.id && r.meal)?.meal;
          return {
            guest_id: g.id,
            event_id: e.id,
            attending: saved?.attending ?? true,
            meal: savedMeal || (g.is_child ? RSVP_KIDS_MEAL.value : ""),
            dietary: saved?.dietary || g.dietary || "",
            answers: saved?.answers || {},
          };
        }),
      ),
    [data.guests, events, data.responses],
  );
  const [responses, setResponses] = useState<Response[]>(initial);
  const [contacts, setContacts] = useState<WeddingUpdatesContact[]>(() =>
    data.guests.map((g) => ({
      guest_id: g.id,
      email: g.email || "",
      phone: g.phone || "",
      consent: g.consent,
    })),
  );
  useEffect(() => {
    try {
      const draft = sessionStorage.getItem(key);
      if (draft) {
        const parsed = JSON.parse(draft);
        if (
          Array.isArray(parsed) &&
          parsed.length === initial.length &&
          initial.every((expected) =>
            parsed.some(
              (r) =>
                r.guest_id === expected.guest_id &&
                r.event_id === expected.event_id &&
                typeof r.attending === "boolean" &&
                typeof r.meal === "string" &&
                typeof r.dietary === "string" &&
                r.answers &&
                typeof r.answers === "object",
            ),
          )
        )
          setResponses(
            initial.map((expected) =>
              parsed.find(
                (r) =>
                  r.guest_id === expected.guest_id &&
                  r.event_id === expected.event_id,
              ),
            ),
          );
      }
    } catch {}
  }, [key, initial]);
  useEffect(() => {
    // Each chapter starts at its top, like turning a page.
    const dialog = body.current?.closest("dialog");
    dialog?.scrollTo({ top: 0 });
  }, [step]);

  const patchWhere = (
    match: (r: Response) => boolean,
    patch: (r: Response) => Partial<Response>,
  ) => {
    setResponses((prev) => {
      const next = prev.map((r) => (match(r) ? { ...r, ...patch(r) } : r));
      try {
        sessionStorage.setItem(key, JSON.stringify(next));
      } catch {}
      return next;
    });
  };
  const responseFor = (guestId: string, eventId: string) =>
    responses.find((r) => r.guest_id === guestId && r.event_id === eventId);
  const guestResponses = (guestId: string) =>
    responses.filter((r) => r.guest_id === guestId);
  const guestComing = (guestId: string) =>
    guestResponses(guestId).some((r) => r.attending);
  const guestMeal = (guestId: string) =>
    guestResponses(guestId).find((r) => r.meal)?.meal || "";
  const guestDietary = (guestId: string) =>
    guestResponses(guestId).find((r) => r.dietary)?.dietary || "";
  const guestName = (guest: Guest) =>
    guestResponses(guest.id).find((r) => r.name)?.name ||
    (guest.is_plus_one && isPlaceholderGuestName(guest.name) ? "" : guest.name);
  const displayName = (guest: Guest) =>
    guestName(guest) || (en ? "Your plus-one" : "Tu acompañante");

  const anyoneComing = responses.some((r) => r.attending);
  const everyoneEverything = responses.every((r) => r.attending);
  const nobody = responses.every((r) => !r.attending);
  const comingGuests = data.guests.filter((g) => guestComing(g.id));

  const questionUpdate = (
    guestId: string,
    questionId: string,
    value: string,
    household = false,
  ) =>
    patchWhere(
      (r) => household || r.guest_id === guestId,
      (r) => ({ answers: { ...r.answers, [questionId]: value } }),
    );

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      await api("/api/guest/rsvp?token=" + data.token, "POST", {
        responses: responses.map((r) => {
          const guest = data.guests.find((g) => g.id === r.guest_id);
          const name = guest?.is_plus_one ? guestName(guest) : "";
          return name ? { ...r, name } : { ...r, name: undefined };
        }),
        contacts,
      });
      try {
        sessionStorage.removeItem(key);
      } catch {}
      await onSaved();
      setStep("done");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const titles: Record<Step, string> = {
    plans: c.rsvp,
    table: en ? "At the table" : "En la mesa",
    touches: en ? "The last little details" : "Los últimos detalles",
    done: c.saved,
  };
  const chapters: { id: Step; label: string }[] = [
    { id: "plans", label: en ? "Who’s coming" : "Quién viene" },
    { id: "table", label: en ? "At the table" : "En la mesa" },
    { id: "touches", label: en ? "Last touches" : "Detalles" },
  ];
  const chapterIndex = chapters.findIndex((ch) => ch.id === step);

  const next = () => {
    setError("");
    if (step === "plans") {
      setStep(anyoneComing ? "table" : "touches");
      return;
    }
    if (step === "table") {
      const gaps = comingGuests
        .filter(
          (g) => !guestMeal(g.id) || (g.is_plus_one && !guestName(g).trim()),
        )
        .map((g) => g.id);
      setMissing(gaps);
      if (gaps.length) {
        body.current
          ?.querySelector(`[data-guest="${gaps[0]}"]`)
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      setStep("touches");
      return;
    }
    void save();
  };

  return (
    <Modal
      title={titles[step]}
      onClose={onClose}
      wide
      className={
        "guest-paper-dialog reply-dialog rsvp3-dialog" +
        (step === "done" ? " rsvp3-dialog-done" : "")
      }
    >
      <div className="rsvp3" ref={body}>
        {step === "done" ? (
          renderCelebration()
        ) : (
          <form
            noValidate={step === "table"}
            onSubmit={(e) => {
              e.preventDefault();
              next();
            }}
          >
            <header className="rsvp3-intro">
              <p className="rsvp3-couple">{data.wedding.names}</p>
              <ol className="rsvp3-chapters">
                {chapters.map((ch, i) => (
                  <li
                    key={ch.id}
                    className={
                      i === chapterIndex
                        ? "is-current"
                        : i < chapterIndex
                          ? "is-done"
                          : ""
                    }
                    aria-current={i === chapterIndex ? "step" : undefined}
                  >
                    <span className="rsvp3-bud" aria-hidden="true">
                      <svg viewBox="0 0 32 42" focusable="false">
                        <path d="M17 39C7 30 1 22 3 12 4 4 13 1 18 6L21 10 25 6C33 12 28 27 17 39Z" />
                      </svg>
                    </span>
                    {ch.label}
                  </li>
                ))}
              </ol>
            </header>

            {step === "plans" && renderPlans()}
            {step === "table" && renderTable()}
            {step === "touches" && renderTouches()}

            {data.preview && step === "touches" && (
              <Notice>
                {en
                  ? "This is a read-only preview, so responses can't be saved from here. Send the household its real invitation link to collect an actual RSVP."
                  : "Esta es una vista previa de solo lectura, así que las respuestas no se pueden guardar desde aquí. Envía al hogar su enlace real de invitación para recoger una respuesta real."}
              </Notice>
            )}
            {error && (
              <Notice error>
                {error}{" "}
                {en
                  ? "Nothing was lost, your answers are still filled in."
                  : "No se ha perdido nada: tus respuestas siguen completas."}
              </Notice>
            )}
            <div className="rsvp3-actions">
              {step !== "plans" && (
                <button
                  type="button"
                  className="rsvp3-back"
                  onClick={() =>
                    setStep(
                      step === "touches" && anyoneComing ? "table" : "plans",
                    )
                  }
                >
                  {en ? "Back" : "Volver"}
                </button>
              )}
              <Submit
                pending={busy}
                disabled={!!data.preview && step === "touches"}
              >
                {step === "plans"
                  ? anyoneComing
                    ? en
                      ? "Choose dinner"
                      : "Elegir el menú"
                    : en
                      ? "Almost done"
                      : "Casi listo"
                  : step === "table"
                    ? en
                      ? "Last touches"
                      : "Últimos detalles"
                    : busy
                      ? en
                        ? "Sending with love"
                        : "Enviando con cariño"
                      : anyoneComing
                        ? en
                          ? "Send our reply"
                          : "Enviar respuesta"
                        : en
                          ? "Send our regrets"
                          : "Enviar nuestra respuesta"}
                <Arrow />
              </Submit>
            </div>
            <p className="rsvp3-note">
              {en
                ? "Your answers are kept in this tab until you send them. You can change your reply any time before "
                : "Tus respuestas se guardan en esta pestaña hasta que las envíes. Puedes cambiarlas cuando quieras antes del "}
              {formatDate(data.wedding.rsvp_deadline, locale, {
                day: "numeric",
                month: "long",
              })}
              .
            </p>
          </form>
        )}
      </div>
    </Modal>
  );

  function renderPlans() {
    return (
      <div className="rsvp3-plans">
        <div
          className="rsvp3-shortcuts"
          role="group"
          aria-label={en ? "Reply for everyone" : "Responder por todos"}
        >
          <button
            type="button"
            className={"rsvp3-shortcut" + (everyoneEverything ? " is-on" : "")}
            aria-pressed={everyoneEverything}
            onClick={() =>
              patchWhere(
                () => true,
                () => ({ attending: true }),
              )
            }
          >
            <strong>
              {data.guests.length > 1
                ? en
                  ? "We’ll all be there"
                  : "Allí estaremos todos"
                : en
                  ? "I’ll be there"
                  : "Allí estaré"}
            </strong>
            <span>
              {en
                ? `Every event, ${data.guests.length > 1 ? "everyone" : "joyfully"}`
                : "Todos los eventos, con alegría"}
            </span>
          </button>
          <button
            type="button"
            className={"rsvp3-shortcut regret" + (nobody ? " is-on" : "")}
            aria-pressed={nobody}
            onClick={() =>
              patchWhere(
                () => true,
                () => ({ attending: false }),
              )
            }
          >
            <strong>
              {data.guests.length > 1
                ? en
                  ? "We can’t make it"
                  : "No podremos ir"
                : en
                  ? "I can’t make it"
                  : "No podré ir"}
            </strong>
            <span>
              {en ? "With love, from afar" : "Con cariño, desde lejos"}
            </span>
          </button>
        </div>
        <p className="rsvp3-hint">
          {en
            ? "Or tap a name to change it, event by event."
            : "O toca un nombre para cambiarlo, evento a evento."}
        </p>
        <div className="rsvp3-events">
          {events.map((event, i) => {
            const coming = data.guests.filter(
              (g) => responseFor(g.id, event.id)?.attending,
            ).length;
            return (
              <section
                className={"rsvp3-event" + (coming ? "" : " is-quiet")}
                key={event.id}
                style={{ "--i": i } as CSSProperties}
                aria-labelledby={"rsvp3-event-" + event.id}
              >
                <div className="rsvp3-event-head">
                  <div className="rsvp3-event-date" aria-hidden="true">
                    <span>
                      {formatDate(event.starts_at, locale, {
                        weekday: "short",
                        timeZone: event.timezone,
                      })}
                    </span>
                    <b>
                      {formatDate(event.starts_at, locale, {
                        day: "numeric",
                        timeZone: event.timezone,
                      })}
                    </b>
                    <span>
                      {formatDate(event.starts_at, locale, {
                        month: "short",
                        timeZone: event.timezone,
                      })}
                    </span>
                  </div>
                  <div>
                    <h3 id={"rsvp3-event-" + event.id}>
                      {eventTitle(event.id)}
                    </h3>
                    <p>
                      <span className="sr-only">
                        {formatDate(event.starts_at, locale, {
                          weekday: "long",
                          day: "numeric",
                          month: "long",
                          timeZone: event.timezone,
                        })}
                        ,{" "}
                      </span>
                      {eventTime(event.starts_at, event.timezone, locale)}
                      {event.venue ? " · " + event.venue : ""}
                    </p>
                  </div>
                </div>
                <div className="rsvp3-people">
                  {data.guests.map((g) => {
                    const yes = !!responseFor(g.id, event.id)?.attending;
                    return (
                      <button
                        type="button"
                        key={g.id}
                        className={"rsvp3-person" + (yes ? " is-yes" : "")}
                        aria-pressed={yes}
                        aria-label={
                          displayName(g) +
                          (en ? ", coming to " : ", asistirá a ") +
                          eventTitle(event.id)
                        }
                        onClick={() =>
                          patchWhere(
                            (r) =>
                              r.guest_id === g.id && r.event_id === event.id,
                            (r) => ({ attending: !r.attending }),
                          )
                        }
                      >
                        <span className="rsvp3-avatar" aria-hidden="true">
                          {yes ? (
                            <CheckIcon size={16} weight="bold" />
                          ) : (
                            initials(displayName(g)) || "+"
                          )}
                        </span>
                        <span className="rsvp3-person-text">
                          <strong>{firstName(displayName(g))}</strong>
                          <small aria-hidden="true">
                            {yes
                              ? en
                                ? "Coming"
                                : "Asistirá"
                              : en
                                ? "Not this time"
                                : "Esta vez no"}
                          </small>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    );
  }

  function renderTable() {
    return (
      <div className="rsvp3-table">
        <p className="rsvp3-lede">
          {en
            ? "Dinner is served at the wedding. Choose a plate for each guest, and tell us anything the kitchen should know."
            : "La cena se sirve en la boda. Elige un plato para cada invitado y cuéntanos lo que la cocina deba saber."}
        </p>
        {comingGuests.map((g, gi) => {
          const meal = guestMeal(g.id);
          const dietary = splitDietary(guestDietary(g.id));
          const isMissing = missing.includes(g.id);
          const menu = g.is_child ? [RSVP_KIDS_MEAL, ...RSVP_MENU] : RSVP_MENU;
          const setDietary = (tags: string[], note: string) =>
            patchWhere(
              (r) => r.guest_id === g.id,
              () => ({ dietary: joinDietary(tags, note) }),
            );
          const previous = comingGuests[gi - 1];
          return (
            <section
              key={g.id}
              data-guest={g.id}
              className={"rsvp3-place" + (isMissing ? " is-missing" : "")}
              aria-labelledby={"rsvp3-place-" + g.id}
            >
              <header className="rsvp3-place-head">
                <span className="rsvp3-avatar large" aria-hidden="true">
                  {initials(displayName(g)) || "+"}
                </span>
                <div>
                  <h3 id={"rsvp3-place-" + g.id}>
                    {en
                      ? `${firstName(displayName(g))}’s plate`
                      : `El plato de ${firstName(displayName(g))}`}
                  </h3>
                  {guestRoleTag(g, locale) && (
                    <span className="rsvp3-tag">{guestRoleTag(g, locale)}</span>
                  )}
                </div>
                {previous && guestMeal(previous.id) && (
                  <button
                    type="button"
                    className="rsvp3-same"
                    onClick={() => {
                      const prevMeal = guestMeal(previous.id);
                      patchWhere(
                        (r) => r.guest_id === g.id,
                        () => ({
                          meal: prevMeal,
                          dietary: guestDietary(previous.id),
                        }),
                      );
                      setMissing((m) => m.filter((id) => id !== g.id));
                    }}
                  >
                    {en
                      ? `Same as ${firstName(displayName(previous))}`
                      : `Igual que ${firstName(displayName(previous))}`}
                  </button>
                )}
              </header>
              {g.is_plus_one && (
                <Field label={en ? "Their name" : "Su nombre"}>
                  <input
                    required
                    autoComplete="off"
                    maxLength={150}
                    value={guestName(g)}
                    placeholder={
                      en ? "First and last name" : "Nombre y apellido"
                    }
                    onChange={(e) =>
                      patchWhere(
                        (r) => r.guest_id === g.id,
                        () => ({ name: e.target.value }),
                      )
                    }
                  />
                </Field>
              )}
              <fieldset className="rsvp3-menu">
                <legend>
                  {c.meal}
                  {isMissing && (
                    <span className="rsvp3-missing" role="alert">
                      {g.is_plus_one && !guestName(g).trim()
                        ? en
                          ? "Add their name and a plate"
                          : "Añade su nombre y un plato"
                        : en
                          ? "Choose a plate"
                          : "Elige un plato"}
                    </span>
                  )}
                </legend>
                <div className="rsvp3-dishes">
                  {menu.map((dish) => {
                    const selected = meal === dish.value;
                    return (
                      <label
                        key={dish.value}
                        className={
                          "rsvp3-dish" + (selected ? " is-chosen" : "")
                        }
                      >
                        <input
                          type="radio"
                          name={"meal-" + g.id}
                          value={dish.value}
                          checked={selected}
                          onChange={() => {
                            patchWhere(
                              (r) => r.guest_id === g.id,
                              () => ({ meal: dish.value }),
                            );
                            setMissing((m) => m.filter((id) => id !== g.id));
                          }}
                        />
                        <span className="rsvp3-dish-name">
                          {dish.name[locale]}
                          {dish.mark && (
                            <abbr
                              title={
                                dish.mark === "V"
                                  ? en
                                    ? "Vegetarian"
                                    : "Vegetariano"
                                  : en
                                    ? "Vegan"
                                    : "Vegano"
                              }
                            >
                              {dish.mark}
                            </abbr>
                          )}
                        </span>
                        <span className="rsvp3-dish-desc">
                          {dish.description[locale]}
                        </span>
                        <span className="rsvp3-dish-seal" aria-hidden="true">
                          <CheckIcon size={15} weight="bold" />
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              <fieldset className="rsvp3-diet">
                <legend>{c.dietary}</legend>
                <div className="rsvp3-chips">
                  {DIETARY.map((d) => {
                    const on = dietary.tags.includes(d.value);
                    return (
                      <label
                        key={d.value}
                        className={"rsvp3-chip" + (on ? " is-on" : "")}
                      >
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={() =>
                            setDietary(
                              on
                                ? dietary.tags.filter((t) => t !== d.value)
                                : [...dietary.tags, d.value],
                              dietary.note,
                            )
                          }
                        />
                        {en ? d.value : d.es}
                      </label>
                    );
                  })}
                </div>
                <Field label={en ? "Anything else" : "Algo más"}>
                  <input
                    maxLength={600}
                    value={dietary.note}
                    placeholder={
                      en
                        ? "Severity of an allergy, a high chair, no cilantro…"
                        : "Gravedad de una alergia, una trona, sin cilantro…"
                    }
                    onChange={(e) => setDietary(dietary.tags, e.target.value)}
                  />
                </Field>
              </fieldset>
            </section>
          );
        })}
        {data.guests.length > comingGuests.length && (
          <p className="rsvp3-absent">
            {data.guests
              .filter((g) => !guestComing(g.id))
              .map((g) => firstName(displayName(g)))
              .join(" & ")}{" "}
            {en
              ? "will be missed. No plate needed."
              : "os echaremos de menos. No hace falta plato."}
          </p>
        )}
      </div>
    );
  }

  function renderTouches() {
    return (
      <div className="rsvp3-touches">
        <section className="rsvp3-glance" aria-labelledby="rsvp3-glance-title">
          <h3 id="rsvp3-glance-title">
            {en ? "Your reply, at a glance" : "Tu respuesta, en resumen"}
          </h3>
          <ul>
            {data.guests.map((g) => {
              const coming = guestComing(g.id);
              return (
                <li key={g.id} className={coming ? "" : "is-regret"}>
                  <span className="rsvp3-avatar" aria-hidden="true">
                    {initials(displayName(g)) || "+"}
                  </span>
                  <div>
                    <strong>{displayName(g)}</strong>
                    <span>
                      {coming
                        ? events
                            .filter((e) => responseFor(g.id, e.id)?.attending)
                            .map((e) => eventTitle(e.id))
                            .join(" · ")
                        : en
                          ? "Sending regrets"
                          : "No podrá asistir"}
                    </span>
                    {coming && guestMeal(g.id) && (
                      <em>{mealLabel(guestMeal(g.id), locale)}</em>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            className="rsvp3-edit"
            onClick={() => setStep("plans")}
          >
            <PencilSimpleLineIcon size={17} aria-hidden="true" />
            {en ? "Change something" : "Cambiar algo"}
          </button>
        </section>

        {data.questions.map((q) => {
          const targets =
            q.scope === "household" ? [data.guests[0]] : data.guests;
          return targets.map((g) => {
            const relevant = responses.filter(
              (r) => q.scope === "household" || r.guest_id === g.id,
            );
            if (
              q.condition === "attending" &&
              !relevant.some((r) => r.attending)
            )
              return null;
            const value = relevant[0]?.answers[q.id] || "";
            const label =
              (q.scope === "person" ? firstName(displayName(g)) + " · " : "") +
              (locale === "es" && q.label_es ? q.label_es : q.label);
            const set = (v: string) =>
              questionUpdate(g.id, q.id, v, q.scope === "household");
            if (q.type === "select" || q.type === "yes-no") {
              const options = q.type === "yes-no" ? ["Yes", "No"] : q.options;
              return (
                <fieldset className="rsvp3-question" key={q.id + g.id}>
                  <legend>
                    {label}
                    {!q.required && (
                      <span className="rsvp3-optional">
                        {en ? "Optional" : "Opcional"}
                      </span>
                    )}
                  </legend>
                  <div className="rsvp3-chips">
                    {options.map((o, oi) => (
                      <label
                        key={o}
                        className={"rsvp3-chip" + (value === o ? " is-on" : "")}
                      >
                        <input
                          type="radio"
                          name={q.id + g.id}
                          required={q.required && oi === 0}
                          checked={value === o}
                          onChange={() => set(o)}
                        />
                        {q.type === "yes-no" && !en
                          ? o === "Yes"
                            ? "Sí"
                            : "No"
                          : o}
                      </label>
                    ))}
                  </div>
                </fieldset>
              );
            }
            return (
              <Field label={label} key={q.id + g.id}>
                <input
                  required={q.required}
                  type={q.type === "number" ? "number" : "text"}
                  value={value}
                  onChange={(e) => set(e.target.value)}
                />
              </Field>
            );
          });
        })}

        <section
          className="rsvp3-updates wedding-updates-choice"
          aria-labelledby="wedding-updates-title"
        >
          <h3 id="wedding-updates-title">
            {en ? "Stay in the loop" : "Recibe las novedades"}
            <span className="rsvp3-optional">
              {en ? "Optional" : "Opcional"}
            </span>
          </h3>
          <p>
            {en
              ? "Reminders and any change of plan, sent only by your hosts. Choose for yourself, or for someone who asked you to manage their reply."
              : "Recordatorios y cambios de planes, enviados solo por tus anfitriones. Elige por ti o por alguien que te haya pedido gestionar su respuesta."}
          </p>
          {contacts.map((contact) => {
            const guest = data.guests.find((g) => g.id === contact.guest_id)!;
            return (
              <WeddingUpdatesFields
                key={contact.guest_id}
                value={contact}
                name={displayName(guest)}
                locale={locale}
                onChange={(patch) =>
                  setContacts((previous) =>
                    previous.map((item) =>
                      item.guest_id === contact.guest_id
                        ? { ...item, ...patch }
                        : item,
                    ),
                  )
                }
              />
            );
          })}
        </section>
        {!anyoneComing && (
          <p className="rsvp3-absent">
            {en
              ? "We’ll miss you. Thank you for letting us know."
              : "Te echaremos de menos. Gracias por avisarnos."}
          </p>
        )}
      </div>
    );
  }

  function renderCelebration() {
    const wedding =
      events.find((e) => /wedding|boda/i.test(e.title)) || events[0];
    const names = (comingGuests.length ? comingGuests : data.guests).map((g) =>
      firstName(displayName(g)),
    );
    const nameList =
      names.length > 1
        ? names.slice(0, -1).join(", ") +
          (en ? " & " : " y ") +
          names[names.length - 1]
        : names[0];
    const consenting = contacts.filter((item) => item.consent);
    return (
      <div
        className={
          "rsvp3-done " + (anyoneComing ? "is-accepted" : "is-declined")
        }
      >
        <div
          className={"rsvp3-petals" + (blossom ? " is-blossom" : "")}
          aria-hidden="true"
        >
          {PETALS.slice(0, anyoneComing ? PETALS.length : 6).map((p, i) => (
            <svg
              key={i}
              viewBox="0 0 32 42"
              focusable="false"
              style={
                {
                  "--x": p.x + "%",
                  "--d": p.delay + "s",
                  "--drift": p.drift + "px",
                  "--spin": p.spin + "deg",
                  "--s": p.size + "px",
                  "--rest": p.rest + "%",
                } as CSSProperties
              }
            >
              <path
                className="blossom-petal"
                d="M17 39C7 30 1 22 3 12 4 4 13 1 18 6L21 10 25 6C33 12 28 27 17 39Z"
              />
            </svg>
          ))}
        </div>
        <div className="rsvp3-done-mark" aria-hidden="true">
          {blossom ? (
            <CherryBlossomMark className="rsvp3-done-blossom" />
          ) : (
            <span className="rsvp3-done-seal">
              <CheckIcon size={30} weight="bold" />
            </span>
          )}
        </div>
        <p className="rsvp3-done-kicker" role="status">
          {en
            ? "Your reply is with the couple"
            : "Tu respuesta ya está con la pareja"}
        </p>
        <h3 className="rsvp3-done-title">
          {anyoneComing
            ? en
              ? `${nameList}, we’ll see you there.`
              : `${nameList}, nos vemos allí.`
            : en
              ? `Thank you, ${nameList}.`
              : `Gracias, ${nameList}.`}
        </h3>
        <p className="rsvp3-done-line">
          {anyoneComing
            ? wedding
              ? (en ? "Counting down to " : "Contando los días hasta el ") +
                formatDate(wedding.starts_at, locale, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  timeZone: wedding.timezone,
                }) +
                "."
              : c.savedDesc
            : en
              ? "You’ll be missed. Your note has been shared with the couple, with love."
              : "Te echaremos de menos. Hemos compartido tu respuesta con la pareja, con cariño."}
        </p>

        <div className="rsvp3-keepsake">
          <div className="rsvp3-keepsake-head">
            <span>{data.wedding.names}</span>
            <span>{data.wedding.location}</span>
          </div>
          <ul>
            {data.guests.map((g) => {
              const coming = guestComing(g.id);
              return (
                <li key={g.id} className={coming ? "" : "is-regret"}>
                  <strong>{displayName(g)}</strong>
                  <span className="rsvp3-keepsake-events">
                    {events.map((e) => {
                      const yes = !!responseFor(g.id, e.id)?.attending;
                      return (
                        <span key={e.id} className={yes ? "is-yes" : ""}>
                          {eventTitle(e.id)}
                          <span className="sr-only">
                            {yes
                              ? en
                                ? " (attending)"
                                : " (asiste)"
                              : en
                                ? " (not attending)"
                                : " (no asiste)"}
                          </span>
                        </span>
                      );
                    })}
                  </span>
                  {coming && guestMeal(g.id) && (
                    <em>{mealLabel(guestMeal(g.id), locale)}</em>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        <div className="rsvp3-done-actions">
          {anyoneComing && (
            <a
              className="button primary"
              href={"/api/guest/calendar?token=" + data.token}
            >
              <CalendarPlusIcon size={20} aria-hidden="true" />
              {c.calendar}
            </a>
          )}
          <button className="button rsvp3-pass" onClick={onPass}>
            {c.pass}
            <Arrow />
          </button>
          <button
            className="rsvp3-change"
            onClick={() => {
              setError("");
              setStep("plans");
            }}
          >
            <PencilSimpleLineIcon size={18} aria-hidden="true" />
            {en ? "Change our reply" : "Cambiar nuestra respuesta"}
          </button>
        </div>
        <p className="rsvp3-done-updates">
          {consenting.length
            ? en
              ? `Wedding updates on for ${consenting
                  .map((item) =>
                    displayName(
                      data.guests.find((g) => g.id === item.guest_id)!,
                    ),
                  )
                  .join(", ")}.`
              : "Tus preferencias de novedades están guardadas."
            : en
              ? "Wedding updates are off. News will always appear on this invitation."
              : "Las novedades están desactivadas. Las noticias aparecerán en esta invitación."}{" "}
          <button className="text-link" onClick={onContact}>
            {c.contact}
          </button>
        </p>
        <button className="text-link rsvp3-close" onClick={onClose}>
          {c.close}
        </button>
      </div>
    );
  }
}
