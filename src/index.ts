// Worker finanzas-caro: API compatible con el Apps Script (POST JSON
// { key, action, params }) + frontend estático desde ./public.

import { enrutarAccion, ACCIONES_QUE_ESCRIBEN, type Ctx } from './acciones';
import { avisoManana, avisoNoche, avisoTarjetas, revisarPresupuesto } from './avisos';
import { fechaValida, hoyISO } from './fechas';

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  API_KEY: string;
  HOJA_URL?: string;
  HOY_FORZADO?: string;
  ZONA_HORARIA: string;
  ORIGENES_PERMITIDOS: string;
  APP_URL?: string;
  VAPID_PUBLICA?: string; // secretos: node scripts/vapid.mjs --produccion
  VAPID_PRIVADA?: string;
}

// Gastos que pueden mover un presupuesto: después de guardarlos se revisa si hay que avisar.
const ACCIONES_PRESUPUESTO = new Set(['registrarGasto', 'gastoRapido', 'editarGasto', 'restaurarGasto', 'actualizarGasto']);

function contexto(env: Env): Ctx {
  // HOY_FORZADO solo existe en pruebas locales (`wrangler dev --var HOY_FORZADO:2027-02-10`); nunca va en wrangler.toml.
  const hoy = env.HOY_FORZADO && fechaValida(env.HOY_FORZADO) ? env.HOY_FORZADO : hoyISO(env.ZONA_HORARIA);
  return { db: env.DB, env, hoy };
}

const RUTAS_API = new Set(['/api', '/api/']);
const CRON_MANANA = '0 13 * * *'; // 8:00 Bogotá
const CRON_NOCHE = '0 2 * * *'; // 21:00 Bogotá (02:00 UTC del día siguiente)

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const url = new URL(request.url);
    if (!RUTAS_API.has(url.pathname)) {
      return env.ASSETS.fetch(request);
    }

    const cors = cabecerasCors(request, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    if (request.method === 'GET') {
      return json({ ok: true, mensaje: 'API de Control de Gastos activa.' }, cors);
    }
    if (request.method !== 'POST') {
      return json({ ok: false, mensaje: 'Método no permitido.' }, cors, 405);
    }

    let respuesta: unknown;
    let accion = '';
    try {
      // Apps Script recibía el body como texto (Content-Type text/plain para evitar
      // el preflight de CORS), así que se lee como texto y se parsea.
      const body = JSON.parse(await request.text()) as { key?: unknown; action?: unknown; params?: unknown };
      if (!env.API_KEY || typeof body.key !== 'string' || !(await llaveIgual(body.key, env.API_KEY))) {
        respuesta = { ok: false, mensaje: 'Llave inválida.' };
      } else {
        accion = typeof body.action === 'string' ? body.action : '';
        const c = contexto(env);
        // Sin 'params', los demás campos del cuerpo son los parámetros (más fácil de armar en el Atajo de iPhone).
        const { key: _k, action: _a, params: _p, ...sueltos } = body as Record<string, unknown>;
        const params = body.params && typeof body.params === 'object' ? (body.params as Record<string, unknown>) : sueltos;
        respuesta = await enrutarAccion(accion, params, c);
      }
    } catch (err) {
      respuesta = { ok: false, mensaje: 'Error: ' + (err instanceof Error ? err.message : String(err)) };
    }

    if (ACCIONES_QUE_ESCRIBEN.has(accion)) {
      ctx.waitUntil(registrarLog(env.DB, accion, respuesta));
    }
    if (ACCIONES_PRESUPUESTO.has(accion) && (respuesta as { ok?: boolean } | null)?.ok) {
      ctx.waitUntil(revisarPresupuesto(contexto(env)).catch(() => {}));
    }
    return json(respuesta, cors);
  },

  // Avisos programados (wrangler.toml [triggers]). Las horas del cron van en UTC; Bogotá = UTC-5.
  async scheduled(controller, env, ctx): Promise<void> {
    const c = contexto(env);
    if (controller.cron === CRON_MANANA) {
      ctx.waitUntil(avisoManana(c));
      ctx.waitUntil(avisoTarjetas(c).catch(() => {}));
    }
    else if (controller.cron === CRON_NOCHE) ctx.waitUntil(avisoNoche(c));
  },
} satisfies ExportedHandler<Env>;

function json(data: unknown, extra: Record<string, string>, status = 200): Response {
  // Apps Script devolvía 200 incluso en errores; se mantiene para no romper app.js.
  return new Response(JSON.stringify(data === undefined ? null : data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra },
  });
}

function cabecerasCors(request: Request, env: Env): Record<string, string> {
  const origen = request.headers.get('Origin');
  if (!origen) return {};
  const permitidos = (env.ORIGENES_PERMITIDOS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!permitidos.includes(origen)) return {};
  return {
    'Access-Control-Allow-Origin': origen,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

/** Comparación en tiempo constante (sobre los hashes, para no filtrar la longitud). */
async function llaveIgual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  return crypto.subtle.timingSafeEqual(ha, hb);
}

async function registrarLog(db: D1Database, accion: string, respuesta: unknown): Promise<void> {
  const r = (respuesta ?? {}) as { ok?: boolean; mensaje?: string };
  try {
    await db
      .prepare('INSERT INTO log_accesos (accion, resultado, detalle) VALUES (?, ?, ?)')
      .bind(accion, r.ok === false ? 'ERROR' : 'OK', String(r.mensaje ?? '').slice(0, 500))
      .run();
  } catch {
    // El log nunca debe tumbar la respuesta.
  }
}
