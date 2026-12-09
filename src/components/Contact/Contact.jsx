import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FiArrowRight, FiMail, FiMapPin, FiMessageSquare, FiPhone, FiSend } from "react-icons/fi";
import { sendContactMessage } from "../../services/apiService.js";
import { IRRIGATION_MODULE_PATH } from "../../utils/irrigationAvailability.js";
import PageFrame from "../PageFrame/PageFrame.jsx";
import frame from "../PageFrame/PageFrame.module.scss";
import s from "./Contact.module.scss";

const emptyMessage = { name: "", email: "", message: "" };
const channels = [
  { Icon: FiMail, label: "Correo electrónico", text: "info@riegar.com.ar", href: "mailto:info@riegar.com.ar" },
  { Icon: FiPhone, label: "Teléfono", text: "+54 263 4621194", href: "tel:+542634621194" },
  { Icon: FiMapPin, label: "Ubicación", text: "Mendoza, Argentina" },
];

function ContactForm() {
  const [formData, setFormData] = useState(emptyMessage);
  const [status, setStatus] = useState("idle");
  const pending = useRef(false);
  const loading = status === "loading";

  function change(event) {
    const { name, value } = event.target;
    setFormData(previous => ({ ...previous, [name]: value }));
    if (status === "incomplete" || status === "success") setStatus("idle");
  }

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    const { name, email, message } = formData;
    if (!name.trim() || !message.trim()) {
      setStatus("incomplete");
      return;
    }

    pending.current = true;
    setStatus("loading");
    try {
      await sendContactMessage({ name: name.trim(), email: email.trim(), message: message.trim() });
      setFormData(emptyMessage);
      setStatus("success");
    } catch (error) {
      setStatus(error.code === "STAGING_CONTACT_DISABLED" ? "unavailable" : "error");
    } finally {
      pending.current = false;
    }
  }

  return <section className={frame.card} aria-labelledby="contact-form-title">
    <h2 className={frame.cardHeading} id="contact-form-title">
      <span className={frame.cardIcon}><FiMessageSquare aria-hidden="true" /></span> Envianos un mensaje
    </h2>
    <form className={s.form} onSubmit={submit} aria-busy={loading}>
      <div className={s.fields}>
        <label className={s.field}>Nombre
          <input type="text" name="name" autoComplete="name" maxLength={120} value={formData.name} onChange={change} required readOnly={loading} />
        </label>
        <label className={s.field}>Email
          <input type="email" name="email" autoComplete="email" maxLength={254} value={formData.email} onChange={change} required readOnly={loading} />
        </label>
      </div>
      <label className={s.field}>Mensaje
        <textarea name="message" rows={5} maxLength={4000} value={formData.message} onChange={change} required readOnly={loading} />
      </label>
      <button className={frame.primary} type="submit" disabled={loading}><FiSend aria-hidden="true" /> {loading ? "Enviando…" : "Enviar"}</button>
      <p className={s.feedback} role="status">
        {loading && "Enviando mensaje…"}
        {status === "success" && "Tu mensaje se envió correctamente."}
      </p>
      {status === "incomplete" && <p className={s.error} role="alert">Ingresá tu nombre y el mensaje antes de enviar.</p>}
      {status === "unavailable" && <p className={s.error} role="alert">El formulario está deshabilitado en este entorno. Podés usar el correo o el teléfono.</p>}
      {status === "error" && <p className={s.error} role="alert">No se pudo confirmar el envío. Podés usar los otros canales de contacto.</p>}
    </form>
  </section>;
}

export default function Contact({ showForm }) {
  return <PageFrame title="Contacto" description="Escribinos si tenés consultas sobre RiegAR o ideas para mejorar la plataforma." icon={FiMail}>
    <div className={s.grid}>
      <section className={frame.card} aria-labelledby="contact-channels">
        <h2 id="contact-channels">Canales de contacto</h2>
        <ul className={s.channels}>
          {channels.map(({ Icon, label, text, href }) => (
            <li key={label}>
              <span className={frame.cardIcon}><Icon aria-hidden="true" /></span>
              <div><span className={s.label}>{label}</span>{href ? <a href={href}>{text}</a> : <strong>{text}</strong>}</div>
            </li>
          ))}
        </ul>
      </section>
      {showForm ? <ContactForm /> : <section className={frame.card} aria-labelledby="contact-help">
        <h2 className={frame.cardHeading} id="contact-help">
          <span className={frame.cardIcon}><FiMessageSquare aria-hidden="true" /></span> Ayuda con RiegAR
        </h2>
        <p className={s.note}>Si tu consulta es sobre una simulación, incluí el nombre de la finca y una breve descripción del problema.</p>
        <div className={s.links}>
          <Link className={frame.secondary} to={IRRIGATION_MODULE_PATH}>Ver simulación de riego <FiArrowRight aria-hidden="true" /></Link>
          <Link className={frame.secondary} to="/guia">Consultar la guía de riego <FiArrowRight aria-hidden="true" /></Link>
        </div>
      </section>}
    </div>
  </PageFrame>;
}
