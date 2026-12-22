// Cuentas y tarjetas (app de Caro): con qué se pagó cada gasto, cupo de las tarjetas de crédito,
// compras a cuotas y pagos a la tarjeta.
//
// Una compra a cuotas crea UN GASTO POR CUOTA (origen 'cuota', compra_id y número de cuota):
// la cuota 1 cuenta el día de la compra y cada una de las siguientes el mismo día de los meses
// siguientes. Así "Te queda", presupuestos y gráficas restan solo la cuota de cada mes.
//
// Cupo usado = saldo inicial + todo lo cargado (incluidas las cuotas futuras, que el banco ya
// bloquea) + gastos de comisión pagados con la tarjeta − pagos registrados.
//
// Saldo de una cuenta que no es de crédito (migración 0007) = saldo con que se registró (o el último
// "ajustar saldo") + ingresos que entran + transferencias que entran − gastos − pagos de tarjeta que
// salen de ella − transferencias que salen, contando solo lo posterior a ese momento y hasta hoy.
// La cuenta principal también recibe los gastos e ingresos que no dicen cuenta.

import type { Ctx } from './acciones';
import { fechaValida, formatoFecha, mesDe } from './fechas';

type P = Record<string, unknown>;
type Ok = { ok: true; mensaje: string; [k: string]: unknown };
type Fallo = { ok: false; mensaje: string };

const fallo = (mensaje: string): Fallo => ({ ok: false, mensaje });
const ahoraISO = () => new Date().toISOString().slice(0, 19) + 'Z';
const pad = (n: number) => String(n).padStart(2, '0');

function monto(v: unknown): number {
  if (typeof v === 'number') return Math.round(v);
  const t = String(v ?? '').trim();
  const d = t.replace(/\D/g, '');
  if (!d) return NaN;
  return t.startsWith('-') ? -Number(d) : Number(d);
}
function entero(v: unknown): number {
  const n = typeof v === 'number' ? v : parseInt(String(v ?? ''), 10);
  return Number.isFinite(n) ? Math.trunc(n) : NaN;
}
const texto = (v: unknown, max = 300) => String(v ?? '').trim().slice(0, max);
const vacio = (v: unknown) => v === undefined || v === null || v === '' || v === 0 || v === '0';

export const TIPOS_CUENTA = ['credito', 'debito', 'efectivo', 'otra'] as const;
type TipoCuenta = (typeof TIPOS_CUENTA)[number];

/** 'YYYY-MM-DD' + k meses, con el día ajustado al último del mes (31-ene + 1 = 28-feb). */
export function fechaMasMeses(fecha: string, k: number): string {
  const [a, m, d] = fecha.split('-').map(Number);
  const t = a * 12 + (m - 1) + k;
  const y = Math.floor(t / 12), mm = (t % 12) + 1;
  const ultimo = new Date(Date.UTC(y, mm, 0)).getUTCDate();
  return `${y}-${pad(mm)}-${pad(Math.min(d, ultimo))}`;
}

/** Próxima fecha (hoy incluido) en que cae el día `dia` del mes. */
function proximaFecha(hoy: string, dia: number): string {
  const candidata = ajustarDia(hoy.slice(0, 7), dia);
  return candidata >= hoy ? candidata : ajustarDia(fechaMasMeses(hoy.slice(0, 7) + '-01', 1).slice(0, 7), dia);
}
function ajustarDia(mes: string, dia: number): string {
  const [y, m] = mes.split('-').map(Number);
  const ultimo = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${mes}-${pad(Math.min(dia, ultimo))}`;
}
const diasEntre = (a: string, b: string) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);

export interface CuentaElegida { id: number; tipo: TipoCuenta; nombre: string }

/**
 * Lee el parámetro de cuenta de un gasto: id (cuentaId) o nombre (cuenta, útil para el Atajo).
 * undefined = no vino; null = sin especificar; Fallo = no existe.
 */
export async function leerCuenta(c: Ctx, p: P): Promise<CuentaElegida | null | undefined | Fallo> {
  const porId = p.cuentaId, porNombre = p.cuenta;
  if (porId === undefined && porNombre === undefined) return undefined;
  if (vacio(porId) && vacio(porNombre)) return null;
  const r = !vacio(porId)
    ? await c.db.prepare('SELECT id, tipo, nombre FROM cuentas WHERE id = ?1 AND activa = 1').bind(entero(porId)).first<CuentaElegida>()
    : (await c.db.prepare('SELECT id, tipo, nombre FROM cuentas WHERE nombre = ?1 AND activa = 1').bind(texto(porNombre, 60)).first<CuentaElegida>())
      ?? (await cuentaEnTexto(c, String(porNombre))) ?? undefined;
  return r ?? fallo('Esa cuenta o tarjeta ya no existe. Recarga la página.');
}

const sinTildes = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/**
 * Busca una cuenta mencionada en un texto (SMS del banco, frase del Atajo): por sus últimos dígitos
 * ("*1234", "terminada en 1234", "1234") o por su nombre completo. Devuelve null si no hay una sola.
 */
export async function cuentaEnTexto(c: Ctx, txt: string): Promise<(CuentaElegida & { coincide: string }) | null> {
  const t = sinTildes(txt || '');
  if (!t.trim()) return null;
  const { results } = await c.db
    .prepare('SELECT id, tipo, nombre, ultimos FROM cuentas WHERE activa = 1')
    .all<CuentaElegida & { ultimos: string | null }>();
  const hallados: (CuentaElegida & { coincide: string })[] = [];
  for (const k of results) {
    if (k.ultimos) {
      // Los dígitos solos no pueden ser parte de un monto ("$1.234" no es la tarjeta *234).
      const m = t.match(new RegExp(`(?:[*•x#]|\\b(?:terminada en|termina en|final|tarjeta|tc|td|cuenta|cta)\\s*)\\s?${k.ultimos}(?![\\d.,])|(?<![\\d.,$])\\b${k.ultimos}\\b(?![.,]?\\d)`));
      if (m) { hallados.push({ id: k.id, tipo: k.tipo, nombre: k.nombre, coincide: m[0] }); continue; }
    }
    const n = sinTildes(k.nombre);
    const m = t.match(new RegExp(`(?:\\b(?:con|en|por)\\s+(?:la\\s+|el\\s+|mi\\s+)?)?\\b${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`));
    if (m) hallados.push({ id: k.id, tipo: k.tipo, nombre: k.nombre, coincide: m[0] });
  }
  return hallados.length === 1 ? hallados[0] : null;
}

/** Cuenta de dinero (no crédito) para ingresos, transferencias y origen de pagos. undefined = no se mandó. */
export async function leerCuentaDinero(c: Ctx, v: unknown): Promise<CuentaElegida | null | undefined | Fallo> {
  if (v === undefined) return undefined;
  if (vacio(v)) return null;
  const r = await c.db.prepare('SELECT id, tipo, nombre FROM cuentas WHERE id = ?1 AND activa = 1').bind(entero(v)).first<CuentaElegida>();
  if (!r) return fallo('Esa cuenta ya no existe. Recarga la página.');
  if (r.tipo === 'credito') return fallo('Elige una cuenta de ahorros, débito o efectivo (no una tarjeta de crédito).');
  return r;
}

/** Valores de las n cuotas: todas iguales al valor dado (con interés) o el total repartido (la última ajusta). */
export function valoresCuotas(total: number, n: number, valorCuota: number | null): number[] {
  if (valorCuota) return Array(n).fill(valorCuota);
  const base = Math.floor(total / n);
  return Array.from({ length: n }, (_x, i) => (i === n - 1 ? total - base * (n - 1) : base));
}

/** Crea la compra a cuotas y un gasto por cuota. Devuelve el id del gasto de la cuota 1. */
export async function crearCompraCuotas(
  c: Ctx,
  d: { cuenta: CuentaElegida; fecha: string; catId: number; descripcion: string; total: number; cuotas: number; valorCuota: number | null; idExterno: string | null },
): Promise<Ok | Fallo> {
  if (d.cuenta.tipo !== 'credito') return fallo('Las cuotas solo aplican a tarjetas de crédito.');
  if (d.cuotas < 2 || d.cuotas > 48) return fallo('Las cuotas van de 2 a 48.');
  if (d.valorCuota !== null && (isNaN(d.valorCuota) || d.valorCuota <= 0)) return fallo('El valor de la cuota no es válido.');
  if (d.valorCuota !== null && d.valorCuota * d.cuotas < d.total) return fallo('Las cuotas no alcanzan a cubrir la compra.');
  const valores = valoresCuotas(d.total, d.cuotas, d.valorCuota);
  const compra = await c.db
    .prepare(
      `INSERT INTO compras_cuotas (cuenta_id, fecha, categoria_id, descripcion, monto_total, cuotas, valor_cuota)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) RETURNING id`,
    )
    .bind(d.cuenta.id, d.fecha, d.catId, d.descripcion, d.total, d.cuotas, valores[0])
    .first<{ id: number }>();
  const compraId = compra!.id;
  const stmts = valores.map((v, i) =>
    c.db
      .prepare(
        `INSERT INTO gastos (fecha, categoria_id, descripcion, monto, id_externo, origen, cuenta_id, compra_id, cuota)
         VALUES (?1, ?2, ?3, ?4, ?5, 'cuota', ?6, ?7, ?8) RETURNING id`,
      )
      .bind(fechaMasMeses(d.fecha, i), d.catId, d.descripcion, v, i === 0 ? d.idExterno : null, d.cuenta.id, compraId, i + 1),
  );
  const res = await c.db.batch(stmts);
  const primero = (res[0].results[0] as { id: number } | undefined)?.id;
  return {
    ok: true,
    mensaje: `Compra a ${d.cuotas} cuotas de $${valores[0].toLocaleString('es-CO')} ✅`,
    id: primero, compraId,
  };
}

// ------------------------------------------------------------ acciones
export const ACCIONES_CUENTAS_QUE_ESCRIBEN = [
  'guardarCuenta', 'archivarCuenta', 'registrarPagoTarjeta', 'eliminarPagoTarjeta', 'restaurarPagoTarjeta',
  'eliminarCompraCuotas', 'restaurarCompraCuotas', 'ajustarSaldo', 'restaurarSaldoCuenta', 'transferir',
  'eliminarTransferencia', 'restaurarTransferencia',
];

export function accionCuenta(action: string, p: P, c: Ctx): Promise<unknown> | null {
  switch (action) {
    case 'getCuentas': return getCuentas(c);
    case 'getTarjeta': return getTarjeta(c, p.id);
    case 'guardarCuenta': return conTry(() => guardarCuenta(c, p));
    case 'archivarCuenta': return conTry(() => archivarCuenta(c, p.id, p.activa));
    case 'registrarPagoTarjeta': return conTry(() => registrarPagoTarjeta(c, p));
    case 'eliminarPagoTarjeta': return conTry(() => papeleraPago(c, p.id, true));
    case 'restaurarPagoTarjeta': return conTry(() => papeleraPago(c, p.id, false));
    case 'eliminarCompraCuotas': return conTry(() => eliminarCompraCuotas(c, p.id, p.todas));
    case 'restaurarCompraCuotas': return conTry(() => restaurarCompraCuotas(c, p.id, p.marca));
    case 'ajustarSaldo': return conTry(() => ajustarSaldo(c, p.id, p.saldo));
    case 'restaurarSaldoCuenta': return conTry(() => restaurarSaldoCuenta(c, p));
    case 'transferir': return conTry(() => transferir(c, p));
    case 'eliminarTransferencia': return conTry(() => papeleraTransferencia(c, p.id, true));
    case 'restaurarTransferencia': return conTry(() => papeleraTransferencia(c, p.id, false));
    default: return null;
  }
}

async function conTry(fn: () => Promise<Ok | Fallo>): Promise<Ok | Fallo> {
  try {
    return await fn();
  } catch (err) {
    return { ok: false, mensaje: 'Error: ' + (err instanceof Error ? err.message : String(err)) };
  }
}

interface FilaCuenta {
  id: number; nombre: string; banco: string | null; ultimos: string | null; color: string | null; tipo: TipoCuenta; cupo: number | null; dia_corte: number | null; dia_pago: number | null;
  saldo_inicial: number; activa: number; principal: number; saldo_fecha: string | null; saldo_en: string | null; cargos: number; cargos_com: number; pagos: number; cargos_mes: number;
}

function sqlCuentas(c: Ctx, donde: string, ...extra: unknown[]) {
  const mes = mesDe(c.hoy);
  return c.db
    .prepare(
      `SELECT k.*,
         (SELECT COALESCE(SUM(monto), 0) FROM gastos WHERE cuenta_id = k.id AND eliminado_en IS NULL) AS cargos,
         (SELECT COALESCE(SUM(g.monto), 0) FROM gastos_comision g JOIN comisiones m ON m.id = g.comision_id
           WHERE g.cuenta_id = k.id AND g.eliminado_en IS NULL AND m.eliminado_en IS NULL) AS cargos_com,
         (SELECT COALESCE(SUM(monto), 0) FROM pagos_tarjeta WHERE cuenta_id = k.id AND eliminado_en IS NULL) AS pagos,
         (SELECT COALESCE(SUM(monto), 0) FROM gastos WHERE cuenta_id = k.id AND eliminado_en IS NULL AND fecha BETWEEN ?1 AND ?2)
         + (SELECT COALESCE(SUM(g.monto), 0) FROM gastos_comision g JOIN comisiones m ON m.id = g.comision_id
             WHERE g.cuenta_id = k.id AND g.eliminado_en IS NULL AND m.eliminado_en IS NULL AND g.fecha BETWEEN ?1 AND ?2) AS cargos_mes
       FROM cuentas k WHERE ${donde} ORDER BY k.activa DESC, k.orden, k.id`,
    )
    .bind(`${mes}-01`, `${mes}-31`, ...extra);
}

// Filas "posteriores al saldo" de la cuenta k y no futuras (?1 = hoy).
// Lo creado en el mismo segundo del saldo ya está incluido en él (por eso ">" y no ">=").
const NUEVO = (f: string, ce: string) => `${f} <= ?1 AND (${f} > k.saldo_fecha OR (${f} = k.saldo_fecha AND ${ce} > k.saldo_en))`;
const CON_SALDO = "k.tipo <> 'credito' AND k.saldo_fecha IS NOT NULL";

/** Saldo actual de cada cuenta que no es de crédito. */
async function saldosCuentas(c: Ctx): Promise<Map<number, number>> {
  const q = (sql: string) => c.db.prepare(sql).bind(c.hoy);
  const res = await c.db.batch([
    c.db.prepare(`SELECT k.id, k.principal, k.saldo_inicial, k.saldo_fecha FROM cuentas k WHERE ${CON_SALDO}`),
    q(`SELECT k.id, -SUM(g.monto) AS v FROM cuentas k JOIN gastos g ON (g.cuenta_id = k.id OR (g.cuenta_id IS NULL AND k.principal = 1))
        WHERE ${CON_SALDO} AND g.eliminado_en IS NULL AND ${NUEVO('g.fecha', 'g.creado_en')} GROUP BY k.id`),
    q(`SELECT k.id, -SUM(g.monto) AS v FROM cuentas k JOIN gastos_comision g ON g.cuenta_id = k.id JOIN comisiones m ON m.id = g.comision_id
        WHERE ${CON_SALDO} AND g.eliminado_en IS NULL AND m.eliminado_en IS NULL AND ${NUEVO('g.fecha', 'g.creado_en')} GROUP BY k.id`),
    q(`SELECT k.id, SUM(i.monto) AS v FROM cuentas k JOIN ingresos_extra i ON (i.cuenta_id = k.id OR (i.cuenta_id IS NULL AND k.principal = 1))
        WHERE ${CON_SALDO} AND i.eliminado_en IS NULL AND ${NUEVO('i.fecha', 'i.creado_en')} GROUP BY k.id`),
    q(`SELECT k.id, -SUM(t.monto) AS v FROM cuentas k JOIN pagos_tarjeta t ON t.origen_id = k.id
        WHERE ${CON_SALDO} AND t.eliminado_en IS NULL AND ${NUEVO('t.fecha', 't.creado_en')} GROUP BY k.id`),
    q(`SELECT k.id, -SUM(t.monto) AS v FROM cuentas k JOIN transferencias t ON t.origen_id = k.id
        WHERE ${CON_SALDO} AND t.eliminado_en IS NULL AND ${NUEVO('t.fecha', 't.creado_en')} GROUP BY k.id`),
    q(`SELECT k.id, SUM(t.monto) AS v FROM cuentas k JOIN transferencias t ON t.destino_id = k.id
        WHERE ${CON_SALDO} AND t.eliminado_en IS NULL AND ${NUEVO('t.fecha', 't.creado_en')} GROUP BY k.id`),
    c.db.prepare('SELECT monto, desde_mes, hasta_mes, dia, cuenta_id FROM ingresos_recurrentes'),
  ]);
  type K = { id: number; principal: number; saldo_inicial: number; saldo_fecha: string };
  const cuentas = res[0].results as K[];
  const out = new Map<number, number>(cuentas.map((k) => [k.id, k.saldo_inicial]));
  for (const r of res.slice(1, 7)) for (const f of r.results as { id: number; v: number }[]) out.set(f.id, (out.get(f.id) ?? 0) + (f.v || 0));
  // Ingresos de cada mes: llegan el día "dia" (1 si no se dijo) a su cuenta o a la principal.
  type R = { monto: number; desde_mes: string; hasta_mes: string | null; dia: number | null; cuenta_id: number | null };
  const mesHoy = c.hoy.slice(0, 7);
  for (const k of cuentas) {
    for (const r of res[7].results as R[]) {
      if (!(r.cuenta_id === k.id || (r.cuenta_id === null && k.principal))) continue;
      for (let m = k.saldo_fecha.slice(0, 7); m <= mesHoy; m = fechaMasMeses(m + '-01', 1).slice(0, 7)) {
        if (m < r.desde_mes || (r.hasta_mes && m > r.hasta_mes)) continue;
        const d = ajustarDia(m, r.dia || 1);
        if (d > k.saldo_fecha && d <= c.hoy) out.set(k.id, (out.get(k.id) ?? 0) + r.monto);
      }
    }
  }
  return out;
}

interface EstadoCorte { aPagar: number; facturado: number; pagadoDesdeCorte: number; enCurso: number; ultimoCorte: string }

/** Último corte (hoy o antes) y el anterior a ese. */
function cortesDe(hoy: string, dia: number): [string, string] {
  let ultimo = ajustarDia(hoy.slice(0, 7), dia);
  if (ultimo > hoy) ultimo = ajustarDia(fechaMasMeses(hoy.slice(0, 7) + '-01', -1).slice(0, 7), dia);
  const anterior = ajustarDia(fechaMasMeses(ultimo.slice(0, 7) + '-01', -1).slice(0, 7), dia);
  return [ultimo, anterior];
}

/**
 * Lo que toca pagar de cada tarjeta: lo cargado entre el corte anterior y el último corte
 * (incluye la cuota de las compras a cuotas que cayó en ese periodo) menos lo pagado después del corte.
 */
async function estadosCorte(c: Ctx, filas: FilaCuenta[]): Promise<Map<number, EstadoCorte>> {
  const tarjetas = filas.filter((k) => k.tipo === 'credito' && k.dia_corte);
  const out = new Map<number, EstadoCorte>();
  if (!tarjetas.length) return out;
  const stmts = tarjetas.flatMap((k) => {
    const [ultimo, anterior] = cortesDe(c.hoy, k.dia_corte!);
    const cargos = (desde: string, hasta: string) =>
      c.db
        .prepare(
          `SELECT (SELECT COALESCE(SUM(monto), 0) FROM gastos WHERE cuenta_id = ?1 AND eliminado_en IS NULL AND fecha > ?2 AND fecha <= ?3)
                + (SELECT COALESCE(SUM(g.monto), 0) FROM gastos_comision g JOIN comisiones m ON m.id = g.comision_id
                    WHERE g.cuenta_id = ?1 AND g.eliminado_en IS NULL AND m.eliminado_en IS NULL AND g.fecha > ?2 AND g.fecha <= ?3) AS v`,
        )
        .bind(k.id, desde, hasta);
    return [
      cargos(anterior, ultimo),
      cargos(ultimo, c.hoy),
      c.db.prepare('SELECT COALESCE(SUM(monto), 0) AS v FROM pagos_tarjeta WHERE cuenta_id = ?1 AND eliminado_en IS NULL AND fecha > ?2').bind(k.id, ultimo),
    ];
  });
  const res = await c.db.batch(stmts);
  tarjetas.forEach((k, i) => {
    const v = (j: number) => Number((res[i * 3 + j].results[0] as { v: number }).v) || 0;
    const facturado = v(0), enCurso = v(1), pagado = v(2);
    out.set(k.id, { facturado, enCurso, pagadoDesdeCorte: pagado, aPagar: Math.max(0, facturado - pagado), ultimoCorte: cortesDe(c.hoy, k.dia_corte!)[0] });
  });
  return out;
}

function formaCuenta(c: Ctx, k: FilaCuenta, saldos?: Map<number, number>, cortes?: Map<number, EstadoCorte>) {
  const corte = cortes?.get(k.id);
  const credito = k.tipo === 'credito';
  const usado = credito ? k.saldo_inicial + k.cargos + k.cargos_com - k.pagos : null;
  const proximoCorte = credito && k.dia_corte ? proximaFecha(c.hoy, k.dia_corte) : null;
  const proximoPago = credito && k.dia_pago ? proximaFecha(c.hoy, k.dia_pago) : null;
  return {
    id: k.id, nombre: k.nombre, banco: k.banco || '', ultimos: k.ultimos || '', color: k.color || '', tipo: k.tipo, activa: !!k.activa,
    // Del último corte: lo que toca pagar (null si la tarjeta no tiene día de corte).
    aPagar: corte ? corte.aPagar : null, facturado: corte ? corte.facturado : null, enCurso: corte ? corte.enCurso : null,
    ultimoCorteTxt: corte ? formatoFecha(corte.ultimoCorte) : '',
    principal: !!k.principal,
    // La principal no tiene saldo propio: es el "Te queda" de Inicio (getResumenMes.principal).
    saldo: !credito && !k.principal && k.saldo_fecha ? (saldos?.get(k.id) ?? k.saldo_inicial) : null,
    saldoDesde: !credito && !k.principal && k.saldo_fecha ? formatoFecha(k.saldo_fecha) : '',
    cupo: k.cupo, diaCorte: k.dia_corte, diaPago: k.dia_pago, saldoInicial: k.saldo_inicial,
    usado, disponible: credito && k.cupo !== null && usado !== null ? k.cupo - usado : null,
    cargosMes: k.cargos_mes,
    proximoCorte, proximoCorteTxt: proximoCorte ? formatoFecha(proximoCorte) : '',
    diasParaCorte: proximoCorte ? diasEntre(c.hoy, proximoCorte) : null,
    proximoPago, proximoPagoTxt: proximoPago ? formatoFecha(proximoPago) : '',
    diasParaPago: proximoPago ? diasEntre(c.hoy, proximoPago) : null,
  };
}

export async function getCuentas(c: Ctx) {
  const [r, saldos] = await Promise.all([sqlCuentas(c, '1 = 1').all<FilaCuenta>(), saldosCuentas(c)]);
  const cortes = await estadosCorte(c, r.results);
  return { cuentas: r.results.map((k) => formaCuenta(c, k, saldos, cortes)) };
}

async function getTarjeta(c: Ctx, idIn: unknown) {
  const id = entero(idIn);
  const k = await sqlCuentas(c, 'k.id = ?3', id).first<FilaCuenta>();
  if (!k) return { error: 'No encontré esa cuenta.' };
  const mes = mesDe(c.hoy);
  const saldos = await saldosCuentas(c);
  const cortes = await estadosCorte(c, [k]);
  const [cuotas, pagos, movs, transf, porMes] = await c.db.batch([
    c.db
      .prepare(
        `SELECT cc.id, cc.fecha, cc.descripcion, cc.cuotas, cc.valor_cuota, cc.monto_total, cat.nombre AS categoria,
                SUM(CASE WHEN g.fecha <= ?2 THEN 1 ELSE 0 END) AS cobradas,
                COALESCE(SUM(CASE WHEN g.fecha > ?2 THEN g.monto ELSE 0 END), 0) AS falta,
                MIN(CASE WHEN g.fecha > ?2 THEN g.fecha END) AS proxima
           FROM compras_cuotas cc JOIN categorias cat ON cat.id = cc.categoria_id
           LEFT JOIN gastos g ON g.compra_id = cc.id AND g.eliminado_en IS NULL
          WHERE cc.cuenta_id = ?1 AND cc.eliminado_en IS NULL
          GROUP BY cc.id ORDER BY cc.fecha DESC, cc.id DESC`,
      )
      .bind(id, c.hoy),
    c.db
      .prepare(
        `SELECT p.id, p.fecha, p.monto, p.nota, o.nombre AS origen, d.nombre AS tarjeta, p.cuenta_id = ?1 AS recibido
           FROM pagos_tarjeta p JOIN cuentas d ON d.id = p.cuenta_id LEFT JOIN cuentas o ON o.id = p.origen_id
          WHERE (p.cuenta_id = ?1 OR p.origen_id = ?1) AND p.eliminado_en IS NULL ORDER BY p.fecha DESC, p.id DESC LIMIT 30`,
      )
      .bind(id),
    c.db
      .prepare(
        `SELECT g.id, g.fecha, cat.nombre AS categoria, g.descripcion, g.monto, g.cuota, cc.cuotas
           FROM gastos g JOIN categorias cat ON cat.id = g.categoria_id LEFT JOIN compras_cuotas cc ON cc.id = g.compra_id
          WHERE (g.cuenta_id = ?1 OR (g.cuenta_id IS NULL AND ?4 = 1)) AND g.eliminado_en IS NULL AND g.fecha BETWEEN ?2 AND ?3
          ORDER BY g.fecha DESC, g.id DESC`,
      )
      .bind(id, `${mes}-01`, `${mes}-31`, k.principal ? 1 : 0),
    c.db
      .prepare(
        `SELECT t.id, t.fecha, t.monto, t.nota, o.nombre AS origen, d.nombre AS destino, t.destino_id = ?1 AS entra
           FROM transferencias t JOIN cuentas o ON o.id = t.origen_id JOIN cuentas d ON d.id = t.destino_id
          WHERE (t.origen_id = ?1 OR t.destino_id = ?1) AND t.eliminado_en IS NULL ORDER BY t.fecha DESC, t.id DESC LIMIT 30`,
      )
      .bind(id),
    // Cuotas que faltan, por mes (para la línea de tiempo).
    c.db
      .prepare(
        `SELECT substr(fecha, 1, 7) AS mes, SUM(monto) AS total, COUNT(*) AS n FROM gastos
          WHERE cuenta_id = ?1 AND compra_id IS NOT NULL AND eliminado_en IS NULL AND fecha > ?2
          GROUP BY mes ORDER BY mes LIMIT 12`,
      )
      .bind(id, c.hoy),
  ]);
  type FC = { id: number; fecha: string; descripcion: string; cuotas: number; valor_cuota: number; monto_total: number; categoria: string; cobradas: number; falta: number; proxima: string | null };
  return {
    cuenta: formaCuenta(c, k, saldos, cortes),
    cuotasPorMes: porMes.results as { mes: string; total: number; n: number }[],
    compras: (cuotas.results as unknown as FC[]).map((x) => ({
      id: x.id, fecha: formatoFecha(x.fecha), descripcion: x.descripcion, categoria: x.categoria, cuotas: x.cuotas,
      valorCuota: x.valor_cuota, montoTotal: x.monto_total, cobradas: x.cobradas, falta: x.falta,
      proxima: x.proxima ? formatoFecha(x.proxima) : '', terminada: x.falta <= 0,
    })),
    pagos: (pagos.results as { id: number; fecha: string; monto: number; nota: string; origen: string | null; tarjeta: string; recibido: number }[])
      .map((x) => ({ ...x, recibido: !!x.recibido, fecha: formatoFecha(x.fecha) })),
    transferencias: (transf.results as { id: number; fecha: string; monto: number; nota: string; origen: string; destino: string; entra: number }[])
      .map((x) => ({ ...x, entra: !!x.entra, fecha: formatoFecha(x.fecha) })),
    movimientosMes: (movs.results as { id: number; fecha: string; categoria: string; descripcion: string; monto: number; cuota: number | null; cuotas: number | null }[])
      .map((x) => ({ ...x, fechaISO: x.fecha, fecha: formatoFecha(x.fecha) })),
  };
}

function diaValido(v: unknown): number | null | Fallo {
  if (vacio(v)) return null;
  const n = entero(v);
  return n >= 1 && n <= 31 ? n : fallo('Los días de corte y pago van de 1 a 31.');
}

async function guardarCuenta(c: Ctx, p: P): Promise<Ok | Fallo> {
  const nombre = texto(p.nombre, 40);
  if (!nombre) return fallo('Escribe un nombre.');
  const tipo = String(p.tipo ?? '') as TipoCuenta;
  if (!TIPOS_CUENTA.includes(tipo)) return fallo('Elige el tipo de cuenta.');
  const banco = texto(p.banco, 40) || null;
  const ultimos = String(p.ultimos ?? '').replace(/\D/g, '') || null;
  if (ultimos && (ultimos.length < 3 || ultimos.length > 4)) return fallo('Escribe solo los últimos 3 o 4 dígitos.');
  const credito = tipo === 'credito';
  let cupo: number | null = null, corte: number | null = null, pagoDia: number | null = null, saldo = 0;
  if (credito) {
    cupo = vacio(p.cupo) ? null : monto(p.cupo);
    if (cupo !== null && (isNaN(cupo) || cupo < 0)) return fallo('El cupo no es válido.');
    const dc = diaValido(p.diaCorte); if (dc !== null && typeof dc === 'object') return dc; corte = dc;
    const dp = diaValido(p.diaPago); if (dp !== null && typeof dp === 'object') return dp; pagoDia = dp;
    saldo = vacio(p.saldoInicial) ? 0 : monto(p.saldoInicial);
    if (isNaN(saldo) || saldo < 0) return fallo('Lo ya usado no es válido.');
  } else {
    saldo = vacio(p.saldoInicial) ? 0 : monto(p.saldoInicial);
    if (isNaN(saldo)) return fallo('El saldo no es válido.');
  }
  const quierePrincipal = !credito && (p.principal === true || p.principal === 'true' || p.principal === 1);
  const color = /^#[0-9a-f]{6}$/i.test(String(p.color ?? '')) ? String(p.color).toLowerCase() : null;
  const ahora = ahoraISO();
  const repetida = await c.db.prepare('SELECT id FROM cuentas WHERE nombre = ?1 AND id IS NOT ?2').bind(nombre, vacio(p.id) ? null : entero(p.id)).first();
  if (repetida) return fallo('Ya tienes una cuenta con ese nombre.');
  if (!vacio(p.id)) {
    const id = entero(p.id);
    if (!credito) {
      const cuotas = await c.db.prepare('SELECT 1 FROM compras_cuotas WHERE cuenta_id = ?1 AND eliminado_en IS NULL').bind(id).first();
      if (cuotas) return fallo('Esta tarjeta tiene compras a cuotas: debe seguir siendo de crédito.');
    }
    const r = await c.db
      .prepare(
        // Crédito: saldo_inicial = lo ya usado. Otras: el saldo solo se fija al crearla o con "ajustar saldo".
        `UPDATE cuentas SET nombre = ?2, tipo = ?3, cupo = ?4, dia_corte = ?5, dia_pago = ?6, banco = ?8, ultimos = ?9, color = COALESCE(?12, color),
           saldo_inicial = CASE WHEN ?3 = 'credito' OR saldo_fecha IS NULL THEN ?7 ELSE saldo_inicial END,
           saldo_fecha = CASE WHEN ?3 = 'credito' THEN NULL ELSE COALESCE(saldo_fecha, ?10) END,
           saldo_en = CASE WHEN ?3 = 'credito' THEN NULL ELSE COALESCE(saldo_en, ?11) END,
           principal = CASE WHEN ?3 = 'credito' THEN 0 ELSE principal END
         WHERE id = ?1`,
      )
      .bind(id, nombre, tipo, cupo, corte, pagoDia, saldo, banco, ultimos, c.hoy, ahora, color)
      .run();
    if (!r.meta.changes) return fallo('No encontré esa cuenta.');
    await fijarPrincipal(c, id, quierePrincipal);
    return { ok: true, mensaje: 'Cuenta actualizada ✅', id };
  }
  const r = await c.db
    .prepare(
      `INSERT INTO cuentas (nombre, tipo, cupo, dia_corte, dia_pago, saldo_inicial, banco, ultimos, saldo_fecha, saldo_en, color, orden)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, (SELECT COALESCE(MAX(orden), 0) + 1 FROM cuentas)) RETURNING id`,
    )
    .bind(nombre, tipo, cupo, corte, pagoDia, saldo, banco, ultimos, credito ? null : c.hoy, credito ? null : ahora, color)
    .first<{ id: number }>();
  if (r) await fijarPrincipal(c, r.id, quierePrincipal);
  return { ok: true, mensaje: 'Cuenta creada ✅', id: r?.id };
}

/**
 * Congela el saldo de esas cuentas tal como está hoy. Se usa antes de cambiar cuál es la principal:
 * así los gastos e ingresos "sin cuenta" ya contados se quedan en la principal anterior y no se
 * mueven a la nueva.
 */
async function congelarSaldos(c: Ctx, ids: number[]) {
  const saldos = await saldosCuentas(c);
  const ahora = ahoraISO();
  const stmts = ids.filter((id) => saldos.has(id)).map((id) =>
    c.db.prepare('UPDATE cuentas SET saldo_inicial = ?2, saldo_fecha = ?3, saldo_en = ?4 WHERE id = ?1').bind(id, saldos.get(id), c.hoy, ahora));
  if (stmts.length) await c.db.batch(stmts);
}

/** Marca la principal (solo una). Si no hay ninguna activa, esta cuenta de dinero queda como principal. */
async function fijarPrincipal(c: Ctx, id: number, quiere: boolean) {
  const actual = await c.db.prepare('SELECT id FROM cuentas WHERE principal = 1 AND activa = 1').first<{ id: number }>();
  if (actual?.id === id) return;
  if (!quiere) {
    if (actual) return;
    const k = await c.db.prepare("SELECT id FROM cuentas WHERE id = ?1 AND tipo <> 'credito' AND activa = 1").bind(id).first();
    if (!k) return;
  }
  await congelarSaldos(c, actual ? [actual.id, id] : [id]);
  await c.db.prepare('UPDATE cuentas SET principal = CASE WHEN id = ?1 THEN 1 ELSE 0 END').bind(id).run();
}

async function ajustarSaldo(c: Ctx, idIn: unknown, saldoIn: unknown): Promise<Ok | Fallo> {
  const saldo = monto(saldoIn);
  if (isNaN(saldo)) return fallo('Escribe el saldo que dice el banco.');
  const k = await c.db.prepare('SELECT id, tipo, saldo_inicial, saldo_fecha, saldo_en FROM cuentas WHERE id = ?1').bind(entero(idIn))
    .first<{ id: number; tipo: string; saldo_inicial: number; saldo_fecha: string | null; saldo_en: string | null }>();
  if (!k) return fallo('No encontré esa cuenta.');
  if (k.tipo === 'credito') return fallo('Las tarjetas de crédito no tienen saldo: usa "ya usado" al editarla.');
  if (await c.db.prepare('SELECT 1 FROM cuentas WHERE id = ?1 AND principal = 1').bind(k.id).first())
    return fallo('El saldo de la cuenta principal es el "Te queda" de Inicio: se mueve con ingresos y gastos.');
  await c.db.prepare('UPDATE cuentas SET saldo_inicial = ?2, saldo_fecha = ?3, saldo_en = ?4 WHERE id = ?1').bind(k.id, saldo, c.hoy, ahoraISO()).run();
  return { ok: true, mensaje: 'Saldo ajustado ✅', previo: { saldo: k.saldo_inicial, fecha: k.saldo_fecha, en: k.saldo_en } };
}

async function restaurarSaldoCuenta(c: Ctx, p: P): Promise<Ok | Fallo> {
  const saldo = monto(p.saldo);
  const fecha = p.fecha ?? null, en = p.en ?? null;
  if (isNaN(saldo) || (fecha !== null && !fechaValida(fecha)) || (en !== null && typeof en !== 'string')) return fallo('Datos no válidos.');
  const r = await c.db.prepare("UPDATE cuentas SET saldo_inicial = ?2, saldo_fecha = ?3, saldo_en = ?4 WHERE id = ?1 AND tipo <> 'credito'")
    .bind(entero(p.id), saldo, fecha, en).run();
  if (!r.meta.changes) return fallo('No encontré esa cuenta.');
  return { ok: true, mensaje: 'Saldo restaurado ✅' };
}

async function transferir(c: Ctx, p: P): Promise<Ok | Fallo> {
  const o = await leerCuentaDinero(c, p.origenId);
  if (o && 'ok' in o) return o;
  if (!o) return fallo('Elige de qué cuenta sale.');
  const d = await leerCuentaDinero(c, p.destinoId);
  if (d && 'ok' in d) return d;
  if (!d) return fallo('Elige a qué cuenta llega.');
  if (o.id === d.id) return fallo('Elige dos cuentas distintas.');
  const m = monto(p.monto);
  if (isNaN(m) || m <= 0) return fallo('El monto no es válido.');
  let fecha = c.hoy;
  if (p.fecha) {
    if (!fechaValida(p.fecha)) return fallo('La fecha no es válida.');
    fecha = p.fecha;
  }
  const r = await c.db
    .prepare('INSERT INTO transferencias (fecha, origen_id, destino_id, monto, nota) VALUES (?1, ?2, ?3, ?4, ?5) RETURNING id')
    .bind(fecha, o.id, d.id, m, texto(p.nota, 120))
    .first<{ id: number }>();
  return { ok: true, mensaje: `Pasaste $${m.toLocaleString('es-CO')} de ${o.nombre} a ${d.nombre} ✅`, id: r?.id };
}

async function papeleraTransferencia(c: Ctx, idIn: unknown, eliminar: boolean): Promise<Ok | Fallo> {
  const r = await c.db
    .prepare(
      eliminar
        ? 'UPDATE transferencias SET eliminado_en = ?2 WHERE id = ?1 AND eliminado_en IS NULL'
        : 'UPDATE transferencias SET eliminado_en = NULL WHERE id = ?1 AND eliminado_en IS NOT NULL AND ?2 IS NOT NULL',
    )
    .bind(entero(idIn), ahoraISO())
    .run();
  if (!r.meta.changes) return fallo('No encontré esa transferencia.');
  return { ok: true, mensaje: eliminar ? 'Transferencia eliminada ✅' : 'Transferencia restaurada ✅' };
}

async function archivarCuenta(c: Ctx, idIn: unknown, activa: unknown): Promise<Ok | Fallo> {
  const valor = activa === true || activa === 'true' || activa === 1 ? 1 : 0;
  if (!valor) {
    const era = await c.db.prepare('SELECT 1 FROM cuentas WHERE id = ?1 AND principal = 1').bind(entero(idIn)).first();
    if (era) await congelarSaldos(c, [entero(idIn)]);
  }
  const r = await c.db.prepare('UPDATE cuentas SET activa = ?2, principal = CASE WHEN ?2 = 0 THEN 0 ELSE principal END WHERE id = ?1')
    .bind(entero(idIn), valor).run();
  if (!r.meta.changes) return fallo('No encontré esa cuenta.');
  if (valor) await fijarPrincipal(c, entero(idIn), false);
  return { ok: true, mensaje: valor ? 'Cuenta activada ✅' : 'Cuenta archivada ✅ (sus gastos se conservan)' };
}

async function registrarPagoTarjeta(c: Ctx, p: P): Promise<Ok | Fallo> {
  const k = await c.db.prepare("SELECT id FROM cuentas WHERE id = ?1 AND tipo = 'credito'").bind(entero(p.cuentaId)).first<{ id: number }>();
  if (!k) return fallo('Elige una tarjeta de crédito.');
  const origen = await leerCuentaDinero(c, p.origenId);
  if (origen && 'ok' in origen) return origen;
  const m = monto(p.monto);
  if (isNaN(m) || m <= 0) return fallo('El monto no es válido.');
  let fecha = c.hoy;
  if (p.fecha) {
    if (!fechaValida(p.fecha)) return fallo('La fecha no es válida.');
    fecha = p.fecha;
  }
  const r = await c.db
    .prepare('INSERT INTO pagos_tarjeta (cuenta_id, fecha, monto, nota, origen_id) VALUES (?1, ?2, ?3, ?4, ?5) RETURNING id')
    .bind(k.id, fecha, m, texto(p.nota, 120), origen ? origen.id : null)
    .first<{ id: number }>();
  return { ok: true, mensaje: 'Pago registrado ✅', id: r?.id };
}

async function papeleraPago(c: Ctx, idIn: unknown, eliminar: boolean): Promise<Ok | Fallo> {
  const r = await c.db
    .prepare(
      eliminar
        ? 'UPDATE pagos_tarjeta SET eliminado_en = ?2 WHERE id = ?1 AND eliminado_en IS NULL'
        : 'UPDATE pagos_tarjeta SET eliminado_en = NULL WHERE id = ?1 AND eliminado_en IS NOT NULL AND ?2 IS NOT NULL',
    )
    .bind(entero(idIn), ahoraISO())
    .run();
  if (!r.meta.changes) return fallo('No encontré ese pago.');
  return { ok: true, mensaje: eliminar ? 'Pago eliminado ✅' : 'Pago restaurado ✅' };
}

/** todas=false: quita solo las cuotas que faltan (p. ej. la pagó completa); todas=true: borra la compra entera. */
async function eliminarCompraCuotas(c: Ctx, idIn: unknown, todas: unknown): Promise<Ok | Fallo> {
  const id = entero(idIn);
  const marca = ahoraISO();
  const completa = todas === true || todas === 'true' || todas === 1;
  const stmts = [
    c.db
      .prepare(`UPDATE gastos SET eliminado_en = ?2 WHERE compra_id = ?1 AND eliminado_en IS NULL ${completa ? '' : 'AND fecha > ?3'}`)
      .bind(...(completa ? [id, marca] : [id, marca, c.hoy])),
  ];
  if (completa) stmts.push(c.db.prepare('UPDATE compras_cuotas SET eliminado_en = ?2 WHERE id = ?1 AND eliminado_en IS NULL').bind(id, marca));
  const res = await c.db.batch(stmts);
  if (!res[0].meta.changes) return fallo(completa ? 'No encontré esa compra.' : 'Esa compra no tiene cuotas por cobrar.');
  return { ok: true, mensaje: completa ? 'Compra eliminada ✅' : `Se quitaron ${res[0].meta.changes} cuotas futuras ✅`, marca };
}

async function restaurarCompraCuotas(c: Ctx, idIn: unknown, marca: unknown): Promise<Ok | Fallo> {
  const id = entero(idIn);
  const m = texto(marca, 30);
  if (!m) return fallo('Falta la marca para deshacer.');
  const res = await c.db.batch([
    c.db.prepare('UPDATE gastos SET eliminado_en = NULL WHERE compra_id = ?1 AND eliminado_en = ?2').bind(id, m),
    c.db.prepare('UPDATE compras_cuotas SET eliminado_en = NULL WHERE id = ?1 AND eliminado_en = ?2').bind(id, m),
  ]);
  if (!res[0].meta.changes && !res[1].meta.changes) return fallo('No había nada que deshacer.');
  return { ok: true, mensaje: 'Compra restaurada ✅' };
}
