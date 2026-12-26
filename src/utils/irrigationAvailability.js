// Sandbox histórico H1/H2: solo DEV y un destino exclusivo de API simulada.
// El flujo real tiene un opt-in y una comprobación autenticada independientes.
export const SIMULATION_MOCK_ORIGIN = "https://riegar-v2.invalid";
export const SIMULATION_SANDBOX_NOTICE = "API simulada: los registros de esta vista son de prueba.";
const servedByVite = typeof __RIEGAR_DEV_SERVER__ !== "undefined" && __RIEGAR_DEV_SERVER__ === true;
export const localSimulationPreparation = servedByVite && import.meta.env?.DEV === true && import.meta.env?.PROD !== true;
export const academicDemoAvailable = ["staging", "production"].includes(import.meta.env?.MODE);
export const ACADEMIC_DEMO_FORM_PATH = "/demo/simulacion-v2";
export const ACADEMIC_DEMO_RESULTS_PATH = "/demo/resultados-v2";
export const IRRIGATION_MODULE_PATH = "/simulacion-de-riego";
export const IRRIGATION_MODULE_NAME = "Simulación y eficiencia de riego";
export const ACADEMIC_API_ORIGIN = "https://riegar-api-demo.onrender.com";
export const ACADEMIC_APP_ORIGIN = "https://riegar-academico.netlify.app";
export const LOCAL_API_ORIGIN = "http://127.0.0.1:4300";
export const LOCAL_APP_ORIGIN = "http://localhost:5174";
export const LOCAL_FIELD_ORIGIN = "http://localhost:5285";

// La API valida de nuevo el origen y la sesión antes de permitir el guardado.
export function isRealSimulationEnvironment(env = import.meta.env, origin = globalThis.location?.origin) {
  if (env?.VITE_RIEGAR_REAL_V2 !== "true" || env.VITE_RIEGAR_V2_MOCK === "true") return false;
  if (env.MODE === "qa" && env.DEV === true && env.PROD === false && servedByVite) {
    return origin === "http://localhost:5173" && env.VITE_API_URL?.startsWith("https://") &&
      env.VITE_API_URL !== ACADEMIC_API_ORIGIN;
  }
  if (env.PROD !== true || env.DEV !== false) return false;
  if (env.MODE === "staging") return env.VITE_API_URL === ACADEMIC_API_ORIGIN && origin === ACADEMIC_APP_ORIGIN;
  return ["qa", "production"].includes(env.MODE) && env.VITE_API_URL?.startsWith("https://") &&
    Boolean(env.VITE_APP_ORIGIN) && origin === env.VITE_APP_ORIGIN;
}
export function isLocalSimulationEnvironment(env = import.meta.env, origin = globalThis.location?.origin, devServer = servedByVite) {
  return devServer === true && env?.MODE === "development" && env.DEV === true && env.PROD !== true &&
    env.VITE_RIEGAR_LOCAL_V2 === "true" && env.VITE_RIEGAR_V2_MOCK !== "true" &&
    env.VITE_API_URL === LOCAL_API_ORIGIN && origin === LOCAL_APP_ORIGIN;
}

export function isLocalFieldPreview(env = import.meta.env, origin = globalThis.location?.origin) {
  return env?.MODE === "campo-local" && env.PROD === true && env.DEV === false &&
    env.VITE_RIEGAR_LOCAL_PWA === "true" && env.VITE_RIEGAR_LOCAL_V2 === "true" &&
    env.VITE_RIEGAR_V2_MOCK !== "true" && env.VITE_API_URL === LOCAL_API_ORIGIN && origin === LOCAL_FIELD_ORIGIN;
}

export function isPersistedSimulationEnvironment() {
  return isRealSimulationEnvironment() || isLocalSimulationEnvironment() || isLocalFieldPreview();
}

export const realSimulationPreparation = isPersistedSimulationEnvironment();
export const simulationPreparationAvailable = localSimulationPreparation || realSimulationPreparation;

export function isSimulationSandbox(env = import.meta.env, devServer = servedByVite) {
  return devServer === true && env?.DEV === true && env?.PROD !== true &&
    env.VITE_RIEGAR_V2_MOCK === "true" && env.VITE_API_URL === SIMULATION_MOCK_ORIGIN;
}
