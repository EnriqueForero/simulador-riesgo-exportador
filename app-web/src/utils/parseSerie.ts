/**
 * Parser de series numéricas pegadas por el usuario (Excel, CSV del
 * Banco de la República, listas a mano). El reto real es el formato
 * colombiano: "3.909,50" usa punto de miles y coma decimal, y el parser
 * ingenuo (split por comas) lo corrompía en silencio: "3909,50" se leía
 * como DOS números (3909 y 50). Reglas deterministas, documentadas:
 *
 * 1. Separadores de VALORES: espacios, saltos de línea, tabulaciones y
 *    punto y coma. La coma solo separa valores cuando el token tiene
 *    varias comas y ninguna estructura decimal clara.
 * 2. Dentro de un token:
 *    - '.' y ',' presentes, uno de cada uno → el de más a la derecha es
 *      el decimal; el otro es de miles ("3.909,50" → 3909.5;
 *      "4,062.15" → 4062.15).
 *    - '.' y ',' presentes, varios de alguno → es una lista pegada sin
 *      espacios ("0,0.05,0.10") → se separa por comas y se reprocesa.
 *    - Solo comas: una → decimal ("3909,50" → 3909.5); varias → lista
 *      ("3900,3910,3920" → tres valores).
 *    - Solo puntos: uno → decimal ("3909.50"); varios → puntos de miles
 *      ("1.234.567" → 1234567).
 * 3. Se ignoran símbolos de moneda ($) y espacios duros.
 *
 * Ambigüedad asumida y documentada: "1,234" se interpreta como 1.234
 * (decimal, convención es-CO), no como mil doscientos treinta y cuatro.
 * Recomendación en la UI: un valor por línea.
 */

function parsearToken(token: string): number[] | null {
  const limpio = token
    .replace(/[$\u00A0\s]/g, '')
    .replace(/^[,;]+|[,;]+$/g, '');
  if (limpio.length === 0) return [];

  const comas = (limpio.match(/,/g) ?? []).length;
  const puntos = (limpio.match(/\./g) ?? []).length;

  let normalizado = limpio;
  if (comas > 0 && puntos > 0) {
    if (comas === 1 && puntos === 1) {
      // Uno de cada uno: el de más a la derecha es el decimal.
      const decimalEsComa = limpio.lastIndexOf(',') > limpio.lastIndexOf('.');
      normalizado = decimalEsComa
        ? limpio.replace(/\./g, '').replace(',', '.')
        : limpio.replace(/,/g, '');
    } else {
      // Lista pegada sin espacios: separar por comas y reprocesar.
      const partes = limpio.split(',').map(parsearToken);
      if (partes.some((p) => p === null)) return null;
      return partes.flat() as number[];
    }
  } else if (comas > 1) {
    const partes = limpio.split(',').map(parsearToken);
    if (partes.some((p) => p === null)) return null;
    return partes.flat() as number[];
  } else if (comas === 1) {
    normalizado = limpio.replace(',', '.');
  } else if (puntos > 1) {
    normalizado = limpio.replace(/\./g, '');
  }

  const n = Number(normalizado);
  return Number.isFinite(n) ? [n] : null;
}

/**
 * Convierte texto pegado en una lista de números.
 *
 * @returns La lista (posiblemente vacía) o `null` si algún fragmento no
 *   es interpretable como número — nunca descarta valores en silencio.
 */
export function parseSerie(texto: string): number[] | null {
  const tokens = texto
    .split(/[;\n\t ]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
  const resultado: number[] = [];
  for (const token of tokens) {
    const valores = parsearToken(token);
    if (valores === null) return null;
    resultado.push(...valores);
  }
  return resultado;
}
