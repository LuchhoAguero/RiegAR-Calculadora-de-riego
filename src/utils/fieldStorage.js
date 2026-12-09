import { buildV2Payload, emptyValues, STEPS } from "./irrigationV2Form.js";

const reusablePaths = STEPS.filter(step => ["Suelo", "Surcos"].includes(step.title))
  .flatMap(step => step.fields.map(field => field.path));

let opening;
function database() {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("riegar-field-mode", 1);
    request.onupgradeneeded = () => {
      for (const name of ["farms", "records"]) {
        request.result.createObjectStore(name, { keyPath: ["ownerId", "id"] }).createIndex("ownerId", "ownerId");
      }
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); opening = undefined; };
      resolve(db);
    };
  }).catch(error => { opening = undefined; throw error; });
  return opening;
}

async function useStore(name, mode, operate, stores = [name]) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(stores, mode);
    let result;
    transaction.oncomplete = () => resolve(result?.result);
    transaction.onabort = () => reject(transaction.error || new Error("No se pudo completar el guardado local."));
    result = operate(transaction.objectStore(name), transaction);
  });
}

export async function listFieldData(ownerId) {
  const [farms, records] = await Promise.all(["farms", "records"].map(store =>
    useStore(store, "readonly", table => table.index("ownerId").getAll(ownerId))));
  records.sort((first, second) => second.createdAt.localeCompare(first.createdAt));
  return { farms, records };
}

export async function prepareFarm(ownerId, { id, nombre_finca }) {
  const farm = { ownerId, id: String(id), name: nombre_finca };
  await useStore("farms", "readwrite", table => table.put(farm));
  return farm;
}

export async function newFieldRecord(ownerId, farm, reuse = false) {
  const createdAt = new Date().toISOString();
  const template = reuse ? farm.template : undefined;
  const record = {
    ownerId, id: crypto.randomUUID(), farmId: farm.id, farmName: farm.name,
    status: "draft", createdAt, irrigatedAt: createdAt,
    values: { ...emptyValues(), ...template?.values }, resolutions: { ...template?.resolutions },
  };
  await useStore("records", "readwrite", table => table.add(record));
  return record;
}

async function updateRecord(ownerId, id, change, stores) {
  let next;
  let failure;
  try {
    await useStore("records", "readwrite", (table, transaction) => {
      const read = table.get([ownerId, id]);
      read.onsuccess = () => {
        try {
          next = change(read.result, transaction);
          if (next) table.put(next);
        } catch (error) {
          failure = error;
          transaction.abort();
        }
      };
      return read;
    }, stores);
  } catch (error) { throw failure || error; }
  return next;
}

export function editFieldRecord(ownerId, id, path, raw, resolution) {
  return updateRecord(ownerId, id, record => {
    if (record?.status !== "draft") throw new Error("Este registro ya salió del estado de borrador.");
    return {
      ...record,
      values: { ...record.values, [path]: raw },
      resolutions: { ...record.resolutions, [path]: resolution },
    };
  });
}

export function queueFieldRecord(ownerId, id) {
  return updateRecord(ownerId, id, (record, transaction) => {
    if (record?.status !== "draft") throw new Error("Este registro ya salió del estado de borrador.");
    const validated = buildV2Payload(record.values, record.resolutions);
    if (!validated.ok) throw Object.assign(new Error("Revisá los datos antes de enviar el registro."), { fields: validated.errors });
    if (record.irrigatedAt === null) throw Object.assign(new Error("Ingresá una fecha y hora válidas."), {
      fields: { irrigatedAt: "Ingresá una fecha y hora válidas." },
    });
    const farms = transaction.objectStore("farms");
    const farmRequest = farms.get([ownerId, record.farmId]);
    farmRequest.onsuccess = () => {
      if (!farmRequest.result) return;
      const template = Object.fromEntries(["values", "resolutions"].map(key =>
        [key, Object.fromEntries(reusablePaths.map(path => [path, record[key][path]]))]));
      farms.put({ ...farmRequest.result, template });
    };
    return { ...record, status: "queued", payload: validated.payload, irrigatedAt: record.irrigatedAt || record.createdAt };
  }, ["records", "farms"]);
}

export function editFieldDate(ownerId, id, irrigatedAt) {
  return updateRecord(ownerId, id, record => {
    if (record?.status !== "draft") throw new Error("Este registro ya salió del estado de borrador.");
    return { ...record, irrigatedAt };
  });
}

export async function queueFieldWatering(ownerId, farm, payload, id, correcting = false) {
  const record = {
    ownerId, id, kind: "watering", farmId: farm.id, farmName: farm.name,
    createdAt: new Date().toISOString(), status: "queued", name: payload.sector || "Riego",
    irrigatedAt: payload.realizadoEn, payload: { ...payload, registroId: id },
  };
  if (correcting) {
    return updateRecord(ownerId, id, previous => {
      if (previous?.kind !== "watering" || previous.status !== "rejected" || previous.farmId !== farm.id) {
        throw new Error("Este riego ya cambió de estado. Volvé a abrirlo desde la lista.");
      }
      return { ...record, createdAt: previous.createdAt };
    });
  }
  await useStore("records", "readwrite", table => table.add(record));
  return record;
}

export function setFieldSyncResult(ownerId, id, outcome) {
  return updateRecord(ownerId, id, record => {
    if (record?.status !== "queued") return;
    if (outcome.status === "synced") {
      return {
        ownerId, id, farmId: record.farmId, farmName: record.farmName, createdAt: record.createdAt,
        name: record.name || record.payload.name, irrigatedAt: record.irrigatedAt,
        ...(record.kind && { kind: record.kind }), ...outcome,
      };
    }
    return { ...record, ...outcome };
  });
}

export function reopenFieldRecord(ownerId, id) {
  return updateRecord(ownerId, id, record => {
    if (record?.status !== "rejected" || record.kind === "watering") return;
    const { error, payload, ...draft } = record;
    return { ...draft, status: "draft" };
  });
}
