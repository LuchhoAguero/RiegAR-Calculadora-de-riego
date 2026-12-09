import test from "node:test";
import assert from "node:assert/strict";
import { buildFarmCsv, orderReportTasks } from "../src/utils/farmReport.js";

test("task reports order scheduled dates across statuses and keep undated tasks last", () => {
  const tasks = [
    { id: 1, estado: "pendiente", programadaEn: "2026-12-12T12:00:00.000Z" },
    { id: 2, estado: "pendiente", programadaEn: null },
    { id: 3, estado: "completada", programadaEn: "2026-12-10T12:00:00.000Z" },
    { id: 4, estado: "completada", programadaEn: null },
    { id: 5, estado: "pendiente", programadaEn: "2026-12-12T12:00:00.000Z" },
  ];
  assert.deepEqual(orderReportTasks(tasks).map(task => task.id), [3, 1, 5, 2, 4]);
  assert.deepEqual(tasks.map(task => task.id), [1, 2, 3, 4, 5]);
});

test("farm CSV exports accents and treats spreadsheet formulas as literal text", () => {
  const rows = [["Cuartel Ñ", "  =SUMA(1)", "\tNota"], ["Lote \"sur\"; 2", -10, null], ["@SUM(B2)", "+123", "-ABC"]];
  const output = buildFarmCsv([{ title: "Riegos", headers: ["Sector", "Detalle", "Referencia"], rows }]);
  assert.equal(output.charCodeAt(0), 0xfeff);
  assert.match(output, /"Cuartel Ñ";"'  =SUMA\(1\)";"'\tNota"/);
  assert.match(output, /"Lote ""sur""; 2";"-10";""/);
  assert.match(output, /"'@SUM\(B2\)";"'\+123";"'-ABC"/);
});
