// Franja «Cómo se vive la consulta»: lee el resumen publicado y solo aparece si existe y alcanza el mínimo.
(() => {
  "use strict";
  const O = window.OPINIONES, caja = document.getElementById("opiniones");
  if (!O || !O.activo || !caja) return;
  const val = v => !v ? null : "integerValue" in v ? +v.integerValue : "doubleValue" in v ? v.doubleValue
    : "stringValue" in v ? v.stringValue : v.arrayValue ? (v.arrayValue.values || []).map(val)
    : v.mapValue ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, val(x)])) : null;
  const el = (et, cl, tx) => { const e = document.createElement(et); if (cl) e.className = cl; if (tx != null) e.textContent = tx; return e; };
  const firma = c => c.forma === "nombre" ? c.nombre : c.forma === "inicial" ? c.nombre.replace(/\.?$/, ".") : "Consultante";

  fetch(O.rest + "/publico/resumen?key=" + O.firebase.apiKey).then(r => r.ok ? r.json() : null).then(d => {
    if (!d) return;
    const r = val({ mapValue: { fields: d.fields } });
    if (!(r.n >= O.minimo)) return;
    const cont = el("div", "contenedor"), t = el("div", "op-tarjeta");
    t.append(el("h2", "op-titulo", "Cómo se vive la consulta"));
    const cifras = el("dl", "op-cifras");
    const cifra = (grande, chico, txt) => {
      const g = el("div"), dd = el("dd"); dd.append(el("strong", "", grande), " ", el("span", "", chico));
      g.append(el("dt", "", txt), dd); cifras.append(g);
    };
    cifra(String(r.escucha), "de " + r.n, "se sintieron escuchados y respetados");
    cifra(String(r.importante), "de " + r.n, "trabajaron en lo que les importaba");
    cifra(r.general.toFixed(1).replace(".", ","), "sobre 5", "experiencia en general");
    t.append(cifras);
    const cs = (r.comentarios || []).filter(c => c && c.texto);
    if (cs.length) {
      const l = el("div", "op-comentarios");
      const pintar = lista => lista.forEach(c => {
        const f = el("figure"); f.append(el("blockquote", "", "«" + c.texto + "»"), el("figcaption", "", firma(c))); l.append(f);
      });
      pintar(cs.slice(0, 3)); t.append(l);
      if (cs.length > 3) {
        const b = el("button", "op-mas", "Ver los " + cs.length + " comentarios"); b.type = "button";
        b.onclick = () => { pintar(cs.slice(3)); b.remove(); }; t.append(b);
      }
    }
    t.append(el("p", "op-nota", "Reúne las " + r.n + " respuestas recibidas de personas que terminaron su proceso, " + r.periodo
      + ". Las dos primeras cifras cuentan a quienes marcaron 4 o 5 sobre 5."
      + (cs.length ? " Los comentarios se publican con autorización de quien los escribió." : "")));
    cont.append(t); caja.append(cont); caja.hidden = false;
  }).catch(() => {});
})();
