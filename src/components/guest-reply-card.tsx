"use client";
import WeddingPhoto from "./wedding-photo";

import { CheckIcon, EnvelopeSimpleIcon } from "@phosphor-icons/react";
import type { GuestData } from "@/lib/types";
import { formatDate } from "@/lib/worlds";
import GuestCrest from "./guest-crest";
import { Arrow } from "./ui";
import { weddingIdentity } from "@/lib/identity";
import { weddingBotanical } from "@/lib/wedding-design";
import { CherryBlossomMark } from "./guest-botanical";
import { mealLabel } from "./guest/rsvp-modal";

export default function GuestReplyCard({
  data,
  locale,
  onReply,
}: {
  data: GuestData;
  locale: "en" | "es";
  onReply: () => void;
}) {
  const replied = data.responses.length > 0;
  const replyEvents = data.events.filter((event) => event.rsvp_required);
  const ledger = data.guests.map((guest) => {
    const mine = data.responses.filter((r) => r.guest_id === guest.id);
    const coming = mine.filter((r) => r.attending);
    return {
      guest,
      coming: coming.length,
      meal: coming.find((r) => r.meal)?.meal || "",
    };
  });
  const names = data.guests
    .map((guest) => guest.name.split(" ")[0])
    .join(" & ");
  return (
    <section
      className="rsvp-scene reply-scene"
      id="rsvp"
      aria-labelledby="reply-title"
    >
      <div className="reply-tabletop" aria-hidden="true">
        <WeddingPhoto placement="details" alt="" loading="lazy" />
      </div>
      <div className="reply-presentation">
        <div className="reply-envelope" aria-hidden="true" />
        <div className="rsvp-stationery reply-suite">
          <div className="reply-cover">
            {weddingBotanical(data.wedding.settings) === "cherry-blossom" && (
              <CherryBlossomMark className="reply-blossom" budding={!replied} />
            )}
            <GuestCrest
              monogram={weddingIdentity(data.wedding.settings).monogram}
              names={data.wedding.names}
              world={data.wedding.world}
              size={80}
            />
            <span className="reply-cover-title">R.S.V.P.</span>
            <div className="reply-hosts">
              <span>
                {locale === "en"
                  ? "With love, from"
                  : "Con todo nuestro cariño"}
              </span>
              <strong>{data.wedding.names}</strong>
            </div>
          </div>
          <div className="reply-letter">
            <div className="reply-addressee">
              <EnvelopeSimpleIcon size={20} aria-hidden="true" />
              <span>
                {locale === "en" ? "A little reply from" : "Una respuesta de"}
              </span>
            </div>
            <p className="reply-guest-names">{names}</p>
            <h2 id="reply-title">
              {replied
                ? locale === "en"
                  ? "Your reply is with us."
                  : "Tenemos tu respuesta."
                : locale === "en"
                  ? "Will you join us?"
                  : "¿Nos acompañas?"}
            </h2>
            {replied ? (
              <ul className="reply-ledger">
                {ledger.map(({ guest, coming, meal }) => (
                  <li
                    key={guest.id}
                    className={coming ? "is-coming" : "is-regret"}
                  >
                    <span className="reply-ledger-mark" aria-hidden="true">
                      {coming ? <CheckIcon size={14} weight="bold" /> : null}
                    </span>
                    <strong>{guest.name}</strong>
                    <span>
                      {coming
                        ? locale === "en"
                          ? coming === replyEvents.length
                            ? replyEvents.length > 1
                              ? "Coming to everything"
                              : "Coming"
                            : `Coming to ${coming} of ${replyEvents.length}`
                          : coming === replyEvents.length
                            ? "Asistirá a todo"
                            : `Asistirá a ${coming} de ${replyEvents.length}`
                        : locale === "en"
                          ? "Sending regrets"
                          : "No podrá asistir"}
                      {coming > 0 && meal ? " · " : ""}
                      {coming > 0 && meal && <em>{mealLabel(meal, locale)}</em>}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="reply-deadline">
              <span>
                {replied
                  ? locale === "en"
                    ? "Plans change. You can update this until"
                    : "Los planes cambian. Puedes actualizarla hasta el"
                  : locale === "en"
                    ? "Kindly reply by"
                    : "Confirma antes del"}
              </span>
              <time dateTime={data.wedding.rsvp_deadline}>
                {formatDate(data.wedding.rsvp_deadline, locale, {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </time>
            </div>
            <button className="guest-button reply-action" onClick={onReply}>
              <span>
                {replied
                  ? locale === "en"
                    ? "Change our reply"
                    : "Cambiar nuestra respuesta"
                  : locale === "en"
                    ? "Reply for the household"
                    : "Responder por la familia"}
              </span>
              <Arrow diagonal size={22} />
            </button>
            {!replied && (
              <p className="reply-footnote">
                {locale === "en"
                  ? "Everyone in one reply: each event, a dinner choice from the menu, and any allergies. About two minutes."
                  : "Todos en una respuesta: cada evento, el plato del menú y cualquier alergia. Unos dos minutos."}
              </p>
            )}
          </div>
        </div>
      </div>
      <div className="reply-bottom-note">
        <span>
          {locale === "en"
            ? "We can’t wait to hear from you."
            : "Nos hará ilusión saber de ti."}
        </span>
        <span>{data.wedding.location}</span>
      </div>
    </section>
  );
}
