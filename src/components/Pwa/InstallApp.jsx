import React, { useEffect, useState } from "react";
import { FiDownload } from "react-icons/fi";
import Modal from "../Modal/Modal.jsx";
import s from "./Pwa.module.scss";

const displayMode = "(display-mode: standalone)";
const isInstalled = () => window.matchMedia(displayMode).matches || navigator.standalone === true;

export default function InstallApp() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installed, setInstalled] = useState(isInstalled);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    if (!import.meta.env.PROD) return;
    const mode = window.matchMedia(displayMode);
    const onPrompt = event => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
      setShowHelp(false);
    };
    const onModeChange = () => setInstalled(isInstalled());
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    mode.addEventListener("change", onModeChange);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      mode.removeEventListener("change", onModeChange);
    };
  }, []);

  async function install() {
    if (!installPrompt) {
      setShowHelp(true);
      return;
    }
    setInstallPrompt(null);
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") setInstalled(true);
    } catch {
      setShowHelp(true);
    }
  }

  if (!import.meta.env.PROD || installed || !window.isSecureContext || !("serviceWorker" in navigator)) return null;

  return <>
    <button className={s.installButton} type="button" onClick={install} aria-haspopup="dialog">
      <FiDownload aria-hidden="true" /> Instalar RiegAR
    </button>
    <Modal isOpen={showHelp} onClose={() => setShowHelp(false)} title="Instalá RiegAR" footer={
      <button className={s.closeHelp} type="button" onClick={() => setShowHelp(false)}>Entendido</button>
    }>
      <ul className={s.instructions}>
        <li><strong>Android</strong> Abrí RiegAR en Chrome. En el menú, buscá <b>Instalar aplicación</b> o <b>Agregar a la pantalla de inicio</b>.</li>
        <li><strong>iPhone</strong> En Safari, abrí <b>Compartir</b> y elegí <b>Agregar a inicio</b>. Activá <b>Abrir como app web</b> si aparece esa opción.</li>
        <li><strong>Computadora</strong> En Chrome o Edge, buscá el ícono de instalación en la barra de direcciones o la opción de instalar en el menú.</li>
      </ul>
    </Modal>
  </>;
}
