import test from "node:test";
import assert from "node:assert/strict";
import examples from "../src/fixtures/irrigation-v2-results.json" with { type: "json" };
import { isLocalFieldPreview, LOCAL_API_ORIGIN, LOCAL_FIELD_ORIGIN } from "../src/utils/irrigationAvailability.js";
import { sessionOwnerId } from "../src/context/session.js";
import { FIELD_ACCESS_KEY, clearFieldAccess, enableFieldAccess, readFieldAccess } from "../src/utils/fieldAccess.js";
import { verifiedCreation, verifiedFieldCreation } from "../src/utils/irrigationSubmission.js";
import { taskPayload, wateringPayload } from "../src/utils/farmManagement.js";

// Model only the IndexedDB operations used by the store. Data survives reconnection to the fake database.
function fakeIndexedDb() {
  const stores = new Map();
  const db = {
    close() {},
    createObjectStore(name) { stores.set(name, new Map()); return { createIndex() {} }; },
    transaction(names) {
      const transaction = {
        pending: 0, aborted: false,
        abort() {
          this.aborted = true;
          queueMicrotask(() => this.onabort());
        },
        objectStore(name) {
          assert.ok(names.includes(name));
          const store = stores.get(name);
          function request(fn) {
            const result = {};
            transaction.pending += 1;
            queueMicrotask(() => {
              if (transaction.aborted) return;
              result.result = structuredClone(fn());
              result.onsuccess?.();
              transaction.pending -= 1;
              if (!transaction.pending && !transaction.aborted) transaction.oncomplete();
            });
            return result;
          }
          const storeRecord = record => {
            const key = [record.ownerId, record.id];
            store.set(JSON.stringify(key), structuredClone(record));
            return key;
          };
          return {
            index: () => ({ getAll: ownerId => request(() => [...store.values()].filter(record => record.ownerId === ownerId)) }),
            get: key => request(() => store.get(JSON.stringify(key))),
            put: record => request(() => storeRecord(record)),
            add: record => request(() => storeRecord(record)),
          };
        },
      };
      return transaction;
    },
  };
  return {
    open() {
      const request = { result: db };
      queueMicrotask(() => {
        if (!stores.size) request.onupgradeneeded();
        request.onsuccess();
      });
      return request;
    },
  };
}

test("field drafts survive reopening and completed uploads stay isolated by account", async t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
  Object.defineProperty(globalThis, "indexedDB", { configurable: true, value: fakeIndexedDb() });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "indexedDB", original);
    else delete globalThis.indexedDB;
  });
  const store = await import("../src/utils/fieldStorage.js?first-open");
  const farm = await store.prepareFarm(42, { id: 7, nombre_finca: "Finca norte", unnecessary: "private" });
  const draft = await store.newFieldRecord(42, farm);
  const input = examples[0].snapshot.input;
  for (const [group, fields] of Object.entries(input)) {
    for (const [field, value] of Object.entries(fields)) {
      await store.editFieldRecord(42, draft.id, `${group}.${field}`, String(value));
    }
  }
  const reopened = await import("../src/utils/fieldStorage.js?after-reload");
  const restored = await reopened.listFieldData(42);
  assert.deepEqual(restored.farms, [farm]);
  assert.equal(restored.records[0].values["irrigation.flowLps"], "0.9");
  assert.deepEqual(await reopened.listFieldData(43), { farms: [], records: [] });
  await assert.rejects(() => reopened.queueFieldRecord(43, draft.id));
  await reopened.editFieldDate(42, draft.id, null);
  await assert.rejects(() => reopened.queueFieldRecord(42, draft.id), { fields: { irrigatedAt: "Ingresá una fecha y hora válidas." } });
  const irrigatedAt = "2026-12-07T14:00:00.000Z";
  await reopened.editFieldDate(42, draft.id, irrigatedAt);
  const queued = await reopened.queueFieldRecord(42, draft.id);
  assert.equal(queued.status, "queued");
  assert.deepEqual(queued.payload, input);
  assert.equal(queued.irrigatedAt, irrigatedAt);
  await assert.rejects(() => reopened.editFieldRecord(42, draft.id, "furrow.furrowCount", "19"));
  const snapshot = structuredClone(examples[0].snapshot);
  Object.assign(snapshot.simulation, { id: 19, fincaId: 7, name: null, irrigatedAt });
  assert.equal(verifiedFieldCreation(snapshot, queued), true);
  assert.equal(verifiedFieldCreation(snapshot, { ...queued, farmId: "8" }), false);
  assert.equal(verifiedFieldCreation(snapshot, { ...queued, irrigatedAt: "2026-12-07T15:00:00.000Z" }), false);
  assert.equal(verifiedFieldCreation(snapshot, { ...queued, payload: { ...input, name: "Otro turno" } }), false);
  await reopened.setFieldSyncResult(42, draft.id, { status: "synced", simulationId: snapshot.simulation.id });
  await reopened.setFieldSyncResult(42, draft.id, { status: "rejected" });
  const { farms, records } = await reopened.listFieldData(42);
  assert.equal(records[0].status, "synced");
  assert.equal(records[0].simulationId, 19);
  assert.equal(records[0].irrigatedAt, irrigatedAt);
  assert.ok(!Object.hasOwn(records[0], "payload") && !Object.hasOwn(records[0], "values"));
  const repeat = await reopened.newFieldRecord(42, farms[0], true);
  assert.equal(repeat.values["soil.fieldCapacityPct"], String(input.soil.fieldCapacityPct));
  assert.equal(repeat.values["furrow.lengthM"], String(input.furrow.lengthM));
  assert.equal(repeat.values["irrigation.flowLps"], "");
  assert.equal(repeat.values["crop.etoMmPerDay"], "");
});

test("device access survives JWT expiry, but expires after 24 hours and clears on logout or account change", t => {
  const items = new Map();
  for (const [key, value] of Object.entries({
    localStorage: { getItem: key => items.get(key) ?? null, setItem: (key, value) => items.set(key, value), removeItem: key => items.delete(key) },
    window: new EventTarget(),
  })) {
    const saved = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => { if (saved) Object.defineProperty(globalThis, key, saved); else delete globalThis[key]; });
  }
  const now = Date.now();
  const expiresAt = enableFieldAccess(42, now);
  const raw = items.get(FIELD_ACCESS_KEY);
  assert.equal(expiresAt - now, 86400000);
  assert.deepEqual(readFieldAccess(raw, now + 3600000), { ownerId: 42, expiresAt });
  assert.equal(readFieldAccess(raw, expiresAt), null);
  clearFieldAccess(42);
  assert.equal(items.get(FIELD_ACCESS_KEY), raw);
  clearFieldAccess(43);
  assert.equal(items.has(FIELD_ACCESS_KEY), false);
  enableFieldAccess(43);
  clearFieldAccess();
  assert.equal(items.has(FIELD_ACCESS_KEY), false);
});

test("a quick watering persists through reload, only the owner can read it, and a correction preserves its UUID", async t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
  Object.defineProperty(globalThis, "indexedDB", { configurable: true, value: fakeIndexedDb() });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "indexedDB", original);
    else delete globalThis.indexedDB;
  });
  const field = await import("../src/utils/fieldStorage.js?management-open");
  const farm = await field.prepareFarm(12, { id: 7, nombre_finca: "Los Olivos" });
  const id = crypto.randomUUID();
  const payload = { realizadoEn: "2026-12-07T14:00:00.000Z", sector: "Lote 2", duracionMin: 45.5 };

  await field.queueFieldWatering(12, farm, payload, id);
  const reopened = await import("../src/utils/fieldStorage.js?management-reload");
  const [pending] = (await reopened.listFieldData(12)).records;
  assert.equal(pending.kind, "watering");
  assert.equal(pending.status, "queued");
  assert.deepEqual(pending.payload, { ...payload, registroId: id });
  assert.deepEqual((await reopened.listFieldData(13)).records, []);
  await assert.rejects(() => reopened.queueFieldWatering(12, farm, payload, id, true));

  await reopened.setFieldSyncResult(12, id, { status: "rejected", error: "Revisá la duración." });
  await assert.rejects(() => reopened.queueFieldWatering(13, farm, payload, id, true));
  await reopened.queueFieldWatering(12, farm, { ...payload, duracionMin: 40 }, id, true);
  const [corrected] = (await reopened.listFieldData(12)).records;
  assert.equal(corrected.payload.registroId, id);
  assert.equal(corrected.payload.duracionMin, 40);
  assert.equal(corrected.error, undefined);

  await reopened.setFieldSyncResult(12, id, { status: "synced", wateringId: 35 });
  const [confirmed] = (await reopened.listFieldData(12)).records;
  assert.equal(confirmed.wateringId, 35);
  assert.equal(confirmed.status, "synced");
  assert.equal(confirmed.kind, "watering");
  assert.equal(confirmed.payload, undefined);
  assert.equal(confirmed.simulationId, undefined);
});

test("farm forms normalize comma decimals and distinguish actual and planned dates", () => {
  const fields = { realizadoEn: "2026-12-08T10:30", sector: " Lote 1 ", duracionMin: "90,5", volumenM3: "", observaciones: "" };
  const body = wateringPayload(fields, Date.parse("2026-12-09"));
  assert.equal(body.duracionMin, 90.5);
  assert.equal(body.volumenM3, null);
  assert.equal(body.sector, "Lote 1");
  assert.throws(() => wateringPayload(fields, Date.parse("2026-12-07")));
  assert.throws(() => wateringPayload({ ...fields, duracionMin: "12,3456" }, Date.parse("2026-12-09")));
  assert.equal(taskPayload({ titulo: " Abrir compuerta ", tipo: "general", programadaEn: "", observaciones: "" }).programadaEn, null);
});

test("a linked simulation confirmation must identify the same watering", () => {
  const snapshot = structuredClone(examples[0].snapshot);
  const attempt = { fincaId: "7", payload: snapshot.input, riegoId: 21 };
  snapshot.simulation = { ...snapshot.simulation, id: 19, fincaId: 7, name: null };
  assert.equal(verifiedCreation(snapshot, attempt), false);
  snapshot.simulation.riegoId = 20;
  assert.equal(verifiedCreation(snapshot, attempt), false);
  snapshot.simulation.riegoId = 21;
  assert.equal(verifiedCreation(snapshot, attempt), true);
});

test("local PWA writes require the exact test origin, build mode and opt-in", () => {
  const env = { MODE: "campo-local", PROD: true, DEV: false,
    VITE_RIEGAR_LOCAL_PWA: "true", VITE_RIEGAR_LOCAL_V2: "true", VITE_API_URL: LOCAL_API_ORIGIN };
  assert.equal(isLocalFieldPreview(env, LOCAL_FIELD_ORIGIN), true);
  assert.equal(isLocalFieldPreview({ ...env, VITE_RIEGAR_LOCAL_PWA: "false" }, LOCAL_FIELD_ORIGIN), false);
  assert.equal(isLocalFieldPreview(env, "http://localhost:5174"), false);
});

test("renewed tokens use the same local namespace without using the token as a storage key", () => {
  const token = (userId, exp) => `test.${Buffer.from(JSON.stringify({ userId, exp })).toString("base64url")}.sig`;
  assert.equal(sessionOwnerId(token(42, 10)), sessionOwnerId(token(42, 20)));
  assert.notEqual(sessionOwnerId(token(42, 10)), sessionOwnerId(token(43, 10)));
  assert.equal(sessionOwnerId(token("42", 10)), null);
});
