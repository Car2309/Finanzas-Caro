"""Genera los íconos de la app (billetera morada sobre fondo morado oscuro).

Uso: python scripts/icono.py  -> escribe public/icon-192.png, icon-512.png,
icon-512-maskable.png y apple-touch-icon.png (180).
Dibuja a 4x y reduce para que los bordes queden suaves.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

RAIZ = Path(__file__).resolve().parent.parent / 'public'
FONDO = (23, 18, 37)
ORO = (176, 97, 242)
ORO_2 = (214, 170, 252)


def degradado_oro(w, h):
    """Degradado diagonal de oro claro (arriba-izq) a oro (abajo-der)."""
    g = Image.new('RGB', (w, h))
    px = g.load()
    for y in range(h):
        for x in range(w):
            t = (x + y) / (w + h)
            px[x, y] = tuple(int(ORO_2[i] + (ORO[i] - ORO_2[i]) * t) for i in range(3))
    return g


def dibujar(lado, escala_dibujo):
    """escala_dibujo: fracción del lado que ocupa la billetera (menor en maskable)."""
    S = lado * 4
    img = Image.new('RGB', (S, S), FONDO)

    # Brillo suave detrás (halo dorado muy tenue).
    halo = Image.new('L', (S, S), 0)
    ImageDraw.Draw(halo).ellipse([S * .18, S * .14, S * .82, S * .78], fill=60)
    halo = halo.filter(ImageFilter.GaussianBlur(S * .12))
    img = Image.composite(Image.new('RGB', (S, S), (48, 26, 72)), img, halo)

    # Máscara de la billetera (solo trazos), luego se rellena con el degradado.
    m = Image.new('L', (S, S), 0)
    d = ImageDraw.Draw(m)
    u = S * escala_dibujo / 10000  # unidad: la billetera mide ~100u = escala_dibujo% del lado
    cx, cy = S / 2, S / 2 + 7 * u  # la tarjeta sube el dibujo: se baja para centrarlo
    x0, x1 = cx - 50 * u, cx + 50 * u
    y0, y1 = cy - 30 * u, cy + 38 * u
    t = 7 * u  # grosor del trazo

    # Tarjeta asomándose por arriba (detrás del cuerpo).
    d.rounded_rectangle([x0 + 12 * u, y0 - 22 * u, x1 - 22 * u, y0 + 10 * u], radius=8 * u, outline=255, width=int(t))
    # Borrar la parte de la tarjeta que queda dentro del cuerpo.
    d.rounded_rectangle([x0 + t / 2, y0 + t / 2, x1 - t / 2, y1 - t / 2], radius=14 * u, fill=0)
    # Cuerpo.
    d.rounded_rectangle([x0, y0, x1, y1], radius=16 * u, outline=255, width=int(t))
    # Solapa/broche a la derecha.
    bx0 = cx + 18 * u
    d.rounded_rectangle([bx0, cy - 4 * u, x1 + 4 * u, cy + 24 * u], radius=10 * u, fill=0)
    d.rounded_rectangle([bx0, cy - 4 * u, x1 + 4 * u, cy + 24 * u], radius=10 * u, outline=255, width=int(t))
    r = 5 * u
    d.ellipse([bx0 + 14 * u - r, cy + 10 * u - r, bx0 + 14 * u + r, cy + 10 * u + r], fill=255)

    img.paste(degradado_oro(S, S), (0, 0), m)
    return img.resize((lado, lado), Image.LANCZOS)


def main():
    dibujar(512, 58).save(RAIZ / 'icon-512.png', optimize=True)
    dibujar(192, 58).save(RAIZ / 'icon-192.png', optimize=True)
    dibujar(180, 58).save(RAIZ / 'apple-touch-icon.png', optimize=True)
    # Maskable: Android recorta hasta un círculo del 80%, así que el dibujo va más pequeño.
    dibujar(512, 46).save(RAIZ / 'icon-512-maskable.png', optimize=True)
    print('Íconos generados en', RAIZ)


if __name__ == '__main__':
    main()
