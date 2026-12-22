"""Convierte el .xlsx exportado de Google Sheets en SQL para D1.

Uso:  python -I scripts/importar_xlsx.py "ruta/al/archivo.xlsx"
Salida (carpeta seed/, ignorada por git porque son datos personales):
  seed/datos.sql      -> INSERTs para `wrangler d1 execute --file`
  seed/esperado.json  -> valores calculados por la hoja, para verificar la API
  seed/reporte.txt    -> correcciones hechas durante la importación

Corrección de fechas: Apps Script guardaba `new Date(fecha + 'T00:00:00')` y la hoja
está en otra zona horaria, así que la fecha que elegiste aparece como las 22:00 del
día ANTERIOR. Toda hora >= 18:00 se lleva al día siguiente; las de 12:00 (ya con el
arreglo T12:00:00) y 00:00 se dejan igual.

Ajustes para la hoja de Caro (Control_de_Gastos_V2.xlsx):
- Sus fijos no están en 'Categorías': se crean desde 'Estado Pagos' (tipo Fijo, mensual).
- 'Estado Pagos' tiene filas repetidas (mismo mes+categoría+parte): se queda la primera.
- Una parte suelta ('1/2' o '2/2' sin las demás del mes) se importa como '1/1'.
- Descripciones con texto de fecha de JavaScript ("... (parte Thu Jan 01 2026 ... GMT-0500 (...))") se limpian.
- Hojas 'Comisiones' y 'Gastos Comision' -> tablas comisiones y gastos_comision.
"""
import sys, json, datetime, collections, re
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
import openpyxl

MESES = ['Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
MES_ISO = {abr: f"2026-{7 + i:02d}" for i, abr in enumerate(MESES)}
SIN_CATEGORIA = 'Sin categoría (importado)'
FRECUENCIAS = {'Mensual', 'Cada 3 meses', 'Cada 4 meses', 'Anual'}

reporte = []


def q(v):
    if v is None:
        return 'NULL'
    if isinstance(v, bool):
        return '1' if v else '0'
    if isinstance(v, (int, float)):
        return str(int(round(v)))
    return "'" + str(v).replace("'", "''") + "'"


def fecha_real(dt, donde):
    if dt is None:
        return None
    if not isinstance(dt, datetime.datetime):
        raise ValueError(f"{donde}: fecha inesperada {dt!r}")
    d = dt.date()
    if dt.hour >= 18:
        d = d + datetime.timedelta(days=1)
        reporte.append(f"{donde}: {dt:%Y-%m-%d %H:%M} -> {d.isoformat()}")
    return d.isoformat()


def fecha_marca(dt, donde):
    """Para marcas de tiempo reales (new Date() al registrar, no la fecha elegida): la hoja está 2 h
    detrás de Bogotá (ver arriba: 00:00 de Bogotá sale como 22:00), así que solo >= 22:00 cambia de día."""
    if dt is None:
        return None
    if not isinstance(dt, datetime.datetime):
        raise ValueError(f"{donde}: fecha inesperada {dt!r}")
    d = (dt + datetime.timedelta(hours=2)).date()
    if d != dt.date():
        reporte.append(f"{donde}: {dt:%Y-%m-%d %H:%M} (hora de la hoja) -> {d.isoformat()}")
    return d.isoformat()


RE_FECHA_JS = re.compile(r'\s*\(parte [A-Z][a-z]{2} [A-Z][a-z]{2} \d{1,2} \d{4} .*GMT[+-]\d{4}.*\)\s*$')


def limpiar_desc(desc, donde):
    nueva = RE_FECHA_JS.sub('', desc)
    if nueva != desc:
        reporte.append(f"{donde}: descripción {desc!r} -> {nueva!r}")
    return nueva


def leer_estado_pagos(he):
    """Filas válidas de 'Estado Pagos' sin repetidas y con las partes sueltas normalizadas."""
    filas, vistas = [], set()
    for r in range(4, he.max_row + 1):
        v = [he.cell(r, i).value for i in range(1, 9)]
        if v[0] not in MES_ISO or not v[1]:
            continue
        v[1] = str(v[1]).strip()
        clave = (v[0], v[1], v[2])
        if clave in vistas:
            reporte.append(f"Estado Pagos fila {r} ({v[0]} {v[1]} {v[2]}): repetida, se descarta")
            continue
        vistas.add(clave)
        filas.append([r, v])
    cuenta = collections.Counter((v[0], v[1]) for _, v in filas)
    for r, v in filas:
        if cuenta[(v[0], v[1])] == 1 and v[2] not in (None, '1/1'):
            reporte.append(f"Estado Pagos fila {r} ({v[0]} {v[1]}): parte {v[2]!r} sin las demás -> '1/1'")
            v[2] = '1/1'
    return filas


def main(ruta):
    wb_v = openpyxl.load_workbook(ruta, data_only=True)
    out = Path('seed'); out.mkdir(exist_ok=True)
    sql = ["-- Generado por scripts/importar_xlsx.py. NO subir al repo.", "PRAGMA defer_foreign_keys = on;"]

    # ---------- categorías
    hc = wb_v['Categorías']
    cats = {}  # nombre -> id
    info_cat = {}
    for r in range(2, 29):
        nombre, tipo, frec, monto_per, _, nota, dia = [hc.cell(r, c).value for c in range(1, 8)]
        if not nombre or not str(nombre).strip() or str(nombre).strip().lower().startswith('presupuesto'):
            continue
        nombre = str(nombre).strip()
        if frec not in FRECUENCIAS:
            reporte.append(f"Categorías fila {r}: frecuencia {frec!r} -> Mensual"); frec = 'Mensual'
        if nota and str(nota).startswith('←'):
            nota = ''
        dia_ok = int(dia) if isinstance(dia, (int, float)) and 1 <= dia <= 31 else None
        cid = len(cats) + 1
        cats[nombre] = cid
        info_cat[nombre] = {'tipo': tipo, 'frec': frec, 'monto_periodo': int(monto_per or 0), 'dia': dia_ok}
        sql.append(
            "INSERT INTO categorias (id, nombre, tipo, frecuencia, monto_periodo, nota, activa, orden) VALUES "
            f"({cid}, {q(nombre)}, {q(tipo or 'Variable')}, {q(frec)}, {q(monto_per or 0)}, {q(nota or '')}, 1, {r});")

    # Fijos que solo están en 'Estado Pagos' (la hoja de Caro no los tiene en 'Categorías').
    he = wb_v['Estado Pagos']
    filas_ep = leer_estado_pagos(he)
    ultimo_ep = max(MES_ISO[v[0]] for _, v in filas_ep)
    for r, v in filas_ep:
        if v[1] in cats:
            continue
        plan_ultimo = [x[3] for _, x in filas_ep if x[1] == v[1] and MES_ISO[x[0]] == ultimo_ep] or [v[3]]
        cid = len(cats) + 1
        cats[v[1]] = cid
        info_cat[v[1]] = {'tipo': 'Fijo', 'frec': 'Mensual', 'monto_periodo': int(plan_ultimo[0] or 0), 'dia': None}
        sql.append(
            "INSERT INTO categorias (id, nombre, tipo, frecuencia, monto_periodo, nota, activa, orden) VALUES "
            f"({cid}, {q(v[1])}, 'Fijo', 'Mensual', {q(plan_ultimo[0] or 0)}, '', 1, {100 + cid});")
        reporte.append(f"Categoría nueva desde Estado Pagos: {v[1]} (Fijo, mensual, {int(plan_ultimo[0] or 0)})")

    # ---------- registro (gastos)
    hr = wb_v['Registro']
    gastos = []  # dicts
    huerfana_id = None
    for r in range(4, hr.max_row + 1):
        a, b, c, d = [hr.cell(r, i).value for i in range(1, 5)]
        if hr.cell(r, 3).value == 'Total gastos del periodo':
            break
        if a is None and b is None and d is None:
            continue
        fecha = fecha_real(a, f"Registro fila {r}")
        desc = limpiar_desc('' if c is None else str(c).strip(), f"Registro fila {r}")
        cat = str(b).strip() if b else ''
        if cat not in cats:
            if huerfana_id is None:
                huerfana_id = len(cats) + 1
                cats[SIN_CATEGORIA] = huerfana_id
                sql.append(
                    "INSERT INTO categorias (id, nombre, tipo, frecuencia, monto_periodo, activa, orden) VALUES "
                    f"({huerfana_id}, {q(SIN_CATEGORIA)}, 'Variable', 'Mensual', 0, 0, 999);")
            reporte.append(f"Registro fila {r}: categoría {cat!r} no existe en Categorías -> {SIN_CATEGORIA!r} (monto {d})")
            desc = f"[{cat}] {desc}".strip()
            cat = SIN_CATEGORIA
        gid = len(gastos) + 1
        gastos.append({'id': gid, 'fila': r, 'fecha': fecha, 'cat': cat, 'desc': desc, 'monto': int(round(d or 0)),
                       'fecha_hoja': a, 'mes_hoja': hr.cell(r, 5).value})
        sql.append(
            "INSERT INTO gastos (id, fecha, categoria_id, descripcion, monto, origen, creado_en) VALUES "
            f"({gid}, {q(fecha)}, {cats[cat]}, {q(desc)}, {q(d or 0)}, 'importado', {q(a.isoformat(timespec='seconds'))});")

    # ---------- plantillas de fijos
    # 1) Cada categoría de la checklist del ÚLTIMO mes (Dic) es una plantilla mensual,
    #    con el monto planeado de ese mes y tantas partes como tenga.
    # 2) Categorías "Fijo" con frecuencia > 1 y monto > 0 que no estén ahí: plantilla
    #    anclada al mes de su último gasto (si nunca se pagó, no se puede saber cuándo toca).
    ultimo = max((MES_ISO[v[0]] for _, v in filas_ep))
    primero_por_cat = {}
    for _, v in filas_ep:
        primero_por_cat.setdefault(v[1], MES_ISO[v[0]])
        primero_por_cat[v[1]] = min(primero_por_cat[v[1]], MES_ISO[v[0]])
    plantillas = {}  # categoria -> id
    CADA = {'Mensual': 1, 'Cada 3 meses': 3, 'Cada 4 meses': 4, 'Anual': 12}
    for r, v in filas_ep:
        if MES_ISO[v[0]] != ultimo or v[1] in plantillas:
            continue
        partes_cat = [x for _, x in filas_ep if MES_ISO[x[0]] == ultimo and x[1] == v[1]]
        pid = len(plantillas) + 1
        plantillas[v[1]] = pid
        sql.append(
            "INSERT INTO plantillas_fijos (id, categoria_id, monto, partes, dia_pago, cada_meses, desde_mes, orden) VALUES "
            f"({pid}, {cats[v[1]]}, {q(v[3] or 0)}, {len(partes_cat)}, {q(info_cat[v[1]]['dia'])}, 1, {q(primero_por_cat[v[1]])}, {r});")
    for nombre, info in info_cat.items():
        if nombre in plantillas or info['tipo'] != 'Fijo':
            continue
        cada = CADA.get(info['frec'], 1)
        pagos = sorted(g['fecha'][:7] for g in gastos if g['cat'] == nombre and g['monto'] > 0)
        if cada > 1 and info['monto_periodo'] > 0 and pagos:
            pid = len(plantillas) + 1
            plantillas[nombre] = pid
            sql.append(
                "INSERT INTO plantillas_fijos (id, categoria_id, monto, partes, dia_pago, cada_meses, desde_mes, orden) VALUES "
                f"({pid}, {cats[nombre]}, {info['monto_periodo']}, 1, {q(info['dia'])}, {cada}, {q(pagos[-1])}, {500 + pid});")
            reporte.append(f"Plantilla nueva: {nombre} ({info['frec']}, {info['monto_periodo']}) desde {pagos[-1]}, mes de su último pago")
        else:
            motivo = ('nunca se ha pagado, no sé en qué mes toca' if cada > 1 and info['monto_periodo'] > 0 and not pagos
                      else 'monto 0' if info['monto_periodo'] == 0
                      else 'no está en la checklist de ' + ultimo)
            reporte.append(f"Sin plantilla: {nombre} ({info['frec']}, {info['monto_periodo']}): {motivo}")
    y, m = map(int, ultimo.split('-'))
    generar_desde = f"{y + (m // 12)}-{m % 12 + 1:02d}"
    sql.append(f"UPDATE ajustes SET valor = {q(generar_desde)} WHERE clave = 'fijos_generar_desde';")

    # ---------- estado pagos (fijos) y vínculo con el gasto
    usados = set()
    por_fila = {g['fila']: g for g in gastos}
    n_fijos = n_pagados = n_vinculados = 0
    for r, v in filas_ep:
        mes, cat, parte, plan, pagado, mpag, fpag, freg = v
        n_fijos += 1
        pagado = pagado is True
        fecha_pago = fecha_real(fpag, f"Estado Pagos fila {r}") if pagado else None
        gasto_id = None
        if pagado:
            n_pagados += 1
            cand = []
            apuntada = por_fila.get(int(freg)) if isinstance(freg, (int, float)) else None
            if apuntada:
                cand.append(apuntada)
            cand += gastos
            for g in cand:
                if g['id'] in usados:
                    continue
                misma_fecha = g['fecha'] == fecha_pago or g is apuntada  # la fila apuntada pudo editarse a mano
                if g['cat'] == cat and g['monto'] == int(round(mpag or 0)) and misma_fecha:
                    gasto_id = g['id']; usados.add(g['id']); n_vinculados += 1
                    if not (isinstance(freg, (int, float)) and int(freg) == g['fila']):
                        reporte.append(f"Estado Pagos fila {r} ({mes} {cat} {parte}): 'Fila Registro'={freg} apuntaba a otro gasto; se vinculó con Registro fila {g['fila']}")
                    break
            if gasto_id is None:
                reporte.append(f"Estado Pagos fila {r} ({mes} {cat} {parte}): pagado pero sin gasto que coincida; queda sin vínculo")
        sql.append(
            "INSERT INTO fijos (plantilla_id, mes, categoria_id, parte, monto_planeado, pagado, monto_pagado, fecha_pago, gasto_id, orden) VALUES "
            f"({q(plantillas.get(cat))}, {q(MES_ISO[mes])}, {cats[cat]}, {q(parte or '1/1')}, {q(plan or 0)}, {q(pagado)}, "
            f"{q(mpag if pagado else None)}, {q(fecha_pago)}, {q(gasto_id)}, {r});")

    # ---------- ingresos recurrentes (la hoja tiene un solo valor para Jul..Dic)
    hi = wb_v['Ingresos']
    ingresos = []
    for r in range(4, 20):
        concepto, m = hi.cell(r, 1).value, hi.cell(r, 2).value
        if not concepto or str(concepto).upper().startswith('TOTAL'):
            break
        ingresos.append((str(concepto), m or 0))
    for concepto, m in ingresos:
        sql.append(f"INSERT INTO ingresos_recurrentes (concepto, monto, desde_mes) VALUES ({q(concepto)}, {q(m)}, {q(min(MES_ISO.values()))});")

    # ---------- ahorro
    ha = wb_v['Ahorro']
    saldo_ini = ha['B3'].value or 0
    sql.append(f"UPDATE ajustes SET valor = {q(str(int(saldo_ini)))} WHERE clave = 'ahorro_saldo_inicial';")
    ahorro_hoja = {}
    for r in range(6, 30):
        mes = ha.cell(r, 1).value
        if not mes or mes == 'TOTAL':
            break
        ap, re_, nota, saldo = [ha.cell(r, c).value for c in range(2, 6)]
        ahorro_hoja[mes] = {'aportado': ap or 0, 'retiro': re_ or 0, 'saldo': saldo}
        sql.append(f"INSERT INTO ahorro (mes, aportado, retiro, nota) VALUES ({q(MES_ISO[mes])}, {q(ap or 0)}, {q(re_ or 0)}, {q(nota or '')});")

    # ---------- log de accesos
    hl = wb_v['Log de Accesos']
    n_log = 0
    for r in range(2, hl.max_row + 1):
        ts, acc, res, det = [hl.cell(r, c).value for c in range(1, 5)]
        if not ts:
            continue
        n_log += 1
        sql.append(f"INSERT INTO log_accesos (ts, accion, resultado, detalle) VALUES ({q(ts.isoformat(timespec='seconds'))}, {q(acc)}, {q(res)}, {q(det or '')});")

    # ---------- comisiones (hoja de Caro)
    n_com = n_gcom = 0
    com_esperado = {}
    if 'Comisiones' in wb_v.sheetnames:
        hk = wb_v['Comisiones']
        for r in range(2, hk.max_row + 1):
            kid, fch, destino, mv, mt, estado, fcierre, devuelto = [hk.cell(r, c).value for c in range(1, 9)]
            if kid is None or not destino:
                continue
            kid = int(kid); n_com += 1
            estado = 'Cerrada' if str(estado).strip().lower().startswith('cerr') else 'Activa'
            sql.append(
                "INSERT INTO comisiones (id, fecha, destino, monto_viaticos, monto_transporte, estado, cerrada_en, transporte_devuelto) VALUES "
                f"({kid}, {q(fecha_real(fch, f'Comisiones fila {r}'))}, {q(str(destino).strip())}, {q(mv or 0)}, {q(mt or 0)}, {q(estado)}, "
                f"{q(fecha_marca(fcierre, f'Comisiones fila {r} (cierre)') if estado == 'Cerrada' else None)}, {q(devuelto is True)});")
            com_esperado[kid] = {'montoViaticos': int(mv or 0), 'montoTransporte': int(mt or 0), 'estado': estado,
                                 'gastadoViaticos': 0, 'gastadoTransporte': 0}
        hg = wb_v['Gastos Comision']
        for r in range(2, hg.max_row + 1):
            fch, kid, bolsa, desc, m = [hg.cell(r, c).value for c in range(1, 6)]
            if kid is None or not m:
                continue
            kid = int(kid)
            if kid not in com_esperado:
                reporte.append(f"Gastos Comision fila {r}: comisión {kid} no existe; se omite (monto {m})")
                continue
            b = 'Transporte' if str(bolsa).strip().lower().startswith('transp') else 'Viáticos'
            n_gcom += 1
            com_esperado[kid]['gastado' + ('Transporte' if b == 'Transporte' else 'Viaticos')] += int(round(m))
            sql.append(
                "INSERT INTO gastos_comision (comision_id, fecha, bolsa, descripcion, monto, creado_en) VALUES "
                f"({kid}, {q(fecha_marca(fch, f'Gastos Comision fila {r}'))}, {q(b)}, {q(str(desc or '').strip())}, {q(m)}, "
                f"{q(fch.isoformat(timespec='seconds'))});")

    (out / 'datos.sql').write_text('\n'.join(sql) + '\n', encoding='utf-8')

    # ---------- valores esperados
    hres = wb_v['Resumen']
    fila_total_res = next(r for r in range(20, hres.max_row + 1) if hres.cell(r, 1).value == 'TOTAL')
    fila_total_aho = next(r for r in range(6, ha.max_row + 1) if ha.cell(r, 1).value == 'TOTAL')
    hoja = {}
    for i, abr in enumerate(MESES):
        col = 4 + i
        cats_mes = []
        for r in range(20, fila_total_res):
            nombre, v = hres.cell(r, 1).value, hres.cell(r, col).value
            if nombre and v and v > 0:
                cats_mes.append({'nombre': nombre, 'valor': v})
        hoja[abr] = {
            'ingreso': hres.cell(11, col).value, 'ahorro': hres.cell(12, col).value, 'retiro': hres.cell(13, col).value,
            'planeado': hres.cell(14, col).value, 'gastoReal': hres.cell(15, col).value, 'restante': hres.cell(16, col).value,
            'categorias': cats_mes,
        }
    # Lo que la API nueva DEBE dar con las fechas corregidas (calculado aquí, independiente del Worker)
    corregido = {}
    for abr, iso in MES_ISO.items():
        gs = [g for g in gastos if g['fecha'][:7] == iso]
        porcat = collections.defaultdict(int)
        for g in gs:
            porcat[g['cat']] += g['monto']
        ingreso = sum(int(m) for _, m in ingresos)
        ap = ahorro_hoja.get(abr, {}).get('aportado', 0); rt = ahorro_hoja.get(abr, {}).get('retiro', 0)
        gr = sum(g['monto'] for g in gs)
        corregido[abr] = {'ingreso': ingreso, 'ahorro': ap, 'retiro': rt, 'planeado': ingreso - ap, 'gastoReal': gr,
                          'restante': ingreso - ap + rt - gr,
                          'porCategoria': {k: v for k, v in porcat.items() if v > 0}}
    esperado = {
        'hoja': hoja, 'corregido': corregido,
        'totales': {'filasRegistro': len(gastos), 'sumaRegistro': sum(g['monto'] for g in gastos),
                    'sumaRegistroHoja': hr.cell(hr.max_row, 4).value, 'gastoReal6mHoja': hres.cell(fila_total_res, 10).value,
                    'categorias': len(cats), 'categoriasActivas': len(cats) - (1 if huerfana_id else 0), 'fijos': n_fijos, 'fijosPagados': n_pagados, 'fijosVinculados': n_vinculados,
                    'log': n_log, 'ahorroSaldoHoja': ha.cell(fila_total_aho, 5).value,
                    'comisiones': n_com, 'gastosComision': n_gcom,
                    'plantillas': {k: v for k, v in plantillas.items()}, 'generarDesde': generar_desde},
        'ahorro': ahorro_hoja,
        'comisiones': com_esperado,
    }
    (out / 'esperado.json').write_text(json.dumps(esperado, ensure_ascii=False, indent=1, default=str), encoding='utf-8')
    (out / 'reporte.txt').write_text('\n'.join(reporte) + '\n', encoding='utf-8')
    print(f"categorías={len(cats)} gastos={len(gastos)} plantillas={len(plantillas)} fijos={n_fijos} (pagados {n_pagados}, vinculados {n_vinculados}) "
          f"ingresos={len(ingresos)}x6 ahorro={len(ahorro_hoja)} log={n_log} comisiones={n_com} (gastos {n_gcom}) correcciones={len(reporte)}")


if __name__ == '__main__':
    main(sys.argv[1])
