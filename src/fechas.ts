// Utilidades de fechas. Regla: las fechas viven como texto 'YYYY-MM-DD' y, si hay
// que convertirlas a Date, siempre con 'T12:00:00' para que ninguna zona horaria
// las mueva de día.

export const MESES_ABR = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
export const VENTANA_MESES = 6;
/** Meses futuros que se pueden ver y planear (fijos, ingresos, presupuesto). */
export const MESES_FUTUROS = 2;

const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const RE_MES = /^\d{4}-\d{2}$/;

/** Hoy en la zona horaria de la app, como 'YYYY-MM-DD'. */
export function hoyISO(zona: string, ahora: Date = new Date()): string {
  // en-CA formatea como YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' }).format(ahora);
}

export function mesDe(fechaISO: string): string {
  return fechaISO.slice(0, 7);
}

export function sumarMeses(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number);
  const total = a * 12 + (m - 1) + n;
  const anio = Math.floor(total / 12);
  const mm = (total % 12) + 1;
  return `${anio}-${String(mm).padStart(2, '0')}`;
}

/** Valida 'YYYY-MM-DD' y que sea una fecha real (construida a mediodía). */
export function fechaValida(s: unknown): s is string {
  if (typeof s !== 'string' || !RE_FECHA.test(s)) return false;
  const d = new Date(s + 'T12:00:00');
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function mesValido(s: unknown): s is string {
  return typeof s === 'string' && RE_MES.test(s) && Number(s.slice(5, 7)) >= 1 && Number(s.slice(5, 7)) <= 12;
}

/** 'YYYY-MM-DD' -> 'dd/mm/yyyy' (formato que devolvía Apps Script). */
export function formatoFecha(fechaISO: string | null): string {
  if (!fechaISO) return '';
  const [a, m, d] = fechaISO.split('-');
  return `${d}/${m}/${a}`;
}

export function abrDeMes(mes: string): string {
  return MESES_ABR[Number(mes.slice(5, 7)) - 1];
}

/**
 * Ventana móvil: los últimos 6 meses terminando en el actual y, si conFuturo, los
 * MESES_FUTUROS siguientes. En dic-2026 = Jul..Dic (+ Ene, Feb 2027).
 */
export function ventana(mesActual: string, conFuturo = true): string[] {
  const out: string[] = [];
  const hasta = conFuturo ? MESES_FUTUROS : 0;
  for (let i = VENTANA_MESES - 1; i >= -hasta; i--) out.push(sumarMeses(mesActual, -i));
  return out;
}

/**
 * Convierte lo que mande el frontend a 'YYYY-MM'. Acepta 'YYYY-MM' directo o la
 * abreviatura vieja ('Jul'), que se resuelve dentro de la ventana actual.
 */
export function resolverMes(entrada: unknown, mesActual: string): string | null {
  if (mesValido(entrada)) return entrada;
  if (typeof entrada !== 'string') return null;
  const v = ventana(mesActual);
  for (let i = v.length - 1; i >= 0; i--) {
    if (abrDeMes(v[i]) === entrada.trim()) return v[i];
  }
  return null;
}
