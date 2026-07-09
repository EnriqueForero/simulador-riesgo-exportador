/**
 * Campo numérico con estado de texto local: permite escritura fluida
 * ("2." o "0,3" a medio teclear) sin pelear con el estado controlado.
 * Acepta coma o punto decimal (convención es-CO) y soporta `escala`
 * para editar fracciones como porcentajes (escala=100).
 */

import { useRef, useState } from 'react';

interface Props {
  etiqueta: string;
  valor: number;
  onCambiar: (valor: number) => void;
  sufijo?: string;
  ayuda?: string;
  completo?: boolean;
  escala?: number;
  min?: number;
  max?: number;
}

function aTexto(valor: number): string {
  if (!Number.isFinite(valor)) return '';
  return String(Math.round(valor * 1e9) / 1e9);
}

export function CampoNumero({
  etiqueta,
  valor,
  onCambiar,
  sufijo,
  ayuda,
  completo,
  escala = 1,
  min,
  max,
}: Props) {
  const mostrado = valor * escala;
  const [texto, setTexto] = useState(() => aTexto(mostrado));
  const externo = useRef(mostrado);

  // Sincronización con cambios externos (p. ej. «Restablecer caso demo»)
  // sin interferir con la escritura en curso — patrón de estado derivado.
  if (mostrado !== externo.current) {
    externo.current = mostrado;
    if (Number(texto.replace(',', '.')) !== mostrado) {
      setTexto(aTexto(mostrado));
    }
  }

  const manejarCambio = (t: string) => {
    setTexto(t);
    const numero = Number(t.replace(',', '.'));
    if (t.trim() === '' || !Number.isFinite(numero)) return;
    if (min !== undefined && numero < min) return;
    if (max !== undefined && numero > max) return;
    externo.current = numero;
    onCambiar(numero / escala);
  };

  return (
    <label
      className={`campo${completo ? ' campo--completo' : ''}${
        sufijo ? ' campo--con-sufijo' : ''
      }`}
    >
      <span className="campo__etiqueta">{etiqueta}</span>
      <span className="campo__control">
        <input
          type="text"
          inputMode="decimal"
          value={texto}
          onChange={(e) => manejarCambio(e.target.value)}
          onBlur={() => setTexto(aTexto(externo.current))}
        />
        {sufijo && <span className="campo__sufijo">{sufijo}</span>}
      </span>
      {ayuda && <span className="campo__ayuda">{ayuda}</span>}
    </label>
  );
}
