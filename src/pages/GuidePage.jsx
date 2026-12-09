import React from "react";
import { Link } from "react-router-dom";
import { FiArrowRight, FiBarChart2, FiBookOpen, FiClipboard, FiDroplet, FiInfo, FiMapPin } from "react-icons/fi";
import PageFrame from "../components/PageFrame/PageFrame.jsx";
import frame from "../components/PageFrame/PageFrame.module.scss";
import { IRRIGATION_MODULE_PATH, realSimulationPreparation } from "../utils/irrigationAvailability.js";
import { STEPS } from "../utils/irrigationV2Form.js";
import s from "./GuidePage.module.scss";

const topics = [
  ["preparacion", "Antes de empezar"],
  ...(realSimulationPreparation ? [["modo-campo", "Cómo trabajar sin señal"]] : []),
  ["datos", "Qué datos cargar"],
  ["resultados", "Cómo leer los resultados"],
  ["avisos", "Qué significan los avisos"],
  ["ejemplo", "Ejemplo resuelto"],
];

const stepExplanations = [
  ["Usá la ETo diaria de una estación o fuente agrometeorológica representativa del lote.", "Elegí el coeficiente que corresponde al cultivo y su etapa de desarrollo.", "Indicá los días transcurridos desde el último riego que tomás como referencia."],
  ["Podés registrar la textura para identificar el escenario. El asistente ofrece rangos orientativos de capacidad de campo y punto de marchitez según la textura.", "Humedad que queda en el suelo cuando el exceso de agua ya drenó. Cargala como gramos de agua por cada 100 g de suelo seco.", "Humedad a partir de la cual la planta ya no se recupera del marchitamiento. Ingresala en la misma base que la capacidad de campo, que debe ser mayor.", "Masa de suelo seco por volumen total de la muestra. Tomá el valor del análisis o de una medición representativa.", "Profundidad del suelo que exploran efectivamente las raíces del cultivo.", "Porcentaje de la reserva útil que usás como referencia para decidir cuándo volver a regar. Si el umbral es 60 %, se evalúa el agotamiento del 60 % de la reserva."],
  ["Medí la separación entre los ejes de dos surcos vecinos.", "Medí desde la entrada del agua hasta el final del tramo que vas a evaluar.", "Ingresá la pendiente longitudinal en porcentaje. Para una pendiente de 0,2 %, escribí 0,2.", "Contá los surcos representados por el escenario. Ingresá un número entero."],
  ["Usá el caudal de entrada de un surco representativo. Si medís un volumen en litros y el tiempo en segundos, dividí los litros por los segundos.", "Medí desde que entra el agua hasta que cortás el suministro en ese surco.", "Cronometrá desde la entrada del agua hasta su primera llegada al final del surco. Ese tiempo debe ser menor o igual a la duración del riego."],
  ["Agregá un nombre que te permita identificar la prueba en el historial. Revisá la finca, las unidades y los datos antes de elegir «Calcular y guardar», cuando esté habilitado."],
];

const resultGroups = [
  {
    title: "Necesidad hídrica",
    text: "El consumo diario estimado es ETo × Kc, en mm/día. La lámina objetivo es ese consumo multiplicado por los días sin riego y representa la necesidad acumulada del escenario.",
  },
  {
    title: "Reserva de agua del suelo",
    text: "El agua útil disponible estima la reserva entre capacidad de campo y punto de marchitez. RiegAR la expresa como lámina en mm y como capacidad en litros por surco. El umbral define la lámina y el volumen máximos según el porcentaje de agotamiento elegido.",
  },
  {
    title: "Días de reserva",
    text: "El plazo hasta el umbral y la duración de la reserva útil parten de un suelo a capacidad de campo y usan el consumo diario estimado. Si el consumo diario es cero, los plazos aparecen como «No aplica».",
  },
  {
    title: "Infiltración en el surco",
    text: "Compará las láminas estimadas al inicio, en la mitad y al final, en mm. El modelo usa el tiempo de contacto con el agua en cada punto. Prestá especial atención a la lámina del final cuando revises si se alcanza el objetivo.",
  },
  {
    title: "Avance y caudal",
    text: "La relación de avance es el tiempo de avance dividido por la duración del riego, expresado en porcentaje. El caudal máximo no erosivo es una referencia estimada por el modelo a partir de la pendiente. Leé ambos junto con lo que observes en el lote.",
  },
];

const notices = [
  ["Caudal por encima del límite estimado", "Compará el caudal ingresado con el límite estimado y revisá en el lote si hay signos de erosión."],
  ["Lámina insuficiente al final del surco", "La lámina estimada al final quedó por debajo de la lámina objetivo. Verificá el tiempo de avance y cómo se humedece ese tramo."],
  ["Infiltración por encima de la necesidad estimada", "En el punto señalado, la lámina estimada supera la lámina objetivo. Comparala con la reserva y el umbral del suelo."],
  ["Necesidad de agua por encima del umbral", "La necesidad acumulada supera la lámina asociada al umbral de agotamiento elegido. Revisá los días sin riego y los datos del suelo."],
  ["Infiltración por encima de la lámina del umbral", "En el punto señalado, la lámina estimada supera la referencia del umbral. Para determinar pérdidas profundas hace falta evidencia de campo."],
];

function Topic({ id, icon: Icon, title, children }) {
  return <section className={`${frame.card} ${s.topic}`} aria-labelledby={id}>
    <h2 className={frame.cardHeading} id={id} tabIndex={-1}><span className={frame.cardIcon}><Icon aria-hidden="true" /></span>{title}</h2>
    {children}
  </section>;
}

export default function GuidePage() {
  return <PageFrame title="Guía de eficiencia de riego" description="Prepará una simulación de riego por surcos y aprendé a leer los volúmenes, la eficiencia y los avisos." icon={FiBookOpen}
    action={<Link className={frame.secondary} to={IRRIGATION_MODULE_PATH}><FiDroplet aria-hidden="true" /> Ir a Simulación</Link>}>
    <div className={s.layout}>
      <nav className={`${frame.card} ${s.contents}`} aria-label="En esta guía">
        <h2>En esta guía</h2>
        <ul>{topics.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}</ul>
      </nav>
      <div className={s.sections}>
        <Topic id="preparacion" icon={FiDroplet} title="Antes de empezar">
          <p>Elegí la finca y un sector de surcos que puedas representar con el mismo caudal, longitud y duración. Reuní los datos del cultivo, un análisis de suelo de ese sector y las mediciones de un turno de riego.</p>
          <p>RiegAR estima la <strong>eficiencia de aplicación</strong>, el porcentaje del agua aplicada que el modelo considera aprovechable en el surco. Confirmá los resultados con mediciones de campo. El escenario simplificado usa caudal constante y omite la lluvia efectiva y la humedad inicial medida.</p>
        </Topic>

        {realSimulationPreparation && <Topic id="modo-campo" icon={FiMapPin} title="Cómo trabajar sin señal">
          <ol>
            <li>Antes de salir, abrí el Modo de campo con conexión y prepará la finca en tu celular. En un dispositivo personal, habilitá el acceso por 24 horas si querés seguir trabajando después de que venza la sesión.</li>
            <li>Cargá las mediciones y confirmá la fecha y la hora del riego. Podés retomar el borrador o guardar el registro completo como pendiente.</li>
            <li>Al recuperar conexión, abrí RiegAR e ingresá con la misma cuenta si hace falta. Cuando el registro figure guardado en el historial, podés abrir el resultado.</li>
          </ol>
          <Link className={frame.secondary} to="/modo-de-campo">Abrir Modo de campo <FiArrowRight aria-hidden="true" /></Link>
        </Topic>}

        <Topic id="datos" icon={FiClipboard} title="Qué datos cargar">
          <p>Usá las unidades que indica el asistente. Podés escribir decimales con coma o punto y los enteros sin separador de miles.</p>
          <ol className={s.steps}>
            {STEPS.map(({ title, fields }, index) => (
              <li key={title}>
                <h3>{title}</h3>
                <dl>{fields.map(({ path, label, unit, optional }, fieldIndex) => <div key={path}>
                  <dt>{label}{unit && unit !== "adimensional" && <small> ({unit})</small>}{optional && <small> · Opcional</small>}</dt>
                  <dd>{stepExplanations[index][fieldIndex]}</dd>
                </div>)}</dl>
              </li>
            ))}
          </ol>
        </Topic>

        <Topic id="resultados" icon={FiBarChart2} title="Cómo leer los resultados">
          <h3>Balance de agua por surco</h3>
          <dl className={s.definitions}>
            <div><dt>Volumen aplicado</dt><dd>Caudal por surco en L/s × duración en segundos. El volumen total multiplica este valor por la cantidad de surcos. Cada 1.000 L equivalen a 1 m³.</dd></div>
            <div><dt>Litros aprovechados</dt><dd>Estimación basada en la lámina infiltrada en la mitad del surco y en el área representada por ese surco.</dd></div>
            <div><dt>Litros perdidos</dt><dd>Diferencia entre el volumen aplicado y el aprovechado que calcula RiegAR. Es una pérdida estimada global del balance por surco.</dd></div>
            <div><dt>Eficiencia estimada</dt><dd>Litros aprovechados ÷ litros aplicados × 100. Leé el porcentaje junto con la lámina objetivo y la infiltración al final: podés aprovechar una alta proporción del agua aplicada y aun así regar de menos en ese tramo.</dd></div>
          </dl>
          <div className={s.resultGroups}>
            {resultGroups.map(({ title, text }) => <div key={title}><h3>{title}</h3><p>{text}</p></div>)}
          </div>
        </Topic>

        <Topic id="avisos" icon={FiInfo} title="Qué significan los avisos">
          <p>Los avisos surgen de comparaciones entre valores ingresados y estimados. Usalos para elegir qué mediciones revisar.</p>
          <dl className={s.definitions}>{notices.map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}</dl>
        </Topic>

        <Topic id="ejemplo" icon={FiBookOpen} title="Ejemplo resuelto">
          <p>En un escenario ilustrativo de 18 surcos, entran 0,9 L/s en cada uno durante 120 minutos. El agua tarda 20 minutos en llegar al final. Con ETo de 5 mm/día, Kc de 0,7 y 20 días sin riego, el consumo estimado es 3,5 mm/día y la lámina objetivo es 70 mm.</p>
          <details className={s.exampleInputs}>
            <summary>Ver los demás datos del ejemplo</summary>
            <ul>
              <li>Suelo franco. Capacidad de campo de 20 %, punto de marchitez de 10 %, densidad aparente de 1,3 g/cm³, profundidad radicular de 0,7 m y umbral de agotamiento de 60 %.</li>
              <li>Surcos separados por 1,3 m, de 60 m de largo y con pendiente de 0 %.</li>
            </ul>
          </details>
          <dl className={s.example}>
            <div><dt>Aplicado por surco</dt><dd>6.480 L</dd></div>
            <div><dt>Aplicado en 18 surcos</dt><dd>116,64 m³</dd></div>
            <div><dt>Aprovechado por surco</dt><dd>≈ 3.681 L</dd></div>
            <div><dt>Eficiencia estimada</dt><dd>≈ 56,8 %</dd></div>
          </dl>
          <p>El modelo estima 45 mm al final, por debajo de los 70 mm de la lámina objetivo. Al comparar dos escenarios de la misma finca, cambiá un dato por vez y revisá juntos el volumen total, la eficiencia, la lámina al final y los avisos.</p>
          <Link className={frame.primary} to={IRRIGATION_MODULE_PATH}>Ir a Simulación <FiArrowRight aria-hidden="true" /></Link>
        </Topic>

        <aside className={s.references} aria-labelledby="referencias-guia">
          <h2 id="referencias-guia">Referencias técnicas</h2>
          <ul>
            <li><a href="https://www.fao.org/4/x0490s/x0490s00.pdf">FAO · Evapotranspiración del cultivo</a></li>
            <li><a href="https://www.fao.org/4/t0231e/t0231e04.htm">FAO · Riego superficial y avance del agua</a></li>
          </ul>
        </aside>
      </div>
    </div>
  </PageFrame>;
}
