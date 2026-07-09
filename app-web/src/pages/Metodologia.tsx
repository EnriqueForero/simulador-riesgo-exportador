/**
 * Página de metodología. Explica, en lenguaje accesible pero riguroso:
 * el método, las distribuciones, la configuración, y —lo más importante—
 * cómo calibrar cada variable con fuentes reales. Responde directamente
 * a la pregunta "¿qué debo hacer de mi parte?" que plantea el aviso de
 * parámetros no calibrados.
 */

import { Link } from 'react-router-dom';

interface FilaDist {
  nombre: string;
  cuando: string;
  parametros: string;
}

const DISTRIBUCIONES: FilaDist[] = [
  { nombre: 'Normal', cuando: 'Variables que pueden tomar cualquier valor real. Rara vez apropiada aquí.', parametros: 'media, desviación' },
  { nombre: 'Normal truncada', cuando: 'Una campana pero con límites físicos duros (p. ej. una TRM con piso y techo).', parametros: 'media, desviación, mínimo, máximo' },
  { nombre: 'Lognormal', cuando: 'Precios, tasas de cambio: variables positivas con cola derecha. Opción por defecto para "algo tipo Normal que no puede ser negativo".', parametros: 'media, desviación' },
  { nombre: 'Triangular', cuando: 'Estimación rápida de experto cuando solo tiene mínimo, valor más probable y máximo.', parametros: 'mínimo, moda, máximo' },
  { nombre: 'PERT', cuando: 'Como la triangular pero con más peso cerca de la moda: más realista para juicio experto. Usada para el flete en el caso demo.', parametros: 'mínimo, moda, máximo' },
  { nombre: 'Beta', cuando: 'Variables acotadas en un rango con forma flexible (p. ej. merma entre 0 % y 20 %).', parametros: 'alfa, beta, mínimo, máximo' },
  { nombre: 'Uniforme', cuando: 'Cuando solo conoce el rango y nada más. Distribución de "máxima ignorancia": úsela como último recurso.', parametros: 'mínimo, máximo' },
  { nombre: 'Discreta', cuando: 'Escenarios de política con probabilidades declaradas (arancel 0 %, 5 % o 10 %). La corrección directa a modelar el arancel como campana.', parametros: 'valores, probabilidades' },
  { nombre: 'Bootstrap', cuando: 'Cuando tiene una serie histórica real (TRM diaria) y no quiere imponer una forma. Requiere ≥ 30 observaciones.', parametros: 'datos (lista)' },
  { nombre: 'Constante', cuando: 'Variables que en esta operación no varían (un seguro ya cotizado y fijo).', parametros: 'valor' },
];

interface FilaCalibracion {
  variable: string;
  fuente: string;
  como: string;
  url?: string;
  urlTexto?: string;
}

const CALIBRACION: FilaCalibracion[] = [
  {
    variable: 'TRM (tasa de cambio)',
    fuente: 'Banco de la República',
    como: 'Descargue la serie histórica diaria de la TRM (idealmente los últimos 1–3 años). Con ≥ 30 datos, use distribución Bootstrap pegando la serie; o calcule su media y desviación y use Lognormal.',
    url: 'https://www.banrep.gov.co/',
    urlTexto: 'banrep.gov.co',
  },
  {
    variable: 'Arancel de destino',
    fuente: 'DIAN / acuerdos comerciales',
    como: 'Consulte el arancel de su subpartida para el país destino. Si hay desgravación por TLC o incertidumbre de política, use distribución Discreta con los escenarios posibles y sus probabilidades.',
    url: 'https://www.dian.gov.co/',
    urlTexto: 'dian.gov.co',
  },
  {
    variable: 'Precio de venta',
    fuente: 'Sus cotizaciones + referencias de mercado',
    como: 'Use su historial de precios negociados y precios de referencia internacionales del producto. Con pocos datos, PERT (mínimo, más probable, máximo); con serie histórica, Lognormal o Bootstrap.',
  },
  {
    variable: 'Flete internacional',
    fuente: 'Cotizaciones de sus transitarios/navieras',
    como: 'Pida un rango de cotizaciones reales a sus operadores logísticos para la ruta. PERT con el rango (mínimo, típico, máximo) suele ser lo más fiel.',
  },
  {
    variable: 'Seguro de la carga',
    fuente: 'Su póliza o cotización',
    como: 'Si ya tiene la prima cotizada y fija, use Constante. Si varía según valor asegurado, modélelo como fracción del valor de la mercancía.',
  },
  {
    variable: 'Merma en tránsito',
    fuente: 'Sus registros históricos de embarques',
    como: 'Calcule el porcentaje de merma observado en operaciones pasadas del mismo producto y ruta. Beta acotada en [0, máximo razonable] captura bien su asimetría.',
  },
];

const GLOSARIO: Array<[string, string]> = [
  ['Simulación Monte Carlo', 'Método que genera miles de escenarios posibles muestreando cada variable incierta según su distribución, para estimar la distribución completa del resultado en lugar de un único número.'],
  ['Distribución', 'La descripción de qué valores puede tomar una variable y con qué probabilidad. Elegir la distribución correcta es el corazón de una buena calibración.'],
  ['Cópula gaussiana', 'Técnica para que las variables se muevan de forma correlacionada de manera realista (p. ej. si el precio sube, la TRM tiende a moverse con él) aunque cada una tenga una distribución distinta.'],
  ['Percentil (P10, P50, P90)', 'El P90 es el valor por debajo del cual queda el 90 % de los escenarios. El P50 es la mediana. La banda P10–P90 resume el rango probable.'],
  ['VaR 95 %', 'Value at Risk: la pérdida en el percentil 5. "Solo el 5 % de los escenarios pierde más que esto".'],
  ['CVaR 95 %', 'El promedio de la utilidad dentro de ese 5 % peor. Mide qué tan grave es la cola, no solo con qué frecuencia ocurre.'],
  ['TRM crítica', 'La tasa de cambio a la que la utilidad de un escenario sería exactamente cero: el punto de equilibrio cambiario.'],
  ['Tornado de sensibilidad', 'Ranking de qué variable mueve más el resultado, medido con correlación de rango (Spearman).'],
  ['Semilla', 'Un número que fija la secuencia aleatoria: con la misma semilla y la misma configuración, el resultado es idéntico y reproducible.'],
];

export function Metodologia() {
  return (
    <main className="metodologia">
      <div className="metodologia__interior">
        <Link to="/" className="metodologia__volver">
          ← Volver al simulador
        </Link>

        <h1>Metodología y guía de calibración</h1>
        <p className="metodologia__lead">
          Esta página explica cómo funciona el modelo y, sobre todo, qué
          debe hacer usted para que los resultados dejen de ser ilustrativos
          y sirvan para decidir.
        </p>

        {/* ── El método ── */}
        <section>
          <h2>1. El método, en breve</h2>
          <p>
            El simulador usa <strong>Monte Carlo</strong>: en lugar de un
            único cálculo con números fijos, genera decenas de miles de
            escenarios. En cada escenario, cada una de las seis variables
            inciertas (precio, TRM, flete, seguro, merma, arancel) toma un
            valor muestreado según la <strong>distribución</strong> que usted
            le asignó. Para cada escenario se calcula la utilidad de la
            operación con una fórmula financiera que respeta el Incoterm, la
            cobertura cambiaria y el costo financiero. El resultado es la{' '}
            <strong>distribución completa</strong> de la utilidad: no solo
            "cuánto se gana", sino con qué probabilidad se pierde, cuál es el
            rango probable y qué tan grave puede ser el peor caso.
          </p>
          <p>
            Las variables no se mueven de forma independiente: una{' '}
            <strong>cópula gaussiana</strong> induce las correlaciones que
            usted declare, para que los escenarios sean realistas y no
            combinaciones imposibles.
          </p>
        </section>

        {/* ── Distribuciones ── */}
        <section>
          <h2>2. Las diez distribuciones: cuándo usar cada una</h2>
          <p>
            Elegir bien la distribución de cada variable es el corazón de una
            buena calibración. Esta es la guía rápida:
          </p>
          <div className="tabla-scroll">
            <table className="tabla-metodo">
              <thead>
                <tr>
                  <th>Distribución</th>
                  <th>Cuándo usarla</th>
                  <th>Parámetros</th>
                </tr>
              </thead>
              <tbody>
                {DISTRIBUCIONES.map((d) => (
                  <tr key={d.nombre}>
                    <td><strong>{d.nombre}</strong></td>
                    <td>{d.cuando}</td>
                    <td className="mono">{d.parametros}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="metodologia__nota">
            El motor <strong>rechaza</strong> distribuciones que producen
            valores imposibles (p. ej. un precio o un arancel negativo). Ese
            fue el error de la propuesta original —modelar el arancel como
            una campana que admite negativos— y hoy es imposible de
            reintroducir sin que una prueba automática falle.
          </p>
        </section>

        {/* ── Configuración ── */}
        <section>
          <h2>3. Cómo se usa la configuración</h2>
          <p>
            En el simulador, cada variable se edita en su propia tarjeta:
            usted elige la distribución, ajusta sus parámetros y declara la{' '}
            <strong>fuente</strong> del dato. La ficha de la operación
            (producto, mercado, Incoterm, volumen, costos, comisión, plazo de
            pago y tasa financiera) define el marco financiero. Puede activar
            una <strong>cobertura forward</strong> para simular qué pasa si
            cubre parte de la exposición cambiaria. Finalmente, el número de
            escenarios y la semilla controlan la precisión y la
            reproducibilidad.
          </p>
          <p className="metodologia__nota">
            El modelo trabaja con <strong>seis variables fijas</strong>. Es
            flexible en las distribuciones, parámetros, correlaciones y toda
            la ficha —pero agregar una séptima variable requiere modificar el
            código, no solo la configuración. Esto es deliberado: menos
            superficie de error y una fórmula auditable de un vistazo.
          </p>
          <p className="metodologia__nota">
            <strong>Flujo de trabajo real:</strong> calibre las variables una
            vez, pulse «Guardar configuración (JSON)» y archive ese archivo
            en la carpeta del equipo. En la próxima sesión, «Cargar
            configuración…» lo restaura todo — parámetros, fuentes,
            correlaciones — sin retipear. Para series históricas (p. ej. la
            TRM diaria), elija la distribución Bootstrap y pegue la columna
            directamente desde Excel o el CSV descargado: el formato
            colombiano con coma decimal («3.909,50») se interpreta
            correctamente.
          </p>
        </section>

        {/* ── Calibración: lo que debe hacer el usuario ── */}
        <section className="metodologia__calibrar">
          <h2>4. ¿Qué debo hacer de mi parte? Calibrar el modelo</h2>
          <p>
            Cuando la herramienta muestra <em>«Parámetros no calibrados… una
            o más variables siguen marcadas como ILUSTRATIVO»</em>, significa
            que los números que trae por defecto son de ejemplo. Para que los
            resultados sirvan para decidir, usted debe reemplazar cada fuente
            por su dato real. Esto es lo que necesita para cada variable:
          </p>
          <div className="tabla-scroll">
            <table className="tabla-metodo">
              <thead>
                <tr>
                  <th>Variable</th>
                  <th>Dónde conseguir el dato</th>
                  <th>Cómo modelarla</th>
                </tr>
              </thead>
              <tbody>
                {CALIBRACION.map((c) => (
                  <tr key={c.variable}>
                    <td><strong>{c.variable}</strong></td>
                    <td>
                      {c.fuente}
                      {c.url && (
                        <>
                          {' '}
                          <a href={c.url} target="_blank" rel="noreferrer">
                            ({c.urlTexto})
                          </a>
                        </>
                      )}
                    </td>
                    <td>{c.como}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="metodologia__nota">
            Regla práctica: si tiene <strong>una serie histórica</strong>{' '}
            (≥ 30 datos), use Bootstrap o ajuste una Lognormal. Si solo tiene{' '}
            <strong>el juicio de un experto</strong> (mínimo, típico,
            máximo), use PERT. Si es una <strong>decisión de política</strong>{' '}
            con escenarios discretos, use Discreta. Documente siempre de dónde
            salió cada número en el campo «fuente»: esa trazabilidad es lo que
            separa un análisis defendible de una cifra inventada.
          </p>
          <p className="metodologia__nota metodologia__nota--fuerte">
            Documentar cómo calibrar no es lo mismo que calibrar. Mientras no
            reemplace los parámetros ilustrativos por datos reales y
            contraste el modelo contra operaciones históricas cerradas
            (backtesting), los resultados siguen siendo un ejercicio de
            método, no una base para decidir ni para presentar a terceros.
          </p>
        </section>

        {/* ── Glosario ── */}
        <section>
          <h2>5. Glosario</h2>
          <dl className="glosario">
            {GLOSARIO.map(([termino, definicion]) => (
              <div key={termino} className="glosario__item">
                <dt>{termino}</dt>
                <dd>{definicion}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* ── Límites ── */}
        <section className="metodologia__limites">
          <h2>6. Límites del modelo</h2>
          <p>
            Esta herramienta estima la distribución de utilidad de una
            operación bajo los supuestos declarados en la configuración. No
            predice el futuro, no calcula una «probabilidad de éxito
            exportador», no garantiza rentabilidad y no sustituye asesoría
            financiera, cambiaria, aduanera ni legal. Si los insumos no están
            calibrados con fuentes verificables, el resultado es solo un
            ejercicio ilustrativo. Simplificaciones declaradas: base gravable
            del arancel aproximada por el valor de la mercancía, Incoterms
            reducidos a FOB/CFR/CIF/DDP y costo financiero aplicado sobre los
            costos en COP.
          </p>
        </section>

        <Link to="/" className="metodologia__volver">
          ← Volver al simulador
        </Link>
      </div>
    </main>
  );
}
