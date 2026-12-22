// Comisiones (viajes de trabajo), traídas de la app vieja de Caro (Apps Script).
// Mismos nombres de acción y de campos que usaba su app.js: crearComision, registrarGastoComision,
// cerrarComision, marcarTransporteDevuelto y getComisiones. Los gastos de una comisión no cuentan
// en el gasto del mes: viven en su propia tabla.

import type { Ctx } from './acciones';
import { fechaValida, formatoFecha } from './fechas';
import { leerCuenta } from './cuentas';

type P = Record<string, unknown>;
type Ok = { ok: true; mensaje: string; [k: string]: unknown };
type Fallo = { ok: false; mensaje: string };

const fallo = (mensaje: string): Fallo => ({ ok: false, mensaje });
const ahoraISO = () => new Date().toISOString().slice(0, 19) + 'Z';

/** Pesos enteros. En texto, los puntos y comas son de miles ('300.000'): solo cuentan los dígitos. */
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

/** 'viaticos', 'Viáticos', 'transporte'… → nombre de la bolsa como se guarda. */
function bolsaDe(v: unknown): 'Viáticos' | 'Transporte' | null {
  const t = String(v ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  if (t.startsWith('viatic')) return 'Viáticos';
  if (t.startsWith('transport')) return 'Transporte';
  return null;
}

export const ACCIONES_COMISIONES_QUE_ESCRIBEN = [
  'crearComision', 'editarComision', 'registrarGastoComision', 'eliminarGastoComision', 'restaurarGastoComision',
  'cerrarComision', 'reabrirComision', 'marcarTransporteDevuelto', 'eliminarComision', 'restaurarComision',
];

export function accionComision(action: string, p: P, c: Ctx): Promise<unknown> | null {
  switch (action) {
    case 'getComisiones': return getComisiones(c);
    case 'getRacha': return getRacha(c);
    case 'crearComision': return conTry(() => crearComision(c, p));
    case 'editarComision': return conTry(() => editarComision(c, p));
    case 'registrarGastoComision': return conTry(() => registrarGastoComision(c, p));
    case 'eliminarGastoComision': return conTry(() => cambiarPapeleraGasto(c, p.id, true));
    case 'restaurarGastoComision': return conTry(() => cambiarPapeleraGasto(c, p.id, false));
    case 'cerrarComision': return conTry(() => cerrarComision(c, p.comisionId));
    case 'reabrirComision': return conTry(() => reabrirComision(c, p.comisionId));
    case 'marcarTransporteDevuelto': return conTry(() => marcarTransporteDevuelto(c, p.comisionId, p.devuelto));
    case 'eliminarComision': return conTry(() => cambiarPapeleraComision(c, p.comisionId, true));
    case 'restaurarComision': return conTry(() => cambiarPapeleraComision(c, p.comisionId, false));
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

interface FilaComision {
  id: number; fecha: string; destino: string; monto_viaticos: number; monto_transporte: number;
  estado: 'Activa' | 'Cerrada'; cerrada_en: string | null; transporte_devuelto: number;
}
interface FilaGasto { id: number; comision_id: number; fecha: string; bolsa: string; descripcion: string; monto: number }

async function getComisiones(c: Ctx) {
  const [cs, gs] = await c.db.batch([
    c.db.prepare(
      `SELECT id, fecha, destino, monto_viaticos, monto_transporte, estado, cerrada_en, transporte_devuelto
       FROM comisiones WHERE eliminado_en IS NULL
       ORDER BY estado = 'Cerrada', fecha DESC, id DESC`,
    ),
    c.db.prepare(
      `SELECT g.id, g.comision_id, g.fecha, g.bolsa, g.descripcion, g.monto
       FROM gastos_comision g JOIN comisiones k ON k.id = g.comision_id
       WHERE g.eliminado_en IS NULL AND k.eliminado_en IS NULL
       ORDER BY g.fecha DESC, g.id DESC`,
    ),
  ]);
  const porComision = new Map<number, FilaGasto[]>();
  for (const g of gs.results as unknown as FilaGasto[]) {
    if (!porComision.has(g.comision_id)) porComision.set(g.comision_id, []);
    porComision.get(g.comision_id)!.push(g);
  }
  const comisiones = (cs.results as unknown as FilaComision[]).map((k) => {
    const gastos = porComision.get(k.id) ?? [];
    const suma = (b: string) => gastos.filter((g) => g.bolsa === b).reduce((s, g) => s + g.monto, 0);
    const gv = suma('Viáticos'), gt = suma('Transporte');
    return {
      id: k.id,
      fechaISO: k.fecha,
      fecha: formatoFecha(k.fecha),
      destino: k.destino,
      montoViaticos: k.monto_viaticos,
      montoTransporte: k.monto_transporte,
      gastadoViaticos: gv,
      gastadoTransporte: gt,
      saldoViaticos: k.monto_viaticos - gv,
      saldoTransporte: k.monto_transporte - gt,
      estado: k.estado,
      fechaCierre: k.cerrada_en ? formatoFecha(k.cerrada_en) : '',
      transporteDevuelto: !!k.transporte_devuelto,
      gastos: gastos.map((g) => ({
        id: g.id, fechaISO: g.fecha, fecha: formatoFecha(g.fecha), bolsa: g.bolsa, descripcion: g.descripcion, monto: g.monto,
      })),
    };
  });
  const porDevolver = comisiones
    .filter((k) => k.estado === 'Cerrada' && !k.transporteDevuelto && k.saldoTransporte > 0)
    .reduce((s, k) => s + k.saldoTransporte, 0);
  return { comisiones, porDevolver };
}

function leerMontos(p: P): { mv: number; mt: number } | Fallo {
  const mv = p.montoViaticos === '' || p.montoViaticos == null ? 0 : monto(p.montoViaticos);
  const mt = p.montoTransporte === '' || p.montoTransporte == null ? 0 : monto(p.montoTransporte);
  if (isNaN(mv) || isNaN(mt) || mv < 0 || mt < 0) return fallo('Los montos no son válidos.');
  if (mv === 0 && mt === 0) return fallo('Pon al menos un monto (viáticos o transporte).');
  return { mv, mt };
}

async function crearComision(c: Ctx, p: P): Promise<Ok | Fallo> {
  const destino = texto(p.destino, 120);
  if (!destino) return fallo('Escribe el destino o descripción.');
  const montos = leerMontos(p);
  if ('ok' in montos) return montos;
  let fecha = c.hoy;
  if (p.fecha) {
    if (!fechaValida(p.fecha)) return fallo('La fecha no es válida.');
    fecha = p.fecha;
  }
  const r = await c.db
    .prepare('INSERT INTO comisiones (fecha, destino, monto_viaticos, monto_transporte) VALUES (?1, ?2, ?3, ?4) RETURNING id')
    .bind(fecha, destino, montos.mv, montos.mt)
    .first<{ id: number }>();
  return { ok: true, mensaje: 'Comisión creada ✅', id: r?.id };
}

async function editarComision(c: Ctx, p: P): Promise<Ok | Fallo> {
  const id = entero(p.comisionId);
  const destino = texto(p.destino, 120);
  if (!destino) return fallo('Escribe el destino o descripción.');
  const montos = leerMontos(p);
  if ('ok' in montos) return montos;
  if (!fechaValida(p.fecha)) return fallo('La fecha no es válida.');
  const r = await c.db
    .prepare(
      `UPDATE comisiones SET fecha = ?2, destino = ?3, monto_viaticos = ?4, monto_transporte = ?5
       WHERE id = ?1 AND eliminado_en IS NULL`,
    )
    .bind(id, p.fecha, destino, montos.mv, montos.mt)
    .run();
  if (!r.meta.changes) return fallo('No encontré esa comisión.');
  return { ok: true, mensaje: 'Comisión actualizada ✅' };
}

async function leerComision(c: Ctx, idIn: unknown): Promise<FilaComision | null> {
  return c.db
    .prepare('SELECT * FROM comisiones WHERE id = ?1 AND eliminado_en IS NULL')
    .bind(entero(idIn))
    .first<FilaComision>();
}

async function registrarGastoComision(c: Ctx, p: P): Promise<Ok | Fallo> {
  const idExterno = p.idExterno == null || p.idExterno === '' ? null : texto(p.idExterno, 120);
  if (idExterno) {
    const ya = await c.db.prepare('SELECT id FROM gastos_comision WHERE id_externo = ?1').bind(idExterno).first<{ id: number }>();
    if (ya) return { ok: true, mensaje: 'Ya estaba registrado ✅', duplicado: true, id: ya.id };
  }
  const k = await leerComision(c, p.comisionId);
  if (!k) return fallo('Elige a cuál comisión pertenece.');
  if (k.estado !== 'Activa') return fallo('Esa comisión ya está cerrada. Reábrela para agregar gastos.');
  const bolsa = bolsaDe(p.bolsa);
  if (!bolsa) return fallo('Elige la bolsa: Viáticos o Transporte.');
  const m = monto(p.monto);
  if (isNaN(m) || m <= 0) return fallo('El monto no es válido.');
  let fecha = c.hoy;
  if (p.fecha) {
    if (!fechaValida(p.fecha)) return fallo('La fecha no es válida.');
    fecha = p.fecha;
  }
  const cuenta = await leerCuenta(c, p);
  if (cuenta && 'ok' in cuenta) return cuenta;
  const r = await c.db
    .prepare(
      `INSERT INTO gastos_comision (comision_id, fecha, bolsa, descripcion, monto, id_externo, cuenta_id)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) RETURNING id`,
    )
    .bind(k.id, fecha, bolsa, texto(p.descripcion), m, idExterno, cuenta?.id ?? null)
    .first<{ id: number }>();
  return { ok: true, mensaje: 'Gasto de comisión guardado ✅', id: r?.id };
}

async function cambiarPapeleraGasto(c: Ctx, idIn: unknown, eliminar: boolean): Promise<Ok | Fallo> {
  const r = await c.db
    .prepare(
      eliminar
        ? 'UPDATE gastos_comision SET eliminado_en = ?2 WHERE id = ?1 AND eliminado_en IS NULL'
        : 'UPDATE gastos_comision SET eliminado_en = NULL WHERE id = ?1 AND eliminado_en IS NOT NULL AND ?2 IS NOT NULL',
    )
    .bind(entero(idIn), ahoraISO())
    .run();
  if (!r.meta.changes) return fallo('No encontré ese gasto de comisión.');
  return { ok: true, mensaje: eliminar ? 'Gasto eliminado ✅' : 'Gasto restaurado ✅' };
}

async function cerrarComision(c: Ctx, idIn: unknown): Promise<Ok | Fallo> {
  const r = await c.db
    .prepare("UPDATE comisiones SET estado = 'Cerrada', cerrada_en = ?2 WHERE id = ?1 AND estado = 'Activa' AND eliminado_en IS NULL")
    .bind(entero(idIn), c.hoy)
    .run();
  if (!r.meta.changes) return fallo('No encontré esa comisión activa.');
  return { ok: true, mensaje: 'Comisión cerrada ✅' };
}

async function reabrirComision(c: Ctx, idIn: unknown): Promise<Ok | Fallo> {
  const r = await c.db
    .prepare(
      `UPDATE comisiones SET estado = 'Activa', cerrada_en = NULL, transporte_devuelto = 0
       WHERE id = ?1 AND estado = 'Cerrada' AND eliminado_en IS NULL`,
    )
    .bind(entero(idIn))
    .run();
  if (!r.meta.changes) return fallo('No encontré esa comisión cerrada.');
  return { ok: true, mensaje: 'Comisión reabierta ✅' };
}

async function marcarTransporteDevuelto(c: Ctx, idIn: unknown, devuelto: unknown): Promise<Ok | Fallo> {
  const valor = devuelto === false || devuelto === 'false' || devuelto === 0 ? 0 : 1;
  const r = await c.db
    .prepare("UPDATE comisiones SET transporte_devuelto = ?2 WHERE id = ?1 AND estado = 'Cerrada' AND eliminado_en IS NULL")
    .bind(entero(idIn), valor)
    .run();
  if (!r.meta.changes) return fallo('Primero cierra la comisión.');
  return { ok: true, mensaje: valor ? 'Marcado como devuelto ✅' : 'Marcado como pendiente de devolver' };
}

async function cambiarPapeleraComision(c: Ctx, idIn: unknown, eliminar: boolean): Promise<Ok | Fallo> {
  const r = await c.db
    .prepare(
      eliminar
        ? 'UPDATE comisiones SET eliminado_en = ?2 WHERE id = ?1 AND eliminado_en IS NULL'
        : 'UPDATE comisiones SET eliminado_en = NULL WHERE id = ?1 AND eliminado_en IS NOT NULL AND ?2 IS NOT NULL',
    )
    .bind(entero(idIn), ahoraISO())
    .run();
  if (!r.meta.changes) return fallo('No encontré esa comisión.');
  return { ok: true, mensaje: eliminar ? 'Comisión eliminada ✅' : 'Comisión restaurada ✅' };
}

// ------------------------------------------------------------ racha (app de Caro)
/** Días seguidos con al menos un gasto, contando hacia atrás desde hoy. Si hoy aún no hay gasto,
 *  cuenta desde ayer (no se rompe la racha por no haber registrado todavía). */
async function getRacha(c: Ctx) {
  const r = await c.db
    .prepare('SELECT DISTINCT fecha FROM gastos WHERE eliminado_en IS NULL AND fecha <= ?1 AND (cuota IS NULL OR cuota = 1) ORDER BY fecha DESC LIMIT 400')
    .bind(c.hoy)
    .all<{ fecha: string }>();
  const fechas = new Set(r.results.map((x) => x.fecha));
  const dia = new Date(c.hoy + 'T12:00:00Z');
  const isoDia = () => dia.toISOString().slice(0, 10);
  if (!fechas.has(isoDia())) dia.setUTCDate(dia.getUTCDate() - 1);
  let dias = 0;
  while (fechas.has(isoDia())) {
    dias++;
    dia.setUTCDate(dia.getUTCDate() - 1);
  }
  return { dias };
}
