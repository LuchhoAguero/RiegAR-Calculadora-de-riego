import React, { useEffect, useState } from "react";
import { farmRecords } from "../../services/apiService.js";

export default function SectorInput({ fincaId, input, empty = "Toda la finca", feedback, onSelected }) {
  const [view, setView] = useState({ items: [], status: "loading" });
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const items = [];
      let page = 1;
      let response;
      do {
        response = await farmRecords(fincaId, "sectores", page++, { estado: "todos" }, controller.signal);
        items.push(...response.items);
      } while (response.hasMore && !controller.signal.aborted);
      if (!controller.signal.aborted) setView({ items, status: "loaded" });
    }
    load().catch(() => {
      if (!controller.signal.aborted) setView({ items: [], status: "error" });
    });
    return () => controller.abort();
  }, [fincaId]);
  const selected = view.items.find(item => String(item.id) === input.value);
  useEffect(() => { onSelected?.(selected); }, [onSelected, selected]);
  const visible = view.items.filter(item => !item.archivadoEn || String(item.id) === input.value || empty === "Todos los sectores");
  return <label>Sector
    <select {...input}>
      <option value="">{empty}</option>
      {input.value && !visible.some(item => String(item.id) === input.value) && <option value={input.value}>Sector vinculado</option>}
      {visible.map(item => <option key={item.id} value={item.id}>{item.nombre}{item.archivadoEn ? " (archivado)" : ""}</option>)}
    </select>
    {feedback}
    {view.status === "error" && <small>No pudimos consultar los sectores.</small>}
    {view.status === "loading" && <small>Cargando sectores.</small>}
  </label>;
}
