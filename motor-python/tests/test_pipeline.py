"""Tests del pipeline — se ejecutan con `python tests/test_pipeline.py`.

Sin dependencia de pytest para que corran igual en Colab. Cubren:
1. Smoke del pipeline completo (validacion.ejecutar_smoke_test).
2. Fail Fast pedagógico: el error metodológico de la propuesta original
   (arancel ~ Normal) DEBE ser rechazado por el motor.
3. Reglas Incoterm: bajo FOB la utilidad no depende del flete.
4. Cobertura total: la utilidad deja de depender de la TRM.
5. Serialización to_dict apta para la fase API (json.dumps sin error).
"""

from __future__ import annotations

import json
import sys
import tempfile
from dataclasses import replace
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from simulador_riesgo import (
    CoberturaForward,
    SimuladorRiesgoExportador,
    VariableAleatoria,
    ejecutar_smoke_test,
)
from simulador_riesgo.demo import construir_config_demo

N_TEST = 5_000


def test_smoke() -> None:
    config = construir_config_demo(n_simulaciones=N_TEST)
    ejecutar_smoke_test(config)


def test_rechaza_arancel_normal() -> None:
    """El error de la propuesta original debe fallar con mensaje claro."""
    config = construir_config_demo(n_simulaciones=N_TEST)
    arancel_malo = VariableAleatoria(
        nombre="arancel_pct",
        distribucion="normal",
        parametros={"media": 0.05, "desviacion": 0.02},
        fuente="reproduce el error de la propuesta original",
    )
    variables = dict(config.variables)
    variables["arancel_pct"] = arancel_malo
    with tempfile.TemporaryDirectory() as tmp:
        config_malo = replace(config, variables=variables, workspace=tmp)
        try:
            SimuladorRiesgoExportador(config_malo).ejecutar(forzar=True)
        except ValueError as exc:
            assert "arancel_pct" in str(exc), "Mensaje no identifica variable."
            print("✅ test_rechaza_arancel_normal: el motor rechazó el "
                  "arancel Normal con mensaje pedagógico.")
            return
    raise AssertionError(
        "El motor aceptó un arancel Normal con valores negativos: el "
        "control de rangos económicos no está funcionando."
    )


def test_incoterm_fob_ignora_flete() -> None:
    """Bajo FOB el exportador no paga flete: rho(flete, utilidad) ~ 0."""
    with tempfile.TemporaryDirectory() as tmp:
        config = construir_config_demo(n_simulaciones=N_TEST, workspace=tmp)
        ficha_fob = replace(config.ficha, incoterm="FOB")
        config_fob = replace(config, ficha=ficha_fob)
        resultado = SimuladorRiesgoExportador(config_fob).ejecutar(
            forzar=True
        )
    tornado = resultado.tornado.set_index("variable")
    rho_flete = abs(tornado.loc["flete_usd", "rho_spearman"])
    # No exactamente 0: flete correlaciona con precio (0.30) y el precio
    # sí mueve la utilidad. La cota verifica que no haya efecto DIRECTO
    # (el rho residual es solo el inducido por la correlación declarada).
    assert rho_flete < 0.45, (
        f"Bajo FOB, |rho(flete)|={rho_flete:.2f}: el flete está entrando "
        f"como costo directo cuando no debería."
    )
    rho_arancel = abs(tornado.loc["arancel_pct", "rho_spearman"])
    assert rho_arancel < 0.05, (
        f"Bajo FOB el arancel no lo paga el exportador; "
        f"|rho|={rho_arancel:.3f}."
    )
    print("✅ test_incoterm_fob_ignora_flete: reglas Incoterm correctas.")


def test_cobertura_total_elimina_riesgo_trm() -> None:
    """Con 100 % cubierto a tasa forward, la TRM simulada es irrelevante."""
    with tempfile.TemporaryDirectory() as tmp:
        config = construir_config_demo(n_simulaciones=N_TEST, workspace=tmp)
        cobertura = CoberturaForward(pct_cubierto=1.0, tasa_forward=4_100.0)
        config_cub = replace(config, cobertura=cobertura)
        resultado = SimuladorRiesgoExportador(config_cub).ejecutar(
            forzar=True
        )
    tornado = resultado.tornado.set_index("variable")
    rho_trm = abs(tornado.loc["trm", "rho_spearman"])
    assert rho_trm < 0.05, (
        f"Con cobertura total, |rho(trm)|={rho_trm:.3f} debería ser ~0."
    )
    trm_criticas = resultado.resultados["trm_critica"]
    assert trm_criticas.isna().all(), (
        "Con cobertura total la TRM crítica no está definida (NaN)."
    )
    print("✅ test_cobertura_total_elimina_riesgo_trm: cobertura correcta.")


def test_serializacion_api() -> None:
    """to_dict() debe producir JSON válido para la Fase 2 (API)."""
    with tempfile.TemporaryDirectory() as tmp:
        config = construir_config_demo(n_simulaciones=N_TEST, workspace=tmp)
        resultado = SimuladorRiesgoExportador(config).ejecutar(forzar=True)
    carga = json.dumps(resultado.to_dict(), ensure_ascii=False)
    assert len(carga) > 1_000, "Payload sospechosamente pequeño."
    recuperado = json.loads(carga)
    assert "metricas" in recuperado and "histograma" in recuperado
    print("✅ test_serializacion_api: payload JSON válido para la API.")


if __name__ == "__main__":
    test_smoke()
    test_rechaza_arancel_normal()
    test_incoterm_fob_ignora_flete()
    test_cobertura_total_elimina_riesgo_trm()
    test_serializacion_api()
    print("\n🏁 TODOS LOS TESTS SUPERADOS")
