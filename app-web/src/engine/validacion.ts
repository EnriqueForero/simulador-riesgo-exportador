/**
 * Validación fail-fast — espejo de `config.py` (validación de
 * configuración) y del control de rangos económicos de `motor.py`.
 *
 * Filosofía idéntica al paquete Python: si una distribución mal elegida
 * produce valores económicamente absurdos (aranceles negativos, mermas
 * mayores al 100 %), el motor FALLA con mensaje pedagógico en lugar de
 * simular basura con apariencia científica.
 */

import { cholesky, construirMatrizCorrelacion } from './linalg';
import type { ConfigSimulacion, NombreVariable, VariableAleatoria } from './types';
import {
  MIN_DATOS_BOOTSTRAP,
  MIN_SIMULACIONES,
  REGLAS_INCOTERM,
  VARIABLES_REQUERIDAS,
} from './types';

const TOLERANCIA_SUMA_PROBS = 1e-6;

/** Rangos económicos admisibles post-muestreo (idéntico a motor.py). */
export const RANGOS_VALIDOS: Record<
  NombreVariable,
  { minimo: number; maximo: number; sugerencia: string }
> = {
  precio_usd_ton: {
    minimo: 0,
    maximo: Infinity,
    sugerencia: 'use lognormal o normal_truncada',
  },
  trm: {
    minimo: 0,
    maximo: Infinity,
    sugerencia: 'use lognormal, bootstrap o normal_truncada',
  },
  flete_usd: {
    minimo: 0,
    maximo: Infinity,
    sugerencia: 'use pert, lognormal o triangular',
  },
  seguro_usd: {
    minimo: 0,
    maximo: Infinity,
    sugerencia: 'use constante, pert o triangular',
  },
  merma_pct: {
    minimo: 0,
    maximo: 1,
    sugerencia: 'use beta o uniforme acotada en [0, 1)',
  },
  arancel_pct: {
    minimo: 0,
    maximo: 1,
    sugerencia: "use 'discreta' con escenarios de política",
  },
};

function exigir(condicion: boolean, mensaje: string): void {
  if (!condicion) throw new Error(mensaje);
}

function validarVariable(v: VariableAleatoria): void {
  const p = v.parametros;
  const n = (k: string) => p[k] as number;
  switch (v.distribucion) {
    case 'normal':
    case 'lognormal':
      exigir(n('desviacion') > 0, `'${v.nombre}': desviacion debe ser > 0.`);
      if (v.distribucion === 'lognormal') {
        exigir(n('media') > 0, `'${v.nombre}': media debe ser > 0.`);
      }
      break;
    case 'normal_truncada':
      exigir(n('desviacion') > 0, `'${v.nombre}': desviacion debe ser > 0.`);
      exigir(
        n('minimo') < n('maximo'),
        `'${v.nombre}': minimo debe ser < maximo.`,
      );
      break;
    case 'triangular':
    case 'pert':
      exigir(
        n('minimo') <= n('moda') && n('moda') <= n('maximo'),
        `'${v.nombre}': se requiere minimo <= moda <= maximo.`,
      );
      exigir(
        n('minimo') < n('maximo'),
        `'${v.nombre}': minimo debe ser < maximo.`,
      );
      break;
    case 'beta':
      exigir(n('alfa') > 0 && n('beta') > 0,
        `'${v.nombre}': alfa y beta deben ser > 0.`);
      exigir(
        n('minimo') < n('maximo'),
        `'${v.nombre}': minimo debe ser < maximo.`,
      );
      break;
    case 'uniforme':
      exigir(
        n('minimo') < n('maximo'),
        `'${v.nombre}': minimo debe ser < maximo.`,
      );
      break;
    case 'discreta': {
      const valores = p['valores'] as number[];
      const probs = p['probabilidades'] as number[];
      exigir(
        Array.isArray(valores) &&
          Array.isArray(probs) &&
          valores.length === probs.length &&
          valores.length > 0,
        `'${v.nombre}': valores y probabilidades deben tener la misma ` +
          `longitud no nula.`,
      );
      exigir(
        probs.every((x) => x >= 0),
        `'${v.nombre}': probabilidades negativas.`,
      );
      const suma = probs.reduce((s, x) => s + x, 0);
      exigir(
        Math.abs(suma - 1) <= TOLERANCIA_SUMA_PROBS,
        `'${v.nombre}': las probabilidades suman ${suma.toFixed(6)}, ` +
          `deben sumar 1.`,
      );
      break;
    }
    case 'bootstrap': {
      const datos = p['datos'] as number[];
      exigir(
        Array.isArray(datos) && datos.length >= MIN_DATOS_BOOTSTRAP,
        `'${v.nombre}': bootstrap requiere >= ${MIN_DATOS_BOOTSTRAP} ` +
          `observaciones; hay ${Array.isArray(datos) ? datos.length : 0}. ` +
          `Con menos datos, use una distribución paramétrica.`,
      );
      exigir(
        datos.every((x) => Number.isFinite(x)),
        `'${v.nombre}': datos bootstrap con valores no numéricos.`,
      );
      break;
    }
    case 'constante':
      exigir(
        Number.isFinite(p['valor'] as number),
        `'${v.nombre}': 'valor' debe ser numérico.`,
      );
      break;
  }
}

/** Valida la configuración completa ANTES de gastar cómputo. */
export function validarConfig(config: ConfigSimulacion): void {
  const declaradas = Object.keys(config.variables);
  for (const requerida of VARIABLES_REQUERIDAS) {
    exigir(
      declaradas.includes(requerida),
      `Falta la variable requerida '${requerida}'. Si es fija, ` +
        `declárela con distribución 'constante'.`,
    );
  }
  for (const [clave, variable] of Object.entries(config.variables)) {
    exigir(
      clave === variable.nombre,
      `Clave '${clave}' no coincide con nombre '${variable.nombre}'.`,
    );
    validarVariable(variable);
  }
  exigir(
    config.nSimulaciones >= MIN_SIMULACIONES,
    `nSimulaciones debe ser >= ${MIN_SIMULACIONES.toLocaleString('es-CO')}; ` +
      `con menos, los percentiles extremos no son confiables.`,
  );
  exigir(
    config.umbralAlertaPerdida > 0 && config.umbralAlertaPerdida < 1,
    'umbralAlertaPerdida debe estar en (0, 1).',
  );
  const f = config.ficha;
  exigir(f.incoterm in REGLAS_INCOTERM, `Incoterm '${f.incoterm}' no soportado.`);
  exigir(f.volumenTon > 0, 'volumenTon debe ser > 0.');
  exigir(f.costoProduccionCopTon >= 0, 'costoProduccionCopTon debe ser >= 0.');
  exigir(f.costosFijosCop >= 0, 'costosFijosCop debe ser >= 0.');
  exigir(
    f.comisionPct >= 0 && f.comisionPct < 1,
    'comisionPct debe estar en [0, 1).',
  );
  exigir(f.plazoPagoDias >= 0, 'plazoPagoDias debe ser >= 0.');
  exigir(f.tasaFinancieraEa >= 0, 'tasaFinancieraEa debe ser >= 0.');
  if (config.cobertura) {
    exigir(
      config.cobertura.pctCubierto >= 0 && config.cobertura.pctCubierto <= 1,
      'cobertura.pctCubierto debe estar en [0, 1].',
    );
    exigir(config.cobertura.tasaForward > 0,
      'cobertura.tasaForward debe ser > 0.');
  }
  for (const { a, b, rho } of config.correlaciones) {
    exigir(a !== b, 'No se permite correlación de una variable consigo misma.');
    exigir(
      declaradas.includes(a) && declaradas.includes(b),
      `Correlación referencia variable inexistente ('${a}', '${b}').`,
    );
    exigir(rho > -1 && rho < 1, `rho(${a},${b})=${rho} fuera de (-1, 1).`);
  }
  // La matriz debe ser definida-positiva YA, no tras generar millones
  // de números. cholesky lanza con mensaje claro si no lo es.
  cholesky(construirMatrizCorrelacion(config));
}

/** Verifica rangos económicos post-muestreo (Trust but Verify). */
export function validarMuestras(
  muestras: Record<NombreVariable, Float64Array>,
): void {
  for (const nombre of Object.keys(RANGOS_VALIDOS) as NombreVariable[]) {
    const { minimo, maximo, sugerencia } = RANGOS_VALIDOS[nombre];
    const valores = muestras[nombre];
    let fuera = 0;
    for (let i = 0; i < valores.length; i += 1) {
      if (valores[i] < minimo || valores[i] > maximo) fuera += 1;
    }
    if (fuera > 0) {
      throw new Error(
        `'${nombre}': ${fuera.toLocaleString('es-CO')} de ` +
          `${valores.length.toLocaleString('es-CO')} escenarios fuera del ` +
          `rango económico [${minimo}, ${maximo}). La distribución elegida ` +
          `es inadecuada para esta variable — ${sugerencia}. (Este control ` +
          `existe porque la propuesta original modelaba el arancel como ` +
          `Normal, lo cual produce aranceles negativos.)`,
      );
    }
  }
}
