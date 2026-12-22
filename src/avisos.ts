// Estado del mes en pocas palabras (para el Atajo de iPhone) y notificaciones push:
// suscripciones, avisos programados (Cron) y aviso de presupuesto al registrar un gasto.

import { getFijosEstado, getPresupuestos, getResumenMes, type Ctx } from './acciones';
import { mesDe } from './fechas';
import { getCuentas } from './cuentas';
import { enviarPush, type Suscripcion, type Vapid } from './webpush';

type P = Record<string, unknown>;
const fmt = (n: number) => (n < 0 ? '-$' : '$') + Math.round(Math.abs(n)).toLocaleString('es-CO');
const diasDelMes = (mes: string) => { const [a, m] = mes.split('-').map(Number); return new Date(Date.UTC(a, m, 0)).getUTCDate(); };

// ------------------------------------------------------------ estado del mes
export async function estadoMes(c: Ctx) {
  const mes = mesDe(c.hoy);
  const dia = Number(c.hoy.slice(8, 10));
  const [r, f, p] = await Promise.all([getResumenMes(c, mes), getFijosEstado(c, mes), getPresupuestos(c, mes)]);
  const resumen = r as { restante: number; gastoReal: number; planeado: number; retiro: number };
  const diasRestantes = diasDelMes(mes) - dia + 1;
  const pendientes = f.items.filter((i) => !i.pagado);
  const presu = p as { categorias?: { id: number; nombre: string; tipo: string; estado: string; pct: number | null; gasto: number; presupuesto: number }[] };
  return {
    mes, dia, diasRestantes,
    restante: resumen.restante,
    gastoReal: resumen.gastoReal,
    porDia: resumen.restante > 0 ? resumen.restante / diasRestantes : 0,
    pendientes,
    fijosHoy: pendientes.filter((i) => i.diaPago === dia),
    fijosManana: pendientes.filter((i) => i.diaPago === dia + 1),
    fijosVencidos: pendientes.filter((i) => i.diaPago && i.diaPago < dia),
    badge: pendientes.filter((i) => i.diaPago && i.diaPago <= dia).length,
    categoriasPresu: presu.categorias ?? [],
  };
}

/** Lo que muestra el Atajo: una frase + las categorías para elegir (variables primero). */
export async function getResumenAtajo(c: Ctx) {
  const e = await estadoMes(c);
  const { results } = await c.db
    .prepare(
      `SELECT c.nombre FROM categorias c
        WHERE c.activa = 1
        ORDER BY (c.tipo = 'Fijo'),
                 (SELECT COUNT(*) FROM gastos g WHERE g.categoria_id = c.id AND g.eliminado_en IS NULL AND g.fecha >= date(?1, '-90 day')) DESC,
                 c.orden`,
    )
    .bind(c.hoy)
    .all<{ nombre: string }>();
  const partes = [
    e.restante >= 0 ? `Te quedan ${fmt(e.restante)}` : `Vas ${fmt(-e.restante)} por encima`,
    e.restante > 0 ? `${fmt(e.porDia)}/día por ${e.diasRestantes} ${e.diasRestantes === 1 ? 'día' : 'días'}` : '',
    e.fijosVencidos.length ? `${e.fijosVencidos.length} fijo${e.fijosVencidos.length > 1 ? 's' : ''} vencido${e.fijosVencidos.length > 1 ? 's' : ''}` : '',
    e.fijosHoy.length ? `hoy pagas ${e.fijosHoy.map((i) => i.categoria).join(', ')}` : '',
  ].filter(Boolean);
  return {
    ok: true,
    texto: partes.join(' · '),
    restante: e.restante, porDia: Math.round(e.porDia), diasRestantes: e.diasRestantes,
    fijosPendientes: e.pendientes.length,
    categorias: results.map((x) => x.nombre),
  };
}

// ------------------------------------------------------------ suscripciones
function vapidDe(c: Ctx): Vapid | null {
  const { VAPID_PUBLICA, VAPID_PRIVADA, APP_URL } = c.env;
  if (!VAPID_PUBLICA || !VAPID_PRIVADA) return null;
  return { publica: VAPID_PUBLICA, privada: VAPID_PRIVADA, sujeto: APP_URL || 'https://finanzas-caro.carovigue0309.workers.dev' };
}

const TIPOS_AVISO = ['aviso_fijos', 'aviso_presupuesto', 'aviso_noche', 'aviso_semanal', 'aviso_tarjetas'] as const;
async function avisosActivos(c: Ctx): Promise<Record<string, boolean>> {
  const { results } = await c.db.prepare("SELECT clave, valor FROM ajustes WHERE clave LIKE 'aviso_%'").all<{ clave: string; valor: string }>();
  const out: Record<string, boolean> = {};
  for (const t of TIPOS_AVISO) out[t] = (results.find((r) => r.clave === t)?.valor ?? '1') === '1';
  return out;
}

export async function getAvisos(c: Ctx, p: P) {
  const endpoint = typeof p.endpoint === 'string' ? p.endpoint : '';
  const suscrito = endpoint
    ? !!(await c.db.prepare('SELECT 1 FROM push_suscripciones WHERE endpoint = ?1').bind(endpoint).first())
    : false;
  return { vapidPublica: c.env.VAPID_PUBLICA || '', configurado: !!vapidDe(c), suscrito, avisos: await avisosActivos(c) };
}

function endpointValido(s: unknown): s is string {
  if (typeof s !== 'string' || s.length > 1000) return false;
  try { return new URL(s).protocol === 'https:'; } catch { return false; }
}

export async function guardarSuscripcion(c: Ctx, p: P) {
  const keys = (p.keys ?? {}) as P;
  if (!endpointValido(p.endpoint) || typeof keys.p256dh !== 'string' || typeof keys.auth !== 'string'
    || keys.p256dh.length > 200 || keys.auth.length > 100) {
    return { ok: false, mensaje: 'Suscripción no válida.' };
  }
  await c.db
    .prepare(
      `INSERT INTO push_suscripciones (endpoint, p256dh, auth) VALUES (?1, ?2, ?3)
       ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, ultimo_error = NULL`,
    )
    .bind(p.endpoint, keys.p256dh, keys.auth)
    .run();
  return { ok: true, mensaje: 'Notificaciones activadas ✅' };
}

export async function borrarSuscripcion(c: Ctx, p: P) {
  if (typeof p.endpoint === 'string') await c.db.prepare('DELETE FROM push_suscripciones WHERE endpoint = ?1').bind(p.endpoint).run();
  return { ok: true, mensaje: 'Notificaciones desactivadas' };
}

export async function guardarAviso(c: Ctx, clave: unknown, valor: unknown) {
  if (!TIPOS_AVISO.includes(clave as (typeof TIPOS_AVISO)[number])) return { ok: false, mensaje: 'Ajuste no permitido.' };
  const v = valor === true || valor === '1' || valor === 1 ? '1' : '0';
  await c.db.prepare('INSERT INTO ajustes (clave, valor) VALUES (?1, ?2) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor').bind(clave, v).run();
  return { ok: true, mensaje: '' };
}

// ------------------------------------------------------------ envío
interface Mensaje { title: string; body: string; tag: string; badge?: number; url?: string }

/** Envía a todos los dispositivos; borra los que el navegador ya no acepta. Devuelve cuántos recibieron. */
export async function enviarATodos(c: Ctx, m: Mensaje): Promise<number> {
  const v = vapidDe(c);
  if (!v) return 0;
  const { results } = await c.db.prepare('SELECT endpoint, p256dh, auth FROM push_suscripciones').all<Suscripcion>();
  let enviados = 0;
  for (const s of results) {
    try {
      const r = await enviarPush(s, { url: './', ...m }, v);
      if (r.ok) enviados++;
      else if (r.vencida) await c.db.prepare('DELETE FROM push_suscripciones WHERE endpoint = ?1').bind(s.endpoint).run();
      else await c.db.prepare('UPDATE push_suscripciones SET ultimo_error = ?2 WHERE endpoint = ?1').bind(s.endpoint, `${r.status} ${r.detalle ?? ''}`).run();
    } catch (err) {
      await c.db.prepare('UPDATE push_suscripciones SET ultimo_error = ?2 WHERE endpoint = ?1')
        .bind(s.endpoint, String(err instanceof Error ? err.message : err).slice(0, 200)).run();
    }
  }
  return enviados;
}

/** true si la clave es nueva (y la marca); false si ese aviso ya salió. */
async function primeraVez(c: Ctx, clave: string): Promise<boolean> {
  const r = await c.db.prepare('INSERT OR IGNORE INTO avisos_enviados (clave) VALUES (?1)').bind(clave).run();
  return (r.meta.changes ?? 0) > 0;
}

export async function probarNotificacion(c: Ctx) {
  if (!vapidDe(c)) return { ok: false, mensaje: 'Falta configurar las llaves VAPID en el servidor.' };
  const e = await estadoMes(c);
  const n = await enviarATodos(c, {
    title: 'Finanzas', tag: 'prueba', badge: e.badge,
    body: `Las notificaciones funcionan ✅ ${e.restante >= 0 ? 'Te quedan ' + fmt(e.restante) + ' este mes.' : ''}`.trim(),
  });
  return n > 0 ? { ok: true, mensaje: 'Notificación enviada' } : { ok: false, mensaje: 'No hay dispositivos suscritos o el envío falló.' };
}

/** Después de registrar o editar un gasto: avisa si una categoría cruzó el límite (una vez por mes y estado). */
export async function revisarPresupuesto(c: Ctx): Promise<void> {
  const activos = await avisosActivos(c);
  if (!activos.aviso_presupuesto) return;
  const e = await estadoMes(c);
  for (const cat of e.categoriasPresu) {
    if (cat.estado !== 'pasado' && cat.estado !== 'cerca') continue;
    if (!(await primeraVez(c, `presu:${e.mes}:${cat.id}:${cat.estado}`))) continue;
    await enviarATodos(c, cat.estado === 'pasado'
      ? { title: `${cat.nombre}: presupuesto superado`, body: `Llevas ${fmt(cat.gasto)} de ${fmt(cat.presupuesto)} (+${fmt(cat.gasto - cat.presupuesto)}).`, tag: `presu-${cat.id}`, badge: e.badge }
      : { title: `${cat.nombre} va en ${cat.pct}%`, body: `Llevas ${fmt(cat.gasto)} de ${fmt(cat.presupuesto)}. Te quedan ${fmt(cat.presupuesto - cat.gasto)}.`, tag: `presu-${cat.id}`, badge: e.badge });
  }
}

/** Cron de la mañana (8:00 Bogotá): pagos fijos de hoy, de mañana y vencidos. */
export async function avisoManana(c: Ctx): Promise<void> {
  const activos = await avisosActivos(c);
  if (!activos.aviso_fijos) return;
  const e = await estadoMes(c);
  const lineas: string[] = [];
  type Fijo = (typeof e.pendientes)[number];
  const hoy: Fijo[] = [];
  for (const i of e.fijosHoy) if (await primeraVez(c, `fijo-hoy:${i.fila}`)) hoy.push(i);
  const manana: Fijo[] = [];
  for (const i of e.fijosManana) if (await primeraVez(c, `fijo-man:${i.fila}`)) manana.push(i);
  const vencidos: Fijo[] = [];
  for (const i of e.fijosVencidos) if (await primeraVez(c, `fijo-venc:${i.fila}`)) vencidos.push(i);
  const lista = (xs: Fijo[]) => xs.map((i) => `${i.categoria} ${fmt(i.montoPlaneado)}`).join(', ');
  if (hoy.length) lineas.push(`Hoy: ${lista(hoy)}`);
  if (manana.length) lineas.push(`Mañana: ${lista(manana)}`);
  if (vencidos.length) lineas.push(`Vencido${vencidos.length > 1 ? 's' : ''}: ${lista(vencidos)}`);
  if (!lineas.length) return;
  await enviarATodos(c, {
    title: hoy.length ? 'Hoy toca pagar' : vencidos.length ? 'Tienes pagos vencidos' : 'Mañana toca pagar',
    body: lineas.join('\n'), tag: 'fijos', badge: e.badge,
  });
}

/** Cron de la noche (21:00 Bogotá): resumen el domingo; el resto de días, recordatorio si no registraste nada. */
export async function avisoNoche(c: Ctx): Promise<void> {
  const activos = await avisosActivos(c);
  const domingo = new Date(c.hoy + 'T12:00:00Z').getUTCDay() === 0;
  if (domingo && activos.aviso_semanal) {
    const e = await estadoMes(c);
    const sem = await c.db
      .prepare(
        `SELECT COALESCE(SUM(g.monto), 0) AS total,
                (SELECT c.nombre FROM gastos g2 JOIN categorias c ON c.id = g2.categoria_id
                  WHERE g2.eliminado_en IS NULL AND g2.origen <> 'fijo' AND g2.fecha BETWEEN date(?1, '-6 day') AND ?1
                  GROUP BY c.id ORDER BY SUM(g2.monto) DESC LIMIT 1) AS top
           FROM gastos g WHERE g.eliminado_en IS NULL AND g.origen <> 'fijo' AND g.fecha BETWEEN date(?1, '-6 day') AND ?1`,
      )
      .bind(c.hoy)
      .first<{ total: number; top: string | null }>();
    await enviarATodos(c, {
      title: 'Tu semana',
      body: `Gastaste ${fmt(sem?.total ?? 0)} en variables${sem?.top ? ` (más en ${sem.top})` : ''}. `
        + (e.restante >= 0 ? `Te quedan ${fmt(e.restante)} del mes, ${fmt(e.porDia)}/día.` : `Vas ${fmt(-e.restante)} por encima del mes.`),
      tag: 'semana', badge: e.badge,
    });
    return;
  }
  if (!activos.aviso_noche) return;
  const hoyCuenta = await c.db
    .prepare("SELECT COUNT(*) AS n FROM gastos WHERE fecha = ?1 AND origen <> 'fijo' AND (cuota IS NULL OR cuota = 1) AND eliminado_en IS NULL")
    .bind(c.hoy)
    .first<{ n: number }>();
  if ((hoyCuenta?.n ?? 0) > 0) return;
  await enviarATodos(c, { title: '¿Gastaste algo hoy?', body: 'No has registrado movimientos hoy. Toca para agregarlos.', tag: 'noche', url: './?nuevo=1' });
}

/** Cron de la mañana (8:00 Bogotá): tarjetas con corte mañana o pago en 3 días / hoy (app de Caro). */
export async function avisoTarjetas(c: Ctx): Promise<void> {
  const activos = await avisosActivos(c);
  if (!activos.aviso_tarjetas) return;
  const { cuentas } = await getCuentas(c);
  for (const k of cuentas) {
    if (!k.activa || k.tipo !== 'credito') continue;
    if (k.diasParaCorte === 1 && (await primeraVez(c, `tarjeta-corte:${k.id}:${k.proximoCorte}`))) {
      await enviarATodos(c, {
        title: `Mañana corta tu ${k.nombre}`,
        body: `Este mes llevas ${fmt(k.cargosMes)} en ella.` + (k.disponible !== null ? ` Disponible: ${fmt(k.disponible)}.` : ''),
        tag: `tarjeta-${k.id}`,
      });
    }
    const pago = k.diasParaPago;
    // Sin nada por pagar del corte no se avisa el pago.
    if ((pago === 0 || pago === 3) && (k.aPagar === null || k.aPagar > 0)
      && (await primeraVez(c, `tarjeta-pago:${k.id}:${k.proximoPago}:${pago}`))) {
      await enviarATodos(c, {
        title: pago === 0 ? `Hoy pagas tu ${k.nombre}` : `En 3 días pagas tu ${k.nombre} (${k.proximoPagoTxt.slice(0, 5)})`,
        body: k.aPagar !== null
          ? `A pagar de este corte: ${fmt(k.aPagar)}.` + (k.usado !== null ? ` Deuda total: ${fmt(k.usado)}.` : '')
          : `Cargos de este mes: ${fmt(k.cargosMes)}.` + (k.usado !== null ? ` Deuda total: ${fmt(k.usado)}.` : ''),
        tag: `tarjeta-${k.id}`,
      });
    }
    // Cupo alto: una vez al mes por tarjeta al pasar del 80 %.
    if (k.cupo && k.usado !== null && k.usado >= k.cupo * 0.8
      && (await primeraVez(c, `tarjeta-cupo:${k.id}:${c.hoy.slice(0, 7)}`))) {
      await enviarATodos(c, {
        title: `Tu ${k.nombre} va en ${Math.round((k.usado / k.cupo) * 100)}% del cupo`,
        body: `Te quedan ${fmt(Math.max(0, k.cupo - k.usado))} disponibles.`,
        tag: `tarjeta-cupo-${k.id}`,
      });
    }
  }
}
