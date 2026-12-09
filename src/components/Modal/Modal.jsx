import React, { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { FaCheckCircle, FaExclamationTriangle, FaTimes, FaEdit } from "react-icons/fa";
import s from "./Modal.module.scss";

const statusIcons = { danger: FaExclamationTriangle, success: FaCheckCircle, edit: FaEdit };

export default function Modal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  children,
  footer,
  initialFocusRef,
  wide = false,
  type = "info",
  confirmText,
  cancelText,
}) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement;
    const root = document.getElementById("root");
    const wasInert = root?.inert;
    const previousOverflow = document.body.style.overflow;
    if (root) root.inert = true;
    document.body.style.overflow = "hidden";
    const controls = () => [...dialogRef.current.querySelectorAll(
      'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href], [tabindex="0"]'
    )].filter(element => element.getClientRects().length > 0);
    const focusFirst = () => (controls()[0] || dialogRef.current).focus();
    if (initialFocusRef?.current && dialogRef.current.contains(initialFocusRef.current)) {
      initialFocusRef.current.focus();
    } else {
      focusFirst();
    }
    const keydown = event => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
      }
      if (event.key === "Tab") {
        const items = controls();
        const first = items[0];
        const last = items[items.length - 1];
        if (!first || (event.shiftKey && document.activeElement === first) ||
            (!event.shiftKey && document.activeElement === last)) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      }
    };
    const containFocus = event => {
      if (!dialogRef.current.contains(event.target)) focusFirst();
    };
    document.addEventListener("keydown", keydown);
    document.addEventListener("focusin", containFocus);
    return () => {
      document.removeEventListener("keydown", keydown);
      document.removeEventListener("focusin", containFocus);
      if (root) root.inert = wasInert;
      document.body.style.overflow = previousOverflow;
      if (opener?.isConnected && opener.getClientRects().length) opener.focus();
      else document.querySelector('header button[aria-controls="primary-navigation"]')?.focus();
    };
  }, [isOpen, initialFocusRef]);

  if (!isOpen) return null;

  const isDanger = type === "danger";
  const Icon = statusIcons[type];
  const defaultConfirmText = isDanger ? "Eliminar" : "Aceptar";
  return createPortal(
    <div className={s.overlay}>
      <div ref={dialogRef} tabIndex={-1} className={wide ? `${s.modalCard} ${s.wide}` : s.modalCard}
        role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className={s.heading}>
          <button type="button" className={s.closeBtn} onClick={onClose} aria-label="Cerrar diálogo">
            <FaTimes aria-hidden="true" />
          </button>
          {Icon && <span className={`${s.icon} ${s[type]}`}><Icon aria-hidden="true" /></span>}
          <h3 className={s.title} id={titleId}>{title}</h3>
        </header>

        {(message || children) && (
          <div className={s.body}>
            {message && <p className={s.message}>{message}</p>}
            {children}
          </div>
        )}

        {(footer || !children) && (
          <footer className={s.actions}>
            {footer ?? <>
              {onConfirm && (
                <button type="button" className={s.cancelBtn} onClick={onClose}>{cancelText || "Cancelar"}</button>
              )}
              <button type="button" className={isDanger ? `${s.confirmBtn} ${s.btnDanger}` : s.confirmBtn}
                onClick={() => onConfirm ? onConfirm() : onClose()}>
                {onConfirm ? confirmText || defaultConfirmText : "Entendido"}
              </button>
            </>}
          </footer>
        )}
      </div>
    </div>, document.body
  );
}
