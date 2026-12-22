# Se ejecuta desde verificar.py --febrero, con el servidor en HOY_FORZADO=2027-02-10.
print('== Febrero 2027 (HOY_FORZADO)')
m = api('getMesesDisponibles')
check(m['meses'] == ['Sep', 'Oct', 'Nov', 'Dic', 'Ene', 'Feb'], f"ventana: {m['meses']}")
feb = api('getFijosEstado', {'mesAbr': 'Feb'})
cats = [i['categoria'] for i in feb['items']]
check('Comida gatas (bulto)' in cats, 'comida de gatas (cada 4 meses desde oct) sale en febrero')
check(api('getFijosEstado', {'mesAbr': 'Ene'})['total'] > 0, 'enero también existe')
check(api('getResumenMes', {'mesAbr': 'Dic'})['ingreso'] == ING, '"Dic" en febrero sigue siendo dic-2026')
a = api('getAhorroResumen')
check(a['meses'][-1]['mes'] == 'Feb' and a['meses'][-2]['mes'] == 'Ene' and a['meses'][0]['mes'] == 'Jul 26', f"ahorro: {[x['mes'] for x in a['meses']]}")
print(f"\n{len(fallas)} falla(s).")
