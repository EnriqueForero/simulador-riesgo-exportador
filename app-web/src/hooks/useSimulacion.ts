/**
 * Hook de simulación: encapsula el ciclo de vida del Web Worker y expone
 * un contrato simple a la UI (simular / ejecutando / resultado / error).
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import type { ConfigSimulacion, ResultadoSimulacion } from '../engine/types';
import type { MensajeWorker } from '../worker/simulacion.worker';

export function useSimulacion(): {
  simular: (config: ConfigSimulacion) => void;
  ejecutando: boolean;
  resultado: ResultadoSimulacion | null;
  error: string | null;
} {
  const workerRef = useRef<Worker | null>(null);
  const [ejecutando, setEjecutando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoSimulacion | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(
    () => () => {
      workerRef.current?.terminate();
    },
    [],
  );

  const simular = useCallback((config: ConfigSimulacion) => {
    setEjecutando(true);
    setError(null);
    workerRef.current?.terminate();
    const worker = new Worker(
      new URL('../worker/simulacion.worker.ts', import.meta.url),
      { type: 'module' },
    );
    workerRef.current = worker;
    worker.onmessage = (evento: MessageEvent<MensajeWorker>) => {
      if (evento.data.ok) {
        setResultado(evento.data.resultado);
      } else {
        setError(evento.data.error);
      }
      setEjecutando(false);
    };
    worker.onerror = (evento) => {
      setError(evento.message || 'Error inesperado en el motor.');
      setEjecutando(false);
    };
    // structuredClone descarta funciones: la config es datos puros.
    worker.postMessage(JSON.parse(JSON.stringify(config)));
  }, []);

  return { simular, ejecutando, resultado, error };
}
