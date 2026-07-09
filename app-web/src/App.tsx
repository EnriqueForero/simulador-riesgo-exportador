/**
 * Raíz de la aplicación. Enruta entre el simulador (/) y la página de
 * metodología (/metodologia). El simulador mantiene la ConfigSimulacion,
 * orquesta el panel de configuración y el tablero, y exhibe —sin
 * posibilidad de ocultarlo— el banner de parámetros no calibrados cuando
 * alguna fuente sigue marcada como ILUSTRATIVO. La honestidad del modelo
 * es parte de la UI.
 */

import { useMemo, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';

import { AvisoInstitucional } from './components/AvisoInstitucional';
import { Encabezado } from './components/Encabezado';
import { PieLegal } from './components/PieLegal';
import { PanelConfiguracion } from './components/formulario/PanelConfiguracion';
import { TableroResultados } from './components/resultados/TableroResultados';
import { Metodologia } from './pages/Metodologia';
import { configDemo } from './data/presets';
import type { ConfigSimulacion } from './engine/types';
import { useSimulacion } from './hooks/useSimulacion';
import { fmtNum } from './utils/formato';

function EstadoVacio({
  ejecutando,
  nEscenarios,
}: {
  ejecutando: boolean;
  nEscenarios: number;
}) {
  return (
    <div className="vacio" role="status">
      {ejecutando ? (
        <>
          <p className="vacio__titulo">
            Simulando {fmtNum(nEscenarios)} escenarios…
          </p>
          <p>El cálculo corre en su navegador; nada sale de este equipo.</p>
        </>
      ) : (
        <>
          <p className="vacio__titulo">El tablero de riesgo aparecerá aquí</p>
          <p>
            Revise la ficha y las variables de la izquierda y pulse
            «Ejecutar simulación». El caso precargado es ilustrativo.
          </p>
        </>
      )}
    </div>
  );
}

function PaginaSimulador() {
  const [config, setConfig] = useState<ConfigSimulacion>(() => configDemo());
  const { simular, ejecutando, resultado, error } = useSimulacion();

  const nIlustrativas = useMemo(
    () =>
      Object.values(config.variables).filter((v) =>
        v.fuente.toUpperCase().includes('ILUSTRATIVO'),
      ).length,
    [config],
  );

  return (
    <>
      {nIlustrativas > 0 && (
        <div className="contenedor-banner">
          <div className="banner banner--advertencia" role="alert">
            <strong>Parámetros no calibrados ({nIlustrativas} de 6
            variables).</strong> Los resultados sirven para explorar el
            método, no para decidir ni para presentar a terceros. Reemplace
            la fuente de cada variable por su serie o cotización real — la
            guía por variable está en{' '}
            <Link to="/metodologia">Metodología</Link>. Cuando termine,
            guarde la configuración con «Guardar configuración (JSON)» para
            no repetir el trabajo.
          </div>
        </div>
      )}
      <main className="contenido">
        <PanelConfiguracion
          config={config}
          onCambiar={setConfig}
          onSimular={() => simular(config)}
          onRestablecer={() => setConfig(configDemo())}
          ejecutando={ejecutando}
        />
        <section aria-label="Tablero de riesgo" style={{ minWidth: 0 }}>
          {error && (
            <div className="banner banner--error" role="alert">
              <strong>La simulación se detuvo: </strong>
              {error}
            </div>
          )}
          {resultado ? (
            <TableroResultados resultado={resultado} config={config} />
          ) : (
            <EstadoVacio
              ejecutando={ejecutando}
              nEscenarios={config.nSimulaciones}
            />
          )}
        </section>
      </main>
      <AvisoInstitucional />
    </>
  );
}

export default function App() {
  return (
    <div>
      <Encabezado />
      <Routes>
        <Route path="/" element={<PaginaSimulador />} />
        <Route path="/metodologia" element={<Metodologia />} />
      </Routes>
      <PieLegal />
    </div>
  );
}
