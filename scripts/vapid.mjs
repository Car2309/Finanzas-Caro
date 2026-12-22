// Genera el par de llaves VAPID para las notificaciones push.
//
//   node scripts/vapid.mjs --local       -> escribe ambas en .dev.vars (pruebas con wrangler dev)
//   node scripts/vapid.mjs --produccion  -> las sube como secretos con `wrangler secret put`
//                                           (VAPID_PUBLICA y VAPID_PRIVADA), sin mostrarlas
//
// La privada nunca se imprime ni va al repo. Si se cambian las llaves, cada celular
// tiene que volver a activar las notificaciones en Ajustes.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { webcrypto as crypto } from 'node:crypto';

const modo = process.argv[2];
if (modo !== '--local' && modo !== '--produccion') {
  console.log('Uso: node scripts/vapid.mjs --local | --produccion');
  process.exit(1);
}

const b64url = (buf) => Buffer.from(buf).toString('base64url');
const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const publica = b64url(await crypto.subtle.exportKey('raw', par.publicKey));
const privada = (await crypto.subtle.exportKey('jwk', par.privateKey)).d;

if (modo === '--local') {
  const ruta = '.dev.vars';
  let txt = existsSync(ruta) ? readFileSync(ruta, 'utf8') : '';
  txt = txt.split(/\r?\n/).filter((l) => l && !/^VAPID_(PUBLICA|PRIVADA)=/.test(l)).join('\n');
  writeFileSync(ruta, `${txt}\nVAPID_PUBLICA=${publica}\nVAPID_PRIVADA=${privada}\n`);
  console.log('Llaves de prueba guardadas en .dev.vars (ignorado por git).');
  process.exit(0);
}

// Producción: las llaves van por stdin a wrangler, nunca a la pantalla.
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
for (const [nombre, valor] of [['VAPID_PUBLICA', publica], ['VAPID_PRIVADA', privada]]) {
  const r = spawnSync(npx, ['wrangler', 'secret', 'put', nombre], { input: valor, stdio: ['pipe', 'inherit', 'inherit'], shell: process.platform === 'win32' });
  if (r.status !== 0) {
    console.error(`No se pudo guardar ${nombre}. Vuelve a correr el comando.`);
    process.exit(1);
  }
}
console.log('\nListo: VAPID_PUBLICA y VAPID_PRIVADA quedaron como secretos del Worker.');
console.log('Ahora despliega con: npx.cmd wrangler deploy');
