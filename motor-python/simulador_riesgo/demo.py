"""Simulador de Riesgo y Margen Exportador — Configuración demo.

Caso pedagógico: 20 toneladas de aguacate hass a Estados Unidos, DDP.
Es la versión CORREGIDA del caso hipotético de la propuesta original:

  Error original                  ->  Corrección aplicada aquí
  ------------------------------      --------------------------------
  Precio ~ Normal (cola simétrica) ->  Lognormal (soporte positivo)
  Flete ~ Normal (simétrico)       ->  PERT con cola derecha pesada
  Arancel ~ Normal(5 %, 2 %)       ->  Escenarios DISCRETOS de política
  Sin TRM en el modelo             ->  TRM lognormal (o bootstrap CSV)
  Merma fija implícita             ->  Beta acotada en [0, 20 %]
  Variables independientes         ->  Correlación precio-flete declarada
  "72 %" y "0,5 % vs 12 %" a mano  ->  Métricas de UNA sola distribución

Todos los parámetros numéricos de la demo son ILUSTRATIVOS y están
marcados como tales en 'fuente'. Antes de uso institucional, cada
variable debe calibrarse con su fuente real (TRM: Banco de la República;
arancel: consulta DIAN por subpartida; precio/flete: series del usuario).

Author: GIC — ProColombia  Date: 2026-07-03  Version: 1.0.0
"""

from __future__ import annotations

from .config import ConfigSimulacion, FichaOperacion, VariableAleatoria

FUENTE_DEMO = "ILUSTRATIVO — calibrar con datos reales antes de uso"


def construir_config_demo(
    n_simulaciones: int = 100_000,
    semilla: int = 42,
    workspace: str = "./salidas_simulador",
) -> ConfigSimulacion:
    """Construye la configuración del caso demo aguacate → EE. UU.

    Args:
        n_simulaciones: Número de escenarios Monte Carlo.
        semilla: Semilla de reproducibilidad.
        workspace: Directorio para checkpoints y metadatos.

    Returns:
        ConfigSimulacion lista para SimuladorRiesgoExportador.
    """
    ficha = FichaOperacion(
        producto="Aguacate hass",
        mercado_destino="Estados Unidos",
        incoterm="DDP",
        volumen_ton=20.0,
        costo_produccion_cop_ton=5_500_000.0,
        costos_fijos_cop=25_000_000.0,
        comision_pct=0.03,
        plazo_pago_dias=60,
        tasa_financiera_ea=0.18,
    )
    variables = {
        "precio_usd_ton": VariableAleatoria(
            nombre="precio_usd_ton",
            distribucion="lognormal",
            parametros={"media": 2_500.0, "desviacion": 300.0},
            fuente=FUENTE_DEMO,
            unidad="USD/ton",
            descripcion="Precio internacional de venta por tonelada.",
        ),
        "trm": VariableAleatoria(
            nombre="trm",
            distribucion="lognormal",
            parametros={"media": 4_100.0, "desviacion": 250.0},
            fuente=(f"{FUENTE_DEMO}; producción: serie TRM oficial "
                    f"Banco de la República vía bootstrap"),
            unidad="COP/USD",
            descripcion="Tasa de cambio al monetizar la exportación.",
        ),
        "flete_usd": VariableAleatoria(
            nombre="flete_usd",
            distribucion="pert",
            parametros={"minimo": 3_200.0, "moda": 4_300.0,
                        "maximo": 7_500.0},
            fuente=f"{FUENTE_DEMO}; producción: cotizaciones navieras",
            unidad="USD/envío",
            descripcion="Flete internacional total; cola derecha pesada "
                        "por choques logísticos.",
        ),
        "seguro_usd": VariableAleatoria(
            nombre="seguro_usd",
            distribucion="constante",
            parametros={"valor": 350.0},
            fuente=f"{FUENTE_DEMO}; producción: póliza cotizada",
            unidad="USD/envío",
            descripcion="Seguro internacional de la carga.",
        ),
        "merma_pct": VariableAleatoria(
            nombre="merma_pct",
            distribucion="beta",
            parametros={"alfa": 2.0, "beta": 18.0, "minimo": 0.0,
                        "maximo": 0.20},
            fuente=f"{FUENTE_DEMO}; producción: histórico de calidad",
            unidad="fracción",
            descripcion="Pérdida de producto en tránsito (media ≈ 2 %).",
        ),
        "arancel_pct": VariableAleatoria(
            nombre="arancel_pct",
            distribucion="discreta",
            parametros={
                "valores": [0.00, 0.05, 0.10],
                "probabilidades": [0.85, 0.10, 0.05],
            },
            fuente=(f"{FUENTE_DEMO}; producción: arancel vigente por "
                    f"subpartida (consulta DIAN) + escenarios de política"),
            unidad="fracción ad valorem",
            descripcion="Escenarios discretos: statu quo 0 % y dos "
                        "escenarios de cambio de política comercial.",
        ),
    }
    correlaciones = [
        # Choques de demanda/logística globales tienden a mover precio y
        # flete en la misma dirección. Magnitud = juicio experto: DEBE
        # recalibrarse con series históricas antes de uso institucional.
        ("precio_usd_ton", "flete_usd", 0.30),
    ]
    return ConfigSimulacion(
        ficha=ficha,
        variables=variables,
        correlaciones=correlaciones,
        cobertura=None,
        n_simulaciones=n_simulaciones,
        semilla=semilla,
        workspace=workspace,
    )
