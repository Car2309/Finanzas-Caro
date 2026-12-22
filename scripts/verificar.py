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
check(len(ult) == 3 and set(ult[0]) == {'fila', 'fecha', 'fechaISO', 'categoria', 'descripcion', 'monto', 'id', 'cuentaId', 'cuenta', 'cuota', 'cuotas'} and ult[0]['fecha'][2] == '/',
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
check({k: v for k, v in api('getUltimosGastos', {'n': 1})[0].items() if k not in ('id', 'fila')} == {'fecha': '01/12/2026', 'fechaISO': '2026-12-01', 'categoria': CAT_VAR, 'descripcion': 'prueba', 'monto': 12345, 'cuentaId': None, 'cuenta': None, 'cuota': None, 'cuotas': None},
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

print('\n== Cuentas, tarjetas y cuotas')
r = api('guardarCuenta', {'nombre': 'Visa Prueba', 'tipo': 'credito', 'cupo': '5.000.000', 'saldoInicial': 200000, 'diaCorte': 25, 'diaPago': 10})
check(r['ok'], f"crear tarjeta -> {r.get('mensaje')}")
visa = r['id']
check(api('guardarCuenta', {'nombre': 'visa prueba', 'tipo': 'debito'})['ok'] is False, 'no deja repetir el nombre de una cuenta')
check(api('guardarCuenta', {'nombre': 'X', 'tipo': 'credito', 'diaCorte': 40})['ok'] is False, 'día de corte inválido -> rechazado')
deb = api('guardarCuenta', {'nombre': 'Débito Prueba', 'tipo': 'debito'})['id']
k = next(x for x in api('getCuentas')['cuentas'] if x['id'] == visa)
check(k['usado'] == 200000 and k['disponible'] == 4800000 and k['proximoCorte'] and k['proximoPago'], f"cupo inicial: usado {peso(k['usado'])}, disponible {peso(k['disponible'])}")
r = api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 10000, 'fecha': '2026-12-04', 'descripcion': 'con débito', 'cuentaId': deb}})
g = next(x for x in api('getGastos', {'mesAbr': 'Dic'})['gastos'] if x['id'] == r['id'])
check(g['cuentaId'] == deb and g['cuenta'] == 'Débito Prueba', 'gasto guarda con qué se pagó')
r2 = api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 10000, 'fecha': '2026-12-04', 'cuenta': 'débito prueba'}})
check(r2['ok'] and next(x for x in api('getGastos', {'mesAbr': 'Dic'})['gastos'] if x['id'] == r2['id'])['cuentaId'] == deb, 'la cuenta también se puede mandar por nombre (Atajo)')
check(api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 1, 'cuenta': 'No existe'}})['ok'] is False, 'cuenta inexistente -> rechazado')
api('eliminarGasto', {'id': r2['id']})
check(api('editarGasto', {'id': r['id'], 'cuentaId': ''})['ok'] and next(x for x in api('getGastos', {'mesAbr': 'Dic'})['gastos'] if x['id'] == r['id'])['cuentaId'] is None,
      'editar: quitar la cuenta')
api('eliminarGasto', {'id': r['id']})

dic0 = api('getResumenMes', {'mesAbr': 'Dic'})['gastoReal']; ene0 = api('getResumenMes', {'mesAbr': '2027-01'})['gastoReal']
check(api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 1200000, 'cuotas': 12, 'cuentaId': deb}})['ok'] is False, 'cuotas con débito -> rechazado')
check(api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 1200000, 'cuotas': 12}})['ok'] is False, 'cuotas sin tarjeta -> rechazado')
r = api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 1200000, 'cuotas': 12, 'cuentaId': visa, 'fecha': '2026-12-05', 'descripcion': 'Celular', 'idExterno': 'app-cuotas-1'}})
r_b = api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 1200000, 'cuotas': 12, 'cuentaId': visa, 'fecha': '2026-12-05', 'descripcion': 'Celular', 'idExterno': 'app-cuotas-1'}})
check(r['ok'] and r_b.get('duplicado') is True, f"compra a 12 cuotas -> {r.get('mensaje')}; reenviarla no la duplica")
compra = r['compraId']
check(api('getResumenMes', {'mesAbr': 'Dic'})['gastoReal'] == dic0 + 100000 and api('getResumenMes', {'mesAbr': '2027-01'})['gastoReal'] == ene0 + 100000,
      'Te queda: diciembre y enero restan solo 100.000 cada uno')
g_ene = [x for x in api('getGastos', {'mesAbr': '2027-01'})['gastos'] if x.get('compraId') == compra]
check(len(g_ene) == 1 and g_ene[0]['cuota'] == 2 and g_ene[0]['cuotas'] == 12 and g_ene[0]['fechaISO'] == '2027-01-05', f"enero tiene la cuota 2/12: {[(x['cuota'], x['fechaISO']) for x in g_ene]}")
check(not any(x.get('compraId') == compra and x.get('cuota', 0) > 1 for x in api('getDatosIniciales', {'mesAbr': 'Dic'})['ultimosGastos']), 'las cuotas futuras no salen en los últimos gastos')
k = next(x for x in api('getCuentas')['cuentas'] if x['id'] == visa)
check(k['usado'] == 1400000 and k['disponible'] == 3600000, f"cupo: usado {peso(k['usado'])} (incluye cuotas futuras)")
r3 = api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 100000, 'cuotas': 3, 'valorCuota': 40000, 'cuentaId': visa, 'fecha': '2026-12-06'}})
check(r3['ok'] and api('getResumenMes', {'mesAbr': 'Dic'})['gastoReal'] == dic0 + 140000, 'cuotas con interés: 3 de 40.000')
check(api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 100000, 'cuotas': 3, 'valorCuota': 30000, 'cuentaId': visa}})['ok'] is False, 'cuota que no cubre el total -> rechazada')
t = api('getTarjeta', {'id': visa})
c1 = next(x for x in t['compras'] if x['id'] == compra)
check(c1['cobradas'] == 1 and c1['falta'] == 1100000 and len(t['compras']) == 2, f"getTarjeta: cobradas {c1['cobradas']}, falta {peso(c1['falta'])}")
check(api('editarGasto', {'id': r['id'], 'cuentaId': deb})['ok'] is False, 'una cuota no se puede pasar a débito')

p = api('registrarPagoTarjeta', {'cuentaId': visa, 'monto': 500000, 'fecha': '2026-12-10'})
dic_pago = api('getResumenMes', {'mesAbr': 'Dic'})['gastoReal']
check(p['ok'] and next(x for x in api('getCuentas')['cuentas'] if x['id'] == visa)['usado'] == 1520000 - 500000 and dic_pago == dic0 + 140000,
      'pago a la tarjeta libera cupo y no cuenta como gasto')
check(api('registrarPagoTarjeta', {'cuentaId': deb, 'monto': 1})['ok'] is False, 'pago a una cuenta que no es crédito -> rechazado')
check(api('eliminarPagoTarjeta', {'id': p['id']})['ok'] and next(x for x in api('getCuentas')['cuentas'] if x['id'] == visa)['usado'] == 1520000, 'eliminar pago')
check(api('restaurarPagoTarjeta', {'id': p['id']})['ok'] and next(x for x in api('getCuentas')['cuentas'] if x['id'] == visa)['usado'] == 1020000, 'deshacer: restaurar pago')

e = api('eliminarCompraCuotas', {'id': compra, 'todas': False})
check(e['ok'] and api('getResumenMes', {'mesAbr': 'Dic'})['gastoReal'] == dic0 + 140000 and api('getResumenMes', {'mesAbr': '2027-01'})['gastoReal'] == ene0 + 40000,
      f"quitar cuotas futuras: diciembre igual, enero sin la cuota -> {e.get('mensaje')}")
check(api('restaurarCompraCuotas', {'id': compra, 'marca': e['marca']})['ok'] and api('getResumenMes', {'mesAbr': '2027-01'})['gastoReal'] == ene0 + 140000, 'deshacer: vuelven las cuotas')
e = api('eliminarCompraCuotas', {'id': compra, 'todas': True})
check(e['ok'] and api('getResumenMes', {'mesAbr': 'Dic'})['gastoReal'] == dic0 + 40000 and not any(x['id'] == compra for x in api('getTarjeta', {'id': visa})['compras']), 'eliminar compra completa')
check(api('restaurarCompraCuotas', {'id': compra, 'marca': e['marca']})['ok'] and api('getResumenMes', {'mesAbr': 'Dic'})['gastoReal'] == dic0 + 140000, 'deshacer: compra restaurada')

check(api('archivarCuenta', {'id': deb, 'activa': False})['ok'] and api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 1, 'cuentaId': deb}})['ok'] is False,
      'cuenta archivada no recibe gastos')
check(api('archivarCuenta', {'id': deb, 'activa': True})['ok'], 'volver a activarla')
check(api('guardarCuenta', {'id': visa, 'nombre': 'Visa Prueba', 'tipo': 'credito', 'cupo': 6000000, 'saldoInicial': 200000, 'diaCorte': 25, 'diaPago': 10})['ok']
      and next(x for x in api('getCuentas')['cuentas'] if x['id'] == visa)['disponible'] == 6000000 - 1020000, 'editar cupo')
check(api('guardarCuenta', {'nombre': 'Z', 'tipo': 'debito', 'ultimos': '12'})['ok'] is False, 'últimos dígitos: solo 3 o 4')
r = api('guardarCuenta', {'nombre': 'Ahorros Prueba', 'tipo': 'debito', 'banco': 'Banco X', 'ultimos': '0987'})
check(r['ok'] and next(x for x in api('getCuentas')['cuentas'] if x['id'] == r['id'])['ultimos'] == '0987', 'guarda banco y últimos dígitos')
check(api('guardarCuenta', {'id': visa, 'nombre': 'Visa Prueba', 'tipo': 'debito'})['ok'] is False, 'no deja volver débito una tarjeta con cuotas')
check(api('guardarAviso', {'clave': 'aviso_tarjetas', 'valor': False})['ok'] and api('guardarAviso', {'clave': 'aviso_tarjetas', 'valor': True})['ok'], 'switch de avisos de tarjetas')

print('\n== Cuenta principal y saldos por cuenta')
import datetime, time
HOY = (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=5)).date()
AYER = (HOY - datetime.timedelta(days=1)).isoformat(); HOY = HOY.isoformat()
MES = HOY[:7]
def cta(i): return next(x for x in api('getCuentas')['cuentas'] if x['id'] == i)
def queda(): return api('getResumenMes', {'mesAbr': MES})['principal']['restante']
def te_queda(): return api('getResumenMes', {'mesAbr': MES})['restante']
ppal = api('guardarCuenta', {'nombre': 'Nómina Prueba', 'tipo': 'debito', 'banco': 'Banco Y', 'principal': True})['id']
todas = api('getCuentas')['cuentas']
check(cta(ppal)['principal'] and cta(ppal)['saldo'] is None and sum(1 for x in todas if x['principal']) == 1,
      'cuenta principal: una sola y sin saldo propio (su saldo es el Te queda)')
nequi = api('guardarCuenta', {'nombre': 'Nequi Prueba', 'tipo': 'otra', 'saldoInicial': 50000})['id']
time.sleep(1.1)  # lo creado en el mismo segundo que el saldo se toma como ya incluido
check(cta(nequi)['saldo'] == 50000 and not cta(nequi)['principal'], 'otra cuenta con su propio saldo')
q0, t0 = queda(), te_queda()
api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 20000, 'fecha': HOY}})
api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 3000, 'fecha': HOY, 'cuentaId': ppal}})
check(queda() == q0 - 23000, 'gasto con la principal o sin cuenta baja el Te queda de la principal')
api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 9000, 'fecha': HOY, 'cuentaId': visa}})
check(queda() == q0 - 23000 and te_queda() == t0 - 32000, 'gasto con tarjeta: no baja la principal (sí cuenta en el presupuesto)')
api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 10000, 'fecha': HOY, 'cuentaId': nequi}})
check(cta(nequi)['saldo'] == 40000 and queda() == q0 - 23000, 'gasto con otra cuenta baja solo esa cuenta')
api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 7000, 'fecha': AYER, 'cuentaId': nequi}})
check(cta(nequi)['saldo'] == 40000, 'un gasto de antes de registrar el saldo no cambia esa cuenta')
q1 = queda()
api('agregarIngresoExtra', {'fecha': HOY, 'concepto': 'Venta', 'monto': 300000})
api('agregarIngresoExtra', {'fecha': HOY, 'concepto': 'Devolución', 'monto': 5000, 'cuentaId': nequi})
check(queda() == q1 + 300000 and cta(nequi)['saldo'] == 45000, 'ingresos suben la principal o la cuenta elegida')
check(api('agregarIngresoExtra', {'concepto': 'x', 'monto': 1, 'cuentaId': visa})['ok'] is False, 'un ingreso no puede llegar a una tarjeta de crédito')
q2 = queda()
tr = api('transferir', {'origenId': ppal, 'destinoId': nequi, 'monto': 100000})
check(tr['ok'] and queda() == q2 - 100000 and cta(nequi)['saldo'] == 145000, f"pasar de la principal a otra -> {tr.get('mensaje')}")
check(api('transferir', {'origenId': ppal, 'destinoId': ppal, 'monto': 1})['ok'] is False, 'transferir a la misma cuenta -> rechazado')
check(api('transferir', {'origenId': ppal, 'destinoId': visa, 'monto': 1})['ok'] is False, 'transferir a una tarjeta -> rechazado (es un pago)')
check(api('eliminarTransferencia', {'id': tr['id']})['ok'] and queda() == q2 and cta(nequi)['saldo'] == 45000, 'eliminar transferencia')
check(api('restaurarTransferencia', {'id': tr['id']})['ok'] and queda() == q2 - 100000, 'deshacer: restaurar transferencia')
check(len(api('getTarjeta', {'id': nequi})['transferencias']) == 1, 'el detalle muestra la transferencia')
q3, usado0 = queda(), cta(visa)['usado']
pg = api('registrarPagoTarjeta', {'cuentaId': visa, 'monto': 200000, 'origenId': ppal})
check(pg['ok'] and queda() == q3 - 200000 and cta(visa)['usado'] == usado0 - 200000, 'pagar la tarjeta desde la principal: baja el Te queda y libera cupo')
pg2 = api('registrarPagoTarjeta', {'cuentaId': visa, 'monto': 10000})
check(pg2['ok'] and queda() == q3 - 210000, 'pago sin cuenta de origen sale de la principal')
pg3 = api('registrarPagoTarjeta', {'cuentaId': visa, 'monto': 5000, 'origenId': nequi})
check(pg3['ok'] and queda() == q3 - 210000 and cta(nequi)['saldo'] == 140000, 'pago desde otra cuenta baja esa cuenta, no la principal')
check(api('registrarPagoTarjeta', {'cuentaId': visa, 'monto': 1, 'origenId': visa})['ok'] is False, 'un pago no sale de una tarjeta de crédito')
check(api('ajustarSaldo', {'id': ppal, 'saldo': 1})['ok'] is False, 'la principal no se ajusta a mano (es el Te queda)')
aj = api('ajustarSaldo', {'id': nequi, 'saldo': '500.000'})
check(aj['ok'] and cta(nequi)['saldo'] == 500000, 'ajustar saldo de otra cuenta al del banco')
time.sleep(1.1)
api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 1000, 'fecha': HOY, 'cuentaId': nequi}})
check(cta(nequi)['saldo'] == 499000, 'después de ajustar sigue contando')
check(api('restaurarSaldoCuenta', {'id': nequi, **aj['previo']})['ok'] and cta(nequi)['saldo'] == 139000, 'deshacer el ajuste')
check(api('ajustarSaldo', {'id': visa, 'saldo': 1})['ok'] is False, 'no se ajusta saldo a una tarjeta')
r = api('guardarIngresoRecurrente', {'concepto': 'Arriendo cuarto', 'monto': 70000, 'dia': 15, 'cuentaId': nequi})
x = next(x for x in api('getIngresos', {'mesAbr': 'Dic'})['recurrentes'] if x['concepto'] == 'Arriendo cuarto')
check(r['ok'] and x['dia'] == 15 and x['cuentaId'] == nequi, 'ingreso mensual con día y cuenta')
check(api('guardarIngresoRecurrente', {'id': x['id'], 'monto': 70000, 'dia': 40})['ok'] is False, 'día del ingreso inválido -> rechazado')
api('finalizarIngresoRecurrente', {'id': x['id'], 'hastaMes': '2026-11'})
check(api('archivarCuenta', {'id': ppal, 'activa': False})['ok'] and not cta(ppal)['principal'], 'archivar la principal le quita lo de principal')
check(api('archivarCuenta', {'id': ppal, 'activa': True})['ok'] and cta(ppal)['principal'], 'al reactivarla vuelve a ser la principal (no había otra)')
check(api('guardarCuenta', {'id': nequi, 'nombre': 'Nequi Prueba', 'tipo': 'otra', 'principal': True})['ok'] and cta(nequi)['principal'] and not cta(ppal)['principal'],
      'cambiar la principal')
check(api('guardarCuenta', {'id': ppal, 'nombre': 'Nómina Prueba', 'tipo': 'debito', 'principal': True})['ok'] and cta(ppal)['principal'], 'y volverla a cambiar')

print('\n== Mejoras de tarjetas')
hoy_d = datetime.date.fromisoformat(HOY)
ultimo = hoy_d.replace(day=5) if hoy_d.day >= 5 else (hoy_d.replace(day=1) - datetime.timedelta(days=1)).replace(day=5)
anterior = (ultimo.replace(day=1) - datetime.timedelta(days=1)).replace(day=5)
mc = api('guardarCuenta', {'nombre': 'Master Prueba', 'tipo': 'credito', 'cupo': 1000000, 'diaCorte': 5, 'diaPago': 20,
                           'ultimos': '4321', 'banco': 'Banco Z', 'color': '#BE185D'})
master = mc['id']
check(mc['ok'] and cta(master)['color'] == '#be185d', 'guarda el color de la tarjeta')
check(api('guardarCuenta', {'id': master, 'nombre': 'Master Prueba', 'tipo': 'credito', 'cupo': 1000000, 'diaCorte': 5, 'diaPago': 20, 'ultimos': '4321', 'color': 'rojo'})['ok']
      and cta(master)['color'] == '#be185d', 'un color inválido no borra el que tenía')
api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 7000, 'fecha': anterior.isoformat(), 'cuentaId': master}})
api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 100000, 'fecha': (anterior + datetime.timedelta(days=1)).isoformat(), 'cuentaId': master}})
api('registrarGasto', {'datos': {'categoria': 'Mercado', 'monto': 50000, 'fecha': ultimo.isoformat(), 'cuentaId': master}})
despues = hoy_d > ultimo
if despues:
    api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 20000, 'fecha': HOY, 'cuentaId': master}})
    api('registrarPagoTarjeta', {'cuentaId': master, 'monto': 30000, 'fecha': HOY})
k = cta(master)
check(k['facturado'] == 150000 and k['aPagar'] == (120000 if despues else 150000) and k['enCurso'] == (20000 if despues else 0)
      and k['ultimoCorteTxt'] == ultimo.strftime('%d/%m/%Y'),
      f"a pagar del corte {k['ultimoCorteTxt']}: facturado {peso(k['facturado'])}, a pagar {peso(k['aPagar'])}, en curso {peso(k['enCurso'])}")
check(cta(nequi)['aPagar'] is None, 'las cuentas que no son de crédito no tienen "a pagar"')
t = api('getTarjeta', {'id': visa})
check(t['cuotasPorMes'] and all(x['mes'] > HOY[:7] or x['mes'] == HOY[:7] for x in t['cuotasPorMes'])
      and [x['mes'] for x in t['cuotasPorMes']] == sorted(x['mes'] for x in t['cuotasPorMes']),
      f"cuotas que vienen por mes: {[(x['mes'], x['total']) for x in t['cuotasPorMes'][:3]]}…")
r = api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 15000, 'comercio': 'EXITO', 'descripcion': 'Compra aprobada T.Cred *4321', 'idExterno': 'sms-tc-1'}})
g = next(x for x in api('getGastos', {'mesAbr': HOY[:7]})['gastos'] if x['id'] == r['id'])
check(g['cuentaId'] == master, 'SMS con "*4321" queda en esa tarjeta')
r = api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 1234, 'comercio': 'TIENDA', 'descripcion': 'Compraste $4.321 en tienda'}})
g = next(x for x in api('getGastos', {'mesAbr': HOY[:7]})['gastos'] if x['id'] == r['id'])
check(g['cuentaId'] is None, 'un monto como "$4.321" no se confunde con la tarjeta *4321')
r = api('gastoRapido', {'texto': '25000 almuerzo con master prueba'})
g = next(x for x in api('getGastos', {'mesAbr': HOY[:7]})['gastos'] if x['id'] == r['id'])
check(r['ok'] and g['cuentaId'] == master and 'master' not in g['descripcion'].lower() and 'Master Prueba' in r['mensaje'],
      f"gasto rápido reconoce la tarjeta por nombre -> {r['mensaje']} ({g['descripcion']})")
r = api('gastoRapido', {'texto': '8000 parqueadero 4321'})
g = next(x for x in api('getGastos', {'mesAbr': HOY[:7]})['gastos'] if x['id'] == r['id'])
check(g['cuentaId'] == master, 'gasto rápido reconoce la tarjeta por sus dígitos')
check(api('registrarGasto', {'datos': {'categoria': CAT_VAR, 'monto': 1, 'cuenta': '4321'}})['ok'], 'cuenta por dígitos en el campo cuenta (Atajo)')
SIG = (hoy_d.replace(day=28) + datetime.timedelta(days=4)).strftime('%Y-%m')  # los fijos se generan desde el mes siguiente a lo importado
pl = api('guardarPlantilla', {'categoria': CAT_VAR, 'monto': 30000, 'diaPago': 3, 'desdeMes': SIG, 'cuentaId': master})
pt = next(x for x in api('getGestion')['plantillas'] if x['id'] == pl['id'])
check(pl['ok'] and pt['cuentaId'] == master and pt['cuenta'] == 'Master Prueba', 'fijo con tarjeta')
fj = next(i for i in api('getFijosEstado', {'mesAbr': SIG})['items'] if i['categoria'] == CAT_VAR and not i['pagado'] and i['montoPlaneado'] == 30000)
q_antes, usado_antes = queda(), cta(master)['usado']
api('marcarFijoPagado', {'fila': fj['fila'], 'monto': 30000, 'fechaStr': HOY})
check(cta(master)['usado'] == usado_antes + 30000 and queda() == q_antes, 'pagar ese fijo gasta cupo de la tarjeta, no baja el Te queda')
check(api('guardarPlantilla', {'id': pl['id'], 'monto': 30000, 'diaPago': 3, 'desdeMes': SIG})['ok']
      and next(x for x in api('getGestion')['plantillas'] if x['id'] == pl['id'])['cuentaId'] == master, 'editar el fijo sin mandar cuenta la conserva')
check(api('guardarPlantilla', {'id': pl['id'], 'monto': 30000, 'diaPago': 3, 'desdeMes': SIG, 'cuentaId': ''})['ok']
      and next(x for x in api('getGestion')['plantillas'] if x['id'] == pl['id'])['cuentaId'] is None, 'quitarle la tarjeta al fijo')
api('terminarPlantilla', {'id': pl['id'], 'desdeMes': SIG})

print(f"\n{len(fallas)} falla(s).")
sys.exit(1 if fallas else 0)
