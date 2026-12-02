'use strict';
/* Botones (data-a) de la sección «Menú» (vistas/comidas.js). Se añaden a A, que está en acciones.js. */
const ckGo = n => {
  ckW.paso = n;
  if (n === 3) ckW.idx = 0;
  render();
  window.scrollTo(0, 0);
};
Object.assign(A, {
  ckpaso: i => ckGo(+i),
  ckpers: i => {
    CK().pers = +i;
    save();
    ckGo(1);
  },
  ckwant: i => {
    ckW.want = i || '';
    ckGo(2);
  },
  ckhay: i => {
    ckSel.has(i) ? ckSel.delete(i) : ckSel.add(i);
    ckSelSave();
    render();
  },
  ckclr: () => {
    ckSel.clear();
    ckSelSave();
    render();
  },
  ckotra: () => {
    ckW.idx++;
    render();
  },
  ckr: i => ckDetail(i),
  ckmn: () => ckMineForm(),
  ckhidv: () => ckHidForm(),
  ckall: () => {
    ckB.all = true;
    render();
  },
  ckfil: i => {
    ckB.f = i || '';
    render();
  },
  ckfav: i => {
    const c = CK();
    c.fav = c.fav.includes(i) ? c.fav.filter(x => x !== i) : [...c.fav, i];
    ch();
    toast(c.fav.includes(i) ? 'Guardada en favoritas' : 'Quitada de favoritas');
  }
});
