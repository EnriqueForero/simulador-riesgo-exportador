/**
 * Encabezado institucional. La "cinta" ámbar bajo el título es la firma
 * visual de la herramienta y se repite bajo cada sección del tablero.
 * Usa el logotipo real de ProColombia + Ministerio de Comercio.
 */

import { Link } from 'react-router-dom';

import { VERSION_MODELO } from '../engine/types';
import logoBlanco from '../assets/logos/procolombia-blanco.svg';

export function Encabezado() {
  return (
    <header className="encabezado">
      <div className="encabezado__interior">
        <div className="encabezado__titular">
          <img
            src={logoBlanco}
            alt="Ministerio de Comercio, Industria y Turismo · ProColombia"
            className="encabezado__logo"
          />
          <div>
            <p className="encabezado__ceja">
              Gerencia de Inteligencia Comercial · Coordinación de Analítica ·
              Herramienta interna de análisis
            </p>
            <h1>Simulador de Riesgo y Margen Exportador</h1>
            <span className="cinta" aria-hidden="true" />
          </div>
        </div>
        <div className="encabezado__meta">
          <nav className="encabezado__nav">
            <Link to="/">Simulador</Link>
            <Link to="/metodologia">Metodología</Link>
          </nav>
          <span className="chip">Modelo v{VERSION_MODELO}</span>
          <span className="chip">Paridad con motor Python verificada</span>
          <span>Monte Carlo · cópula gaussiana · cálculo local</span>
        </div>
      </div>
    </header>
  );
}
