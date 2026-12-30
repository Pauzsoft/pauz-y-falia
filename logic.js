// Cálculos de dinero y fechas. Leen los movimientos (mov) que carga app.js.
const S = (n) => (n < 0 ? "-" : "") + "S/ " + Math.abs(n).toFixed(2);
const f = (d) =>
  d.getFullYear() +
  "-" +
  String(d.getMonth() + 1).padStart(2, "0") +
  "-" +
  String(d.getDate()).padStart(2, "0");
const lunes = () => {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
};
const suma = (a, t) => a.filter((m) => m.tipo === t && !m.anu).reduce((s, m) => s + m.monto, 0);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => "&#" + c.charCodeAt(0) + ";");
const cent = (n) => Math.round(n * 100) / 100;
const hora = (t) => new Date(t).toLocaleTimeString("es-PE", { hour: "numeric", minute: "2-digit" });
const pagos = (d) => mov.filter((m) => m.deuda === d.id && !m.anu);
const inicio = (d) =>
  d.ini ||
  pagos(d)
    .map((m) => m.fecha)
    .sort()[0] ||
  f(new Date());
function periodos(d) {
  const a = new Date(inicio(d) + "T12:00"),
    b = new Date(f(new Date()) + "T12:00");
  if (a > b) return 0;
  if (d.freq === "una") return 1;
  if (d.freq === "mes")
    return (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() + 1;
  if (d.freq === "sem") {
    a.setDate(a.getDate() - ((a.getDay() + 6) % 7));
    b.setDate(b.getDate() - ((b.getDay() + 6) % 7));
    return Math.round((b - a) / 6048e5) + 1;
  }
  return Math.round((b - a) / 864e5) + 1;
}
const debido = (d, n) =>
  Math.max(
    0,
    cent(Math.min(n, d.cuotas || 1e9) * d.monto - pagos(d).reduce((s, m) => s + m.monto, 0)),
  );
const resto = (d) => debido(d, periodos(d));
const atraso = (d) => (d.freq === "una" ? 0 : debido(d, Math.max(0, periodos(d) - 1)));
const pagado = (d) => resto(d) === 0;
const saldo = (k) => {
  const a = mov.filter((m) => m.metodo === k),
    r = suma(mov, "ret");
  return cent(suma(a, "ing") + suma(a, "cap") - suma(a, "gas") + (k === "efectivo" ? r : -r));
};
