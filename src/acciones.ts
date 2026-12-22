// Las 16 acciones del Code.gs (mismos nombres, parámetros y formas de respuesta)
// más las nuevas. "fila" ahora es el id de la fila en D1: el frontend solo lo
// devuelve tal cual, nunca lo interpreta.

import type { Env } from './index';
import {
  abrDeMes, MESES_FUTUROS, VENTANA_MESES, fechaValida, formatoFecha, mesDe, mesValido, resolverMes, sumarMeses, ventana,
} from './fechas';
import { ACCIONES_COMISIONES_QUE_ESCRIBEN, accionComision } from './comisiones';
import { ACCIONES_CUENTAS_QUE_ESCRIBEN, accionCuenta, crearCompraCuotas, cuentaEnTexto, leerCuenta, leerCuentaDinero } from './cuentas';
import { borrarSuscripcion, getAvisos, getResumenAtajo, guardarAviso, guardarSuscripcion, probarNotificacion } from './avisos';

export interface Ctx {
  db: D1Database;
  env: Env;
  hoy: string; // 'YYYY-MM-DD' en America/Bogota
}

type P = Record<string, unknown>;
type Ok = { ok: true; mensaje: string; [k: string]: unknown };
type Fallo = { ok: false; mensaje: string };

export const ACCIONES_QUE_ESCRIBEN = new Set([
  // compatibles con Apps Script
  'registrarGasto', 'marcarFijoPagado', 'desmarcarFijoPagado', 'actualizarMontoFijo', 'actualizarDiaPago',
  'agregarFijoEstado', 'eliminarFijoEstado', 'actualizarAhorroMes', 'crearCategoria', 'actualizarGasto',
  // nuevas
  'editarGasto', 'eliminarGasto', 'restaurarGasto', 'agregarIngresoExtra', 'eliminarIngresoExtra',
  'guardarIngresoRecurrente', 'finalizarIngresoRecurrente',
  'editarCategoria', 'guardarPlantilla', 'terminarPlantilla', 'guardarAjuste', 'gastoRapido',
  'guardarSuscripcion', 'borrarSuscripcion', 'guardarAviso',
  // comisiones (app de Caro)
  ...ACCIONES_COMISIONES_QUE_ESCRIBEN,
  // cuentas y tarjetas (app de Caro)
  ...ACCIONES_CUENTAS_QUE_ESCRIBEN,
]);

export async function enrutarAccion(action: string, p: P, c: Ctx): Promise<unknown> {
  switch (action) {
    // ---- compatibles con Apps Script
    case 'getMesesDisponibles': return getMesesDisponibles(c);
    case 'getResumenMes': return getResumenMes(c, p.mesAbr);
    case 'getUltimosGastos': return getUltimosGastos(c, p.n);
    case 'getCategorias': return getCategorias(c);
    case 'registrarGasto': return conTry(() => registrarGasto(c, (p.datos ?? {}) as P));
    case 'gastoRapido': return conTry(() => gastoRapido(c, p.texto));
    case 'getFijosEstado': return getFijosEstado(c, p.mesAbr);
    case 'marcarFijoPagado': return conTry(() => marcarFijoPagado(c, p.fila, p.monto, p.fechaStr));
    case 'desmarcarFijoPagado': return conTry(() => desmarcarFijoPagado(c, p.fila));
    case 'actualizarMontoFijo': return conTry(() => actualizarMontoFijo(c, p.fila, p.nuevoMonto, p.aplicarFuturo));
    case 'actualizarDiaPago': return conTry(() => actualizarDiaPago(c, p.categoria, p.dia));
    case 'agregarFijoEstado': return conTry(() => agregarFijoEstado(c, p.categoria, p.monto, p.aplicarATodos, p.mesUnico));
    case 'eliminarFijoEstado': return conTry(() => eliminarFijoEstado(c, p.fila, p.aplicarATodos));
    case 'getAhorroResumen': return getAhorroResumen(c);
    case 'actualizarAhorroMes': return conTry(() => actualizarAhorroMes(c, p.fila, p.aportado, p.retiro, p.nota));
    case 'crearCategoria': return conTry(() => crearCategoria(c, p.nombre, p.tipo, p.montoInicial));
    case 'getSpreadsheetUrl': return c.env.HOJA_URL ?? '';
    case 'getDatosIniciales': return getDatosIniciales(c, p.mesAbr);
    case 'getAnalisisMes': return getAnalisisMes(c, p.mesAbr);
    case 'actualizarGasto':
      return conTry(() => editarGasto(c, { id: p.fila, categoria: p.categoria, descripcion: p.descripcion, monto: p.monto, fecha: p.fecha || undefined }));
    // ---- nuevas
    case 'getGastos': return getGastos(c, p);
    case 'editarGasto': return conTry(() => editarGasto(c, p));
    case 'eliminarGasto': return conTry(() => eliminarGasto(c, p.id ?? p.fila));
    case 'restaurarGasto': return conTry(() => restaurarGasto(c, p.id));
    case 'getIngresos': return getIngresos(c, p.mesAbr);
    case 'agregarIngresoExtra': return conTry(() => agregarIngresoExtra(c, p));
    case 'eliminarIngresoExtra': return conTry(() => eliminarIngresoExtra(c, p.id));
    case 'guardarIngresoRecurrente': return conTry(() => guardarIngresoRecurrente(c, p));
    case 'finalizarIngresoRecurrente': return conTry(() => finalizarIngresoRecurrente(c, p.id, p.hastaMes));
    // ---- presupuestos y gestión desde la app
    case 'getPresupuestos': return getPresupuestos(c, p.mesAbr);
    case 'getGestion': return getGestion(c);
    case 'editarCategoria': return conTry(() => editarCategoria(c, p));
    case 'guardarPlantilla': return conTry(() => guardarPlantilla(c, p));
    case 'terminarPlantilla': return conTry(() => terminarPlantilla(c, p.id, p.desdeMes));
    case 'guardarAjuste': return conTry(() => guardarAjuste(c, p.clave, p.valor));
    // Atajo de iPhone y notificaciones
    case 'getResumenAtajo': return getResumenAtajo(c);
    case 'getAvisos': return getAvisos(c, p);
    case 'getPreferencias': return getPreferencias(c);
    case 'guardarSuscripcion': return conTry(() => guardarSuscripcion(c, p) as Promise<Ok | Fallo>);
    case 'borrarSuscripcion': return conTry(() => borrarSuscripcion(c, p) as Promise<Ok | Fallo>);
    case 'guardarAviso': return conTry(() => guardarAviso(c, p.clave, p.valor) as Promise<Ok | Fallo>);
    case 'probarNotificacion': return conTry(() => probarNotificacion(c) as Promise<Ok | Fallo>);
    default: return accionComision(action, p, c) ?? accionCuenta(action, p, c) ?? { ok: false, mensaje: 'Acción no reconocida: ' + action };
  }
}

async function conTry(fn: () => Promise<Ok | Fallo>): Promise<Ok | Fallo> {
  try {
    return await fn();
  } catch (err) {
    return { ok: false, mensaje: 'Error: ' + (err instanceof Error ? err.message : String(err)) };
  }
}

// ------------------------------------------------------------ utilidades
const fallo = (mensaje: string): Fallo => ({ ok: false, mensaje });

/** parseFloat como en Apps Script, redondeado a pesos enteros. */
function monto(v: unknown): number {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''));
  return isNaN(n) ? NaN : Math.round(n);
}

function entero(v: unknown): number {
  const n = typeof v === 'number' ? v : parseInt(String(v ?? ''), 10);
  return Number.isFinite(n) ? Math.trunc(n) : NaN;
}

function verdad(v: unknown): boolean {
  return v === true || v === 'true' || v === 1 || v === '1';
}

function texto(v: unknown, max = 300): string {
  return String(v ?? '').trim().slice(0, max);
}

const mesActual = (c: Ctx) => mesDe(c.hoy);
const rangoMes = (mes: string): [string, string] => [`${mes}-01`, `${mes}-31`];
const ahoraISO = () => new Date().toISOString().slice(0, 19) + 'Z';

/** SQL: número de mes absoluto de una columna/param 'YYYY-MM' (para "cada N meses"). */
const NUM_MES = (x: string) => `(CAST(substr(${x}, 1, 4) AS INTEGER) * 12 + CAST(substr(${x}, 6, 2) AS INTEGER))`;

// ------------------------------------------------------------ inicio
function getMesesDisponibles(c: Ctx) {
  const v = ventana(mesActual(c));
  return { meses: v.map(abrDeMes), actual: VENTANA_MESES - 1, mesesISO: v };
}

function sqlIngresoMes(db: D1Database, mes: string) {
  return db
    .prepare(
      `SELECT
         (SELECT COALESCE(SUM(monto), 0) FROM ingresos_recurrentes
           WHERE desde_mes <= ?1 AND (hasta_mes IS NULL OR hasta_mes >= ?1)) +
         (SELECT COALESCE(SUM(monto), 0) FROM ingresos_extra
           WHERE eliminado_en IS NULL AND fecha BETWEEN ?2 AND ?3) AS total`,
    )
    .bind(mes, ...rangoMes(mes));
}

export async function getResumenMes(c: Ctx, mesAbr: unknown) {
  const mes = resolverMes(mesAbr, mesActual(c));
  if (!mes) return { error: 'No encontré los datos de ese mes en Resumen.' };
  const [desde, hasta] = rangoMes(mes);

  // "Te queda" de la cuenta principal (app de Caro): lo pagado con otras cuentas o tarjetas no resta;
  // sí restan los pagos de tarjeta y transferencias que salen de la principal (o sin cuenta de origen).
  const PPAL = 'SELECT id FROM cuentas WHERE principal = 1';
  const [ing, aho, gas, cats, fuera] = await c.db.batch([
    sqlIngresoMes(c.db, mes),
    c.db.prepare('SELECT mes, aportado, retiro FROM ahorro WHERE mes <= ?1 ORDER BY mes DESC LIMIT 1').bind(mes),
    c.db
      .prepare('SELECT COALESCE(SUM(monto), 0) AS total FROM gastos WHERE eliminado_en IS NULL AND fecha BETWEEN ?1 AND ?2')
      .bind(desde, hasta),
    c.db
      .prepare(
        `SELECT c.nombre AS nombre, SUM(g.monto) AS valor
           FROM gastos g JOIN categorias c ON c.id = g.categoria_id
          WHERE g.eliminado_en IS NULL AND g.fecha BETWEEN ?1 AND ?2
          GROUP BY c.id
         HAVING SUM(g.monto) > 0
          ORDER BY valor DESC, c.orden`,
      )
      .bind(desde, hasta),
    c.db
      .prepare(
        `SELECT
           (SELECT COUNT(*) FROM cuentas WHERE activa = 1) AS cuentas,
           (SELECT COALESCE(SUM(monto), 0) FROM gastos WHERE eliminado_en IS NULL AND fecha BETWEEN ?1 AND ?2
              AND cuenta_id IS NOT NULL AND cuenta_id NOT IN (${PPAL})) AS gastos_otras,
           (SELECT COALESCE(SUM(monto), 0) FROM pagos_tarjeta WHERE eliminado_en IS NULL AND fecha BETWEEN ?1 AND ?2
              AND (origen_id IS NULL OR origen_id IN (${PPAL}))) AS pagos,
           (SELECT COALESCE(SUM(monto), 0) FROM transferencias WHERE eliminado_en IS NULL AND fecha BETWEEN ?1 AND ?2
              AND origen_id IN (${PPAL})) AS sale,
           (SELECT COALESCE(SUM(monto), 0) FROM transferencias WHERE eliminado_en IS NULL AND fecha BETWEEN ?1 AND ?2
              AND destino_id IN (${PPAL})) AS entra,
           (SELECT COALESCE(SUM(monto), 0) FROM ingresos_extra WHERE eliminado_en IS NULL AND fecha BETWEEN ?1 AND ?2
              AND cuenta_id IS NOT NULL AND cuenta_id NOT IN (${PPAL}))
           + (SELECT COALESCE(SUM(monto), 0) FROM ingresos_recurrentes WHERE desde_mes <= ?3 AND (hasta_mes IS NULL OR hasta_mes >= ?3)
              AND cuenta_id IS NOT NULL AND cuenta_id NOT IN (${PPAL})) AS ingresos_otras`,
      )
      .bind(desde, hasta, mes),
  ]);

  const ingreso = Number((ing.results[0] as { total: number }).total);
  const ultAhorro = aho.results[0] as { mes: string; aportado: number; retiro: number } | undefined;
  // Mes futuro sin ahorro registrado: se proyecta el último aporte (sin retiros).
  const ahorroEstimado = !!ultAhorro && ultAhorro.mes !== mes && mes > mesActual(c);
  const filaAhorro = ultAhorro && (ultAhorro.mes === mes || ahorroEstimado) ? ultAhorro : undefined;
  const ahorro = filaAhorro?.aportado ?? 0;
  const retiro = ahorroEstimado ? 0 : filaAhorro?.retiro ?? 0;
  const gastoReal = Number((gas.results[0] as { total: number }).total);
  const planeado = ingreso - ahorro;

  const categorias = cats.results as { nombre: string; valor: number }[];
  const top = categorias.slice(0, 5);
  const resto = categorias.slice(5).reduce((s, x) => s + x.valor, 0);
  if (resto > 0) top.push({ nombre: 'Otros', valor: resto });

  const restante = planeado + retiro - gastoReal;
  const f = fuera.results[0] as { cuentas: number; gastos_otras: number; pagos: number; sale: number; entra: number; ingresos_otras: number };
  const principal = f.cuentas
    ? {
        restante: restante + f.gastos_otras - f.pagos - f.sale + f.entra - f.ingresos_otras,
        gastosOtras: f.gastos_otras, pagosTarjeta: f.pagos,
      }
    : null;
  return { ingreso, ahorro, retiro, planeado, gastoReal, restante, categorias: top, ahorroEstimado, principal };
}

/** Lo que la app pide al abrirse, en un solo viaje (como el Code.gs nuevo) + la ventana de meses. */
async function getDatosIniciales(c: Ctx, mesAbr: unknown) {
  const [categorias, resumenMes, ultimosGastos, fijosEstado] = await Promise.all([
    getCategorias(c), getResumenMes(c, mesAbr), getUltimosGastos(c, 15), getFijosEstado(c, mesAbr),
  ]);
  return { categorias, resumenMes, ultimosGastos, fijosEstado, meses: getMesesDisponibles(c) };
}

/** Presupuesto mensual de una categoría = monto por periodo / meses del periodo (como la hoja Categorías). */
const SQL_PRESUPUESTO = `CASE c.frecuencia WHEN 'Cada 3 meses' THEN c.monto_periodo / 3.0
  WHEN 'Cada 4 meses' THEN c.monto_periodo / 4.0 WHEN 'Anual' THEN c.monto_periodo / 12.0 ELSE c.monto_periodo END`;

async function getAnalisisMes(c: Ctx, mesAbr: unknown) {
  const actual = mesActual(c);
  const mes = resolverMes(mesAbr, actual);
  if (!mes) return { error: 'No encontré la tabla de categorías.' };
  const v = ventana(actual, false); // la tendencia es solo de meses con gastos
  const anterior = sumarMeses(mes, -1);
  const desdeT = (anterior < v[0] ? anterior : v[0]) + '-01';
  const hastaT = (mes > actual ? mes : actual) + '-31';

  const [cats, tend] = await c.db.batch([
    c.db
      .prepare(
        `SELECT c.nombre AS nombre, c.tipo AS tipo, ROUND(${SQL_PRESUPUESTO}) AS presupuesto, SUM(g.monto) AS gasto
           FROM gastos g JOIN categorias c ON c.id = g.categoria_id
          WHERE g.eliminado_en IS NULL AND g.fecha BETWEEN ?1 AND ?2
          GROUP BY c.id ORDER BY gasto DESC, c.orden`,
      )
      .bind(...rangoMes(mes)),
    c.db
      .prepare(
        `SELECT substr(fecha, 1, 7) AS mes, SUM(monto) AS total FROM gastos
          WHERE eliminado_en IS NULL AND fecha BETWEEN ?1 AND ?2 GROUP BY 1`,
      )
      .bind(desdeT, hastaT),
  ]);
  const filas = cats.results as { nombre: string; tipo: string; presupuesto: number; gasto: number }[];
  let totalFijo = 0, totalVariable = 0;
  for (const f of filas) { if (f.tipo === 'Fijo') totalFijo += f.gasto; else totalVariable += f.gasto; }
  const porMes = new Map((tend.results as { mes: string; total: number }[]).map((t) => [t.mes, t.total]));
  const totalGeneral = totalFijo + totalVariable;

  const [a, m] = mes.split('-').map(Number);
  const diasMes = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const dias = mes === actual ? Number(c.hoy.slice(8, 10)) : diasMes;
  return {
    categorias: filas.filter((f) => f.gasto > 0),
    totalFijo, totalVariable, totalGeneral,
    tendencia: v.map((x) => ({ mes: abrDeMes(x), total: porMes.get(x) ?? 0 })),
    mesAnteriorTotal: porMes.has(anterior) ? porMes.get(anterior)! : null,
    promedioDiario: dias ? totalGeneral / dias : 0,
  };
}

interface FilaGasto {
  id: number; fecha: string; categoria: string; descripcion: string; monto: number;
  comercio: string | null; origen: string; eliminado_en: string | null;
  cuenta_id: number | null; cuenta: string | null; compra_id: number | null; cuota: number | null; cuotas: number | null;
}

async function getUltimosGastos(c: Ctx, n: unknown) {
  const lim = Math.min(Math.max(entero(n) || 0, 0), 500);
  if (lim === 0) return [];
  const { results } = await c.db
    .prepare(
      `SELECT g.id, g.fecha, c.nombre AS categoria, g.descripcion, g.monto, g.cuenta_id, k.nombre AS cuenta, g.cuota, cc.cuotas
         FROM gastos g JOIN categorias c ON c.id = g.categoria_id
         LEFT JOIN cuentas k ON k.id = g.cuenta_id LEFT JOIN compras_cuotas cc ON cc.id = g.compra_id
        WHERE g.eliminado_en IS NULL AND g.fecha <= ?2
        ORDER BY g.id DESC LIMIT ?1`,
    )
    .bind(lim, c.hoy)
    .all<{ id: number; fecha: string; categoria: string; descripcion: string; monto: number; cuenta_id: number | null; cuenta: string | null; cuota: number | null; cuotas: number | null }>();
  // Mismos campos que Apps Script + id (para poder editar/borrar) + cuenta y cuota.
  return results.map((r) => ({
    fila: r.id, fecha: formatoFecha(r.fecha), fechaISO: r.fecha, categoria: r.categoria, descripcion: r.descripcion, monto: r.monto, id: r.id,
    cuentaId: r.cuenta_id, cuenta: r.cuenta, cuota: r.cuota, cuotas: r.cuotas,
  }));
}

// ------------------------------------------------------------ categorías
async function getCategorias(c: Ctx) {
  const { results } = await c.db
    .prepare('SELECT nombre, tipo FROM categorias WHERE activa = 1 ORDER BY orden, id')
    .all<{ nombre: string; tipo: string }>();
  return results;
}

async function crearCategoria(c: Ctx, nombreIn: unknown, tipoIn: unknown, montoInicial: unknown): Promise<Ok | Fallo> {
  const nombre = texto(nombreIn, 80);
  if (!nombre) return fallo('Escribe un nombre para la categoría.');
  const tipo = tipoIn === 'Fijo' ? 'Fijo' : 'Variable';
  const existe = await c.db.prepare('SELECT 1 FROM categorias WHERE nombre = ?1').bind(nombre).first();
  if (existe) return fallo('Ya existe una categoría con ese nombre.');
  await c.db
    .prepare(
      `INSERT INTO categorias (nombre, tipo, frecuencia, monto_periodo, orden)
       VALUES (?1, ?2, 'Mensual', ?3, (SELECT COALESCE(MAX(orden), 0) + 1 FROM categorias))`,
    )
    .bind(nombre, tipo, monto(montoInicial) || 0)
    .run();
  return { ok: true, mensaje: 'Categoría "' + nombre + '" creada ✅', nombre };
}

async function categoriaId(c: Ctx, nombre: unknown, soloActivas: boolean): Promise<number | null> {
  if (typeof nombre !== 'string' || !nombre.trim()) return null;
  const r = await c.db
    .prepare(`SELECT id FROM categorias WHERE nombre = ?1 ${soloActivas ? 'AND activa = 1' : ''}`)
    .bind(nombre.trim())
    .first<{ id: number }>();
  return r?.id ?? null;
}

/** Categoría según las reglas (texto del SMS / comercio). La de mayor prioridad gana. */
async function categoriaPorReglas(c: Ctx, textoBuscar: string): Promise<number | null> {
  if (!textoBuscar) return null;
  const r = await c.db
    .prepare(
      `SELECT r.categoria_id AS id FROM reglas r JOIN categorias c ON c.id = r.categoria_id
        WHERE c.activa = 1 AND instr(lower(?1), lower(r.patron)) > 0
        ORDER BY r.prioridad DESC, length(r.patron) DESC LIMIT 1`,
    )
    .bind(textoBuscar)
    .first<{ id: number }>();
  return r?.id ?? null;
}

// ------------------------------------------------------------ gastos
async function registrarGasto(c: Ctx, datos: P): Promise<Ok | Fallo> {
  const idExterno = datos.idExterno == null || datos.idExterno === '' ? null : texto(datos.idExterno, 120);
  if (idExterno) {
    const ya = await c.db.prepare('SELECT id FROM gastos WHERE id_externo = ?1').bind(idExterno).first<{ id: number }>();
    if (ya) return { ok: true, mensaje: 'Ya estaba registrado ✅', duplicado: true, id: ya.id };
  }
  const comercio = datos.comercio == null || datos.comercio === '' ? null : texto(datos.comercio, 120);

  let catId = await categoriaId(c, datos.categoria, true);
  if (catId === null && !datos.categoria) {
    catId = await categoriaPorReglas(c, [comercio, datos.descripcion].filter(Boolean).join(' '));
  }
  if (catId === null) return fallo('Esa categoría ya no existe. Recarga la página.');

  let m = monto(datos.monto);
  if (isNaN(m) || m <= 0) return fallo('El monto no es válido.');
  const reembolso = datos.tipo === 'reembolso';
  if (reembolso) m = -m;

  let fecha = c.hoy;
  if (datos.fecha) {
    if (!fechaValida(datos.fecha)) return fallo('La fecha no es válida.');
    fecha = datos.fecha;
  }
  let descripcion = texto(datos.descripcion);
  if (reembolso) descripcion = '(Reembolso) ' + descripcion;

  // Con qué se pagó (opcional) y compras a cuotas (solo tarjeta de crédito). Si no se dijo, se busca
  // la tarjeta en el texto (SMS del banco: "compra con T.Cred *1234").
  let cuenta = await leerCuenta(c, datos);
  if (cuenta && 'ok' in cuenta) return cuenta;
  if (cuenta === undefined) {
    const enTexto = await cuentaEnTexto(c, [comercio, datos.descripcion, datos.texto].filter(Boolean).join(' '));
    if (enTexto) cuenta = enTexto;
  }
  const cuotas = datos.cuotas == null || datos.cuotas === '' ? 1 : entero(datos.cuotas);
  if (isNaN(cuotas) || cuotas < 1) return fallo('El número de cuotas no es válido.');
  if (cuotas > 1) {
    if (reembolso) return fallo('Un reembolso no va a cuotas.');
    if (!cuenta) return fallo('Elige la tarjeta de crédito para pagar a cuotas.');
    const valorCuota = datos.valorCuota == null || datos.valorCuota === '' ? null : monto(datos.valorCuota);
    return crearCompraCuotas(c, { cuenta, fecha, catId, descripcion, total: m, cuotas, valorCuota, idExterno });
  }

  const r = await c.db
    .prepare(
      `INSERT INTO gastos (fecha, categoria_id, descripcion, monto, comercio, id_externo, origen, cuenta_id)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) RETURNING id`,
    )
    // La app manda idExterno 'app-…' para que un reintento sin señal no duplique el gasto.
    .bind(fecha, catId, descripcion, m, comercio, idExterno, idExterno && !idExterno.startsWith('app-') ? 'sms' : 'app', cuenta?.id ?? null)
    .first<{ id: number }>();
  return { ok: true, mensaje: reembolso ? 'Reembolso registrado ✅' : 'Gasto guardado ✅', id: r?.id };
}

// ------------------------------------------------------------ gasto rápido (Atajo de iPhone)
const sinTildes = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Una sola frase del Atajo, p. ej. "25000 mercado", "25 mil almuerzo con Ana", "8k parqueadero".
 *  Saca el monto, adivina la categoría (nombre → reglas → "Otros") y el resto queda de descripción. */
async function gastoRapido(c: Ctx, entrada: unknown): Promise<Ok | Fallo> {
  const frase = texto(entrada, 200);
  const m = frase.match(/(\d[\d.,]*)\s*(k|mil|lucas?)?(?![a-z])/i);
  if (!m) return fallo('Escribe el monto y en qué, por ejemplo: 25000 mercado');
  let valor = parseInt(m[1].replace(/[.,]/g, ''), 10);
  if (m[2]) valor *= 1000;
  if (!valor || valor <= 0) return fallo('El monto no es válido.');
  const ini = m.index ?? 0;
  let resto = (frase.slice(0, ini) + ' ' + frase.slice(ini + m[0].length)).replace(/\s+/g, ' ').trim();
  // Con qué pagó, si lo dijo: "25000 almuerzo con Visa", "25000 almuerzo *1234".
  const cuentaFrase = await cuentaEnTexto(c, resto);
  if (cuentaFrase) {
    const sin = sinTildes(resto).indexOf(cuentaFrase.coincide);
    if (sin >= 0) resto = (resto.slice(0, sin) + ' ' + resto.slice(sin + cuentaFrase.coincide.length)).replace(/\s+/g, ' ').trim();
  }
  const restoN = sinTildes(resto);
  const palabras = restoN.split(/[^a-z0-9ñ]+/).filter((w) => w.length >= 3);

  const { results: cats } = await c.db
    .prepare('SELECT id, nombre FROM categorias WHERE activa = 1 ORDER BY orden')
    .all<{ id: number; nombre: string }>();
  let mejor: { id: number; nombre: string } | null = null;
  let puntos = 0;
  for (const cat of cats) {
    const n = sinTildes(cat.nombre);
    let p = restoN && restoN.includes(n) ? 100 : 0;
    for (const w of n.split(/[^a-z0-9ñ]+/).filter((x) => x.length >= 3)) {
      if (palabras.some((x) => x.startsWith(w) || w.startsWith(x))) p += 10;
    }
    if (p > puntos) { puntos = p; mejor = cat; }
  }
  // Sin coincidencia por nombre: la categoría del último gasto con esa palabra en la descripción
  // (si antes anotaste "Almuerzo" en Salidas, "almuerzo" vuelve a caer en Salidas).
  if (!mejor) {
    for (const w of palabras.filter((x) => x.length >= 4)) {
      const g = await c.db
        .prepare("SELECT categoria_id AS id FROM gastos WHERE eliminado_en IS NULL AND lower(descripcion) LIKE '%' || ?1 || '%' ORDER BY fecha DESC, id DESC LIMIT 1")
        .bind(w)
        .first<{ id: number }>();
      const cat = g && cats.find((x) => x.id === g.id);
      if (cat) { mejor = cat; break; }
    }
  }
  if (!mejor) {
    const id = await categoriaPorReglas(c, resto);
    mejor = cats.find((x) => x.id === id) ?? cats.find((x) => /otro|imprevist/.test(sinTildes(x.nombre))) ?? null;
  }
  if (!mejor) return fallo('No reconocí la categoría. Escribe por ejemplo: 25000 mercado');

  const descripcion = resto ? resto[0].toUpperCase() + resto.slice(1) : '';
  const r = await registrarGasto(c, { monto: valor, categoria: mejor.nombre, descripcion, cuentaId: cuentaFrase ? cuentaFrase.id : undefined });
  if (!r.ok) return r;
  return { ...r, mensaje: `✅ $${valor.toLocaleString('es-CO')} en ${mejor.nombre}` + (cuentaFrase ? ` · ${cuentaFrase.nombre}` : '') };
}

/** Lista de gastos de un mes (por defecto el actual), con id para editar/borrar. */
async function getGastos(c: Ctx, p: P) {
  const mes = resolverMes(p.mesAbr, mesActual(c)) ?? mesActual(c);
  const catId = p.categoria ? await categoriaId(c, p.categoria, false) : null;
  if (p.categoria && catId === null) return { mes, gastos: [], total: 0 };
  const incluirEliminados = verdad(p.incluirEliminados);
  const { results } = await c.db
    .prepare(
      `SELECT g.id, g.fecha, c.nombre AS categoria, g.descripcion, g.monto, g.comercio, g.origen, g.eliminado_en,
              g.cuenta_id, k.nombre AS cuenta, g.compra_id, g.cuota, cc.cuotas
         FROM gastos g JOIN categorias c ON c.id = g.categoria_id
         LEFT JOIN cuentas k ON k.id = g.cuenta_id LEFT JOIN compras_cuotas cc ON cc.id = g.compra_id
        WHERE g.fecha BETWEEN ?1 AND ?2
          AND (?3 IS NULL OR g.categoria_id = ?3)
          AND (?4 = 1 OR g.eliminado_en IS NULL)
        ORDER BY g.fecha DESC, g.id DESC`,
    )
    .bind(...rangoMes(mes), catId, incluirEliminados ? 1 : 0)
    .all<FilaGasto>();
  const gastos = results.map((g) => ({
    id: g.id, fecha: formatoFecha(g.fecha), fechaISO: g.fecha, categoria: g.categoria, descripcion: g.descripcion,
    monto: g.monto, comercio: g.comercio, origen: g.origen, eliminado: g.eliminado_en !== null,
    cuentaId: g.cuenta_id, cuenta: g.cuenta, compraId: g.compra_id, cuota: g.cuota, cuotas: g.cuotas,
  }));
  return { mes, gastos, total: gastos.filter((g) => !g.eliminado).reduce((s, g) => s + g.monto, 0) };
}

/** Edita fecha, categoría, descripción y/o monto (monto con signo: negativo = reembolso). */
async function editarGasto(c: Ctx, p: P): Promise<Ok | Fallo> {
  const id = entero(p.id);
  const g = await c.db
    .prepare('SELECT g.*, (SELECT id FROM fijos WHERE gasto_id = g.id) AS fijo_id FROM gastos g WHERE g.id = ?1 AND g.eliminado_en IS NULL')
    .bind(id)
    .first<{ id: number; fecha: string; categoria_id: number; descripcion: string; monto: number; fijo_id: number | null; cuenta_id: number | null; compra_id: number | null }>();
  if (!g) return fallo('No encontré ese gasto.');
  let cuentaId = g.cuenta_id;
  if (p.cuentaId !== undefined || p.cuenta !== undefined) {
    const k = await leerCuenta(c, p);
    if (k && 'ok' in k) return k;
    if (g.compra_id && (!k || k.tipo !== 'credito')) return fallo('Es una cuota: debe quedar en una tarjeta de crédito.');
    cuentaId = k ? k.id : null;
  }

  let fecha = g.fecha;
  if (p.fecha !== undefined) {
    if (!fechaValida(p.fecha)) return fallo('La fecha no es válida.');
    fecha = p.fecha;
  }
  let catId = g.categoria_id;
  if (p.categoria !== undefined) {
    const nueva = await categoriaId(c, p.categoria, true);
    if (nueva === null) return fallo('Esa categoría ya no existe. Recarga la página.');
    if (g.fijo_id && nueva !== g.categoria_id) return fallo('Este gasto es un pago fijo: su categoría no se puede cambiar.');
    catId = nueva;
  }
  let m = g.monto;
  if (p.monto !== undefined) {
    m = monto(p.monto);
    if (isNaN(m) || m === 0) return fallo('El monto no es válido.');
  }
  const descripcion = p.descripcion !== undefined ? texto(p.descripcion) : g.descripcion;

  const stmts = [
    c.db.prepare('UPDATE gastos SET fecha = ?2, categoria_id = ?3, descripcion = ?4, monto = ?5, cuenta_id = ?6 WHERE id = ?1').bind(id, fecha, catId, descripcion, m, cuentaId),
  ];
  if (g.compra_id && cuentaId !== g.cuenta_id) {
    // Todas las cuotas de la compra van en la misma tarjeta.
    stmts.push(c.db.prepare('UPDATE gastos SET cuenta_id = ?2 WHERE compra_id = ?1').bind(g.compra_id, cuentaId));
    stmts.push(c.db.prepare('UPDATE compras_cuotas SET cuenta_id = ?2 WHERE id = ?1').bind(g.compra_id, cuentaId));
  }
  if (g.fijo_id) {
    stmts.push(c.db.prepare('UPDATE fijos SET monto_pagado = ?2, fecha_pago = ?3 WHERE id = ?1').bind(g.fijo_id, m, fecha));
  }
  await c.db.batch(stmts);
  return { ok: true, mensaje: 'Gasto actualizado ✅' };
}

/** Manda el gasto a la papelera. Si era el pago de un fijo, el fijo queda sin pagar. */
async function eliminarGasto(c: Ctx, idIn: unknown): Promise<Ok | Fallo> {
  const id = entero(idIn);
  const res = await c.db.batch([
    c.db.prepare('UPDATE gastos SET eliminado_en = ?2 WHERE id = ?1 AND eliminado_en IS NULL').bind(id, ahoraISO()),
    c.db
      .prepare('UPDATE fijos SET pagado = 0, monto_pagado = NULL, fecha_pago = NULL, gasto_id = NULL WHERE gasto_id = ?1')
      .bind(id),
  ]);
  if (!res[0].meta.changes) return fallo('No encontré ese gasto.');
  return {
    ok: true,
    mensaje: res[1].meta.changes ? 'Gasto eliminado ✅ (el pago fijo quedó pendiente)' : 'Gasto eliminado ✅',
  };
}

async function restaurarGasto(c: Ctx, idIn: unknown): Promise<Ok | Fallo> {
  const r = await c.db
    .prepare('UPDATE gastos SET eliminado_en = NULL WHERE id = ?1 AND eliminado_en IS NOT NULL')
    .bind(entero(idIn))
    .run();
  if (!r.meta.changes) return fallo('No encontré ese gasto en la papelera.');
  return { ok: true, mensaje: 'Gasto restaurado ✅' };
}

// ------------------------------------------------------------ fijos
interface FilaFijo {
  id: number; plantilla_id: number | null; mes: string; categoria_id: number; categoria: string; parte: string;
  monto_planeado: number; pagado: number; monto_pagado: number | null; fecha_pago: string | null; dia_pago: number | null;
}

const SELECT_FIJO = `SELECT f.*, c.nombre AS categoria, p.dia_pago
  FROM fijos f JOIN categorias c ON c.id = f.categoria_id
  LEFT JOIN plantillas_fijos p ON p.id = f.plantilla_id`;

/**
 * Genera la checklist del mes a partir de las plantillas (solo meses desde
 * 'fijos_generar_desde' y hasta MESES_FUTUROS meses en el futuro). Idempotente: si ya existe
 * la fila (o se quitó con "omitido"), no la vuelve a crear.
 */
async function generarMes(c: Ctx, mes: string): Promise<void> {
  if (mes > sumarMeses(mesActual(c), MESES_FUTUROS)) return;
  await c.db
    .prepare(
      `WITH RECURSIVE n(k) AS (SELECT 1 UNION ALL SELECT k + 1 FROM n WHERE k < 12)
       INSERT OR IGNORE INTO fijos (plantilla_id, mes, categoria_id, parte, monto_planeado, orden)
       SELECT p.id, ?1, p.categoria_id, n.k || '/' || p.partes, p.monto, p.orden * 10 + n.k
         FROM plantillas_fijos p JOIN n ON n.k <= p.partes
        WHERE ?1 >= (SELECT valor FROM ajustes WHERE clave = 'fijos_generar_desde')
          AND p.desde_mes <= ?1 AND (p.hasta_mes IS NULL OR p.hasta_mes >= ?1)
          AND (${NUM_MES('?1')} - ${NUM_MES('p.desde_mes')}) % p.cada_meses = 0`,
    )
    .bind(mes)
    .run();
}

export async function getFijosEstado(c: Ctx, mesAbr: unknown) {
  const mes = resolverMes(mesAbr, mesActual(c));
  if (!mes) return { items: [], pagados: 0, total: 0 };
  await generarMes(c, mes);
  const { results } = await c.db
    .prepare(`${SELECT_FIJO} WHERE f.mes = ?1 AND f.omitido = 0 ORDER BY f.orden, f.id`)
    .bind(mes)
    .all<FilaFijo>();
  const items = results.map((f) => ({
    fila: f.id,
    categoria: f.categoria,
    parte: f.parte,
    montoPlaneado: f.monto_planeado,
    pagado: f.pagado === 1,
    montoPagado: f.monto_pagado || null,
    fechaPago: f.fecha_pago ? formatoFecha(f.fecha_pago) : null,
    diaPago: f.dia_pago || null,
  }));
  return { items, pagados: items.filter((i) => i.pagado).length, total: items.length };
}

async function leerFijo(c: Ctx, fila: unknown): Promise<FilaFijo | null> {
  const id = entero(fila);
  if (!Number.isFinite(id)) return null;
  return c.db.prepare(`${SELECT_FIJO} WHERE f.id = ?1 AND f.omitido = 0`).bind(id).first<FilaFijo>();
}

async function marcarFijoPagado(c: Ctx, fila: unknown, montoIn: unknown, fechaStr: unknown): Promise<Ok | Fallo> {
  const f = await leerFijo(c, fila);
  if (!f) return fallo('No encontré ese pago fijo. Recarga la página.');
  if (f.pagado === 1) return { ok: true, mensaje: 'Ya estaba marcado como pagado ✅' };
  const m = monto(montoIn);
  if (isNaN(m) || m <= 0) return fallo('Monto no válido.');
  let fecha = c.hoy;
  if (fechaStr) {
    if (!fechaValida(fechaStr)) return fallo('La fecha no es válida.');
    fecha = fechaStr;
  }
  const descripcion = f.parte.includes('/1') ? f.categoria : `${f.categoria} (parte ${f.parte})`;

  // Un solo batch = una transacción: el gasto y la marca quedan juntos o no queda ninguno.
  await c.db.batch([
    c.db
      .prepare(
        `INSERT INTO gastos (fecha, categoria_id, descripcion, monto, origen, cuenta_id)
         VALUES (?1, ?2, ?3, ?4, 'fijo', (SELECT p.cuenta_id FROM fijos f JOIN plantillas_fijos p ON p.id = f.plantilla_id
                                            JOIN cuentas k ON k.id = p.cuenta_id AND k.activa = 1 WHERE f.id = ?5))`,
      )
      .bind(fecha, f.categoria_id, descripcion, m, f.id),
    c.db
      .prepare('UPDATE fijos SET pagado = 1, monto_pagado = ?2, fecha_pago = ?3, gasto_id = last_insert_rowid() WHERE id = ?1')
      .bind(f.id, m, fecha),
  ]);
  return { ok: true, mensaje: 'Marcado como pagado ✅' };
}

async function desmarcarFijoPagado(c: Ctx, fila: unknown): Promise<Ok | Fallo> {
  const f = await leerFijo(c, fila);
  if (!f) return fallo('No encontré ese pago fijo. Recarga la página.');
  await c.db.batch([
    c.db.prepare('DELETE FROM gastos WHERE id = (SELECT gasto_id FROM fijos WHERE id = ?1)').bind(f.id),
    c.db
      .prepare('UPDATE fijos SET pagado = 0, monto_pagado = NULL, fecha_pago = NULL, gasto_id = NULL WHERE id = ?1')
      .bind(f.id),
  ]);
  return { ok: true, mensaje: 'Se deshizo el pago.' };
}

/**
 * aplicarFuturo=true: también cambia la plantilla (los meses que se generen después
 * salen con el monto nuevo) y los meses siguientes ya creados que no estén pagados.
 */
async function actualizarMontoFijo(c: Ctx, fila: unknown, nuevoMonto: unknown, aplicarFuturo: unknown): Promise<Ok | Fallo> {
  const m = monto(nuevoMonto);
  if (isNaN(m) || m <= 0) return fallo('Monto no válido.');
  const f = await leerFijo(c, fila);
  if (!f) return fallo('No encontré ese pago fijo. Recarga la página.');

  const stmts = [c.db.prepare('UPDATE fijos SET monto_planeado = ?2 WHERE id = ?1').bind(f.id, m)];
  if (verdad(aplicarFuturo)) {
    if (f.plantilla_id) {
      stmts.push(c.db.prepare('UPDATE plantillas_fijos SET monto = ?2 WHERE id = ?1').bind(f.plantilla_id, m));
      stmts.push(
        c.db
          .prepare('UPDATE fijos SET monto_planeado = ?3 WHERE plantilla_id = ?1 AND mes > ?2 AND pagado = 0 AND omitido = 0')
          .bind(f.plantilla_id, f.mes, m),
      );
    } else {
      stmts.push(
        c.db
          .prepare('UPDATE fijos SET monto_planeado = ?4 WHERE categoria_id = ?1 AND parte = ?2 AND mes > ?3 AND pagado = 0 AND omitido = 0')
          .bind(f.categoria_id, f.parte, f.mes, m),
      );
    }
  }
  const res = await c.db.batch(stmts);
  // Meses tocados = el fijo editado + los meses siguientes (último statement); la plantilla no cuenta.
  const actualizados = (res[0].meta.changes ?? 0) + (res.length > 1 ? res[res.length - 1].meta.changes ?? 0 : 0);
  return { ok: true, mensaje: 'Monto actualizado en ' + actualizados + ' mes(es) ✅' };
}

async function actualizarDiaPago(c: Ctx, categoria: unknown, dia: unknown): Promise<Ok | Fallo> {
  const id = await categoriaId(c, categoria, false);
  if (id === null) return fallo('No encontré esa categoría.');
  const d = entero(dia);
  if (isNaN(d) || d < 1 || d > 31) return fallo('Escribe un día entre 1 y 31.');
  const r = await c.db.prepare('UPDATE plantillas_fijos SET dia_pago = ?2 WHERE categoria_id = ?1').bind(id, d).run();
  if (!r.meta.changes) return fallo('Esa categoría no tiene un pago fijo programado.');
  return { ok: true, mensaje: 'Día de pago guardado ✅' };
}

/**
 * aplicarATodos=true: crea una plantilla mensual desde mesUnico (o el mes actual):
 * queda en ese mes, en los siguientes ya abiertos y en todos los que se generen.
 * Sin aplicarATodos: solo ese mes. (Apps Script lo ponía en Jul..Dic, incluidos pasados.)
 */
async function agregarFijoEstado(c: Ctx, categoria: unknown, montoIn: unknown, aplicarATodos: unknown, mesUnico: unknown): Promise<Ok | Fallo> {
  const m = monto(montoIn);
  if (isNaN(m) || m <= 0) return fallo('Monto no válido.');
  const catId = await categoriaId(c, categoria, false);
  if (catId === null) return fallo('No encontré esa categoría.');
  const actual = mesActual(c);
  const mesBase = resolverMes(mesUnico, actual) ?? actual;
  const ordenFijo = `(SELECT COALESCE(MAX(orden), 0) + 1 FROM fijos WHERE mes = ?1)`;

  if (!verdad(aplicarATodos)) {
    await c.db
      .prepare(`INSERT INTO fijos (mes, categoria_id, parte, monto_planeado, orden) VALUES (?1, ?2, '1/1', ?3, ${ordenFijo})`)
      .bind(mesBase, catId, m)
      .run();
    return { ok: true, mensaje: 'Fijo agregado a 1 mes(es) ✅' };
  }

  const p = await c.db
    .prepare(
      `INSERT INTO plantillas_fijos (categoria_id, monto, partes, cada_meses, desde_mes, orden)
       VALUES (?1, ?2, 1, 1, ?3, (SELECT COALESCE(MAX(orden), 0) + 1 FROM plantillas_fijos)) RETURNING id`,
    )
    .bind(catId, m, mesBase)
    .first<{ id: number }>();
  // Meses ya abiertos desde mesBase (hasta MESES_FUTUROS en el futuro) reciben la fila ahora.
  const meses: string[] = [];
  for (let x = mesBase; x <= sumarMeses(actual, MESES_FUTUROS) && meses.length < 24; x = sumarMeses(x, 1)) meses.push(x);
  if (!meses.length) meses.push(mesBase);
  await c.db.batch(
    meses.map((mes) =>
      c.db
        .prepare(
          `INSERT OR IGNORE INTO fijos (plantilla_id, mes, categoria_id, parte, monto_planeado, orden)
           VALUES (?4, ?1, ?2, '1/1', ?3, ${ordenFijo})`,
        )
        .bind(mes, catId, m, p!.id),
    ),
  );
  return { ok: true, mensaje: 'Fijo agregado a ' + meses.length + ' mes(es) ✅' };
}

/**
 * Sin aplicarATodos: lo quita solo de ese mes (no se vuelve a generar).
 * Con aplicarATodos: termina la plantilla y lo quita de ese mes en adelante; los
 * meses pasados quedan como historial. Los gastos ya registrados no se tocan.
 */
async function eliminarFijoEstado(c: Ctx, fila: unknown, aplicarATodos: unknown): Promise<Ok | Fallo> {
  const f = await leerFijo(c, fila);
  if (!f) return fallo('No encontré ese pago fijo. Recarga la página.');

  if (!verdad(aplicarATodos)) {
    if (f.plantilla_id) await c.db.prepare('UPDATE fijos SET omitido = 1 WHERE id = ?1').bind(f.id).run();
    else await c.db.prepare('DELETE FROM fijos WHERE id = ?1').bind(f.id).run();
    return { ok: true, mensaje: 'Fijo eliminado de ese mes ✅' };
  }

  let res;
  if (f.plantilla_id) {
    res = await c.db.batch([
      c.db.prepare('UPDATE plantillas_fijos SET hasta_mes = ?2 WHERE id = ?1').bind(f.plantilla_id, sumarMeses(f.mes, -1)),
      c.db.prepare('UPDATE fijos SET omitido = 1 WHERE plantilla_id = ?1 AND mes >= ?2 AND omitido = 0').bind(f.plantilla_id, f.mes),
    ]);
  } else {
    res = await c.db.batch([
      c.db
        .prepare('UPDATE fijos SET omitido = 1 WHERE plantilla_id IS NULL AND categoria_id = ?1 AND parte = ?2 AND mes >= ?3 AND omitido = 0')
        .bind(f.categoria_id, f.parte, f.mes),
    ]);
  }
  const n = res[res.length - 1].meta.changes ?? 0;
  return { ok: true, mensaje: 'Fijo eliminado de ' + n + ' mes(es) ✅' };
}

// ------------------------------------------------------------ ingresos
async function getIngresos(c: Ctx, mesAbr: unknown) {
  const mes = resolverMes(mesAbr, mesActual(c)) ?? mesActual(c);
  const [rec, ext] = await c.db.batch([
    c.db
      .prepare(
        `SELECT id, concepto, monto, desde_mes, hasta_mes, dia, cuenta_id FROM ingresos_recurrentes
          WHERE desde_mes <= ?1 AND (hasta_mes IS NULL OR hasta_mes >= ?1) ORDER BY id`,
      )
      .bind(mes),
    c.db
      .prepare('SELECT id, fecha, concepto, monto, cuenta_id FROM ingresos_extra WHERE eliminado_en IS NULL AND fecha BETWEEN ?1 AND ?2 ORDER BY fecha, id')
      .bind(...rangoMes(mes)),
  ]);
  const recurrentes = (rec.results as { id: number; concepto: string; monto: number; desde_mes: string; hasta_mes: string | null; dia: number | null; cuenta_id: number | null }[])
    .map((r) => ({ id: r.id, concepto: r.concepto, monto: r.monto, desdeMes: r.desde_mes, hastaMes: r.hasta_mes, dia: r.dia, cuentaId: r.cuenta_id }));
  const extras = (ext.results as { id: number; fecha: string; concepto: string; monto: number; cuenta_id: number | null }[])
    .map((e) => ({ id: e.id, fecha: formatoFecha(e.fecha), fechaISO: e.fecha, concepto: e.concepto, monto: e.monto, cuentaId: e.cuenta_id }));
  const total = recurrentes.reduce((s, r) => s + r.monto, 0) + extras.reduce((s, e) => s + e.monto, 0);
  return { mes, recurrentes, extras, total };
}

async function agregarIngresoExtra(c: Ctx, p: P): Promise<Ok | Fallo> {
  const concepto = texto(p.concepto, 120);
  if (!concepto) return fallo('Escribe un concepto.');
  const m = monto(p.monto);
  if (isNaN(m) || m <= 0) return fallo('El monto no es válido.');
  let fecha = c.hoy;
  if (p.fecha) {
    if (!fechaValida(p.fecha)) return fallo('La fecha no es válida.');
    fecha = p.fecha;
  }
  const cuenta = await leerCuentaDinero(c, p.cuentaId);
  if (cuenta && 'ok' in cuenta) return cuenta;
  const r = await c.db
    .prepare('INSERT INTO ingresos_extra (fecha, concepto, monto, cuenta_id, creado_en) VALUES (?1, ?2, ?3, ?4, ?5) RETURNING id')
    .bind(fecha, concepto, m, cuenta ? cuenta.id : null, ahoraISO())
    .first<{ id: number }>();
  return { ok: true, mensaje: 'Ingreso registrado ✅', id: r?.id };
}

async function eliminarIngresoExtra(c: Ctx, idIn: unknown): Promise<Ok | Fallo> {
  const r = await c.db
    .prepare('UPDATE ingresos_extra SET eliminado_en = ?2 WHERE id = ?1 AND eliminado_en IS NULL')
    .bind(entero(idIn), ahoraISO())
    .run();
  if (!r.meta.changes) return fallo('No encontré ese ingreso.');
  return { ok: true, mensaje: 'Ingreso eliminado ✅' };
}

/**
 * Crea un ingreso recurrente, o cambia el monto de uno existente desde un mes
 * (el valor viejo queda como historial hasta el mes anterior).
 */
async function guardarIngresoRecurrente(c: Ctx, p: P): Promise<Ok | Fallo> {
  const m = monto(p.monto);
  if (isNaN(m) || m <= 0) return fallo('El monto no es válido.');
  const desde = p.desdeMes === undefined ? mesActual(c) : p.desdeMes;
  if (!mesValido(desde)) return fallo('El mes no es válido (usa AAAA-MM).');
  // Día en que llega y cuenta a la que llega (para el saldo de las cuentas). undefined = no cambiar.
  let dia: number | null | undefined;
  if (p.dia !== undefined) {
    dia = p.dia === null || p.dia === '' ? null : entero(p.dia);
    if (dia !== null && !(dia >= 1 && dia <= 31)) return fallo('El día va de 1 a 31.');
  }
  const cuenta = await leerCuentaDinero(c, p.cuentaId);
  if (cuenta && 'ok' in cuenta) return cuenta;
  const cuentaId = cuenta === undefined ? undefined : cuenta ? cuenta.id : null;

  if (p.id === undefined || p.id === null || p.id === '') {
    const concepto = texto(p.concepto, 120);
    if (!concepto) return fallo('Escribe un concepto.');
    await c.db.prepare('INSERT INTO ingresos_recurrentes (concepto, monto, desde_mes, dia, cuenta_id) VALUES (?1, ?2, ?3, ?4, ?5)')
      .bind(concepto, m, desde, dia ?? null, cuentaId ?? null).run();
    return { ok: true, mensaje: 'Ingreso recurrente creado ✅' };
  }

  const viejo = await c.db
    .prepare('SELECT * FROM ingresos_recurrentes WHERE id = ?1')
    .bind(entero(p.id))
    .first<{ id: number; concepto: string; desde_mes: string; hasta_mes: string | null; dia: number | null; cuenta_id: number | null }>();
  if (!viejo) return fallo('No encontré ese ingreso.');
  const nDia = dia === undefined ? viejo.dia : dia, nCuenta = cuentaId === undefined ? viejo.cuenta_id : cuentaId;
  const concepto = p.concepto !== undefined ? texto(p.concepto, 120) || viejo.concepto : viejo.concepto;
  if (desde <= viejo.desde_mes) {
    await c.db.prepare('UPDATE ingresos_recurrentes SET concepto = ?2, monto = ?3, dia = ?4, cuenta_id = ?5 WHERE id = ?1').bind(viejo.id, concepto, m, nDia, nCuenta).run();
  } else {
    await c.db.batch([
      c.db.prepare('UPDATE ingresos_recurrentes SET hasta_mes = ?2 WHERE id = ?1').bind(viejo.id, sumarMeses(desde, -1)),
      c.db
        .prepare('INSERT INTO ingresos_recurrentes (concepto, monto, desde_mes, hasta_mes, dia, cuenta_id) VALUES (?1, ?2, ?3, ?4, ?5, ?6)')
        .bind(concepto, m, desde, viejo.hasta_mes, nDia, nCuenta),
    ]);
  }
  return { ok: true, mensaje: 'Ingreso actualizado desde ' + desde + ' ✅' };
}

async function finalizarIngresoRecurrente(c: Ctx, idIn: unknown, hastaMes: unknown): Promise<Ok | Fallo> {
  const hasta = hastaMes === undefined ? sumarMeses(mesActual(c), -1) : hastaMes;
  if (!mesValido(hasta)) return fallo('El mes no es válido (usa AAAA-MM).');
  const r = await c.db.prepare('UPDATE ingresos_recurrentes SET hasta_mes = ?2 WHERE id = ?1').bind(entero(idIn), hasta).run();
  if (!r.meta.changes) return fallo('No encontré ese ingreso.');
  return { ok: true, mensaje: 'Ingreso finalizado en ' + hasta + ' ✅' };
}

// ------------------------------------------------------------ ahorro
async function getAhorroResumen(c: Ctx) {
  const actual = mesActual(c);
  // Rellena los meses que falten hasta el actual (aunque no se haya abierto la app),
  // con el aporte del último mes registrado como valor inicial.
  const ult = await c.db
    .prepare('SELECT mes, aportado FROM ahorro WHERE mes <= ?1 ORDER BY mes DESC LIMIT 1')
    .bind(actual)
    .first<{ mes: string; aportado: number }>();
  const faltan: string[] = [];
  for (let m = ult ? sumarMeses(ult.mes, 1) : actual; m <= actual && faltan.length < 24; m = sumarMeses(m, 1)) faltan.push(m);
  if (faltan.length) {
    await c.db.batch(
      faltan.map((m) => c.db.prepare('INSERT OR IGNORE INTO ahorro (mes, aportado) VALUES (?1, ?2)').bind(m, ult?.aportado ?? 0)),
    );
  }
  const [ini, filas] = await c.db.batch([
    c.db.prepare("SELECT valor FROM ajustes WHERE clave = 'ahorro_saldo_inicial'"),
    c.db.prepare('SELECT id, mes, aportado, retiro, nota FROM ahorro WHERE mes <= ?1 ORDER BY mes').bind(sumarMeses(actual, 6)),
  ]);
  let saldo = Number((ini.results[0] as { valor: string } | undefined)?.valor ?? 0);
  const anioActual = actual.slice(0, 4);
  const meses = (filas.results as { id: number; mes: string; aportado: number; retiro: number; nota: string }[]).map((r) => {
    saldo += r.aportado - r.retiro;
    const etiqueta = abrDeMes(r.mes) + (r.mes.slice(0, 4) === anioActual ? '' : ' ' + r.mes.slice(2, 4));
    return { fila: r.id, mes: etiqueta, aportado: r.aportado, retiro: r.retiro, nota: r.nota || '', saldo };
  });
  return { meses, saldoActual: meses.length ? meses[meses.length - 1].saldo : 0 };
}

async function actualizarAhorroMes(c: Ctx, fila: unknown, aportado: unknown, retiro: unknown, nota: unknown): Promise<Ok | Fallo> {
  const id = entero(fila);
  if (isNaN(id)) return fallo('No encontré ese mes.');
  const r = await c.db
    .prepare('UPDATE ahorro SET aportado = ?2, retiro = ?3, nota = ?4 WHERE id = ?1')
    .bind(id, monto(aportado) || 0, monto(retiro) || 0, texto(nota))
    .run();
  if (!r.meta.changes) return fallo('No encontré ese mes.');
  return { ok: true, mensaje: 'Ahorro actualizado ✅' };
}

// ------------------------------------------------------------ presupuestos
interface FilaPresupuesto {
  id: number; nombre: string; tipo: string; activa: number; explicito: number | null;
  fijos_mes: number; derivado: number; con_plantilla: number; gasto: number;
}

/** Presupuesto de cada categoría en un mes: el explícito; si no, lo planeado en fijos; si no, el derivado. */
function presupuestoDe(f: FilaPresupuesto): number {
  if (f.explicito !== null) return f.explicito;
  if (f.fijos_mes > 0) return f.fijos_mes;
  if (f.tipo === 'Fijo' && f.con_plantilla) return 0; // fijo con plantilla que no toca este mes
  return f.derivado;
}

async function filasPresupuesto(c: Ctx, mes: string): Promise<FilaPresupuesto[]> {
  const [desde, hasta] = rangoMes(mes);
  const { results } = await c.db
    .prepare(
      `SELECT c.id, c.nombre, c.tipo, c.activa, c.presupuesto AS explicito,
              (SELECT COALESCE(SUM(f.monto_planeado), 0) FROM fijos f
                WHERE f.categoria_id = c.id AND f.mes = ?1 AND f.omitido = 0) AS fijos_mes,
              ROUND(${SQL_PRESUPUESTO}) AS derivado,
              EXISTS (SELECT 1 FROM plantillas_fijos p WHERE p.categoria_id = c.id
                        AND p.desde_mes <= ?1 AND (p.hasta_mes IS NULL OR p.hasta_mes >= ?1)) AS con_plantilla,
              (SELECT COALESCE(SUM(g.monto), 0) FROM gastos g
                WHERE g.categoria_id = c.id AND g.eliminado_en IS NULL AND g.fecha BETWEEN ?2 AND ?3) AS gasto
         FROM categorias c ORDER BY c.orden, c.id`,
    )
    .bind(mes, desde, hasta)
    .all<FilaPresupuesto>();
  return results;
}

async function alertaPct(c: Ctx): Promise<number> {
  const r = await c.db.prepare("SELECT valor FROM ajustes WHERE clave = 'alerta_pct'").first<{ valor: string }>();
  const n = parseInt(r?.valor ?? '80', 10);
  return n >= 1 && n <= 100 ? n : 80;
}

export async function getPresupuestos(c: Ctx, mesAbr: unknown) {
  const actual = mesActual(c);
  const mes = resolverMes(mesAbr, actual);
  if (!mes) return { error: 'Mes no válido.' };
  await generarMes(c, mes);
  const [filas, alerta] = await Promise.all([filasPresupuesto(c, mes), alertaPct(c)]);

  const categorias = filas
    .map((f) => {
      const presupuesto = presupuestoDe(f);
      const pct = presupuesto > 0 ? Math.round((f.gasto / presupuesto) * 100) : null;
      // Pasado: gastó más que el presupuesto. Cerca: llegó al % de alerta (solo variables:
      // un fijo pagado completo queda en 100% y eso es lo normal, no un aviso).
      const estado = pct === null ? (f.gasto > 0 ? 'sin' : 'ok')
        : f.gasto > presupuesto ? 'pasado'
        : pct >= alerta && f.tipo !== 'Fijo' && f.gasto < presupuesto ? 'cerca' : 'ok';
      return { id: f.id, nombre: f.nombre, tipo: f.tipo, presupuesto, gasto: f.gasto, pct, estado };
    })
    .filter((x) => x.presupuesto > 0 || x.gasto !== 0)
    .sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1) || b.gasto - a.gasto);

  const [a, m] = mes.split('-').map(Number);
  const diasMes = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return {
    mes, alertaPct: alerta, categorias,
    totalPresupuesto: categorias.reduce((s, x) => s + x.presupuesto, 0),
    totalGasto: categorias.reduce((s, x) => s + x.gasto, 0),
    diasMes, diaActual: mes === actual ? Number(c.hoy.slice(8, 10)) : mes < actual ? diasMes : 0,
    alertas: categorias.filter((x) => x.estado === 'cerca' || x.estado === 'pasado').length,
  };
}

// ------------------------------------------------------------ gestión (categorías, fijos, ajustes)
const FRECUENCIAS: Record<number, string> = { 1: 'Mensual', 3: 'Cada 3 meses', 4: 'Cada 4 meses', 12: 'Anual' };

async function getGestion(c: Ctx) {
  const actual = mesActual(c);
  const [filas, plan, ing, alerta] = await Promise.all([
    filasPresupuesto(c, actual),
    c.db
      .prepare(
        `SELECT p.id, p.categoria_id, c.nombre AS categoria, p.monto, p.partes, p.dia_pago, p.cada_meses, p.desde_mes, p.hasta_mes,
                p.cuenta_id, k.nombre AS cuenta
           FROM plantillas_fijos p JOIN categorias c ON c.id = p.categoria_id LEFT JOIN cuentas k ON k.id = p.cuenta_id
          WHERE p.hasta_mes IS NULL OR p.hasta_mes >= ?1
          ORDER BY p.orden, p.id`,
      )
      .bind(actual)
      .all<{ id: number; categoria_id: number; categoria: string; monto: number; partes: number; dia_pago: number | null; cada_meses: number; desde_mes: string; hasta_mes: string | null; cuenta_id: number | null; cuenta: string | null }>(),
    c.db
      .prepare('SELECT id, concepto, monto, desde_mes, hasta_mes FROM ingresos_recurrentes WHERE hasta_mes IS NULL OR hasta_mes >= ?1 ORDER BY desde_mes, id')
      .bind(actual)
      .all<{ id: number; concepto: string; monto: number; desde_mes: string; hasta_mes: string | null }>(),
    alertaPct(c),
  ]);
  const usos = await c.db
    .prepare('SELECT categoria_id, COUNT(*) AS n FROM gastos WHERE eliminado_en IS NULL GROUP BY categoria_id')
    .all<{ categoria_id: number; n: number }>();
  const nUsos = new Map(usos.results.map((u) => [u.categoria_id, u.n]));
  return {
    mesActual: actual,
    alertaPct: alerta,
    categorias: filas.map((f) => ({
      id: f.id, nombre: f.nombre, tipo: f.tipo, activa: !!f.activa,
      presupuesto: f.explicito, presupuestoAuto: f.explicito === null ? presupuestoDe(f) : presupuestoDe({ ...f, explicito: null }),
      usos: nUsos.get(f.id) ?? 0,
    })),
    plantillas: plan.results.map((p) => ({
      id: p.id, categoria: p.categoria, monto: p.monto, partes: p.partes, diaPago: p.dia_pago,
      cadaMeses: p.cada_meses, frecuencia: FRECUENCIAS[p.cada_meses] ?? `Cada ${p.cada_meses} meses`,
      desdeMes: p.desde_mes, hastaMes: p.hasta_mes, cuentaId: p.cuenta_id, cuenta: p.cuenta,
    })),
    ingresos: ing.results.map((r) => ({ id: r.id, concepto: r.concepto, monto: r.monto, desdeMes: r.desde_mes, hastaMes: r.hasta_mes })),
  };
}

async function editarCategoria(c: Ctx, p: P): Promise<Ok | Fallo> {
  const id = entero(p.id);
  const cat = await c.db.prepare('SELECT * FROM categorias WHERE id = ?1').bind(id).first<{ id: number; nombre: string; tipo: string; presupuesto: number | null; activa: number }>();
  if (!cat) return fallo('No encontré esa categoría.');

  const nombre = p.nombre !== undefined ? texto(p.nombre, 60) : cat.nombre;
  if (!nombre) return fallo('Escribe un nombre.');
  const tipo = p.tipo === undefined ? cat.tipo : p.tipo === 'Fijo' ? 'Fijo' : 'Variable';
  let presupuesto = cat.presupuesto;
  if (p.presupuesto !== undefined) {
    if (p.presupuesto === null || p.presupuesto === '') presupuesto = null;
    else {
      const m = monto(p.presupuesto);
      if (isNaN(m) || m < 0) return fallo('El presupuesto no es válido.');
      presupuesto = m;
    }
  }
  const activa = p.activa === undefined ? cat.activa : verdad(p.activa) ? 1 : 0;
  if (!activa && cat.activa) {
    const plan = await c.db
      .prepare('SELECT COUNT(*) AS n FROM plantillas_fijos WHERE categoria_id = ?1 AND (hasta_mes IS NULL OR hasta_mes >= ?2)')
      .bind(id, mesActual(c))
      .first<{ n: number }>();
    if (plan && plan.n > 0) return fallo('Esta categoría tiene pagos fijos activos: termínalos primero.');
  }
  try {
    await c.db
      .prepare('UPDATE categorias SET nombre = ?2, tipo = ?3, presupuesto = ?4, activa = ?5 WHERE id = ?1')
      .bind(id, nombre, tipo, presupuesto, activa)
      .run();
  } catch (e) {
    if (String(e).includes('UNIQUE')) return fallo('Ya existe una categoría con ese nombre.');
    throw e;
  }
  return { ok: true, mensaje: 'Categoría guardada ✅' };
}

/** Regenera los meses ya abiertos de una plantilla (desde el actual): borra lo pendiente y lo vuelve a crear. */
async function regenerarPlantilla(c: Ctx, plantillaId: number, montoNuevo: number): Promise<void> {
  const actual = mesActual(c);
  const desde = (await c.db.prepare("SELECT valor FROM ajustes WHERE clave = 'fijos_generar_desde'").first<{ valor: string }>())?.valor ?? '0000-00';
  const inicio = actual > desde ? actual : desde;
  await c.db.batch([
    // Meses que salen de plantillas: lo pendiente se borra y se vuelve a generar con la regla nueva.
    c.db.prepare('DELETE FROM fijos WHERE plantilla_id = ?1 AND mes >= ?2 AND pagado = 0 AND omitido = 0').bind(plantillaId, inicio),
    // Meses importados de la hoja (antes de fijos_generar_desde): solo se actualiza el monto pendiente.
    c.db
      .prepare('UPDATE fijos SET monto_planeado = ?3 WHERE plantilla_id = ?1 AND mes >= ?2 AND mes < ?4 AND pagado = 0')
      .bind(plantillaId, actual, montoNuevo, desde),
  ]);
  for (let m = inicio; m <= sumarMeses(actual, MESES_FUTUROS); m = sumarMeses(m, 1)) await generarMes(c, m);
}

async function guardarPlantilla(c: Ctx, p: P): Promise<Ok | Fallo> {
  const m = monto(p.monto);
  if (isNaN(m) || m <= 0) return fallo('El monto no es válido.');
  const partes = p.partes === undefined ? 1 : entero(p.partes);
  if (isNaN(partes) || partes < 1 || partes > 12) return fallo('Las partes van de 1 a 12.');
  const cada = p.cadaMeses === undefined ? 1 : entero(p.cadaMeses);
  if (isNaN(cada) || cada < 1 || cada > 24) return fallo('La frecuencia no es válida.');
  let dia: number | null = null;
  if (p.diaPago !== undefined && p.diaPago !== null && p.diaPago !== '') {
    dia = entero(p.diaPago);
    if (isNaN(dia) || dia < 1 || dia > 31) return fallo('Escribe un día entre 1 y 31.');
  }
  const actual = mesActual(c);
  const desdeMes = p.desdeMes === undefined || p.desdeMes === '' ? actual : p.desdeMes;
  if (!mesValido(desdeMes)) return fallo('El mes no es válido (usa AAAA-MM).');
  // Con qué se paga (opcional). undefined = no cambiar.
  const cuenta = p.cuentaId === undefined ? undefined : await leerCuenta(c, { cuentaId: p.cuentaId });
  if (cuenta && 'ok' in cuenta) return cuenta;

  let id: number;
  if (p.id === undefined || p.id === null || p.id === '') {
    const catId = await categoriaId(c, p.categoria, true);
    if (catId === null) return fallo('Elige una categoría.');
    const r = await c.db
      .prepare(
        `INSERT INTO plantillas_fijos (categoria_id, monto, partes, dia_pago, cada_meses, desde_mes, cuenta_id, orden)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, (SELECT COALESCE(MAX(orden), 0) + 1 FROM plantillas_fijos)) RETURNING id`,
      )
      .bind(catId, m, partes, dia, cada, desdeMes, cuenta ? cuenta.id : null)
      .first<{ id: number }>();
    id = r!.id;
  } else {
    id = entero(p.id);
    const r = await c.db
      .prepare(
        `UPDATE plantillas_fijos SET monto = ?2, partes = ?3, dia_pago = ?4, cada_meses = ?5, desde_mes = ?6,
           cuenta_id = CASE WHEN ?7 = 1 THEN ?8 ELSE cuenta_id END WHERE id = ?1`,
      )
      .bind(id, m, partes, dia, cada, desdeMes, cuenta === undefined ? 0 : 1, cuenta ? cuenta.id : null)
      .run();
    if (!r.meta.changes) return fallo('No encontré ese pago fijo.');
  }
  await regenerarPlantilla(c, id, m);
  return { ok: true, mensaje: 'Pago fijo guardado ✅', id };
}

/** Deja de generar el fijo desde un mes (por defecto el actual) y lo quita de ahí en adelante si no está pagado. */
async function terminarPlantilla(c: Ctx, idIn: unknown, desdeMes: unknown): Promise<Ok | Fallo> {
  const id = entero(idIn);
  const desde = desdeMes === undefined || desdeMes === '' ? mesActual(c) : desdeMes;
  if (!mesValido(desde)) return fallo('El mes no es válido (usa AAAA-MM).');
  const res = await c.db.batch([
    c.db.prepare('UPDATE plantillas_fijos SET hasta_mes = ?2 WHERE id = ?1').bind(id, sumarMeses(desde, -1)),
    c.db.prepare('UPDATE fijos SET omitido = 1 WHERE plantilla_id = ?1 AND mes >= ?2 AND pagado = 0 AND omitido = 0').bind(id, desde),
  ]);
  if (!res[0].meta.changes) return fallo('No encontré ese pago fijo.');
  return { ok: true, mensaje: 'Pago fijo terminado desde ' + desde + ' ✅' };
}

// Temas visuales: la lista debe coincidir con TEMAS en public/js/app.js y los bloques de public/css/app.css.
const TEMAS = ['dorado', 'morado', 'azul', 'verde', 'grafito', 'oceano', 'coral', 'bosque', 'lavanda'];
const MODOS_TEMA = ['auto', 'claro', 'oscuro'];

async function getPreferencias(c: Ctx): Promise<{ tema: string; modo: string }> {
  const r = await c.db.prepare("SELECT clave, valor FROM ajustes WHERE clave IN ('tema', 'tema_modo')").all<{ clave: string; valor: string }>();
  const m = new Map(r.results.map((x) => [x.clave, x.valor]));
  return { tema: m.get('tema') ?? '', modo: m.get('tema_modo') ?? '' };
}

async function guardarAjuste(c: Ctx, clave: unknown, valor: unknown): Promise<Ok | Fallo> {
  if (clave === 'tema' || clave === 'tema_modo') {
    const lista = clave === 'tema' ? TEMAS : MODOS_TEMA;
    if (typeof valor !== 'string' || !lista.includes(valor)) return fallo('Tema no válido.');
    await c.db.prepare('INSERT INTO ajustes (clave, valor) VALUES (?1, ?2) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor')
      .bind(clave, valor).run();
    return { ok: true, mensaje: '' };
  }
  if (clave !== 'alerta_pct') return fallo('Ajuste no permitido.');
  const n = entero(valor);
  if (isNaN(n) || n < 1 || n > 100) return fallo('Escribe un porcentaje entre 1 y 100.');
  await c.db.prepare("UPDATE ajustes SET valor = ?1 WHERE clave = 'alerta_pct'").bind(String(n)).run();
  return { ok: true, mensaje: 'Ajuste guardado ✅' };
}
