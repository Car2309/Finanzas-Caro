'use strict';
// ============================================================
// Finanzas — frontend (Cloudflare Worker + D1)
// Sin dependencias ni compilación: este archivo es toda la app.
// ============================================================

// ---------------------------------------------------------------- íconos
const ICONOS = {
  home: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V19a1 1 0 0 0 1 1H10v-5h4v5h3.5a1 1 0 0 0 1-1V9.5"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  pie: '<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  left: '<path d="m15 6-6 6 6 6"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  eyeoff: '<path d="M3 3l18 18"/><path d="M10.6 5.6A9.7 9.7 0 0 1 12 5.5C18 5.5 21.5 12 21.5 12a17 17 0 0 1-3.2 4M6.4 6.5A17 17 0 0 0 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1"/><path d="M9.9 9.9a2.8 2.8 0 0 0 4 4"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  in: '<path d="M12 4v12M6.5 10.5 12 16l5.5-5.5"/><path d="M5 20h14"/>',
  piggy: '<path d="M5 11a6.5 5.5 0 0 1 12.5-2H19l-.5 2.5 1.5 1.5v2l-2 .5-1.5 2.5H15v2h-2.5v-1.5h-3V20H7v-2.5A5.5 5.5 0 0 1 5 11z"/><circle cx="15" cy="11" r=".8"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  alert: '<path d="M12 3.5 2.5 20h19z"/><path d="M12 10v4.5M12 17.5v.01"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  card: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h4"/>',
  bag: '<rect x="3.5" y="7.5" width="17" height="12" rx="2.5"/><path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5M3.5 12.5h17"/>',
};
function pintarIconos(raiz) {
  (raiz || document).querySelectorAll('[data-icon]').forEach((el) => {
    const d = ICONOS[el.dataset.icon];
    if (!d || el.dataset.pintado === el.dataset.icon) return;
    const attrs = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
    if (el.tagName.toLowerCase() === 'svg') {
      el.setAttribute('viewBox', '0 0 24 24'); el.setAttribute('fill', 'none'); el.setAttribute('stroke', 'currentColor');
      el.setAttribute('stroke-width', '1.8'); el.setAttribute('stroke-linecap', 'round'); el.setAttribute('stroke-linejoin', 'round');
      el.innerHTML = d;
    } else {
      el.innerHTML = `<svg ${attrs}>${d}</svg>`;
    }
    el.dataset.pintado = el.dataset.icon;
  });
}
const icono = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONOS[n]}</svg>`;

// ---------------------------------------------------------------- utilidades
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => (Number(n) < 0 ? '−$' : '$') + Math.round(Math.abs(Number(n) || 0)).toLocaleString('es-CO');
const soloDigitos = (v) => String(v || '').replace(/\D/g, '');
const miles = (v) => { const d = soloDigitos(v); return d ? Number(d).toLocaleString('es-CO') : ''; };
const MESES_ABR = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const MESES_NOMBRE = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const hoyISO = () => iso(new Date());
const inicial = (s) => esc((String(s || '?').trim()[0] || '?').toUpperCase());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Globito rojo en el ícono (iOS 16.4+ con la app instalada y notificaciones permitidas; Android/escritorio también). */
function ponerBadge(n) {
  try {
    if (!('setAppBadge' in navigator)) return;
    if (n > 0) navigator.setAppBadge(n).catch(() => {}); else navigator.clearAppBadge().catch(() => {});
  } catch (e) { /* no soportado */ }
}

function vibrar(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { /* no soportado */ } }

let toastTimer = null;
function toast(msg, error) {
  const t = $('toast');
  t.textContent = msg;
  t.className = 'toast show' + (error ? ' err' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = 'toast' + (error ? ' err' : ''); }, error ? 4000 : 2400);
}
/** Aviso con un botón (p. ej. "Deshacer"), visible 5 s. */
function toastAccion(msg, boton, alTocar) {
  const t = $('toast');
  t.innerHTML = `<span>${esc(msg)}</span><button class="toast-btn">${esc(boton)}</button>`;
  t.className = 'toast show';
  t.querySelector('button').addEventListener('click', () => { t.className = 'toast'; alTocar(); }, { once: true });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = 'toast'; }, 5000);
}

// Formatea en vivo los campos de monto (data-monto) con puntos de miles.
document.addEventListener('input', (e) => {
  if (e.target.matches('[data-monto]')) e.target.value = miles(e.target.value);
});

// ---------------------------------------------------------------- API
// Misma Worker sirve la página y la API. La llave nunca va en el código: se escribe
// una vez por dispositivo y queda en localStorage. Face ID protege el acceso a la app.
const API_URL = '/api';
const leerLlave = () => localStorage.getItem('apiKey') || '';

/** Llama a la API. Con red lenta no espera para siempre: a los `espera` ms se rinde (y quien llama
 *  muestra la copia guardada o deja el gasto en la cola). */
async function api(action, params, espera = 15000) {
  const ctrl = new AbortController();
  const reloj = setTimeout(() => ctrl.abort(), espera);
  let res, data;
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ key: leerLlave(), action, params: params || {} }),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error('El servidor respondió ' + res.status);
    data = await res.json();
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('la red está muy lenta');
    if (e instanceof TypeError) throw new Error('no hay señal');
    throw e;
  } finally {
    clearTimeout(reloj);
  }
  if (data && data.ok === false && data.mensaje === 'Llave inválida.') {
    pedirLlave('Tu llave no es válida. Escríbela de nuevo.');
    throw new Error('Llave inválida');
  }
  return data;
}

/** Ejecuta una escritura con el botón en "Guardando…"; muestra el mensaje y devuelve la respuesta si salió bien. */
async function escribir(btn, action, params) {
  const texto = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>Guardando…'; }
  try {
    const r = await api(action, params);
    if (r && r.ok === false) { toast(r.mensaje || 'No se pudo guardar.', true); return null; }
    if (r && r.mensaje) toast(r.mensaje);
    invalidarCache();
    return r || { ok: true };
  } catch (err) {
    if (err.message !== 'Llave inválida') toast('Sin conexión: ' + err.message, true);
    return null;
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = texto; }
  }
}

// Caché "mostrar lo guardado y refrescar": cada pantalla abre al instante con lo último que vio
// (también sin señal: la copia queda en el celular) y luego se actualiza con la red.
const memoria = new Map();
function claveCache(action, params) { return action + ':' + JSON.stringify(params || {}); }
/** Después de guardar algo: la memoria se descarta para pedir datos frescos, pero la copia del celular
 *  se conserva para seguir mostrando algo si no hay señal. */
function invalidarCache() { memoria.clear(); }
let avisoSinRed = 0;
function avisarSinRed(err) {
  if (err.message === 'Llave inválida' || Date.now() - avisoSinRed < 60000) return;
  avisoSinRed = Date.now();
  toast('Sin conexión (' + err.message + '): ves lo último guardado.', true);
}
/** Pinta con lo que haya en caché (si hay) y luego con la respuesta fresca. */
async function cargar(action, params, pintar, { persistir = true } = {}) {
  const k = claveCache(action, params);
  let previo = memoria.get(k);
  if (!previo && persistir) { try { previo = JSON.parse(localStorage.getItem('c:' + k) || 'null'); } catch (e) { previo = null; } }
  if (previo) pintar(previo, true);
  try {
    const fresco = await api(action, params);
    memoria.set(k, fresco);
    if (persistir) { try { localStorage.setItem('c:' + k, JSON.stringify(fresco)); } catch (e) { /* lleno */ } }
    pintar(fresco, false);
    return fresco;
  } catch (err) {
    if (!previo && err.message !== 'Llave inválida') pintar(null, false, err);
    else if (previo) avisarSinRed(err);
    return null;
  }
}

// ---------------------------------------------------------------- cola de gastos
// Un gasto nuevo se guarda primero en el celular y la hoja se cierra al instante; luego se envía en
// segundo plano. Sin señal o con red lenta queda en la cola y se reintenta solo. Cada gasto lleva un
// idExterno único, así que un reintento nunca lo duplica en el servidor.
const leerCola = () => { try { return JSON.parse(localStorage.getItem('colaPendiente') || '[]'); } catch (e) { return []; } };
const guardarCola = (c) => localStorage.setItem('colaPendiente', JSON.stringify(c));
const idUnico = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
let sincronizando = false;
function pintarCola() {
  const n = leerCola().length;
  // Mientras se está enviando no se muestra: con buena señal el gasto sale en un segundo.
  $('colaBanner').classList.toggle('hidden', n === 0 || sincronizando);
  $('colaBanner').textContent = n + (n === 1 ? ' gasto guardado' : ' gastos guardados') + ' en el celular, se enviarán solos cuando haya señal.';
}
function encolarGasto(datos) {
  const cola = leerCola();
  cola.push({ action: 'registrarGasto', params: { datos: { ...datos, idExterno: 'app-' + idUnico() } }, ts: Date.now() });
  guardarCola(cola);
}
/** Gastos de la cola como movimientos, para verlos ya en la lista y en "Te queda". */
function gastosPendientes() {
  return leerCola().filter((x) => x.action === 'registrarGasto').map((x) => {
    const d = x.params.datos;
    return {
      id: 'p' + x.ts, pendiente: true, fechaISO: d.fecha, categoria: d.categoria, descripcion: d.descripcion || '', cuentaId: Number(d.cuentaId) || null,
      monto: (d.tipo === 'reembolso' ? -1 : 1) * (Number(d.cuotas) > 1 ? Number(d.valorCuota) || Math.floor(Number(d.monto) / Number(d.cuotas)) : Number(d.monto)),
    };
  });
}
async function sincronizarCola() {
  if (sincronizando || !leerCola().length || !leerLlave()) return;
  sincronizando = true; pintarCola();
  let enviados = 0;
  try {
    for (;;) {
      const item = leerCola()[0];
      if (!item) break;
      let r;
      try { r = await api(item.action, item.params, 20000); } catch (e) { break; } // sin señal: se reintenta luego
      // Si el servidor lo rechaza (p. ej. la categoría ya no existe) no tiene sentido reintentar.
      if (r && r.ok === false) toast('No se pudo guardar un gasto de ' + fmt(item.params.datos.monto) + ': ' + r.mensaje, true);
      guardarCola(leerCola().filter((x) => x.ts !== item.ts));
      enviados++;
    }
  } finally {
    sincronizando = false; pintarCola();
  }
  if (enviados) { invalidarCache(); refrescar(); }
}
window.addEventListener('online', sincronizarCola);
document.addEventListener('visibilitychange', () => { if (!document.hidden) sincronizarCola(); });
setInterval(sincronizarCola, 30000);

// ---------------------------------------------------------------- estado
const S = {
  meses: null,          // { meses:['Jul',...], actual:5, mesesISO:['2026-07',...] }
  mes: null,            // abreviatura elegida (la misma en todas las pantallas)
  pantalla: 'inicio',
  categorias: [],       // [{nombre, tipo}]
  ultimos: [],
  movs: [],
  vistaMovs: 'gastos',
  fijos: null,
  presu: null,
  ahorro: null,
  ingresos: null,
  gestion: null,
  vistaGestion: 'cats',
  privado: localStorage.getItem('privado') !== 'false', // los ingresos empiezan ocultos
};

function calcularMeses() {
  const d = new Date(); const meses = []; const isos = [];
  for (let i = 5; i >= -2; i--) { // 6 meses atrás + 2 adelante (para planear)
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
    meses.push(MESES_ABR[x.getMonth()]);
    isos.push(x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'));
  }
  return { meses, actual: 5, mesesISO: isos };
}
const isoDe = (abr) => S.meses.mesesISO[S.meses.meses.indexOf(abr)];
const esMesActual = () => S.mes === S.meses.meses[S.meses.actual];
function nombreMes(abr) {
  const i = S.meses.meses.indexOf(abr);
  const [a, m] = S.meses.mesesISO[i].split('-').map(Number);
  return MESES_NOMBRE[m - 1] + (a !== new Date().getFullYear() ? ' ' + a : '');
}
function diasDelMes(abr) { const [a, m] = isoDe(abr).split('-').map(Number); return new Date(a, m, 0).getDate(); }

function pintarChips(id) {
  const cont = $(id);
  cont.innerHTML = S.meses.meses.map((m) => `<button class="chip${m === S.mes ? ' active' : ''}" data-act="setMes" data-arg="${m}">${m}</button>`).join('');
  const act = cont.querySelector('.active');
  if (act) cont.scrollLeft = act.offsetLeft - (cont.clientWidth - act.offsetWidth) / 2;
}

// ---------------------------------------------------------------- navegación
const PANTALLAS = ['inicio', 'movs', 'presu', 'mas'];
function irA(nombre) {
  S.pantalla = nombre;
  PANTALLAS.forEach((p) => $('s-' + p).classList.toggle('active', p === nombre));
  document.querySelectorAll('#nav button[data-arg]').forEach((b) => b.classList.toggle('active', b.dataset.arg === nombre));
  window.scrollTo(0, 0);
  cargarPantalla();
}
function cargarPantalla() {
  if (S.pantalla === 'inicio') cargarInicio();
  else if (S.pantalla === 'movs') cargarMovs();
  else if (S.pantalla === 'presu') cargarPresu();
}

// Páginas y hojas empujan una entrada al historial para que "atrás" (gesto o botón) las cierre.
// Al cerrarlas con un botón llamamos history.back() y hay que ignorar ese popstate.
let popsIgnorados = 0;
function atras() { popsIgnorados++; history.back(); }
const pilaPaginas = [];
function abrirPagina(nombre) {
  const el = $('p-' + nombre);
  if (!el || el.classList.contains('open')) return;
  el.scrollTop = 0;
  el.classList.add('open');
  pilaPaginas.push(nombre);
  history.pushState({ capa: 'pagina' }, '');
  ({ fijos: cargarFijos, ahorro: cargarAhorro, ingresos: cargarIngresos, gestion: cargarGestion, ajustes: pintarAjustes, comisiones: cargarComisiones, cuentas: cargarCuentas })[nombre]?.();
}
function cerrarPagina(desdeHistorial) {
  const nombre = pilaPaginas.pop();
  if (!nombre) return;
  $('p-' + nombre).classList.remove('open');
  if (!desdeHistorial) atras();
  refrescar();
}
function paginaAbierta() { return pilaPaginas[pilaPaginas.length - 1]; }

/** Vuelve a cargar lo que se está viendo (después de guardar algo). */
function refrescar() {
  const p = paginaAbierta();
  if (p === 'fijos') cargarFijos();
  else if (p === 'ahorro') cargarAhorro();
  else if (p === 'ingresos') cargarIngresos();
  else if (p === 'gestion') cargarGestion();
  else if (p === 'comisiones') cargarComisiones();
  else if (p === 'cuentas') cargarCuentas();
  cargarPantalla();
}

function setMes(m) {
  if (!S.meses.meses.includes(m)) return;
  S.mes = m;
  refrescar();
}

// ---------------------------------------------------------------- hoja inferior
let alCerrarHoja = null;
function abrirHoja(html, alMontar) {
  const w = $('sheetWrap');
  $('sheet').innerHTML = '<div class="grabber"></div>' + html;
  pintarIconos($('sheet'));
  if (!w.classList.contains('open')) { w.classList.add('open'); history.pushState({ capa: 'hoja' }, ''); }
  alCerrarHoja = null;
  if (alMontar) alMontar($('sheet'));
}
function cerrarHoja(desdeHistorial) {
  const w = $('sheetWrap');
  if (!w.classList.contains('open')) return;
  w.classList.remove('open');
  if (!desdeHistorial) atras();
  if (alCerrarHoja) { const f = alCerrarHoja; alCerrarHoja = null; f(); }
}
$('sheetWrap').addEventListener('click', (e) => { if (e.target === $('sheetWrap')) cerrarHoja(); });

/** Confirmación con hoja propia (en vez de confirm()). */
function confirmar(titulo, texto, { ok = 'Confirmar', peligro = false } = {}) {
  return new Promise((resolver) => {
    let respondido = false;
    abrirHoja(`<h3>${esc(titulo)}</h3>${texto ? `<p class="lead">${esc(texto)}</p>` : ''}
      <div class="btn-row"><button class="btn ghost" data-r="0">Cancelar</button><button class="btn${peligro ? ' danger' : ''}" data-r="1">${esc(ok)}</button></div>`,
    (h) => {
      h.querySelectorAll('[data-r]').forEach((b) => b.addEventListener('click', () => { respondido = true; cerrarHoja(); resolver(b.dataset.r === '1'); }));
      alCerrarHoja = () => { if (!respondido) resolver(false); };
    });
  });
}

window.addEventListener('popstate', () => {
  if (popsIgnorados > 0) { popsIgnorados--; return; }
  if ($('sheetWrap').classList.contains('open')) cerrarHoja(true);
  else if (pilaPaginas.length) cerrarPagina(true);
});

// ---------------------------------------------------------------- acciones (data-act)
const ACT = {
  irA, setMes, abrirPagina,
  cerrarPagina: () => cerrarPagina(false),
  elegirMes: hojaElegirMes,
  setMesHoja: (m) => { cerrarHoja(); setMes(m); },
  togglePrivado() { S.privado = !S.privado; localStorage.setItem('privado', S.privado); pintarInicio(); },
  nuevoGasto: () => hojaGasto(null),
  nuevaComision: () => hojaComision(null),
  nuevaCuenta: () => hojaFormCuenta(null),
  cuenta: (id) => hojaCuenta(+id),
  transferir: () => hojaTransferir(null),
  ocultarInvitaCuentas: () => { localStorage.setItem('ocultarInvitaCuentas', '1'); pintarAvisoTarjeta(); },
  comision: (id) => hojaDetalleComision(+id),
  devolverComision: (id) => devolverComision(+id),
  vistaMovs(v) { S.vistaMovs = v; $('segGastos').classList.toggle('active', v === 'gastos'); $('segPapelera').classList.toggle('active', v === 'papelera'); pintarMovs(); },
  editarGasto(id) { const g = S.movs.find((x) => x.id === +id) || S.ultimos.find((x) => x.id === +id); if (g) hojaGasto(g); },
  restaurar: async (id) => { if (await escribir(null, 'restaurarGasto', { id: +id })) refrescar(); },
  presupuestoCat: (id) => hojaPresupuesto(+id),
  fijo: (fila) => hojaFijo(+fila),
  tickFijo: (fila) => tickFijo(+fila),
  nuevoFijoMes: hojaNuevoFijoMes,
  ahorroMes: (fila) => hojaAhorro(+fila),
  nuevoIngreso: () => hojaIngreso(null),
  ingreso: (id) => hojaIngreso(+id),
  borrarExtra: async (id) => {
    if (await confirmar('¿Eliminar este ingreso extra?', '', { ok: 'Eliminar', peligro: true })) {
      if (await escribir(null, 'eliminarIngresoExtra', { id: +id })) refrescar();
    }
  },
  vistaGestion(v) { S.vistaGestion = v; $('segCats').classList.toggle('active', v === 'cats'); $('segPlan').classList.toggle('active', v === 'plan'); pintarGestion(); },
  nuevoEnGestion: () => (S.vistaGestion === 'cats' ? hojaCategoria(null) : hojaPlantilla(null)),
  categoria: (id) => hojaCategoria(+id),
  plantilla: (id) => hojaPlantilla(+id),
  editarAlerta: hojaAlerta,
  cambiarLlave: () => pedirLlave('Escribe la llave nueva.'),
  recargar: () => location.reload(),
  verMovsCat(nombre) { cerrarHoja(); S.filtroCat = nombre; irA('movs'); },
};
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const f = ACT[el.dataset.act];
  if (f) { e.preventDefault(); f(el.dataset.arg, el); }
});

// ---------------------------------------------------------------- INICIO
let ultimoInicio = null;
function cargarInicio() {
  $('mesTitulo').textContent = nombreMes(S.mes);
  const h = new Date().getHours();
  $('saludo').textContent = h < 5 ? 'Buenas noches' : h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
  if (!ultimoInicio) $('hero').innerHTML = '<div class="sk" style="height:16px;width:40%"></div><div class="sk" style="height:46px;width:70%;margin:12px 0 16px"></div><div class="sk" style="height:6px"></div>';
  const mesPedido = S.mes;
  cargar('getDatosIniciales', { mesAbr: S.mes }, (d, deCache, err) => {
    if (mesPedido !== S.mes) return;
    if (err) { $('hero').innerHTML = `<div class="empty">Sin conexión (${esc(err.message)})</div>`; return; }
    if (!d || !d.resumenMes) return;
    if (!deCache && d.meses && d.meses.mesesISO.join() !== S.meses.mesesISO.join()) {
      // El cambio de mes lo decide el servidor (hora de Bogotá), no el reloj del celular.
      S.meses = d.meses; S.mes = S.meses.meses[S.meses.actual]; cargarInicio(); return;
    }
    ultimoInicio = d; S.mesInicio = mesPedido;
    S.categorias = d.categorias || [];
    S.ultimos = (d.ultimosGastos || []).map((g) => ({ ...g, id: g.id ?? g.fila }))
      .sort((a, b) => (a.fechaISO < b.fechaISO ? 1 : a.fechaISO > b.fechaISO ? -1 : b.id - a.id));
    try { localStorage.setItem('categoriasCache', JSON.stringify(S.categorias)); } catch (e) { /* lleno */ }
    pintarInicio();
  }, { persistir: true });
  cargar('getPresupuestos', { mesAbr: S.mes }, (p) => { if (p && mesPedido === S.mes) { S.presu = p; pintarAlertas(); } }, { persistir: true });
  cargar('getAhorroResumen', {}, (a) => { if (a && !a.error) { S.ahorro = a; pintarTileAhorro(); } }, { persistir: true });
  cargar('getRacha', {}, (r) => { $('racha').innerHTML = r && r.dias >= 2 ? `<span class="racha">🔥 ${r.dias} días seguidos</span>` : ''; }, { persistir: true });
  cargar('getComisiones', {}, (k) => { if (k && k.comisiones) { S.comisiones = k; pintarAvisoComision(); } }, { persistir: true });
  cargar('getCuentas', {}, (k) => { if (k && k.cuentas) { S.cuentas = k.cuentas; pintarAvisoTarjeta(); pintarInicio(); } }, { persistir: true });
}

function pintarInicio() {
  const d = ultimoInicio;
  if (!d) return;
  $('eyeIcon').dataset.icon = S.privado ? 'eyeoff' : 'eye';
  pintarIconos($('s-inicio'));
  let r = d.resumenMes;
  if (r.error) { $('hero').innerHTML = `<div class="empty">${esc(r.error)}</div>`; return; }
  // Gastos que aún están en la cola: se suman ya para que "Te queda" no espere a la red.
  const mesISO = S.meses.mesesISO[S.meses.meses.indexOf(S.mes)];
  const pend = gastosPendientes().filter((g) => g.fechaISO && g.fechaISO.slice(0, 7) === mesISO);
  const extra = pend.reduce((t, g) => t + g.monto, 0);
  if (extra) r = { ...r, gastoReal: r.gastoReal + extra, restante: r.restante - extra };
  const base = (r.planeado || 0) + (r.retiro || 0);
  const pct = base > 0 ? Math.min(100, Math.round((r.gastoReal / base) * 100)) : 0;
  const clase = r.restante < 0 ? 'bad' : pct >= 85 ? 'warn' : '';
  const ritmoDe = (v) => {
    if (!esMesActual()) return '';
    const dias = diasDelMes(S.mes) - new Date().getDate() + 1;
    return v > 0 ? `${fmt(v / dias)}/día · ${dias} ${dias === 1 ? 'día' : 'días'}` : `${dias} ${dias === 1 ? 'día' : 'días'} restantes`;
  };
  const ritmo = ritmoDe(r.restante);
  const oculto = S.privado ? ' blur' : '';
  const ctas = (S.cuentas || []).filter((k) => k.activa);
  if (ctas.length && r.principal) {
    // La cuenta principal es el "Te queda": lo pagado con otras cuentas o tarjetas no lo baja.
    const ppal = ctas.find((k) => k.principal);
    const esDeOtra = (g) => g.cuentaId && (!ppal || g.cuentaId !== ppal.id);
    const pendPpal = pend.filter((g) => !esDeOtra(g)).reduce((t, g) => t + g.monto, 0);
    const queda = r.principal.restante - pendPpal;
    const fueraTxt = r.principal.gastosOtras + pend.filter(esDeOtra).reduce((t, g) => t + g.monto, 0);
    const otras = ctas.filter((k) => !k.principal && (k.saldo !== null || k.tipo === 'credito')).map((k) => {
      const credito = k.tipo === 'credito';
      const v = credito ? (k.cupo ? k.disponible : -k.usado) : k.saldo;
      return `<div class="mc" data-act="cuenta" data-arg="${k.id}"><span>${esc(k.nombre)}${credito && k.cupo ? ' · disp.' : ''}</span><b class="num${oculto}${v < 0 ? ' neg' : ''}">${fmt(v)}</b></div>`;
    }).join('');
    $('hero').innerHTML = `
    <div class="label"${ppal ? ` data-act="cuenta" data-arg="${ppal.id}"` : ''}><span>Te queda · ${esc(ppal ? ppal.nombre : 'Cuenta principal')}</span><span>${pct}% gastado</span></div>
    <div class="big num ${queda < 0 ? 'neg' : ''}">${fmt(queda)}</div>
    ${otras ? `<div class="mini-cuentas">${otras}</div>` : ''}
    <div class="bar"><i class="${clase}" style="width:${pct}%"></i></div>
    <div class="sub"><span><b class="num" style="color:var(--text)">${fmt(r.gastoReal)}</b> de ${fmt(base)}</span><span class="num">${ritmoDe(queda)}</span></div>
    <div class="rows">
      ${fueraTxt ? `<div class="row"><span>Con tarjetas y otras cuentas</span><b class="num">${fmt(fueraTxt)}</b></div>` : ''}
      ${r.principal.pagosTarjeta ? `<div class="row"><span>Pagos de tarjeta</span><b class="num">${fmt(r.principal.pagosTarjeta)}</b></div>` : ''}
      <div class="row"><span>Ingresos</span><b class="num${oculto}">${fmt(r.ingreso)}</b></div>
      <div class="row"><span>Ahorro del mes${r.ahorroEstimado ? ' (estimado)' : ''}</span><b class="num${oculto}">${fmt(r.ahorro)}</b></div>
      ${r.retiro > 0 ? `<div class="row"><span>Retiro del ahorro</span><b class="num">${fmt(r.retiro)}</b></div>` : ''}
    </div>`;
  } else $('hero').innerHTML = `
    <div class="label"><span>Te queda</span><span>${pct}% gastado</span></div>
    <div class="big num ${r.restante < 0 ? 'neg' : ''}">${fmt(r.restante)}</div>
    <div class="bar"><i class="${clase}" style="width:${pct}%"></i></div>
    <div class="sub"><span><b class="num" style="color:var(--text)">${fmt(r.gastoReal)}</b> de ${fmt(base)}</span><span class="num">${ritmo}</span></div>
    <div class="rows">
      <div class="row"><span>Ingresos</span><b class="num${oculto}">${fmt(r.ingreso)}</b></div>
      <div class="row"><span>Ahorro del mes${r.ahorroEstimado ? ' (estimado)' : ''}</span><b class="num${oculto}">${fmt(r.ahorro)}</b></div>
      ${r.retiro > 0 ? `<div class="row"><span>Retiro del ahorro</span><b class="num">${fmt(r.retiro)}</b></div>` : ''}
    </div>`;

  // Fijos
  const f = d.fijosEstado;
  if (f && !f.error) {
    const pend = (f.items || []).filter((i) => !i.pagado);
    const falta = pend.reduce((s, i) => s + Number(i.montoPlaneado || 0), 0);
    const hoyDia = new Date().getDate();
    const prox = pend.filter((i) => i.diaPago).sort((a, b) => a.diaPago - b.diaPago);
    const vencidos = esMesActual() ? prox.filter((i) => i.diaPago < hoyDia).length : 0;
    $('tileFijos').innerHTML = `<div class="k">${icono('check')}Pagos fijos</div>
      <div class="v num">${f.pagados}<span class="muted" style="font-weight:500">/${f.total}</span></div>
      <div class="bar thin" style="margin:8px 0 6px"><i class="good" style="width:${f.total ? Math.round(f.pagados / f.total * 100) : 0}%"></i></div>
      <div class="s">${pend.length ? (vencidos ? `<span class="neg">${vencidos} vencido${vencidos > 1 ? 's' : ''}</span> · ` : '') + 'faltan ' + fmt(falta) : 'Todo pagado ✓'}</div>`;
    // Número en el ícono de la app: fijos sin pagar cuyo día ya llegó (incluye hoy).
    if (esMesActual()) ponerBadge(prox.filter((i) => i.diaPago <= hoyDia).length);
  }

  // Recientes
  const recientes = pend.concat(S.ultimos).sort((a, b) => (a.fechaISO < b.fechaISO ? 1 : a.fechaISO > b.fechaISO ? -1 : 0)).slice(0, 8);
  $('recientes').innerHTML = recientes.length ? listaAgrupada(recientes, false) : '<div class="empty">Aún no hay gastos.</div>';
  pintarCola();
  pintarAlertas();
  pintarTileAhorro();
}

function pintarTileAhorro() {
  const a = S.ahorro;
  if (!a) { $('tileAhorro').innerHTML = `<div class="k">${icono('piggy')}Ahorro</div><div class="sk" style="height:22px;width:70%"></div>`; return; }
  const ult = a.meses[a.meses.length - 1];
  $('tileAhorro').innerHTML = `<div class="k">${icono('piggy')}Ahorro</div>
    <div class="v num${S.privado ? ' blur' : ''}">${fmt(a.saldoActual)}</div>
    <div class="s${S.privado ? ' blur' : ''}">${ult ? '+' + fmt(ult.aportado) + ' en ' + esc(ult.mes) : ''}</div>`;
}

function pintarAlertas() {
  const p = S.presu;
  const cont = $('alertaPresu');
  if (!p || !p.alertas) { cont.innerHTML = ''; return; }
  const pasadas = p.categorias.filter((c) => c.estado === 'pasado');
  const cerca = p.categorias.filter((c) => c.estado === 'cerca');
  let txt;
  if (pasadas.length === 1 && !cerca.length) txt = `${pasadas[0].nombre} se pasó del presupuesto`;
  else if (pasadas.length) txt = `${pasadas.length} ${pasadas.length === 1 ? 'categoría pasada' : 'categorías pasadas'}${cerca.length ? ` y ${cerca.length} cerca del límite` : ''}`;
  else if (cerca.length === 1) txt = `${cerca[0].nombre} va en ${cerca[0].pct}% del presupuesto`;
  else txt = `${cerca.length} categorías cerca del límite`;
  cont.innerHTML = `<div class="alert${pasadas.length ? ' bad' : ''}" data-act="irA" data-arg="presu">${icono('alert')}<span class="grow">${esc(txt)}</span>${icono('right')}</div>`;
}

/** Lista de gastos agrupada por día. */
function listaAgrupada(lista, conPapelera) {
  const hoy = hoyISO();
  const ayer = iso(new Date(Date.now() - 864e5));
  let html = ''; let dia = null;
  const totales = {};
  lista.forEach((g) => { totales[g.fechaISO] = (totales[g.fechaISO] || 0) + Number(g.monto); });
  lista.forEach((g) => {
    if (g.fechaISO !== dia) {
      dia = g.fechaISO;
      const [a, m, dd] = dia.split('-').map(Number);
      const etiqueta = dia === hoy ? 'Hoy' : dia === ayer ? 'Ayer' : new Date(a, m - 1, dd).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' });
      html += `<div class="day"><span>${esc(etiqueta)}</span><span class="num">${fmt(totales[dia])}</span></div>`;
    }
    const reembolso = Number(g.monto) < 0;
    const desc = (g.descripcion || '').trim();
    const mostrarDesc = desc && desc.toLowerCase() !== String(g.categoria).toLowerCase();
    const tag = (g.pendiente ? '<span class="tag">SIN ENVIAR</span>' : g.origen === 'sms' ? '<span class="tag gold">SMS</span>' : g.origen === 'fijo' ? '<span class="tag">FIJO</span>' : '')
      + (g.cuota && g.cuotas ? `<span class="tag gold">${g.cuota}/${g.cuotas}</span>` : '');
    const conCuenta = (txt) => [txt, g.cuenta].filter(Boolean).join(' · ');
    html += `<div class="item${g.pendiente ? ' pendiente' : ''}" ${conPapelera || g.pendiente ? '' : `data-act="editarGasto" data-arg="${g.id}"`}>
      <div class="avatar">${avatarCat(g.categoria)}</div>
      <div class="body"><div class="t">${esc(mostrarDesc ? desc : g.categoria)}${tag}</div><div class="d">${esc(conCuenta(mostrarDesc ? g.categoria : ''))}</div></div>
      <div class="amt num ${reembolso ? 'pos' : ''}">${reembolso ? '+' : ''}${fmt(Math.abs(g.monto))}
        ${conPapelera ? `<small><button class="link" data-act="restaurar" data-arg="${g.id}">Restaurar</button></small>` : ''}</div>
    </div>`;
  });
  return html;
}

function hojaElegirMes() {
  abrirHoja(`<h3>Elige el mes</h3><div class="card menu" style="margin:0">${S.meses.meses.slice().reverse().map((m) => `
    <div class="item" data-act="setMesHoja" data-arg="${m}"><div class="body"><div class="t">${esc(nombreMes(m))}</div></div>${m === S.mes ? `<span class="link">${icono('check')}</span>` : ''}</div>`).join('')}</div>`);
}

// ---------------------------------------------------------------- AGREGAR / EDITAR GASTO
// Ícono de cada categoría según su nombre (sin cambiar la base). Si no hay coincidencia, una inicial.
const ICONOS_CAT = [
  [/mercado|supermerc|comida(?! gat)/i, '🛒'], [/\bgat[ao]s?\b|mascota|arena/i, '🐱'], [/gasolina|combust/i, '⛽'],
  [/parque|parking/i, '🅿️'], [/moto|taller|mantenim/i, '🔧'], [/salida|ocio|restaur|bar\b/i, '🍔'],
  [/cuidado|personal|peluq|belleza/i, '💈'], [/juego/i, '🎮'], [/ropa|calzado/i, '👕'], [/tecno|pc|computador/i, '💻'],
  [/regalo/i, '🎁'], [/administr|arriendo|vivienda/i, '🏢'], [/plan de datos|celular|internet/i, '📱'],
  [/servicio/i, '💡'], [/ahorro/i, '🐷'], [/universi|estudio|curso/i, '🎓'], [/apple|icloud/i, '☁️'],
  [/spotify|música|musica/i, '🎵'], [/salud|médic|medic|farmacia/i, '💊'], [/transporte|uber|taxi/i, '🚕'],
  [/otro|imprevist/i, '📦'], [/sin categor/i, '❔'],
];
function iconoCat(nombre) { const m = ICONOS_CAT.find(([re]) => re.test(nombre)); return m ? m[1] : null; }
const avatarCat = (nombre) => { const e = iconoCat(String(nombre || '')); return e ? `<span class="emo">${e}</span>` : inicial(nombre); };
function tileCat(c, activa) {
  const e = iconoCat(c.nombre);
  return `<button type="button" class="cat-tile${activa ? ' active' : ''}" data-c="${esc(c.nombre)}">
    <span class="e">${e || `<span style="font-size:18px;font-weight:700;color:var(--gold)">${inicial(c.nombre)}</span>`}</span><span class="n">${esc(c.nombre)}</span></button>`;
}

function usoCategorias() { try { return JSON.parse(localStorage.getItem('usoCats') || '{}'); } catch (e) { return {}; } }
function categoriasOrdenadas() {
  const uso = usoCategorias();
  // Primero las que usas desde este celular; luego variables antes que fijos (los fijos se pagan
  // desde Pagos fijos), y entre ellas las que más gastos tienen en la base.
  const usos = {};
  ((S.gestion && S.gestion.categorias) || []).forEach((c) => { usos[c.nombre] = c.usos; });
  return S.categorias.map((c, i) => ({ c, i })).sort((a, b) => ((uso[b.c.nombre] || 0) - (uso[a.c.nombre] || 0))
    || ((a.c.tipo === 'Fijo') - (b.c.tipo === 'Fijo')) || ((usos[b.c.nombre] || 0) - (usos[a.c.nombre] || 0)) || (a.i - b.i)).map((x) => x.c);
}

function hojaGasto(g, { comisionId = null } = {}) {
  const nuevo = !g;
  let tipo = comisionId ? 'comision' : g && Number(g.monto) < 0 ? 'reembolso' : 'gasto';
  let bolsa = 'Viáticos';
  const ctas = (S.cuentas || []).filter((k) => k.activa || (g && k.id === g.cuentaId));
  const ultima = Number(localStorage.getItem('ultimaCuenta')) || null;
  const ppalId = (ctas.find((k) => k.principal && k.activa) || {}).id ?? null;
  let cuentaSel = g ? (g.cuentaId ?? null) : (ctas.some((k) => k.id === ultima) ? ultima : ppalId);
  let cuentaCambiada = false;
  const masUsada = categoriasOrdenadas()[0];
  let cat = g ? g.categoria : (masUsada && usoCategorias()[masUsada.nombre] ? masUsada.nombre : null);
  const cats = categoriasOrdenadas();
  if (cat && !cats.some((c) => c.nombre === cat)) cats.unshift({ nombre: cat });
  if (!S.gestion) api('getGestion', {}).then((g) => { if (g && g.categorias) S.gestion = g; }).catch(() => {});
  const VISIBLES = 7;
  let verTodas = false;
  abrirHoja(`
    <h3>${nuevo ? 'Nuevo movimiento' : 'Editar gasto'}</h3>
    <div class="seg"><button data-t="gasto">Gasto</button><button data-t="reembolso">Reembolso</button>${nuevo ? '<button data-t="comision">Comisión</button>' : ''}</div>
    <div class="amount"><span>$</span><input id="gMonto" data-monto inputmode="numeric" placeholder="0" autocomplete="off" value="${g ? miles(Math.abs(g.monto)) : ''}"></div>
    <div class="field" id="gCatField"><label>Categoría <span class="cat-elegida" id="gCatTxt"></span></label><div class="cat-grid" id="gCats"></div></div>
    <div id="gComBox" class="hidden">
      <div class="field"><label>Comisión</label><select id="gComision"><option value="">Cargando…</option></select></div>
      <div class="field"><label>Bolsa</label><div class="seg" id="gBolsa" style="margin:0"><button data-b="Viáticos">Viáticos</button><button data-b="Transporte">Transporte</button></div></div>
    </div>
    <div class="field hidden" id="gCtaField"><label>Pagado con <span class="cat-elegida" id="gCtaTxt"></span></label><div class="cat-chips" id="gCtas"></div></div>
    <div id="gCuotasBox" class="hidden">
      <div class="two">
        <div class="field"><label>Cuotas</label><input type="number" id="gCuotas" min="1" max="48" inputmode="numeric" value="1"></div>
        <div class="field"><label>Valor de cada cuota</label><input type="text" id="gValorCuota" data-monto inputmode="numeric" placeholder="automático"></div>
      </div>
      <p class="hint" id="gCuotasTxt"></p>
    </div>
    <div class="field"><label>Descripción</label><input type="text" id="gDesc" placeholder="¿En qué fue?" autocomplete="off" value="${g ? esc(g.descripcion || '') : ''}"></div>
    <div class="field"><label>Fecha</label><input type="date" id="gFecha" value="${g ? g.fechaISO : hoyISO()}"></div>
    <button class="btn" id="gGuardar">${nuevo ? 'Guardar' : 'Guardar cambios'}</button>
    ${nuevo ? '' : '<button class="btn danger" id="gBorrar">Eliminar</button>'}`,
  (h) => {
    const pintarTipo = () => {
      h.querySelectorAll('[data-t]').forEach((b) => b.classList.toggle('active', b.dataset.t === tipo));
      const esCom = tipo === 'comision';
      $('gCatField').classList.toggle('hidden', esCom);
      $('gComBox').classList.toggle('hidden', !esCom);
      $('gDesc').placeholder = esCom ? '¿En qué fue? (opcional)' : tipo === 'reembolso' ? '¿Quién te reembolsó / por qué?' : '¿En qué fue?';
      if (esCom) llenarComisiones();
      pintarCuotas();
    };
    const cuentaDe = (id) => ctas.find((k) => k.id === id);
    const pintarCtas = () => {
      $('gCtaField').classList.toggle('hidden', !ctas.length);
      // Si hay cuenta principal, "sin cuenta" es la principal: no hace falta el chip "Sin especificar".
      const ppal = ctas.find((k) => k.principal);
      $('gCtas').innerHTML = [...ctas].sort((a, b) => b.principal - a.principal).map((k) => `<button type="button" class="chip${k.id === cuentaSel || (k.principal && cuentaSel === null) ? ' active' : ''}" data-cta="${k.id}">${esc(k.nombre)}</button>`).join('')
        + (ppal ? '' : `<button type="button" class="chip${cuentaSel === null ? ' active' : ''}" data-cta="">Sin especificar</button>`);
      const k = cuentaDe(cuentaSel);
      $('gCtaTxt').innerHTML = k ? '· <b>' + esc(k.nombre) + '</b>' : '';
    };
    const pintarCuotas = () => {
      const k = cuentaDe(cuentaSel);
      const ver = nuevo && tipo === 'gasto' && k && k.tipo === 'credito';
      $('gCuotasBox').classList.toggle('hidden', !ver);
      if (!ver) return;
      const n = Math.max(1, Math.min(48, Number($('gCuotas').value) || 1));
      const total = Number(soloDigitos($('gMonto').value)) || 0;
      const v = Number(soloDigitos($('gValorCuota').value)) || (n > 1 ? Math.floor(total / n) : total);
      $('gValorCuota').placeholder = n > 1 && total ? miles(Math.floor(total / n)) : 'automático';
      $('gCuotasTxt').textContent = n > 1 ? (total ? `${n} cuotas de ${fmt(v)}${v * n > total ? ` (total ${fmt(v * n)} con interés)` : ''} · cada mes resta solo la cuota` : 'Escribe el monto de la compra.')
        : 'De contado: cuenta completo hoy.';
    };
    pintarCtas();
    h.querySelector('#gCtas').addEventListener('click', (e) => {
      const b = e.target.closest('[data-cta]'); if (!b) return;
      cuentaSel = b.dataset.cta ? Number(b.dataset.cta) : null; cuentaCambiada = true; vibrar(10);
      pintarCtas(); pintarCuotas();
    });
    ['gCuotas', 'gValorCuota', 'gMonto'].forEach((id) => $(id).addEventListener('input', pintarCuotas));
    let comisionesCargadas = false;
    const llenarComisiones = () => {
      if (comisionesCargadas) return;
      comisionesCargadas = true;
      const pintar = (k) => {
        const activas = ((k && k.comisiones) || []).filter((x) => x.estado === 'Activa');
        $('gComision').innerHTML = activas.length
          ? activas.map((x) => `<option value="${x.id}"${x.id === comisionId ? ' selected' : ''}>${esc(x.destino)} (${esc(x.fecha)})</option>`).join('')
          : '<option value="">No hay comisiones activas</option>';
      };
      if (S.comisiones) pintar(S.comisiones);
      api('getComisiones', {}).then((k) => { if (k && k.comisiones) { S.comisiones = k; pintar(k); } })
        .catch(() => { if (!S.comisiones) $('gComision').innerHTML = '<option value="">Sin conexión</option>'; });
    };
    const pintarBolsa = () => h.querySelectorAll('[data-b]').forEach((b) => b.classList.toggle('active', b.dataset.b === bolsa));
    pintarBolsa();
    h.querySelectorAll('[data-b]').forEach((b) => b.addEventListener('click', () => { bolsa = b.dataset.b; pintarBolsa(); }));
    const pintarCat = () => {
      // Visibles: las 7 primeras (la elegida siempre entre ellas) + "Todas". Con "Todas": todas + "Nueva".
      let lista = cats;
      if (!verTodas) {
        lista = cats.slice(0, VISIBLES);
        const elegida = cats.find((c) => c.nombre === cat);
        if (elegida && !lista.includes(elegida)) lista = [elegida, ...lista.slice(0, VISIBLES - 1)];
      }
      const grid = $('gCats');
      grid.classList.toggle('todas', verTodas);
      grid.innerHTML = lista.map((c) => tileCat(c, c.nombre === cat)).join('')
        + (verTodas ? '<button type="button" class="cat-tile mas" data-nueva="1"><span class="e">＋</span><span class="n">Nueva</span></button>'
          : `<button type="button" class="cat-tile mas" data-todas="1"><span class="e">•••</span><span class="n">Todas (${cats.length})</span></button>`);
      $('gCatTxt').innerHTML = cat ? '· <b>' + esc(cat) + '</b>' : '';
    };
    pintarTipo(); pintarCat();
    h.querySelectorAll('[data-t]').forEach((b) => b.addEventListener('click', () => { tipo = b.dataset.t; pintarTipo(); }));
    h.querySelector('#gCats').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.nueva) { hojaNuevaCategoriaRapida(); return; }
      if (b.dataset.todas) { verTodas = true; pintarCat(); return; }
      cat = b.dataset.c; vibrar(10);
      if (verTodas) { verTodas = false; } // al elegir, vuelve a la vista corta con la elegida visible
      pintarCat();
    });
    if (nuevo) setTimeout(() => $('gMonto').focus(), 250);
    $('gGuardar').addEventListener('click', async () => {
      const monto = Number(soloDigitos($('gMonto').value));
      if (!monto) { toast('Escribe un monto.', true); return; }
      const fecha = $('gFecha').value || hoyISO();
      const descripcion = $('gDesc').value.trim();
      if (tipo === 'comision') {
        const id = Number($('gComision').value);
        if (!id) { toast('Elige a cuál comisión pertenece.', true); return; }
        const params = { comisionId: id, bolsa, descripcion, monto: String(monto), fecha, idExterno: 'app-' + idUnico(), cuentaId: cuentaSel || '' };
        if (cuentaSel) localStorage.setItem('ultimaCuenta', cuentaSel);
        if (await escribir($('gGuardar'), 'registrarGastoComision', params)) { vibrar(25); cerrarHoja(); refrescar(); }
        return;
      }
      if (!cat) { toast('Elige una categoría.', true); return; }
      if (nuevo) {
        // Se guarda en el celular y se cierra al instante; el envío va en segundo plano (ver cola de gastos).
        const datos = { fecha, categoria: cat, descripcion, monto: String(monto), tipo, cuentaId: cuentaSel || '' };
        const k = cuentaDe(cuentaSel);
        const nCuotas = k && k.tipo === 'credito' && tipo === 'gasto' ? Math.max(1, Math.min(48, Number($('gCuotas').value) || 1)) : 1;
        if (nCuotas > 1) { datos.cuotas = nCuotas; datos.valorCuota = soloDigitos($('gValorCuota').value); }
        if (cuentaSel) localStorage.setItem('ultimaCuenta', cuentaSel); else localStorage.removeItem('ultimaCuenta');
        encolarGasto(datos);
        const uso = usoCategorias(); uso[cat] = (uso[cat] || 0) + 1; localStorage.setItem('usoCats', JSON.stringify(uso));
        vibrar(25); toast(tipo === 'reembolso' ? 'Reembolso guardado' : 'Gasto guardado'); cerrarHoja();
        if (ultimoInicio) pintarInicio();
        sincronizarCola();
      } else {
        const montoFinal = tipo === 'reembolso' ? -monto : monto;
        const params = { id: g.id, fecha, categoria: cat, descripcion, monto: montoFinal };
        if (cuentaCambiada) params.cuentaId = cuentaSel || '';
        if (await escribir($('gGuardar'), 'editarGasto', params)) { cerrarHoja(); refrescar(); }
      }
    });
    if (!nuevo) {
      $('gBorrar').addEventListener('click', async () => {
        if (await confirmar('¿Eliminar este gasto?', 'Va a la papelera de Movimientos y lo puedes restaurar.', { ok: 'Eliminar', peligro: true })) {
          if (await escribir(null, 'eliminarGasto', { id: g.id })) refrescar();
        }
      });
    }
  });
}

function hojaNuevaCategoriaRapida() {
  abrirHoja(`<h3>Nueva categoría</h3>
    <div class="field"><label>Nombre</label><input type="text" id="ncNombre" placeholder="Ej. Mascotas" autocomplete="off"></div>
    <div class="field"><label>Tipo</label><select id="ncTipo"><option>Variable</option><option>Fijo</option></select></div>
    <button class="btn" id="ncGuardar">Crear y usar</button>`, () => {
    setTimeout(() => $('ncNombre').focus(), 250);
    $('ncGuardar').addEventListener('click', async () => {
      const nombre = $('ncNombre').value.trim();
      if (!nombre) { toast('Escribe un nombre.', true); return; }
      const r = await escribir($('ncGuardar'), 'crearCategoria', { nombre, tipo: $('ncTipo').value, montoInicial: 0 });
      if (!r) return;
      S.categorias.push({ nombre: r.nombre || nombre, tipo: $('ncTipo').value });
      const uso = usoCategorias(); uso[r.nombre || nombre] = 999; localStorage.setItem('usoCats', JSON.stringify(uso));
      hojaGasto(null);
    });
  });
}

// ---------------------------------------------------------------- MOVIMIENTOS
function cargarMovs() {
  pintarChips('chipsMovs');
  const sel = $('movCategoria');
  const actual = S.filtroCat != null ? S.filtroCat : sel.value;
  S.filtroCat = null;
  const cats = S.categorias.length ? S.categorias : JSON.parse(localStorage.getItem('categoriasCache') || '[]');
  sel.innerHTML = '<option value="">Todas</option>' + cats.map((c) => `<option value="${esc(c.nombre)}">${esc(c.nombre)}</option>`).join('');
  sel.value = actual;
  const selC = $('movCuenta'), actualC = selC.value;
  const ctas = S.cuentas || [];
  selC.innerHTML = '<option value="">Todas las cuentas</option>' + ctas.map((k) => `<option value="${k.id}">${esc(k.nombre)}</option>`).join('') + '<option value="0">Sin especificar</option>';
  selC.value = actualC;
  pintarChipsCuenta();
  if (!S.movs.length) $('listaMovs').innerHTML = '<div class="sk" style="height:40px;margin:6px 0"></div>'.repeat(5);
  const mesPedido = S.mes;
  cargar('getGastos', { mesAbr: S.mes, incluirEliminados: true }, (r, _c, err) => {
    if (mesPedido !== S.mes) return;
    if (err) { $('listaMovs').innerHTML = '<div class="empty">Sin conexión.</div>'; return; }
    S.movs = (r && r.gastos) || [];
    pintarMovs();
  });
}
function pintarMovs() {
  const q = $('movBuscar').value.trim().toLowerCase();
  const cat = $('movCategoria').value;
  const cta = $('movCuenta').value;
  const papelera = S.vistaMovs === 'papelera';
  const lista = S.movs.filter((g) => g.eliminado === papelera && (!cat || g.categoria === cat)
    && (!cta || (cta === '0' ? !g.cuentaId : String(g.cuentaId) === cta || (!g.cuentaId && (S.cuentas || []).some((k) => k.principal && String(k.id) === cta))))
    && (!q || `${g.descripcion} ${g.categoria} ${g.comercio || ''} ${g.cuenta || ''}`.toLowerCase().includes(q)));
  const total = lista.reduce((s, g) => s + Number(g.monto), 0);
  const cab = lista.length ? `<div class="row" style="padding:0 2px 4px"><span>${lista.length} ${papelera ? 'en la papelera' : lista.length === 1 ? 'movimiento' : 'movimientos'}</span><b class="num">${fmt(total)}</b></div>` : '';
  $('listaMovs').innerHTML = lista.length ? cab + listaAgrupada(lista, papelera)
    : `<div class="empty">${papelera ? 'La papelera está vacía.' : q || cat || cta ? 'Nada coincide.' : 'Sin gastos este mes.'}</div>`;
}
// Deslizar un gasto a la izquierda lo manda a la papelera, con "Deshacer" en el aviso.
(() => {
  let el = null; let x0 = 0; let y0 = 0; let dx = 0; let horizontal = null;
  document.addEventListener('touchstart', (e) => {
    el = e.target.closest('.item[data-act="editarGasto"]');
    if (!el) return;
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; horizontal = null;
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!el) return;
    const mx = e.touches[0].clientX - x0; const my = e.touches[0].clientY - y0;
    if (horizontal === null && (Math.abs(mx) > 8 || Math.abs(my) > 8)) horizontal = Math.abs(mx) > Math.abs(my);
    if (!horizontal) return;
    dx = Math.min(0, mx);
    el.classList.add('swiping');
    el.style.transform = `translateX(${dx}px)`;
    el.classList.toggle('swipe-ok', dx < -90);
  }, { passive: true });
  document.addEventListener('touchend', async () => {
    if (!el) return;
    const item = el; el = null;
    item.classList.remove('swiping');
    if (!horizontal) return;
    item.dataset.recienDeslizado = '1'; setTimeout(() => delete item.dataset.recienDeslizado, 350);
    if (dx > -90) { item.style.transform = ''; item.classList.remove('swipe-ok'); return; }
    item.style.transform = 'translateX(-110%)'; item.style.opacity = '0';
    vibrar(15);
    const id = +item.dataset.arg;
    const r = await escribir(null, 'eliminarGasto', { id });
    if (!r) { item.style.transform = ''; item.style.opacity = ''; item.classList.remove('swipe-ok'); return; }
    toastAccion('Gasto enviado a la papelera', 'Deshacer', async () => { if (await escribir(null, 'restaurarGasto', { id })) refrescar(); });
    refrescar();
  });
  // Que el toque final del deslizamiento no abra el gasto.
  document.addEventListener('click', (e) => {
    const it = e.target.closest('.item[data-recien-deslizado]');
    if (it) { e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
})();

$('movBuscar').addEventListener('input', pintarMovs);
$('movCategoria').addEventListener('change', pintarMovs);
$('movCuenta').addEventListener('change', pintarMovs);
// Filtro por cuenta como chips (el select oculto guarda el valor).
function pintarChipsCuenta() {
  const ctas = S.cuentas || [], sel = $('movCuenta').value;
  $('movCuentaChips').classList.toggle('hidden', !ctas.length);
  const chip = (v, txt) => `<button type="button" class="chip${sel === v ? ' active' : ''}" data-mcta="${v}">${esc(txt)}</button>`;
  $('movCuentaChips').innerHTML = chip('', 'Todas') + ctas.filter((k) => k.activa).sort((a, b) => b.principal - a.principal).map((k) => chip(String(k.id), k.nombre)).join('') + (ctas.some((k) => k.activa && k.principal) ? '' : chip('0', 'Sin especificar'));
}
$('movCuentaChips').addEventListener('click', (e) => {
  const b = e.target.closest('[data-mcta]'); if (!b) return;
  $('movCuenta').value = b.dataset.mcta; vibrar(8); pintarChipsCuenta(); pintarMovs();
});

// ---------------------------------------------------------------- PRESUPUESTO
function anillo(pct, clase) {
  const r = 46; const c = 2 * Math.PI * r; const v = Math.min(100, Math.max(0, pct));
  const color = clase === 'bad' ? 'var(--red)' : clase === 'warn' ? 'var(--amber)' : 'var(--gold)';
  return `<svg viewBox="0 0 112 112"><circle cx="56" cy="56" r="${r}" fill="none" stroke="var(--surface-2)" stroke-width="10"/>
    <circle cx="56" cy="56" r="${r}" fill="none" stroke="${color}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - v / 100)}" style="transition:stroke-dashoffset .6s"/></svg>`;
}
function cargarPresu() {
  pintarChips('chipsPresu');
  const mesPedido = S.mes;
  if (!S.presu) $('presuResumen').innerHTML = '<div class="sk" style="height:112px"></div>';
  cargar('getPresupuestos', { mesAbr: S.mes }, (p, _c, err) => {
    if (mesPedido !== S.mes) return;
    if (err || !p || p.error) { $('presuResumen').innerHTML = '<div class="empty">Sin conexión.</div>'; return; }
    S.presu = p; pintarPresu(); pintarRitmo();
  }, { persistir: true });
  cargar('getAnalisisMes', { mesAbr: S.mes }, (a) => { if (a && !a.error && mesPedido === S.mes) pintarAnalisis(a); });
  // Misma consulta que Movimientos (comparten caché).
  cargar('getGastos', { mesAbr: S.mes, incluirEliminados: true }, (r) => {
    if (r && r.gastos && mesPedido === S.mes) { S.gastosPresu = { mes: mesPedido, gastos: r.gastos }; pintarRitmo(); }
  });
}

/**
 * Gasto variable acumulado día a día contra el ritmo ideal, y la proyección al cierre:
 * variables al ritmo que llevas + fijos por lo planeado (o lo pagado, si fue más).
 */
function pintarRitmo() {
  const cont = $('presuRitmo');
  const p = S.presu; const gp = S.gastosPresu;
  if (!p || p.error || !gp || gp.mes !== S.mes || p.diaActual === 0) { cont.innerHTML = ''; cont.classList.add('hidden'); return; }
  const tipoDe = {}; p.categorias.forEach((c) => { tipoDe[c.nombre] = c.tipo; });
  const variables = p.categorias.filter((c) => c.tipo !== 'Fijo');
  const fijos = p.categorias.filter((c) => c.tipo === 'Fijo');
  const presVar = variables.reduce((s, c) => s + c.presupuesto, 0);
  const n = p.diasMes; const hoy = p.diaActual;
  const porDia = new Array(n).fill(0);
  gp.gastos.forEach((g) => { if (!g.eliminado && tipoDe[g.categoria] !== 'Fijo') porDia[Number(g.fechaISO.slice(8, 10)) - 1] += Number(g.monto); });
  const acum = []; let s = 0;
  for (let i = 0; i < n; i++) { s += porDia[i]; acum.push(s); }
  const gastoVar = acum[hoy - 1];
  const enCurso = hoy < n;
  // Con presupuesto: termina en lo planeado (o en lo gastado, si ya se pasó). Sin presupuesto: al ritmo
  // que llevas, pero el día de más gasto cuenta una sola vez (un pago grande no se repite cada día).
  const conPresu = p.categorias.filter((c) => c.presupuesto > 0);
  const sinPresu = new Set(p.categorias.filter((c) => !(c.presupuesto > 0)).map((c) => c.nombre));
  const diaSin = new Array(n).fill(0);
  gp.gastos.forEach((g) => { if (!g.eliminado && sinPresu.has(g.categoria)) diaSin[Number(g.fechaISO.slice(8, 10)) - 1] += Number(g.monto); });
  const sumaSin = diaSin.slice(0, hoy).reduce((t, v) => t + v, 0);
  const picoSin = Math.max(0, ...diaSin.slice(0, hoy));
  const proySin = enCurso ? picoSin + (sumaSin - picoSin) / hoy * n : sumaSin;
  const proyTotal = conPresu.reduce((t, c) => t + Math.max(c.gasto, c.presupuesto), 0) + proySin;
  const proyVar = Math.max(gastoVar, proyTotal - fijos.reduce((t, c) => t + Math.max(c.gasto, c.presupuesto), 0));
  // Se compara con lo que hay para gastar en el mes (ingresos − ahorro, como en Inicio); si no se sabe, con el presupuesto.
  const r = ultimoInicio && S.mesInicio === S.mes ? ultimoInicio.resumenMes : null;
  const disponible = r && !r.error ? (r.planeado || 0) + (r.retiro || 0) : p.totalPresupuesto;
  const contra = r && !r.error ? 'de lo que tienes para el mes' : 'del presupuesto';
  const dif = proyTotal - disponible;

  // Gráfica: eje Y hasta el mayor entre presupuesto variable, proyección y gasto real.
  const W = 320; const H = 120; const max = Math.max(1, presVar, proyVar, gastoVar) * 1.08;
  const x = (d) => (d / n) * W; const y = (v) => H - (v / max) * H;
  const linea = acum.slice(0, hoy).map((v, i) => `${i ? 'L' : 'M'}${x(i + 1).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const area = `${linea}L${x(hoy).toFixed(1)},${H}L${x(1).toFixed(1)},${H}Z`;
  const ideal = presVar > 0 ? `<path d="M0,${H}L${W},${y(presVar).toFixed(1)}" stroke="var(--faint)" stroke-width="1.5" stroke-dasharray="4 4" fill="none"/>` : '';
  const proy = enCurso ? `<path d="M${x(hoy).toFixed(1)},${y(gastoVar).toFixed(1)}L${W},${y(proyVar).toFixed(1)}" stroke="var(--gold)" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round" fill="none" opacity=".7"/>` : '';
  const maxDia = Math.max(...porDia.slice(0, hoy)); const diaMax = porDia.indexOf(maxDia) + 1;

  cont.classList.remove('hidden');
  cont.innerHTML = `<div class="card-title"><h2>Ritmo de gasto</h2><span class="muted" style="font-size:12px">variables</span></div>
    ${enCurso ? `<div class="proy ${dif > 0 ? 'bad' : 'good'}">A este ritmo cierras el mes en <b class="num">${fmt(proyTotal)}</b>
      <span>${dif > 0 ? fmt(dif) + ' por encima' : fmt(-dif) + ' por debajo'} ${contra}</span></div>` : ''}
    <svg class="ritmo" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
      <defs><linearGradient id="gRitmo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--gold)" stop-opacity=".35"/><stop offset="1" stop-color="var(--gold)" stop-opacity="0"/></linearGradient></defs>
      ${ideal}<path d="${area}" fill="url(#gRitmo)"/><path d="${linea}" stroke="var(--gold)" stroke-width="2.2" fill="none" stroke-linejoin="round"/>${proy}
    </svg>
    <div class="ritmo-ejes"><span>1</span><span>${Math.round(n / 2)}</span><span>${n}</span></div>
    <div class="ritmo-ley"><span><i class="l-real"></i>Real ${fmt(gastoVar)}</span>${presVar > 0 ? `<span><i class="l-ideal"></i>Ideal ${fmt(presVar * hoy / n)}</span>` : ''}${enCurso ? '<span><i class="l-proy"></i>Proyección</span>' : ''}</div>
    ${maxDia > 0 ? `<div class="row" style="margin-top:10px"><span>Día de más gasto</span><b class="num">${diaMax} · ${fmt(maxDia)}</b></div>` : ''}`;
}
function pintarPresu() {
  const p = S.presu;
  const pct = p.totalPresupuesto > 0 ? Math.round(p.totalGasto / p.totalPresupuesto * 100) : 0;
  const clase = pct >= 100 ? 'bad' : pct >= p.alertaPct ? 'warn' : '';
  let ritmo = '';
  if (p.diaActual > 0 && p.diaActual < p.diasMes && p.totalPresupuesto > 0) {
    const esperado = p.totalPresupuesto * p.diaActual / p.diasMes;
    const dif = p.totalGasto - esperado;
    ritmo = `<div class="row"><span>Ritmo del mes</span><b class="num ${dif > 0 ? 'neg' : 'pos'}">${dif > 0 ? fmt(dif) + ' arriba' : fmt(-dif) + ' abajo'}</b></div>`;
  }
  $('presuResumen').innerHTML = `<div class="summary">
    <div class="ring">${anillo(pct, clase)}<div class="c"><div><b class="num">${pct}%</b><small>usado</small></div></div></div>
    <div class="rows">
      <div class="row"><span>Gastado</span><b class="num">${fmt(p.totalGasto)}</b></div>
      <div class="row"><span>Presupuesto</span><b class="num">${fmt(p.totalPresupuesto)}</b></div>
      <div class="row"><span>Disponible</span><b class="num ${p.totalPresupuesto - p.totalGasto < 0 ? 'neg' : ''}">${fmt(p.totalPresupuesto - p.totalGasto)}</b></div>
      ${ritmo}
    </div></div>`;
  const con = p.categorias.filter((c) => c.presupuesto > 0);
  const sin = p.categorias.filter((c) => !(c.presupuesto > 0));
  const filaCat = (c) => {
    const pc = c.pct ?? 0;
    const cls = c.estado === 'pasado' ? 'bad' : c.estado === 'cerca' ? 'warn' : '';
    const etiqueta = c.estado === 'pasado' ? `<span class="state pasado">+${fmt(c.gasto - c.presupuesto)}</span>` : c.estado === 'cerca' ? `<span class="state cerca">${pc}%</span>` : '';
    return `<div class="budget" data-act="presupuestoCat" data-arg="${c.id}">
      <div class="h"><span class="n">${esc(c.nombre)}${etiqueta}</span><span class="x num"><b>${fmt(c.gasto)}</b> / ${fmt(c.presupuesto)}</span></div>
      <div class="bar thin"><i class="${cls}" style="width:${Math.min(100, pc)}%"></i></div></div>`;
  };
  $('presuLista').innerHTML = (con.length ? con.map(filaCat).join('') : '<div class="empty">Aún no hay presupuestos.</div>')
    + (sin.length ? `<div class="day" style="margin-top:18px"><span>Sin presupuesto</span></div>` + sin.map((c) => `
      <div class="item" data-act="presupuestoCat" data-arg="${c.id}"><div class="body"><div class="t">${esc(c.nombre)}</div><div class="d">Toca para ponerle presupuesto</div></div><div class="amt num">${fmt(c.gasto)}</div></div>`).join('') : '');
}
function pintarAnalisis(a) {
  const total = (a.totalFijo || 0) + (a.totalVariable || 0);
  const pf = total > 0 ? Math.round(a.totalFijo / total * 100) : 0;
  let cmp = '';
  if (a.mesAnteriorTotal) {
    const d = Math.round((a.totalGeneral - a.mesAnteriorTotal) / a.mesAnteriorTotal * 100);
    cmp = `<div class="row"><span>Frente al mes anterior</span><b class="num ${d > 0 ? 'neg' : 'pos'}">${d > 0 ? '▲' : d < 0 ? '▼' : '='} ${Math.abs(d)}%</b></div>`;
  }
  const max = Math.max(1, ...a.tendencia.map((t) => t.total));
  $('presuAnalisis').innerHTML = `<div class="card-title"><h2>Análisis</h2></div>
    ${cmp}
    <div class="row"><span>Promedio diario</span><b class="num">${fmt(a.promedioDiario)}</b></div>
    <div class="row" style="margin-top:8px"><span>Fijos ${pf}% · Variables ${100 - pf}%</span><b class="num">${fmt(total)}</b></div>
    <div class="split"><i style="width:${pf}%;background:var(--gold)"></i><i style="width:${100 - pf}%;background:var(--faint)"></i></div>
    <div class="bars">${a.tendencia.map((t) => `<div class="col"><div class="b${t.mes === S.mes ? ' on' : ''}" style="height:${Math.max(4, Math.round(t.total / max * 100))}%" title="${fmt(t.total)}"></div><span>${esc(t.mes)}</span></div>`).join('')}</div>`;
}

async function hojaPresupuesto(id) {
  const c = S.presu && S.presu.categorias.find((x) => x.id === id);
  let ges = S.gestion;
  if (!ges) { try { ges = S.gestion = await api('getGestion', {}); } catch (e) { toast('Sin conexión.', true); return; } }
  const cg = ges.categorias.find((x) => x.id === id);
  if (!cg) return;
  abrirHoja(`<h3>${esc(cg.nombre)}</h3>
    ${c ? `<p class="lead">Este mes: ${fmt(c.gasto)}${c.presupuesto > 0 ? ' de ' + fmt(c.presupuesto) : ''}</p>` : ''}
    <div class="field"><label>Presupuesto mensual</label><input type="text" id="prMonto" data-monto inputmode="numeric" placeholder="Automático (${fmt(cg.presupuestoAuto)})" value="${cg.presupuesto != null ? miles(cg.presupuesto) : ''}"></div>
    <p class="hint">Vacío = automático: lo planeado en sus pagos fijos del mes.</p>
    <button class="btn" id="prGuardar">Guardar</button>
    <button class="btn ghost" data-act="verMovsCat" data-arg="${esc(cg.nombre)}">Ver sus movimientos</button>`, () => {
    $('prGuardar').addEventListener('click', async () => {
      const v = soloDigitos($('prMonto').value);
      if (await escribir($('prGuardar'), 'editarCategoria', { id, presupuesto: v === '' ? '' : Number(v) })) { S.gestion = null; cerrarHoja(); refrescar(); }
    });
  });
}

// ---------------------------------------------------------------- FIJOS
function cargarFijos() {
  pintarChips('chipsFijos');
  const mesPedido = S.mes;
  if (!S.fijos) $('fijosLista').innerHTML = '<div class="sk" style="height:44px;margin:6px 0"></div>'.repeat(5);
  cargar('getFijosEstado', { mesAbr: S.mes }, (f, _c, err) => {
    if (mesPedido !== S.mes) return;
    if (err || !f || f.error) { $('fijosLista').innerHTML = `<div class="empty">${esc(f && f.error ? f.error : 'Sin conexión.')}</div>`; return; }
    S.fijos = f; pintarFijos();
  });
}
function pintarFijos() {
  const f = S.fijos;
  const items = f.items || [];
  const pagado = items.filter((i) => i.pagado).reduce((s, i) => s + Number(i.montoPagado || 0), 0);
  const pendiente = items.filter((i) => !i.pagado).reduce((s, i) => s + Number(i.montoPlaneado || 0), 0);
  $('fijosResumen').innerHTML = `<div class="row"><span>${f.pagados} de ${f.total} pagados en ${esc(nombreMes(S.mes))}</span><b class="num">${f.total ? Math.round(f.pagados / f.total * 100) : 0}%</b></div>
    <div class="bar" style="margin:8px 0 10px"><i class="good" style="width:${f.total ? Math.round(f.pagados / f.total * 100) : 0}%"></i></div>
    <div class="row"><span>Pagado</span><b class="num">${fmt(pagado)}</b></div><div class="row"><span>Pendiente</span><b class="num">${fmt(pendiente)}</b></div>`;
  if (!items.length) { $('fijosLista').innerHTML = '<div class="empty">No hay pagos fijos este mes.</div>'; return; }
  const hoyDia = new Date().getDate();
  const orden = items.slice().sort((a, b) => (a.pagado - b.pagado) || ((a.diaPago || 99) - (b.diaPago || 99)));
  $('fijosLista').innerHTML = orden.map((i) => {
    const multi = /^\d+\/\d+$/.test(i.parte) && !/\/1$/.test(i.parte);
    let d;
    if (i.pagado) {
      const dif = i.montoPagado - i.montoPlaneado;
      d = `Pagado ${esc(i.fechaPago)} · ${fmt(i.montoPagado)}${dif ? ` <span class="${dif > 0 ? 'neg' : 'pos'}">(${dif > 0 ? '+' : '−'}${fmt(Math.abs(dif)).replace('−', '')})</span>` : ''}`;
    } else {
      const venc = i.diaPago ? (esMesActual() && i.diaPago < hoyDia ? `<span class="late">venció el ${i.diaPago}</span>` : `vence el ${i.diaPago}`) : 'sin día de pago';
      d = `${fmt(i.montoPlaneado)} · ${venc}`;
    }
    return `<div class="fx"><div class="body" data-act="fijo" data-arg="${i.fila}"><div class="t">${esc(i.categoria)}${multi ? `<span class="tag">${esc(i.parte)}</span>` : ''}</div><div class="d">${d}</div></div>
      <button class="tick${i.pagado ? ' done' : ''}" data-act="tickFijo" data-arg="${i.fila}" aria-label="Marcar pagado">${icono('check')}</button></div>`;
  }).join('');
}
async function tickFijo(fila) {
  const i = S.fijos.items.find((x) => x.fila === fila);
  if (!i) return;
  if (i.pagado) {
    if (await confirmar('¿Deshacer este pago?', 'También se borra el gasto que se registró.', { ok: 'Deshacer', peligro: true })) {
      if (await escribir(null, 'desmarcarFijoPagado', { fila })) refrescar();
    }
    return;
  }
  abrirHoja(`<h3>Pagar ${esc(i.categoria)}${/\/1$/.test(i.parte) ? '' : ' · ' + esc(i.parte)}</h3>
    <div class="amount"><span>$</span><input id="pgMonto" data-monto inputmode="numeric" value="${miles(i.montoPlaneado)}"></div>
    <div class="field"><label>Fecha de pago</label><input type="date" id="pgFecha" value="${hoyISO()}"></div>
    <button class="btn" id="pgOk">Marcar como pagado</button>`, () => {
    $('pgOk').addEventListener('click', async () => {
      const monto = Number(soloDigitos($('pgMonto').value));
      if (!monto) { toast('Escribe un monto.', true); return; }
      if (await escribir($('pgOk'), 'marcarFijoPagado', { fila, monto, fechaStr: $('pgFecha').value })) { vibrar(40); cerrarHoja(); lanzarConfeti(); refrescar(); }
    });
  });
}
function hojaFijo(fila) {
  const i = S.fijos.items.find((x) => x.fila === fila);
  if (!i) return;
  abrirHoja(`<h3>${esc(i.categoria)}${/\/1$/.test(i.parte) ? '' : ' · ' + esc(i.parte)}</h3>
    ${i.pagado ? '<p class="lead">Ya está pagado. Para cambiarlo, deshaz el pago primero.</p>' : `
    <div class="field"><label>Monto planeado</label><input type="text" id="fxMonto" data-monto inputmode="numeric" value="${miles(i.montoPlaneado)}"></div>
    <label class="check"><input type="checkbox" id="fxFuturo"> También en los meses siguientes</label>
    <div class="field"><label>Día de pago</label><input type="number" id="fxDia" min="1" max="31" inputmode="numeric" value="${i.diaPago || ''}" placeholder="1–31"></div>
    <button class="btn" id="fxGuardar">Guardar</button>
    <div class="btn-row" style="margin-top:10px"><button class="btn danger" id="fxQuitar1">Quitar este mes</button><button class="btn danger" id="fxQuitarT">De aquí en adelante</button></div>`}`,
  () => {
    if (i.pagado) return;
    $('fxGuardar').addEventListener('click', async () => {
      const btn = $('fxGuardar');
      const monto = Number(soloDigitos($('fxMonto').value));
      const dia = $('fxDia').value;
      let ok = true;
      if (monto && (monto !== Number(i.montoPlaneado) || $('fxFuturo').checked)) {
        ok = !!(await escribir(btn, 'actualizarMontoFijo', { fila, nuevoMonto: monto, aplicarFuturo: $('fxFuturo').checked }));
      }
      if (ok && dia && Number(dia) !== Number(i.diaPago)) ok = !!(await escribir(btn, 'actualizarDiaPago', { categoria: i.categoria, dia: Number(dia) }));
      if (ok) { cerrarHoja(); refrescar(); }
    });
    const quitar = async (todos) => {
      const ok = await confirmar(todos ? '¿Quitarlo de aquí en adelante?' : '¿Quitarlo de este mes?', todos ? 'Deja de aparecer desde este mes. Los meses pasados no cambian.' : 'Solo se quita de este mes.', { ok: 'Quitar', peligro: true });
      if (ok && await escribir(null, 'eliminarFijoEstado', { fila, aplicarATodos: todos })) refrescar();
    };
    $('fxQuitar1').addEventListener('click', () => quitar(false));
    $('fxQuitarT').addEventListener('click', () => quitar(true));
  });
}
function hojaNuevoFijoMes() {
  const cats = S.categorias.length ? S.categorias : JSON.parse(localStorage.getItem('categoriasCache') || '[]');
  abrirHoja(`<h3>Agregar pago fijo</h3>
    <div class="field"><label>Categoría</label><select id="nfCat">${cats.map((c) => `<option>${esc(c.nombre)}</option>`).join('')}</select></div>
    <div class="field"><label>Monto</label><input type="text" id="nfMonto" data-monto inputmode="numeric" placeholder="0"></div>
    <label class="check"><input type="checkbox" id="nfTodos" checked> Repetir cada mes desde ${esc(nombreMes(S.mes))}</label>
    <p class="hint">Para pagos cada 3 meses, en partes o con día fijo, usa Más → Categorías y fijos.</p>
    <button class="btn" id="nfOk">Agregar</button>`, () => {
    $('nfOk').addEventListener('click', async () => {
      const monto = Number(soloDigitos($('nfMonto').value));
      if (!monto) { toast('Escribe un monto.', true); return; }
      if (await escribir($('nfOk'), 'agregarFijoEstado', { categoria: $('nfCat').value, monto, aplicarATodos: $('nfTodos').checked, mesUnico: isoDe(S.mes) })) { cerrarHoja(); refrescar(); }
    });
  });
}

// ---------------------------------------------------------------- AHORRO
function cargarAhorro() {
  cargar('getAhorroResumen', {}, (a, _c, err) => {
    if (err || !a || a.error) { $('ahorroLista').innerHTML = '<div class="empty">Sin conexión.</div>'; return; }
    S.ahorro = a;
    const aportes = a.meses.reduce((s, m) => s + Number(m.aportado || 0), 0);
    const retiros = a.meses.reduce((s, m) => s + Number(m.retiro || 0), 0);
    $('ahorroHero').innerHTML = `<div class="label"><span>Ahorro acumulado</span></div><div class="big num">${fmt(a.saldoActual)}</div>
      <div class="rows"><div class="row"><span>Aportado</span><b class="num pos">+${fmt(aportes)}</b></div><div class="row"><span>Retirado</span><b class="num">${fmt(retiros)}</b></div></div>`;
    $('ahorroLista').innerHTML = a.meses.slice().reverse().map((m) => `
      <div class="item" data-act="ahorroMes" data-arg="${m.fila}"><div class="avatar">${esc(String(m.mes).slice(0, 3))}</div>
        <div class="body"><div class="t num">+${fmt(m.aportado)}${m.retiro ? ` <span class="neg">−${fmt(m.retiro)}</span>` : ''}</div><div class="d">${esc(m.nota || 'Saldo ' + fmt(m.saldo))}</div></div>
        <div class="amt num">${fmt(m.saldo)}</div></div>`).join('');
  });
}
function hojaAhorro(fila) {
  const m = S.ahorro.meses.find((x) => x.fila === fila);
  if (!m) return;
  abrirHoja(`<h3>Ahorro · ${esc(m.mes)}</h3>
    <div class="two"><div class="field"><label>Aportado</label><input type="text" id="ahA" data-monto inputmode="numeric" value="${miles(m.aportado)}"></div>
    <div class="field"><label>Retiro</label><input type="text" id="ahR" data-monto inputmode="numeric" value="${miles(m.retiro)}"></div></div>
    <div class="field"><label>Nota</label><input type="text" id="ahN" value="${esc(m.nota || '')}" placeholder="Opcional"></div>
    <button class="btn" id="ahOk">Guardar</button>`, () => {
    $('ahOk').addEventListener('click', async () => {
      if (await escribir($('ahOk'), 'actualizarAhorroMes', { fila, aportado: Number(soloDigitos($('ahA').value)), retiro: Number(soloDigitos($('ahR').value)), nota: $('ahN').value })) { cerrarHoja(); refrescar(); }
    });
  });
}

// ---------------------------------------------------------------- INGRESOS
function cargarIngresos() {
  pintarChips('chipsIngresos');
  const mesPedido = S.mes;
  cargar('getIngresos', { mesAbr: S.mes }, (r, _c, err) => {
    if (mesPedido !== S.mes) return;
    if (err || !r) { $('ingresosLista').innerHTML = '<div class="empty">Sin conexión.</div>'; return; }
    S.ingresos = r;
    $('ingresosTotal').innerHTML = `<span class="num">${fmt(r.total)}</span> <span class="muted" style="font-size:16px;font-weight:500">en ${esc(nombreMes(S.mes))}</span>`;
    $('ingresosLista').innerHTML = `<div class="day"><span>Cada mes</span></div>` + (r.recurrentes.length ? r.recurrentes.map((x) => `
      <div class="item" data-act="ingreso" data-arg="${x.id}"><div class="avatar">${inicial(x.concepto)}</div><div class="body"><div class="t">${esc(x.concepto)}</div><div class="d">desde ${esc(x.desdeMes)}${x.hastaMes ? ' hasta ' + esc(x.hastaMes) : ''}</div></div><div class="amt num">${fmt(x.monto)}</div></div>`).join('')
      : '<div class="empty">Sin ingresos fijos.</div>')
      + `<div class="day"><span>Extra este mes</span></div>` + (r.extras.length ? r.extras.map((x) => `
      <div class="item" data-act="borrarExtra" data-arg="${x.id}"><div class="avatar">${inicial(x.concepto)}</div><div class="body"><div class="t">${esc(x.concepto)}</div><div class="d">${esc(x.fecha)} · toca para eliminar</div></div><div class="amt num pos">+${fmt(x.monto)}</div></div>`).join('')
      : '<div class="empty">Sin primas ni bonos este mes.</div>');
  });
}
function hojaIngreso(id) {
  const x = id ? S.ingresos.recurrentes.find((r) => r.id === id) : null;
  let tipo = x ? 'recurrente' : 'extra';
  abrirHoja(`<h3>${x ? esc(x.concepto) : 'Agregar ingreso'}</h3>
    ${x ? '' : '<div class="seg"><button data-t="extra">Una vez</button><button data-t="recurrente">Cada mes</button></div>'}
    <div class="field"><label>Concepto</label><input type="text" id="inC" value="${x ? esc(x.concepto) : ''}" placeholder="Ej. Prima, Bono, Nómina" autocomplete="off"></div>
    <div class="field"><label>Monto</label><input type="text" id="inM" data-monto inputmode="numeric" value="${x ? miles(x.monto) : ''}" placeholder="0"></div>
    <div class="field" id="inFechaF"><label>Fecha</label><input type="date" id="inF" value="${hoyISO()}"></div>
    <div class="field" id="inDiaF"><label>Día en que llega</label><input type="number" id="inDia" min="1" max="31" inputmode="numeric" placeholder="1" value="${x && x.dia ? x.dia : ''}"></div>
    ${selectorDinero('inCta', 'Llega a', x ? x.cuentaId ?? (cuentasDinero().find((k) => k.principal) || {}).id : (cuentasDinero().find((k) => k.principal) || {}).id)}
    <p class="hint" id="inNota">Cuenta desde ${esc(nombreMes(S.mes))}; los meses anteriores no cambian.</p>
    <button class="btn" id="inOk">Guardar</button>
    ${x ? `<button class="btn danger" id="inFin">Dejar de recibirlo desde ${esc(nombreMes(S.mes))}</button>` : ''}`, (h) => {
    const pintar = () => {
      h.querySelectorAll('[data-t]').forEach((b) => b.classList.toggle('active', b.dataset.t === tipo));
      $('inFechaF').classList.toggle('hidden', tipo !== 'extra');
      $('inNota').classList.toggle('hidden', tipo !== 'recurrente');
      $('inDiaF').classList.toggle('hidden', tipo !== 'recurrente' || !cuentasDinero().length);
    };
    pintar();
    h.querySelectorAll('[data-t]').forEach((b) => b.addEventListener('click', () => { tipo = b.dataset.t; pintar(); }));
    $('inOk').addEventListener('click', async () => {
      const concepto = $('inC').value.trim();
      const monto = Number(soloDigitos($('inM').value));
      if (!concepto || !monto) { toast('Escribe concepto y monto.', true); return; }
      const r = tipo === 'extra'
        ? await escribir($('inOk'), 'agregarIngresoExtra', { fecha: $('inF').value, concepto, monto, cuentaId: valorDinero('inCta') })
        : await escribir($('inOk'), 'guardarIngresoRecurrente', { id: x ? x.id : undefined, concepto, monto, desdeMes: isoDe(S.mes),
          ...(cuentasDinero().length ? { dia: $('inDia').value, cuentaId: valorDinero('inCta') } : {}) });
      if (r) { cerrarHoja(); refrescar(); }
    });
    if (x) {
      $('inFin').addEventListener('click', async () => {
        const [a, m] = isoDe(S.mes).split('-').map(Number);
        const ant = new Date(a, m - 2, 1);
        const hasta = ant.getFullYear() + '-' + String(ant.getMonth() + 1).padStart(2, '0');
        if (await confirmar('¿Dejar de recibirlo?', `Deja de contar desde ${nombreMes(S.mes)}. Los meses anteriores no cambian.`, { ok: 'Confirmar', peligro: true })) {
          if (await escribir(null, 'finalizarIngresoRecurrente', { id: x.id, hastaMes: hasta })) refrescar();
        }
      });
    }
  });
}

// ---------------------------------------------------------------- GESTIÓN (categorías y fijos)
function cargarGestion() {
  if (!S.gestion) $('gestionLista').innerHTML = '<div class="sk" style="height:44px;margin:6px 0"></div>'.repeat(6);
  cargar('getGestion', {}, (g, _c, err) => {
    if (err || !g) { $('gestionLista').innerHTML = '<div class="empty">Sin conexión.</div>'; return; }
    S.gestion = g; pintarGestion();
  });
}
function pintarGestion() {
  const g = S.gestion;
  if (!g) return;
  if (S.vistaGestion === 'cats') {
    const activas = g.categorias.filter((c) => c.activa);
    const arch = g.categorias.filter((c) => !c.activa);
    const fila = (c) => `<div class="item" data-act="categoria" data-arg="${c.id}"><div class="avatar">${avatarCat(c.nombre)}</div>
      <div class="body"><div class="t">${esc(c.nombre)}</div><div class="d">${esc(c.tipo)} · ${c.usos} ${c.usos === 1 ? 'gasto' : 'gastos'}</div></div>
      <div class="amt num">${c.presupuesto != null ? fmt(c.presupuesto) : `<span class="muted">${c.presupuestoAuto ? 'auto ' + fmt(c.presupuestoAuto) : '—'}</span>`}<small>al mes</small></div></div>`;
    $('gestionLista').innerHTML = activas.map(fila).join('') + (arch.length ? '<div class="day" style="margin-top:18px"><span>Archivadas</span></div>' + arch.map(fila).join('') : '');
  } else {
    $('gestionLista').innerHTML = g.plantillas.length ? g.plantillas.map((p) => `
      <div class="item" data-act="plantilla" data-arg="${p.id}"><div class="avatar">${avatarCat(p.categoria)}</div>
        <div class="body"><div class="t">${esc(p.categoria)}</div><div class="d">${esc(p.frecuencia)}${p.partes > 1 ? ` · ${p.partes} partes` : ''}${p.diaPago ? ' · día ' + p.diaPago : ''}${p.cuenta ? ' · con ' + esc(p.cuenta) : ''}${p.hastaMes ? ' · hasta ' + esc(p.hastaMes) : ''}</div></div>
        <div class="amt num">${fmt(p.monto * p.partes)}${p.partes > 1 ? `<small>${p.partes} × ${fmt(p.monto)}</small>` : ''}</div></div>`).join('')
      : '<div class="empty">No hay pagos fijos programados.</div>';
  }
}
function hojaCategoria(id) {
  const c = id ? S.gestion.categorias.find((x) => x.id === id) : null;
  abrirHoja(`<h3>${c ? 'Editar categoría' : 'Nueva categoría'}</h3>
    <div class="field"><label>Nombre</label><input type="text" id="caN" value="${c ? esc(c.nombre) : ''}" autocomplete="off"></div>
    <div class="field"><label>Tipo</label><select id="caT"><option${c && c.tipo === 'Variable' ? ' selected' : ''}>Variable</option><option${c && c.tipo === 'Fijo' ? ' selected' : ''}>Fijo</option></select></div>
    <div class="field"><label>Presupuesto mensual</label><input type="text" id="caP" data-monto inputmode="numeric" value="${c && c.presupuesto != null ? miles(c.presupuesto) : ''}" placeholder="Automático${c && c.presupuestoAuto ? ' (' + fmt(c.presupuestoAuto) + ')' : ''}"></div>
    <p class="hint">Vacío = automático: lo planeado en sus pagos fijos del mes.</p>
    ${c ? `<label class="check"><input type="checkbox" id="caA"${c.activa ? ' checked' : ''}> Activa (aparece al registrar gastos)</label>` : ''}
    <button class="btn" id="caOk">Guardar</button>`, () => {
    $('caOk').addEventListener('click', async () => {
      const nombre = $('caN').value.trim();
      if (!nombre) { toast('Escribe un nombre.', true); return; }
      const pres = soloDigitos($('caP').value);
      let catId = c ? c.id : null;
      if (!c) {
        const r = await escribir($('caOk'), 'crearCategoria', { nombre, tipo: $('caT').value, montoInicial: 0 });
        if (!r) return;
        const g = await api('getGestion', {});
        catId = (g.categorias.find((x) => x.nombre.toLowerCase() === nombre.toLowerCase()) || {}).id;
        if (!pres || !catId) { S.gestion = null; cerrarHoja(); refrescar(); return; }
      }
      const params = { id: catId, nombre, tipo: $('caT').value, presupuesto: pres === '' ? '' : Number(pres) };
      if (c) params.activa = $('caA').checked;
      if (await escribir($('caOk'), 'editarCategoria', params)) { S.gestion = null; cerrarHoja(); refrescar(); }
    });
  });
}
function opcionesFrecuencia(sel) {
  return [[1, 'Cada mes'], [2, 'Cada 2 meses'], [3, 'Cada 3 meses'], [4, 'Cada 4 meses'], [6, 'Cada 6 meses'], [12, 'Cada año']]
    .map(([v, t]) => `<option value="${v}"${v === sel ? ' selected' : ''}>${t}</option>`).join('');
}
function hojaPlantilla(id) {
  const p = id ? S.gestion.plantillas.find((x) => x.id === id) : null;
  const cats = S.gestion.categorias.filter((c) => c.activa);
  abrirHoja(`<h3>${p ? esc(p.categoria) : 'Nuevo pago fijo'}</h3>
    ${p ? '' : `<div class="field"><label>Categoría</label><select id="plC">${cats.map((c) => `<option>${esc(c.nombre)}</option>`).join('')}</select></div>`}
    <div class="two">
      <div class="field"><label>Monto por parte</label><input type="text" id="plM" data-monto inputmode="numeric" value="${p ? miles(p.monto) : ''}" placeholder="0"></div>
      <div class="field"><label>Partes al mes</label><input type="number" id="plP" min="1" max="12" inputmode="numeric" value="${p ? p.partes : 1}"></div>
    </div>
    <div class="two">
      <div class="field"><label>Frecuencia</label><select id="plF">${opcionesFrecuencia(p ? p.cadaMeses : 1)}</select></div>
      <div class="field"><label>Día de pago</label><input type="number" id="plD" min="1" max="31" inputmode="numeric" value="${p && p.diaPago ? p.diaPago : ''}" placeholder="1–31"></div>
    </div>
    ${(S.cuentas || []).some((k) => k.activa) ? `<div class="field"><label>Se paga con</label><select id="plCta"><option value="">Cuenta principal / sin especificar</option>${(S.cuentas || []).filter((k) => k.activa).map((k) => `<option value="${k.id}"${p && p.cuentaId === k.id ? ' selected' : ''}>${esc(k.nombre)}</option>`).join('')}</select></div>` : ''}
    <div class="field"><label>${p ? 'Cuenta desde' : 'Primer mes'}</label><input type="month" id="plDesde" value="${p ? p.desdeMes : S.gestion.mesActual}"></div>
    <p class="hint">Si es cada varios meses, el primer mes marca en cuáles toca. Lo ya pagado no cambia.</p>
    <button class="btn" id="plOk">Guardar</button>
    ${p ? '<button class="btn danger" id="plFin">Dejar de pagarlo desde este mes</button>' : ''}`, () => {
    $('plOk').addEventListener('click', async () => {
      const monto = Number(soloDigitos($('plM').value));
      if (!monto) { toast('Escribe un monto.', true); return; }
      const params = { id: p ? p.id : undefined, monto, partes: Number($('plP').value || 1), cadaMeses: Number($('plF').value), diaPago: $('plD').value || null, desdeMes: $('plDesde').value };
      if (!p) params.categoria = $('plC').value;
      if ($('plCta')) params.cuentaId = $('plCta').value;
      if (await escribir($('plOk'), 'guardarPlantilla', params)) { S.gestion = null; cerrarHoja(); refrescar(); }
    });
    if (p) {
      $('plFin').addEventListener('click', async () => {
        if (await confirmar('¿Dejar de pagarlo?', 'Se quita de este mes en adelante si no está pagado. Lo pasado queda igual.', { ok: 'Confirmar', peligro: true })) {
          if (await escribir(null, 'terminarPlantilla', { id: p.id })) { S.gestion = null; refrescar(); }
        }
      });
    }
  });
}

// ---------------------------------------------------------------- AJUSTES
function pintarAjustes() {
  pintarTemas();
  $('chkFaceId').checked = localStorage.getItem('faceIdActivo') === 'true';
  $('chkMascota').checked = mascotaActiva();
  pintarPush();
  api('getPresupuestos', { mesAbr: S.mes }).then((p) => { if (p && p.alertaPct) $('alertaPctTxt').textContent = p.alertaPct + '%'; }).catch(() => {});
}
// ---- temas: solo cambian variables de CSS (ver public/css/app.css). La lista debe coincidir con TEMAS en src/acciones.ts.
// d = muestra en oscuro, l = en claro: [fondo, superficie, acento].
const TEMAS = [
  { id: 'dorado', n: 'Dorado', d: ['#0A0B0F', '#191C23', '#D4AF6A'], l: ['#F6F4EF', '#FFFFFF', '#A8833F'] },
  { id: 'morado', n: 'Morado', d: ['#000000', '#1E1E22', '#B061F2'], l: ['#FFFFFF', '#ECE8F2', '#820AD1'] },
  { id: 'azul', n: 'Azul', d: ['#000000', '#2C2C2E', '#0A84FF'], l: ['#F2F2F7', '#FFFFFF', '#007AFF'] },
  { id: 'verde', n: 'Verde', d: ['#121212', '#2A2A2A', '#1ED760'], l: ['#FFFFFF', '#E8E8E8', '#12A84A'] },
  { id: 'grafito', n: 'Grafito', d: ['#0B0B0B', '#222222', '#FAFAFA'], l: ['#FFFFFF', '#F1F1F1', '#0A0A0A'] },
  { id: 'oceano', n: 'Océano', d: ['#06121A', '#142A36', '#35C9DB'], l: ['#EFF6F8', '#FFFFFF', '#0B7A8A'] },
  { id: 'coral', n: 'Coral', d: ['#140E0D', '#2B201E', '#FF7A66'], l: ['#FFF6F2', '#FFFFFF', '#D9472F'] },
  { id: 'bosque', n: 'Bosque', d: ['#0A110C', '#1B281F', '#8ED39F'], l: ['#F2F5F0', '#FFFFFF', '#2E7A47'] },
  { id: 'lavanda', n: 'Lavanda', d: ['#0F0D16', '#231F31', '#B6A2FF'], l: ['#F7F5FD', '#FFFFFF', '#6B4FD1'] },
];
const MODOS_TEMA = ['auto', 'claro', 'oscuro'];
const prefiereClaro = window.matchMedia('(prefers-color-scheme: light)');
function temaActual() {
  const t = localStorage.getItem('temaNombre');
  return TEMAS.some((x) => x.id === t) ? t : 'morado';
}
function modoTema() {
  const m = localStorage.getItem('temaModo');
  if (MODOS_TEMA.includes(m)) return m;
  // Versiones anteriores guardaban solo 'tema' = 'claro' | 'oscuro'.
  const viejo = localStorage.getItem('tema');
  return viejo === 'claro' || viejo === 'oscuro' ? viejo : 'auto';
}
function aplicarTema() {
  const t = temaActual(), m = modoTema();
  const claro = m === 'claro' || (m === 'auto' && prefiereClaro.matches);
  if (t === 'dorado') delete document.body.dataset.tema; else document.body.dataset.tema = t;
  document.body.classList.toggle('light', claro);
  const bg = getComputedStyle(document.body).getPropertyValue('--bg').trim();
  document.querySelector('meta[name=theme-color]').setAttribute('content', bg || (claro ? '#F6F4EF' : '#0A0B0F'));
}
function pintarTemas() {
  const claro = document.body.classList.contains('light'), t = temaActual();
  $('temas').innerHTML = TEMAS.map((x) => {
    const [bg, sup, acc] = claro ? x.l : x.d;
    return `<button class="tema-op${x.id === t ? ' active' : ''}" data-tema="${x.id}" aria-pressed="${x.id === t}">
      <span class="m" style="--m-bg:${bg};--m-bg2:${sup};--m-acc:${acc}"><i></i></span>${esc(x.n)}</button>`;
  }).join('');
  const m = modoTema();
  $('segModo').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.modo === m));
}
function guardarPreferencia(clave, valor) {
  api('guardarAjuste', { clave, valor }).catch(() => {}); // si falla, queda guardado en este dispositivo
}
$('temas').addEventListener('click', (e) => {
  const b = e.target.closest('.tema-op');
  if (!b) return;
  localStorage.setItem('temaNombre', b.dataset.tema);
  aplicarTema(); pintarTemas();
  guardarPreferencia('tema', b.dataset.tema);
});
$('segModo').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-modo]');
  if (!b) return;
  localStorage.setItem('temaModo', b.dataset.modo);
  aplicarTema(); pintarTemas();
  guardarPreferencia('tema_modo', b.dataset.modo);
});
prefiereClaro.addEventListener('change', () => { if (modoTema() === 'auto') { aplicarTema(); pintarTemas(); } });
/** Trae el tema guardado en la cuenta (para que el iPhone y el PC se vean igual). */
function sincronizarTema() {
  api('getPreferencias').then((p) => {
    if (!p) return;
    if (TEMAS.some((x) => x.id === p.tema)) localStorage.setItem('temaNombre', p.tema);
    if (MODOS_TEMA.includes(p.modo)) localStorage.setItem('temaModo', p.modo);
    aplicarTema();
  }).catch(() => {});
}
$('chkFaceId').addEventListener('change', (e) => (e.target.checked ? activarFaceId() : desactivarFaceId()));
$('chkMascota').addEventListener('change', (e) => { localStorage.setItem('mascota', e.target.checked ? 'si' : 'no'); if (e.target.checked) mostrarMascota(); });
function hojaAlerta() {
  const actual = parseInt($('alertaPctTxt').textContent, 10) || 80;
  abrirHoja(`<h3>Avisar al llegar al…</h3><p class="lead">Una categoría se marca "cerca del límite" cuando su gasto llega a este porcentaje del presupuesto.</p>
    <div class="amount"><input id="alP" type="number" min="1" max="100" inputmode="numeric" value="${actual}"><span>%</span></div>
    <button class="btn" id="alOk">Guardar</button>`, () => {
    $('alOk').addEventListener('click', async () => {
      if (await escribir($('alOk'), 'guardarAjuste', { clave: 'alerta_pct', valor: Number($('alP').value) })) { $('alertaPctTxt').textContent = Number($('alP').value) + '%'; cerrarHoja(); }
    });
  });
}

// ---------------------------------------------------------------- NOTIFICACIONES (Web Push)
// En iPhone solo funcionan con la app instalada en la pantalla de inicio (iOS 16.4+).
const b64urlABytes = (s) => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
async function suscripcionActual() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}
async function pintarPush() {
  const chk = $('chkPush'); const est = $('pushEstado'); const tipos = $('pushTipos');
  const soporta = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const instalada = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  if (!soporta) {
    chk.checked = false; chk.disabled = true; tipos.classList.add('hidden');
    est.textContent = ios && !instalada ? 'Abre la app desde el ícono de la pantalla de inicio para poder activarlas.' : 'Este navegador no soporta notificaciones.';
    return;
  }
  chk.disabled = false;
  if (Notification.permission === 'denied') {
    chk.checked = false; tipos.classList.add('hidden');
    est.textContent = 'Las bloqueaste. Actívalas en Configuración → Notificaciones → Finanzas.'; return;
  }
  try {
    const sub = await suscripcionActual();
    const a = await api('getAvisos', { endpoint: sub ? sub.endpoint : '' });
    if (!a.configurado) { chk.disabled = true; est.textContent = 'Falta configurar las notificaciones en el servidor.'; return; }
    chk.checked = !!(sub && a.suscrito);
    tipos.classList.toggle('hidden', !chk.checked);
    est.textContent = chk.checked ? 'Activas en este celular.' : '';
    document.querySelectorAll('[data-aviso]').forEach((el) => { el.checked = !!a.avisos[el.dataset.aviso]; });
  } catch (e) { est.textContent = 'Sin conexión.'; }
}
async function activarPush() {
  const est = $('pushEstado');
  try {
    const permiso = await Notification.requestPermission();
    if (permiso !== 'granted') { $('chkPush').checked = false; est.textContent = 'No diste permiso.'; return; }
    const a = await api('getAvisos', {});
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    // Si la llave del servidor cambió, la suscripción vieja ya no sirve.
    if (sub && sub.options && sub.options.applicationServerKey) {
      const actual = btoa(String.fromCharCode(...new Uint8Array(sub.options.applicationServerKey))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      if (actual !== a.vapidPublica) { await sub.unsubscribe(); sub = null; }
    }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64urlABytes(a.vapidPublica) });
    const j = sub.toJSON();
    const r = await api('guardarSuscripcion', { endpoint: j.endpoint, keys: j.keys });
    if (!r.ok) throw new Error(r.mensaje);
    toast(r.mensaje);
  } catch (e) {
    $('chkPush').checked = false;
    if (e.message !== 'Llave inválida') toast('No se pudieron activar: ' + e.message, true);
  }
  pintarPush();
}
async function desactivarPush() {
  try {
    const sub = await suscripcionActual();
    if (sub) { await api('borrarSuscripcion', { endpoint: sub.endpoint }); await sub.unsubscribe(); }
    ponerBadge(0);
  } catch (e) { /* sin conexión: se limpia al próximo envío */ }
  pintarPush();
}
$('chkPush').addEventListener('change', (e) => (e.target.checked ? activarPush() : desactivarPush()));
document.querySelectorAll('[data-aviso]').forEach((el) => el.addEventListener('change', async () => {
  const r = await escribir(null, 'guardarAviso', { clave: el.dataset.aviso, valor: el.checked });
  if (!r) el.checked = !el.checked;
}));
ACT.probarPush = async (_a, btn) => { await escribir(btn, 'probarNotificacion', {}); };

// ---------------------------------------------------------------- ATAJO DE IPHONE
ACT.guiaAtajo = () => {
  const url = location.origin + '/api';
  abrirHoja(`<h3>Atajo de iPhone</h3>
    <p class="lead">Escribes una frase como <b>25000 mercado</b> y queda registrado. La categoría se adivina por el nombre o por tus gastos anteriores.</p>
    <p class="hint" style="margin:0 2px 8px">Lo más fácil: duplica tu atajo "Cuánto me queda" y haz estos cambios (nombres en inglés entre paréntesis):</p>
    <ol class="pasos">
      <li>Arriba de todo agrega <b>Pedir entrada</b> (Ask for Input), tipo Texto: "¿Cuánto y en qué?".</li>
      <li>En <b>Obtener contenido de URL</b> (Get Contents of URL): cambia <code>action</code> a <code class="copiar" data-copiar="gastoRapido">gastoRapido</code> y agrega un campo de texto
        <code class="copiar" data-copiar="texto">texto</code> con la variable <b>Entrada proporcionada</b> (Provided Input).</li>
      <li>En <b>Obtener valor de diccionario</b> (Get Dictionary Value) cambia la clave a <code class="copiar" data-copiar="mensaje">mensaje</code>.</li>
    </ol>
    <p class="hint" style="margin:10px 2px 6px">URL: <code class="copiar url" data-copiar="${esc(url)}">${esc(url)}</code> · POST · JSON · <code>key</code> = tu llave.</p>
    <p class="hint" style="margin:0 2px 14px">Ejemplos: <b>8k parqueadero</b>, <b>25 mil almuerzo con Ana</b>, <b>gasolina 40.000</b>. Si no reconoce la categoría queda en Otros y la cambias en la app.</p>
    <p class="hint" style="margin:0 2px 14px">La llave queda guardada solo en tu iPhone, dentro del atajo. No compartas el atajo con nadie.</p>
    <button class="btn ghost" id="atajoProbar">Ver lo que responde getResumenAtajo</button>
    <pre class="atajo-res hidden" id="atajoRes"></pre>`, (h) => {
    h.querySelectorAll('[data-copiar]').forEach((el) => el.addEventListener('click', () => {
      navigator.clipboard && navigator.clipboard.writeText(el.dataset.copiar).then(() => toast('Copiado')).catch(() => {});
    }));
    $('atajoProbar').addEventListener('click', async () => {
      try { const r = await api('getResumenAtajo', {}); $('atajoRes').textContent = JSON.stringify({ texto: r.texto, categorias: r.categorias.slice(0, 5).concat('…') }, null, 2); $('atajoRes').classList.remove('hidden'); } catch (e) { toast('Sin conexión.', true); }
    });
  });
};

// ---------------------------------------------------------------- FACE ID (WebAuthn, candado local)
const ab2b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const b642ab = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;
async function activarFaceId() {
  if (!window.PublicKeyCredential) { toast('Este navegador no soporta Face ID en la web.', true); $('chkFaceId').checked = false; return; }
  try {
    const cred = await navigator.credentials.create({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: 'Finanzas' },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'finanzas', displayName: 'Finanzas' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
      timeout: 60000, attestation: 'none',
    } });
    localStorage.setItem('faceIdCredId', ab2b64(cred.rawId));
    localStorage.setItem('faceIdActivo', 'true');
    toast('Face ID activado');
  } catch (err) { toast('No se pudo activar: ' + err.message, true); $('chkFaceId').checked = false; }
}
function desactivarFaceId() { localStorage.removeItem('faceIdCredId'); localStorage.removeItem('faceIdActivo'); }
async function verificarFaceId() {
  const id = localStorage.getItem('faceIdCredId');
  if (!id) return true;
  try {
    await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ id: b642ab(id), type: 'public-key' }], userVerification: 'required', timeout: 60000 } });
    return true;
  } catch (e) { return false; }
}
$('unlockBtn').addEventListener('click', async () => {
  $('lockErr').textContent = '';
  if (await verificarFaceId()) $('lockScreen').classList.remove('show');
  else $('lockErr').textContent = 'No se pudo verificar. Intenta de nuevo.';
});

// ---------------------------------------------------------------- LLAVE
let appIniciada = false;
function pedirLlave(msg) {
  $('keyMsg').textContent = msg || 'Escribe tu llave para conectar este dispositivo.';
  $('keyErr').textContent = '';
  $('keyInput').value = '';
  $('keyScreen').classList.add('show');
  setTimeout(() => $('keyInput').focus(), 60);
}
$('keyForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const llave = $('keyInput').value.trim();
  if (!llave) { $('keyErr').textContent = 'Escribe la llave.'; return; }
  const btn = $('keyBtn');
  btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>Verificando…';
  try {
    const r = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key: llave, action: 'getCategorias', params: {} }) });
    const data = await r.json();
    if (Array.isArray(data)) {
      localStorage.setItem('apiKey', llave);
      $('keyScreen').classList.remove('show');
      invalidarCache();
      if (!appIniciada) iniciar(); else refrescar();
    } else {
      $('keyErr').textContent = (data && data.mensaje) || 'No se pudo verificar.';
    }
  } catch (err) {
    $('keyErr').textContent = 'Sin conexión: ' + err.message;
  } finally {
    btn.disabled = false; btn.textContent = 'Entrar';
  }
});

// ---------------------------------------------------------------- instalar (sin barra de Safari)
// iOS solo quita la barra si la app se abre desde el ícono de la pantalla de inicio.
// Dentro de Safari no hay forma de ocultarla: se explica cómo instalarla.
function pintarInstalar() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const instalada = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const b = $('instalarBanner');
  if (!ios || instalada || localStorage.getItem('ocultarInstalar') === '1') { b.classList.add('hidden'); return; }
  b.innerHTML = '<button class="x" aria-label="Cerrar">×</button>Para usarla en pantalla completa, sin la barra de Safari: toca <b>Compartir</b> → <b>Agregar a inicio</b> (con "Abrir como app web" activado) y ábrela desde ese ícono.';
  b.classList.remove('hidden');
  b.querySelector('.x').addEventListener('click', () => { localStorage.setItem('ocultarInstalar', '1'); b.classList.add('hidden'); });
}

// ---------------------------------------------------------------- arranque
function iniciar() {
  pintarInstalar();
  appIniciada = true;
  try { S.categorias = JSON.parse(localStorage.getItem('categoriasCache') || '[]'); } catch (e) { S.categorias = []; }
  cargarInicio();
  sincronizarCola();
  sincronizarTema();
  // Desde una notificación o un acceso directo: ./?nuevo=1 abre "Nuevo movimiento".
  if (new URLSearchParams(location.search).get('nuevo') === '1') {
    history.replaceState({ capa: 'base' }, '', location.pathname);
    setTimeout(() => hojaGasto(null), 300);
  }
}
// Si la app ya estaba abierta y tocan la notificación, el service worker avisa por aquí.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data && e.data.tipo === 'abrir' && /nuevo=1/.test(e.data.url || '')) hojaGasto(null);
    else if (e.data && e.data.tipo === 'abrir') { invalidarCache(); refrescar(); }
  });
}

aplicarTema();
pintarIconos();
S.meses = calcularMeses();
S.mes = S.meses.meses[S.meses.actual];
history.replaceState({ capa: 'base' }, '');
if (localStorage.getItem('faceIdActivo') === 'true') $('lockScreen').classList.add('show');
if (!leerLlave()) pedirLlave(); else iniciar();
if ('serviceWorker' in navigator) {
  // La app abre con la copia guardada; cuando un despliegue trae versión nueva, el service worker nuevo
  // toma el control y aquí se recarga (al momento si no hay nada abierto, o al salir de la app).
  const habiaControl = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!habiaControl) return;
    const ocupado = () => $('sheetWrap').classList.contains('open') || pilaPaginas.length > 0;
    if (document.hidden || !ocupado()) location.reload();
    else document.addEventListener('visibilitychange', () => { if (document.hidden) location.reload(); }, { once: true });
  });
  navigator.serviceWorker.register('./service-worker.js').then((reg) => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
}

// ---------------------------------------------------------------- COMISIONES (de la app de Caro)
// Viajes de trabajo con dos bolsas: viáticos (lo que sobra es suyo) y transporte (lo que sobra se devuelve).
// Sus gastos no cuentan en el gasto del mes.
function cargarComisiones() {
  if (!S.comisiones) $('comisionesLista').innerHTML = '<div class="card"><div class="sk" style="height:70px"></div></div>';
  cargar('getComisiones', {}, (k, _c, err) => {
    if (err && !k) { $('comisionesLista').innerHTML = `<div class="card"><div class="empty">Sin conexión (${esc(err.message)})</div></div>`; return; }
    if (!k || !k.comisiones) return;
    S.comisiones = k;
    pintarComisiones();
    pintarAvisoComision();
  }, { persistir: true });
}
function bolsaHtml(nombre, gastado, total, saldo, activa, clase, nota) {
  const pct = total ? Math.min(100, Math.round((gastado / total) * 100)) : 0;
  return `<div class="com-bolsa"><div class="h"><span>${nombre}</span><b class="num">${fmt(gastado)} / ${fmt(total)}</b></div>
    <div class="bar"><i class="${saldo < 0 ? 'bad' : clase}" style="width:${pct}%"></i></div>
    ${activa ? `<div class="s">${saldo < 0 ? `Te pasaste ${fmt(-saldo)}` : `${nota.replace('$', fmt(saldo))}`}</div>` : ''}</div>`;
}
function avisoTransporte(k) {
  if (k.estado !== 'Cerrada' || k.saldoTransporte <= 0) return '';
  return k.transporteDevuelto
    ? `<div class="com-aviso ok">✅ ${fmt(k.saldoTransporte)} de transporte ya devuelto</div>`
    : `<div class="com-aviso"><span>⚠ Debes devolver ${fmt(k.saldoTransporte)}</span><button class="btn-mini" data-act="devolverComision" data-arg="${k.id}">Marcar devuelto</button></div>`;
}
function tarjetaComision(k) {
  const activa = k.estado === 'Activa';
  return `<div class="card com-card" data-act="comision" data-arg="${k.id}">
    <div class="com-head"><div><div class="t">${esc(k.destino)}</div><div class="d">${esc(k.fecha)}${k.fechaCierre ? ' · cerrada el ' + esc(k.fechaCierre) : ''} · ${k.gastos.length} ${k.gastos.length === 1 ? 'gasto' : 'gastos'}</div></div>
      <span class="com-estado${activa ? ' activa' : ''}">${activa ? 'Activa' : 'Cerrada'}</span></div>
    ${k.montoViaticos ? bolsaHtml('Viáticos', k.gastadoViaticos, k.montoViaticos, k.saldoViaticos, activa, 'good', 'Te queda $ · si no lo gastas, es tuyo') : ''}
    ${k.montoTransporte ? bolsaHtml('Transporte', k.gastadoTransporte, k.montoTransporte, k.saldoTransporte, activa, '', 'Disponible $ · lo que sobre se devuelve') : ''}
    ${!activa && k.saldoViaticos > 0 ? `<div class="com-aviso ok">💰 Te quedaron ${fmt(k.saldoViaticos)} de viáticos</div>` : ''}
    ${avisoTransporte(k)}</div>`;
}
function pintarComisiones() {
  const lista = S.comisiones.comisiones;
  $('comisionesLista').innerHTML = lista.length ? lista.map(tarjetaComision).join('')
    : '<div class="card"><div class="empty">Aún no has creado ninguna comisión.</div><button class="btn" data-act="nuevaComision" style="margin-top:12px">Crear comisión</button></div>';
}
function pintarAvisoComision() {
  const k = S.comisiones;
  $('alertaComision').innerHTML = k && k.porDevolver > 0
    ? `<div class="alert bad" data-act="abrirPagina" data-arg="comisiones">${icono('bag')}<span class="grow">Debes devolver ${fmt(k.porDevolver)} de transporte</span>${icono('right')}</div>` : '';
}
function hojaComision(k) {
  abrirHoja(`<h3>${k ? 'Editar comisión' : 'Nueva comisión'}</h3>
    <div class="field"><label>Destino / descripción</label><input type="text" id="cmDestino" placeholder="Ej. Visita cliente Medellín" autocomplete="off" value="${k ? esc(k.destino) : ''}"></div>
    <div class="field"><label>Fecha</label><input type="date" id="cmFecha" value="${k ? k.fechaISO : hoyISO()}"></div>
    <div class="two">
      <div class="field"><label>Viáticos</label><input type="text" id="cmV" data-monto inputmode="numeric" placeholder="0" value="${k ? miles(k.montoViaticos) : ''}"></div>
      <div class="field"><label>Transporte</label><input type="text" id="cmT" data-monto inputmode="numeric" placeholder="0" value="${k ? miles(k.montoTransporte) : ''}"></div>
    </div>
    <button class="btn" id="cmOk">${k ? 'Guardar cambios' : 'Crear'}</button>`, () => {
    if (!k) setTimeout(() => $('cmDestino').focus(), 250);
    $('cmOk').addEventListener('click', async () => {
      const params = { destino: $('cmDestino').value.trim(), fecha: $('cmFecha').value || hoyISO(),
        montoViaticos: soloDigitos($('cmV').value) || '0', montoTransporte: soloDigitos($('cmT').value) || '0' };
      if (!params.destino) { toast('Escribe el destino o descripción.', true); return; }
      if (params.montoViaticos === '0' && params.montoTransporte === '0') { toast('Pon al menos un monto (viáticos o transporte).', true); return; }
      if (k) params.comisionId = k.id;
      if (await escribir($('cmOk'), k ? 'editarComision' : 'crearComision', params)) { cerrarHoja(); refrescar(); }
    });
  });
}
function hojaDetalleComision(id) {
  const k = S.comisiones && S.comisiones.comisiones.find((x) => x.id === id);
  if (!k) return;
  const activa = k.estado === 'Activa';
  const gastos = k.gastos.length ? k.gastos.map((g) => `
    <div class="item" data-g="${g.id}"><div class="avatar"><span class="emo">${g.bolsa === 'Transporte' ? '🚕' : '🍽️'}</span></div>
      <div class="body"><div class="t">${esc(g.descripcion || g.bolsa)}</div><div class="d">${esc(g.fecha)} · ${esc(g.bolsa)}</div></div>
      <div class="amt num">${fmt(g.monto)}</div></div>`).join('') : '<div class="empty">Aún no hay gastos en esta comisión.</div>';
  abrirHoja(`<h3>${esc(k.destino)}</h3>
    <p class="lead">${esc(k.fecha)} · ${activa ? 'Activa' : 'Cerrada'}</p>
    ${activa ? '<button class="btn" id="dcGasto">Agregar gasto</button>' : ''}
    <div class="card menu" style="margin:12px 0">${gastos}</div>
    ${k.gastos.length ? '<p class="hint">Toca un gasto para eliminarlo.</p>' : ''}
    ${activa ? '<button class="btn ghost" id="dcCerrar">Cerrar comisión</button>' : '<button class="btn ghost" id="dcReabrir">Reabrir comisión</button>'}
    ${!activa && k.saldoTransporte > 0 && k.transporteDevuelto ? '<button class="btn ghost" id="dcNoDevuelto">Marcar transporte como no devuelto</button>' : ''}
    <button class="btn ghost" id="dcEditar">Editar destino y montos</button>
    <button class="btn danger" id="dcBorrar">Eliminar comisión</button>`, (h) => {
    if (activa) $('dcGasto').addEventListener('click', () => hojaGasto(null, { comisionId: k.id }));
    h.querySelectorAll('[data-g]').forEach((el) => el.addEventListener('click', async () => {
      const gid = +el.dataset.g;
      if (!(await confirmar('¿Eliminar este gasto?', 'Lo puedes deshacer justo después.', { ok: 'Eliminar', peligro: true }))) return;
      if (await escribir(null, 'eliminarGastoComision', { id: gid })) {
        refrescar();
        toastAccion('Gasto eliminado', 'Deshacer', async () => { if (await escribir(null, 'restaurarGastoComision', { id: gid })) refrescar(); });
      }
    }));
    if (activa) {
      $('dcCerrar').addEventListener('click', async () => {
        const msg = k.saldoTransporte > 0 ? `Te quedarán ${fmt(Math.max(0, k.saldoViaticos))} de viáticos y deberás devolver ${fmt(k.saldoTransporte)} de transporte.`
          : `Te quedarán ${fmt(Math.max(0, k.saldoViaticos))} de viáticos.`;
        if (await confirmar('¿Cerrar esta comisión?', msg, { ok: 'Cerrar' })) {
          if (await escribir(null, 'cerrarComision', { comisionId: k.id })) refrescar();
        }
      });
    } else {
      $('dcReabrir').addEventListener('click', async () => { cerrarHoja(); if (await escribir(null, 'reabrirComision', { comisionId: k.id })) refrescar(); });
      const nd = $('dcNoDevuelto');
      if (nd) nd.addEventListener('click', async () => { cerrarHoja(); if (await escribir(null, 'marcarTransporteDevuelto', { comisionId: k.id, devuelto: false })) refrescar(); });
    }
    $('dcEditar').addEventListener('click', () => hojaComision(k));
    $('dcBorrar').addEventListener('click', async () => {
      if (!(await confirmar('¿Eliminar esta comisión?', 'Se borra con todos sus gastos. Lo puedes deshacer justo después.', { ok: 'Eliminar', peligro: true }))) return;
      if (await escribir(null, 'eliminarComision', { comisionId: k.id })) {
        refrescar();
        toastAccion('Comisión eliminada', 'Deshacer', async () => { if (await escribir(null, 'restaurarComision', { comisionId: k.id })) refrescar(); });
      }
    });
  });
}
async function devolverComision(id) {
  if (await escribir(null, 'marcarTransporteDevuelto', { comisionId: id })) { vibrar(40); lanzarConfeti(); refrescar(); }
}

// ---------------------------------------------------------------- CONFETI Y MASCOTA (de la app de Caro)
function lanzarConfeti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const acento = getComputedStyle(document.body).getPropertyValue('--gold').trim() || '#B061F2';
  const colores = [acento, '#34D399', '#F87171', '#FBBF24', '#60A5FA'];
  for (let i = 0; i < 18; i++) {
    const p = document.createElement('div');
    p.className = 'confeti';
    p.style.left = Math.random() * 100 + 'vw';
    p.style.background = colores[i % colores.length];
    p.style.animationDelay = Math.random() * 0.2 + 's';
    p.style.setProperty('--rot', Math.random() * 360 + 'deg');
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 1700);
  }
}
const mascotaActiva = () => localStorage.getItem('mascota') !== 'no';
function mostrarMascota() {
  // Se asoma 4 s; no sale si la app está en segundo plano, apagada en Ajustes o con una hoja abierta.
  if (document.hidden || !mascotaActiva() || $('sheetWrap').classList.contains('open')) return;
  const el = $('mascota');
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 4000);
}
setInterval(mostrarMascota, 15000);

// ---------------------------------------------------------------- CUENTAS Y TARJETAS (app de Caro)
const TIPOS_CUENTA = { credito: 'Tarjeta de crédito', debito: 'Ahorros / débito', efectivo: 'Efectivo', otra: 'Otra' };
const detalleCuenta = (k) => [k.banco, k.ultimos ? '•••• ' + k.ultimos : ''].filter(Boolean).join(' ');
function cuandoTxt(dias) { return dias === 0 ? 'hoy' : dias === 1 ? 'mañana' : `en ${dias} días`; }
function cargarCuentas() {
  if (!S.cuentas) $('cuentasLista').innerHTML = '<div class="card"><div class="sk" style="height:70px"></div></div>';
  cargar('getCuentas', {}, (k, _c, err) => {
    if (err && !k) { $('cuentasLista').innerHTML = `<div class="card"><div class="empty">Sin conexión (${esc(err.message)})</div></div>`; return; }
    if (!k || !k.cuentas) return;
    S.cuentas = k.cuentas;
    pintarCuentas(); pintarAvisoTarjeta();
  }, { persistir: true });
}
const COLORES_CUENTA = ['#6d28d9', '#be185d', '#b91c1c', '#c2410c', '#a16207', '#15803d', '#0f766e', '#1d4ed8', '#334155', '#111827'];
const COLOR_TIPO = { credito: '#6d28d9', debito: '#0f766e', efectivo: '#15803d', otra: '#334155' };
const colorDe = (k) => k.color || COLOR_TIPO[k.tipo] || '#334155';
/** La cuenta dibujada como una tarjeta: banco, nombre, •••• dígitos y cupo o saldo. */
function tarjetaVisual(k) {
  const credito = k.tipo === 'credito';
  let pie;
  if (credito && k.cupo) {
    const pct = Math.max(0, Math.min(100, Math.round((k.usado / k.cupo) * 100)));
    pie = `<div class="tc-bar"><i class="${pct >= 90 ? 'bad' : pct >= 80 ? 'warn' : ''}" style="width:${pct}%"></i></div>
      <div class="tc-pie"><span>Disponible <b class="num">${fmt(k.disponible)}</b></span><span>de ${fmt(k.cupo)}</span></div>`;
  } else if (credito) pie = `<div class="tc-pie"><span>Deuda <b class="num">${fmt(k.usado)}</b></span></div>`;
  else if (k.principal) pie = `<div class="tc-pie"><span>Su saldo es el "Te queda" de Inicio</span></div>`;
  else if (k.saldo !== null) pie = `<div class="tc-pie"><span>Saldo <b class="num">${fmt(k.saldo)}</b></span></div>`;
  else pie = '';
  return `<div class="tc${k.activa ? '' : ' archivada'}" style="--tc:${colorDe(k)}">
    <div class="tc-top"><span>${esc(k.banco || TIPOS_CUENTA[k.tipo])}</span><span class="tc-tag">${k.activa ? (k.principal ? 'Principal' : credito ? 'Crédito' : TIPOS_CUENTA[k.tipo]) : 'Archivada'}</span></div>
    <div class="tc-nombre">${esc(k.nombre)}</div>
    <div class="tc-num num">${k.ultimos ? '•••• ' + esc(k.ultimos) : '&nbsp;'}</div>
    ${pie}</div>`;
}
function tarjetaCuenta(k) {
  const credito = k.tipo === 'credito';
  const info = credito
    ? [k.aPagar !== null ? `A pagar <b class="num">${fmt(k.aPagar)}</b>` : `Este mes <b class="num">${fmt(k.cargosMes)}</b>`,
       k.proximoPago ? `pago ${esc(k.proximoPagoTxt.slice(0, 5))} (${cuandoTxt(k.diasParaPago)})` : ''].filter(Boolean).join(' · ')
    : `Gastado este mes <b class="num">${fmt(k.cargosMes)}</b>`;
  return `<div class="tc-wrap" data-act="cuenta" data-arg="${k.id}">${tarjetaVisual(k)}<div class="tc-info">${info}</div></div>`;
}
function pintarCuentas() {
  const lista = S.cuentas || [];
  const dinero = lista.filter((k) => k.activa && k.tipo !== 'credito');
  $('cuentasLista').innerHTML = (dinero.length >= 2 ? '<button class="btn ghost" data-act="transferir" style="margin-bottom:12px">Pasar dinero entre cuentas</button>' : '')
    + (lista.length ? lista.map(tarjetaCuenta).join('')
    : '<div class="card"><div class="empty">Agrega tus tarjetas y cuentas para saber con qué pagaste cada gasto.</div><button class="btn" data-act="nuevaCuenta" style="margin-top:12px">Agregar cuenta o tarjeta</button></div>');
}
function pintarAvisoTarjeta() {
  if (S.cuentas && !S.cuentas.length) {
    $('alertaTarjeta').innerHTML = localStorage.getItem('ocultarInvitaCuentas') ? '' : `<div class="card invita">
      <div class="invita-t">${icono('card')}<b>Agrega tus tarjetas</b><button class="x" data-act="ocultarInvitaCuentas" aria-label="Cerrar">×</button></div>
      <p>Controla el cupo de cada tarjeta, tus compras a cuotas y cuánto pagar en cada corte.</p>
      <button class="btn" data-act="nuevaCuenta">Agregar tarjeta o cuenta</button></div>`;
    return;
  }
  const activas = (S.cuentas || []).filter((k) => k.activa && k.tipo === 'credito');
  const prox = activas.filter((k) => k.diasParaPago !== null && k.diasParaPago <= 3 && (k.aPagar === null || k.aPagar > 0))
    .sort((a, b) => a.diasParaPago - b.diasParaPago);
  const alto = activas.filter((k) => k.cupo && k.usado >= k.cupo * 0.8).sort((a, b) => b.usado / b.cupo - a.usado / a.cupo);
  let html = '';
  if (prox.length) {
    const k = prox[0];
    html += `<div class="alert${k.diasParaPago === 0 ? ' bad' : ''}" data-act="cuenta" data-arg="${k.id}">${icono('card')}<span class="grow">Pagas tu ${esc(k.nombre)} ${cuandoTxt(k.diasParaPago)}${k.aPagar ? ': ' + fmt(k.aPagar) : ''}${prox.length > 1 ? ` (+${prox.length - 1})` : ''}</span>${icono('right')}</div>`;
  }
  if (alto.length) {
    const k = alto[0];
    html += `<div class="alert${k.usado >= k.cupo * 0.95 ? ' bad' : ''}" data-act="cuenta" data-arg="${k.id}">${icono('card')}<span class="grow">Tu ${esc(k.nombre)} va en ${Math.round((k.usado / k.cupo) * 100)}% del cupo · quedan ${fmt(Math.max(0, k.disponible))}</span>${icono('right')}</div>`;
  }
  $('alertaTarjeta').innerHTML = html;
}
function hojaFormCuenta(k) {
  let tipo = k ? k.tipo : 'credito';
  abrirHoja(`<h3>${k ? 'Editar cuenta' : 'Nueva cuenta o tarjeta'}</h3>
    <div class="field"><label>Nombre</label><input type="text" id="ctNombre" placeholder="Ej. Visa Bancolombia, Nequi" autocomplete="off" value="${k ? esc(k.nombre) : ''}"></div>
    <div class="two">
      <div class="field"><label>Banco</label><input type="text" id="ctBanco" placeholder="Ej. Bancolombia" autocomplete="off" value="${k ? esc(k.banco || '') : ''}"></div>
      <div class="field"><label>Últimos dígitos</label><input type="text" id="ctUltimos" inputmode="numeric" maxlength="4" placeholder="1234" autocomplete="off" value="${k ? esc(k.ultimos || '') : ''}"></div>
    </div>
    <div class="field"><label>Color</label><div class="swatches" id="ctColores">${COLORES_CUENTA.map((c) => `<button type="button" class="sw${(k ? colorDe(k) : COLOR_TIPO.credito) === c ? ' active' : ''}" data-color="${c}" style="background:${c}" aria-label="Color"></button>`).join('')}</div></div>
    <div class="field"><label>Tipo</label><select id="ctTipo">${Object.entries(TIPOS_CUENTA).map(([v, n]) => `<option value="${v}"${v === tipo ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
    <div id="ctCredito">
      <div class="two">
        <div class="field"><label>Cupo</label><input type="text" id="ctCupo" data-monto inputmode="numeric" placeholder="0" value="${k && k.cupo ? miles(k.cupo) : ''}"></div>
        <div class="field"><label>Ya usado hoy</label><input type="text" id="ctUsado" data-monto inputmode="numeric" placeholder="0" value="${k && k.tipo === 'credito' && k.saldoInicial ? miles(k.saldoInicial) : ''}"></div>
      </div>
      <div class="two">
        <div class="field"><label>Día de corte</label><input type="number" id="ctCorte" min="1" max="31" inputmode="numeric" placeholder="1–31" value="${k && k.diaCorte ? k.diaCorte : ''}"></div>
        <div class="field"><label>Día de pago</label><input type="number" id="ctPago" min="1" max="31" inputmode="numeric" placeholder="1–31" value="${k && k.diaPago ? k.diaPago : ''}"></div>
      </div>
      <p class="hint">"Ya usado hoy" es la deuda que la tarjeta ya tenía antes de registrarla aquí.</p>
    </div>
    <div id="ctDinero">
      <label class="row" style="padding:8px 0"><span>Es mi cuenta principal (su "Te queda" sale grande en Inicio)</span><input type="checkbox" id="ctPpal"${k && k.principal ? ' checked' : ''}></label>
      ${k && k.saldo !== null ? '' : `<div id="ctSaldoBox"><div class="field"><label>Saldo hoy</label><input type="text" id="ctSaldo" data-monto inputmode="numeric" placeholder="0"></div>
      <p class="hint">Lo que dice el banco hoy. Desde ahí la app suma lo que entra y resta lo que pagues con ella. Si se descuadra, usa "Ajustar saldo".</p></div>`}
    </div>
    <button class="btn" id="ctOk">${k ? 'Guardar cambios' : 'Crear'}</button>`, () => {
    const verCredito = () => {
      const cr = $('ctTipo').value === 'credito';
      $('ctCredito').classList.toggle('hidden', !cr); $('ctDinero').classList.toggle('hidden', cr);
      if ($('ctSaldoBox')) $('ctSaldoBox').classList.toggle('hidden', $('ctPpal').checked);
    };
    $('ctPpal').addEventListener('change', verCredito);
    let color = k ? colorDe(k) : COLOR_TIPO.credito, colorElegido = !!(k && k.color);
    const pintarColores = () => $('ctColores').querySelectorAll('[data-color]').forEach((b) => b.classList.toggle('active', b.dataset.color === color));
    $('ctColores').addEventListener('click', (e) => {
      const b = e.target.closest('[data-color]'); if (!b) return;
      color = b.dataset.color; colorElegido = true; vibrar(8); pintarColores();
    });
    // Sin color elegido, el color sigue al tipo.
    $('ctTipo').addEventListener('change', () => { if (!colorElegido) { color = COLOR_TIPO[$('ctTipo').value]; pintarColores(); } });
    verCredito();
    $('ctTipo').addEventListener('change', verCredito);
    if (!k) setTimeout(() => $('ctNombre').focus(), 250);
    $('ctOk').addEventListener('click', async () => {
      const params = { id: k ? k.id : undefined, nombre: $('ctNombre').value.trim(), tipo: $('ctTipo').value,
        banco: $('ctBanco').value.trim(), ultimos: $('ctUltimos').value.trim(), color: colorElegido || !k ? color : '',
        cupo: soloDigitos($('ctCupo').value), diaCorte: $('ctCorte').value, diaPago: $('ctPago').value, principal: $('ctPpal').checked };
      const cr = params.tipo === 'credito';
      params.saldoInicial = cr ? soloDigitos($('ctUsado').value) : $('ctSaldo') ? soloDigitos($('ctSaldo').value) : '';
      if (!params.nombre) { toast('Escribe un nombre.', true); return; }
      if (await escribir($('ctOk'), 'guardarCuenta', params)) { cerrarHoja(); refrescar(); }
    });
  });
}
async function hojaCuenta(id) {
  const base = (S.cuentas || []).find((x) => x.id === id);
  if (!base) return;
  abrirHoja(`<h3>${esc(base.nombre)}</h3><div class="sk" style="height:120px"></div>`);
  let t;
  try { t = await api('getTarjeta', { id }); } catch (e) { toast('Sin conexión: ' + e.message, true); cerrarHoja(); return; }
  if (!t || t.error || t.ok === false || !t.cuenta) { toast((t && (t.error || t.mensaje)) || 'No se pudo cargar.', true); cerrarHoja(); return; }
  const k = t.cuenta, credito = k.tipo === 'credito';
  const pendientes = t.compras.filter((x) => !x.terminada);
  const compras = pendientes.length ? pendientes.map((x) => `
    <div class="item" data-compra="${x.id}"><div class="avatar">${avatarCat(x.categoria)}</div>
      <div class="body"><div class="t">${esc(x.descripcion || x.categoria)}<span class="tag gold">${x.cobradas}/${x.cuotas}</span></div>
      <div class="d">${fmt(x.valorCuota)} por mes · próxima ${esc(x.proxima.slice(0, 5))}</div></div>
      <div class="amt num">${fmt(x.falta)}</div></div>`).join('') : '<div class="empty">Sin cuotas pendientes.</div>';
  const pagos = t.pagos.length ? t.pagos.map((x) => `
    <div class="item" data-pago="${x.id}"><div class="avatar">${icono('check')}</div>
      <div class="body"><div class="t">Pago${x.origen ? ' desde ' + esc(x.origen) : ''}${x.nota ? ' · ' + esc(x.nota) : ''}</div><div class="d">${esc(x.fecha)}</div></div>
      <div class="amt num pos">${fmt(x.monto)}</div></div>`).join('') : '<div class="empty">Aún no hay pagos registrados.</div>';
  const movs = t.movimientosMes.length ? t.movimientosMes.map((g) => `
    <div class="item"><div class="avatar">${avatarCat(g.categoria)}</div>
      <div class="body"><div class="t">${esc(g.descripcion || g.categoria)}${g.cuota ? `<span class="tag gold">${g.cuota}/${g.cuotas}</span>` : ''}</div><div class="d">${esc(g.fecha)} · ${esc(g.categoria)}</div></div>
      <div class="amt num">${fmt(g.monto)}</div></div>`).join('') : '<div class="empty">Nada este mes.</div>';
  const MESES_C = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const maxMes = Math.max(1, ...t.cuotasPorMes.map((x) => x.total));
  const lineaCuotas = t.cuotasPorMes.length ? `<div class="card-title" style="margin-top:16px"><h2>Cuotas que vienen</h2></div>
    <div class="card" style="margin:0 0 6px">${t.cuotasPorMes.map((x) => `<div class="hbar"><span>${MESES_C[Number(x.mes.slice(5)) - 1]}${x.mes.slice(0, 4) !== hoyISO().slice(0, 4) ? ' ' + x.mes.slice(2, 4) : ''}</span>
      <div class="bar"><i style="width:${Math.round((x.total / maxMes) * 100)}%"></i></div><b class="num">${fmt(x.total)}</b></div>`).join('')}
    <p class="hint" style="margin:8px 0 0">Lo que ya tienes comprometido en cuotas cada mes.</p></div>` : '';
  const porCat = {};
  t.movimientosMes.filter((g) => g.monto > 0).forEach((g) => { porCat[g.categoria] = (porCat[g.categoria] || 0) + g.monto; });
  const cats = Object.entries(porCat).sort((a, b) => b[1] - a[1]);
  const totalCat = cats.reduce((s, x) => s + x[1], 0);
  const resumenCat = cats.length > 1 ? `<div class="card-title" style="margin-top:16px"><h2>En qué se fue este mes</h2></div>
    <div class="card" style="margin:0 0 6px">${cats.slice(0, 5).map(([n, v]) => `<div class="hbar"><span>${esc(n)}</span>
      <div class="bar"><i style="width:${Math.round((v / totalCat) * 100)}%"></i></div><b class="num">${Math.round((v / totalCat) * 100)}%</b></div>`).join('')}</div>` : '';
  abrirHoja(`<div style="margin:4px 0 14px">${tarjetaVisual(k)}</div>
    ${k.principal ? `<p class="hint" style="margin:0 0 12px">Es tu cuenta principal: su saldo es el "Te queda" de Inicio. Lo que pagues con ella o sin decir cuenta lo baja; lo que pagues con tarjeta solo gasta cupo hasta que pagues la tarjeta.</p>` : ''}
    ${!credito && k.saldo !== null ? `<div class="card" style="margin:0 0 12px">
      <div class="row"><span>Saldo</span><b class="num ${k.saldo < 0 ? 'neg' : ''}" style="font-size:20px">${fmt(k.saldo)}</b></div>
      <div class="row"><span>Gastado este mes</span><b class="num">${fmt(k.cargosMes)}</b></div>
      <p class="hint" style="margin:6px 0 0">Calculado desde el ${esc(k.saldoDesde)}${k.principal ? ' · también cuenta lo que no dice con qué se pagó' : ''}.</p>
    </div>
    <div class="btn-row"><button class="btn ghost" id="tjAjustar">Ajustar saldo</button><button class="btn ghost" id="tjTransf">Pasar dinero</button></div>
    ${t.transferencias.length ? `<div class="card-title" style="margin-top:16px"><h2>Transferencias</h2></div><div class="card menu" style="margin:0 0 6px">${t.transferencias.map((x) => `
      <div class="item" data-transf="${x.id}"><div class="avatar">${icono(x.entra ? 'left' : 'right')}</div>
        <div class="body"><div class="t">${x.entra ? 'De ' + esc(x.origen) : 'A ' + esc(x.destino)}${x.nota ? ' · ' + esc(x.nota) : ''}</div><div class="d">${esc(x.fecha)}</div></div>
        <div class="amt num ${x.entra ? 'pos' : ''}">${x.entra ? '+' : '−'}${fmt(x.monto)}</div></div>`).join('')}</div><p class="hint">Toca una para eliminarla.</p>` : ''}
    ${t.pagos.length ? `<div class="card-title" style="margin-top:10px"><h2>Pagos de tarjeta</h2></div><div class="card menu" style="margin:0 0 6px">${t.pagos.map((x) => `
      <div class="item"><div class="avatar">${icono('card')}</div><div class="body"><div class="t">A ${esc(x.tarjeta)}</div><div class="d">${esc(x.fecha)}</div></div>
        <div class="amt num">−${fmt(x.monto)}</div></div>`).join('')}</div>` : ''}` : ''}
    ${credito ? `<div class="card" style="margin:0 0 12px">
      ${k.cupo ? `<div class="row"><span>Cupo</span><b class="num">${fmt(k.cupo)}</b></div>` : ''}
      <div class="row"><span>Usado</span><b class="num">${fmt(k.usado)}</b></div>
      ${k.cupo ? `<div class="row"><span>Disponible</span><b class="num ${k.disponible < 0 ? 'neg' : 'pos'}">${fmt(k.disponible)}</b></div>` : ''}
      ${k.aPagar !== null ? `<div class="row"><span>A pagar del corte ${esc(k.ultimoCorteTxt.slice(0, 5))}</span><b class="num" style="font-size:18px">${fmt(k.aPagar)}</b></div>
      ${k.facturado !== k.aPagar ? `<div class="row"><span>Facturado en ese corte</span><b class="num">${fmt(k.facturado)}</b></div>` : ''}
      <div class="row"><span>Desde el corte (va al próximo)</span><b class="num">${fmt(k.enCurso)}</b></div>` : `<div class="row"><span>Cargos de este mes</span><b class="num">${fmt(k.cargosMes)}</b></div>`}
      ${k.proximoCorte ? `<div class="row"><span>Próximo corte</span><b>${esc(k.proximoCorteTxt)}</b></div>` : ''}
      ${k.proximoPago ? `<div class="row"><span>Próximo pago</span><b>${esc(k.proximoPagoTxt)} (${cuandoTxt(k.diasParaPago)})</b></div>` : ''}
    </div>
    <button class="btn" id="tjPagar">Registrar pago</button>
    ${lineaCuotas}
    <div class="card-title" style="margin-top:16px"><h2>Cuotas pendientes</h2></div><div class="card menu" style="margin:0 0 6px">${compras}</div>
    ${pendientes.length ? '<p class="hint">Toca una compra para quitar sus cuotas futuras o borrarla.</p>' : ''}
    <div class="card-title" style="margin-top:10px"><h2>Pagos</h2></div><div class="card menu" style="margin:0 0 6px">${pagos}</div>
    ${t.pagos.length ? '<p class="hint">Toca un pago para eliminarlo.</p>' : ''}` : k.saldo !== null ? '' : `<div class="card" style="margin:0 0 12px"><div class="row"><span>Gastado este mes</span><b class="num">${fmt(k.cargosMes)}</b></div></div>`}
    ${resumenCat}
    <div class="card-title" style="margin-top:10px"><h2>Este mes</h2></div><div class="card menu" style="margin:0 0 12px">${movs}</div>
    <button class="btn ghost" id="tjEditar">Editar</button>
    <button class="btn ${k.activa ? 'danger' : 'ghost'}" id="tjArchivar">${k.activa ? 'Archivar' : 'Volver a activar'}</button>`, (h) => {
    if (credito) {
      $('tjPagar').addEventListener('click', () => hojaPagoTarjeta(k));
      h.querySelectorAll('[data-compra]').forEach((el) => el.addEventListener('click', () => hojaCompraCuotas(k, t.compras.find((x) => x.id === +el.dataset.compra))));
      h.querySelectorAll('[data-pago]').forEach((el) => el.addEventListener('click', async () => {
        const pid = +el.dataset.pago;
        if (!(await confirmar('¿Eliminar este pago?', 'La deuda de la tarjeta vuelve a subir.', { ok: 'Eliminar', peligro: true }))) return;
        if (await escribir(null, 'eliminarPagoTarjeta', { id: pid })) {
          refrescar();
          toastAccion('Pago eliminado', 'Deshacer', async () => { if (await escribir(null, 'restaurarPagoTarjeta', { id: pid })) refrescar(); });
        }
      }));
    }
    if (!credito && k.saldo !== null) {
      $('tjAjustar').addEventListener('click', () => hojaAjustarSaldo(k));
      $('tjTransf').addEventListener('click', () => hojaTransferir(k));
      h.querySelectorAll('[data-transf]').forEach((el) => el.addEventListener('click', async () => {
        const tid = +el.dataset.transf;
        if (!(await confirmar('¿Eliminar esta transferencia?', 'Los saldos de las dos cuentas vuelven a como estaban.', { ok: 'Eliminar', peligro: true }))) return;
        if (await escribir(null, 'eliminarTransferencia', { id: tid })) {
          refrescar();
          toastAccion('Transferencia eliminada', 'Deshacer', async () => { if (await escribir(null, 'restaurarTransferencia', { id: tid })) refrescar(); });
        }
      }));
    }
    $('tjEditar').addEventListener('click', () => hojaFormCuenta(k));
    $('tjArchivar').addEventListener('click', async () => {
      if (k.activa && !(await confirmar('¿Archivar esta cuenta?', 'Deja de salir al registrar gastos. Sus gastos y cuotas se conservan.', { ok: 'Archivar', peligro: true }))) return;
      cerrarHoja();
      if (await escribir(null, 'archivarCuenta', { id: k.id, activa: !k.activa })) refrescar();
    });
  });
}
function hojaPagoTarjeta(k) {
  abrirHoja(`<h3>Pago a ${esc(k.nombre)}</h3>
    <div class="amount"><span>$</span><input id="ptMonto" data-monto inputmode="numeric" placeholder="0" value="${(k.aPagar ?? k.cargosMes) > 0 ? miles(k.aPagar ?? k.cargosMes) : ''}"></div>
    ${k.aPagar !== null ? `<p class="hint" style="text-align:center;margin-top:-6px">Sugerido: lo del corte ${esc(k.ultimoCorteTxt.slice(0, 5))}. Deuda total ${fmt(k.usado)}.</p>` : ''}
    ${selectorDinero('ptOrigen', 'Sale de', (cuentasDinero().find((x) => x.principal) || {}).id)}
    <div class="field"><label>Fecha</label><input type="date" id="ptFecha" value="${hoyISO()}"></div>
    <div class="field"><label>Nota</label><input type="text" id="ptNota" placeholder="Opcional" autocomplete="off"></div>
    <p class="hint">El pago libera cupo y baja el saldo de la cuenta de donde sale (si es la principal, baja tu "Te queda").</p>
    <button class="btn" id="ptOk">Registrar pago</button>`, () => {
    $('ptOk').addEventListener('click', async () => {
      const monto = soloDigitos($('ptMonto').value);
      if (!Number(monto)) { toast('Escribe el monto.', true); return; }
      if (await escribir($('ptOk'), 'registrarPagoTarjeta', { cuentaId: k.id, monto, fecha: $('ptFecha').value, nota: $('ptNota').value.trim(), origenId: valorDinero('ptOrigen') })) {
        vibrar(40); cerrarHoja(); lanzarConfeti(); refrescar();
      }
    });
  });
}
function hojaCompraCuotas(k, x) {
  if (!x) return;
  abrirHoja(`<h3>${esc(x.descripcion || x.categoria)}</h3>
    <p class="lead">${esc(x.fecha)} · ${fmt(x.montoTotal)} a ${x.cuotas} cuotas de ${fmt(x.valorCuota)}</p>
    <div class="card" style="margin:0 0 12px">
      <div class="row"><span>Cuotas cobradas</span><b>${x.cobradas} de ${x.cuotas}</b></div>
      <div class="row"><span>Falta por cobrar</span><b class="num">${fmt(x.falta)}</b></div>
    </div>
    <button class="btn ghost" id="ccFuturas">Ya la pagué completa: quitar cuotas futuras</button>
    <button class="btn danger" id="ccBorrar">Eliminar la compra (fue un error)</button>`, () => {
    const quitar = async (todas) => {
      const titulo = todas ? '¿Eliminar la compra?' : '¿Quitar las cuotas futuras?';
      const texto = todas ? 'Se borran todas sus cuotas, también las de meses pasados.' : 'Las cuotas ya cobradas se quedan; las que faltan dejan de contar.';
      if (!(await confirmar(titulo, texto, { ok: todas ? 'Eliminar' : 'Quitar', peligro: true }))) return;
      const r = await escribir(null, 'eliminarCompraCuotas', { id: x.id, todas });
      if (r) {
        refrescar();
        toastAccion(r.mensaje || 'Listo', 'Deshacer', async () => { if (await escribir(null, 'restaurarCompraCuotas', { id: x.id, marca: r.marca })) refrescar(); });
      }
    };
    $('ccFuturas').addEventListener('click', () => quitar(false));
    $('ccBorrar').addEventListener('click', () => quitar(true));
  });
}

// ---------------------------------------------------------------- saldos por cuenta (app de Caro)
const cuentasDinero = () => (S.cuentas || []).filter((k) => k.activa && k.tipo !== 'credito');
/** Select de cuentas de dinero; no se muestra si no hay ninguna. */
function selectorDinero(id, etiqueta, elegida) {
  const ctas = cuentasDinero();
  if (!ctas.length) return '';
  // Vacío = la cuenta principal (el "Te queda" de Inicio), exista o no como cuenta registrada.
  const hayPpal = ctas.some((k) => k.principal);
  return `<div class="field"><label>${esc(etiqueta)}</label><select id="${id}">${hayPpal ? '' : `<option value=""${elegida ? '' : ' selected'}>Cuenta principal</option>`}${ctas.map((k) => `<option value="${k.id}"${k.id === elegida ? ' selected' : ''}>${esc(k.nombre)}${k.principal ? ' (principal)' : ''}</option>`).join('')}</select></div>`;
}
const valorDinero = (id) => ($(id) ? $(id).value : undefined);

function hojaAjustarSaldo(k) {
  abrirHoja(`<h3>Ajustar saldo de ${esc(k.nombre)}</h3>
    <p class="lead">Escribe lo que dice el banco ahora. La app sigue contando desde aquí.</p>
    <div class="amount"><span>$</span><input id="ajMonto" data-monto inputmode="numeric" placeholder="0" value="${miles(Math.max(0, k.saldo))}"></div>
    <button class="btn" id="ajOk">Guardar saldo</button>`, () => {
    $('ajOk').addEventListener('click', async () => {
      const saldo = soloDigitos($('ajMonto').value);
      if (saldo === '') { toast('Escribe el saldo.', true); return; }
      const r = await escribir($('ajOk'), 'ajustarSaldo', { id: k.id, saldo });
      if (r) {
        cerrarHoja(); refrescar();
        toastAccion('Saldo ajustado', 'Deshacer', async () => {
          if (await escribir(null, 'restaurarSaldoCuenta', { id: k.id, ...r.previo })) refrescar();
        });
      }
    });
  });
}

function hojaTransferir(desde) {
  const ctas = cuentasDinero();
  if (ctas.length < 2) { toast('Necesitas al menos dos cuentas que no sean de crédito.', true); return; }
  const origen = desde ? desde.id : (ctas.find((k) => k.principal) || ctas[0]).id;
  const destino = (ctas.find((k) => k.id !== origen) || {}).id;
  const opciones = (sel) => ctas.map((k) => `<option value="${k.id}"${k.id === sel ? ' selected' : ''}>${esc(k.nombre)}</option>`).join('');
  abrirHoja(`<h3>Pasar dinero</h3>
    <div class="amount"><span>$</span><input id="trMonto" data-monto inputmode="numeric" placeholder="0"></div>
    <div class="two">
      <div class="field"><label>Sale de</label><select id="trO">${opciones(origen)}</select></div>
      <div class="field"><label>Llega a</label><select id="trD">${opciones(destino)}</select></div>
    </div>
    <div class="field"><label>Fecha</label><input type="date" id="trF" value="${hoyISO()}"></div>
    <div class="field"><label>Nota</label><input type="text" id="trN" placeholder="Opcional" autocomplete="off"></div>
    <p class="hint">No es gasto ni ingreso: solo mueve el saldo entre tus cuentas.</p>
    <button class="btn" id="trOk">Pasar</button>`, () => {
    setTimeout(() => $('trMonto').focus(), 250);
    $('trOk').addEventListener('click', async () => {
      const monto = soloDigitos($('trMonto').value);
      if (!Number(monto)) { toast('Escribe el monto.', true); return; }
      if (await escribir($('trOk'), 'transferir', { origenId: $('trO').value, destinoId: $('trD').value, monto, fecha: $('trF').value, nota: $('trN').value.trim() })) {
        vibrar(30); cerrarHoja(); refrescar();
      }
    });
  });
}
