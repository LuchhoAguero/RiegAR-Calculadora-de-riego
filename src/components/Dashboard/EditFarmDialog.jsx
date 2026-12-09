import React, { useEffect, useId, useRef, useState } from "react";
import { updateFinca } from "../../services/apiService.js";
import { farmDraft, farmPayload } from "../../utils/farmProfile.js";
import Modal from "../Modal/Modal.jsx";
import FarmFields from "./FarmFields.jsx";
import s from "./Dashboard.module.scss";

export default function EditFarmDialog({ farm, sessionToken, onClose, onSaved }) {
  const formId = useId();
  const nameInput = useRef(null);
  const inFlight = useRef(false);
  const mounted = useRef(false);
  const [original] = useState(() => farmDraft(farm));
  const [draft, setDraft] = useState(original);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const close = () => { if (!inFlight.current) onClose(); };
  async function save(event) {
    event.preventDefault();
    const current = () => mounted.current && localStorage.getItem("token") === sessionToken;
    if (inFlight.current || !current()) return;

    inFlight.current = true;
    setPending(true);
    setError(null);
    try {
      const values = farmPayload(draft, original);
      await updateFinca(farm.id, values);
      if (current()) onSaved(values);
    } catch (err) {
      if (current()) setError(err.message);
    } finally {
      inFlight.current = false;
      if (current()) setPending(false);
    }
  }

  return (
    <Modal isOpen onClose={close} title="Editar finca" type="edit" wide initialFocusRef={nameInput}
      footer={<>
        {error && <p className={s.modalError} role="alert">{error}</p>}
        <button type="button" className={s.btnCancel} disabled={pending} onClick={close}>Cancelar</button>
        <button type="submit" form={formId} className={s.primary} disabled={pending}>
          {pending ? "Guardando…" : "Guardar Cambios"}
        </button>
      </>}>
      <form id={formId} onSubmit={save} aria-busy={pending}>
        <FarmFields prefix="edit-" nameInput={nameInput} draft={draft}
          onChange={(name, value) => setDraft(previous => ({ ...previous, [name]: value }))} />
      </form>
    </Modal>
  );
}
