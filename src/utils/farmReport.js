function csvCell(value) {
  const raw = String(value ?? "");
  const dangerous = typeof value === "string" && /^(?:\s*[=+\-@]|[\t\r\n])/.test(raw);
  return '"' + (dangerous ? "'" + raw : raw).replaceAll('"', '""') + '"';
}

export function buildFarmCsv(tables, report) {
  const sections = report ? [{
    title: "Identificación del informe", headers: ["Campo", "Valor"],
    rows: [["Tipo de informe", report.title], ["Finca", report.farm], ["Ubicación", report.location],
      ["Período", report.period], ["Emitido", report.issued]],
  }, ...tables] : tables;
  return "\uFEFF" + sections.map(({ title, headers, rows }) =>
    [[title], headers, ...rows].map(row => row.map(csvCell).join(";")).join("\r\n")).join("\r\n\r\n");
}

export function orderReportTasks(tasks) {
  return [...tasks].sort((a, b) => {
    if (!a.programadaEn || !b.programadaEn) return Number(!a.programadaEn) - Number(!b.programadaEn);
    return a.programadaEn.localeCompare(b.programadaEn);
  });
}
