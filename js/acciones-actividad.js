'use strict';
/* Botones (data-a) de la grabación de actividades con GPS (vistas/actividad.js). Se añaden a A, que está en acciones.js. */
Object.assign(A, {
  rcn: () => rutElegir(),
  rcopen: () => rutAbrir(),
  // Volver al panel sin parar la grabación: queda la barra «Grabando» abajo.
  rcmin: () => {
    document.querySelectorAll('.ov.recov').forEach(x => x.remove());
    rutMap = rutLine = rutMe = null;
    rutBrujula(false);
    rutBarra();
    render();
  },
  rcloc: () => {
    rutSigue = true;
    rutMapaMueve();
  },
  // Brújula (solo con el mapa girado): vuelve a «Norte arriba».
  rcnorte: () => rutRotSet('norte'),
  rcpau: () => {
    rutPausa(false);
    rutPinta();
  },
  rcres: () => {
    rutSigueRec();
    rutPinta();
  },
  // Descartar la actividad recién guardada (con «Deshacer»).
  rutdel: id => {
    const r = (RUT || []).find(x => x.id === id);
    if (!r) return;
    document.querySelectorAll('.ov').forEach(x => x.remove());
    RUT = RUT.filter(x => x.id !== id);
    rutUnir();
    hlPaint();
    let hecho = false;
    const borra = () => {
      if (hecho) return;
      hecho = true;
      try {
        localStorage.setItem(RUT_Q, JSON.stringify(JSON.parse(localStorage.getItem(RUT_Q) || '[]').filter(x => x.id !== id)));
      } catch (e) {}
      if (sb && user)
        sb.from('activity_track')
          .delete()
          .eq('id', id)
          .then(() => {});
    };
    const t = setTimeout(borra, 6500);
    toast('Actividad descartada', () => {
      clearTimeout(t);
      RUT = [r, ...RUT];
      rutUnir();
      hlPaint();
    });
  }
});
