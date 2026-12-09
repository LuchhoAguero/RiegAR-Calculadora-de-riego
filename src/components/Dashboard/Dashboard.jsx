import React, { useContext, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { FiDroplet, FiEye, FiMapPin, FiMaximize, FiPlus, FiSearch, FiSliders, FiTrash2, FiEdit2 } from "react-icons/fi";
import { LuSprout, LuTractor } from "react-icons/lu";
import { getFincas, createFinca, deleteFinca } from "../../services/apiService";
import { AuthContext } from "../../context/AuthContext";
import { farmSurface, formatFarmSurface } from "../../utils/farmSurface.js";
import { emptyFarmDraft, farmLocation, farmPayload } from "../../utils/farmProfile.js";
import { simulationPreparationAvailable } from "../../utils/irrigationAvailability.js";
import Modal from "../Modal/Modal.jsx";
import FarmFields from "./FarmFields.jsx";
import EditFarmDialog from "./EditFarmDialog.jsx";
import s from "./Dashboard.module.scss";

const collator = new Intl.Collator("es-AR", { sensitivity: "base", numeric: true });

const comparableName = value => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const farmRecency = farm => Date.parse(farm.created_at) || 0;
const newestFirst = (first, second) => farmRecency(second) - farmRecency(first) || second.id - first.id;
const farmOrder = {
  recent: newestFirst,
  name: (first, second) => collator.compare(first.nombre_finca, second.nombre_finca) || newestFirst(first, second),
  surface: (first, second) => (farmSurface(second.superficie_ha) || 0) - (farmSurface(first.superficie_ha) || 0) || newestFirst(first, second),
};

function FarmCard({ farm, selectingSimulation, startingSimulation, onEdit, onDelete }) {
  const farmPath = `/fincas/${farm.id}`;
  const action = startingSimulation ? "Simular con esta finca" : selectingSimulation ? "Ver simulaciones" : "Ver";
  return (
    <li className={s.fincaItem}>
      <div className={s.farmPhoto} aria-hidden="true"><span>Imagen ilustrativa</span></div>
      <div className={s.farmInfo}>
        <h3>{farm.nombre_finca}</h3>
        <p className={s.location}><FiMapPin aria-hidden="true" /> {farmLocation(farm) || "Sin ubicación"}</p>
        <dl className={s.farmDetails}>
          <div>
            <dt><FiMaximize aria-hidden="true" /><span>Superficie total</span></dt>
            <dd>{formatFarmSurface(farm.superficie_ha)}</dd>
          </div>
          {farm.sistema_riego && (
            <div>
              <dt><FiDroplet aria-hidden="true" /><span>Sistema de riego</span></dt>
              <dd>{farm.sistema_riego}</dd>
            </div>
          )}
        </dl>
      </div>
      <div className={s.actions}>
        <Link className={s.btnView}
          to={startingSimulation
            ? `${farmPath}/simulaciones/nueva`
            : { pathname: farmPath, hash: selectingSimulation ? "#historial-simulaciones" : "" }}
          aria-label={`${farm.nombre_finca}: ${selectingSimulation ? action : "Ver finca"}`}>
          <FiEye aria-hidden="true" /> {action}
        </Link>
        {!selectingSimulation && (
          <>
            <button type="button" className={s.btnEdit} aria-label={`Editar finca ${farm.nombre_finca}`}
              onClick={() => onEdit(farm)}><FiEdit2 aria-hidden="true" /> Editar</button>
            <button type="button" className={s.btnDelete} aria-label={`Eliminar finca ${farm.nombre_finca}`}
              onClick={() => onDelete(farm)}><FiTrash2 aria-hidden="true" /> Eliminar</button>
          </>
        )}
      </div>
    </li>
  );
}

function SessionDashboard({ sessionToken }) {
  const { search } = useLocation();
  const destination = new URLSearchParams(search).get("ver");
  const historySelected = destination === "historial";
  const resultsSelected = destination === "resultados";
  const startingSimulation = destination === "simular" && simulationPreparationAvailable;
  const selectingSimulation = historySelected || resultsSelected || startingSimulation;
  const heading = startingSimulation ? "Elegí una finca" : historySelected ? "Historial de simulaciones" : resultsSelected ? "Resultados de riego" : "Mis fincas";
  const instructions = historySelected
    ? "Elegí una finca para consultar sus simulaciones guardadas."
    : resultsSelected
      ? "Elegí una finca y abrí el resultado de una simulación guardada."
      : startingSimulation ? "Seleccioná la finca que querés usar en el asistente de riego." : "Gestioná y consultá la información de tus fincas.";

  const [fincas, setFincas] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState("recent");
  const [createOpen, setCreateOpen] = useState(false);
  const [createDraft, setCreateDraft] = useState(emptyFarmDraft);
  const [editFarm, setEditFarm] = useState(null);
  const [fincaToDelete, setFincaToDelete] = useState(null);
  const [formError, setFormError] = useState(null);
  const [pending, setPending] = useState(false);

  const createButton = useRef(null);
  const restoreCreateFocus = useRef(false);
  const nameInput = useRef(null);
  const mounted = useRef(false);
  const inFlight = useRef(false);
  const loadSequence = useRef(0);
  const isCurrentSession = () => mounted.current && localStorage.getItem("token") === sessionToken;

  async function fetchFincas() {
    const sequence = ++loadSequence.current;
    const isCurrent = () => isCurrentSession() && sequence === loadSequence.current;
    setIsLoading(true);
    setError(null);

    try {
      const data = await getFincas();
      if (!isCurrent()) return;
      if (!Array.isArray(data)) throw new Error("No se pudo interpretar el listado de fincas.");
      setFincas(data);
    } catch (err) {
      if (isCurrent()) setError(err.message);
    } finally {
      if (isCurrent()) setIsLoading(false);
    }
  }

  useEffect(() => {
    mounted.current = true;
    fetchFincas();
    return () => { mounted.current = false; loadSequence.current++; };
  }, []);

  useEffect(() => {
    if (!pending && restoreCreateFocus.current) {
      restoreCreateFocus.current = false;
      createButton.current?.focus();
    }
  }, [pending]);

  function closeCreateForm() {
    if (inFlight.current) return;
    setCreateOpen(false);
    setFormError(null);
  }

  async function mutate(operation, onSuccess, message) {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setFormError(null);
    setNotice("");

    try {
      await operation();
      if (!isCurrentSession()) return;
      onSuccess();
      setNotice(message);
      await fetchFincas();
    } catch (err) {
      if (isCurrentSession()) setFormError(err.message);
    } finally {
      inFlight.current = false;
      if (isCurrentSession()) setPending(false);
    }
  }

  function handleCreate(event) {
    event.preventDefault();
    return mutate(() => createFinca(farmPayload(createDraft)), () => {
      setCreateDraft(emptyFarmDraft);
      setQuery("");
      restoreCreateFocus.current = true;
      setCreateOpen(false);
    }, "Finca creada.");
  }

  function closeFarmDialog(close) {
    if (pending) return;
    close(null);
    setFormError(null);
  }

  const searchName = comparableName(query.trim());
  const visibleFarms = fincas
    .filter(farm => comparableName(farm.nombre_finca).includes(searchName))
    .sort(farmOrder[order]);
  const measuredSurfaces = fincas.map(farm => farmSurface(farm.superficie_ha)).filter(value => value !== null);
  const total = measuredSurfaces.reduce((sum, value) => sum + Math.round(value * 1000), 0) / 1000;

  return (
    <div className={s.dashboard}>
      <header className={s.banner}>
        <div className={s.bannerInner}>
          <span className={s.bannerIcon}><LuSprout aria-hidden="true" /></span>
          <div><h1>{heading}</h1><p>{instructions}</p></div>
        </div>
      </header>

      <div className={s.content}>
        <div className={s.toolbar}>
          {!isLoading && !error && (
            <dl className={s.metrics}>
              <div>
                <dt><span className={s.metricIcon}><LuTractor aria-hidden="true" /></span>
                  <span className={s.metricLabel}>{fincas.length === 1 ? "Registrada" : "Registradas"}</span>
                </dt>
                <dd>{fincas.length} {fincas.length === 1 ? "finca" : "fincas"}</dd>
              </div>
              <div>
                <dt><span className={s.metricIcon}><FiMaximize aria-hidden="true" /></span>
                  <span className={s.metricLabel}>{measuredSurfaces.length === fincas.length ? "Superficie total" : "Superficie registrada"}</span>
                </dt>
                <dd>{formatFarmSurface(measuredSurfaces.length ? total : null)}</dd>
              </div>
            </dl>
          )}
          {selectingSimulation ? (
            <Link className={s.btnCancel} to="/fincas">Volver a Mis fincas</Link>
          ) : (
            <button type="button" ref={createButton} className={s.primary}
              aria-haspopup="dialog" disabled={pending}
              onClick={() => setCreateOpen(true)}>
              <FiPlus aria-hidden="true" /> Nueva finca
            </button>
          )}
        </div>

        {notice && <p role="status" className={s.notice}>{notice}</p>}
        {isLoading ? <p role="status" className={s.empty}>Cargando tus fincas…</p> : error ? (
          <div className={s.error}>
            <p role="alert">Error al cargar fincas. {error}</p>
            <button type="button" className={s.btnCancel} onClick={fetchFincas}>Volver a consultar</button>
          </div>
        ) : (
          <section aria-label="Listado de fincas">
            {fincas.length > 0 && (
              <div className={s.filters}>
                <label className={s.search}>
                  <span className="visually-hidden">Buscar finca por nombre</span>
                  <FiSearch aria-hidden="true" />
                  <input type="search" value={query} onChange={event => setQuery(event.target.value)}
                    placeholder="Buscar finca por nombre…" />
                </label>
                <label className={s.sort}>
                  <FiSliders aria-hidden="true" />
                  <span>Ordenar por</span>
                  <select value={order} onChange={event => setOrder(event.target.value)}>
                    <option value="recent">Más recientes</option>
                    <option value="name">Nombre</option>
                    <option value="surface">Mayor superficie</option>
                  </select>
                </label>
              </div>
            )}
            {!fincas.length ? (
              <p className={s.empty}>{selectingSimulation
                ? "Todavía no tenés fincas. Podés crear una desde Mis fincas."
                : "Todavía no creaste ninguna finca. Usá Nueva finca para empezar."}</p>
            ) : !visibleFarms.length ? (
              <p className={s.empty} role="status">No encontramos fincas con ese nombre.</p>
            ) : (
              <ul className={s.farmList}>
                {visibleFarms.map(farm => (
                  <FarmCard key={farm.id} farm={farm} selectingSimulation={selectingSimulation} startingSimulation={startingSimulation}
                    onEdit={setEditFarm}
                    onDelete={item => { setFormError(null); setFincaToDelete(item); }} />
                ))}
              </ul>
            )}
          </section>
        )}
      </div>

      <Modal isOpen={createOpen && !selectingSimulation} onClose={closeCreateForm}
        title="Nueva finca" wide initialFocusRef={nameInput}
        footer={<>
          {formError && <p className={s.modalError} role="alert">{formError}</p>}
          <button type="button" className={s.btnCancel} disabled={pending} onClick={closeCreateForm}>Cancelar</button>
          <button type="submit" form="create-farm-form" className={s.primary} disabled={pending}>
            {pending ? "Guardando…" : "Guardar Finca"}
          </button>
        </>}>
        <form id="create-farm-form" onSubmit={handleCreate}>
          <FarmFields prefix="" nameInput={nameInput} draft={createDraft}
            onChange={(name, value) => setCreateDraft(previous => ({ ...previous, [name]: value }))} />
        </form>
      </Modal>

      <Modal isOpen={Boolean(fincaToDelete)}
        onClose={() => closeFarmDialog(setFincaToDelete)}
        title="¿Eliminar finca?" type="danger"
        footer={<>
          {formError && <p className={s.modalError} role="alert">{formError}</p>}
          <button type="button" className={s.btnCancel} disabled={pending} onClick={() => closeFarmDialog(setFincaToDelete)}>Cancelar</button>
          <button type="button" className={s.btnDelete} disabled={pending}
            onClick={() => mutate(() => deleteFinca(fincaToDelete.id), () => setFincaToDelete(null), "Finca eliminada.")}>
            {pending ? "Eliminando…" : "Eliminar"}
          </button>
        </>}>
        <p>Se eliminará <strong>{fincaToDelete?.nombre_finca}</strong> junto con sus cálculos Manning. Esta acción es permanente.</p>
      </Modal>

      {editFarm && <EditFarmDialog farm={editFarm} sessionToken={sessionToken}
        onClose={() => setEditFarm(null)} onSaved={() => {
          setEditFarm(null);
          setNotice("Finca actualizada.");
          fetchFincas();
        }} />}
    </div>
  );
}

export default function Dashboard() {
  const { token } = useContext(AuthContext);
  return <SessionDashboard key={token} sessionToken={token} />;
}
