/**
 * Pruebas de guardar/cargar configuración. Verifican el ciclo completo
 * (serializar → parsear → misma config) y que la carga rechaza, con el
 * mensaje pedagógico del motor, archivos corruptos o inválidos — la
 * validación ocurre AL CARGAR, no al simular.
 */

import { describe, expect, it } from 'vitest';

import { configDemo } from '../src/data/presets';
import {
  nombreArchivoConfig,
  parsearConfig,
  serializarConfig,
} from '../src/utils/configArchivo';

describe('configArchivo — ciclo guardar/cargar', () => {
  it('ida y vuelta: la config cargada es idéntica a la guardada', () => {
    const original = configDemo();
    const resultado = parsearConfig(serializarConfig(original));
    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      expect(resultado.config).toEqual(original);
      expect(resultado.versionArchivo).not.toBeNull();
    }
  });

  it('acepta también una ConfigSimulacion "desnuda" (sin envoltura)', () => {
    const resultado = parsearConfig(JSON.stringify(configDemo()));
    expect(resultado.ok).toBe(true);
    if (resultado.ok) expect(resultado.versionArchivo).toBeNull();
  });

  it('rechaza JSON malformado con mensaje claro', () => {
    const resultado = parsearConfig('{esto no es json');
    expect(resultado.ok).toBe(false);
    if (!resultado.ok) expect(resultado.error).toMatch(/JSON válido/);
  });

  it('rechaza una config a la que le falta una variable requerida', () => {
    const rota = configDemo() as unknown as {
      variables: Record<string, unknown>;
    };
    delete rota.variables.merma_pct;
    const resultado = parsearConfig(JSON.stringify(rota));
    expect(resultado.ok).toBe(false);
    if (!resultado.ok) expect(resultado.error).toMatch(/merma_pct|Faltan/i);
  });

  it('rechaza bootstrap con menos de 30 datos (fail-fast al cargar)', () => {
    const config = configDemo();
    config.variables.trm = {
      nombre: 'trm',
      distribucion: 'bootstrap',
      parametros: { datos: [3900, 3910, 3920] },
      fuente: 'prueba',
    };
    const resultado = parsearConfig(JSON.stringify(config));
    expect(resultado.ok).toBe(false);
    if (!resultado.ok) expect(resultado.error).toMatch(/bootstrap/i);
  });

  it('el nombre de archivo sugerido es legible y seguro', () => {
    const config = configDemo();
    config.ficha.producto = 'Aguacate Hass — exportación #1 (2026)';
    const nombre = nombreArchivoConfig(config);
    expect(nombre).toMatch(/^config_aguacate_hass_exportacion_1_2026_\d{4}-\d{2}-\d{2}\.json$/);
  });
});
