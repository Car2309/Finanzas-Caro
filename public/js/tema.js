/* Aplica el tema antes de pintar para que no parpadee; app.js lo vuelve a aplicar con todo. */
try { var t = localStorage.getItem('temaNombre'), m = localStorage.getItem('temaModo') || localStorage.getItem('tema') || 'auto';
  t = t || 'morado'; if (t !== 'dorado') document.body.dataset.tema = t;
  if (m === 'claro' || (m === 'auto' && matchMedia('(prefers-color-scheme: light)').matches)) document.body.classList.add('light'); } catch (e) {}
