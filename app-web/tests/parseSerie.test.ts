/**
 * Pruebas del parser de series pegadas. El caso crítico es el formato
 * colombiano: el parser anterior leía "3909,50" como DOS números
 * (3909 y 50) — corrupción silenciosa de datos reales de TRM. Estas
 * pruebas fijan el contrato para que eso no pueda volver a pasar.
 */

import { describe, expect, it } from 'vitest';

import { parseSerie } from '../src/utils/parseSerie';

describe('parseSerie — formatos reales', () => {
  it('coma decimal colombiana: "3909,50" es UN número, no dos', () => {
    expect(parseSerie('3909,50')).toEqual([3909.5]);
  });

  it('formato BanRep completo con miles: "3.909,50" → 3909.5', () => {
    expect(parseSerie('3.909,50')).toEqual([3909.5]);
  });

  it('formato estadounidense: "4,062.15" → 4062.15', () => {
    expect(parseSerie('4,062.15')).toEqual([4062.15]);
  });

  it('punto decimal simple: "3909.50" → 3909.5', () => {
    expect(parseSerie('3909.50')).toEqual([3909.5]);
  });

  it('varios puntos = miles: "1.234.567" → 1234567', () => {
    expect(parseSerie('1.234.567')).toEqual([1234567]);
  });

  it('serie multilínea mezclada (pegada de Excel)', () => {
    expect(parseSerie('3900\n3910,25\n3920.5\n4.062,15')).toEqual([
      3900, 3910.25, 3920.5, 4062.15,
    ]);
  });

  it('lista con comas y espacios (uso previo de la app): "0, 0.05, 0.10"', () => {
    expect(parseSerie('0, 0.05, 0.10')).toEqual([0, 0.05, 0.1]);
  });

  it('lista pegada sin espacios: "0,0.05,0.10"', () => {
    expect(parseSerie('0,0.05,0.10')).toEqual([0, 0.05, 0.1]);
  });

  it('varias comas sin puntos = separadores: "3900,3910,3920"', () => {
    expect(parseSerie('3900,3910,3920')).toEqual([3900, 3910, 3920]);
  });

  it('símbolo de moneda y espacio duro: "$ 4.062,15"', () => {
    expect(parseSerie('$ 4.062,15')).toEqual([4062.15]);
  });

  it('texto vacío → lista vacía (no error)', () => {
    expect(parseSerie('')).toEqual([]);
    expect(parseSerie('   \n  ')).toEqual([]);
  });

  it('basura no numérica → null (nunca descarta en silencio)', () => {
    expect(parseSerie('3900\nabc\n3920')).toBeNull();
  });

  it('negativos y punto y coma como separador', () => {
    expect(parseSerie('-1,5; 2,5; -0.25')).toEqual([-1.5, 2.5, -0.25]);
  });
});
