/**
 * Guardar y cargar la ConfigSimulacion como archivo JSON. Es la pieza
 * que hace viable el uso real: un analista calibra una vez, guarda
 * "aguacate_eeuu.json" en la carpeta del equipo, y la vuelve a cargar la
 * próxima semana — sin retipear nada y sin perder la trazabilidad de
 * fuentes. Capa PURA (sin DOM): la UI solo la envuelve, y las pruebas la
 * ejercitan directo.
 */

import { VERSION_MODELO, type ConfigSimulacion } from '../engine/types';
import { validarConfig } from '../engine/validacion';

/** Envoltura del archivo: la config + metadatos de auditoría. */
interface ArchivoConfig {
  tipo: 'config-simulador-riesgo';
  versionModelo: string;
  guardadoIso: string;
  config: ConfigSimulacion;
}

/** Serializa la configuración con metadatos de auditoría. */
export function serializarConfig(config: ConfigSimulacion): string {
  const archivo: ArchivoConfig = {
    tipo: 'config-simulador-riesgo',
    versionModelo: VERSION_MODELO,
    guardadoIso: new Date().toISOString(),
    config,
  };
  return JSON.stringify(archivo, null, 2);
}

/** Nombre de archivo sugerido, legible y sin caracteres problemáticos. */
export function nombreArchivoConfig(config: ConfigSimulacion): string {
  const producto = config.ficha.producto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || 'operacion';
  const fecha = new Date().toISOString().slice(0, 10);
  return `config_${producto}_${fecha}.json`;
}

export type ResultadoCarga =
  | { ok: true; config: ConfigSimulacion; versionArchivo: string | null }
  | { ok: false; error: string };

/**
 * Interpreta el texto de un archivo de configuración y lo valida con el
 * MISMO validador del motor (fail-fast): si el archivo declara un
 * arancel sin variable, un bootstrap con 5 datos o correlaciones
 * imposibles, se rechaza aquí con el mensaje pedagógico del motor, no al
 * momento de simular. Acepta tanto la envoltura {tipo, config} como una
 * ConfigSimulacion "desnuda" (p. ej. editada a mano).
 */
export function parsearConfig(texto: string): ResultadoCarga {
  let crudo: unknown;
  try {
    crudo = JSON.parse(texto);
  } catch {
    return {
      ok: false,
      error:
        'El archivo no es JSON válido. ¿Seleccionó el archivo correcto? ' +
        'Debe ser una configuración guardada desde esta herramienta.',
    };
  }
  if (typeof crudo !== 'object' || crudo === null) {
    return { ok: false, error: 'El archivo no contiene una configuración.' };
  }

  const objeto = crudo as Record<string, unknown>;
  const esEnvoltura =
    objeto.tipo === 'config-simulador-riesgo' &&
    typeof objeto.config === 'object' &&
    objeto.config !== null;
  const candidata = (esEnvoltura ? objeto.config : crudo) as ConfigSimulacion;
  const versionArchivo = esEnvoltura
    ? String(objeto.versionModelo ?? '') || null
    : null;

  try {
    validarConfig(candidata);
  } catch (e) {
    return {
      ok: false,
      error:
        'La configuración del archivo no pasa la validación del motor: ' +
        (e instanceof Error ? e.message : String(e)),
    };
  }
  return { ok: true, config: candidata, versionArchivo };
}
