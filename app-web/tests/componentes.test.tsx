// @vitest-environment jsdom
/**
 * Pruebas de componente (React Testing Library). Cierran la deuda marcada
 * en el manual de frontend: verifican que los requisitos de gobernanza
 * —texto institucional, banner de no-calibrado, aviso de deslinde— se
 * RENDERIZAN de verdad, no solo que existen en el código.
 */

import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import '@testing-library/jest-dom/vitest';

import App from '../src/App';
import { AvisoInstitucional } from '../src/components/AvisoInstitucional';
import { Encabezado } from '../src/components/Encabezado';

function conRouter(ui: React.ReactElement, ruta = '/') {
  return render(<MemoryRouter initialEntries={[ruta]}>{ui}</MemoryRouter>);
}

describe('Encabezado', () => {
  it('muestra el texto institucional exacto solicitado', () => {
    conRouter(<Encabezado />);
    expect(
      screen.getByText(/Gerencia de Inteligencia Comercial · Coordinación de Analítica · Herramienta interna de análisis/),
    ).toBeInTheDocument();
  });

  it('ofrece navegación al simulador y a la metodología', () => {
    conRouter(<Encabezado />);
    expect(screen.getByRole('link', { name: 'Simulador' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Metodología' })).toHaveAttribute('href', '/metodologia');
  });

  it('incluye el logotipo institucional con texto alternativo', () => {
    conRouter(<Encabezado />);
    expect(
      screen.getByAltText(/ProColombia/),
    ).toBeInTheDocument();
  });
});

describe('AvisoInstitucional', () => {
  it('deslinda la responsabilidad de ProColombia y marca uso interno', () => {
    render(<AvisoInstitucional />);
    expect(screen.getByText(/uso interno estricto/i)).toBeInTheDocument();
    expect(
      screen.getByText(/no constituye ni debe interpretarse como asesoría/i),
    ).toBeInTheDocument();
  });
});

describe('App (integración de rutas)', () => {
  it('en la raíz muestra el banner de parámetros no calibrados con conteo (demo es ILUSTRATIVO)', () => {
    conRouter(<App />, '/');
    expect(screen.getByText(/Parámetros no calibrados \(6 de 6/)).toBeInTheDocument();
  });

  it('ofrece guardar y cargar la configuración (persistencia para uso real)', () => {
    conRouter(<App />, '/');
    expect(
      screen.getByRole('button', { name: /Guardar configuración \(JSON\)/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Cargar configuración/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText('Archivo de configuración'),
    ).toBeInTheDocument();
  });

  it('en /metodologia muestra la guía de calibración que responde "¿qué debo hacer de mi parte?"', () => {
    conRouter(<App />, '/metodologia');
    expect(
      screen.getByRole('heading', { name: /¿Qué debo hacer de mi parte\?/i }),
    ).toBeInTheDocument();
  });
});
