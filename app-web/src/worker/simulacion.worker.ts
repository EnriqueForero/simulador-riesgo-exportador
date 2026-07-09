/**
 * Web Worker de simulación: ejecuta el motor fuera del hilo principal
 * para que la interfaz nunca se congele (100.000 escenarios ≈ 1-2 s;
 * 1.000.000 ≈ 5-10 s según el equipo).
 */

import { ejecutarSimulacion } from '../engine/simulador';
import type { ConfigSimulacion, ResultadoSimulacion } from '../engine/types';

export type MensajeWorker =
  | { ok: true; resultado: ResultadoSimulacion }
  | { ok: false; error: string };

// En el contexto del worker, postMessage recibe un solo argumento; el
// tipado DOM de `self` (Window) exige dos, así que se acota localmente.
const publicar = (mensaje: MensajeWorker): void => {
  (self as unknown as { postMessage(m: MensajeWorker): void }).postMessage(
    mensaje,
  );
};

self.onmessage = (evento: MessageEvent<ConfigSimulacion>) => {
  try {
    publicar({ ok: true, resultado: ejecutarSimulacion(evento.data) });
  } catch (error) {
    publicar({
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
