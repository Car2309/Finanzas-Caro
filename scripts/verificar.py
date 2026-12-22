"""Prueba la API contra los datos importados y compara con la hoja.

Uso:  python -I scripts/verificar.py [URL]          (por defecto http://127.0.0.1:8787/api)
      python -I scripts/verificar.py URL --solo-lectura   (no ejecuta acciones que escriben)
Lee la llave de .dev.vars (local) o de la variable de entorno API_KEY, y los valores
esperados de seed/esperado.json (generado por importar_xlsx.py).
OJO: sin --solo-lectura modifica la base (pensado para la D1 local).
"""
import sys, os, json, urllib.request
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
args = [a for a in sys.argv[1:] if not a.startswith('--')]
URL = args[0] if args else 'http://127.0.0.1:8787/api'
if not URL.rstrip('/').endswith('/api'):
    URL = URL.rstrip('/') + '/api'
# Cloudflare bloquea el User-Agent por defecto de urllib (403)
_op = urllib.request.build_opener(); _op.addheaders = [('User-Agent', 'verificar-finanzas/1.0')]
urllib.request.install_opener(_op)
SOLO_LECTURA = '--solo-lectura' in sys.argv
FEBRERO = '--febrero' in sys.argv   # correr con wrangler dev --var HOY_FORZADO:2027-02-10

KEY = os.environ.get('API_KEY')
if not KEY and '--pedir-llave' in sys.argv:
    import getpass
    KEY = getpass.getpass('Llave API (no se muestra): ').strip()
if not KEY and Path('.dev.vars').exists():
    for linea in Path('.dev.vars').read_text(encoding='utf-8').splitlines():
        if linea.startswith('API_KEY='):
            KEY = linea.split('=', 1)[1].strip()
ESP = json.loads(Path('seed/esperado.json').read_text(encoding='utf-8'))
ING = ESP['hoja']['Dic']['ingreso']  # ingreso de dic según la hoja (no se escribe aquí: el repo es público)
MESES = ['Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
MESES_VENTANA = MESES + ['Ene', 'Feb']  # + 2 meses futuros
CAT_VAR = 'Tecnología'      # categoría variable sin fijos que existe en la hoja de Caro
N_PLANTILLAS = len(ESP['totales']['plantillas'])
def iso_de(ddmmyyyy):
    d, m, a = ddmmyyyy.split('/'); return f'{a}-{m}-{d}'

fallas = []
def check(cond, msg):
    print(('  OK  ' if cond else '  FALLA ') + msg)
    if not cond:
        fallas.append(msg)

def api(action, params=None, key=None):
    body = json.dumps({'key': KEY if key is None else key, 'action': action, 'params': params or {}}).encode()
    req = urllib.request.Request(URL, data=body, headers={'Content-Type': 'text/plain;charset=utf-8'}, method='POST')
    import time
    for intento in (1, 2):
        t0 = time.time()
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                out = json.loads(r.read().decode())
            if time.time() - t0 > 3:
                print(f"  (lento: {action} tardó {time.time()-t0:.1f}s)")
            return out
        except TimeoutError:
            print(f"  (timeout en {action}, intento {intento})")
            if intento == 2:
                raise

def peso(n):
    return f"{n:,.0f}".replace(',', '.')

def sin_id(d):
    return {k: v for k, v in d.items() if k != 'id'}

if FEBRERO:
    exec(open('scripts/verificar_febrero.py', encoding='utf-8').read()); sys.exit(1 if fallas else 0)

print('== Básicos')
with urllib.request.urlopen(URL, timeout=20) as r:
    check(json.loads(r.read().decode()).get('ok') is True, 'GET /api responde ok')
check(api('getCategorias', key='mala') == {'ok': False, 'mensaje': 'Llave inválida.'}, 'llave mala -> "Llave inválida."')
check(api('noExiste') == {'ok': False, 'mensaje': 'Acción no reconocida: noExiste'}, 'acción desconocida')
m = api('getMesesDisponibles')
check(m['meses'] == MESES_VENTANA and m['actual'] == 5, f"getMesesDisponibles = {m['meses']} actual={m['actual']}")

print('\n== Resumen por mes (API vs hoja vs esperado con fechas corregidas)')
campos = ['ingreso', 'ahorro', 'retiro', 'planeado', 'gastoReal', 'restante']
for abr in MESES:
    r = api('getResumenMes', {'mesAbr': abr})
    esp, hoja = ESP['corregido'][abr], ESP['hoja'][abr]
    iguales = all(r[c] == esp[c] for c in campos)
    check(iguales, f"{abr}: gastoReal API {peso(r['gastoReal'])} | esperado {peso(esp['gastoReal'])} | hoja {peso(hoja['gastoReal'])}"
                   f"  (restante API {peso(r['restante'])}, hoja {peso(hoja['restante'])})")
    # categorías: top 5 + Otros
    porcat = sorted(esp['porCategoria'].items(), key=lambda kv: -kv[1])
    top = [{'nombre': k, 'valor': v} for k, v in porcat[:5]]
    resto = sum(v for _, v in porcat[5:])
    if resto > 0:
        top.append({'nombre': 'Otros', 'valor': resto})
    check(sorted(x['valor'] for x in r['categorias']) == sorted(x['valor'] for x in top)
          and sum(x['valor'] for x in r['categorias']) == sum(x['valor'] for x in top),
          f"{abr}: gráfica de categorías ({len(r['categorias'])} porciones)")

suma6 = sum(api('getResumenMes', {'mesAbr': a})['gastoReal'] for a in MESES)
fuera = ESP['totales']['sumaRegistro'] - suma6
check(True, f"Suma Jul..Dic API = {peso(suma6)}; Registro completo = {peso(ESP['totales']['sumaRegistro'])}; hoja Resumen TOTAL = {peso(ESP['totales']['gastoReal6mHoja'])}")

print('\n== Otras lecturas')
cats = api('getCategorias')
check(len(cats) == ESP['totales']['categoriasActivas'] and all(set(c) == {'nombre', 'tipo'} for c in cats),
      f"getCategorias: {len(cats)} activas, forma {{nombre, tipo}}")
ult = api('getUltimosGastos', {'n': 3})
check(len(ult) == 3 and set(ult[0]) == {'fila', 'fecha', 'fechaISO', 'categoria', 'descripcion', 'monto', 'id'} and ult[0]['fecha'][2] == '/',
      f"getUltimosGastos(3): primero = {ult[0]}")
tot_items = tot_pag = 0
for abr in MESES:
    f = api('getFijosEstado', {'mesAbr': abr})
    tot_items += f['total']; tot_pag += f['pagados']
check(tot_items == ESP['totales']['fijos'] and tot_pag == ESP['totales']['fijosPagados'],
      f"getFijosEstado Jul..Dic: {tot_items} fijos, {tot_pag} pagados (hoja: {ESP['totales']['fijos']}, {ESP['totales']['fijosPagados']})")
f = api('getFijosEstado', {'mesAbr': 'Jul'})
check(set(f['items'][0]) == {'fila', 'categoria', 'parte', 'montoPlaneado', 'pagado', 'montoPagado', 'fechaPago', 'diaPago'},
      f"forma de un fijo: {f['items'][0]}")
a = api('getAhorroResumen')
check(a['saldoActual'] == ESP['totales']['ahorroSaldoHoja'] and [x['mes'] for x in a['meses']] == MESES,
      f"getAhorroResumen: saldoActual {peso(a['saldoActual'])} (hoja {peso(ESP['totales']['ahorroSaldoHoja'])}), meses {[x['mes'] for x in a['meses']]}")

print('\n== Comisiones (app de Caro)')
k = api('getComisiones')
check(len(k['comisiones']) == ESP['totales']['comisiones'] and sum(len(x['gastos']) for x in k['comisiones']) == ESP['totales']['gastosComision'],
      f"getComisiones: {len(k['comisiones'])} comisiones, {sum(len(x['gastos']) for x in k['comisiones'])} gastos")
for x in k['comisiones']:
    e = ESP['comisiones'][str(x['id'])]
    check(all(x[c] == e[c] for c in ('montoViaticos', 'montoTransporte', 'estado', 'gastadoViaticos', 'gastadoTransporte')),
          f"comisión {x['id']} ({x['destino']}): viáticos {peso(x['gastadoViaticos'])}/{peso(x['montoViaticos'])}, transporte {peso(x['gastadoTransporte'])}/{peso(x['montoTransporte'])}")
k0 = k
check(isinstance(api('getRacha').get('dias'), int), 'getRacha devuelve días')

if SOLO_LECTURA:
    print(f"\n{len(fallas)} falla(s)."); sys.exit(1 if fallas else 0)

print('\n== Escrituras compatibles con Apps Script (modifican la base)')
dic0 = api('getResumenMes', {'mesAbr': 'Dic'})['gastoReal']
r = api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': '12345', 'fecha': '2026-12-01', 'descripcion': 'prueba'}})
check(r['ok'] and r['mensaje'] == 'Gasto guardado ✅' and isinstance(r.get('id'), int), f"registrarGasto -> {r}")
id_prueba = r['id']
check({k: v for k, v in api('getUltimosGastos', {'n': 1})[0].items() if k not in ('id', 'fila')} == {'fecha': '01/12/2026', 'fechaISO': '2026-12-01', 'categoria': CAT_VAR, 'descripcion': 'prueba', 'monto': 12345},
      'el gasto queda con fecha 01/12/2026 (sin desfase de día)')
r = api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 345, 'tipo': 'reembolso', 'fecha': '2026-12-01'}})
check(r['mensaje'] == 'Reembolso registrado ✅' and api('getUltimosGastos', {'n': 1})[0]['monto'] == -345, 'reembolso se guarda negativo')
check(api('getResumenMes', {'mesAbr': 'Dic'})['gastoReal'] == dic0 + 12000, 'gastoReal de Dic sube 12.000')
check(api('registrarGasto', {'datos': {'categoria': 'NoExiste', 'monto': 1}})['ok'] is False, 'categoría inexistente rechazada')
check(api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': -5}})['mensaje'] == 'El monto no es válido.', 'monto negativo rechazado')
check(api('crearCategoria', {'nombre': CAT_VAR.lower(), 'tipo': 'Variable'})['mensaje'] == 'Ya existe una categoría con ese nombre.', 'categoría duplicada (sin importar mayúsculas)')
r = api('crearCategoria', {'nombre': 'Mascotas', 'tipo': 'Fijo', 'montoInicial': 90000})
check(r.get('ok') and any(c['nombre'] == 'Mascotas' for c in api('getCategorias')), f"crearCategoria -> {r['mensaje']}")

fd = api('getFijosEstado', {'mesAbr': 'Dic'})
pend = next(i for i in fd['items'] if not i['pagado'])
r = api('marcarFijoPagado', {'fila': pend['fila'], 'monto': pend['montoPlaneado'], 'fechaStr': '2026-12-14'})
check(r == {'ok': True, 'mensaje': 'Marcado como pagado ✅'}, f"marcarFijoPagado {pend['categoria']} {pend['parte']}")
it = next(i for i in api('getFijosEstado', {'mesAbr': 'Dic'})['items'] if i['fila'] == pend['fila'])
check(it['pagado'] and it['fechaPago'] == '14/12/2026', f"queda pagado con fecha {it['fechaPago']}")
check(api('getResumenMes', {'mesAbr': 'Dic'})['gastoReal'] == dic0 + 12000 + pend['montoPlaneado'], 'el pago suma al gasto real')
api('marcarFijoPagado', {'fila': pend['fila'], 'monto': 1})
check(api('getResumenMes', {'mesAbr': 'Dic'})['gastoReal'] == dic0 + 12000 + pend['montoPlaneado'], 'doble toque no duplica el gasto')
check(api('desmarcarFijoPagado', {'fila': pend['fila']}) == {'ok': True, 'mensaje': 'Se deshizo el pago.'}, 'desmarcarFijoPagado')
check(api('getResumenMes', {'mesAbr': 'Dic'})['gastoReal'] == dic0 + 12000, 'desmarcar borra SOLO su gasto')

fj = api('getFijosEstado', {'mesAbr': 'Nov'})
sp = next(i for i in fj['items'] if i['pagado'])
nov0 = api('getResumenMes', {'mesAbr': 'Nov'})['gastoReal']
api('desmarcarFijoPagado', {'fila': sp['fila']})
check(api('getResumenMes', {'mesAbr': 'Nov'})['gastoReal'] == nov0 - sp['montoPagado'],
      f"desmarcar {sp['categoria']} Nov resta {peso(sp['montoPagado'])} y solo su gasto")
api('marcarFijoPagado', {'fila': sp['fila'], 'monto': sp['montoPagado'], 'fechaStr': iso_de(sp['fechaPago'])})
check(api('getResumenMes', {'mesAbr': 'Nov'})['gastoReal'] == nov0, 'volver a marcarlo deja Nov igual')

check(api('actualizarDiaPago', {'categoria': 'Mercado', 'dia': 40})['mensaje'] == 'Escribe un día entre 1 y 31.', 'día de pago inválido')
check(api('actualizarDiaPago', {'categoria': 'Mercado', 'dia': '3'})['ok'], 'actualizarDiaPago (va a la plantilla)')
check(next(i for i in api('getFijosEstado', {'mesAbr': 'Dic'})['items'] if i['categoria'] == 'Mercado')['diaPago'] == 3, 'diaPago 3 visible en la checklist')
check(api('actualizarDiaPago', {'categoria': CAT_VAR, 'dia': 3})['ok'] is False, 'día de pago en categoría sin fijo -> error claro')
dic_ah = api('getAhorroResumen')['meses'][-1]
check(api('actualizarAhorroMes', {'fila': dic_ah['fila'], 'aportado': 3000000, 'retiro': 100000, 'nota': 'prueba'})['ok'], 'actualizarAhorroMes')
check(api('getAhorroResumen')['saldoActual'] == ESP['totales']['ahorroSaldoHoja'] - dic_ah['aportado'] + dic_ah['retiro'] + 3000000 - 100000, 'saldo de ahorro se recalcula')
check(api('getResumenMes', {'mesAbr': 'Dic'})['restante'] == ING - 3000000 + 100000 - (dic0 + 12000), 'restante usa el ahorro y retiro nuevos')

print('\n== Fijos generados desde plantillas (enero 2027)')
ene = api('getFijosEstado', {'mesAbr': '2027-01'})
cats_ene = [i['categoria'] for i in ene['items']]
check(ene['total'] == N_PLANTILLAS and ene['pagados'] == 0 and cats_ene.count('Mercado') == 1,
      f"enero: {ene['total']} fijos sin pagar (uno por plantilla), Mercado en 1 parte")
check(api('getFijosEstado', {'mesAbr': '2027-01'})['total'] == N_PLANTILLAS, 'volver a pedir enero no duplica')
uno = next(i for i in ene['items'] if i['categoria'] != 'Mercado')
check(api('eliminarFijoEstado', {'fila': uno['fila'], 'aplicarATodos': False})['mensaje'] == 'Fijo eliminado de ese mes ✅', f"quitar {uno['categoria']} solo de enero")
check(not any(i['categoria'] == uno['categoria'] for i in api('getFijosEstado', {'mesAbr': '2027-01'})['items']), f"{uno['categoria']} no se vuelve a generar en enero")
otro = next(i for i in ene['items'] if i['categoria'] not in ('Mercado', uno['categoria']))
r = api('eliminarFijoEstado', {'fila': otro['fila'], 'aplicarATodos': True})
check(r['ok'] and not any(i['categoria'] == otro['categoria'] for i in api('getFijosEstado', {'mesAbr': '2027-01'})['items'])
      and any(i['categoria'] == otro['categoria'] for i in api('getFijosEstado', {'mesAbr': 'Dic'})['items']),
      f"quitar {otro['categoria']} de aquí en adelante: sale de enero, diciembre queda como historial")
r = api('agregarFijoEstado', {'categoria': 'Mascotas', 'monto': 90000, 'aplicarATodos': True, 'mesUnico': 'Dic'})
check(r['ok'] and r['mensaje'].startswith('Fijo agregado a ')
      and any(i['categoria'] == 'Mascotas' for i in api('getFijosEstado', {'mesAbr': '2027-01'})['items']), f"agregar Mascotas a todos desde Dic -> {r['mensaje']}")
r = api('agregarFijoEstado', {'categoria': CAT_VAR, 'monto': 50000, 'aplicarATodos': False, 'mesUnico': 'Dic'})
nuevo = next(i for i in api('getFijosEstado', {'mesAbr': 'Dic'})['items'] if i['categoria'] == CAT_VAR)
check(r['ok'] and api('eliminarFijoEstado', {'fila': nuevo['fila'], 'aplicarATodos': False})['ok'], 'fijo de un solo mes: agregar y eliminar')
mer = next(i for i in api('getFijosEstado', {'mesAbr': 'Dic'})['items'] if i['categoria'] == 'Mercado' and not i['pagado'])
r = api('actualizarMontoFijo', {'fila': mer['fila'], 'nuevoMonto': 210000, 'aplicarFuturo': True})
montos_ene = [i['montoPlaneado'] for i in api('getFijosEstado', {'mesAbr': '2027-01'})['items'] if i['categoria'] == 'Mercado']
check(r['ok'] and montos_ene and all(x == 210000 for x in montos_ene), f"actualizarMontoFijo con futuro -> {r['mensaje']}; enero Mercado = {montos_ene}")

print('\n== Editar / borrar gastos')
r = api('editarGasto', {'id': id_prueba, 'monto': 20000, 'fecha': '2026-12-02', 'descripcion': 'prueba editada'})
g = next(x for x in api('getGastos', {'mesAbr': 'Dic'})['gastos'] if x['id'] == id_prueba)
check(r['ok'] and g['monto'] == 20000 and g['fecha'] == '02/12/2026' and g['descripcion'] == 'prueba editada', f"editarGasto -> {g}")
d1 = api('getResumenMes', {'mesAbr': 'Dic'})['gastoReal']
check(api('eliminarGasto', {'id': id_prueba})['mensaje'] == 'Gasto eliminado ✅'
      and api('getResumenMes', {'mesAbr': 'Dic'})['gastoReal'] == d1 - 20000, 'eliminarGasto lo saca de los totales')
check(not any(x['id'] == id_prueba for x in api('getGastos', {'mesAbr': 'Dic'})['gastos'])
      and any(x['id'] == id_prueba and x['eliminado'] for x in api('getGastos', {'mesAbr': 'Dic', 'incluirEliminados': True})['gastos']),
      'queda en la papelera')
check(api('restaurarGasto', {'id': id_prueba})['ok'] and api('getResumenMes', {'mesAbr': 'Dic'})['gastoReal'] == d1, 'restaurarGasto lo devuelve')
if not any(i['pagado'] for i in api('getFijosEstado', {'mesAbr': 'Dic'})['items']):
    x = next(i for i in api('getFijosEstado', {'mesAbr': 'Dic'})['items'] if not i['pagado'])
    api('marcarFijoPagado', {'fila': x['fila'], 'monto': x['montoPlaneado'], 'fechaStr': '2026-12-05'})
pagado = next(i for i in api('getFijosEstado', {'mesAbr': 'Dic'})['items'] if i['pagado'])
gid = next(x['id'] for x in api('getGastos', {'mesAbr': 'Dic'})['gastos'] if x['categoria'] == pagado['categoria'] and x['monto'] == pagado['montoPagado'])
check(api('editarGasto', {'id': gid, 'categoria': CAT_VAR})['ok'] is False, 'no deja cambiar la categoría de un pago fijo')
api('editarGasto', {'id': gid, 'monto': pagado['montoPagado'] + 1000})
check(next(i for i in api('getFijosEstado', {'mesAbr': 'Dic'})['items'] if i['fila'] == pagado['fila'])['montoPagado'] == pagado['montoPagado'] + 1000,
      'editar el gasto de un fijo actualiza el monto pagado del fijo')
r = api('eliminarGasto', {'id': gid})
check('pendiente' in r['mensaje'] and not next(i for i in api('getFijosEstado', {'mesAbr': 'Dic'})['items'] if i['fila'] == pagado['fila'])['pagado'],
      'borrar el gasto de un fijo deja el fijo pendiente')

print('\n== Ingresos')
ing = api('getIngresos', {'mesAbr': 'Dic'})
check(ing['total'] == ING and len(ing['recurrentes']) == 2, f"getIngresos Dic: {[(x['concepto'], x['monto']) for x in ing['recurrentes']]}")
r = api('agregarIngresoExtra', {'fecha': '2026-12-15', 'concepto': 'Prima', 'monto': 2000000})
check(r['ok'] and api('getResumenMes', {'mesAbr': 'Dic'})['ingreso'] == ING + 2000000, 'prima de 2M sube el ingreso de Dic')
check(api('eliminarIngresoExtra', {'id': r['id']})['ok'] and api('getResumenMes', {'mesAbr': 'Dic'})['ingreso'] == ING, 'eliminar la prima')
nomina = next(x for x in ing['recurrentes'] if x['concepto'] == 'Nómina')
r = api('guardarIngresoRecurrente', {'id': nomina['id'], 'monto': ING - 500000, 'desdeMes': '2027-01'})
check(r['ok'] and api('getResumenMes', {'mesAbr': 'Dic'})['ingreso'] == ING and api('getResumenMes', {'mesAbr': '2027-01'})['ingreso'] == (ING - 500000) + (ING - nomina['monto']),
      'subir nómina desde enero: Dic sigue 5M, enero 5,5M (historial intacto)')

print('\n== Base para SMS')
r1 = api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 30000, 'idExterno': 'sms-123', 'comercio': 'TERPEL'}})
r2 = api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 30000, 'idExterno': 'sms-123', 'comercio': 'TERPEL'}})
check(r1['ok'] and r2.get('duplicado') is True and r2['id'] == r1['id'], 'mismo idExterno dos veces -> un solo gasto')
g = next(x for x in api('getGastos', {'mesAbr': 'Dic'})['gastos'] if x['id'] == r1['id'])
check(g['comercio'] == 'TERPEL' and g['origen'] == 'sms', f"guarda comercio y origen: {g['comercio']}, {g['origen']}")
check(api('registrarGasto', {'datos': {'monto': 1000, 'comercio': 'DESCONOCIDO'}})['ok'] is False, 'sin categoría ni regla -> rechazado')

print('\n== Compatibles con el Code.gs de GitHub')
d = api('getDatosIniciales', {'mesAbr': 'Dic'})
check({'categorias', 'resumenMes', 'ultimosGastos', 'fijosEstado', 'meses'} <= set(d)
      and d['resumenMes']['gastoReal'] == api('getResumenMes', {'mesAbr': 'Dic'})['gastoReal'], 'getDatosIniciales trae todo junto')
an = api('getAnalisisMes', {'mesAbr': 'Oct'})
check(an['totalGeneral'] == api('getResumenMes', {'mesAbr': 'Oct'})['gastoReal'] and len(an['tendencia']) == 6
      and an['totalFijo'] + an['totalVariable'] == an['totalGeneral'], f"getAnalisisMes Oct: total {peso(an['totalGeneral'])}, tendencia de 6 meses")
r = api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 5000, 'fecha': '2026-12-02', 'descripcion': 'compat'}})
r2 = api('actualizarGasto', {'fila': r['id'], 'categoria': CAT_VAR, 'descripcion': 'editado', 'monto': 6000, 'fecha': '2026-12-03'})
g = next(x for x in api('getGastos', {'mesAbr': 'Dic'})['gastos'] if x['id'] == r['id'])
check(r2['ok'] and g['monto'] == 6000 and g['fechaISO'] == '2026-12-03' and g['descripcion'] == 'editado', 'actualizarGasto(fila, ...)')
check(api('eliminarGasto', {'fila': r['id']})['ok'], 'eliminarGasto(fila)')

print('\n== Presupuestos y gestión')
pr = api('getPresupuestos', {'mesAbr': 'Dic'})
check(pr['totalGasto'] == api('getResumenMes', {'mesAbr': 'Dic'})['gastoReal'], f"suma por categoría = gasto real ({peso(pr['totalGasto'])})")
plan_merc = sum(i['montoPlaneado'] for i in api('getFijosEstado', {'mesAbr': 'Dic'})['items'] if i['categoria'] == 'Mercado')
merc = next(x for x in pr['categorias'] if x['nombre'] == 'Mercado')
check(merc['presupuesto'] == plan_merc, f"presupuesto de un fijo = lo planeado en el mes ({peso(merc['presupuesto'])})")
ges = api('getGestion')
check(len(ges['categorias']) >= ESP['totales']['categorias'] and len(ges['plantillas']) >= N_PLANTILLAS - 1 and len(ges['ingresos']) >= 2,
      f"getGestion: {len(ges['categorias'])} categorías, {len(ges['plantillas'])} fijos, {len(ges['ingresos'])} ingresos")
ocio = next(x for x in ges['categorias'] if x['nombre'] == 'Salidas y ocio')
gasto_ocio = next(x for x in api('getPresupuestos', {'mesAbr': 'Nov'})['categorias'] if x['nombre'] == 'Salidas y ocio')['gasto']
api('editarCategoria', {'id': ocio['id'], 'presupuesto': gasto_ocio - 10000})
o = next(x for x in api('getPresupuestos', {'mesAbr': 'Nov'})['categorias'] if x['nombre'] == 'Salidas y ocio')
check(o['estado'] == 'pasado' and o['pct'] > 100, f"presupuesto menor al gasto -> 'pasado' ({o['pct']}%)")
api('editarCategoria', {'id': ocio['id'], 'presupuesto': round(gasto_ocio / 0.9)})
o = next(x for x in api('getPresupuestos', {'mesAbr': 'Nov'})['categorias'] if x['nombre'] == 'Salidas y ocio')
check(o['estado'] == 'cerca', f"al 90% con alerta en 80% -> 'cerca' ({o['pct']}%)")
check(api('guardarAjuste', {'clave': 'alerta_pct', 'valor': 95})['ok']
      and next(x for x in api('getPresupuestos', {'mesAbr': 'Nov'})['categorias'] if x['nombre'] == 'Salidas y ocio')['estado'] == 'ok',
      'subir la alerta a 95% -> vuelve a ok')
check(api('guardarAjuste', {'clave': 'otra', 'valor': 1})['ok'] is False, 'solo se puede cambiar alerta_pct')
api('guardarAjuste', {'clave': 'alerta_pct', 'valor': 80})
api('editarCategoria', {'id': ocio['id'], 'presupuesto': ''})
check(next(x for x in api('getGestion')['categorias'] if x['id'] == ocio['id'])['presupuesto'] is None, 'presupuesto vacío -> automático')
merc_id = next(x for x in ges['categorias'] if x['nombre'] == 'Mercado')['id']
check(api('editarCategoria', {'id': merc_id, 'activa': False})['ok'] is False, 'no deja desactivar una categoría con fijos activos')
check(api('editarCategoria', {'id': ocio['id'], 'nombre': 'Mercado'})['ok'] is False, 'no deja repetir el nombre de una categoría')

r = api('guardarPlantilla', {'categoria': CAT_VAR, 'monto': 20000, 'partes': 2, 'diaPago': 5, 'cadaMeses': 1, 'desdeMes': '2027-01'})
ene = [i for i in api('getFijosEstado', {'mesAbr': '2027-01'})['items'] if i['categoria'] == CAT_VAR]
check(r['ok'] and len(ene) == 2 and all(i['montoPlaneado'] == 20000 and i['diaPago'] == 5 for i in ene), 'fijo nuevo en 2 partes aparece en enero')
api('guardarPlantilla', {'id': r['id'], 'monto': 25000, 'partes': 1, 'diaPago': 10, 'cadaMeses': 1, 'desdeMes': '2027-01'})
ene = [i for i in api('getFijosEstado', {'mesAbr': '2027-01'})['items'] if i['categoria'] == CAT_VAR]
check(len(ene) == 1 and ene[0]['montoPlaneado'] == 25000 and ene[0]['diaPago'] == 10, 'editarlo a 1 parte de 25.000 rehace enero')
check(api('terminarPlantilla', {'id': r['id'], 'desdeMes': '2027-01'})['ok']
      and not [i for i in api('getFijosEstado', {'mesAbr': '2027-01'})['items'] if i['categoria'] == CAT_VAR], 'terminarlo desde enero lo quita de enero')
check(api('guardarPlantilla', {'categoria': CAT_VAR, 'monto': 0})['ok'] is False, 'monto 0 rechazado')

print('\n== Comisiones: escrituras')
r = api('crearComision', {'destino': 'Prueba Medellín', 'fecha': '2026-12-10', 'montoViaticos': '300.000', 'montoTransporte': 100000})
check(r['ok'] and r['mensaje'] == 'Comisión creada ✅', f"crearComision -> {r}")
kid = r['id']
check(api('crearComision', {'destino': 'x', 'montoViaticos': 0, 'montoTransporte': 0})['ok'] is False, 'sin montos -> rechazada')
dic1 = api('getResumenMes', {'mesAbr': 'Dic'})['gastoReal']
g1 = api('registrarGastoComision', {'comisionId': kid, 'bolsa': 'viaticos', 'descripcion': 'Almuerzo', 'monto': 25000, 'idExterno': 'app-prueba-1'})
g1b = api('registrarGastoComision', {'comisionId': kid, 'bolsa': 'viaticos', 'descripcion': 'Almuerzo', 'monto': 25000, 'idExterno': 'app-prueba-1'})
g2 = api('registrarGastoComision', {'comisionId': kid, 'bolsa': 'Transporte', 'monto': 40000})
check(g1['ok'] and g1b.get('duplicado') and g2['ok'], 'registrarGastoComision (y el reintento no duplica)')
check(api('registrarGastoComision', {'comisionId': kid, 'bolsa': 'Otra', 'monto': 1})['ok'] is False, 'bolsa inválida -> rechazada')
check(api('getResumenMes', {'mesAbr': 'Dic'})['gastoReal'] == dic1, 'los gastos de comisión NO suman al gasto del mes')
x = next(c for c in api('getComisiones')['comisiones'] if c['id'] == kid)
check(x['saldoViaticos'] == 275000 and x['saldoTransporte'] == 60000 and x['estado'] == 'Activa', f"saldos: viáticos {peso(x['saldoViaticos'])}, transporte {peso(x['saldoTransporte'])}")
check(api('eliminarGastoComision', {'id': g2['id']})['ok'] and next(c for c in api('getComisiones')['comisiones'] if c['id'] == kid)['saldoTransporte'] == 100000, 'eliminar gasto de comisión')
check(api('restaurarGastoComision', {'id': g2['id']})['ok'] and next(c for c in api('getComisiones')['comisiones'] if c['id'] == kid)['saldoTransporte'] == 60000, 'deshacer: restaurarlo')
check(api('marcarTransporteDevuelto', {'comisionId': kid})['ok'] is False, 'no se marca devuelto si sigue activa')
check(api('cerrarComision', {'comisionId': kid})['ok'], 'cerrarComision')
check(api('registrarGastoComision', {'comisionId': kid, 'bolsa': 'Viáticos', 'monto': 1})['ok'] is False, 'no deja agregar gastos a una cerrada')
check(api('getComisiones')['porDevolver'] == k0['porDevolver'] + 60000, 'porDevolver suma el transporte que sobró')
check(api('marcarTransporteDevuelto', {'comisionId': kid})['ok'] and api('getComisiones')['porDevolver'] == k0['porDevolver'], 'marcarTransporteDevuelto')
check(api('reabrirComision', {'comisionId': kid})['ok'] and next(c for c in api('getComisiones')['comisiones'] if c['id'] == kid)['estado'] == 'Activa', 'reabrirComision')
check(api('editarComision', {'comisionId': kid, 'destino': 'Prueba Cali', 'fecha': '2026-12-11', 'montoViaticos': 350000, 'montoTransporte': 100000})['ok']
      and next(c for c in api('getComisiones')['comisiones'] if c['id'] == kid)['saldoViaticos'] == 325000, 'editarComision')
check(api('eliminarComision', {'comisionId': kid})['ok'] and not any(c['id'] == kid for c in api('getComisiones')['comisiones']), 'eliminarComision')
check(api('restaurarComision', {'comisionId': kid})['ok'] and any(c['id'] == kid for c in api('getComisiones')['comisiones']), 'restaurarComision')

print(f"\n{len(fallas)} falla(s).")
sys.exit(1 if fallas else 0)
