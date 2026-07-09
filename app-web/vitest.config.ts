import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Los tests de paridad corren 300.000 escenarios Monte Carlo cada
    // uno contra goldens de Python: necesitan más que los 5 s por defecto.
    testTimeout: 240_000,
    // globals habilita el afterEach global que React Testing Library usa
    // para limpiar el DOM entre pruebas (evita fugas de elementos).
    globals: true,
  },
});
