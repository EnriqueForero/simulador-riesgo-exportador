/**
 * Pie legal: límites del modelo y fuentes oficiales de calibración.
 * Estos textos no son decorativos: son la condición de uso responsable
 * de la herramienta (requisito de gobernanza del rediseño).
 */

import { VERSION_MODELO } from '../engine/types';

export function PieLegal() {
  return (
    <footer className="pie">
      <div className="pie__interior">
        <div>
          <h3>Límites del modelo</h3>
          <p>
            Esta herramienta estima la distribución de utilidad de una
            operación bajo los supuestos declarados en la configuración. No
            predice el futuro, no calcula una «probabilidad de éxito
            exportador», no garantiza rentabilidad y no sustituye asesoría
            financiera, cambiaria, aduanera ni legal. Si los insumos no
            están calibrados con fuentes verificables, el resultado es solo
            un ejercicio ilustrativo. Simplificaciones declaradas: base
            gravable del arancel aproximada por el valor de la mercancía,
            Incoterms reducidos a FOB/CFR/CIF/DDP y costo financiero
            aplicado sobre los costos en COP.
          </p>
        </div>
        <div>
          <h3>Fuentes para calibrar</h3>
          <ul>
            <li>
              {/* Para cambiar este enlace en el futuro: edite esta URL
                  aquí, en src/components/PieLegal.tsx. El enlace directo a
                  la serie TRM del BanRep cambia con frecuencia; por eso se
                  usa la página general, que es estable. */}
              <a
                href="https://www.banrep.gov.co/"
                target="_blank"
                rel="noreferrer"
              >
                TRM oficial — Banco de la República
              </a>
            </li>
            <li>
              <a
                href="https://www.dian.gov.co/"
                target="_blank"
                rel="noreferrer"
              >
                Arancel por subpartida — DIAN
              </a>
            </li>
            <li>
              <a
                href="https://www.dane.gov.co/index.php/estadisticas-por-tema/comercio-internacional/exportaciones"
                target="_blank"
                rel="noreferrer"
              >
                Estadísticas de exportación — DANE
              </a>
            </li>
            <li>Costos, mermas y comisiones: registros del exportador</li>
          </ul>
          <p style={{ marginTop: 10 }}>
            Modelo v{VERSION_MODELO} · resultados reproducibles por semilla ·
            uso interno.
          </p>
        </div>
      </div>
    </footer>
  );
}
