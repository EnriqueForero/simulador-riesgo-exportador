/**
 * Aviso institucional. Deslinde de responsabilidad de uso interno de
 * ProColombia, adaptado a lo que la herramienta efectivamente hace
 * (estimar una distribución bajo supuestos declarados, no asesorar).
 * Es una barrera de expectativas, no un adorno legal.
 */

export function AvisoInstitucional() {
  return (
    <section className="aviso" aria-label="Aviso institucional">
      <div className="aviso__interior">
        <span className="aviso__sello">Aviso institucional</span>
        <p className="aviso__lead">
          Este aplicativo es de <strong>uso interno estricto de
          ProColombia</strong>. No debe circularse externamente. La
          información es de orientación y guía general.
        </p>
        <p>
          Ha sido elaborado por ProColombia con fines exclusivamente
          informativos y orientativos. Estima la distribución de utilidad de
          una operación de exportación a partir de los supuestos que el
          usuario declara en la configuración; su calidad depende por
          completo de esos insumos. La mención de productos, mercados o
          terceros no implica recomendación ni endoso. Las referencias a
          fuentes externas no suponen respaldo a su contenido. Los datos
          corresponden a las condiciones y supuestos vigentes al momento de
          ejecutar la simulación, sin que ProColombia asuma obligación de
          actualización posterior.
        </p>
        <p>
          En la máxima medida permitida por la legislación aplicable, ni
          ProColombia ni sus directivos, colaboradores o contratistas serán
          responsables por cualquier daño o perjuicio derivado del uso,
          interpretación o confianza depositada en la información aquí
          contenida. Este aplicativo <strong>no constituye ni debe
          interpretarse como asesoría legal, financiera, tributaria,
          comercial, de inversión o de cualquier otra índole
          profesional</strong>. El usuario asume de manera exclusiva la
          responsabilidad y el riesgo de dicho uso, y le corresponde
          verificar de forma independiente los datos antes de fundamentar en
          ellos cualquier decisión.
        </p>
      </div>
    </section>
  );
}
