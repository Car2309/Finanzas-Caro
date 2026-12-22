// Web Push sin dependencias: firma VAPID (ES256) y cifrado aes128gcm (RFC 8291 / 8188)
// con WebCrypto, que es lo que hay en Workers.

export interface Suscripcion {
  endpoint: string;
  p256dh: string; // clave pública del navegador, base64url (65 bytes sin comprimir)
  auth: string; // secreto del navegador, base64url (16 bytes)
}

export interface Vapid {
  publica: string; // base64url, 65 bytes (0x04 || x || y)
  privada: string; // base64url, 32 bytes (d)
  sujeto: string; // https://... o mailto:... (Apple lo exige)
}

const enc = new TextEncoder();

export function b64urlABytes(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4);
  return Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
}

export function bytesAB64url(b: ArrayBuffer | Uint8Array): string {
  const u = b instanceof Uint8Array ? b : new Uint8Array(b);
  let s = '';
  for (const x of u) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function unir(...partes: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(partes.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of partes) { out.set(p, o); o += p.length; }
  return out;
}

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, largo: number): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, largo * 8));
}

/** JWT VAPID firmado con la llave privada del servidor. */
async function jwtVapid(endpoint: string, v: Vapid): Promise<string> {
  const pub = b64urlABytes(v.publica);
  const jwk: JsonWebKey = {
    kty: 'EC', crv: 'P-256', d: v.privada,
    x: bytesAB64url(pub.slice(1, 33)), y: bytesAB64url(pub.slice(33, 65)), ext: true,
  };
  const llave = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const cab = bytesAB64url(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const cuerpo = bytesAB64url(enc.encode(JSON.stringify({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: v.sujeto,
  })));
  const firma = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, llave, enc.encode(`${cab}.${cuerpo}`));
  return `${cab}.${cuerpo}.${bytesAB64url(firma)}`;
}

/** Cifra el mensaje para ese navegador (un solo registro aes128gcm). */
async function cifrar(texto: string, s: Suscripcion): Promise<Uint8Array> {
  const uaPublica = b64urlABytes(s.p256dh);
  const secreto = b64urlABytes(s.auth);
  const efimera = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair;
  const asPublica = new Uint8Array((await crypto.subtle.exportKey('raw', efimera.publicKey)) as ArrayBuffer);
  const llaveUa = await crypto.subtle.importKey('raw', uaPublica, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const compartido = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: llaveUa } as unknown as SubtleCryptoDeriveKeyAlgorithm, efimera.privateKey, 256));

  const ikm = await hkdf(secreto, compartido, unir(enc.encode('WebPush: info\0'), uaPublica, asPublica), 32);
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(sal, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(sal, ikm, enc.encode('Content-Encoding: nonce\0'), 12);

  const llaveAes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const plano = unir(enc.encode(texto), new Uint8Array([2])); // 0x02 = último registro
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, llaveAes, plano));

  const rs = new Uint8Array([0, 0, 16, 0]); // tamaño de registro 4096
  return unir(sal, rs, new Uint8Array([asPublica.length]), asPublica, cifrado);
}

export interface ResultadoEnvio { ok: boolean; status: number; vencida: boolean; detalle?: string }

/** Envía un mensaje. vencida = el navegador ya no acepta esa suscripción (borrarla). */
export async function enviarPush(s: Suscripcion, datos: unknown, v: Vapid, ttlSeg = 6 * 3600): Promise<ResultadoEnvio> {
  const cuerpo = await cifrar(JSON.stringify(datos), s);
  const res = await fetch(s.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${await jwtVapid(s.endpoint, v)}, k=${v.publica}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(ttlSeg),
      Urgency: 'normal',
    },
    body: cuerpo,
  });
  const detalle = res.ok ? undefined : (await res.text().catch(() => '')).slice(0, 200);
  return { ok: res.ok, status: res.status, vencida: res.status === 404 || res.status === 410, detalle };
}
