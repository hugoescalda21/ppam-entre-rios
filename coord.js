/* =====================================================================
   PPAM Entre Ríos — Coordinación, administración y soporte.
   Se carga solo para coordinadores, administradores y soporte (app.js lo pide con cargarCoord()).
   Recibe de app.js lo que comparte (estado S y funciones comunes) y devuelve sus funciones.
   ===================================================================== */
window.PPAM_COORD = function (K) {
  'use strict';
  const { DOW, parseIso, I, esc, fmtDia, fmtHora, cap, S, ESTADOS, refrescar, $, MES, hoy, go, campRango, colorDe, fotoAttr, diasDe, turnosDelDia, cupoId, cupoDe, isoOf, yaEmpezo, iniciales, sinTilde, modal, busRecientes, busGuardar, sheet, NOTA_MAX, normCel, CEL_ERR, bindCel, toast, fTxt, uidGen, comoLlegarUrl, copiar, minutos, pad, addDays, registrarError, TIPOS, pTxt, linkCampana, fotoKey, render, cargarLeaflet, retiroLabel, VERSION, pantallaLabel, COMOD, metros, distTxt, KCOLORES, TIPOS_PUB, colorHex, kNombre, kNum, conPubs, cargarPubs, pubNombre, pubSub, tapaHTML, resumenItems, conMant, PROB_TIPOS, compartir } = K;
  const PC = () => !!(window.matchMedia && window.matchMedia('(min-width: 1100px)').matches);   // pantalla ancha (ver app.js)
  const fmtCorto = (s) => { const d = parseIso(s); return `${DOW[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`; };
  function achicar(file, max) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        let w = img.naturalWidth, h = img.naturalHeight; const k = Math.min(1, max / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(img, 0, 0, w, h);
        let q = 0.8, out = cv.toDataURL('image/jpeg', q);
        while (out.length > 380000 && q > 0.35) { q -= 0.1; out = cv.toDataURL('image/jpeg', q); }
        if (out.length > 440000) rej(new Error('grande')); else res(out);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('imagen')); };
      img.src = url;
    });
  }
  /* ---------- Ubicación ---------- */
  function parseMapsLink(txt) {
    let s = String(txt || '').trim(); try { s = decodeURIComponent(s); } catch (e) { /* tal cual */ }
    const m = s.match(/!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/) || s.match(/@(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/) ||
      s.match(/[?&](?:q|query|destination|daddr|ll|center)=(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/) || s.match(/^(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)$/);
    if (!m) return null;
    const lat = +m[1], lng = +m[2];
    return Math.abs(lat) > 90 || Math.abs(lng) > 180 ? null : { lat: +lat.toFixed(6), lng: +lng.toFixed(6) };
  }
  /* ---------- Días y turnos de una campaña ---------- */
  // Campaña de menos de una semana: los días que realmente tiene ([{ d: día de la semana, n: número de día }]); si dura 7 días o más, null
  function diasCorta(c) {
    if (!c.desde || !c.hasta || c.hasta < c.desde) return null;
    const a = parseIso(c.desde), b = parseIso(c.hasta), r = [];
    for (let x = new Date(a); x <= b && r.length < 8; x.setDate(x.getDate() + 1)) r.push({ d: x.getDay(), n: x.getDate() });
    return r.length < 7 ? r : null;
  }
  function guiaCoord() {
    try { if (localStorage.getItem('ppam-guia-coord')) return ''; } catch (e) { return ''; }
    return `<div class="cguia"><b>${I('star', 'width:16px;height:16px')}Cómo se usa Coordinación</b><ul><li><b>Quién va:</b> quiénes van a cada punto cada día, y la lista completa para compartir o imprimir.</li><li><b>Pedidos:</b> confirmá o no a quien se anotó. Con el botón verde le escribís por WhatsApp.</li><li><b>La lupa</b> (arriba): buscá un hermano, un punto o un turno, y anotá a alguien que no usa la app.</li></ul><button type="button" class="sbtn" data-cguia>Entendido</button></div>`;
  }
  function pedidoRow(p) {
    const c = S.campanas[p.cid] || {}, pt = (c.puntos || {})[p.punto] || {}, d = parseIso(p.fecha);
    return `<button type="button" class="row" data-go="#/t/${esc(p.id || '')}"><span class="dt${p.estado === 'confirmado' ? ' ok' : ''}"><small>${DOW[d.getDay()]}</small><b>${d.getDate()}</b></span><span class="tx"><b>${esc(cap(fmtDia(p.fecha)))} · ${esc(fmtHora(p.desde))} a ${esc(fmtHora(p.hasta))}</b><small>${esc(c.nombre || '')} · ${esc(pt.nombre || '')}</small></span><span class="tag ${esc(p.estado)}">${esc(ESTADOS[p.estado] || p.estado)}</span></button>`;
  }
  const notaHTML = (n, cls) => n ? `<div class="${cls || 'nota'}">${I('edit', 'width:15px;height:15px')}<span><b>Nota:</b> ${esc(n)}</span></div>` : '';
  /* ---------- Historial (auditoría): quién cambió o borró qué y cuándo. Solo se agregan líneas; nadie las edita ---------- */
  function auditar(cid, tipo, texto, extra) {
    if (!S.user) return Promise.resolve();
    const d = Object.assign({ cid: cid || '', tipo, texto: String(texto).slice(0, 400), por: S.user.email.toLowerCase(), uid: S.user.uid, at: S.ahora() }, extra || {});
    return S.db.collection('auditoria').doc(Date.now().toString(36) + Math.random().toString(36).slice(2, 8)).set(d).catch(e => console.error('auditoria', e));
  }
  const difTxt = (a, b) => { const mas = b.filter(x => !a.includes(x)), menos = a.filter(x => !b.includes(x)); return (mas.length ? ': agregó ' + mas.join(', ') : '') + (menos.length ? (mas.length ? '; sacó ' : ': sacó ') + menos.join(', ') : ''); };
  const tTxt = (c, t) => `${fmtHora(t.desde)}–${fmtHora(t.hasta)} del ${((c.puntos || {})[t.punto] || {}).nombre || 'punto'}`;
  const dTxt = (ds) => (ds || []).slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map(d => DOW[d]).join(', ');
  /* ---------- Coordinación ---------- */
  function misCampanas() { return Object.values(S.campanas).filter(c => S.isAdmin || S.coordDe.includes(c.id)).sort((a, b) => String(b.desde || '').localeCompare(String(a.desde || ''))); }
  // Los nombres de compañeros de turno se borran cuando el turno ya pasó (lo hace el coordinador al abrir su campaña)
  const limpiados = new Set();
  function limpiarCompaneros(cid) {
    if (limpiados.has(cid)) return; limpiados.add(cid);
    S.db.collection('companeros').where('cid', '==', cid).get().then(qs => qs.forEach(d => { const x = d.data(); if (x && x.fecha < hoy()) S.db.doc('companeros/' + d.id).delete().catch(() => {}); })).catch(() => {});
  }
  function listenCoord(cid) {
    if (S.coord.cid === cid) return;
    limpiarCompaneros(cid);
    S.coord.ent = {}; S.coord.prob = {};
    S.coord.unsub.forEach(f => f()); S.coord.unsub = []; S.coord.cid = cid; S.coord.pedidos = {}; S.coord.cupos = {};
    S.coord.unsub.push(S.db.collection('pedidos').where('cid', '==', cid).onSnapshot((qs) => { const o = {}; qs.forEach(d => { o[d.id] = d.data(); }); S.coord.pedidos = o; if (S.route.name === 'coord') refrescar(renderCoord); }, (e) => console.error(e)));
    S.coord.aud = {};
    S.coord.unsub.push(S.db.collection('problemas').where('cid', '==', cid).onSnapshot((qs) => { const o = {}; qs.forEach(d => { o[d.id] = d.data(); }); S.coord.prob = o; if (S.route.name === 'coord') refrescar(renderCoord); }, (e) => console.error(e)));
    { if (conPubs(S.campanas[cid])) cargarPubs().then(() => { if (S.route.name === 'coord') refrescar(renderCoord); }); S.coord.unsub.push(S.db.collection('entregas').where('cid', '==', cid).onSnapshot((qs) => { const o = {}; qs.forEach(d => { o[d.id] = d.data(); }); S.coord.ent = o; if (S.route.name === 'coord') refrescar(renderCoord); }, (e) => console.error(e))); }
    S.coord.unsub.push(S.db.collection('auditoria').where('cid', '==', cid).onSnapshot((qs) => { const o = {}; qs.forEach(d => { o[d.id] = d.data(); }); S.coord.aud = o; if (S.route.name === 'coord' && ((S.coord.tab === 'config' && S.coord.aj === 'hist') || S.coord.tab === 'informe')) refrescar(renderCoord); }, () => {}));
    S.coord.unsub.push(S.db.collection('cupos').where('cid', '==', cid).onSnapshot((qs) => { const o = {}; qs.forEach(d => { o[d.id] = d.data(); }); S.coord.cupos = o; if (S.route.name === 'coord') refrescar(renderCoord); }, (e) => console.error(e)));
  }
  /* ---------- Guía de la campaña (v64): qué datos faltan y el paso de publicarla. Solo mira lo que ya está cargado: no guarda nada. ---------- */
  const terminada = (c) => !!(c.hasta && c.hasta < hoy());
  function pasosCampana(c) {
    const ps = Object.keys(c.puntos || {}).map(id => Object.assign({ id }, c.puntos[id]));
    const ts = Object.values(c.turnos || {}).filter(t => (c.puntos || {})[t.punto]);
    const sinT = ps.filter(p => !ts.some(t => t.punto === p.id)), sinM = ps.filter(p => p.lat == null || p.lng == null);
    const nom = (L) => L.length === 1 ? L[0].nombre : L.length === 2 ? L[0].nombre + ' y ' + L[1].nombre : L.slice(0, 2).map(x => x.nombre).join(', ') + ' y ' + (L.length - 2) + ' más';
    const it = [], datos = !!(c.nombre && c.ciudad && c.desde && c.hasta);
    it.push({ k: 'datos', n: 'nec', ok: datos, t: 'Nombre, ciudad y fechas', s: datos ? `${c.ciudad} · ${campRango(c)}` : 'Completá la ciudad y las fechas', b: 'Completar' });
    it.push({ k: 'puntos', n: 'nec', ok: ps.length > 0, t: 'Puntos', s: ps.length ? (ps.length === 1 ? '1 punto: ' : ps.length + ' puntos: ') + nom(ps) : 'Agregá el primer punto: un carrito, un stand…', b: 'Agregar' });
    it.push({ k: 'turnos', n: 'nec', ok: ps.length > 0 && !sinT.length, t: 'Turnos en cada punto', s: !ps.length ? 'Primero cargá un punto' : sinT.length ? (sinT.length === 1 ? sinT[0].nombre + ' no tiene ninguno' : nom(sinT) + ' no tienen turnos') : (ts.length === 1 ? '1 turno cargado' : ts.length + ' turnos cargados'), b: 'Cargar', pid: sinT[0] && sinT[0].id, sinT: sinT.map(x => x.nombre), todos: ps.length > 0 && sinT.length === ps.length });
    it.push({ k: 'mapa', n: 'conv', ok: ps.length > 0 && !sinM.length, t: 'Puntos marcados en el mapa', s: (!ps.length ? 'Sin' : sinM.length ? (sinM.length === ps.length && ps.length > 1 ? `Faltan los ${ps.length}: sin` : 'Falta ' + nom(sinM) + ': sin') : '') + (ps.length && !sinM.length ? 'Todos marcados' : ' esto no hay "Cómo llegar" ni clima'), b: 'Marcar', pid: sinM[0] && sinM[0].id });
    it.push({ k: 'contacto', n: 'conv', ok: !!c.contacto, t: 'WhatsApp de contacto', s: c.contacto ? c.contacto : 'Para que avisen si no pueden ir', b: 'Agregar' });
    if (S.isAdmin && Array.isArray(S.coordEmails[c.id])) { const n = S.coordEmails[c.id].length; it.push({ k: 'coord', n: 'conv', ok: n > 0, t: 'Coordinadores', s: n ? (n === 1 ? '1 coordinador' : n + ' coordinadores') : 'Ninguno: solo los administradores pueden confirmar pedidos', b: 'Elegir' }); }
    it.push({ k: 'pub', n: 'pub', ok: c.activa !== false, t: c.activa !== false ? 'Publicada' : 'Publicar la campaña', s: c.activa !== false ? 'Se ve en el Inicio' : 'Aparece en el Inicio y los hermanos se pueden anotar', b: 'Publicar' });
    const carr = ps.some(p => p.tipo === 'carrito' || p.tipo === 'stand');
    const opc = [{ k: 'portada', ok: !!c.portada, t: 'Foto de portada' }, { k: 'fotos', ok: ps.length > 0 && ps.every(p => (p.fotos || []).length), t: 'Fotos de los puntos' }].concat(carr ? [{ k: 'deposito', ok: listaDep(c).length > 0, t: 'Depósito de los carritos' }] : []);
    const falt = it.filter(x => !x.ok);
    return { it, opc, falt, nec: falt.filter(x => x.n === 'nec'), oculta: c.activa === false };
  }
  function guiaCampanaHTML(c) {
    if (terminada(c)) return '';
    const g = pasosCampana(c), tot = g.it.length, nf = g.falt.length, opN = g.opc.filter(x => !x.ok).length;
    if (!nf && !S.coord.guiaVer) return `<div class="cpaso lista"><span class="mk">${I('check')}</span><span class="tx"><b>Publicada y completa</b><small>Se ve en el Inicio y los hermanos ya se pueden anotar${opN ? ' · ' + (opN === 1 ? '1 opcional sin cargar' : opN + ' opcionales sin cargar') : ''}</small></span><button type="button" class="linkish" data-gver>Ver</button></div>`;
    const tit = !nf ? 'La campaña está completa' : g.oculta ? (nf === 1 ? 'Lista para publicar' : `Faltan ${nf} pasos para abrir la campaña`) : (nf === 1 ? 'Falta 1 cosa para completar la campaña' : `Faltan ${nf} cosas para completar la campaña`);
    const sub = !nf ? 'Se ve en el Inicio y los hermanos ya se pueden anotar.' : g.oculta && nf === 1 ? 'Ya está todo. Publicala para que los hermanos la vean.' : 'Tocá cada una y te llevo al lugar donde se carga.';
    let h = `<div class="cpaso"><div class="hd"><div class="rg" style="--p:${Math.round((tot - nf) * 100 / tot)}"><span class="num">${tot - nf}/${tot}</span></div><div><b>${tit}</b><small>${sub}</small></div>${!nf ? '<button type="button" class="linkish" data-gver>Ocultar</button>' : ''}</div>`;
    const tn = g.it.find(x => x.k === 'turnos');
    if (g.oculta && nf > 1) h += `<div class="vis">${I('lock')}<span><b>Está oculta:</b> los hermanos todavía no la ven. Cuando esté lista, publicala con el último paso.</span></div>`;
    else if (!g.oculta && g.nec.length) h += `<div class="vis">${I('alert')}<span>Ya se ve en el Inicio, pero ${!tn.ok && tn.sinT.length && !tn.todos ? `en <b>${esc(tn.sinT.join(', '))}</b> todavía nadie se puede anotar` : 'todavía nadie se puede anotar'}.</span></div>`;
    h += g.it.map((x, i) => {
      const cls = x.ok ? 'ok' : x.n === 'nec' ? 'fa' : x.n === 'conv' ? 'cv' : 'pub';
      const tag = x.ok ? '' : x.n === 'nec' ? '<span class="tag2 n">Necesario</span>' : x.n === 'conv' ? '<span class="tag2 c">Conviene</span>' : '';
      return `<div class="it ${cls}"><span class="mk">${x.ok ? I('check') : x.n === 'pub' ? i + 1 : '!'}</span><span class="tx"><b>${esc(x.t)}</b><small>${tag}${esc(x.s)}</small></span>${x.ok ? (x.k === 'coord' ? `<button type="button" class="sbtn" data-acceso="${esc(c.id)}">${I('share', 'width:14px;height:14px')}Mandar acceso</button>` : '') : `<button type="button" class="sbtn${x.n === 'conv' ? '' : ' pri'}" data-paso="${x.k}" aria-label="${esc(x.b + ': ' + x.t)}">${esc(x.b)}</button>`}</div>`;
    }).join('');
    h += `<details class="gop"${S.coord.gopen ? ' open' : ''}><summary>Opcionales para que se vea mejor (${g.opc.length - opN} de ${g.opc.length})</summary><div class="opt">${g.opc.map(x => x.ok ? `<span class="y">${I('check')}${esc(x.t)}</span>` : `<button type="button" data-paso="${x.k}">+ ${esc(x.t)}</button>`).join('')}</div></details></div>`;
    return h;
  }
  function avisoGuia(c) {
    if (terminada(c)) return '';
    const g = pasosCampana(c), tn = g.it.find(x => x.k === 'turnos');
    if (g.oculta) {
      if (g.falt.length === 1) return `<div class="cbanner lista"><span><b>La campaña está oculta</b>Los hermanos todavía no la ven. Ya está lista para publicar.</span><button type="button" class="sbtn pri" data-paso="pub">Publicar</button></div>`;
      return `<div class="cbanner"><span><b>La campaña está oculta</b>Los hermanos todavía no la ven. Faltan ${g.falt.length} pasos${!tn.ok && tn.sinT.length ? ', entre ellos los turnos de ' + esc(tn.sinT.join(', ')) : ''}.</span><button type="button" class="sbtn pri" data-gir>Ver qué falta</button></div>`;
    }
    if (g.nec.length) return `<div class="cbanner"><span><b>A la campaña le faltan datos</b>${esc(g.nec[0].s)}: todavía nadie se puede anotar ahí.</span><button type="button" class="sbtn pri" data-gir>Completar</button></div>`;
    return '';
  }
  function etiquetaGuia(c) {
    if (terminada(c)) return '';
    const g = pasosCampana(c), n = g.falt.filter(x => x.k !== 'pub').length;
    if (g.oculta) return n ? `<span class="atag fa">Oculta · faltan ${n}</span>` : '<span class="atag pe">Oculta · lista para publicar</span>';
    return n ? `<span class="atag fa">Faltan ${n}</span>` : '<span class="atag ok">Lista</span>';
  }
  function irPaso(c, k) {
    const g = pasosCampana(c), x = g.it.concat(g.opc).find(y => y.k === k) || {};
    const ir = (aj, flash) => { S.sucio = false; S.coord.tab = 'config'; S.coord.aj = aj; if (flash) S.coord.flash = flash; renderCoord(); };
    if (k === 'pub') return publicarCampana(c);
    if (k === 'coord') return editarCoordinadores(c.id);
    if (k === 'datos') return ir('campana', 'cfCiu');
    if (k === 'contacto') { ir('campana', 'cfCon'); const e = $('cfCon'); if (e) e.focus({ preventScroll: true }); return; }
    if (k === 'portada') { ir('campana'); const e = document.querySelector('.cfcard'); if (e) e.scrollIntoView({ block: 'start' }); return; }
    if (k === 'puntos') { ir('puntos'); editarPunto(c, null); return; }
    if (k === 'turnos' || k === 'mapa') { ir('puntos', x.pid ? 'pc-' + x.pid : null); if (x.pid) { if (k === 'turnos') editarTurno(c, null, x.pid); else editarPunto(c, x.pid); } return; }
    if (k === 'fotos') { const pid = Object.keys(c.puntos || {}).find(id => !(c.puntos[id].fotos || []).length); ir('puntos', pid ? 'pc-' + pid : null); if (pid) editarPunto(c, pid); return; }
    if (k === 'deposito') { ir('puntos'); editarDeposito(c, null); }
  }
  function publicarCampana(c) {
    const g = pasosCampana(c), tn = g.it.find(x => x.k === 'turnos');
    const hacer = async (ov) => {
      if (ov) { if (ov.dataset.enviando) return; ov.dataset.enviando = '1'; }
      if (await guardarCampo(c, 'activa', true, 'Campaña publicada: ya se ve en el Inicio')) { auditar(c.id, 'cambio_campana', 'publicó la campaña'); if (ov) ov.remove(); }
      else if (ov) delete ov.dataset.enviando;
    };
    if (!g.nec.length) return hacer(null);
    const n0 = g.nec[0];
    const tit = n0.k === 'turnos' ? (tn.todos ? '¿Publicar sin turnos?' : tn.sinT.length === 1 ? '¿Publicar con un punto sin turnos?' : '¿Publicar con puntos sin turnos?') : n0.k === 'puntos' ? '¿Publicar sin puntos?' : '¿Publicar igual?';
    const txt = n0.k === 'turnos' && !tn.todos ? `La campaña va a aparecer en el Inicio. En <b>${esc(tn.sinT.join(', '))}</b> nadie se va a poder anotar hasta que le cargues los turnos. El resto ya funciona.` : n0.k === 'turnos' || n0.k === 'puntos' ? 'La campaña va a aparecer en el Inicio, pero nadie se va a poder anotar hasta que cargues los puntos y sus turnos.' : `La campaña va a aparecer en el Inicio. Falta: ${esc(n0.s)}.`;
    const CONV = { mapa: 'marcar los puntos en el mapa', contacto: 'cargar el WhatsApp de contacto', coord: 'elegir coordinadores' };
    const conv = g.falt.filter(x => x.n === 'conv').map(x => CONV[x.k]);
    const convTxt = conv.length ? `<div class="pav" style="margin:0 0 14px">${I('alert', 'width:14px;height:14px;flex-shrink:0;margin-top:1px')}<span>También conviene ${conv.length === 1 ? conv[0] : conv.slice(0, -1).join(', ') + ' y ' + conv[conv.length - 1]}. Se puede hacer después.</span></div>` : '';
    const fix = n0.k === 'turnos' ? 'Cargar los turnos primero' : n0.k === 'puntos' ? 'Cargar un punto primero' : 'Completar primero';
    const ov = sheet(`<h3>${tit}</h3><p class="hint">${txt}</p>${convTxt}<button type="button" class="btn" id="gpOk">Publicar igual</button><button type="button" class="btn alt" id="gpFix">${fix}</button>`);
    ov.querySelector('#gpOk').addEventListener('click', () => hacer(ov));
    ov.querySelector('#gpFix').addEventListener('click', () => { ov.remove(); irPaso(S.campanas[c.id] || c, n0.k); });
  }
  function bindGuia(c) {
    const tab = $('cTab'); if (!tab) return;
    tab.addEventListener('click', (e) => {
      const b = e.target.closest('[data-paso],[data-gver],[data-gir]'); if (!b) return;
      const cc = S.campanas[c.id] || c;
      if (b.dataset.paso) irPaso(cc, b.dataset.paso);
      else if (b.dataset.gver !== undefined) { S.coord.guiaVer = !S.coord.guiaVer; renderCoord(); }
      else { S.sucio = false; S.coord.tab = 'config'; renderCoord(); window.scrollTo(0, 0); }
    });
    const d = tab.querySelector('details.gop'); if (d) d.addEventListener('toggle', () => { S.coord.gopen = d.open; });
  }
  function cargarCoordsDe(c) {
    if (!S.isAdmin || c.id in S.coordEmails) return;
    S.coordCarg = S.coordCarg || {}; if (S.coordCarg[c.id]) return; S.coordCarg[c.id] = 1;
    S.db.doc('coordinadores/' + c.id).get().then(d => { S.coordEmails[c.id] = (d.exists && d.data().emails) || []; if (S.route.name === 'coord' && S.route.cid === c.id) refrescar(() => renderCoord()); }).catch(() => { /* sin la lista, la guía no muestra ese renglón */ });
  }
  function renderCoord() {
    if (!S.user) { $('app').innerHTML = '<div class="empty">Iniciá sesión para coordinar.</div><button type="button" class="btn" data-login>Iniciar sesión con Google</button>'; return; }
    const mias = misCampanas();
    if (!S.route.cid) {
      if (!mias.length && !S.isAdmin && S.isSoporte) { go('#/soporte'); return; }
      let h = '<div class="pcw ctop">' + tarjetaHermanos();
      h += S.isSoporte && !S.isAdmin ? `<button type="button" class="coordbar" data-go="#/soporte"><span class="n">${I('alert', 'width:15px;height:15px')}</span><span class="tx">Reportes y errores<small>Equipo de soporte</small></span>${I('chev')}</button>` : '';
      h += S.isAdmin ? `<button type="button" class="coordbar" data-go="#/admin"><span class="n">${I('grid', 'width:15px;height:15px')}</span><span class="tx">Administración<small>Campañas, coordinadores y congregaciones</small></span>${I('chev')}</button>` : '';
      h += '</div>' + (S.isAdmin ? '<div class="sec">Campañas</div>' : '');
      h += !mias.length && !S.isAdmin && S.isSoporte ? '' : mias.length ? '<div class="pcw ccs">' + mias.map(c => `<button type="button" class="cc camp" data-go="#/coord/${esc(c.id)}"><span class="th"${fotoAttr(c.id, c.portada, `background-image:${colorDe(c)};`)}></span><span class="tx"><b>${esc(c.nombre)}</b><small>${esc(c.ciudad || '')} · ${esc(campRango(c))}</small></span>${I('chev')}</button>`).join('') + '</div>' : '<div class="card"><div class="empty">No coordinás ninguna campaña todavía.</div></div>';
      $('app').innerHTML = h; return;
    }
    const c = S.campanas[S.route.cid];
    if (!c || !(S.isAdmin || S.coordDe.includes(c.id))) { $('app').innerHTML = '<div class="empty">No coordinás esa campaña.</div>'; return; }
    listenCoord(c.id);
    const peds = Object.keys(S.coord.pedidos).map(id => Object.assign({ id }, S.coord.pedidos[id]));
    const pend = peds.filter(p => p.estado === 'pendiente' && p.fecha >= hoy()).sort((a, b) => String(a.creado).localeCompare(String(b.creado)));
    const dias = diasDe(c);
    let total = 0, ocup = 0;
    dias.forEach(d => turnosDelDia(c, d).forEach(t => { total += cupoDe(c, t); ocup += Math.min(cupoDe(c, t), Object.values((S.coord.cupos[cupoId(c.id, d, t.id)] || {}).ocupados || {}).filter(v => v === 'c').length); }));
    const personas = new Set(peds.filter(p => p.estado === 'confirmado').map(p => p.uid)).size;
    let h = `<div class="kpis"><div class="kpi hl"><b class="num">${pend.length}</b><span>por confirmar</span></div><div class="kpi"><b class="num">${total ? Math.round(ocup * 100 / total) : 0}%</b><span>cubierto de hoy al ${esc(c.hasta ? parseIso(c.hasta).getDate() + ' ' + MES[parseIso(c.hasta).getMonth()].slice(0, 3) : 'final')}</span></div><div class="kpi"><b class="num">${personas}</b><span>${personas === 1 ? 'hermano confirmado' : 'hermanos confirmados'}</span></div></div>`;
    const tabs = [['dia', 'Quién va'], ['cobertura', 'Cobertura'], ['pedidos', 'Pedidos'], ['informe', 'Informe'], ['config', 'Ajustes']];
    h += `<div id="cTab"><div class="tabs">${tabs.map(([k, l]) => `<button type="button" class="${S.coord.tab === k ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>`;
    cargarCoordsDe(c);
    if (S.coord.tab === 'pedidos') h += guiaCoord() + coordPedidos(c, pend, peds);
    else if (S.coord.tab === 'cobertura') h += coordCobertura(c, dias);
    else if (S.coord.tab === 'dia') h += avisoGuia(c) + guiaCoord() + coordDia(c, dias, peds);
    else if (S.coord.tab === 'informe') h += coordInforme(c);
    else h += guiaCampanaHTML(c) + coordConfig(c);
    $('app').innerHTML = h + '</div>';
    if (S.coord.tab === 'config' || S.coord.tab === 'dia') bindGuia(c);
    if (S.coord.tab === 'config') bindConfig(c);
    if (S.coord.tab === 'pedidos') bindBuscaConf();
    if (S.coord.tab === 'informe') bindInforme(c);
    if (S.coord.flash) { const e = document.getElementById(S.coord.flash); if (e) { e.scrollIntoView({ block: 'center' }); e.classList.add('flash'); S.coord.flashV = [S.coord.flash, Date.now() + 2500]; S.coord.flash = null; } }
    else if (S.coord.flashV && Date.now() < S.coord.flashV[1]) { const e = document.getElementById(S.coord.flashV[0]); if (e) e.classList.add('flash'); }
  }
  function cargarBusqueda() {
    const cs = misCampanas().filter(c => !c.hasta || c.hasta >= isoOf(new Date(Date.now() - 30 * 864e5)));
    if (S.bus.cargando) return S.bus.cargando;
    if (Date.now() - S.bus.t < 5 * 60e3) return Promise.resolve();
    S.bus.err = false;
    S.bus.cargando = Promise.all(cs.map(c => Promise.all([S.db.collection('pedidos').where('cid', '==', c.id).get(), S.db.collection('cupos').where('cid', '==', c.id).get()]).then(([qp, qc]) => {
      const a = []; qp.forEach(d => a.push(Object.assign({ id: d.id }, d.data()))); S.bus.peds[c.id] = a;
      const o = {}; qc.forEach(d => { o[d.id] = d.data(); }); S.bus.cupos[c.id] = o;
    }).catch(e => { console.error(e); S.bus.err = true; }))).then(() => { if (!S.bus.err) S.bus.t = Date.now(); S.bus.cargando = null; });
    return S.bus.cargando;
  }
  const busPeds = (cid) => S.coord.cid === cid && Object.keys(S.coord.pedidos).length ? Object.keys(S.coord.pedidos).map(id => Object.assign({ id }, S.coord.pedidos[id])) : (S.bus.peds[cid] || []);
  const busCupos = (cid) => S.coord.cid === cid && Object.keys(S.coord.cupos).length ? S.coord.cupos : (S.bus.cupos[cid] || {});
  const sumarDias = (iso, n) => { const x = parseIso(iso); x.setDate(x.getDate() + n); return isoOf(x); };
  function busTurnoFila(c, d, t, extra) {
    const p = (c.puntos || {})[t.punto] || {}, n = cupoDe(c, t), oc = Object.values((busCupos(c.id)[cupoId(c.id, d, t.id)] || {}).ocupados || {}), falta = Math.max(0, n - oc.length), x = parseIso(d);
    return `<button type="button" class="bsr" data-bir="${esc(c.id)}|${d}|${esc(t.id)}"><span class="f"><small>${DOW[x.getDay()]}</small><b class="num">${x.getDate()}</b><small>${MES[x.getMonth()].slice(0, 3)}</small></span><span class="tx"><b class="num">${esc(fmtHora(t.desde))} a ${esc(fmtHora(t.hasta))} · ${esc(p.nombre || '')}</b><small>${esc(c.nombre)}${extra ? ' · ' + extra : ''}</small></span><span class="st ${falta ? 'fa' : 'ok'}">${falta ? (falta === 1 ? 'Falta 1' : 'Faltan ' + falta) : 'Completo'}</span></button>`;
  }
  function busAtajo(k) {
    const cs = misCampanas(), hoyS = hoy();
    if (k === 'pend') {
      const ps = []; cs.forEach(c => busPeds(c.id).filter(p => p.estado === 'pendiente' && p.fecha >= hoyS).forEach(p => ps.push([c, p])));
      ps.sort((a, b) => (a[1].fecha + a[1].desde).localeCompare(b[1].fecha + b[1].desde));
      return `<div class="bsg">Por confirmar (${ps.length})</div>` + (ps.length ? ps.map(([c, p]) => busTurnoFila(c, p.fecha, Object.assign({ id: p.tid }, (c.turnos || {})[p.tid] || { punto: p.punto, desde: p.desde, hasta: p.hasta }), esc(p.nombre + ' ' + p.apellido))).join('') : '<div class="bs0">No hay pedidos por confirmar.</div>');
    }
    const d = k === 'hoy' ? hoyS : sumarDias(hoyS, 1), filas = [];
    cs.forEach(c => { if (diasDe(c).includes(d)) turnosDelDia(c, d).filter(t => !yaEmpezo(d, t)).forEach(t => { const oc = Object.values((busCupos(c.id)[cupoId(c.id, d, t.id)] || {}).ocupados || {}); if (oc.length < cupoDe(c, t)) filas.push([c, t]); }); });
    filas.sort((a, b) => a[1].desde.localeCompare(b[1].desde));
    return `<div class="bsg">Faltan ${k === 'hoy' ? 'hoy' : 'mañana'} · ${esc(cap(fmtDia(d)))}</div>` + (filas.length ? filas.map(([c, t]) => `<div class="bsrw">${busTurnoFila(c, d, t)}<button type="button" class="sbtn anot" data-banot="${esc(c.id)}|${d}|${esc(t.id)}">${I('plus', 'width:14px;height:14px')}Anotar</button></div>`).join('') : '<div class="bs0">Todo cubierto.</div>');
  }
  function busResultados(q0) {
    const q = sinTilde(q0), dig = q.replace(/\D/g, ''), cs = misCampanas(), hoyS = hoy();
    if (q.length < 2) return '';
    let h = '';
    // Hermanos (exactos; si no hay y parece un nombre, parecidos y "anotar a alguien nuevo")
    const per = {}, todos = {};
    const okE = (p) => p.estado === 'confirmado' || p.estado === 'pendiente';
    const coincide = (p) => sinTilde(p.nombre + ' ' + p.apellido).includes(q) || sinTilde(p.apellido + ' ' + p.nombre).includes(q) || (dig.length >= 3 && !/[a-z]/.test(q) && String(p.celular || '').replace(/\D/g, '').includes(dig));
    cs.forEach(c => busPeds(c.id).filter(okE).forEach(p => { const k = p.uid || p.nombre + p.apellido; (todos[k] = todos[k] || []).push([c, p]); if (coincide(p)) (per[k] = per[k] || []).push([c, p]); }));
    const diasPal = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'hoy', 'manana'];
    const pareceNombre = /^[a-zñ' .-]{3,}$/.test(q) && !diasPal.some(x => x.startsWith(q)) && !cs.some(c => sinTilde(c.nombre + ' ' + (c.ciudad || '')).includes(q) || Object.values(c.puntos || {}).some(pt => sinTilde([pt.nombre, pt.detalle, pt.direccion].join(' ')).includes(q)));
    let ks = Object.keys(per), parecidos = false;
    if (!ks.length && pareceNombre) {
      const ws = q.split(/\s+/).filter(w => w.length >= 3);
      ks = Object.keys(todos).filter(k => { const p0 = todos[k][0][1], ts = sinTilde(p0.nombre + ' ' + p0.apellido).split(/\s+/); return ws.length && ws.every(w => ts.some(t => lev(w, t) <= (w.length >= 6 ? 2 : 1) || (t.length > 3 && w.startsWith(t.slice(0, Math.max(4, t.length - 1)))))); });
      ks.forEach(k => { per[k] = todos[k]; }); parecidos = ks.length > 0;
    }
    ks.sort((a, b) => (per[a][0][1].nombre + per[a][0][1].apellido).localeCompare(per[b][0][1].nombre + per[b][0][1].apellido));
    S.bus.per = per;
    if (!Object.keys(per).length && pareceNombre || parecidos) h += `<div class="bsnew"><b>No hay nadie con “${esc(q0.trim())}”${parecidos ? '. ¿Es alguno de estos?' : '.'}</b>${parecidos ? '' : '<span>Si no se anotó nunca, lo podés anotar vos.</span>'}<button type="button" class="btn${parecidos ? ' alt' : ''}" data-bnuevo="${esc(q0.trim())}">${I('plus')}${parecidos ? 'No, anotar a alguien nuevo' : 'Anotar a ' + esc(capNombre(q0.trim()))}</button></div>`;
    if (ks.length) h += `<div class="bsg">${parecidos ? 'Parecidos' : 'Hermanos'}</div>` + ks.slice(0, 15).map(k => {
      const l = per[k].sort((a, b) => (a[1].fecha + a[1].desde).localeCompare(b[1].fecha + b[1].desde)), p0 = l[0][1], wa = String(p0.celular || '').replace(/\D/g, ''), varias = new Set(l.map(x => x[0].id)).size > 1;
      return `<div class="bsh"><div class="t"><span class="ini">${esc(iniciales(p0.nombre + ' ' + p0.apellido))}</span><div class="who"><b>${esc(p0.nombre)} ${esc(p0.apellido)}</b><small>${esc(p0.congregacion)} · <span class="num">${esc(p0.celular || '')}</span></small></div>${wa ? `<a class="wa" href="https://wa.me/${wa.length === 10 ? '549' + wa : wa}" target="_blank" rel="noopener" aria-label="WhatsApp">${I('chat')}</a>` : ''}<button type="button" class="sbtn anot" data-bturno="${esc(k)}">${I('plus', 'width:14px;height:14px')}Turno</button></div>${l.map(([c, p]) => { const x = parseIso(p.fecha), pt = (c.puntos || {})[p.punto] || {}, pas = p.fecha < hoyS;
        return `<button type="button" class="bt${pas ? ' pas' : ''}" data-bir="${esc(c.id)}|${esc(p.fecha)}|${esc(p.tid)}"><span class="f"><small>${DOW[x.getDay()]}</small><b class="num">${x.getDate()}</b><small>${MES[x.getMonth()].slice(0, 3)}</small></span><span class="tx"><b class="num">${esc(fmtHora(p.desde))} a ${esc(fmtHora(p.hasta))}</b><small>${esc(pt.nombre || '')}${varias || cs.length > 1 ? ' · ' + esc(c.nombre) : ''}</small></span><span class="tag ${p.estado}">${pas ? 'Ya pasó' : p.estado === 'confirmado' ? 'Confirmado' : 'Por confirmar'}</span></button>`; }).join('')}</div>`;
    }).join('');
    if (ks.length && !parecidos && pareceNombre) h += `<button type="button" class="linkish bsnl" data-bnuevo="${esc(q0.trim())}">¿No es ninguno? Anotar a alguien nuevo</button>`;
    // Campañas
    const camps = cs.filter(c => sinTilde(c.nombre + ' ' + (c.ciudad || '') + ' ' + (c.lugar || '')).includes(q));
    if (camps.length) h += `<div class="bsg">Campañas</div>` + camps.slice(0, 8).map(c => `<button type="button" class="bsr" data-go="#/coord/${esc(c.id)}"><span class="th"${fotoAttr(c.id, c.portada, `background-image:${colorDe(c)};`)}></span><span class="tx"><b>${esc(c.nombre)}</b><small>${esc(c.ciudad || '')} · ${esc(campRango(c))}</small></span>${I('chev')}</button>`).join('');
    // Puntos
    const pts = []; cs.forEach(c => Object.keys(c.puntos || {}).forEach(pid => { const p = c.puntos[pid]; if (sinTilde([p.nombre, p.detalle, p.direccion].join(' ')).includes(q)) pts.push([c, pid, p]); }));
    if (pts.length) h += `<div class="bsg">Puntos</div>` + pts.slice(0, 10).map(([c, pid, p]) => { const nt = Object.values(c.turnos || {}).filter(t => t.punto === pid).length;
      return `<button type="button" class="bsr" data-bpt="${esc(c.id)}|${esc(pid)}"><span class="th ic2"${fotoAttr(c.id, (p.fotos || [])[0])}>${I(p.tipo === 'stand' ? 'stand' : p.tipo === 'carrito' ? 'cart' : 'pin')}</span><span class="tx"><b>${esc(p.nombre)}</b><small>${p.detalle ? esc(p.detalle) + ' · ' : ''}${esc(c.nombre)} · ${nt === 1 ? '1 turno' : nt + ' turnos'}</small></span>${I('chev')}</button>`; }).join('');
    // Turnos: por hora ("8:30", "18") o por día ("sábado", "hoy", "mañana")
    let filas = [];
    const mh = q.match(/^(\d{1,2})(?::(\d{2}))?(?:\s*hs?)?$/), dias = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'], dw = dias.findIndex(x => x.startsWith(q) && q.length >= 3);
    if (mh) {
      const hh = String(mh[1]).padStart(2, '0') + (mh[2] ? ':' + mh[2] : '');
      cs.forEach(c => { const ds = diasDe(c).slice(0, 7); ds.forEach(d => turnosDelDia(c, d).filter(t => t.desde.startsWith(hh)).forEach(t => filas.push([c, d, t]))); });
    } else if (dw >= 0 || q === 'hoy' || q === 'manana') {
      cs.forEach(c => { const d = q === 'hoy' ? hoyS : q === 'manana' ? sumarDias(hoyS, 1) : diasDe(c).find(x => parseIso(x).getDay() === dw); if (d && diasDe(c).includes(d)) turnosDelDia(c, d).forEach(t => filas.push([c, d, t])); });
    }
    filas.sort((a, b) => (a[1] + a[2].desde).localeCompare(b[1] + b[2].desde));
    if (filas.length) h += `<div class="bsg">Turnos</div>` + filas.slice(0, 20).map(([c, d, t]) => busTurnoFila(c, d, t)).join('');
    return h || `<div class="bs0">Nada con “${esc(q0.trim())}”. Probá con un nombre, un celular, un punto, una ciudad, un horario (8:30) o un día (sábado).</div>`;
  }
  function abrirBuscadorCoord() {
    const ov = document.createElement('div'); ov.className = 'bsov';
    ov.innerHTML = `<div class="bsbox" aria-label="Buscar hermanos, puntos o turnos"><div class="bsin">${I('search')}<input id="bsQ" type="search" aria-label="Buscar hermano, punto o turno" placeholder="Buscar hermano, punto o turno" autocomplete="off" enterkeyhint="search"><button type="button" class="bsx" data-bscerrar aria-label="Cerrar">Cerrar</button></div><div class="bsres" id="bsR"></div></div>`;
    document.body.appendChild(ov); modal(ov, ov.querySelector('.bsbox'));
    const inp = ov.querySelector('#bsQ'), res = ov.querySelector('#bsR');
    let atajo = null, timer = null;
    const pinta = () => {
      const q = inp.value;
      if (q.trim().length >= 2) { atajo = null; res.innerHTML = busResultados(q); return; }
      const pend = misCampanas().reduce((a, c) => a + busPeds(c.id).filter(p => p.estado === 'pendiente' && p.fecha >= hoy()).length, 0), rec = busRecientes();
      res.innerHTML = `<div class="bsch"><button type="button" data-bsat="pend" class="${atajo === 'pend' ? 'on' : ''}">Por confirmar${pend ? ` <b>${pend}</b>` : ''}</button><button type="button" data-bsat="hoy" class="${atajo === 'hoy' ? 'on' : ''}">Faltan hoy</button><button type="button" data-bsat="man" class="${atajo === 'man' ? 'on' : ''}">Faltan mañana</button></div>` + (S.bus.err ? '<div class="bs0 err">No se pudo cargar todo: algunos resultados pueden faltar. Cerrá y abrí la lupa para reintentar.</div>' : '') +
        (atajo ? busAtajo(atajo) : (rec.length ? `<div class="bsg">Búsquedas recientes</div>${rec.map(r => `<button type="button" class="bsrec" data-bsrec="${esc(r)}">${I('clock', 'width:15px;height:15px')}${esc(r)}</button>`).join('')}` : '<div class="bs0">Escribí un nombre, un celular, un punto, una ciudad, un horario (8:30) o un día (sábado).</div>'));
    };
    pinta(); setTimeout(() => inp.focus(), 50);
    if (S.bus.t === 0) res.insertAdjacentHTML('afterbegin', '<div class="bscarga">Cargando…</div>');
    cargarBusqueda().then(() => { if (ov.isConnected) pinta(); });
    inp.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(pinta, 120); });
    const cerrar = () => { ov.remove(); };
    ov.addEventListener('click', (e) => {
      const b = e.target.closest('button, a'); if (!b) { if (e.target === ov) cerrar(); return; }
      const d = b.dataset;
      if (d.bscerrar !== undefined) { cerrar(); return; }
      if (d.bsat) { atajo = atajo === d.bsat ? null : d.bsat; pinta(); return; }
      if (d.bsrec) { inp.value = d.bsrec; pinta(); return; }
      if (d.bir) { e.stopPropagation(); busGuardar(inp.value); const [cid, f, tid] = d.bir.split('|'); cerrar(); S.coord.dia = f; S.coord.tab = 'dia'; S.coord.diaF = 'todos'; S.coord.flash = 'dt-' + tid; if (S.route.name === 'coord' && S.route.cid === cid) renderCoord(); else go('#/coord/' + cid); return; }
      if (d.bnuevo !== undefined) { e.stopPropagation(); busGuardar(inp.value); const qq = d.bnuevo; cerrar(); nuevoHermano(qq); return; }
      if (d.bturno) { e.stopPropagation(); busGuardar(inp.value); const l = (S.bus.per || {})[d.bturno]; if (!l) return; const ult = l.slice().sort((a, b) => String(b[1].creado || '').localeCompare(String(a[1].creado || '')))[0]; const p0 = ult[1]; cerrar(); elegirLugares(ult[0], { nombre: p0.nombre, apellido: p0.apellido, congregacion: p0.congregacion, celular: p0.celular || '', uid: /^m-/.test(p0.uid || '') ? p0.uid : '' }, null); return; }
      if (d.banot) { e.stopPropagation(); const [cid, f, tid] = d.banot.split('|'); cerrar(); anotarHermano(S.campanas[cid], tid, f, () => { S.coord.tab = 'dia'; S.coord.dia = f; S.coord.diaF = 'todos'; S.coord.flash = 'dt-' + tid; if (S.route.name === 'coord' && S.route.cid === cid) renderCoord(); else go('#/coord/' + cid); }); return; }
      if (d.bpt) { e.stopPropagation(); busGuardar(inp.value); const [cid, pid] = d.bpt.split('|'); cerrar(); S.coord.tab = 'config'; S.coord.aj = 'puntos'; S.coord.flash = 'pc-' + pid; if (S.route.name === 'coord' && S.route.cid === cid) renderCoord(); else go('#/coord/' + cid); return; }
      if (d.go) { busGuardar(inp.value); cerrar(); }
    });
    ov.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrar(); });
  }
  const waUrl = (cel) => { const x = String(cel || '').replace(/\D/g, ''); return 'https://wa.me/' + (x.length === 10 ? '549' + x : x); };
  function personaCoord(q) { const wa = waUrl; return `<div class="dp ${q.estado === 'confirmado' ? 'c' : 'p'}"><span class="mk">${q.estado === 'confirmado' ? I('check', 'width:13px;height:13px;stroke-width:3') : ''}</span><div class="who"><b>${esc(q.nombre)} ${esc(q.apellido)}</b><small>${esc(q.congregacion)}${q.estado === 'pendiente' ? ' · <em>por confirmar</em>' : ''}${q.manual ? ' · <span class="man">cargado por coordinador</span>' : ''}</small></div>${q.celular ? `<a class="wa" href="${wa(q.celular)}" target="_blank" rel="noopener" aria-label="WhatsApp de ${esc(q.nombre)}">${I('chat')}</a>` : ''}${q.estado === 'confirmado' ? `<button type="button" class="sbtn mas3" data-pmenu="${esc(q.id)}" aria-label="Opciones de ${esc(q.nombre)} ${esc(q.apellido)}">•••</button>` : ''}${q.estado === 'pendiente' ? `<div class="bb"><button type="button" class="sbtn nk" data-rechazar="${esc(q.id)}">No</button><button type="button" class="sbtn pri" data-confirmar="${esc(q.id)}">Confirmar</button></div>` : ''}${q.nota ? `<div class="nota chica">${I('edit', 'width:14px;height:14px')}<span><b>${esc(q.nombre)}:</b> ${esc(q.nota)}</span></div>` : ''}</div>`; }
  // Hermanos ya conocidos (anotados en las campañas que coordina), para completar los datos con un toque
  function conocidos() {
    const m = {};
    const add = (p) => { if (!p || !p.nombre) return; const k = sinTilde(p.nombre + ' ' + p.apellido) + '|' + String(p.celular || '').replace(/\D/g, ''); const prev = m[k]; if (!prev || String(p.creado || '') > String(prev.creado || '')) m[k] = p; };
    Object.values(S.coord.pedidos || {}).forEach(add);
    Object.values(S.bus.peds || {}).forEach(l => l.forEach(add));
    return Object.values(m);
  }
  function bindAutocompletar(ov, c) {
    if (!S.bus.t) cargarBusqueda();
    const q = (x) => ov.querySelector(x), box = q('#aSug');
    const pinta = () => {
      const t = sinTilde(q('#aNom').value + ' ' + q('#aApe').value);
      if (t.length < 2) { box.classList.add('hidden'); return; }
      const l = conocidos().filter(p => sinTilde(p.nombre + ' ' + p.apellido).includes(t) || sinTilde(p.apellido + ' ' + p.nombre).includes(t) || t.split(' ').every(w => sinTilde(p.nombre + ' ' + p.apellido).includes(w))).slice(0, 5);
      box.innerHTML = l.map((p, i) => `<button type="button" data-sug="${i}"><span class="ini">${esc(iniciales(p.nombre + ' ' + p.apellido))}</span><span class="tx"><b>${esc(p.nombre)} ${esc(p.apellido)}</b><small>${esc(p.congregacion)}${p.celular ? ' · ' + esc(p.celular) : ''}</small></span></button>`).join('');
      box.classList.toggle('hidden', !l.length);
      box.querySelectorAll('[data-sug]').forEach(b => b.addEventListener('click', () => {
        const p = l[+b.dataset.sug];
        q('#aNom').value = p.nombre; q('#aApe').value = p.apellido; q('#aCel').value = p.celular || ''; q('#aNom').dataset.uid = /^m-/.test(p.uid || '') ? p.uid : '';
        const sel = q('#aCong'); if ([...sel.options].some(o => o.value === p.congregacion || o.text === p.congregacion)) { sel.value = p.congregacion; q('#aOtraF').classList.add('hidden'); } else { sel.value = '__otra'; q('#aOtra').value = p.congregacion; q('#aOtraF').classList.remove('hidden'); }
        box.classList.add('hidden'); q('#aGo').focus();
      }));
    };
    q('#aNom').addEventListener('input', pinta); q('#aApe').addEventListener('input', pinta);
  }
  /* ---------- El coordinador anota a un hermano que no usa la app: queda confirmado ---------- */
  function anotarHermano(c, tid, fecha, volver) {
    const t = c && c.turnos[tid] && Object.assign({ id: tid }, c.turnos[tid]); if (!t) return;
    const p = c.puntos[t.punto] || {};
    const congs = (S.publico.congregaciones || []).slice().sort((a, b) => a.localeCompare(b, 'es'));
    const ov = sheet(`<h3>Anotar a un hermano</h3><p class="hint">Para quien no puede usar la app. Queda <b>confirmado</b> y se lo podés avisar por WhatsApp.</p>
      <div class="sum"><div>${I('cal')}${esc(cap(fmtDia(fecha)))}</div><div>${I('clock')}<span class="num">${esc(t.desde)} – ${esc(t.hasta)}</span></div><div>${I(p.tipo === 'carrito' ? 'cart' : p.tipo === 'stand' ? 'stand' : 'pin')}${esc(p.nombre || '')}</div><div class="cqs ya">${I('users')}<span><em>${quienesEn(c.id, fecha, tid).length === 1 ? 'Ya va:' : quienesEn(c.id, fecha, tid).length ? 'Ya van:' : ''}</em> ${conQuienHTML(quienesEn(c.id, fecha, tid), '')}</span></div></div>
      <div class="two"><div class="fld"><label for="aNom">Nombre</label><input id="aNom" autocomplete="off"></div><div class="fld"><label for="aApe">Apellido</label><input id="aApe" autocomplete="off"></div></div><div class="sug hidden" id="aSug"></div>
      <div class="fld"><label for="aCong">Congregación</label><select id="aCong">${congs.length ? '<option value="">Elegí la congregación</option>' : ''}${congs.map(x => `<option>${esc(x)}</option>`).join('')}<option value="__otra">Otra…</option></select></div>
      <div class="fld hidden" id="aOtraF"><label for="aOtra">¿Cuál?</label><input id="aOtra" placeholder="Nombre de la congregación y ciudad"></div>
      <div class="fld"><label for="aCel">Celular (WhatsApp) <span class="opc">(opcional)</span></label><input id="aCel" type="tel" autocomplete="off" placeholder="343 555-0000"><small class="celok" id="aCelOk"></small></div>
      <div class="fld"><label for="aNota">Nota <span class="opc">(opcional)</span></label><textarea id="aNota" rows="2" maxlength="${NOTA_MAX}" placeholder="Por ejemplo: avisarle por teléfono fijo, viene con su esposa…"></textarea></div>
      <p class="err hidden" id="aErr"></p>
      <button type="button" class="btn" id="aGo">Anotar y confirmar</button><button type="button" class="btn alt" data-cerrar id="aCancel">Cancelar</button>`);
    const q = (x) => ov.querySelector(x);
    if (volver) q('#aCancel').addEventListener('click', () => setTimeout(volver, 0));
    bindAutocompletar(ov, c);
    bindCel(q('#aCel'), q('#aCelOk'));
    const marcaFam = () => { const ap = sinTilde(q('#aApe').value); ov.querySelectorAll('.cqs.ya .cq').forEach(x => x.classList.toggle('fam', !!ap && x.dataset.ape === ap)); };
    q('#aApe').addEventListener('input', marcaFam); ov.addEventListener('click', () => setTimeout(marcaFam, 0));
    q('#aCong').addEventListener('change', () => q('#aOtraF').classList.toggle('hidden', q('#aCong').value !== '__otra'));
    q('#aGo').addEventListener('click', async () => {
      const nombre = q('#aNom').value.trim(), apellido = q('#aApe').value.trim(), cel = normCel(q('#aCel').value), celular = cel.ok ? cel.txt : '';
      const congregacion = q('#aCong').value === '__otra' ? q('#aOtra').value.trim() : q('#aCong').value;
      const nota = (q('#aNota') ? q('#aNota').value.trim() : '').slice(0, NOTA_MAX);
      const err = (m) => { q('#aErr').textContent = m; q('#aErr').classList.remove('hidden'); };
      if (!nombre || !apellido) return err('Completá nombre y apellido.');
      if (!congregacion) return err('Elegí la congregación.');
      if (!cel.ok && !cel.vacio) return err(CEL_ERR + ' O dejalo vacío.');
      const oc = (busCupos(c.id)[cupoId(c.id, fecha, tid)] || {}).ocupados || {};
      if (Object.keys(oc).length >= cupoDe(c, t)) return err('Ese turno ya se completó.');
      const per = { nombre, apellido, congregacion, celular, nota, uid: q('#aNom').dataset.uid || '' };
      const b = q('#aGo'); b.disabled = true; b.textContent = 'Guardando…';
      let hechos;
      try { hechos = await guardarManual(c, per, [{ fecha, tid }]); } catch (e) { console.error(e); b.disabled = false; b.textContent = 'Anotar y confirmar'; return err('No se pudo guardar. Revisá la conexión y probá de nuevo.'); }
      ov.remove();
      listoManual(c, per, hechos, volver);
    });
  }
  /* Alguien que no está en ninguna campaña: sus datos y después los lugares libres */
  function nuevoHermano(q) {
    const cs = misCampanas().filter(x => diasDe(x).length);
    if (!cs.length) { toast('No hay campañas con turnos por delante.'); return; }
    const ws = capNombre(q).split(' '), nom = ws.length > 1 ? ws.slice(0, -1).join(' ') : ws[0], ape = ws.length > 1 ? ws[ws.length - 1] : '';
    const congs = (S.publico.congregaciones || []).slice().sort((a, b) => a.localeCompare(b, 'es'));
    const c0 = (S.route.name === 'coord' && S.campanas[S.route.cid] && cs.find(x => x.id === S.route.cid)) || cs[0];
    const ov = sheet(`<h3>Anotar a alguien nuevo</h3><p class="hint">Sus datos, y después elegís uno o varios lugares libres. Queda <b>confirmado</b>.</p>
      <div class="two"><div class="fld"><label for="nNom">Nombre</label><input id="nNom" value="${esc(nom)}" autocomplete="off"></div><div class="fld"><label for="nApe">Apellido</label><input id="nApe" value="${esc(ape)}" autocomplete="off"></div></div>
      <div class="fld"><label for="nCong">Congregación</label><select id="nCong">${congs.length ? '<option value="">Elegí la congregación</option>' : ''}${congs.map(x => `<option>${esc(x)}</option>`).join('')}<option value="__otra">Otra…</option></select></div>
      <div class="fld hidden" id="nOtraF"><label for="nOtra">¿Cuál?</label><input id="nOtra" placeholder="Nombre de la congregación y ciudad"></div>
      <div class="fld"><label for="nCel">Celular (WhatsApp) <span class="opc">(opcional)</span></label><input id="nCel" type="tel" autocomplete="off" placeholder="343 555-0000"><small class="celok" id="nCelOk"></small></div>
      <div class="fld"><label for="nNota">Nota <span class="opc">(opcional)</span></label><textarea id="nNota" rows="2" maxlength="${NOTA_MAX}" placeholder="Por ejemplo: avisarle por teléfono fijo, viene con su esposa…"></textarea></div>
      <p class="err hidden" id="nErr"></p>
      <button type="button" class="btn" id="nGo">Elegir sus turnos</button><button type="button" class="btn alt" data-cerrar>Cancelar</button>`);
    const qs = (x) => ov.querySelector(x);
    bindCel(qs('#nCel'), qs('#nCelOk'));
    qs('#nCong').addEventListener('change', () => qs('#nOtraF').classList.toggle('hidden', qs('#nCong').value !== '__otra'));
    setTimeout(() => (ape ? qs('#nCong') : qs('#nApe')).focus(), 60);
    qs('#nGo').addEventListener('click', () => {
      const per = { nombre: capNombre(qs('#nNom').value), apellido: capNombre(qs('#nApe').value), congregacion: qs('#nCong').value === '__otra' ? qs('#nOtra').value.trim() : qs('#nCong').value, celular: normCel(qs('#nCel').value).txt || '', nota: qs('#nNota').value.trim().slice(0, NOTA_MAX), uid: '' };
      const err = (m) => { qs('#nErr').textContent = m; qs('#nErr').classList.remove('hidden'); };
      if (!per.nombre || !per.apellido) return err('Completá nombre y apellido.');
      if (!per.congregacion) return err('Elegí la congregación.');
      if (!normCel(qs('#nCel').value).ok && !normCel(qs('#nCel').value).vacio) return err(CEL_ERR + ' O dejalo vacío.');
      ov.remove(); elegirLugares(c0, per, null);
    });
  }
  // Quiénes ya van en un turno (confirmados o por confirmar), para no juntar a quien no corresponde
  const quienesEn = (cid, fecha, tid) => busPeds(cid).filter(p => p.fecha === fecha && p.tid === tid && (p.estado === 'confirmado' || p.estado === 'pendiente'));
  const congCorta = (x) => String(x || '').replace(/\s*\(.*\)\s*$/, '');
  function conQuienHTML(gente, apellido) {
    if (!gente.length) return '<span class="cq0">Nadie todavía</span>';
    const ap = sinTilde(apellido || '');
    return gente.map(g => `<span class="cq${ap && sinTilde(g.apellido) === ap ? ' fam' : ''}" data-ape="${esc(sinTilde(g.apellido))}">${esc(g.nombre)} ${esc(g.apellido)} <i>(${esc(congCorta(g.congregacion))})</i>${g.estado === 'pendiente' ? ' <i>· por confirmar</i>' : ''}<b class="ma">mismo apellido</b></span>`).join('');
  }
  // Guarda pedidos "cargados por coordinador" (confirmados) para una persona en uno o varios turnos; saltea los completos
  async function guardarManual(c, per, slots) {
    const uid = /^m-[a-z0-9]{6,24}$/.test(per.uid || '') ? per.uid : 'm-' + uidGen() + uidGen().slice(0, 3);
    const cups = busCupos(c.id), batch = S.db.batch(), hechos = [], ahora = new Date().toISOString();
    slots.forEach(({ fecha, tid }) => {
      const t = c.turnos[tid]; if (!t) return;
      const oc = (cups[cupoId(c.id, fecha, tid)] || {}).ocupados || {};
      if (oc[uid] || Object.keys(oc).length >= cupoDe(c, Object.assign({ id: tid }, t))) return;
      const d = { cid: c.id, fecha, tid, punto: t.punto, desde: t.desde, hasta: t.hasta, uid, nombre: per.nombre, apellido: per.apellido, congregacion: per.congregacion, estado: 'confirmado', creado: ahora, manual: true, por: S.user.email.toLowerCase() };
      if (per.celular) d.celular = per.celular;
      if (per.nota) d.nota = per.nota;
      batch.set(S.db.doc('cupos/' + cupoId(c.id, fecha, tid)), { cid: c.id, fecha, tid, ocupados: { [uid]: 'c' } }, { merge: true });
      batch.set(S.db.doc('pedidos/' + cupoId(c.id, fecha, tid) + '__' + uid), d);
      hechos.push({ fecha, t: Object.assign({ id: tid }, t), p: c.puntos[t.punto] || {}, d });
    });
    if (!hechos.length) return hechos;
    await batch.commit();
    auditar(c.id, 'anoto', `anotó a ${per.nombre} ${per.apellido} en ${hechos.length === 1 ? '' : hechos.length + ' turnos: '}` + hechos.map(h => `${fTxt(h.fecha)} ${tTxt(c, h.t)}`).join('; '));
    per.uid = uid;
    // la lupa y el selector de lugares usan una copia: se actualiza al momento
    hechos.forEach(h => { (S.bus.peds[c.id] = S.bus.peds[c.id] || []).push(Object.assign({ id: cupoId(c.id, h.fecha, h.t.id) + '__' + uid }, h.d)); const k = cupoId(c.id, h.fecha, h.t.id), cc = (S.bus.cupos[c.id] = S.bus.cupos[c.id] || {}); cc[k] = cc[k] || { cid: c.id, fecha: h.fecha, tid: h.t.id, ocupados: {} }; cc[k].ocupados = Object.assign({}, cc[k].ocupados, { [uid]: 'c' }); });
    return hechos;
  }
  function avisoManual(c, nombre, hechos) {
    const lugar = (p) => (p.nombre || '') + (p.detalle ? ' (' + p.detalle + ')' : '');
    if (hechos.length === 1) { const h = hechos[0], url = comoLlegarUrl(h.p, c); return `Hola ${nombre}, ya tenés tu turno en la PPAM: ${cap(fmtDia(h.fecha))} de ${h.t.desde} a ${h.t.hasta} · ${lugar(h.p)} — ${c.nombre}${c.ciudad ? ', ' + c.ciudad : ''}.${url ? '\nCómo llegar: ' + url : ''}`; }
    const ps = [...new Set(hechos.map(h => h.t.punto))];
    return `Hola ${nombre}, ya tenés tus turnos en la PPAM (${c.nombre}${c.ciudad ? ', ' + c.ciudad : ''}):\n` + hechos.slice().sort((a, b) => (a.fecha + a.t.desde).localeCompare(b.fecha + b.t.desde)).map(h => `• ${cap(fmtDia(h.fecha))}, ${h.t.desde} a ${h.t.hasta} · ${lugar(h.p)}`).join('\n') +
      ps.map(pid => { const url = comoLlegarUrl(c.puntos[pid] || {}, c); return url ? `\nCómo llegar a ${(c.puntos[pid] || {}).nombre || ''}: ${url}` : ''; }).join('');
  }
  function listoManual(c, per, hechos, volver) {
    const msg = avisoManual(c, per.nombre, hechos), wa = String(per.celular || '').replace(/\D/g, ''), n = hechos.length;
    const ok = sheet(`<div class="ok-big"><div class="o">${I('check', 'width:30px;height:30px;stroke-width:2.6')}</div><h3>${esc(per.nombre)} ya tiene ${n === 1 ? 'su turno' : n + ' turnos'}</h3>${hechos.map(h => `<p>${esc(cap(fmtDia(h.fecha)))} · ${esc(h.t.desde)} a ${esc(h.t.hasta)} · ${esc(h.p.nombre || '')}</p>`).join('')}<p><span class="tag confirmado">Confirmado${n === 1 ? '' : 's'}</span></p></div>
      ${wa ? `<a class="btn" id="aWa" href="https://wa.me/${wa.length === 10 ? '549' + wa : wa}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">${I('chat')}Avisarle por WhatsApp</a>` : `<button type="button" class="btn" id="aCopy">${I('copy')}Copiar el mensaje para avisarle</button>`}<button type="button" class="btn alt" id="aOtro">${I('plus')}Anotarlo en otro turno</button><button type="button" class="btn alt" data-cerrar>Listo</button>`);
    const cp = ok.querySelector('#aCopy'); if (cp) cp.addEventListener('click', () => { copiar(msg); });
    if (volver) ok.querySelectorAll('[data-cerrar]').forEach(x => x.addEventListener('click', () => setTimeout(volver, 0)));
    ok.querySelector('#aOtro').addEventListener('click', () => { ok.remove(); elegirLugares(c, per, volver); });
    const aw = ok.querySelector('#aWa'); if (aw && window.__ppamMock) aw.addEventListener('click', (e) => { e.preventDefault(); window.open(aw.href); });
  }
  /* Lugares libres de una campaña para anotar a una persona: se pueden marcar varios */
  function elegirLugares(c0, per, volver) {
    const ov = sheet('<div class="lg-body"></div>'); ov.classList.add('lgov');
    let c = c0, todos = false;
    const yaEsta = (cid, fecha, tid) => busPeds(cid).some(p => p.fecha === fecha && p.tid === tid && (p.estado === 'confirmado' || p.estado === 'pendiente') && ((per.uid && p.uid === per.uid) || sinTilde(p.nombre + ' ' + p.apellido) === sinTilde(per.nombre + ' ' + per.apellido)));
    const pinta = () => {
      const cs = misCampanas().filter(x => diasDe(x).length), dias = diasDe(c), ver = todos ? dias : dias.slice(0, 14), cups = busCupos(c.id);
      let h = `<h3>Anotar a ${esc(per.nombre)} ${esc(per.apellido)}</h3><p class="hint">${esc(per.congregacion)}${per.celular ? ' · ' + esc(per.celular) : ''}. Marcá uno o varios lugares libres.</p>`;
      if (cs.length > 1) h += `<div class="fld"><select id="lgCamp">${cs.map(x => `<option value="${esc(x.id)}"${x.id === c.id ? ' selected' : ''}>${esc(x.nombre)}${x.ciudad ? ' · ' + esc(x.ciudad) : ''}</option>`).join('')}</select></div>`;
      let hay = 0;
      ver.forEach(d => {
        const suyos = busPeds(c.id).filter(q => q.fecha === d && (q.estado === 'confirmado' || q.estado === 'pendiente') && ((per.uid && q.uid === per.uid) || sinTilde(q.nombre + ' ' + q.apellido) === sinTilde(per.nombre + ' ' + per.apellido)));
        const fs = turnosDelDia(c, d).filter(t => !yaEmpezo(d, t)).map(t => { const oc = Object.keys((cups[cupoId(c.id, d, t.id)] || {}).ocupados || {}).length, ch = suyos.find(q => q.tid !== t.id && minutos(q.desde) < minutos(t.hasta) && minutos(t.desde) < minutos(q.hasta)); return { t, falta: cupoDe(c, t) - oc, esta: yaEsta(c.id, d, t.id), ch }; }).filter(x => x.falta > 0 || x.esta);
        if (!fs.length) return;
        h += `<div class="lgd">${esc(cap(fmtDia(d)))}</div>` + fs.map(({ t, falta, esta, ch }) => { const p = c.puntos[t.punto] || {}; if (!esta) hay++;
          return `<label class="lgr${esta ? ' ya' : ''}"><input type="checkbox" value="${d}|${esc(t.id)}"${esta ? ' disabled' : ''}><span class="tx"><b class="num">${esc(fmtHora(t.desde))} a ${esc(fmtHora(t.hasta))}</b> · ${esc(p.nombre || '')}<small>${esta ? 'Ya está anotado' : falta === 1 ? 'Falta 1' : 'Faltan ' + falta}${p.detalle ? ' · ' + esc(p.detalle) : ''}</small>${esta ? '' : `<span class="cqs"><em>Con:</em> ${conQuienHTML(quienesEn(c.id, d, t.id), per.apellido)}</span>`}${!esta && ch ? `<span class="chq">Se superpone con su turno de ${esc(ch.desde)} a ${esc(ch.hasta)}</span>` : ''}</span></label>`; }).join('');
      });
      if (!hay) h += '<div class="bs0">No quedan lugares libres en esta campaña.</div>';
      if (!todos && dias.length > 14) h += `<button type="button" class="btn alt" id="lgMas">Ver los días que siguen</button>`;
      h += `<div class="lgbar"><p class="err hidden" id="lgErr"></p><button type="button" class="btn" id="lgGo" disabled>Elegí uno o más lugares</button><button type="button" class="btn alt" data-cerrar>Cancelar</button></div>`;
      ov.querySelector('.lg-body').innerHTML = h;
      const sel = ov.querySelector('#lgCamp'); if (sel) sel.addEventListener('change', () => { c = S.campanas[sel.value]; todos = false; pinta(); });
      const mas = ov.querySelector('#lgMas'); if (mas) mas.addEventListener('click', () => { todos = true; pinta(); });
      const go = ov.querySelector('#lgGo');
      const cuenta = () => { const n = ov.querySelectorAll('.lgr input:checked').length; go.disabled = !n; go.textContent = n ? (n === 1 ? 'Anotar en 1 turno' : `Anotar en ${n} turnos`) : 'Elegí uno o más lugares'; };
      ov.querySelectorAll('.lgr input').forEach(x => x.addEventListener('change', cuenta));
      go.addEventListener('click', async () => {
        const slots = [...ov.querySelectorAll('.lgr input:checked')].map(x => { const [fecha, tid] = x.value.split('|'); return { fecha, tid }; });
        go.disabled = true; go.textContent = 'Guardando…';
        let hechos;
        try { hechos = await guardarManual(c, per, slots); } catch (e) { console.error(e); cuenta(); const er = ov.querySelector('#lgErr'); er.textContent = 'No se pudo guardar. Revisá la conexión y probá de nuevo.'; er.classList.remove('hidden'); return; }
        if (!hechos.length) { cuenta(); const er = ov.querySelector('#lgErr'); er.textContent = 'Esos lugares se acaban de completar. Elegí otros.'; er.classList.remove('hidden'); return; }
        ov.remove(); listoManual(c, per, hechos, volver);
      });
    };
    pinta();
    if (!S.bus.t) cargarBusqueda().then(() => { if (ov.isConnected) pinta(); });
  }
  /* ---------- Historial: lista, filtro "solo borrados" y "Restaurar" ---------- */
  const audFecha = (x) => { const v = x && x.at; if (!v) return null; if (typeof v === 'string') return new Date(v); if (v.toDate) return v.toDate(); if (v.seconds) return new Date(v.seconds * 1000); return null; };
  const AUD_IC = { borro_turno: 'x', borro_punto: 'x', borro_foto: 'x', quito: 'x', cancelo: 'x', no_confirmo: 'x', confirmo: 'check', anoto: 'plus', creo_turno: 'plus', creo_punto: 'plus', creo_campana: 'plus', restauro: 'back', cambio_turno: 'edit', cambio_punto: 'edit', cambio_campana: 'edit', coordinadores: 'edit', config: 'edit', habilito: 'check', deshabilito: 'x', movio: 'cal' };
  const esBorrado = (x) => /^(borro_|quito|cancelo|no_confirmo)/.test(x.tipo);
  function cuandoTxt(d) {
    if (!d) return 'recién';
    const min = Math.round((Date.now() - d.getTime()) / 60000);
    if (min < 1) return 'recién'; if (min < 60) return `hace ${min} min`;
    const hh = pad(d.getHours()) + ':' + pad(d.getMinutes()), iso = isoOf(d);
    if (iso === hoy()) return 'hoy ' + hh; if (iso === addDays(hoy(), -1)) return 'ayer ' + hh;
    return `${DOW[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1} ${hh}`;
  }
  function historialHTML(lista, o) {
    o = o || {};
    const f = S.audF || 'todo', restaurados = new Set(lista.filter(x => x.tipo === 'restauro' && x.de).map(x => x.de));
    let l = lista.slice().sort((a, b) => (audFecha(b) || new Date()).getTime() - (audFecha(a) || new Date()).getTime() || String(b.id).localeCompare(String(a.id)));
    if (f === 'borr') l = l.filter(esBorrado);
    if (o.cid) l = l.filter(x => x.cid === o.cid);
    if (o.q) { const q = sinTilde(o.q); l = l.filter(x => sinTilde(x.por + ' ' + x.texto).includes(q)); }
    let h = `<div class="seg2 hf"><button type="button" data-hf="todo" class="${f === 'todo' ? 'on' : ''}">Todo</button><button type="button" data-hf="borr" class="${f === 'borr' ? 'on' : ''}">Solo borrados y quitados</button></div>`;
    if (!l.length) return h + '<div class="card"><div class="empty">No hay cambios registrados todavía.</div></div>';
    const lim = o.lim || 150;
    h += '<div class="card hist">' + l.slice(0, lim).map(x => {
      const c = S.campanas[x.cid], [k, rid] = String(x.ref || '').split(':');
      const existe = c && (k === 'turno' ? !!(c.turnos || {})[rid] : k === 'punto' ? !!(c.puntos || {})[rid] : false);
      const puede = x.antes && (x.tipo === 'borro_turno' || x.tipo === 'borro_punto') && !restaurados.has(x.id) && c && !existe && (S.isAdmin || S.coordDe.includes(x.cid));
      return `<div class="hrow ${esBorrado(x) ? 'del' : ''}"><span class="hic">${I(AUD_IC[x.tipo] || 'edit', 'width:14px;height:14px')}</span><div class="htx"><b>${esc(x.por)}</b> ${esc(x.texto)}<small>${esc(cuandoTxt(audFecha(x)))}${o.cam && x.cid ? ' · ' + esc(c ? c.nombre : x.cid) : o.cam ? ' · Configuración general' : ''}${restaurados.has(x.id) ? ' · <span class="ok">restaurado</span>' : ''}</small></div>${puede ? `<button type="button" class="sbtn" data-restaurar="${esc(x.id)}">${I('back', 'width:14px;height:14px')}Restaurar</button>` : ''}</div>`;
    }).join('') + '</div>' + (l.length > lim ? `<p class="note">Se muestran los últimos ${lim} de ${l.length}.</p>` : '');
    return h;
  }
  async function restaurar(id) {
    const x = (S.coord.aud || {})[id] || ((S.audAll || []).find(y => y.id === id)); if (!x || !x.antes) return;
    const c = S.campanas[x.cid]; if (!c) return;
    const [k, rid] = String(x.ref).split(':'), upd = {};
    if (k === 'turno') upd['turnos.' + rid] = x.antes;
    else if (k === 'punto') { upd['puntos.' + rid] = x.antes.punto; Object.keys(x.antes.turnos || {}).forEach(t => { upd['turnos.' + t] = x.antes.turnos[t]; }); }
    else return;
    if (!confirm(k === 'turno' ? `¿Restaurar el turno ${tTxt(c, x.antes)}?` : `¿Restaurar el punto ${x.antes.punto.nombre} y sus turnos?`)) return;
    try { await S.db.doc('campanas/' + c.id).update(upd); await auditar(c.id, 'restauro', k === 'turno' ? `restauró el turno ${tTxt(Object.assign({}, c, { puntos: Object.assign({}, c.puntos) }), x.antes)}` : `restauró el punto ${x.antes.punto.nombre}${Object.keys(x.antes.turnos || {}).length ? ' y sus turnos' : ''}`, { de: id }); toast('Restaurado'); if (S.audAll) abrirHistorialGeneral(true); }
    catch (e) { console.error(e); toast('No se pudo restaurar.'); }
  }
  async function abrirHistorialGeneral(refrescar) {
    let ov = document.querySelector('.hgov');
    if (!ov) { ov = sheet('<div class="hg-body"><div class="empty">Cargando…</div></div>'); ov.classList.add('hgov'); ov.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.hf) { e.stopPropagation(); S.audF = b.dataset.hf; pinta(); } if (b.dataset.restaurar) { e.stopPropagation(); restaurar(b.dataset.restaurar); } }); }
    const pinta = () => {
      const body = ov.querySelector('.hg-body'), cid = (ov.querySelector('#hgCamp') || {}).value || '', q = (ov.querySelector('#hgQ') || {}).value || '';
      const cs = Object.values(S.campanas).sort((a, b) => String(a.nombre).localeCompare(String(b.nombre)));
      body.innerHTML = `<h3>Historial de cambios</h3><p class="hint">Todas las campañas y la configuración general. Nadie puede editar ni borrar estas líneas; se guardan 6 meses.</p>
        <div class="two"><div class="fld"><select id="hgCamp"><option value="">Todas las campañas</option><option value="__gen"${cid === '__gen' ? ' selected' : ''}>Configuración general</option>${cs.map(c => `<option value="${esc(c.id)}"${c.id === cid ? ' selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></div><div class="fld"><input id="hgQ" type="search" placeholder="Persona o texto" value="${esc(q)}"></div></div>` +
        historialHTML((S.audAll || []).filter(x => cid === '__gen' ? !x.cid : true), { cam: true, cid: cid && cid !== '__gen' ? cid : '', q }) + '<button type="button" class="btn alt" data-cerrar>Cerrar</button>';
      body.querySelector('#hgCamp').addEventListener('change', pinta);
      const qi = body.querySelector('#hgQ'); qi.addEventListener('input', () => { clearTimeout(pinta.t); pinta.t = setTimeout(() => { pinta(); const n = ov.querySelector('#hgQ'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); });
    };
    try {
      // se trae todo y se ordena acá (ordenar en Firebase por id descendente pide un índice que no hace falta crear)
      const qs = await S.db.collection('auditoria').get();
      const a = []; qs.forEach(d => a.push(Object.assign({ id: d.id }, d.data()))); a.sort((x, y) => String(y.id).localeCompare(String(x.id))); S.audAll = a;
      // limpieza: las líneas de más de 6 meses se borran (solo el administrador puede, y solo esas)
      const viejas = a.filter(x => { const d = audFecha(x); return d && Date.now() - d.getTime() > 183 * 864e5; });
      if (viejas.length) { const b = S.db.batch(); viejas.slice(0, 200).forEach(x => b.delete(S.db.doc('auditoria/' + x.id))); b.commit().catch(() => {}); }
    } catch (e) { console.error(e); registrarError('aviso', 'Historial: ' + String(e.code || e.message || e)); ov.querySelector('.hg-body').innerHTML = `<div class="empty">No se pudo cargar el historial.<br><small style="color:var(--ink3)">(${esc(String(e.code || e.message || e).slice(0, 80))})</small></div><button type="button" class="btn alt" data-cerrar>Cerrar</button>`; return; }
    pinta();
  }
  function pedidoCoordRow(c, p, acciones) {
    const pt = (c.puntos || {})[p.punto] || {};
    const wa = String(p.celular || '').replace(/\D/g, '');
    const pal = ['#E5EEEB|#12433F', '#F4ECDC|#7A5E27', '#E6ECF5|#2F4B7A', '#F3E6EC|#7A3553'][(p.nombre || '').length % 4].split('|');
    return `<div class="rq"><div class="t"><span class="ini" style="background:${pal[0]};color:${pal[1]}">${esc(iniciales(p.nombre + ' ' + p.apellido))}</span><div class="who"><b>${esc(p.nombre)} ${esc(p.apellido)}</b><small>${esc(p.congregacion)}</small></div><a class="wa" href="https://wa.me/${wa.length === 10 ? '549' + wa : wa}" target="_blank" rel="noopener" aria-label="WhatsApp">${I('chat')}</a></div><div class="w">${I('cal', 'width:15px;height:15px')}<span>${esc(cap(fmtDia(p.fecha)))} · ${esc(fmtHora(p.desde))} a ${esc(fmtHora(p.hasta))} · ${esc(pt.nombre || '')}</span><span class="num tel">${esc(p.celular)}</span></div>${notaHTML(p.nota)}${acciones ? `<div class="bb">${acciones}</div>` : ''}</div>`;
  }
  function coordPedidos(c, pend, peds) {
    let h = `<div class="sec">Por confirmar</div>`;
    h += pend.length ? '<div class="pcw rqs">' + pend.map(p => pedidoCoordRow(c, p, `<button type="button" class="sbtn nk" data-rechazar="${esc(p.id)}">${I('x', 'width:15px;height:15px')}No confirmar</button><button type="button" class="sbtn pri" data-confirmar="${esc(p.id)}">${I('check', 'width:15px;height:15px')}Confirmar</button>`)).join('') + '</div>' : '<div class="card"><div class="empty">No hay pedidos nuevos. Todo al día.</div></div>';
    const conf = peds.filter(p => p.estado === 'confirmado' && p.fecha >= hoy()).sort((a, b) => (a.fecha + a.desde).localeCompare(b.fecha + b.desde));
    if (conf.length) {
      const todos = S.coord.verTodos === c.id || conf.length <= 40, clave = (p) => sinTilde(`${p.nombre} ${p.apellido} ${p.congregacion || ''} ${fmtDia(p.fecha)} ${fmtHora(p.desde)}`).toLowerCase();
      h += `<div class="sec">Confirmados (${conf.length})</div>${conf.length > 8 ? `<div class="srch2">${I('search', 'width:16px;height:16px')}<input id="cPq" type="search" placeholder="Buscar por nombre o día" aria-label="Buscar entre los confirmados"></div>` : ''}<div class="card" id="cConf">` +
        conf.map((p, i) => `<div class="cfr${!todos && i >= 40 ? ' mas hidden' : ''}" data-pq="${esc(clave(p))}">${pedidoCoordRow(c, p, `<button type="button" class="sbtn bad" data-quitar="${esc(p.id)}">Quitar del turno</button>`)}</div>`).join('') +
        `${todos ? '' : `<div class="vtodos"><span>Mostrando 40 de ${conf.length}</span><button type="button" class="linkish fuerte" data-vtodos="${esc(c.id)}">Ver los ${conf.length - 40} restantes</button></div>`}<div class="empty hidden" id="cPq0">Nadie con ese nombre o día.</div></div>`;
    }
    return h;
  }
  function coordCobertura(c, dias) {
    if (!dias.length) return '<div class="empty">No hay días con turnos por delante. Revisá las fechas y los turnos en Configurar.</div>';
    if (!S.coord.semana || !dias.includes(S.coord.semana)) S.coord.semana = dias[0];
    const N = PC() ? 14 : 7;   // en PC entran dos semanas
    // Quiénes van en cada casilla (iniciales en el celular, nombres en la PC)
    const quien = {}; Object.values(S.coord.pedidos || {}).forEach(p => { if (p.estado !== 'confirmado' && p.estado !== 'pendiente') return; (quien[p.fecha + '|' + p.tid] = quien[p.fecha + '|' + p.tid] || []).push(p); });
    const i0 = dias.indexOf(S.coord.semana), ds = dias.slice(i0, i0 + N);
    let h = `<div class="acts" style="margin:0 0 10px;"><button type="button" class="sbtn" data-sem="-${N}" ${i0 === 0 ? 'disabled' : ''}>${I('back', 'width:15px;height:15px')}Anteriores</button><button type="button" class="sbtn" data-sem="${N}" ${i0 + N >= dias.length ? 'disabled' : ''}>Siguientes${I('chev', 'width:15px;height:15px')}</button></div>`;
    Object.keys(c.puntos || {}).forEach(pid => {
      const p = c.puntos[pid];
      const franjas = [...new Set(Object.values(c.turnos || {}).filter(t => t.punto === pid).map(t => t.desde + '-' + t.hasta))].sort();
      if (!franjas.length) return;
      h += `<div class="sec">${esc(p.nombre)} · ${esc((TIPOS[p.tipo] || TIPOS.otro)[1].toLowerCase())}, ${cupoDe(c, { punto: pid })} por turno</div>`;
      h += `<div class="grid" style="grid-template-columns: 62px repeat(${ds.length}, minmax(40px,1fr));"><div class="hd"></div>${ds.map(d => `<div class="hd">${esc(fmtCorto(d))}</div>`).join('')}`;
      franjas.forEach(f => {
        const [a, b] = f.split('-');
        h += `<div class="hd">${esc(fmtHora(a))}–${esc(fmtHora(b))}</div>`;
        ds.forEach(d => {
          const t = turnosDelDia(c, d).find(x => x.punto === pid && x.desde === a && x.hasta === b);
          if (!t) { h += '<div class="na">·</div>'; return; }
          const oc = Object.values((S.coord.cupos[cupoId(c.id, d, t.id)] || {}).ocupados || {}), n = cupoDe(c, t), k = oc.filter(v => v === 'c').length, pe = oc.length - k;
          const gente = (quien[d + '|' + t.id] || []).sort((a, b) => (a.estado === 'confirmado' ? 0 : 1) - (b.estado === 'confirmado' ? 0 : 1));
          const nom = gente.map(p => PC() ? `<span class="cn${p.estado === 'pendiente' ? ' p' : ''}">${esc(p.nombre)} ${esc(p.apellido)}</span>` : `<span class="ci${p.estado === 'pendiente' ? ' p' : ''}">${esc(iniciales(p.nombre + ' ' + p.apellido))}</span>`).join('');
          h += `<button type="button" class="${k >= n ? 'full' : k > 0 ? 'half' : 'none'}" data-cir="${d}|${esc(t.id)}" title="${esc(gente.length ? gente.map(p => p.nombre + ' ' + p.apellido + (p.estado === 'pendiente' ? ' (por confirmar)' : '')).join(', ') : 'Nadie anotado todavía')}"><span class="cq">${k}/${n}${pe ? '<sup>+' + pe + '</sup>' : ''}</span>${nom ? `<span class="cns">${nom}</span>` : ''}</button>`;
        });
      });
      h += '</div>';
    });
    h += `<div class="acts"><button type="button" class="sbtn pri" data-voluntarios>${I('chat')}Pedir voluntarios por WhatsApp</button><button type="button" class="sbtn" data-listadia>${I('list')}Lista completa</button></div><p class="note">En cada casilla, ${PC() ? 'los nombres' : 'las iniciales'} de quienes van (${PC() ? 'en cursiva' : 'con borde punteado'}, los que faltan confirmar). Tocá una casilla para ver el detalle. "Pedir voluntarios" arma un mensaje con los turnos de estos días que todavía no están completos y el link a la campaña.</p>`;
    return h;
  }
  function coordDia(c, dias, peds) {
    if (!dias.length) return '<div class="empty">No hay días con turnos por delante.</div>';
    if (!S.coord.dia || !dias.includes(S.coord.dia)) S.coord.dia = dias[0];
    let h = `<div class="days">${dias.slice(0, 30).map(d => { const x = parseIso(d); return `<button type="button" class="day${d === S.coord.dia ? ' on' : ''}" data-cdia="${d}"><small>${DOW[x.getDay()]}</small><b>${x.getDate()}</b><i>${MES[x.getMonth()].slice(0, 3)}</i></button>`; }).join('')}</div>`;
    const d = S.coord.dia, ts = turnosDelDia(c, d), soloF = S.coord.diaF === 'faltan';
    const info = ts.map(t => {
      const ocup = Object.values((S.coord.cupos[cupoId(c.id, d, t.id)] || {}).ocupados || {}), n = cupoDe(c, t);
      const ps = peds.filter(p => p.fecha === d && p.tid === t.id && (p.estado === 'confirmado' || p.estado === 'pendiente')).sort((x, y) => (x.estado === 'confirmado' ? 0 : 1) - (y.estado === 'confirmado' ? 0 : 1));
      return { t, n, ps, falta: Math.max(0, n - Math.max(ocup.length, ps.length)) };
    });
    const nc = info.reduce((a, x) => a + x.ps.filter(p => p.estado === 'confirmado').length, 0), np = info.reduce((a, x) => a + x.ps.filter(p => p.estado === 'pendiente').length, 0), nf = info.reduce((a, x) => a + x.falta, 0);
    h += `<div class="dres cd"><span><b>${nc}</b> confirmados${np ? ` · <b class="pe">${np}</b> por confirmar` : ''} · ${nf ? `<b class="fa">faltan ${nf}</b>` : '<b>completo</b>'}</span><div class="seg2 cf"><button type="button" data-cdf="todos" class="${soloF ? '' : 'on'}">Todos</button><button type="button" data-cdf="faltan" class="${soloF ? 'on' : ''}">Faltan</button></div></div>`;
    const wa = (cel) => { const x = String(cel || '').replace(/\D/g, ''); return 'https://wa.me/' + (x.length === 10 ? '549' + x : x); };
    let vistos = 0;
    h += '<div class="pcw pcs">';
    Object.keys(c.puntos || {}).forEach(pid => {
      const p = c.puntos[pid], its = info.filter(x => x.t.punto === pid && (!soloF || x.falta > 0));
      if (!its.length) return;
      vistos++;
      const fp = info.filter(x => x.t.punto === pid).reduce((a, x) => a + x.falta, 0);
      h += `<div class="pc cdp"><div class="pt"><div class="th"${fotoAttr(c.id, (p.fotos || [])[0])}>${I(p.tipo === 'carrito' ? 'cart' : p.tipo === 'stand' ? 'stand' : 'pin')}</div><div class="tx"><b>${esc(p.nombre)}</b>${p.detalle ? `<small>${esc(p.detalle)}</small>` : ''}</div><span class="pl ${fp ? 'fa' : 'ok'}">${fp ? (fp === 1 ? 'Falta 1' : 'Faltan ' + fp) : 'Completo'}</span></div>`;
      its.forEach(x => {
        h += `<div class="dt" id="dt-${esc(x.t.id)}"><div class="dth"><b class="num">${esc(fmtHora(x.t.desde))} a ${esc(fmtHora(x.t.hasta))}</b><span class="${x.falta ? 'fa' : 'ok'}">${x.falta ? (x.falta === 1 ? 'Falta 1' : 'Faltan ' + x.falta) : 'Completo'}</span></div>`;
        if (conPubs(c)) {   // lo que se dejó en este turno (o "Sin contar" si ya terminó)
          const e = (S.coord.ent || {})[cupoId(c.id, d, x.t.id)], k = e && (c.carritos || {})[e.k];
          if (e) h += `<div class="dent"><b>Se dejaron:</b> ${esc(resumenItems(e.items))}<br><span>${k ? esc(kNombre(k)) + (e.modo === 'mano' ? ' (elegido a mano)' : ' (escaneado)') + ' · ' : ''}cargó ${esc(e.porNombre || '')}${hhmm(e.at) ? ' ' + hhmm(e.at) : ''}</span></div>`;
          else if (x.ps.some(q => q.estado === 'confirmado') && (d < hoy() || (d === hoy() && yaTermino(x.t)))) h += '<div class="dent sin">Sin contar lo que se dejó</div>';
        }
        h += x.ps.map(personaCoord).join('');
        if (x.falta) h += `<div class="dp v"><span class="mk"></span><span class="who">${x.ps.length ? (x.falta === 1 ? '1 lugar libre' : x.falta + ' lugares libres') : 'Nadie anotado todavía'}</span><button type="button" class="sbtn anot" data-anotar="${esc(x.t.id)}|${esc(d)}">${I('plus', 'width:14px;height:14px')}Anotar</button></div>`;
        h += '</div>';
      });
      h += '</div>';
    });
    h += '</div>';
    if (!ts.length) h += '<div class="card"><div class="empty">No hay turnos ese día.</div></div>';
    else if (!vistos) h += '<div class="card"><div class="empty">Ese día está todo cubierto.</div></div>';
    h += `<div class="acts"><button type="button" class="sbtn pri" data-listadia>${I('list')}Lista completa</button></div><p class="note">Para compartir por WhatsApp o imprimir quiénes van: este día, la semana o toda la campaña.</p>`;
    return h;
  }
  const enCurso = new Set();
  // Después de confirmar: ofrecer avisarle al hermano por WhatsApp, con el mensaje armado (se puede desactivar)
  function avisarConfirmado(p, c) {
    if (!p.celular || p.manual) return false;
    try { if (localStorage.getItem('ppam-avisar-wa') === 'no') return false; } catch (e) { /* nada */ }
    const pt = ((c.puntos || {})[p.punto] || {}).nombre || '';
    const msg = `Hola ${p.nombre}, tu turno del ${fmtDia(p.fecha)} de ${p.desde} a ${p.hasta}${pt ? ' en ' + pt : ''} (${c.nombre || ''}) quedó confirmado. ¡Gracias!`;
    const ov = sheet(`<h3>¿Le avisás a ${esc(p.nombre)}?</h3><p class="hint">✓ Su turno quedó confirmado. Podés mandarle este mensaje por WhatsApp:</p><div class="sum"><div>${esc(msg)}</div></div><a class="btn" id="avWa" href="${esc(waUrl(p.celular) + '?text=' + encodeURIComponent(msg))}" target="_blank" rel="noopener">${I('chat', 'width:18px;height:18px')}Avisarle por WhatsApp</a><button type="button" class="btn alt" data-cerrar>Ahora no</button><label class="ck" style="margin-top:6px"><input type="checkbox" id="avNo"> <span>No volver a preguntar en este celular</span></label>`);
    const no = ov.querySelector('#avNo');
    const guardar = () => { try { if (no.checked) localStorage.setItem('ppam-avisar-wa', 'no'); } catch (e) { /* nada */ } };
    ov.querySelector('#avWa').addEventListener('click', () => { guardar(); setTimeout(() => ov.remove(), 100); });
    ov.querySelectorAll('[data-cerrar]').forEach(b => b.addEventListener('click', guardar));
    return true;
  }
  async function cambiarEstado(pid, estado) {
    const p = S.coord.pedidos[pid]; if (!p || enCurso.has(pid)) return;
    enCurso.add(pid); setTimeout(() => enCurso.delete(pid), 4000);
    const batch = S.db.batch();
    const cref = S.db.doc('cupos/' + cupoId(p.cid, p.fecha, p.tid));
    if (estado === 'confirmado') batch.set(cref, { cid: p.cid, fecha: p.fecha, tid: p.tid, ocupados: { [p.uid]: 'c' } }, { merge: true });
    else batch.update(cref, { ['ocupados.' + p.uid]: S.del() });
    batch.update(S.db.doc('pedidos/' + pid), { estado, actualizado: new Date().toISOString(), por: S.user.email.toLowerCase() });
    try { await batch.commit(); if (estado !== 'confirmado') S.db.doc('companeros/' + cupoId(p.cid, p.fecha, p.tid)).update({ ['n.' + p.uid]: S.del() }).catch(() => {}); const c = S.campanas[p.cid] || {}; auditar(p.cid, estado === 'confirmado' ? 'confirmo' : p.estado === 'confirmado' ? 'quito' : 'no_confirmo', (estado === 'confirmado' ? 'confirmó a ' : p.estado === 'confirmado' ? 'quitó del turno a ' : 'no confirmó a ') + pTxt(c, p)); if (!(estado === 'confirmado' && avisarConfirmado(p, c))) toast(estado === 'confirmado' ? 'Confirmado' : 'Listo'); return true; } catch (e) { console.error(e); toast('No se pudo guardar. Probá de nuevo.'); return false; }
  }
  /* ---------- Cambiar o quitar a un hermano de su turno (desde Quién va) ---------- */
  const turnoTxt = (c, fecha, t) => `${fmtDia(fecha)}, ${fmtHora(t.desde)} a ${fmtHora(t.hasta)} · ${((c.puntos || {})[t.punto] || {}).nombre || ''}`;
  const waMsg = (cel, txt) => { const x = String(cel || '').replace(/\D/g, ''); return x ? 'https://wa.me/' + (x.length === 10 ? '549' + x : x) + '?text=' + encodeURIComponent(txt) : ''; };
  function menuPersona(pid) {
    const p0 = S.coord.pedidos[pid], c = p0 && S.campanas[p0.cid]; if (!p0 || !c) return;
    const p = Object.assign({ id: pid }, p0), wa = waMsg(p.celular, `Hola ${p.nombre}, `);
    const ov = sheet(`<div class="acct"><span class="av big">${esc(iniciales(p.nombre + ' ' + p.apellido))}</span><div><h3>${esc(p.nombre)} ${esc(p.apellido)}</h3><p class="hint">${esc(congCorta(p.congregacion))} · Confirmado${p.manual ? ' · cargado por coordinador' : ''}</p></div></div>
      <div class="codok"><span><b>${esc(cap(turnoTxt(c, p.fecha, p)))}</b>${esc(c.nombre)}</span></div>
      <button type="button" class="btn" id="pmMover">${I('cal', 'width:18px;height:18px')}Cambiar de turno o de lugar</button>
      ${wa ? `<a class="btn alt" href="${esc(wa)}" target="_blank" rel="noopener">${I('chat', 'width:18px;height:18px')}Escribirle por WhatsApp</a>` : ''}
      <button type="button" class="btn alt peligro" id="pmQuitar">Quitar del turno</button><button type="button" class="btn alt" data-cerrar>Cancelar</button>`);
    ov.querySelector('#pmMover').addEventListener('click', () => { ov.remove(); moverPersona(p, c); });
    ov.querySelector('#pmQuitar').addEventListener('click', () => { ov.remove(); quitarPersona(p, c); });
  }
  function quitarPersona(p, c) {
    const ov = sheet(`<h3>¿Quitar a ${esc(p.nombre)} ${esc(p.apellido)} del turno?</h3><p class="hint">${esc(cap(turnoTxt(c, p.fecha, p)))}. El lugar queda libre y en "Mis turnos" lo ve como no confirmado.</p>
      <div class="fld"><label for="qMot">Motivo (opcional, va en el mensaje)</label><input id="qMot" maxlength="120" placeholder="Por ejemplo: se suspende el carrito ese día"></div>
      <button type="button" class="btn danger" id="qOk">Quitar del turno</button><button type="button" class="btn alt" data-cerrar>Cancelar</button>`);
    ov.querySelector('#qOk').addEventListener('click', async () => {
      const mot = ov.querySelector('#qMot').value.trim(), bt = ov.querySelector('#qOk'); bt.disabled = true;
      const ok = await cambiarEstado(p.id, 'rechazado'); if (!ok) { bt.disabled = false; return; }
      ov.remove();
      const msg = `Hola ${p.nombre}, te sacamos del turno de la PPAM del ${turnoTxt(c, p.fecha, p)} (${c.nombre}).${mot ? ' Motivo: ' + mot.replace(/\.$/, '') + '.' : ''}\nPerdón por el cambio. Podés elegir otro turno desde la app.`, wa = waMsg(p.celular, msg);
      sheet(`<div class="ok-big"><div class="o">${I('check', 'width:30px;height:30px;stroke-width:2.6')}</div><h3>${esc(p.nombre)} ya no está en ese turno</h3><p>El lugar quedó libre.</p></div>${wa ? `<pre class="lprev">${esc(msg)}</pre><a class="btn" href="${esc(wa)}" target="_blank" rel="noopener">${I('chat')}Avisarle por WhatsApp</a>` : ''}<button type="button" class="btn alt" data-cerrar>Listo</button>`);
    });
  }
  function moverPersona(p, c) {
    const dias = diasDe(c).filter(d => turnosDelDia(c, d).some(t => !yaEmpezo(d, t)));
    if (!dias.length) { toast('No quedan turnos por delante en esta campaña.'); return; }
    let dia = dias.includes(p.fecha) ? p.fecha : dias[0];
    const ov = sheet(`<h3>Cambiar a ${esc(p.nombre)} ${esc(p.apellido)}</h3><p class="hint">Ahora: ${esc(turnoTxt(c, p.fecha, p))}. Elegí el turno nuevo: queda confirmado ahí y este lugar se libera.</p><div class="days" id="mvDias"></div><div id="mvLista"></div><p class="err hidden" id="mvErr"></p><button type="button" class="btn" id="mvOk" disabled>Cambiar de turno</button><button type="button" class="btn alt" data-cerrar>Cancelar</button>`);
    const q = (s) => ov.querySelector(s);
    const libres = (d, t) => { const oc = Object.keys((S.coord.cupos[cupoId(c.id, d, t.id)] || {}).ocupados || {}); return Math.max(0, cupoDe(c, t) - oc.length); };
    const pinta = () => {
      q('#mvDias').innerHTML = dias.slice(0, 40).map(d => { const x = parseIso(d); return `<button type="button" class="day${d === dia ? ' on' : ''}" data-mvd="${d}"><small>${DOW[x.getDay()]}</small><b>${x.getDate()}</b><i>${MES[x.getMonth()].slice(0, 3)}</i></button>`; }).join('');
      const ts = turnosDelDia(c, dia).filter(t => !yaEmpezo(dia, t));
      q('#mvLista').innerHTML = ts.length ? ts.map(t => { const actual = dia === p.fecha && t.id === p.tid, ya = !actual && busPeds(c.id).some(x => x.fecha === dia && x.tid === t.id && x.uid === p.uid && x.estado !== 'rechazado'), lib = libres(dia, t), no = actual || ya || !lib;
        return `<label class="lgr${no ? ' ya' : ''}"><input type="radio" name="mvT" value="${esc(t.id)}"${no ? ' disabled' : ''}><span class="tx"><b class="num">${esc(fmtHora(t.desde))} a ${esc(fmtHora(t.hasta))}</b> · ${esc(((c.puntos || {})[t.punto] || {}).nombre || '')}<small>${actual ? 'Su turno actual' : ya ? 'Ya está anotado ahí' : !lib ? 'Completo' : lib === 1 ? 'Falta 1' : 'Faltan ' + lib}</small>${no ? '' : `<span class="cqs"><em>Con:</em> ${conQuienHTML(quienesEn(c.id, dia, t.id), p.apellido)}</span>`}</span></label>`; }).join('') : '<div class="empty">No hay turnos ese día.</div>';
      q('#mvOk').disabled = true;
    };
    ov.addEventListener('click', (e) => { const b = e.target.closest('[data-mvd]'); if (b) { dia = b.dataset.mvd; pinta(); } });
    ov.addEventListener('change', (e) => { if (e.target.name === 'mvT') q('#mvOk').disabled = false; });
    pinta();
    const dd = q('#mvDias .day.on'); if (dd) dd.scrollIntoView({ inline: 'center', block: 'nearest' });
    q('#mvOk').addEventListener('click', async () => {
      const r = ov.querySelector('input[name="mvT"]:checked'); if (!r) return;
      const t = Object.assign({ id: r.value }, c.turnos[r.value]), bt = q('#mvOk'); bt.disabled = true;
      try { await moverPedido(p, c, dia, t); }
      catch (e) { console.error(e); bt.disabled = false; const er = q('#mvErr'); er.textContent = 'No se pudo cambiar. Revisá la conexión y probá de nuevo.'; er.classList.remove('hidden'); return; }
      ov.remove();
      const antes = turnoTxt(c, p.fecha, p), ahora = turnoTxt(c, dia, t);
      const msg = `Hola ${p.nombre}, te cambiamos el turno de la PPAM (${c.nombre}):\nAntes: ${antes}\nAhora: ${ahora}\n\n${p.manual ? 'Si no podés, avisame.' : 'Lo ves en "Mis turnos". Si no podés, avisame.'}`, wa = waMsg(p.celular, msg);
      sheet(`<div class="ok-big"><div class="o">${I('check', 'width:30px;height:30px;stroke-width:2.6')}</div><h3>${esc(p.nombre)} pasó al turno de ${esc(fmtHora(t.desde))} a ${esc(fmtHora(t.hasta))}</h3><p>${esc(cap(fmtDia(dia)))} · ${esc(((c.puntos || {})[t.punto] || {}).nombre || '')}</p><p><span class="tag confirmado">Confirmado</span></p></div>${wa ? `<pre class="lprev">${esc(msg)}</pre><a class="btn" href="${esc(wa)}" target="_blank" rel="noopener">${I('chat')}Avisarle por WhatsApp</a>` : ''}<button type="button" class="btn alt" data-cerrar>Listo</button>`);
      S.coord.dia = dia; S.coord.flash = 'dt-' + t.id; if (S.route.name === 'coord') renderCoord();
    });
  }
  // Pasa el pedido al turno nuevo (confirmado, con el mismo id de hermano) y libera el anterior, todo en un solo envío
  async function moverPedido(p, c, fecha, t) {
    const nid = c.id + '__' + fecha + '__' + t.id + '__' + p.uid, b = S.db.batch(), ahora = new Date().toISOString(), yo = S.user.email.toLowerCase();
    const previo = S.coord.pedidos[nid];
    if (previo) b.update(S.db.doc('pedidos/' + nid), { estado: 'confirmado', actualizado: ahora, por: yo });   // ya tenía un pedido no confirmado en ese turno
    else {
      const d = { cid: c.id, fecha, tid: t.id, punto: t.punto, desde: t.desde, hasta: t.hasta, uid: p.uid, nombre: p.nombre, apellido: p.apellido, congregacion: p.congregacion, estado: 'confirmado', creado: ahora, por: yo,
        movido: { de: p.id, fecha: p.fecha, desde: p.desde, hasta: p.hasta, punto: p.punto, at: ahora } };
      ['email', 'celular', 'nota'].forEach(k => { if (p[k]) d[k] = p[k]; }); if (p.manual) d.manual = true;
      b.set(S.db.doc('pedidos/' + nid), d);
    }
    b.set(S.db.doc('cupos/' + cupoId(c.id, fecha, t.id)), { cid: c.id, fecha, tid: t.id, ocupados: { [p.uid]: 'c' } }, { merge: true });
    b.update(S.db.doc('cupos/' + cupoId(c.id, p.fecha, p.tid)), { ['ocupados.' + p.uid]: S.del() });
    b.delete(S.db.doc('pedidos/' + p.id));
    await b.commit();
    S.db.doc('companeros/' + cupoId(c.id, p.fecha, p.tid)).update({ ['n.' + p.uid]: S.del() }).catch(() => {});
    auditar(c.id, 'movio', `cambió a ${p.nombre} ${p.apellido} de ${turnoTxt(c, p.fecha, p)} a ${turnoTxt(c, fecha, t)}`);
  }
  function textoVoluntarios(c, dias) {
    const i0 = dias.indexOf(S.coord.semana), ds = dias.slice(i0 < 0 ? 0 : i0, (i0 < 0 ? 0 : i0) + 7);
    const lin = [];
    ds.forEach(d => turnosDelDia(c, d).forEach(t => {
      const n = cupoDe(c, t), oc = Object.keys((S.coord.cupos[cupoId(c.id, d, t.id)] || {}).ocupados || {}).length;
      if (oc < n) lin.push(`• ${cap(fmtDia(d))} · ${fmtHora(t.desde)} a ${fmtHora(t.hasta)} · ${c.puntos[t.punto].nombre} (falta${n - oc > 1 ? 'n ' + (n - oc) : ' 1'})`);
    }));
    return `*PPAM · ${c.nombre}* (${c.ciudad || ''})\nNecesitamos voluntarios para estos turnos:\n\n${lin.join('\n') || 'Por ahora están todos cubiertos.'}\n\nPedí tu turno acá: ${linkCampana(c)}`;
  }
  function textoDia(c, peds) {
    const d = S.coord.dia, ts = turnosDelDia(c, d);
    return `*PPAM · ${c.nombre}* — ${cap(fmtDia(d))}\n\n` + ts.map(t => {
      const ps = peds.filter(p => p.fecha === d && p.tid === t.id && p.estado === 'confirmado');
      return `*${fmtHora(t.desde)} a ${fmtHora(t.hasta)} · ${c.puntos[t.punto].nombre}*\n${ps.length ? ps.map(p => `  – ${p.nombre} ${p.apellido}`).join('\n') : '  (sin confirmar)'}`;
    }).join('\n\n');
  }
  /* ---------- Lista completa: quiénes van (día, semana o campaña) para WhatsApp o para imprimir ---------- */
  function datosLista(c, o) {
    const ds0 = diasDe(c).filter(d => d >= hoy()), d0 = ds0.includes(S.coord.dia) ? S.coord.dia : ds0[0];
    const ds = !d0 ? [] : o.rango === 'dia' ? [d0] : o.rango === 'semana' ? ds0.filter(d => d >= d0 && d <= addDays(d0, 6)) : ds0;
    const peds = Object.values(S.coord.pedidos || {}).filter(p => p.estado === 'confirmado' || (o.pend && p.estado === 'pendiente'));
    return ds.map(d => ({ d, ts: turnosDelDia(c, d).map(t => { const ps = peds.filter(p => p.fecha === d && p.tid === t.id).sort((a, b) => (a.estado === 'confirmado' ? 0 : 1) - (b.estado === 'confirmado' ? 0 : 1)); return { t, p: (c.puntos || {})[t.punto] || {}, ps, falta: Math.max(0, cupoDe(c, t) - ps.filter(q => q.estado === 'confirmado').length) }; }) })).filter(x => x.ts.length);
  }
  const persTxt = (p, o) => `${p.nombre} ${p.apellido}${p.estado === 'pendiente' ? ' (por confirmar)' : ''}${o.cel && p.celular ? ' · ' + p.celular : ''}`;
  function textoLista(c, o) {
    const L = datosLista(c, o);
    if (!L.length) return '';
    const tit = o.rango === 'dia' ? cap(fmtDia(L[0].d)) : `${cap(fmtDia(L[0].d))} al ${fmtDia(L[L.length - 1].d)}`;
    return `*PPAM · ${c.nombre}* — ${tit}\n` + L.map(x => `\n*${cap(fmtDia(x.d))}*\n` + x.ts.map(({ t, p, ps, falta }) => `${fmtHora(t.desde)} a ${fmtHora(t.hasta)} · ${p.nombre || ''}: ${ps.length ? ps.map(q => persTxt(q, o)).join(', ') : 'nadie todavía'}${falta ? ` (${falta === 1 ? 'falta 1' : 'faltan ' + falta})` : ''}`).join('\n')).join('\n');
  }
  function imprimirLista(c, o) {
    const L = datosLista(c, o), w = window.open('', '_blank');
    if (!w) { toast('El navegador bloqueó la ventana para imprimir. Permitila y probá de nuevo.'); return; }
    const filas = L.map(x => `<h2>${esc(cap(fmtDia(x.d)))}</h2><table><thead><tr><th>Horario</th><th>Punto</th><th>Quiénes van</th></tr></thead><tbody>${x.ts.map(({ t, p, ps, falta }) => `<tr><td>${esc(fmtHora(t.desde))} a ${esc(fmtHora(t.hasta))}</td><td>${esc(p.nombre || '')}</td><td>${ps.map(q => `<div${q.estado === 'pendiente' ? ' class="pe"' : ''}>${esc(persTxt(q, o))}</div>`).join('')}${falta ? `<div class="fa">${falta === 1 ? 'Falta 1' : 'Faltan ' + falta}</div>` : ''}</td></tr>`).join('')}</tbody></table>`).join('');
    w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>PPAM · ${esc(c.nombre)}</title><style>body{font:13px/1.4 system-ui,sans-serif;color:#1d2622;margin:24px}h1{font-size:18px;margin:0 0 4px;color:#12433F}h2{font-size:14px;margin:18px 0 6px;color:#12433F}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ccc;padding:5px 7px;text-align:left;vertical-align:top}th{background:#f1f4f3}td:first-child{white-space:nowrap;width:110px}.pe{font-style:italic;color:#8a5a00}.fa{color:#b3261e;font-weight:600}h2{break-after:avoid}tr{break-inside:avoid}</style></head><body><h1>PPAM · ${esc(c.nombre)}</h1><div>${esc(c.ciudad || '')}</div>${filas || '<p>No hay turnos en esos días.</p>'}</body></html>`);
    w.document.close(); w.focus(); setTimeout(() => { try { w.print(); } catch (e) { /* nada */ } }, 300);
  }
  function listaCompleta(c) {
    if (!c) return;
    const o = { rango: S.coord.lr || 'dia', pend: true, cel: false };
    const ov = sheet(`<h3>Lista completa</h3><p class="hint">Quiénes van a cada turno, para mandar al grupo o imprimir.</p>
      <div class="seg2" role="group" aria-label="Qué días">${[['dia', 'Este día'], ['semana', 'Esta semana'], ['campana', 'Toda la campaña']].map(([k, l]) => `<button type="button" data-lr="${k}" class="${o.rango === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <label class="ck"><input type="checkbox" id="lPend" checked> <span>Incluir los que faltan confirmar</span></label>
      <label class="ck"><input type="checkbox" id="lCel"> <span>Incluir los celulares <small>(solo para coordinadores; no lo mandes al grupo)</small></span></label>
      <pre class="lprev" id="lPrev"></pre>
      <div class="two"><button type="button" class="btn" id="lWa">${I('chat')}WhatsApp</button><button type="button" class="btn alt" id="lPr">Imprimir</button></div><button type="button" class="btn alt" data-cerrar>Cerrar</button>`);
    const q = (s) => ov.querySelector(s);
    const prev = () => { o.pend = q('#lPend').checked; o.cel = q('#lCel').checked; const t = textoLista(c, o); q('#lPrev').textContent = t ? t.replace(/\*/g, '') : 'No hay turnos en esos días.'; ov.querySelectorAll('[data-lr]').forEach(b => b.classList.toggle('on', b.dataset.lr === o.rango)); };
    ov.querySelectorAll('[data-lr]').forEach(b => b.addEventListener('click', () => { o.rango = S.coord.lr = b.dataset.lr; prev(); }));
    q('#lPend').addEventListener('change', prev); q('#lCel').addEventListener('change', prev);
    q('#lWa').addEventListener('click', () => { const t = textoLista(c, o); if (t) compartir(t); });
    q('#lPr').addEventListener('click', () => imprimirLista(c, o));
    prev();
  }
  // Buscador de "Confirmados" (en Pedidos): filtra sin volver a dibujar
  function bindBuscaConf() {
    const inp = $('cPq'), box = $('cConf'); if (!box) return;
    const vt = box.querySelector('[data-vtodos]'); if (vt) vt.addEventListener('click', () => { S.coord.verTodos = vt.dataset.vtodos; renderCoord(); });
    if (!inp) return;
    inp.addEventListener('input', () => {
      const t = sinTilde(inp.value.trim()).toLowerCase(); let n = 0;
      box.querySelectorAll('.cfr').forEach(r => { const si = t ? r.dataset.pq.includes(t) : !r.classList.contains('mas'); r.classList.toggle('hidden', !si); if (si) n++; });
      const v = box.querySelector('.vtodos'); if (v) v.classList.toggle('hidden', !!t);
      $('cPq0').classList.toggle('hidden', n > 0);
    });
  }
  /* ---------- Configurar una campaña (coordinadores y administradores) ---------- */
  function coordConfig(c) {
    const puntos = Object.keys(c.puntos || {}).map(id => Object.assign({ id }, c.puntos[id]));
    const turnos = Object.keys(c.turnos || {}).map(id => Object.assign({ id }, c.turnos[id])).sort((a, b) => (a.desde + a.hasta).localeCompare(b.desde + b.hasta));
    const aj = S.coord.aj || 'puntos';
    let h = `<div class="seg2 aj"><button type="button" data-aj="campana" class="${aj === 'campana' ? 'on' : ''}">Campaña</button><button type="button" data-aj="puntos" class="${aj === 'puntos' ? 'on' : ''}">Puntos y turnos</button>${conPubs(c) || conMant(c) ? `<button type="button" data-aj="carritos" class="${aj === 'carritos' ? 'on' : ''}">Carritos</button>` : ''}<button type="button" data-aj="hist" class="${aj === 'hist' ? 'on' : ''}">Historial</button></div>`;
    if (aj === 'carritos' && (conPubs(c) || conMant(c))) { if (!S.pubs) cargarPubs().then(() => { if (S.route.name === 'coord' && S.coord.aj === 'carritos') renderCoord(); }); return h + coordCarritos(c); }
    if (aj === 'hist') return h + `<p class="note hnote">Quién cambió o borró algo en esta campaña, y cuándo. Nadie puede editar ni borrar estas líneas. Se guardan 6 meses.</p>` + historialHTML(Object.keys(S.coord.aud || {}).map(id => Object.assign({ id }, S.coord.aud[id])), { cam: false });
    if (aj === 'campana') {
      h += `<div class="sec">Datos de la campaña</div><div class="card cfcard" data-editable style="padding:12px 13px 4px;"><div class="pcw cfl">
      <div class="lbl">Foto de portada</div><div class="portada"${fotoAttr(c.id, c.portada, `background-image:${colorDe(c)};`)}></div>
      <div class="pills"><label class="sbtn">${I('camera')}${c.portada ? 'Cambiar foto' : 'Subir foto'}<input type="file" accept="image/*" id="cfFoto" hidden></label>${c.portada ? '<button type="button" class="sbtn bad" id="cfFotoDel">Quitar foto</button>' : ''}</div>
      <p class="small-hint">Una foto apaisada del lugar, sin personas reconocibles. Se achica sola antes de subirse. Sin foto se usa el color de la campaña.</p></div><div class="pcw cfr">
      <div class="fld"><label for="cfNom">Nombre</label><input id="cfNom" value="${esc(c.nombre)}"></div>
      <div class="two"><div class="fld"><label for="cfCiu">Ciudad</label><input id="cfCiu" value="${esc(c.ciudad || '')}"></div><div class="fld"><label for="cfLug">Lugar (opcional)</label><input id="cfLug" value="${esc(c.lugar || '')}"></div></div>
      <div class="two"><div class="fld"><label for="cfDes">Desde</label><input id="cfDes" type="date" value="${esc(c.desde || '')}"></div><div class="fld"><label for="cfHas">Hasta</label><input id="cfHas" type="date" value="${esc(c.hasta || '')}"></div></div>
      <div class="fld"><label for="cfCon">WhatsApp de contacto (opcional)</label><input id="cfCon" type="tel" autocomplete="off" value="${esc(c.contacto || '')}" placeholder="343 555-0000"><small class="celok" id="cfConOk"></small><p class="small-hint" style="margin-top:6px">Los hermanos anotados ven el botón "Avisar al coordinador que no puedo ir", que les abre WhatsApp a este número con el turno ya escrito. Si lo dejás vacío, el botón no aparece.</p></div>
      <label class="ck"><input type="checkbox" id="cfPubs"${c.pubsOn ? ' checked' : ''}> <span><b>Llevar la cuenta de las publicaciones</b><br>Carritos con QR: al terminar el turno, los hermanos escanean el carrito y cuentan lo que se dejó. Apagado, la campaña funciona como siempre.</span></label>
      <label class="ck"><input type="checkbox" id="cfMant"${c.mantOn ? ' checked' : ''}> <span><b>Mantenimiento de los carritos</b><br>"¿El carrito quedó bien?" al terminar el turno, problemas, reparaciones y revisión periódica.</span></label>
      <div class="fld" style="margin:-6px 0 10px 32px"><label for="cfRev">Revisar cada</label><select id="cfRev">${[15, 30, 60, 90].map(n => `<option value="${n}"${(c.revDias || 30) === n ? ' selected' : ''}>${n} días</option>`).join('')}</select></div>
      <label class="ck"><input type="checkbox" id="cfAct"${c.activa !== false ? ' checked' : ''}> <span>Visible para todos (si la desmarcás, deja de aparecer en el inicio)</span></label>
      <div class="lbl" style="margin-top:6px">¿Quién puede anotarse?</div>
      <label class="ck rd"><input type="radio" name="cfHab" value="todos"${c.soloHab ? '' : ' checked'}> <span><b>Todos los hermanos habilitados</b><br>Como hasta ahora: cualquier hermano con su link puede anotarse en esta campaña.</span></label>
      <label class="ck rd"><input type="radio" name="cfHab" id="cfSolo" value="solo"${c.soloHab ? ' checked' : ''}> <span><b>Solo los habilitados para esta campaña</b><br>El coordinador habilita a cada hermano (en Hermanos) y le manda el link de esta campaña. Los demás la ven con candado y pueden pedir acceso.</span></label>
      <label class="ck" style="margin-left:32px"><input type="checkbox" id="cfBloq"${c.verBloq === false ? '' : ' checked'}> <span>Mostrarla con candado a los no habilitados (si la desmarcás, no la ven)</span></label>
      ${c.soloHab ? habCampHTML(c) : ''}
      <button type="button" class="btn" id="cfSave" style="margin-bottom:10px;">Guardar datos</button></div></div>`;
      return h;
    }
    const vistosT = {}, repetidos = new Set();
    turnos.forEach(t => { (t.dias || []).forEach(d => { const k = t.punto + '|' + t.desde + '|' + t.hasta + '|' + d; if (vistosT[k] && vistosT[k] !== t.id) { repetidos.add(t.id); repetidos.add(vistosT[k]); } else vistosT[k] = t.id; }); });
    const corta = diasCorta(c), validos = corta ? corta.map(x => x.d) : [0, 1, 2, 3, 4, 5, 6];
    const diasTxt = (ds) => corta ? corta.filter(x => (ds || []).includes(x.d)).map(x => DOW[x.d] + ' ' + x.n).join(', ') || 'Ningún día de la campaña' : (ds || []).slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map(d => DOW[d]).join(', ') || 'Ningún día';
    const fuera = (t) => (t.dias || []).filter(d => !validos.includes(d));
    const conTurnos = puntos.filter(p => turnos.some(t => t.punto === p.id));
    h += depositosHTML(c, puntos);
    h += `<div class="sec">Puntos y turnos <button type="button" class="sbtn" data-punto="">+ Punto</button></div>`;
    if (!puntos.length) h += '<div class="card"><div class="empty">Agregá el primer punto (un carrito, un stand…). Después le cargás sus horarios.</div></div>';
    h += '<div class="pcw pcs">';
    puntos.forEach(p => {
      const ts = turnos.filter(t => t.punto === p.id), mismos = ts.length > 1 && ts.every(t => diasTxt(t.dias) === diasTxt(ts[0].dias));
      const rep = ts.filter(t => repetidos.has(t.id)).length, nf = (p.fotos || []).length;
      h += `<div class="pc aj" id="pc-${esc(p.id)}"><div class="pt"><div class="th"${fotoAttr(c.id, (p.fotos || [])[0])}>${I(p.tipo === 'carrito' ? 'cart' : p.tipo === 'stand' ? 'stand' : 'pin')}</div><div class="tx"><b>${esc(p.nombre)}</b><small>${esc((TIPOS[p.tipo] || TIPOS.otro)[1])} · ${cupoDe(c, { punto: p.id })} por turno${p.detalle ? ' · ' + esc(p.detalle) : ''}</small><small class="est ${p.lat != null ? 'ok' : 'warn'}">${p.lat != null ? 'Marcado en el mapa' : 'Sin marcar en el mapa: tocá Editar'}${nf ? ' · ' + nf + (nf === 1 ? ' foto' : ' fotos') : ''}</small></div><button type="button" class="sbtn" data-punto="${esc(p.id)}">Editar</button></div>`;
      const tf = ts.filter(t => fuera(t).length);
      if (tf.length) h += `<div class="pav fue">${I('cal', 'width:14px;height:14px;flex-shrink:0;margin-top:1px')}<span><b>${tf.length === 1 ? 'Un turno tiene' : tf.length + ' turnos tienen'} días fuera de la campaña</b> (${esc([...new Set(tf.flatMap(fuera))].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map(d => DOW[d]).join(', '))}). No se muestran a nadie. Tocá el turno y guardalo para corregirlo.</span></div>`;
      if (rep) h += `<div class="pav" id="avRep">${I('alert', 'width:14px;height:14px;flex-shrink:0;margin-top:1px')}<span><b>${rep === 2 ? 'Hay un turno repetido' : 'Hay turnos repetidos'}</b> Los hermanos ven dos botones iguales. Borrá el que sobra, o dejá uno solo y subile el cupo al punto.</span></div>`;
      h += `<div class="tlbl">${ts.length ? (ts.length === 1 ? '1 turno' : ts.length + ' turnos') + (mismos ? ' · ' + esc(diasTxt(ts[0].dias)) : '') : 'Sin turnos todavía'}</div>`;
      h += `<div class="tch">${ts.map(t => `<button type="button" class="tchip${repetidos.has(t.id) || fuera(t).length ? ' rep' : ''}" data-turno="${esc(t.id)}"><b class="num">${esc(t.desde)}–${esc(t.hasta)}</b>${repetidos.has(t.id) ? '<small class="r">Repetido</small>' : fuera(t).length ? '<small class="r">Días fuera</small>' : mismos ? '' : `<small>${esc(diasTxt(t.dias))}</small>`}</button>`).join('')}<button type="button" class="tchip add" data-turno="" data-tpto="${esc(p.id)}">+ Turno</button></div>`;
      if (!ts.length && conTurnos.length) h += `<button type="button" class="linkish cph" data-cph="${esc(p.id)}">Copiar los horarios de otro punto</button>`;
      h += '</div>';
    });
    const huerf = turnos.filter(t => !(c.puntos || {})[t.punto]);
    h += '</div>';
    if (huerf.length) h += `<div class="pc aj"><div class="tlbl">Turnos de un punto que ya no existe</div><div class="tch">${huerf.map(t => `<button type="button" class="tchip rep" data-turno="${esc(t.id)}"><b class="num">${esc(t.desde)}–${esc(t.hasta)}</b><small>${esc(diasTxt(t.dias))}</small></button>`).join('')}</div></div>`;
    return h;
  }
  function copiarHorarios(c, pid) {
    const otros = Object.keys(c.puntos || {}).filter(k => k !== pid && Object.values(c.turnos || {}).some(t => t.punto === k));
    const ov = sheet(`<h3>Copiar horarios</h3><p class="hint">Se cargan en <b>${esc(c.puntos[pid].nombre)}</b> los mismos turnos (horario y días) del punto que elijas. Después los podés cambiar uno por uno.</p>${otros.map(k => { const ts = Object.values(c.turnos).filter(t => t.punto === k).sort((a, b) => a.desde.localeCompare(b.desde)); return `<button type="button" class="btn alt cphb" data-de="${esc(k)}" style="text-align:left;display:block;"><b>${esc(c.puntos[k].nombre)}</b><small style="display:block;font-weight:500;color:var(--ink3);">${ts.map(t => esc(t.desde)).join(' · ')}</small></button>`; }).join('')}<button type="button" class="btn alt" data-cerrar>Cancelar</button>`);
    ov.querySelectorAll('[data-de]').forEach(bt => bt.addEventListener('click', async () => {
      if (ov.dataset.enviando) return;
      const upd = {};
      const corta = diasCorta(c); Object.values(c.turnos).filter(t => t.punto === bt.dataset.de).forEach(t => { const dias = (t.dias || []).filter(d => !corta || corta.some(x => x.d === d)); if (dias.length) upd['turnos.t' + uidGen()] = { punto: pid, desde: t.desde, hasta: t.hasta, dias }; });
      if (!Object.keys(upd).length) { toast('Ese punto no tiene turnos en los días de esta campaña.'); return; }
      ov.dataset.enviando = '1'; ov.querySelectorAll('[data-de]').forEach(x => { x.disabled = true; });
      try { await S.db.doc('campanas/' + c.id).update(upd); auditar(c.id, 'creo_turno', `copió ${Object.keys(upd).length} turno(s) de ${c.puntos[bt.dataset.de].nombre} a ${c.puntos[pid].nombre}`); ov.remove(); toast(Object.keys(upd).length === 1 ? '1 turno copiado' : Object.keys(upd).length + ' turnos copiados'); } catch (e) { delete ov.dataset.enviando; ov.querySelectorAll('[data-de]').forEach(x => { x.disabled = false; }); console.error(e); toast('No se pudo copiar.'); }
    }));
  }
  async function guardarCampo(c, path, value, msg) {
    try { await S.db.doc('campanas/' + c.id).update({ [path]: value }); if (msg) toast(msg); return true; }
    catch (e) { console.error(e); toast('No se pudo guardar. Probá de nuevo.'); return false; }
  }
  function bindConfig(c) {
    const tab = $('cTab');
    if (tab && S.coord.aj === 'carritos') tab.addEventListener('click', (e) => {
      const b = e.target.closest('[data-knuevo],[data-kficha],[data-ketiq]'); if (!b) return;
      if (b.dataset.knuevo !== undefined) editarCarrito(c);
      else if (b.dataset.kficha) fichaCarrito(c.id, b.dataset.kficha);
      else imprimirEtiquetas(c);
    });
    if (!$('cfSave')) return;
    $('cfFoto').addEventListener('change', (e) => { const f = e.target.files && e.target.files[0]; if (f) subirPortada(c, f); });
    if ($('cfFotoDel')) $('cfFotoDel').addEventListener('click', async () => {
      if (!confirm('¿Quitar la foto de portada?')) return;
      const b = S.db.batch(); b.update(S.db.doc('campanas/' + c.id), { portada: S.del() }); b.delete(S.db.doc('fotos/' + fotoKey(c.id, c.portada)));
      try { await b.commit(); auditar(c.id, 'borro_foto', 'quitó la foto de portada'); toast('Foto quitada'); } catch (e) { console.error(e); toast('No se pudo quitar.'); }
    });
    bindCel($('cfCon'), $('cfConOk'));
    if ($('cfPasar')) $('cfPasar').addEventListener('click', () => pasarAnotados(c));
    const hb = document.querySelector('[data-hcamp]'); if (hb) hb.addEventListener('click', () => { S.hcampIr = hb.dataset.hcamp; });
    $('cfSave').addEventListener('click', async () => {
      const bs = $('cfSave'); if (bs.disabled) return;
      const d = { nombre: $('cfNom').value.trim(), ciudad: $('cfCiu').value.trim(), lugar: $('cfLug').value.trim(), desde: $('cfDes').value, hasta: $('cfHas').value, activa: $('cfAct').checked, pubsOn: $('cfPubs').checked, mantOn: $('cfMant').checked, revDias: parseInt($('cfRev').value, 10) || 30, soloHab: $('cfSolo').checked, verBloq: $('cfBloq').checked };
      const con = $('cfCon').value.trim(), cn = normCel(con);
      if (con && !cn.ok) { toast('El WhatsApp de contacto no parece un celular. ' + CEL_ERR); return; }
      d.contacto = con ? cn.txt : S.del();
      if (!d.nombre || !d.desde || !d.hasta) { toast('Completá el nombre y las fechas.'); return; }
      if (d.hasta < d.desde) { toast('La fecha "hasta" es anterior a "desde".'); return; }
      const cam = []; if (d.nombre !== c.nombre) cam.push(`nombre ("${c.nombre}" → "${d.nombre}")`); if (d.ciudad !== (c.ciudad || '')) cam.push(`ciudad (${c.ciudad || '—'} → ${d.ciudad})`); if (d.lugar !== (c.lugar || '')) cam.push('lugar'); if (d.desde !== c.desde || d.hasta !== c.hasta) cam.push(`fechas (${c.desde} a ${c.hasta} → ${d.desde} a ${d.hasta})`); if (d.activa !== (c.activa !== false)) cam.push(d.activa ? 'la hizo visible' : 'la ocultó'); if (d.mantOn !== !!c.mantOn) cam.push(d.mantOn ? 'prendió el mantenimiento de carritos' : 'apagó el mantenimiento de carritos'); if (d.soloHab !== !!c.soloHab) cam.push(d.soloHab ? 'pidió habilitación propia para anotarse' : 'abrió la campaña a todos los habilitados'); if (d.pubsOn !== !!c.pubsOn) cam.push(d.pubsOn ? 'prendió la cuenta de publicaciones' : 'apagó la cuenta de publicaciones'); if ((con ? cn.txt : '') !== (c.contacto || '')) cam.push(con ? 'WhatsApp de contacto (' + cn.txt + ')' : 'quitó el WhatsApp de contacto');
      bs.disabled = true;
      try { await S.db.doc('campanas/' + c.id).update(d); if (cam.length) auditar(c.id, 'cambio_campana', 'cambió los datos de la campaña: ' + cam.join(', ')); S.sucio = false; S.pendRender = false; toast('Guardado'); render(); } catch (e) { console.error(e); toast('No se pudo guardar.'); }
      if (bs.isConnected) bs.disabled = false;
    });
  }
  const ER = { centro: [-31.73, -60.53], caja: '-60.85,-30.1,-57.8,-34.1' };
  async function nominatim(ruta, params) {
    const u = 'https://nominatim.openstreetmap.org/' + ruta + '?' + new URLSearchParams(Object.assign({ format: 'jsonv2', 'accept-language': 'es' }, params));
    const r = await fetch(u, { headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error('nominatim');
    return r.json();
  }
  function textoDir(a, nombre) {
    a = a || {};
    const calle = a.road || a.pedestrian || a.footway || a.square || a.neighbourhood || '';
    const loc = a.city || a.town || a.village || a.municipality || '';
    const s = [calle && (calle + (a.house_number ? ' ' + a.house_number : '')), loc].filter(Boolean).join(', ');
    return (s || nombre || '').slice(0, 150);
  }
  async function direccionDe(lat, lng) {
    try { const r = await nominatim('reverse', { lat, lon: lng, zoom: 18, addressdetails: 1 }); return textoDir(r.address, r.name); } catch (e) { return ''; }
  }
  async function buscarLugar(txt) {
    const r = await nominatim('search', { q: txt, countrycodes: 'ar', viewbox: ER.caja, bounded: 1, limit: 6, addressdetails: 1 });
    return (r || []).map(x => ({ lat: +x.lat, lng: +x.lon, nombre: x.name || '', dir: textoDir(x.address, x.name), txt: x.display_name || '' }));
  }
  async function centroMapa(c, st) {
    if (st.lat != null) return { ll: [st.lat, st.lng], z: 17 };
    const otro = Object.values(c.puntos || {}).find(p => p.lat != null);
    if (otro) return { ll: [otro.lat, otro.lng], z: 16 };
    const ciu = (c.ciudad || '').trim();
    if (ciu) {
      if (!(ciu in S.geoCiudad)) { try { const r = await buscarLugar(ciu + ', Entre Ríos'); S.geoCiudad[ciu] = r[0] ? [r[0].lat, r[0].lng] : null; } catch (e) { S.geoCiudad[ciu] = null; } }
      if (S.geoCiudad[ciu]) return { ll: S.geoCiudad[ciu], z: 14 };
    }
    return { ll: ER.centro, z: 8 };
  }
  function crearMapa(el, cen, pos, alTocar) {
    const L = window.L;
    const map = L.map(el, { attributionControl: true }).setView(cen.ll, cen.z);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
    const icon = L.divIcon({ className: 'pinx', html: '<i></i>', iconSize: [30, 40], iconAnchor: [15, 38] });
    let mk = null;
    const poner = (lat, lng, mover) => {
      if (!mk) { mk = L.marker([lat, lng], { draggable: true, icon }).addTo(map); mk.on('dragend', () => alTocar(mk.getLatLng())); }
      else mk.setLatLng([lat, lng]);
      if (mover) map.setView([lat, lng], Math.max(map.getZoom(), 17));
    };
    if (pos) poner(pos[0], pos[1]);
    map.on('click', (e) => { poner(e.latlng.lat, e.latlng.lng); alTocar(e.latlng); });
    setTimeout(() => map.invalidateSize(), 60);
    return { map, poner, quitar: () => { if (mk) { map.removeLayer(mk); mk = null; } } };
  }
  // Pantalla completa: buscar por nombre o dirección y marcar con comodidad.
  function buscarEnMapa(c, st, listo, que) {
    que = que || 'el punto';
    const ov = document.createElement('div'); ov.className = 'mapfull';
    ov.innerHTML = `<div class="mf-top"><button type="button" class="mf-back" data-mf-cerrar>${I('back')}Volver</button><h3>Marcar en el mapa</h3>
      <form class="mf-bus" id="mfForm"><input id="mfQ" placeholder="Buscá un lugar o una dirección" autocomplete="off"><button type="submit" class="sbtn pri">Buscar</button></form><div class="mf-res hidden" id="mfRes"></div></div>
      <div class="mf-map" id="mfMap"><div class="mapmsg">Cargando el mapa…</div></div>
      <div class="mf-bot"><div id="mfDir" class="mf-dir">Tocá el mapa donde ${que === 'el punto' ? 'va el punto' : 'está ' + esc(que)}.</div><div class="mf-acts"><button type="button" class="btn alt" data-mf-cerrar>Cancelar</button><button type="button" class="btn" id="mfOk" disabled>✓ Usar este lugar</button></div></div>`;
    document.body.appendChild(ov);
    const q = (s) => ov.querySelector(s);
    let sel = st.lat != null ? { lat: st.lat, lng: st.lng, dir: '' } : null, mapa = null;
    const elegir = (lat, lng, dir, mover) => {
      sel = { lat, lng, dir: dir || '' }; q('#mfOk').disabled = false;
      if (mapa) mapa.poner(lat, lng, mover);
      q('#mfDir').innerHTML = dir ? `<b>${esc(dir)}</b><br><small>Podés arrastrar el pin para afinar.</small>` : 'Buscando la dirección…';
      if (!dir) direccionDe(lat, lng).then(d => { if (sel && sel.lat === lat && sel.lng === lng) { sel.dir = d; q('#mfDir').innerHTML = `<b>${esc(d || 'Lugar marcado')}</b><br><small>Podés arrastrar el pin para afinar.</small>`; } });
    };
    if (sel) q('#mfOk').disabled = false;
    ov.addEventListener('click', (e) => { if (e.target.closest('[data-mf-cerrar]')) ov.remove(); });
    centroMapa(c, st).then(async (cen) => {
      try { await cargarLeaflet(); if (!ov.isConnected) return; q('#mfMap').innerHTML = ''; mapa = crearMapa(q('#mfMap'), cen, sel ? [sel.lat, sel.lng] : null, (ll) => elegir(ll.lat, ll.lng)); }
      catch (e) { q('#mfMap').innerHTML = '<div class="mapmsg">No se pudo cargar el mapa. Revisá la conexión.</div>'; }
    });
    q('#mfForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const t = q('#mfQ').value.trim(); if (!t) return;
      const box = q('#mfRes'); box.classList.remove('hidden'); box.innerHTML = '<div>Buscando…</div>';
      try {
        const rs = await buscarLugar(c.ciudad && !t.toLowerCase().includes(c.ciudad.toLowerCase()) ? t + ', ' + c.ciudad : t).then(r => r.length ? r : buscarLugar(t));
        box.innerHTML = rs.length ? rs.map((r, i) => `<button type="button" data-mf-r="${i}">${I('pin', 'width:15px;height:15px;margin-right:6px;color:var(--pri)')}${esc(r.nombre ? r.nombre + ' · ' + r.dir : r.txt)}</button>`).join('') : '<div>No encontré ese lugar. Probá con otra forma de escribirlo, o tocá el mapa.</div>';
        box.querySelectorAll('[data-mf-r]').forEach(b => b.addEventListener('click', () => { const r = rs[+b.dataset.mfR]; box.classList.add('hidden'); elegir(r.lat, r.lng, r.dir, true); }));
      } catch (err) { box.innerHTML = '<div>No se pudo buscar. Revisá la conexión.</div>'; }
    });
    q('#mfOk').addEventListener('click', () => { if (!sel) return; ov.remove(); listo(sel.lat, sel.lng, sel.dir); });
  }
  async function subirPortada(c, file) {
    toast('Subiendo la foto…');
    try {
      const data = await achicar(file, 1400), fid = 'portada-' + uidGen(), k = fotoKey(c.id, fid);
      const b = S.db.batch();
      b.set(S.db.doc('fotos/' + k), { cid: c.id, data, creado: new Date().toISOString() });
      b.update(S.db.doc('campanas/' + c.id), { portada: fid });
      if (c.portada) b.delete(S.db.doc('fotos/' + fotoKey(c.id, c.portada)));
      S.fotos[k] = data;
      await b.commit(); toast('Foto de portada guardada');
    } catch (e) { console.error(e); toast(e && e.message === 'imagen' ? 'No se pudo leer esa imagen.' : 'No se pudo subir la foto. Probá con otra.'); }
  }
  /* ---------- Depósitos: dónde se guardan los carritos (se cargan una vez y se eligen en cada punto) ---------- */
  const listaDep = (c) => Object.keys(c.depositos || {}).map(id => Object.assign({ id }, c.depositos[id])).sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es'));
  function depositosHTML(c, puntos) {
    const ds = listaDep(c);
    if (!ds.length && !puntos.some(p => p.tipo === 'carrito' || p.tipo === 'stand')) return '';
    let h = `<div class="sec">Depósitos <button type="button" class="sbtn" data-dep="">+ Depósito</button></div>`;
    if (!ds.length) return h + '<div class="card"><div class="empty">Cargá el lugar donde se guardan los carritos, con su ubicación y una foto. Después lo elegís en cada punto y los hermanos lo ven en su turno.</div></div>';
    h += '<div class="card">' + ds.map(d => { const usan = puntos.filter(p => p.deposito === d.id).map(p => p.nombre), nf = (d.fotos || []).length;
      return `<div class="kc dpr"><span class="th"${d.fotos && d.fotos[0] ? fotoAttr(c.id, d.fotos[0]) : ''}>${d.fotos && d.fotos[0] ? '' : I('pin', 'width:20px;height:20px')}</span><span class="tx"><b>${esc(d.nombre)}</b><small>${esc([d.direccion, d.lat != null ? 'Marcado en el mapa' : 'Sin marcar en el mapa', nf ? nf + (nf === 1 ? ' foto' : ' fotos') : ''].filter(Boolean).join(' · '))}</small><small>${usan.length ? 'Lo usan: ' + esc(usan.join(', ')) : 'Todavía ningún punto lo usa'}</small></span><button type="button" class="sbtn" data-dep="${esc(d.id)}">Editar</button></div>`; }).join('') + '</div>';
    return h + '<p class="note" style="margin:6px 0 14px">Donde se guardan los carritos. Lo cargás una vez y lo elegís en cada punto (Editar → Retiro del carrito).</p>';
  }
  function editarDeposito(c, didIn, alGuardar) {
    if (!c) return;
    const did = didIn || 'd' + uidGen(), d0 = didIn ? (c.depositos || {})[didIn] || {} : {};
    const st = { fotos: (d0.fotos || []).slice(), nuevas: {}, borrar: [], lat: d0.lat != null ? d0.lat : null, lng: d0.lng != null ? d0.lng : null };
    const ov = sheet(`<h3>${didIn ? 'Editar depósito' : 'Nuevo depósito'}</h3><p class="hint">Donde los hermanos buscan y devuelven el carrito.</p>
      <div class="fld"><label for="dpNom">Nombre</label><input id="dpNom" maxlength="60" value="${esc(d0.nombre || '')}" placeholder="Depósito Salón Centro"></div>
      <div class="fld"><label for="dpDir">Dirección</label><input id="dpDir" maxlength="150" value="${esc(d0.direccion || '')}" placeholder="Urquiza 1240"></div>
      <div class="lbl">Ubicación · tocá el mapa donde está</div>
      <div class="mapedit" id="dpMap"><div class="mapmsg">Cargando el mapa…</div></div>
      <div class="okline" id="dpUbi"></div>
      <div class="pills" style="margin-top:8px"><button type="button" class="sbtn" id="dpGeo">${I('target')}Estoy acá</button><button type="button" class="sbtn" id="dpFull">${I('search')}Buscar en el mapa</button><button type="button" class="sbtn" id="dpLinkB">${I('link')}Pegar link</button></div>
      <div class="fld hidden" id="dpLinkF" style="margin:8px 0 0"><input id="dpLink" placeholder="Pegá acá el link de Google Maps" inputmode="url"></div>
      <div class="lbl" style="margin-top:12px">Fotos de la entrada (hasta 2)</div><div class="up" id="dpFotos"></div>
      <p class="small-hint">La puerta o el portón, para que lo reconozcan. Sin personas reconocibles.</p>
      <div class="fld"><label for="dpInd">Indicaciones (opcional)</label><textarea id="dpInd" rows="2" maxlength="400" placeholder="Pedir la llave a…, timbre 2, devolver con la lona puesta…">${esc(d0.indicaciones || '')}</textarea></div>
      <div class="fld"><label for="dpHor">Horario para retirar y devolver (opcional)</label><input id="dpHor" maxlength="80" value="${esc(d0.horario || '')}" placeholder="De 7:30 a 20:30"></div>
      <button type="button" class="btn" id="dpOk">Guardar depósito</button>${didIn ? '<button type="button" class="btn alt" id="dpDel" style="color:var(--bad)">Borrar este depósito</button>' : ''}<button type="button" class="btn alt" data-cerrar>Cancelar</button>`);
    const q = (s) => ov.querySelector(s);
    let mapa = null, dirAuto = '';
    const pintarUbi = () => { q('#dpUbi').innerHTML = st.lat != null ? `✓ Ubicación marcada · <button type="button" class="linkish" id="dpUbiX">quitar</button>` : ''; if (q('#dpUbiX')) q('#dpUbiX').addEventListener('click', () => { st.lat = st.lng = null; if (mapa) mapa.quitar(); pintarUbi(); }); };
    function marcar(lat, lng, dirSug, mover) {
      st.lat = +(+lat).toFixed(6); st.lng = +(+lng).toFixed(6); if (mapa) mapa.poner(st.lat, st.lng, mover); pintarUbi();
      const campo = q('#dpDir'), libre = () => !campo.value.trim() || campo.value.trim() === dirAuto; if (!libre()) return;
      const llenar = (x) => { if (x && libre()) { campo.value = x; dirAuto = x; } };
      if (dirSug) llenar(dirSug); else direccionDe(st.lat, st.lng).then(llenar);
    }
    centroMapa(c, st).then(async (cen) => {
      try { await cargarLeaflet(); if (!ov.isConnected) return; q('#dpMap').innerHTML = ''; mapa = crearMapa(q('#dpMap'), cen, st.lat != null ? [st.lat, st.lng] : null, (ll) => marcar(ll.lat, ll.lng)); }
      catch (e) { q('#dpMap').innerHTML = '<div class="mapmsg">No se pudo cargar el mapa. Usá "Estoy acá" o pegá un link de Google Maps.</div>'; }
    });
    q('#dpFull').addEventListener('click', () => buscarEnMapa(c, st, (lat, lng, dir) => marcar(lat, lng, dir, true), 'el depósito'));
    q('#dpLinkB').addEventListener('click', () => { q('#dpLinkF').classList.remove('hidden'); q('#dpLink').focus(); });
    q('#dpLink').addEventListener('input', () => { const g = parseMapsLink(q('#dpLink').value.trim()); if (g) marcar(g.lat, g.lng, '', true); });
    q('#dpGeo').addEventListener('click', () => {
      if (!navigator.geolocation) { toast('Este navegador no da la ubicación.'); return; }
      const b = q('#dpGeo'); b.disabled = true;
      navigator.geolocation.getCurrentPosition((pos) => { b.disabled = false; marcar(pos.coords.latitude, pos.coords.longitude, '', true); }, () => { b.disabled = false; toast('No se pudo obtener la ubicación. Revisá el permiso del navegador.'); }, { enableHighAccuracy: true, timeout: 15000 });
    });
    function pintarFotos() {
      q('#dpFotos').innerHTML = st.fotos.map(f => `<div class="img"${st.nuevas[f] ? ` style="background-image:url('${st.nuevas[f]}')"` : fotoAttr(c.id, f)}><button type="button" data-qf="${esc(f)}" aria-label="Quitar foto">✕</button></div>`).join('') +
        (st.fotos.length < 2 ? '<label class="add">' + I('camera', 'width:20px;height:20px;margin:0 auto 3px;display:block') + 'Agregar foto<input type="file" accept="image/*" id="dpFile"></label>' : '');
      ov.querySelectorAll('[data-qf]').forEach(b => b.addEventListener('click', () => { const f = b.dataset.qf; st.fotos = st.fotos.filter(x => x !== f); if (st.nuevas[f]) delete st.nuevas[f]; else st.borrar.push(f); pintarFotos(); }));
      if (q('#dpFile')) q('#dpFile').addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0]; if (!file) return;
        try { const data = await achicar(file, 1200), f = 'f' + uidGen(); st.nuevas[f] = data; st.fotos.push(f); pintarFotos(); }
        catch (err) { toast(err && err.message === 'imagen' ? 'No se pudo leer esa imagen.' : 'Esa foto es muy pesada. Probá con otra.'); }
      });
    }
    pintarUbi(); pintarFotos();
    q('#dpOk').addEventListener('click', async () => {
      const d = { nombre: q('#dpNom').value.trim().slice(0, 60) };
      if (!d.nombre) { toast('Poné un nombre al depósito.'); return; }
      const dir = q('#dpDir').value.trim().slice(0, 150), ind = q('#dpInd').value.trim().slice(0, 400), hor = q('#dpHor').value.trim().slice(0, 80);
      if (dir) d.direccion = dir; if (ind) d.indicaciones = ind; if (hor) d.horario = hor;
      if (st.lat != null) { d.lat = st.lat; d.lng = st.lng; }
      if (st.fotos.length) d.fotos = st.fotos;
      const b = S.db.batch(), ahora = new Date().toISOString();
      Object.keys(st.nuevas).forEach(f => { b.set(S.db.doc('fotos/' + fotoKey(c.id, f)), { cid: c.id, data: st.nuevas[f], creado: ahora }); S.fotos[fotoKey(c.id, f)] = st.nuevas[f]; });
      st.borrar.forEach(f => b.delete(S.db.doc('fotos/' + fotoKey(c.id, f))));
      b.update(S.db.doc('campanas/' + c.id), { ['depositos.' + did]: d });
      const btn = q('#dpOk'); btn.disabled = true;
      try { await b.commit(); auditar(c.id, didIn ? 'cambio_punto' : 'creo_punto', (didIn ? 'cambió el depósito ' : 'creó el depósito ') + d.nombre); ov.remove(); toast('Depósito guardado'); if (alGuardar) alGuardar(did, d); }
      catch (e) { console.error(e); btn.disabled = false; toast('No se pudo guardar. Probá de nuevo.'); }
    });
    if (didIn) q('#dpDel').addEventListener('click', async () => {
      const usan = Object.keys(c.puntos || {}).filter(pid => c.puntos[pid].deposito === didIn);
      if (!confirm(usan.length ? `Lo usan ${usan.length === 1 ? 'un punto' : usan.length + ' puntos'}. Se les quita el depósito. ¿Borrarlo?` : '¿Borrar este depósito?')) return;
      const upd = { ['depositos.' + didIn]: S.del() }; usan.forEach(pid => { upd['puntos.' + pid + '.deposito'] = S.del(); });
      const b = S.db.batch(); b.update(S.db.doc('campanas/' + c.id), upd); (d0.fotos || []).forEach(f => b.delete(S.db.doc('fotos/' + fotoKey(c.id, f))));
      try { await b.commit(); auditar(c.id, 'borro_punto', 'borró el depósito ' + (d0.nombre || '')); ov.remove(); toast('Depósito borrado'); } catch (e) { console.error(e); toast('No se pudo borrar.'); }
    });
  }
  function editarPunto(c, pidIn) {
    const pid = pidIn || 'p' + uidGen();
    const p = pidIn ? c.puntos[pidIn] : { nombre: '', tipo: 'carrito', cupo: 2, detalle: '' };
    const st = { fotos: (p.fotos || []).slice(), nuevas: {}, borrar: [], lat: p.lat != null ? p.lat : null, lng: p.lng != null ? p.lng : null, mapsUrl: p.mapsUrl || '',
      comod: Object.assign({}, p.comod || {}), lug: { estac: Object.assign({}, (p.lugares || {}).estac || {}), bano: Object.assign({}, (p.lugares || {}).bano || {}) } };
    const LUGX = { estac: ['el estacionamiento', 'Gratis la primera hora, entrada por calle…'], bano: ['el baño', 'Dónde queda, si hay que pedir la llave…'] };
    const ov = sheet(`<h3>${pidIn ? 'Editar punto' : 'Nuevo punto'}</h3><p class="hint">Un carrito, un stand o cualquier lugar donde se pone la gente.</p>
      <div class="fld"><label for="ptNom">Nombre</label><input id="ptNom" value="${esc(p.nombre)}" placeholder="Andén 1, Hall central, Plaza…"></div>
      <div class="two"><div class="fld"><label for="ptTipo">Tipo</label><select id="ptTipo">${Object.keys(TIPOS).map(k => `<option value="${k}"${p.tipo === k ? ' selected' : ''}>${TIPOS[k][1]}</option>`).join('')}</select></div>
      <div class="fld"><label for="ptCupo">Personas por turno</label><input id="ptCupo" type="number" min="1" max="20" value="${esc(p.cupo)}"></div></div>
      <div class="fld"><label for="ptDet">Detalle corto (opcional)</label><input id="ptDet" value="${esc(p.detalle || '')}" placeholder="Frente a boleterías"></div>
      <div class="fld"><label for="ptDir">Dirección (opcional)</label><input id="ptDir" value="${esc(p.direccion || '')}" placeholder="Av. Ramírez 2598"></div>
      <div class="lbl">Ubicación · tocá el mapa donde va el punto</div>
      <div class="mapedit" id="ptMap"><div class="mapmsg">Cargando el mapa…</div></div>
      <div class="okline" id="ptUbi"></div>
      <div class="pills" style="margin-top:8px"><button type="button" class="sbtn" id="ptGeo">${I('target')}Estoy acá</button><button type="button" class="sbtn" id="ptFull">${I('search')}Buscar en el mapa</button><button type="button" class="sbtn" id="ptLinkB">${I('link')}Pegar link</button></div>
      <div class="fld hidden" id="ptLinkF" style="margin:8px 0 0"><input id="ptLink" placeholder="Pegá acá el link de Google Maps" inputmode="url"></div>
      <p class="small-hint">Tocá el mapa donde va el carrito o el stand; el pin se puede arrastrar para afinar. La dirección se completa sola.</p>
      <div class="lbl">Fotos del lugar (hasta 3)</div><div class="up" id="ptFotos"></div>
      <p class="small-hint">Del lugar, sin personas reconocibles. Se achican solas antes de subirse.</p>
      <div class="fld"><label for="ptInd">Cómo encontrarlo (opcional)</label><textarea id="ptInd" rows="2" placeholder="Entrando por Av. Ramírez, a la derecha, entre las boleterías 4 y 5.">${esc(p.indicaciones || '')}</textarea></div>
      <div class="lbl" id="ptRetL">${retiroLabel(p)}</div><div id="ptDeps"></div>
      <div class="fld${(p.deposito && p.deposito !== 'otro') || (!p.retiro && Object.keys(c.depositos || {}).length) ? ' hidden' : ''}" id="ptRetF"><textarea id="ptRet" rows="2" aria-labelledby="ptRetL" placeholder="Dónde se busca y se devuelve">${esc(p.retiro || '')}</textarea></div>
      <div class="lbl">Comodidades del lugar</div>
      <div class="cmsel">${COMOD.map(([k, txt, ic]) => `<label class="${st.comod[k] ? 'on' : ''}"><input type="checkbox" data-cm="${k}"${st.comod[k] ? ' checked' : ''}>${I(ic, 'width:16px;height:16px')}${txt}</label>`).join('')}</div>
      ${Object.keys(LUGX).map(k => `<div class="lugx${st.comod[k] ? '' : ' hidden'}" id="lx-${k}"><div class="t">${I(k === 'estac' ? 'auto' : 'bano', 'width:16px;height:16px')}¿Dónde está ${LUGX[k][0]}? <small>(opcional)</small></div><div class="okline" id="lxOk-${k}"></div>
        <div class="pills"><button type="button" class="sbtn" data-lxgeo="${k}">${I('target')}Estoy acá</button><button type="button" class="sbtn" data-lxmap="${k}">${I('search')}Buscar en el mapa</button><button type="button" class="sbtn" data-lxlink="${k}">${I('link')}Pegar link</button></div>
        <div class="fld hidden" id="lxLinkF-${k}" style="margin:8px 0 0"><input id="lxLink-${k}" placeholder="Pegá acá el link de Google Maps" inputmode="url"></div>
        <div class="fld" style="margin:8px 0 0"><textarea id="lxNota-${k}" rows="2" maxlength="200" placeholder="Nota (opcional): ${esc(LUGX[k][1])}">${esc(st.lug[k].nota || '')}</textarea></div></div>`).join('')}
      <div class="fld"><label for="ptPubs">Publicaciones que hay (opcional)</label><textarea id="ptPubs" rows="2" maxlength="200" placeholder="Idiomas, revistas, folletos, tarjetas de contacto…">${esc(p.pubs || '')}</textarea></div>
      <button type="button" class="btn" id="ptOk">Guardar</button>${pidIn ? '<button type="button" class="btn alt" id="ptDel" style="color:var(--bad)">Borrar este punto</button>' : ''}<button type="button" class="btn alt" data-cerrar>Cancelar</button>`);
    const q = (s) => ov.querySelector(s);
    let mapa = null, dirAuto = '';
    function pintarUbi() {
      q('#ptUbi').innerHTML = st.lat != null ? `✓ Ubicación marcada (${st.lat}, ${st.lng}) · <button type="button" class="linkish" id="ptUbiX">quitar</button>`
        : st.mapsUrl ? '✓ Link de Maps guardado · <button type="button" class="linkish" id="ptUbiX">quitar</button>' : '';
      if (q('#ptUbiX')) q('#ptUbiX').addEventListener('click', () => { st.lat = st.lng = null; st.mapsUrl = ''; q('#ptLink').value = ''; if (mapa) mapa.quitar(); pintarUbi(); });
    }
    // Marca un lugar (desde el mapa, el GPS, el buscador o un link) y completa la dirección si está vacía.
    function marcar(lat, lng, dirSugerida, mover) {
      st.lat = +(+lat).toFixed(6); st.lng = +(+lng).toFixed(6); st.mapsUrl = '';
      if (mapa) mapa.poner(st.lat, st.lng, mover);
      pintarUbi();
      const campo = q('#ptDir'), libre = () => !campo.value.trim() || campo.value.trim() === dirAuto;
      if (!libre()) return;
      const llenar = (d) => { if (d && libre()) { campo.value = d; dirAuto = d; } };
      if (dirSugerida) llenar(dirSugerida); else direccionDe(st.lat, st.lng).then(llenar);
    }
    centroMapa(c, st).then(async (cen) => {
      try {
        await cargarLeaflet();
        if (!ov.isConnected) return;
        q('#ptMap').innerHTML = '';
        mapa = crearMapa(q('#ptMap'), cen, st.lat != null ? [st.lat, st.lng] : null, (ll) => marcar(ll.lat, ll.lng));
      } catch (e) { q('#ptMap').innerHTML = '<div class="mapmsg">No se pudo cargar el mapa. Usá "Estoy acá" o pegá un link de Google Maps.</div>'; }
    });
    q('#ptFull').addEventListener('click', () => buscarEnMapa(c, st, (lat, lng, dir) => marcar(lat, lng, dir, true)));
    function pintarFotos() {
      q('#ptFotos').innerHTML = st.fotos.map(f => `<div class="img"${st.nuevas[f] ? ` style="background-image:url('${st.nuevas[f]}')"` : fotoAttr(c.id, f)}><button type="button" data-qf="${esc(f)}" aria-label="Quitar foto">✕</button></div>`).join('') +
        (st.fotos.length < 3 ? '<label class="add">' + I('camera', 'width:20px;height:20px;margin:0 auto 3px;display:block') + 'Agregar foto<input type="file" accept="image/*" id="ptFile"></label>' : '');
      ov.querySelectorAll('[data-qf]').forEach(b => b.addEventListener('click', () => { const f = b.dataset.qf; st.fotos = st.fotos.filter(x => x !== f); if (st.nuevas[f]) delete st.nuevas[f]; else st.borrar.push(f); pintarFotos(); }));
      if (q('#ptFile')) q('#ptFile').addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0]; if (!file) return;
        try { const data = await achicar(file, 1200), f = 'f' + uidGen(); st.nuevas[f] = data; st.fotos.push(f); pintarFotos(); }
        catch (err) { toast(err && err.message === 'imagen' ? 'No se pudo leer esa imagen.' : 'Esa foto es muy pesada. Probá con otra.'); }
      });
    }
    pintarUbi(); pintarFotos();
    // Retiro: un depósito de la campaña, "se queda en el lugar" o texto libre (como antes)
    let depSel = p.deposito && (p.deposito === 'lugar' || (c.depositos || {})[p.deposito]) ? p.deposito : 'otro';
    const deps = () => listaDep(S.campanas[c.id] || c);
    function pintarDeps() {
      const ds = deps();
      q('#ptDeps').innerHTML = ds.map(d => `<label class="lgr${depSel === d.id ? ' sel' : ''}"><input type="radio" name="ptDep" value="${esc(d.id)}"${depSel === d.id ? ' checked' : ''}><span class="tx"><b>${esc(d.nombre)}</b><small>${esc([d.direccion, d.lat != null && st.lat != null ? 'a ' + distTxt(metros({ lat: st.lat, lng: st.lng }, d)) + ' del punto' : ''].filter(Boolean).join(' · ') || 'Depósito de la campaña')}</small></span></label>`).join('') +
        `<label class="lgr${depSel === 'lugar' ? ' sel' : ''}"><input type="radio" name="ptDep" value="lugar"${depSel === 'lugar' ? ' checked' : ''}><span class="tx"><b>Se queda en el lugar</b><small>No hay que retirarlo</small></span></label>` +
        `<label class="lgr${depSel === 'otro' ? ' sel' : ''}"><input type="radio" name="ptDep" value="otro"${depSel === 'otro' ? ' checked' : ''}><span class="tx"><b>${ds.length ? 'Otro (escribirlo)' : 'Escribirlo'}</b><small>Solo con texto, como hasta ahora</small></span></label>` +
        `<button type="button" class="linkish fuerte" id="ptDepN" style="margin:2px 0 10px">+ Nuevo depósito</button>`;
      q('#ptRetF').classList.toggle('hidden', depSel !== 'otro');
      q('#ptDepN').addEventListener('click', () => editarDeposito(S.campanas[c.id] || c, null, (id) => { depSel = id; setTimeout(pintarDeps, 50); }));
    }
    ov.addEventListener('change', (e) => { if (e.target.name === 'ptDep') { depSel = e.target.value; pintarDeps(); } });
    pintarDeps();
    // Comodidades: el estacionamiento y el baño se pueden ubicar en el mapa
    function pintarLx(k) {
      const l = st.lug[k], el = q('#lxOk-' + k); if (!el) return;
      el.innerHTML = l.lat != null ? `✓ Ubicado en el mapa${st.lat != null ? ' · a ' + distTxt(metros({ lat: st.lat, lng: st.lng }, l)) + ' del punto' : ''} · <button type="button" class="linkish" data-lxx="${k}">quitar</button>` : '';
    }
    const ponerLx = (k, lat, lng) => { st.lug[k].lat = +(+lat).toFixed(6); st.lug[k].lng = +(+lng).toFixed(6); pintarLx(k); };
    Object.keys(LUGX).forEach(pintarLx);
    ov.querySelectorAll('[data-cm]').forEach(cb => cb.addEventListener('change', () => { const k = cb.dataset.cm; st.comod[k] = cb.checked; cb.closest('label').classList.toggle('on', cb.checked); if (q('#lx-' + k)) q('#lx-' + k).classList.toggle('hidden', !cb.checked); }));
    ov.addEventListener('click', (e) => {
      const b = e.target.closest('[data-lxgeo],[data-lxmap],[data-lxlink],[data-lxx]'); if (!b) return;
      const d = b.dataset;
      if (d.lxx) { st.lug[d.lxx].lat = st.lug[d.lxx].lng = null; pintarLx(d.lxx); return; }
      if (d.lxlink) { q('#lxLinkF-' + d.lxlink).classList.remove('hidden'); q('#lxLink-' + d.lxlink).focus(); return; }
      if (d.lxmap) { const k = d.lxmap, l = st.lug[k]; buscarEnMapa(c, { lat: l.lat != null ? l.lat : null, lng: l.lng }, (lat, lng) => ponerLx(k, lat, lng), LUGX[k][0]); return; }
      if (d.lxgeo) {
        const k = d.lxgeo; if (!navigator.geolocation) { toast('Este navegador no da la ubicación.'); return; }
        b.disabled = true;
        navigator.geolocation.getCurrentPosition((pos) => { b.disabled = false; ponerLx(k, pos.coords.latitude, pos.coords.longitude); }, () => { b.disabled = false; toast('No se pudo obtener la ubicación. Revisá el permiso del navegador.'); }, { enableHighAccuracy: true, timeout: 15000 });
      }
    });
    Object.keys(LUGX).forEach(k => q('#lxLink-' + k).addEventListener('input', () => { const g = parseMapsLink(q('#lxLink-' + k).value.trim()); if (g) ponerLx(k, g.lat, g.lng); }));
    q('#ptTipo').addEventListener('change', () => { if (!pidIn) q('#ptCupo').value = q('#ptTipo').value === 'stand' ? 3 : 2; q('#ptRetL').textContent = retiroLabel({ tipo: q('#ptTipo').value }); });
    q('#ptLinkB').addEventListener('click', () => { q('#ptLinkF').classList.remove('hidden'); q('#ptLink').focus(); });
    q('#ptLink').addEventListener('input', () => {
      const v = q('#ptLink').value.trim(), g = parseMapsLink(v);
      if (g) { marcar(g.lat, g.lng, '', true); return; }
      if (/^https?:\/\/\S+$/.test(v)) { st.lat = st.lng = null; st.mapsUrl = v.slice(0, 500); if (mapa) mapa.quitar(); }
      pintarUbi();
    });
    q('#ptGeo').addEventListener('click', () => {
      if (!navigator.geolocation) { toast('Este navegador no da la ubicación.'); return; }
      q('#ptGeo').disabled = true; q('#ptGeo').textContent = 'Buscando…';
      navigator.geolocation.getCurrentPosition((pos) => {
        q('#ptGeo').disabled = false; q('#ptGeo').innerHTML = I('target') + 'Estoy acá';
        marcar(pos.coords.latitude, pos.coords.longitude, '', true);
      }, () => { q('#ptGeo').disabled = false; q('#ptGeo').innerHTML = I('target') + 'Estoy acá'; toast('No se pudo obtener la ubicación. Revisá el permiso del navegador.'); }, { enableHighAccuracy: true, timeout: 15000 });
    });
    q('#ptOk').addEventListener('click', async () => {
      const d = { nombre: q('#ptNom').value.trim(), tipo: q('#ptTipo').value, cupo: Math.min(20, Math.max(1, parseInt(q('#ptCupo').value, 10) || 2)), detalle: q('#ptDet').value.trim() };
      if (!d.nombre) { toast('Poné un nombre al punto.'); return; }
      const dir = q('#ptDir').value.trim().slice(0, 150), ind = q('#ptInd').value.trim().slice(0, 600), ret = q('#ptRet').value.trim().slice(0, 600);
      if (dir) d.direccion = dir;
      if (ind) d.indicaciones = ind;
      if (depSel === 'otro') { if (ret) d.retiro = ret; } else d.deposito = depSel;
      if (st.lat != null) { d.lat = st.lat; d.lng = st.lng; } else if (st.mapsUrl) d.mapsUrl = st.mapsUrl;
      if (st.fotos.length) d.fotos = st.fotos;
      const cm = {}; COMOD.forEach(([k]) => { if (st.comod[k]) cm[k] = true; });
      if (Object.keys(cm).length) d.comod = cm;
      const lug = {}; Object.keys(LUGX).forEach(k => { if (!cm[k]) return; const l = st.lug[k], nota = q('#lxNota-' + k).value.trim().slice(0, 200), x = {}; if (l.lat != null) { x.lat = l.lat; x.lng = l.lng; } if (nota) x.nota = nota; if (Object.keys(x).length) lug[k] = x; });
      if (Object.keys(lug).length) d.lugares = lug;
      const pubs = q('#ptPubs').value.trim().slice(0, 200); if (pubs) d.pubs = pubs;
      const b = S.db.batch(), ahora = new Date().toISOString();
      Object.keys(st.nuevas).forEach(f => { b.set(S.db.doc('fotos/' + fotoKey(c.id, f)), { cid: c.id, data: st.nuevas[f], creado: ahora }); S.fotos[fotoKey(c.id, f)] = st.nuevas[f]; });
      st.borrar.forEach(f => b.delete(S.db.doc('fotos/' + fotoKey(c.id, f))));
      b.update(S.db.doc('campanas/' + c.id), { ['puntos.' + pid]: d });
      const btn = q('#ptOk'); btn.disabled = true; btn.textContent = 'Guardando…';
      try { await b.commit(); auditar(c.id, pidIn ? 'cambio_punto' : 'creo_punto', (pidIn ? 'cambió el punto ' : 'creó el punto ') + d.nombre + (st.borrar.length ? ` (quitó ${st.borrar.length} foto${st.borrar.length === 1 ? '' : 's'})` : '')); ov.remove(); toast('Punto guardado'); }
      catch (e) { console.error(e); btn.disabled = false; btn.textContent = 'Guardar'; toast('No se pudo guardar. Probá de nuevo.'); }
    });
    if (pidIn) q('#ptDel').addEventListener('click', async () => {
      const usados = Object.values(c.turnos || {}).filter(t => t.punto === pid).length;
      if (!confirm(usados ? `Este punto tiene ${usados} turno(s). Se borran también. ¿Seguir?` : '¿Borrar este punto?')) return;
      const upd = { ['puntos.' + pid]: S.del() };
      Object.keys(c.turnos || {}).forEach(tid => { if (c.turnos[tid].punto === pid) upd['turnos.' + tid] = S.del(); });
      const antes = { punto: JSON.parse(JSON.stringify(c.puntos[pid])), turnos: {} };
      Object.keys(c.turnos || {}).forEach(tid => { if (c.turnos[tid].punto === pid) antes.turnos[tid] = JSON.parse(JSON.stringify(c.turnos[tid])); });
      // las fotos se conservan para poder restaurar el punto desde el historial
      try { await S.db.doc('campanas/' + c.id).update(upd); auditar(c.id, 'borro_punto', `borró el punto ${c.puntos[pid].nombre}${usados ? ` y sus ${usados} turno${usados === 1 ? '' : 's'}` : ''}`, { antes, ref: 'punto:' + pid }); ov.remove(); toast('Punto borrado'); } catch (e) { toast('No se pudo borrar.'); }
    });
  }
  function editarTurno(c, tid, pto) {
    let t = tid ? c.turnos[tid] : { punto: pto && c.puntos[pto] ? pto : Object.keys(c.puntos)[0], desde: '08:00', hasta: '10:00', dias: [1, 2, 3, 4, 5, 6] };
    if (!tid) {   // un turno nuevo sigue al último del punto (mismo largo y días); si el punto no tiene, toma los días de la campaña
      const todos = Object.values(c.turnos || {}), del = todos.filter(x => x.punto === t.punto).sort((a, b) => a.hasta.localeCompare(b.hasta)), u = del[del.length - 1];
      const m = (x) => +x.slice(0, 2) * 60 + +x.slice(3), hh = (n) => pad(Math.floor(n / 60)) + ':' + pad(n % 60);
      if (u && m(u.hasta) + m(u.hasta) - m(u.desde) <= 23 * 60 + 59) t = Object.assign({}, t, { desde: u.hasta, hasta: hh(m(u.hasta) + m(u.hasta) - m(u.desde)), dias: (u.dias || []).slice() });
      else if (todos.length) t = Object.assign({}, t, { dias: (todos[0].dias || []).slice() });
    }
    const corta = diasCorta(c), orden = corta ? corta.map(x => x.d) : [1, 2, 3, 4, 5, 6, 0];
    if (corta && !tid && !(t.dias || []).some(d => orden.includes(d))) t = Object.assign({}, t, { dias: orden.slice() });
    const ov = sheet(`<h3>${tid ? 'Editar turno' : 'Nuevo turno'}</h3><p class="hint">${corta ? 'Elegí en qué días de la campaña va este horario.' : 'Se repite todos los días marcados, entre las fechas de la campaña.'}</p>
      <div class="fld"><label for="tuPto">Punto</label><select id="tuPto">${Object.keys(c.puntos).map(pid => `<option value="${esc(pid)}"${pid === t.punto ? ' selected' : ''}>${esc(c.puntos[pid].nombre)}</option>`).join('')}</select></div>
      <div class="two"><div class="fld"><label for="tuDes">Desde</label><input id="tuDes" type="time" value="${esc(t.desde)}"></div><div class="fld"><label for="tuHas">Hasta</label><input id="tuHas" type="time" value="${esc(t.hasta)}"></div></div>
      <div class="fld"><label>${corta ? 'Días de la campaña' : 'Días'}</label><div class="wd">${(corta || orden.map(d => ({ d }))).map(x => `<label><input type="checkbox" value="${x.d}"${(t.dias || []).includes(x.d) ? ' checked' : ''}><span>${DOW[x.d]}${corta ? ' ' + x.n : ''}</span></label>`).join('')}</div>${corta && tid && (t.dias || []).some(d => !orden.includes(d)) ? '<p class="small-hint" style="color:var(--warn)">Tenía días fuera de la campaña; al guardar se quitan.</p>' : ''}</div>
      ${tid ? '' : '<label class="ck"><input type="checkbox" id="tuMas"> <span>Crear también los turnos siguientes, uno detrás del otro, hasta:</span></label><div class="fld hidden" id="tuMasF"><input id="tuFin" type="time" value="20:00"></div>'}
      <button type="button" class="btn" id="tuOk">Guardar</button>${tid ? '<button type="button" class="btn alt" id="tuDel" style="color:var(--bad)">Borrar este turno</button>' : ''}<button type="button" class="btn alt" data-cerrar>Cancelar</button>`);
    const q = (s) => ov.querySelector(s);
    if (!tid) q('#tuMas').addEventListener('change', () => q('#tuMasF').classList.toggle('hidden', !q('#tuMas').checked));
    q('#tuOk').addEventListener('click', async () => {
      const dias = [...ov.querySelectorAll('.wd input:checked')].map(x => +x.value);
      const d = { punto: q('#tuPto').value, desde: q('#tuDes').value, hasta: q('#tuHas').value, dias };
      if (!/^\d\d:\d\d$/.test(d.desde) || !/^\d\d:\d\d$/.test(d.hasta) || d.hasta <= d.desde) { toast('Revisá el horario.'); return; }
      if (!dias.length) { toast('Marcá al menos un día.'); return; }
      const upd = {};
      if (tid) upd['turnos.' + tid] = d;
      else {
        const toMin = (s) => +s.slice(0, 2) * 60 + +s.slice(3), toHH = (m) => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
        let a = toMin(d.desde), dur = toMin(d.hasta) - a;
        const fin = q('#tuMas').checked ? toMin(q('#tuFin').value || d.hasta) : toMin(d.hasta);
        let n = 0;
        while (a + dur <= fin && n < 12) { upd['turnos.t' + uidGen()] = Object.assign({}, d, { desde: toHH(a), hasta: toHH(a + dur) }); a += dur; n++; }
      }
      const pn = (c.puntos[d.punto] || {}).nombre || '';
      const at = tid ? (t0 => `cambió el turno ${tTxt(c, t0)} (${dTxt(t0.dias)}) → ${fmtHora(d.desde)}–${fmtHora(d.hasta)} del ${pn} (${dTxt(d.dias)})`)(c.turnos[tid]) : `creó ${Object.keys(upd).length === 1 ? 'el turno' : Object.keys(upd).length + ' turnos'} ${Object.values(upd).map(x => fmtHora(x.desde) + '–' + fmtHora(x.hasta)).join(', ')} del ${pn} (${dTxt(d.dias)})`;
      const ex = tid ? { antes: JSON.parse(JSON.stringify(c.turnos[tid])), ref: 'turno:' + tid } : null;
      try { await S.db.doc('campanas/' + c.id).update(upd); auditar(c.id, tid ? 'cambio_turno' : 'creo_turno', at, ex); ov.remove(); toast(Object.keys(upd).length > 1 ? `${Object.keys(upd).length} turnos creados` : 'Turno guardado'); } catch (e) { console.error(e); toast('No se pudo guardar.'); }
    });
    if (tid) q('#tuDel').addEventListener('click', async () => {
      if (!confirm('¿Borrar este turno? Los pedidos que ya tenga quedan en la lista.')) return;
      const antes = JSON.parse(JSON.stringify(c.turnos[tid])), n = Object.values(S.coord.pedidos || {}).filter(p => p.tid === tid && p.fecha >= hoy() && (p.estado === 'confirmado' || p.estado === 'pendiente')).length;
      if (await guardarCampo(c, 'turnos.' + tid, S.del(), 'Turno borrado')) { auditar(c.id, 'borro_turno', `borró el turno ${tTxt(c, antes)} (${dTxt(antes.dias)})${n ? ` — tenía ${n} anotado${n === 1 ? '' : 's'} por delante` : ''}`, { antes, ref: 'turno:' + tid }); ov.remove(); }
    });
  }
  /* ---------- Administración (provincial) ---------- */
  async function renderAdmin() {
    if (!S.isAdmin) { $('app').innerHTML = '<div class="empty">Esta sección es para los administradores.</div>'; return; }
    const cs = Object.values(S.campanas).sort((a, b) => String(b.desde || '').localeCompare(String(a.desde || '')));
    escucharSoporte();
    let h = soporteHTML(true);
    h += `<div class="sec">Informe de la PPAM</div><div class="card" style="padding:12px 13px;"><p class="note" style="margin:0 0 8px;">Todas las campañas: cobertura, hermanos, horas y publicaciones, por campaña, ciudad y congregación. Solo números, sin nombres.</p><button type="button" class="sbtn pri" data-infppam>${I('grid', 'width:15px;height:15px')}Ver el informe</button></div>`;
    h += `<div class="sec">Campañas <button type="button" class="sbtn pri" data-nueva>+ Campaña</button></div><div class="card">`;
    h += cs.map(c => `<div class="edit-row adm"><div><b>${esc(c.nombre)}</b>${etiquetaGuia(c)}<small style="display:block;color:var(--soft);font-size:12px;">${esc(c.ciudad || '')} · ${esc(campRango(c))}${c.activa === false && terminada(c) ? ' · oculta' : ''}</small><small style="display:block;color:var(--soft);font-size:12px;">Coordinan: ${esc((S.coordEmails[c.id] || []).join(', ') || '—')}</small></div><div style="display:flex;gap:6px;flex-wrap:wrap;"><button type="button" class="sbtn" data-coords="${esc(c.id)}">Coordinadores</button>${(S.coordEmails[c.id] || []).length ? `<button type="button" class="sbtn" data-acceso="${esc(c.id)}">${I('share', 'width:15px;height:15px')}Mandar acceso</button>` : ''}<button type="button" class="sbtn" data-go="#/coord/${esc(c.id)}">Abrir</button></div></div>`).join('') || '<div class="empty">Creá la primera campaña.</div>';
    h += `</div>${adminPublicacionesHTML()}<div class="sec">Congregaciones</div><div class="card" style="padding:12px 13px;"><p class="note" style="margin:0 0 8px;">Una por renglón, con la ciudad: "San Agustín (Paraná)". Es la lista que eligen los publicadores al pedir un turno.</p><div class="fld"><textarea id="adCongs" rows="8">${esc((S.publico.congregaciones || []).join('\n'))}</textarea></div><button type="button" class="btn" id="adCongsOk">Guardar lista</button></div>`;
    h += `<div class="sec">Administradores</div><div class="card" style="padding:12px 13px;"><p class="note" style="margin:0 0 8px;">Pueden crear campañas y elegir sus coordinadores. Un email por renglón.</p><div class="fld"><textarea id="adAdm" rows="3">${esc(S.admins.join('\n'))}</textarea></div><button type="button" class="btn" id="adAdmOk">Guardar</button></div>`;
    h += `<div class="sec">Inicio</div><div class="card" style="padding:12px 13px;"><label class="ck" style="margin:0 2px"><input type="checkbox" id="adMapa"${S.publico.mapa !== false ? ' checked' : ''}> <span><b>Mostrar el mapa en el Inicio</b><br>Debajo de "Campañas" se puede elegir Lista o Mapa. Si lo apagás, todos ven solo la lista.</span></label></div>`;
    h += `<div class="sec">Historial de cambios</div><div class="card" style="padding:12px 13px;"><p class="note" style="margin:0 0 8px;">Quién creó, cambió o borró algo, en todas las campañas y en esta configuración, y cuándo. Lo borrado se puede restaurar desde ahí.</p><button type="button" class="sbtn pri" data-histgen>${I('clock', 'width:15px;height:15px')}Ver el historial</button></div>`;
    h += `<div class="sec">Equipo de soporte</div><div class="card" style="padding:12px 13px;"><p class="note" style="margin:0 0 8px;">Ven los reportes de problemas y los errores de la página. No cambian campañas ni ven los pedidos. Un email por renglón.</p><div class="fld"><textarea id="adSop" rows="3">${esc(S.soporteEmails.join('\n'))}</textarea></div><button type="button" class="btn" id="adSopOk">Guardar</button></div>`;
    $('app').innerHTML = h;
    // Secciones agrupadas (en PC van en dos columnas; en el celular se ven igual que antes)
    { const app = $('app'), g = document.createElement('div'); g.className = 'pcw adm2'; let sec = null;
      [...app.children].forEach(k => { if (k.classList.contains('sec') || !sec) { sec = document.createElement('section'); sec.className = 'pcw'; g.append(sec); } sec.append(k); });
      app.append(g); }
    { const bi = app0().querySelector('[data-infppam]'); if (bi) bi.addEventListener('click', () => abrirInformePPAM()); }
    app0().querySelectorAll('[data-pubnueva],[data-pubed]').forEach(b => b.addEventListener('click', () => editarPub(b.dataset.pubed || null)));
    if (S.pubs === null) cargarPubs().then(() => { if (S.route.name === 'admin') renderAdmin(); });
    $('adMapa').addEventListener('change', async (e) => {
      const on = e.target.checked;
      try { await S.db.doc('config/publico').set({ mapa: on }, { merge: true }); auditar('', 'config', on ? 'prendió el mapa del Inicio' : 'apagó el mapa del Inicio'); toast(on ? 'El mapa se muestra en el Inicio' : 'El mapa quedó apagado'); } catch (er) { e.target.checked = !on; toast('No se pudo guardar.'); }
    });
    $('adSopOk').addEventListener('click', async () => {
      const lista = [...new Set($('adSop').value.split('\n').map(x => x.trim().toLowerCase()).filter(x => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)))];
      const sa = S.soporteEmails || [];
      try { await S.db.doc('config/soporte').set({ emails: lista }); auditar('', 'config', 'cambió el equipo de soporte' + difTxt(sa, lista)); S.soporteEmails = lista; toast('Equipo de soporte guardado'); renderAdmin(); } catch (e) { toast('No se pudo guardar.'); }
    });
    $('adCongsOk').addEventListener('click', async () => {
      const lista = [...new Set($('adCongs').value.split('\n').map(s => s.trim()).filter(Boolean))];
      const ca = S.publico.congregaciones || [];
      try { await S.db.doc('config/publico').set({ congregaciones: lista }, { merge: true }); auditar('', 'config', 'cambió la lista de congregaciones' + difTxt(ca, lista)); toast('Lista guardada'); } catch (e) { toast('No se pudo guardar.'); }
    });
    $('adAdmOk').addEventListener('click', async () => {
      const lista = [...new Set($('adAdm').value.split('\n').map(s => s.trim().toLowerCase()).filter(s => /@/.test(s)))];
      if (!lista.includes(S.user.email.toLowerCase()) && !confirm('No estás en la lista: vas a dejar de ser administrador. ¿Seguir?')) return;
      const aa = S.admins || [];
      try { await S.db.doc('config/admins').set({ emails: lista }); auditar('', 'config', 'cambió los administradores' + difTxt(aa, lista)); S.admins = lista; toast('Guardado'); } catch (e) { toast('No se pudo guardar.'); }
    });
    // Coordinadores de cada campaña (solo los ven los administradores)
    const faltan = cs.filter(c => !(c.id in S.coordEmails));
    for (const c of faltan) { try { const d = await S.db.doc('coordinadores/' + c.id).get(); S.coordEmails[c.id] = (d.exists && d.data().emails) || []; } catch (e) { S.coordEmails[c.id] = []; } }
    if (faltan.length && S.route.name === 'admin') renderAdmin();
  }
  function nuevaCampana() {
    const ov = sheet(`<h3>Nueva campaña</h3><p class="hint">Se crea oculta: nadie la ve hasta que la publiques. Después cargás los puntos y los turnos, y la guía te va mostrando qué falta.</p>
      <div class="fld"><label for="ncNom">Nombre</label><input id="ncNom" placeholder="Terminal de ómnibus"></div>
      <div class="two"><div class="fld"><label for="ncCiu">Ciudad</label><input id="ncCiu" placeholder="Paraná"></div><div class="fld"><label for="ncLug">Lugar (opcional)</label><input id="ncLug"></div></div>
      <div class="two"><div class="fld"><label for="ncDes">Desde</label><input id="ncDes" type="date" value="${hoy()}"></div><div class="fld"><label for="ncHas">Hasta</label><input id="ncHas" type="date" value="${addDays(hoy(), 30)}"></div></div>
      <button type="button" class="btn" id="ncOk">Crear</button><button type="button" class="btn alt" data-cerrar>Cancelar</button>`);
    const q = (s) => ov.querySelector(s);
    q('#ncOk').addEventListener('click', async () => {
      const d = { nombre: q('#ncNom').value.trim(), ciudad: q('#ncCiu').value.trim(), lugar: q('#ncLug').value.trim(), desde: q('#ncDes').value, hasta: q('#ncHas').value, activa: false, puntos: {}, turnos: {},
        creada: new Date().toISOString() };
      if (!d.nombre || !d.ciudad || !d.desde || !d.hasta || d.hasta < d.desde) { toast('Completá nombre, ciudad y fechas.'); return; }
      const slug = (d.ciudad + '-' + d.nombre).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) + '-' + uidGen().slice(0, 3);
      try { await S.db.doc('campanas/' + slug).set(d); auditar(slug, 'creo_campana', `creó la campaña ${d.nombre} (${d.ciudad})`); ov.remove(); toast('Campaña creada: queda oculta hasta que la publiques'); S.coord.tab = 'config'; S.coord.aj = 'puntos'; go('#/coord/' + slug); } catch (e) { console.error(e); toast('No se pudo crear.'); }
    });
  }
  function editarCoordinadores(cid) {
    const c = S.campanas[cid], antes = S.coordEmails[cid] || [];
    const ov = sheet(`<h3>Coordinadores</h3><p class="hint">${esc(c.nombre)} · ${esc(c.ciudad || '')}. Un email por renglón (el de su cuenta de Google). Confirman los pedidos y configuran la campaña.</p>
      <div class="fld"><textarea id="coEm" rows="4">${esc(antes.join('\n'))}</textarea></div><button type="button" class="btn" id="coOk">Guardar</button><button type="button" class="btn alt" data-cerrar>Cancelar</button>`);
    ov.querySelector('#coOk').addEventListener('click', async () => {
      const lista = [...new Set(ov.querySelector('#coEm').value.split('\n').map(s => s.trim().toLowerCase()).filter(s => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s)))];
      const batch = S.db.batch();
      batch.set(S.db.doc('coordinadores/' + cid), { emails: lista });
      const arr = window.__ppamMock ? window.__ppamMock.arr : firebase.firestore.FieldValue;
      lista.filter(e => !antes.includes(e)).forEach(e => batch.set(S.db.doc('roles/' + e), { campanas: arr.arrayUnion(cid) }, { merge: true }));
      antes.filter(e => !lista.includes(e)).forEach(e => batch.set(S.db.doc('roles/' + e), { campanas: arr.arrayRemove(cid) }, { merge: true }));
      try { await batch.commit(); auditar(cid, 'coordinadores', 'cambió los coordinadores' + difTxt(antes, lista)); S.coordEmails[cid] = lista; ov.remove(); const nuevos = lista.filter(e => !antes.includes(e)); if (!nuevos.length) toast('Coordinadores guardados'); if (S.route.name === 'admin') renderAdmin(); else renderCoord(); if (nuevos.length) mandarAcceso(cid, nuevos); } catch (e) { console.error(e); toast('No se pudo guardar.'); }
    });
  }
  // Mensaje para que los coordinadores entren (v64): link directo a la campaña, cómo entrar y con qué cuenta. No guarda nada.
  function textoAcceso(c, emails) {
    const link = location.origin + location.pathname + '#/coord/' + c.id;
    const cuentas = emails.length === 1 ? emails[0] : emails.slice(0, -1).join(', ') + ' o ' + emails[emails.length - 1];
    return `*PPAM Entre Ríos* · Te agregaron como coordinador de *${c.nombre}${c.ciudad ? ' (' + c.ciudad + ')' : ''}*.\n1. Entrá a ${link}\n2. Tocá "Soy coordinador · entrar con Google".\n3. Usá tu cuenta de Google: ${cuentas}`;
  }
  function mandarAcceso(cid, recien) {
    const c = S.campanas[cid]; if (!c) return;
    const emails = recien || S.coordEmails[cid] || [];
    if (!emails.length) { toast('Primero cargá los coordinadores.'); return; }
    const txt = textoAcceso(c, emails), plano = txt.replace(/\*/g, ''), uno = emails.length === 1;
    const mail = 'mailto:' + emails.map(encodeURIComponent).join(',') + '?subject=' + encodeURIComponent('PPAM · Coordinación de ' + c.nombre) + '&body=' + encodeURIComponent(plano);
    const arriba = recien ? `<div class="ok1">${I('check')}<span>${uno ? 'Ya puede' : 'Ya pueden'} coordinar ${esc(c.nombre)}.</span></div><div class="lbl2">${uno ? '¿Le avisás?' : '¿Les avisás?'}</div>` : `<p class="hint">El mensaje para que ${uno ? 'el coordinador entre' : 'los coordinadores entren'} a ${esc(c.nombre)}.</p>`;
    const ov = sheet(`<h3>${recien ? 'Coordinadores guardados' : 'Mandar acceso'}</h3><div class="avisa">${arriba}<div class="msg">${esc(txt).replace(/\*([^*\n]+)\*/g, '<b>$1</b>')}</div><div class="tres"><button type="button" class="bwa" id="acWa">${I('chat')}WhatsApp</button><a id="acMail" href="${esc(mail)}">${I('share')}Email</a><button type="button" id="acCp">${I('copy')}Copiar</button></div><p class="nt">WhatsApp: elegís vos a quién mandarlo. Email: ${uno ? 'ya va cargado el coordinador' : 'ya van cargados los ' + emails.length + ' coordinadores'}.</p></div><button type="button" class="btn alt" data-cerrar>${recien ? 'Listo, después aviso' : 'Cerrar'}</button>`);
    ov.querySelector('#acWa').addEventListener('click', () => window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank', 'noopener'));
    ov.querySelector('#acCp').addEventListener('click', () => copiar(plano));
  }
  function escucharSoporte() {
    if (!(S.isAdmin || S.isSoporte) || S.sop.on) return;
    S.sop.on = true;
    let pend = false;
    const re = () => { if (pend) return; pend = true; setTimeout(() => { pend = false; if (S.route.name === 'soporte' || S.route.name === 'admin') { const y = window.scrollY; render(); window.scrollTo(0, y); } }, 0); };
    S.sop.unsub.push(S.db.collection('reportes').onSnapshot((qs) => { const o = {}; qs.forEach(d => { o[d.id] = d.data(); }); S.sop.reportes = o; S.sop.okR = true; limpiarViejos(); re(); }, (e) => console.error(e)));
    S.sop.unsub.push(S.db.collection('errores').onSnapshot((qs) => { const o = {}; qs.forEach(d => { o[d.id] = d.data(); }); S.sop.errores = o; S.sop.okE = true; limpiarViejos(); re(); }, (e) => console.error(e)));
  }
  // Los reportes resueltos hace más de 60 días y los errores de más de 30 se borran solos (una vez por sesión).
  function limpiarViejos() {
    if (S.sop.limpio || !S.sop.okR || !S.sop.okE) return;   // una vez, con las dos listas cargadas
    S.sop.limpio = true;
    const lim60 = new Date(Date.now() - 60 * 864e5).toISOString(), lim30 = new Date(Date.now() - 30 * 864e5).toISOString();
    const viejos = Object.keys(S.sop.reportes).filter(id => S.sop.reportes[id].estado === 'resuelto' && String(S.sop.reportes[id].actualizado || S.sop.reportes[id].creado) < lim60).map(id => 'reportes/' + id)
      .concat(Object.keys(S.sop.errores).filter(id => String(S.sop.errores[id].creado) < lim30).map(id => 'errores/' + id)).slice(0, 200);
    if (!viejos.length) return;
    const b = S.db.batch(); viejos.forEach(x => b.delete(S.db.doc(x))); b.commit().catch(() => {});
  }
  function haceCuanto(iso) {
    const d = new Date(iso), hh = d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
    const dif = Math.round((new Date(hoy() + 'T12:00:00') - new Date(isoDia(d) + 'T12:00:00')) / 864e5);
    return dif === 0 ? 'hoy ' + hh : dif === 1 ? 'ayer ' + hh : d.getDate() + '/' + (d.getMonth() + 1) + ' ' + hh;
  }
  const isoDia = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  function soporteHTML(enAdmin) {
    if (!(S.isAdmin || S.isSoporte)) return '';
    const reps = Object.keys(S.sop.reportes).map(id => Object.assign({ id }, S.sop.reportes[id])).sort((a, b) => String(b.creado).localeCompare(String(a.creado)));
    const errs = Object.keys(S.sop.errores).map(id => Object.assign({ id }, S.sop.errores[id])).sort((a, b) => String(b.creado).localeCompare(String(a.creado)));
    const n = { nuevo: 0, visto: 0, resuelto: 0 }; reps.forEach(r => { n[r.estado] = (n[r.estado] || 0) + 1; });
    const tagN = n.nuevo ? `<span class="rp-tag nuevo">${n.nuevo} ${n.nuevo === 1 ? 'nuevo' : 'nuevos'}</span>` : '';
    let h = enAdmin ? `<div class="sec">Reportes y errores ${tagN}</div>` : '';
    const desde = new Date(Date.now() - 864e5).toISOString(), e24 = errs.filter(e => String(e.creado) >= desde);
    if (e24.length) {
      const g = {}; e24.forEach(e => { const k = e.msg; g[k] = g[k] || { msg: k, n: 0, lugares: {}, disp: {} }; g[k].n++; g[k].lugares[pantallaLabel(e.pantalla)] = 1; g[k].disp[e.disp] = 1; });
      const top = Object.values(g).sort((a, b) => b.n - a.n).slice(0, 2);
      h += `<div class="rp-auto">${I('alert', 'width:16px;height:16px;flex-shrink:0;margin-top:2px')}<span><b>Errores automáticos: ${e24.length} en las últimas 24 h</b>${top.map(x => `${x.n} × "${esc(x.msg.slice(0, 70))}" · ${esc(Object.keys(x.lugares).slice(0, 2).join(', '))}`).join('<br>')}<br><button type="button" class="linkish rp-det" data-rpdet>${S.sop.detalle ? 'Ocultar detalle' : 'Ver detalle'}</button></span></div>`;
    } else h += `<div class="rp-auto ok">${I('check', 'width:16px;height:16px;flex-shrink:0;margin-top:2px')}<span><b>Sin errores automáticos en las últimas 24 h</b>${errs.length ? 'El último fue ' + esc(haceCuanto(errs[0].creado)) + '.' : 'Todavía no se registró ninguno.'}${errs.length ? `<br><button type="button" class="linkish rp-det" data-rpdet>${S.sop.detalle ? 'Ocultar detalle' : 'Ver detalle'}</button>` : ''}</span></div>`;
    if (S.sop.detalle && errs.length) h += '<div class="card">' + errs.slice(0, 30).map(e => `<div class="rp-item"><div class="m">${esc(haceCuanto(e.creado))} · ${esc(pantallaLabel(e.pantalla))}</div><p class="rp-msg">${esc(e.msg)}</p><div class="m">${esc(e.disp)} · v${esc(e.ver)}${e.ver !== VERSION ? ' (versión vieja)' : ''}</div></div>`).join('') + '</div>';
    const F = [['nuevo', 'Nuevos'], ['visto', 'Vistos'], ['resuelto', 'Resueltos']];
    h += `<div class="rp-seg">${F.map(([k, l]) => `<button type="button" class="${S.sop.filtro === k ? 'on' : ''}" data-rpfiltro="${k}">${l} (${n[k] || 0})</button>`).join('')}</div>`;
    const lista = reps.filter(r => (r.estado || 'nuevo') === S.sop.filtro);
    h += '<div class="card">' + (lista.map(r => {
      const tel = String(r.celular || '').replace(/\D/g, '');
      const acc = [tel ? `<a class="sbtn" href="https://wa.me/${tel.length === 10 ? '549' + tel : tel}" target="_blank" rel="noopener">${I('chat', 'width:15px;height:15px')}WhatsApp</a>` : '', r.email ? `<a class="sbtn" href="mailto:${esc(r.email)}?subject=${encodeURIComponent('PPAM · ' + r.tipo)}">Email</a>` : '',
        r.estado !== 'visto' && r.estado !== 'resuelto' ? `<button type="button" class="sbtn" data-rpestado="${esc(r.id)}|visto">Marcar visto</button>` : '',
        r.estado === 'resuelto' ? `<button type="button" class="sbtn" data-rpestado="${esc(r.id)}|nuevo">Volver a abrir</button>` : `<button type="button" class="sbtn pri" data-rpestado="${esc(r.id)}|resuelto">${I('check', 'width:15px;height:15px')}Resuelto</button>`].filter(Boolean).join('');
      return `<div class="rp-item"><div class="h"><b>${esc(r.tipo)}</b><span class="rp-tag ${r.estado === 'resuelto' ? 'ok' : r.estado === 'visto' ? 'visto' : 'nuevo'}">${r.estado === 'resuelto' ? 'Resuelto' : r.estado === 'visto' ? 'Visto' : 'Nuevo'}</span></div>
        <div class="m">${esc(r.nombre || (r.uid ? r.email : 'Sin nombre (no inició sesión)'))} · ${esc(pantallaLabel(r.pantalla))} · ${esc(haceCuanto(r.creado))}</div><p>${esc(r.texto)}</p>
        <div class="m">${esc(r.disp)} · v${esc(r.ver)}${r.ver !== VERSION ? ' (versión vieja)' : ''}${r.ultErr ? ' · último error: "' + esc(r.ultErr.slice(0, 80)) + '"' : ''}${r.email ? ' · ' + esc(r.email) : ''}</div>
        <div class="acts" style="margin:10px 0 0">${acc}</div></div>`;
    }).join('') || `<div class="empty">${S.sop.filtro === 'nuevo' ? 'No hay reportes nuevos.' : 'Nada por acá.'}</div>`) + '</div>';
    return h;
  }
  function renderSoporte() {
    if (!S.user) { $('app').innerHTML = '<div class="empty">Iniciá sesión para ver los reportes.</div><button type="button" class="btn" data-login>Iniciar sesión con Google</button>'; return; }
    if (!(S.isAdmin || S.isSoporte)) { $('app').innerHTML = '<div class="empty">Esta sección es para el equipo de soporte.</div>'; return; }
    escucharSoporte();
    $('app').innerHTML = soporteHTML(false);
  }
  async function cambiarReporte(id, estado) {
    try { await S.db.doc('reportes/' + id).update({ estado, actualizado: new Date().toISOString(), por: S.user.email.toLowerCase() }); toast(estado === 'resuelto' ? 'Marcado como resuelto' : estado === 'visto' ? 'Marcado como visto' : 'Vuelve a Nuevos'); }
    catch (e) { console.error(e); toast('No se pudo guardar.'); }
  }
  const lev = (a, b) => { if (Math.abs(a.length - b.length) > 2) return 9; const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
  const capNombre = (x) => String(x || '').trim().replace(/\s+/g, ' ').split(' ').map(w => w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w).join(' ');


  /* ---------- Hermanos habilitados (entran con su link personal) ----------
     hermanos/{hid}: los carga un coordinador cuando el comité de servicio de la congregación lo aprobó.
     links/{cod}: la llave del link. Un celular a la vez; "link nuevo" anula el anterior. */
  const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const nuevoCod = () => { const a = new Uint32Array(8); crypto.getRandomValues(a); return Array.from(a, x => LETRAS[x % 32]).join(''); };
  const linkHermano = (cod, cid) => location.origin + location.pathname + '#/?cod=' + cod + (cid ? '&c=' + cid : '');
  const msgLink = (h, cod, cid) => `Hola ${h.nombre}, ya estás habilitado para la predicación pública${cid && S.campanas[cid] ? ` (campaña *${S.campanas[cid].nombre}*)` : ''}. Tocá este link para entrar:\n${linkHermano(cod || h.cod, cid)}\n\nGuardá este mensaje: si cambiás de celular, entrás con este mismo link. Es solo para vos, no lo reenvíes.`;
  const waTxt = (cel, txt) => waUrl(cel) + '?text=' + encodeURIComponent(txt);
  const celSolo = (c) => String(c || '').replace(/\D/g, '');
  const cuandoH = (ts) => { const d = ts && (ts.toDate ? ts.toDate() : new Date(ts)); if (!d || isNaN(d)) return ''; const f = isoOf(d), hh = `${d.getHours()}:${pad(d.getMinutes())}`; return f === hoy() ? `hoy ${hh}` : f === addDays(hoy(), -1) ? `ayer ${hh}` : `el ${fmtCorto(f)}`; };
  // Fecha en horario argentino (las guardadas en horario de Greenwich daban un día de más si eran de noche)
  const fechaLocal = (x) => { const d = x && (x.toDate ? x.toDate() : new Date(x)); return d && !isNaN(d) ? isoOf(d) : String(x || '').slice(0, 10); };
  const yoFirma = () => ({ por: S.user.email.toLowerCase(), porNombre: (S.user.displayName || '').slice(0, 80) });
  function escucharHermanos() {
    if (!S.herm) S.herm = { lista: {}, ok: false, q: '', cong: 'todas', viejos: null, unsub: null, camp: '', acc: {} };
    escucharAccesos();
    if (S.herm.unsub) return;
    S.herm.unsub = () => {};   // ya se está escuchando (el primer aviso puede llegar antes de que vuelva onSnapshot)
    const un = S.db.collection('hermanos').onSnapshot((qs) => {
      const o = {}; qs.forEach(d => { o[d.id] = d.data(); }); S.herm.lista = o; S.herm.ok = true;
      if (S.route.name === 'hermanos') refrescar(renderHermanos); else if (S.route.name === 'coord' && !S.route.cid) refrescar(renderCoord);
    }, (e) => { console.error(e); S.herm.err = true; if (S.route.name === 'hermanos') renderHermanos(); });
    // Los que un coordinador sacó de "Usaban la página con Google" (pruebas, gente que ya no participa)
    S.herm.desc = {};
    const un2 = S.db.collection('descartados').onSnapshot((qs) => {
      const o = {}; qs.forEach(d => { o[d.id] = d.data(); }); if (!S.herm) return; S.herm.desc = o;
      if (S.route.name === 'hermanos') refrescar(renderHermanos); else if (S.route.name === 'coord' && !S.route.cid) refrescar(renderCoord);
    }, (e) => console.error(e));
    if (S.herm) S.herm.unsub = () => { un(); un2(); Object.values((S.herm && S.herm.accU) || {}).forEach(f => { try { f(); } catch (e) { /* nada */ } }); };
  }
  // Quienes ya pidieron turnos con Google en las campañas que coordino: se habilitan con su mismo id (así sus turnos quedan)
  async function cargarViejos() {
    if (S.herm.viejos || S.herm.cargandoViejos) return;
    S.herm.cargandoViejos = true;
    const v = {};
    try {
      for (const c of misCampanas()) {
        const qs = await S.db.collection('pedidos').where('cid', '==', c.id).get();
        qs.forEach(d => { const p = d.data(); if (!p.email || !p.uid || /^m-/.test(p.uid)) return; const x = v[p.uid] || (v[p.uid] = { uid: p.uid, nombre: p.nombre, apellido: p.apellido, congregacion: p.congregacion, celular: p.celular, turnos: 0 }); if (p.fecha >= hoy() && p.estado !== 'rechazado') x.turnos++; });
      }
    } catch (e) { console.error(e); }
    S.herm.viejos = v; S.herm.cargandoViejos = false;
    if (S.route.name === 'hermanos') refrescar(renderHermanos); else if (S.route.name === 'coord' && !S.route.cid) refrescar(renderCoord);
  }
  /* ---------- Habilitación por campaña (coordinadores) ---------- */
  // Campañas que piden habilitación propia y que coordino (las que todavía no terminaron)
  const campsHab = () => misCampanas().filter(c => c.soloHab && (!c.hasta || c.hasta >= hoy()));
  const habPara = (h, cid) => !!(h.todas || (h.camps || []).includes(cid));
  const nomCamp = (cid) => { const c = S.campanas[cid]; return c ? c.nombre : 'Otra campaña'; };
  // Pedidos de acceso ("Pedir acceso" del hermano), uno por campaña que coordino
  function escucharAccesos() {
    const H = S.herm; H.accU = H.accU || {}; H.acc = H.acc || {};
    campsHab().forEach(c => {
      if (H.accU[c.id]) return;
      H.accU[c.id] = () => {};   // ya se está escuchando (el primer aviso puede llegar antes de que vuelva onSnapshot)
      H.accU[c.id] = S.db.collection('accesos').where('cid', '==', c.id).onSnapshot((qs) => {
        Object.keys(H.acc).forEach(k => { if (H.acc[k].cid === c.id) delete H.acc[k]; });
        qs.forEach(d => { H.acc[d.id] = Object.assign({ id: d.id }, d.data()); });
        if (S.route.name === 'hermanos') refrescar(renderHermanos);
      }, (e) => console.error(e));
    });
  }
  const accesosPend = () => Object.values((S.herm && S.herm.acc) || {}).filter(a => S.herm.lista[a.hid] && !habPara(S.herm.lista[a.hid], a.cid));
  const arrF = () => window.__ppamMock ? window.__ppamMock.arr : firebase.firestore.FieldValue;
  async function habilitarEn(hid, cid, si) {
    const b = S.db.batch();
    b.update(S.db.doc('hermanos/' + hid), { camps: si ? arrF().arrayUnion(cid) : arrF().arrayRemove(cid) });
    if (si && S.herm.acc[cid + '__' + hid]) b.delete(S.db.doc('accesos/' + cid + '__' + hid));
    await b.commit();
    auditar(cid, si ? 'habilito' : 'deshabilito', `${si ? 'habilitó' : 'sacó de la campaña'} a ${((S.herm.lista[hid] || {}).nombre || '')} ${((S.herm.lista[hid] || {}).apellido || '')}`.trim());
  }
  const msgCamp = (h, c) => `Hola ${h.nombre}, ya estás habilitado para la campaña *${c.nombre}*${c.ciudad ? ' (' + c.ciudad + ')' : ''}${c.desde ? ', ' + campRango(c) : ''}.\n\nEntrá con tu link para elegir tus turnos:\n${linkHermano(h.cod, c.id)}\n\nEs personal, no lo reenvíes.`;
  // En la campaña (Ajustes): cuántos están habilitados y pasar a los que ya se anotaron
  function habCampHTML(c) {
    escucharHermanos();
    const L = listaHermanos().filter(h => !h.baja), n = L.filter(h => habPara(h, c.id)).length, faltan = anotadosSinHab(c).length;
    return `<div class="habc"><span><b class="num">${n}</b> ${n === 1 ? 'hermano habilitado' : 'hermanos habilitados'} para esta campaña</span><button type="button" class="sbtn" data-go="#/hermanos" data-hcamp="${esc(c.id)}">Ver hermanos</button>${faltan ? `<button type="button" class="sbtn pri" id="cfPasar">${faltan === 1 ? 'Habilitar al que ya se anotó' : `Habilitar a los ${faltan} que ya se anotaron`}</button>` : ''}</div>`;
  }
  // Hermanos con turnos en la campaña que todavía no están habilitados para ella
  function anotadosSinHab(c) {
    if (!S.herm || !S.herm.ok) return [];
    const ids = new Set(Object.values(S.coord.pedidos || {}).filter(p => p.cid === c.id && p.estado !== 'rechazado').map(p => p.uid));
    return [...ids].filter(id => S.herm.lista[id] && !S.herm.lista[id].baja && !habPara(S.herm.lista[id], c.id));
  }
  async function pasarAnotados(c) {
    const ids = anotadosSinHab(c); if (!ids.length) return;
    if (!confirm(ids.length === 1 ? `¿Habilitar para "${c.nombre}" al hermano que ya tiene turnos en esta campaña?` : `¿Habilitar para "${c.nombre}" a los ${ids.length} hermanos que ya tienen turnos en esta campaña?`)) return;
    try {
      for (let i = 0; i < ids.length; i += 400) { const b = S.db.batch(); ids.slice(i, i + 400).forEach(id => b.update(S.db.doc('hermanos/' + id), { camps: arrF().arrayUnion(c.id) })); await b.commit(); }
      auditar(c.id, 'habilito', `habilitó para la campaña a los ${ids.length} hermanos que ya se habían anotado`); toast('Listo: quedaron habilitados'); render();
    } catch (e) { console.error(e); toast('No se pudo guardar. Revisá la conexión y probá de nuevo.'); }
  }
  const listaHermanos = () => Object.keys(S.herm.lista).map(id => Object.assign({ id }, S.herm.lista[id]));
  // Todos los que pidieron turnos con Google y todavía no tienen link, salvo los que un coordinador quitó de la lista
  const viejosPend = () => Object.values(S.herm.viejos || {}).filter(v => !S.herm.lista[v.uid] && !(S.herm.desc || {})[v.uid]).sort((a, b) => (a.apellido + a.nombre).localeCompare(b.apellido + b.nombre, 'es'));
  function tarjetaHermanos() {
    if (!(S.isAdmin || S.coordDe.length)) return '';
    escucharHermanos(); cargarViejos();
    const L = listaHermanos().filter(h => !h.baja), av = L.filter(h => h.aviso).length, sin = L.filter(h => !h.ultimo).length, vj = viejosPend().length;
    const sub = S.herm.ok ? [`${L.length} ${L.length === 1 ? 'habilitado' : 'habilitados'}`, sin ? `${sin} todavía no ${sin === 1 ? 'entró' : 'entraron'}` : '', vj ? `${vj} ${vj === 1 ? 'usaba' : 'usaban'} Google` : ''].filter(Boolean).join(' · ') : 'Cargando…';
    return `<button type="button" class="hcard" data-go="#/hermanos"><span class="ii">${I('users', 'width:24px;height:24px')}</span><span class="tx"><b>Hermanos habilitados${av ? ` <span class="bdg">${av} ${av === 1 ? 'aviso' : 'avisos'}</span>` : ''}</b><small>${esc(sub)}</small></span>${I('chev')}</button>`;
  }
  // En PC la lista se ve como tabla: congregación, celular y último ingreso en columnas (en el celular van en la línea de abajo)
  const filaH = (h, acts) => `<div class="arow hf" data-hfic="${esc(h.id || '')}"><span class="av">${esc(iniciales(h.nombre + ' ' + h.apellido))}</span><span class="tx"><b>${esc(h.nombre)} ${esc(h.apellido)}</b><small>${esc(h.sub)}</small>${chipsCamps(h)}</span><span class="hx">${esc(h.congregacion || '')}</span><span class="hx num">${esc(h.celular || '')}</span><span class="hx">${esc(h.baja ? 'Dado de baja' : h.ultimo ? cap(cuandoH(h.ultimo) || '') : 'Todavía no entró')}</span><span class="acts">${acts}</span></div>`;
  const chipsCamps = (h) => { if (!campsHab().length && !h.todas) return ''; const cs = h.todas ? ['Todas las campañas'] : (h.camps || []).filter(id => S.campanas[id] && (!S.campanas[id].hasta || S.campanas[id].hasta >= hoy())).map(nomCamp); return cs.length ? `<span class="hcc">${cs.map(n => `<i>${esc(n)}</i>`).join('')}</span>` : ''; };
  const cabH = '<div class="hhd" aria-hidden="true"><span></span><span>Hermano</span><span>Congregación</span><span>Celular</span><span>Último ingreso</span><span></span></div>';
  function renderHermanos() {
    if (!S.user || !(S.isAdmin || S.coordDe.length)) { $('app').innerHTML = '<div class="empty">Esta parte es para coordinadores.</div>'; return; }
    escucharHermanos(); cargarViejos();
    const H = S.herm, q = sinTilde(H.q || '').toLowerCase(), qd = celSolo(H.q);
    const ch = campsHab(); if (H.camp && !ch.some(c => c.id === H.camp)) H.camp = '';
    if (S.hcampIr) { if (ch.some(c => c.id === S.hcampIr)) H.camp = S.hcampIr; S.hcampIr = null; }
    const cf = H.camp ? H.camp.split('|') : [], enCamp = (h) => !cf.length || (cf[1] === 'no' ? !habPara(h, cf[0]) : habPara(h, cf[0]));
    const pasa = (h) => (H.cong === 'todas' || h.congregacion === H.cong) && enCamp(h) && (!q || sinTilde(h.nombre + ' ' + h.apellido).toLowerCase().includes(q) || (qd.length >= 3 && celSolo(h.celular).includes(qd)));
    const L = listaHermanos(), congs = [...new Set(L.map(h => h.congregacion))].sort((a, b) => a.localeCompare(b, 'es'));
    const vis = L.filter(pasa);
    const avisos = vis.filter(h => h.aviso && !h.baja), sinEntrar = vis.filter(h => !h.baja && !h.ultimo), activos = vis.filter(h => !h.baja && h.ultimo), bajas = vis.filter(h => h.baja);
    const ord = (a, b) => (a.apellido + a.nombre).localeCompare(b.apellido + b.nombre, 'es');
    sinEntrar.sort(ord); activos.sort(ord); bajas.sort(ord);
    const viejos = viejosPend().filter(pasa);
    let h = `<div id="herm"><button type="button" class="btn" data-hnuevo>${I('plus', 'width:18px;height:18px')}Habilitar a un hermano</button>
      <div class="srch2">${I('search', 'width:16px;height:16px')}<input id="hBus" type="search" placeholder="Buscar por nombre o celular" value="${esc(H.q || '')}" aria-label="Buscar hermano"></div>
      ${ch.length ? `<div class="fld hcf"><label for="hCamp">Campaña</label><select id="hCamp"><option value="">Todos los hermanos</option>${ch.map(c => `<option value="${esc(c.id)}"${H.camp === c.id ? ' selected' : ''}>Habilitados en ${esc(c.nombre)}</option><option value="${esc(c.id)}|no"${H.camp === c.id + '|no' ? ' selected' : ''}>Sin habilitar en ${esc(c.nombre)}</option>`).join('')}</select></div>` : ''}
      ${congs.length > 1 ? `<div class="cg">${['todas', ...congs].map(c => `<button type="button" class="${H.cong === c ? 'on' : ''}" data-hcong="${esc(c)}">${c === 'todas' ? 'Todas' : esc(congCorta(c))}</button>`).join('')}</div>` : ''}`;
    if (!H.ok) h += H.err ? '<div class="empty">No se pudo cargar la lista. Revisá la conexión.</div>' : '<div class="empty">Cargando…</div>';
    const acc = accesosPend();
    if (acc.length) h += `<div class="sec">Pidieron acceso <span class="tag pendiente">${acc.length}</span></div><div class="card">${acc.map(a => { const x = H.lista[a.hid]; const otras = (x.camps || []).filter(id => id !== a.cid).map(nomCamp); return `<div class="arow"><span class="av">${esc(iniciales(x.nombre + ' ' + x.apellido))}</span><span class="tx"><b>${esc(x.nombre)} ${esc(x.apellido)}</b><small>Pidió entrar a ${esc(nomCamp(a.cid))}${a.at ? ' · ' + esc(cuandoH(a.at)) : ''}</small><small>${esc(congCorta(x.congregacion))}${otras.length ? ' · habilitado en ' + esc(otras.join(', ')) : ''}${x.porNombre || x.por ? ' · lo habilitó ' + esc(x.porNombre || x.por) : ''}</small></span><span class="acts"><button type="button" class="sbtn pri" data-hacc="${esc(a.id)}">Habilitar</button><button type="button" class="sbtn" data-hnoacc="${esc(a.id)}">Ahora no</button></span></div>`; }).join('')}</div>`;
    // Avisos de "entró desde otro celular": al final y plegados (v63), solo los de los últimos 30 días
    const reenviar = (x) => `<a class="sbtn" href="${esc(waTxt(x.celular, msgLink(x)))}" target="_blank" rel="noopener" aria-label="Reenviarle el link por WhatsApp">${I('chat', 'width:15px;height:15px')}<span class="pcsolo">Reenviar link</span></a>`;
    if (sinEntrar.length) h += `<div class="sec">Todavía no entraron <span class="tag pendiente">${sinEntrar.length}</span></div><div class="card">${cabH}${sinEntrar.map(x => filaH(Object.assign({ sub: `${congCorta(x.congregacion)} · link enviado ${cuandoH(x.creado) || ''}`.trim() }, x), reenviar(x))).join('')}</div>`;
    if (viejos.length) h += `<div class="sec">Usaban la página con Google <span class="tag">${viejos.length}</span></div><div class="card">${viejos.map(v => `<div class="arow"><span class="av">${esc(iniciales(v.nombre + ' ' + v.apellido))}</span><span class="tx"><b>${esc(v.nombre)} ${esc(v.apellido)}</b><small>${esc(congCorta(v.congregacion))} · ${esc(v.celular || '')}${v.turnos ? ` · ${v.turnos} ${v.turnos === 1 ? 'turno' : 'turnos'}` : ''}</small></span><span class="acts"><button type="button" class="sbtn pri" data-hviejo="${esc(v.uid)}">Habilitar</button><button type="button" class="sbtn" data-hquitar="${esc(v.uid)}" aria-label="Quitar a ${esc(v.nombre)} ${esc(v.apellido)} de esta lista" title="Quitar de esta lista">${I('x', 'width:15px;height:15px')}</button></span></div>`).join('')}</div><p class="fine izq">Pidieron turnos con Google y todavía no tienen su link. Al habilitarlos se cargan solos sus datos y, cuando tocan el link, sus turnos pasan al acceso nuevo. Con la ✕ lo quitás de esta lista (por ejemplo, una prueba).</p>`;
    const quitados = Object.values(S.herm.viejos || {}).filter(v => !S.herm.lista[v.uid] && (S.herm.desc || {})[v.uid]);
    if (quitados.length) h += `<details class="hbajas"><summary>Quitados de la lista (${quitados.length})</summary><div class="card">${quitados.map(v => `<div class="arow"><span class="av">${esc(iniciales(v.nombre + ' ' + v.apellido))}</span><span class="tx"><b>${esc(v.nombre)} ${esc(v.apellido)}</b><small>${esc(congCorta(v.congregacion))} · ${esc(v.celular || '')}</small></span><span class="acts"><button type="button" class="sbtn" data-hvolver="${esc(v.uid)}">Volver a mostrar</button></span></div>`).join('')}</div></details>`;
    h += `<div class="sec">Habilitados <span class="tag confirmado">${activos.length}</span></div><div class="card">${activos.length ? cabH + activos.map(x => filaH(Object.assign({ sub: `${congCorta(x.congregacion)} · entró ${cuandoH(x.ultimo)}` }, x), `<span class="pcsolo">${reenviar(x)}</span>${I('chev')}`)).join('') : '<div class="empty">Todavía nadie entró con su link.</div>'}</div>`;
    const msH = (x) => { const d = x && (x.toDate ? x.toDate() : new Date(x)); return d && !isNaN(d) ? d.getTime() : 0; };
    const avRec = avisos.filter(a => msH(a.ultimo) >= Date.now() - 30 * 864e5).sort((x, y) => msH(y.ultimo) - msH(x.ultimo));
    if (avRec.length) h += `<details class="havisos"><summary>Avisos de celular nuevo (${avRec.length})</summary><p class="note">Hermanos que entraron con su link desde otro celular. Si alguno no lo cambió él, mandale un link nuevo.</p>${avRec.map(a => `<div class="codok warn">${I('alert', 'width:18px;height:18px')}<span><b>${esc(a.nombre)} ${esc(a.apellido)} entró desde otro celular</b>${esc(cap(cuandoH(a.ultimo) || ''))}${a.disp ? ' · ' + esc(a.disp) : ''}. Si no lo cambió ${esc(a.nombre)}, mandale un link nuevo: el viejo deja de servir.<br><button type="button" class="linkish fuerte" data-hfic="${esc(a.id)}">Ver a ${esc(a.nombre)}</button> · <button type="button" class="linkish" data-hok="${esc(a.id)}">Ya está, fue ${esc(a.nombre)}</button></span></div>`).join('')}</details>`;
    if (bajas.length) h += `<details class="hbajas"><summary>Dados de baja (${bajas.length})</summary><div class="card">${cabH}${bajas.map(x => filaH(Object.assign({ sub: congCorta(x.congregacion) }, x), I('chev'))).join('')}</div></details>`;
    $('app').innerHTML = h + '</div>';
    const box = $('herm');
    if ($('hCamp')) $('hCamp').addEventListener('change', (e) => { H.camp = e.target.value; renderHermanos(); });
    const bus = $('hBus'); bus.addEventListener('input', () => { H.q = bus.value; clearTimeout(H.t); H.t = setTimeout(() => { renderHermanos(); const b = $('hBus'); if (b) { b.focus(); b.setSelectionRange(b.value.length, b.value.length); } }, 250); });
    box.addEventListener('click', (e) => {
      const t = e.target.closest('[data-hnuevo],[data-hcong],[data-hok],[data-hviejo],[data-hquitar],[data-hvolver],[data-hfic],[data-hacc],[data-hnoacc]'); if (!t || t.tagName === 'A' || e.target.closest('a')) return;
      const d = t.dataset;
      if (d.hacc) { const a = H.acc[d.hacc]; if (!a) return; t.disabled = true; return habilitarEn(a.hid, a.cid, true).then(() => avisarHab(a.hid, a.cid)).catch((er) => { console.error(er); t.disabled = false; toast('No se pudo guardar. Revisá la conexión y probá de nuevo.'); }); }
      if (d.hnoacc) return S.db.doc('accesos/' + d.hnoacc).delete().catch(() => toast('No se pudo guardar. Probá de nuevo.'));
      if (d.hnuevo !== undefined) return habilitarHermano();
      if (d.hcong !== undefined) { H.cong = d.hcong; return renderHermanos(); }
      if (d.hok) return S.db.doc('hermanos/' + d.hok).update({ aviso: false }).catch(() => toast('No se pudo guardar. Probá de nuevo.'));
      if (d.hviejo) return habilitarHermano((S.herm.viejos || {})[d.hviejo]);
      if (d.hquitar) { const v = (S.herm.viejos || {})[d.hquitar] || {}; const nom = ((v.nombre || '') + ' ' + (v.apellido || '')).trim();
        const c = sheet(`<h3>¿Quitar a ${esc(nom)} de esta lista?</h3><p class="hint">Sus datos y sus turnos no se borran. Si te equivocás, lo volvés a mostrar desde “Quitados de la lista”, al final.</p><button type="button" class="btn" id="qOk">Quitar de la lista</button><button type="button" class="btn alt" data-cerrar>Cancelar</button>`);
        c.querySelector('#qOk').addEventListener('click', () => { c.remove(); quitar(); });
        function quitar() { return S.db.doc('descartados/' + d.hquitar).set({ nombre: ((v.nombre || '') + ' ' + (v.apellido || '')).trim().slice(0, 120), por: S.user.email.toLowerCase(), at: S.ahora() }).then(() => toast(`${v.nombre || 'Quitado'}: ya no aparece en esta lista`)).catch((er) => { console.error(er); toast('No se pudo guardar. Revisá la conexión y probá de nuevo.'); }); }
        return; }
      if (d.hvolver) return S.db.doc('descartados/' + d.hvolver).delete().catch(() => toast('No se pudo guardar. Probá de nuevo.'));
      if (d.hfic) return fichaHermano(d.hfic);
    });
  }
  function formHermano(x, titulo, boton, extra) {
    const congs = (S.publico.congregaciones || []).slice().sort((a, b) => a.localeCompare(b, 'es'));
    const cg = x.congregacion || '', otra = cg && !congs.includes(cg);
    return sheet(`<h3>${titulo}</h3>${extra || ''}<div class="two"><div class="fld"><label for="hNom">Nombre</label><input id="hNom" value="${esc(x.nombre || '')}"></div><div class="fld"><label for="hApe">Apellido</label><input id="hApe" value="${esc(x.apellido || '')}"></div></div>
      <div class="fld"><label for="hCong">Congregación</label><select id="hCong"><option value="">Elegí la congregación</option>${congs.map(c => `<option${c === cg ? ' selected' : ''}>${esc(c)}</option>`).join('')}<option value="__otra"${otra ? ' selected' : ''}>Otra…</option></select></div>
      <div class="fld${otra ? '' : ' hidden'}" id="hOtraF"><label for="hOtra">¿Cuál?</label><input id="hOtra" value="${esc(otra ? cg : '')}" placeholder="Nombre de la congregación y ciudad"></div>
      <div class="fld"><label for="hCel">Celular (para mandarle el WhatsApp)</label><input id="hCel" type="tel" value="${esc(x.celular || '')}" placeholder="343 555-0000"><small class="celok" id="hCelOk"></small></div>
      ${x.id ? '' : (campsHab().length ? `<div class="lbl">Habilitarlo también para</div>${campsHab().map((c, i, a) => `<label class="ck"><input type="checkbox" data-ncamp="${esc(c.id)}"${a.length === 1 ? ' checked' : ''}> <span>${esc(c.nombre)}<br><small>Esta campaña pide habilitación propia</small></span></label>`).join('')}` : '') + '<label class="ck"><input type="checkbox" id="hOk"> <span>El comité de servicio de su congregación lo aprobó para la predicación pública.</span></label>'}
      <p class="err hidden" id="hErr"></p><button type="button" class="btn" id="hGo">${boton}</button><button type="button" class="btn alt" data-cerrar>Cancelar</button>`);
  }
  function leerForm(ov) {
    const q = (s) => ov.querySelector(s), err = (m) => { q('#hErr').textContent = m; q('#hErr').classList.remove('hidden'); return null; };
    const nombre = q('#hNom').value.trim(), apellido = q('#hApe').value.trim(), cel = normCel(q('#hCel').value);
    const congregacion = q('#hCong').value === '__otra' ? q('#hOtra').value.trim() : q('#hCong').value;
    if (!nombre || !apellido) return err('Completá nombre y apellido.');
    if (!congregacion) return err('Elegí la congregación.');
    if (!cel.ok) return err(cel.vacio ? 'Escribí el celular con característica (por ejemplo 343 555-0000).' : CEL_ERR);
    if (q('#hOk') && !q('#hOk').checked) return err('Confirmá que el comité de servicio lo aprobó.');
    return { nombre: nombre.slice(0, 60), apellido: apellido.slice(0, 60), congregacion: congregacion.slice(0, 80), celular: cel.txt };
  }
  function bindForm(ov) { const q = (s) => ov.querySelector(s); q('#hCong').addEventListener('change', () => q('#hOtraF').classList.toggle('hidden', q('#hCong').value !== '__otra')); bindCel(q('#hCel'), q('#hCelOk')); }
  function listoLink(h, cod, titulo, cid) {
    sheet(`<div class="ok-big"><div class="o">${I('check', 'width:30px;height:30px;stroke-width:2.6')}</div><h3>${titulo}</h3><p>Mandale su link por WhatsApp. Es personal: sirve en un celular a la vez.</p></div><a class="btn" id="hWa" href="${esc(waTxt(h.celular, msgLink(h, cod, cid)))}" target="_blank" rel="noopener">${I('chat')}Mandarle su link por WhatsApp</a><button type="button" class="btn alt" id="hCopy">${I('copy')}Copiar el link</button><button type="button" class="btn alt" data-cerrar>Listo</button>`)
      .querySelector('#hCopy').addEventListener('click', () => copiar(linkHermano(cod, cid)));
  }
  // Nuevo hermano (o quien usaba Google: con su mismo id, así sus turnos quedan)
  function habilitarHermano(viejo) {
    const ov = formHermano(viejo || {}, 'Habilitar a un hermano', `${I('chat', 'width:18px;height:18px')}Habilitar y mandarle su link`, viejo ? `<p class="hint">Usaba la página con Google${viejo.turnos ? ` y tiene ${viejo.turnos} ${viejo.turnos === 1 ? 'turno' : 'turnos'} por delante` : ''}. Revisá sus datos.</p>` : '<p class="hint">Cargá sus datos como figuran en la congregación.</p>');
    bindForm(ov);
    ov.querySelector('#hGo').addEventListener('click', async () => {
      const x = leerForm(ov); if (!x) return;
      const dup = listaHermanos().find(h => !h.baja && celSolo(h.celular) === celSolo(x.celular) && h.id !== (viejo && viejo.uid));
      if (dup) { const e = ov.querySelector('#hErr'); e.textContent = `Ese celular ya es de ${dup.nombre} ${dup.apellido}, que ya está habilitado.`; e.classList.remove('hidden'); return; }
      const hid = viejo ? viejo.uid : 'h-' + uidGen() + uidGen(), cod = nuevoCod(), creado = new Date().toISOString();
      const camps = [...ov.querySelectorAll('[data-ncamp]:checked')].map(e => e.dataset.ncamp);
      const b = S.db.batch();
      b.set(S.db.doc('hermanos/' + hid), Object.assign({}, x, { cod, creado }, camps.length ? { camps } : {}, yoFirma()));
      b.set(S.db.doc('links/' + cod), Object.assign({ hid, nombre: x.nombre, congregacion: x.congregacion, creado, por: S.user.email.toLowerCase() }, viejo && viejo.turnos ? { turnos: viejo.turnos } : {}));
      const bt = ov.querySelector('#hGo'); bt.disabled = true;
      try { await b.commit(); ov.remove(); listoLink(x, cod, `${esc(x.nombre)} quedó habilitado`, camps.length === 1 ? camps[0] : ''); }
      catch (e) { console.error(e); bt.disabled = false; const er = ov.querySelector('#hErr'); er.textContent = 'No se pudo guardar. Revisá la conexión y probá de nuevo.'; er.classList.remove('hidden'); }
    });
  }
  async function linkNuevo(h, reactivar) {
    const cod = nuevoCod(), b = S.db.batch();
    b.update(S.db.doc('hermanos/' + h.id), Object.assign({ cod, uid: null, aviso: false }, reactivar ? { baja: false } : {}));
    b.set(S.db.doc('links/' + cod), { hid: h.id, nombre: h.nombre, congregacion: h.congregacion, creado: new Date().toISOString(), por: S.user.email.toLowerCase() });
    b.delete(S.db.doc('links/' + h.cod));
    await b.commit();
    listoLink(h, cod, reactivar ? `${esc(h.nombre)} volvió a estar habilitado` : 'Listo: el link anterior ya no sirve');
  }
  // Ficha del hermano: las campañas con habilitación propia (las mías se tildan; las de otros coordinadores solo se ven)
  function fichaCampsHTML(h) {
    const mias = campsHab(), otras = (h.camps || []).filter(id => !mias.some(c => c.id === id) && S.campanas[id] && (!S.campanas[id].hasta || S.campanas[id].hasta >= hoy()));
    let x = '';
    if (mias.length || otras.length || S.isAdmin) {
      x += `<div class="lbl" style="margin-top:12px">Campañas que piden habilitación</div><div class="fcamps">`;
      x += mias.map(c => `<label class="ck"><input type="checkbox" data-fcamp="${esc(c.id)}"${(h.camps || []).includes(c.id) ? ' checked' : ''}${h.todas ? ' disabled' : ''}> <span><b>${esc(c.nombre)}</b><br><small>${esc([c.ciudad, campRango(c)].filter(Boolean).join(' · '))}</small></span></label>`).join('');
      x += otras.map(id => `<div class="fco">${I('check', 'width:14px;height:14px')}${esc(nomCamp(id))} <small>(la maneja otro coordinador)</small></div>`).join('');
      if (S.isAdmin) x += `<label class="ck"><input type="checkbox" id="fTodas"${h.todas ? ' checked' : ''}> <span><b>Todas las campañas</b><br><small>Solo administradores. Entra también en las que piden habilitación.</small></span></label>`;
      if (!mias.length && !S.isAdmin) x += '<p class="fine izq">Ninguna de tus campañas pide habilitación propia: puede anotarse en todas.</p>';
      x += '</div>';
    }
    x += `<label class="ck" style="margin-top:6px"><input type="checkbox" id="fCoord"${h.coord ? ' checked' : ''}> <span>Es coordinador <small>(al entrar con su link le aparece un aviso para entrar con Google)</small></span></label>`;
    return x;
  }
  // Después de habilitar para una campaña: mandarle el aviso con el link que abre esa campaña
  function avisarHab(hid, cid) {
    const h = S.herm.lista[hid], c = S.campanas[cid]; if (!h || !c) return;
    const x = Object.assign({ id: hid }, h);
    sheet(`<div class="ok-big"><div class="o">${I('check', 'width:30px;height:30px;stroke-width:2.6')}</div><h3>Listo: ${esc(h.nombre)} ya puede anotarse en ${esc(c.nombre)}</h3><p>Su link sigue siendo el mismo. Si querés, avisale por WhatsApp: el mensaje le abre esta campaña.</p></div><a class="btn" href="${esc(waTxt(x.celular, msgCamp(x, c)))}" target="_blank" rel="noopener">${I('chat')}Avisarle por WhatsApp</a><button type="button" class="btn alt" id="haCopy">${I('copy')}Copiar el link de esta campaña</button><button type="button" class="btn alt" data-cerrar>Listo</button>`)
      .querySelector('#haCopy').addEventListener('click', () => copiar(linkHermano(h.cod, cid)));
  }
  function fichaHermano(hid) {
    const h0 = S.herm.lista[hid]; if (!h0) return; const h = Object.assign({ id: hid }, h0);
    const firm = h.porNombre || h.por || '';
    const ov = sheet(`<div class="acct"><span class="av big">${esc(iniciales(h.nombre + ' ' + h.apellido))}</span><div><h3>${esc(h.nombre)} ${esc(h.apellido)}</h3><p class="hint">${esc(h.congregacion)}</p></div></div>
      <dl class="dl"><dt>Celular</dt><dd>${esc(h.celular)}</dd><dt>Habilitado</dt><dd>${esc(h.creado ? fmtCorto(fechaLocal(h.creado)) : '')}${firm ? ', por ' + esc(firm) : ''}</dd><dt>Último ingreso</dt><dd>${h.ultimo ? esc(cap(cuandoH(h.ultimo))) + (h.disp ? ' · ' + esc(h.disp) : '') : 'Todavía no entró'}</dd>${h.baja ? `<dt>Estado</dt><dd class="mal">Dado de baja${h.bajaAt ? ' el ' + esc(fmtCorto(fechaLocal(h.bajaAt))) : ''}</dd>` : ''}</dl>
      ${h.baja ? `<button type="button" class="btn" id="fRe">${I('link', 'width:18px;height:18px')}Volver a habilitar</button>` : `<a class="btn" href="${esc(waTxt(h.celular, msgLink(h)))}" target="_blank" rel="noopener">${I('chat', 'width:18px;height:18px')}Reenviarle su link</a><button type="button" class="btn alt" id="fNuevo">${I('link', 'width:18px;height:18px')}Mandarle un link nuevo</button><button type="button" class="btn alt" id="fEd">${I('edit', 'width:18px;height:18px')}Cambiar datos</button><button type="button" class="btn alt peligro" id="fBaja">Dar de baja</button>`}
      ${h.baja ? '' : fichaCampsHTML(h)}
      ${h.baja && S.isAdmin ? '<button type="button" class="btn alt peligro" id="fBorrar">Borrar para siempre</button>' : ''}
      <p class="fine">${h.baja ? 'Al volver a habilitarlo recibe un link nuevo.' + (S.isAdmin ? ' “Borrar” lo saca de la lista; sus turnos viejos no se tocan.' : '') : '“Link nuevo” anula el anterior y cierra el celular donde esté. “Dar de baja” le cierra el acceso; sus turnos quedan para que los revises.'}</p>`);
    const q = (s) => ov.querySelector(s), falla = () => toast('No se pudo guardar. Revisá la conexión y probá de nuevo.');
    ov.querySelectorAll('[data-fcamp]').forEach(x => x.addEventListener('change', async () => {
      x.disabled = true;
      try { await habilitarEn(hid, x.dataset.fcamp, x.checked); if (x.checked) { ov.remove(); avisarHab(hid, x.dataset.fcamp); } else toast('Ya no está habilitado para esa campaña'); }
      catch (e) { console.error(e); x.checked = !x.checked; falla(); }
      x.disabled = false;
    }));
    if (q('#fTodas')) q('#fTodas').addEventListener('change', async () => { const x = q('#fTodas'); try { await S.db.doc('hermanos/' + hid).update({ todas: x.checked }); toast(x.checked ? 'Habilitado para todas las campañas' : 'Listo'); } catch (e) { console.error(e); x.checked = !x.checked; falla(); } });
    if (q('#fCoord')) q('#fCoord').addEventListener('change', async () => { const x = q('#fCoord'); try { await S.db.doc('hermanos/' + hid).update({ coord: x.checked }); } catch (e) { console.error(e); x.checked = !x.checked; falla(); } });
    if (q('#fRe')) q('#fRe').addEventListener('click', async () => { ov.remove(); try { await linkNuevo(h, true); } catch (e) { console.error(e); falla(); } });
    if (q('#fBorrar')) q('#fBorrar').addEventListener('click', () => {
      ov.remove();
      const c = sheet(`<h3>¿Borrar a ${esc(h.nombre)} ${esc(h.apellido)} para siempre?</h3><p class="hint">Sale de la lista de hermanos y no se puede deshacer. Si algún día vuelve, se lo habilita como nuevo. Sus turnos viejos quedan en cada campaña.</p><button type="button" class="btn danger" id="dOk">Borrar para siempre</button><button type="button" class="btn alt" data-cerrar>Cancelar</button>`);
      c.querySelector('#dOk').addEventListener('click', async () => { try { await S.db.doc('hermanos/' + hid).delete(); c.remove(); toast(`${h.nombre} ${h.apellido} se borró de la lista`); } catch (e) { console.error(e); falla(); } });
    });
    if (q('#fNuevo')) q('#fNuevo').addEventListener('click', async () => { if (!confirm(`¿Mandarle un link nuevo a ${h.nombre}? El que tiene deja de servir y se le cierra la página en el celular donde esté.`)) return; ov.remove(); try { await linkNuevo(h); } catch (e) { console.error(e); falla(); } });
    if (q('#fEd')) q('#fEd').addEventListener('click', () => {
      ov.remove(); const f = formHermano(h, 'Cambiar datos', 'Guardar'); bindForm(f);
      f.querySelector('#hGo').addEventListener('click', async () => { const x = leerForm(f); if (!x) return; try { await S.db.doc('hermanos/' + hid).update(x); f.remove(); toast('Datos guardados'); } catch (e) { console.error(e); falla(); } });
    });
    if (q('#fBaja')) q('#fBaja').addEventListener('click', () => {
      ov.remove();
      const c = sheet(`<h3>¿Dar de baja a ${esc(h.nombre)} ${esc(h.apellido)}?</h3><p class="hint">Se le cierra el acceso en el celular donde esté y su link deja de servir. No se borran sus datos ni sus turnos: los vas a ver en cada campaña para reasignarlos.</p><button type="button" class="btn danger" id="bOk">Dar de baja</button><button type="button" class="btn alt" data-cerrar>Cancelar</button>`);
      c.querySelector('#bOk').addEventListener('click', async () => {
        const b = S.db.batch();
        b.update(S.db.doc('hermanos/' + hid), { baja: true, bajaPor: S.user.email.toLowerCase(), bajaAt: new Date().toISOString(), uid: null, aviso: false });
        b.delete(S.db.doc('links/' + h.cod));
        try { await b.commit(); c.remove(); toast(`${h.nombre} quedó dado de baja`); } catch (e) { console.error(e); falla(); }
      });
    });
  }

  /* ---------- Carritos (con la cuenta de publicaciones prendida) ---------- */
  const COD_LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function nuevoCodCarrito() {
    const usados = new Set(); Object.values(S.campanas).forEach(c => Object.values(c.carritos || {}).forEach(k => usados.add(k.cod)));
    let x; do { x = ''; const a = new Uint32Array(8); crypto.getRandomValues(a); a.forEach(v => { x += COD_LETRAS[v % COD_LETRAS.length]; }); } while (usados.has(x));
    return x;
  }
  const app0 = () => $('app');
  const yaTermino = (t) => { const n = new Date(); return n.getHours() * 60 + n.getMinutes() >= minutos(t.hasta); };
  const listaCarritos = (c) => Object.keys(c.carritos || {}).map(kid => Object.assign({ kid }, c.carritos[kid])).sort((a, b) => a.n - b.n);
  const hhmm = (ts) => { const d = ts && (ts.toDate ? ts.toDate() : new Date(ts)); return d && !isNaN(d) ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : ''; };
  // Lo que no cierra: un carrito usado lejos de su lugar habitual, o en dos lugares a la misma hora (últimos 14 días)
  function avisosCarritos(c) {
    const desde = addDays(hoy(), -14), es = Object.values(S.coord.ent || {}).filter(e => e.fecha >= desde && (c.carritos || {})[e.k]);
    const tur = (e) => (c.turnos || {})[e.tid] || {}, av = [];
    es.forEach(e => {
      const k = c.carritos[e.k], t = tur(e);
      if (k.habitual && t.punto && t.punto !== k.habitual) av.push(`El ${kNombre(k).toLowerCase()} se usó en ${((c.puntos || {})[t.punto] || {}).nombre || 'otro punto'} el ${fmtDia(e.fecha)} de ${fmtHora(t.desde)} a ${fmtHora(t.hasta)}. No es su lugar habitual: puede que se hayan mezclado en el depósito.`);
    });
    for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) {
      const a = es[i], b = es[j], ta = tur(a), tb = tur(b);
      if (a.k === b.k && a.fecha === b.fecha && ta.punto !== tb.punto && minutos(ta.desde) < minutos(tb.hasta) && minutos(tb.desde) < minutos(ta.hasta)) av.push(`El ${kNombre(c.carritos[a.k]).toLowerCase()} figura en dos lugares a la misma hora el ${fmtDia(a.fecha)}. Revisá cuál se usó en cada uno.`);
    }
    return [...new Set(av)].slice(0, 5);
  }
  function coordCarritos(c) {
    const ks = listaCarritos(c), av = avisosCarritos(c);
    let h = `<div class="sec">Carritos de la campaña <button type="button" class="sbtn" data-knuevo>+ Carrito</button></div>`;
    h += ks.length ? `<div class="card">${ks.map(k => { const pt = (c.puntos || {})[k.habitual]; const its = Object.keys(k.items || {}); return `<button type="button" class="kc" data-kficha="${esc(k.kid)}">${kNum(k)}<span class="tx"><b>${esc(kNombre(k))}</b><small>${pt ? 'Habitual: ' + esc(pt.nombre) : 'Sin lugar habitual'}</small>${conPubs(c) ? `<small>${its.length ? esc(its.map(x => `${k.items[x]} ${pubNombre(x)}`).join(' · ')) : 'Sin publicaciones cargadas'}</small>` : ''}${mantBadges(c, k)}</span>${I('chev')}</button>`; }).join('')}</div>`
      : '<div class="card"><div class="empty">Agregá los carritos de la campaña. Después imprimís sus etiquetas con QR y las pegás en cada uno.</div></div>';
    h += mantAvisos(c).map(a => `<div class="kav rep">${I('alert', 'width:18px;height:18px;flex-shrink:0;margin-top:1px')}<span>${esc(a.t)}${a.k ? `<br><button type="button" class="sbtn" data-kficha="${esc(a.k)}" style="margin-top:8px">Ver el carrito</button>` : ''}</span></div>`).join('');
    h += av.map(a => `<div class="kav">${I('alert', 'width:18px;height:18px;flex-shrink:0;margin-top:1px')}<span>${esc(a)}</span></div>`).join('');
    if (ks.length) h += `<button type="button" class="btn" data-ketiq style="margin-top:12px">${I('qr')}Imprimir etiquetas</button><p class="note" style="margin-top:8px">Pegá cada etiqueta en dos lados del carrito. Al terminar el turno, los hermanos la escanean desde la app y cargan lo que se dejó.</p>`;
    return h;
  }
  async function editarCarrito(c, kidIn) {
    await cargarPubs();
    const ks = listaCarritos(c), k = kidIn ? c.carritos[kidIn] : { n: (ks.length ? Math.max(...ks.map(x => x.n)) : 0) + 1, color: KCOLORES[ks.length % KCOLORES.length][0], habitual: '', items: {} };
    const items = Object.assign({}, k.items || {});
    const pubs = Object.keys(S.pubs || {}).filter(x => S.pubs[x].activa !== false).sort((a, b) => String(S.pubs[a].orden || 99).localeCompare(String(S.pubs[b].orden || 99)) || S.pubs[a].nombre.localeCompare(S.pubs[b].nombre, 'es'));
    const ov = sheet(`<h3>${kidIn ? 'Editar ' + esc(kNombre(k).toLowerCase()) : 'Nuevo carrito'}</h3><p class="hint">El número y el color van en la etiqueta, debajo del QR.</p>
      <div class="two"><div class="fld"><label for="kN">Número</label><input id="kN" type="number" min="1" max="99" value="${esc(String(k.n))}"></div><div class="fld"><label for="kCol">Color</label><select id="kCol">${KCOLORES.map(([n]) => `<option${n === k.color ? ' selected' : ''}>${n}</option>`).join('')}</select></div></div>
      <div class="fld"><label for="kHab">Lugar habitual</label><select id="kHab"><option value="">Ninguno</option>${Object.keys(c.puntos || {}).map(pid => `<option value="${esc(pid)}"${pid === k.habitual ? ' selected' : ''}>${esc(c.puntos[pid].nombre)}</option>`).join('')}</select></div>
      <div class="lbl">Publicaciones del carrito</div><div class="kinv" id="kInv"></div>
      <p class="small-hint">Cuántas hay en este carrito ahora. Los hermanos cuentan cuántas se dejaron en cada turno.</p>
      <button type="button" class="btn" id="kOk">Guardar</button>${kidIn ? '<button type="button" class="btn alt" id="kDel" style="color:var(--bad)">Borrar este carrito</button>' : ''}<button type="button" class="btn alt" data-cerrar>Cancelar</button>`);
    const q = (s) => ov.querySelector(s);
    function pintar() {
      const ya = Object.keys(items), resto = pubs.filter(x => !(x in items));
      q('#kInv').innerHTML = (ya.length ? ya.map(x => `<div class="row">${tapaHTML(x)}<span class="tx"><b>${esc(pubNombre(x))}</b><small>${esc(pubSub((S.pubs || {})[x] || {}))}</small></span><input type="number" inputmode="numeric" min="0" max="9999" value="${items[x]}" data-kq="${esc(x)}" aria-label="Cantidad de ${esc(pubNombre(x))}"><button type="button" class="x" data-kx="${esc(x)}" aria-label="Quitar ${esc(pubNombre(x))}">✕</button></div>`).join('') : '')
        + (pubs.length ? (resto.length ? `<select id="kAdd"><option value="">+ Agregar de la lista de la provincia…</option>${resto.map(x => `<option value="${esc(x)}">${esc(S.pubs[x].nombre)}${S.pubs[x].idioma ? ' · ' + esc(S.pubs[x].idioma) : ''}</option>`).join('')}</select>` : '')
          : '<p class="small-hint">Todavía no hay publicaciones en la lista de la provincia. Las carga un administrador en Administración.</p>');
      ov.querySelectorAll('[data-kq]').forEach(inp => inp.addEventListener('input', () => { items[inp.dataset.kq] = Math.max(0, Math.min(9999, parseInt(inp.value, 10) || 0)); }));
      ov.querySelectorAll('[data-kx]').forEach(b => b.addEventListener('click', () => { delete items[b.dataset.kx]; pintar(); }));
      if (q('#kAdd')) q('#kAdd').addEventListener('change', (e) => { if (e.target.value) { items[e.target.value] = 0; pintar(); const inp = ov.querySelector(`[data-kq="${CSS.escape(e.target.value)}"]`); if (inp) inp.focus(); } });
    }
    pintar();
    q('#kOk').addEventListener('click', async () => {
      const n = parseInt(q('#kN').value, 10);
      if (!(n >= 1 && n <= 99)) { toast('Poné un número de carrito entre 1 y 99.'); return; }
      if (ks.some(x => x.n === n && x.kid !== kidIn)) { toast(`Ya hay un carrito ${n} en esta campaña.`); return; }
      const kid = kidIn || 'k' + uidGen(), d = { n, color: q('#kCol').value, cod: k.cod || nuevoCodCarrito(), items: {} };
      if (q('#kHab').value) d.habitual = q('#kHab').value;
      Object.keys(items).forEach(x => { d.items[x] = Math.max(0, Math.min(9999, items[x] | 0)); });
      const b = q('#kOk'); b.disabled = true; b.textContent = 'Guardando…';
      try { await S.db.doc('campanas/' + c.id).update({ ['carritos.' + kid]: d }); auditar(c.id, kidIn ? 'cambio_carrito' : 'creo_carrito', (kidIn ? 'cambió el ' : 'creó el ') + kNombre(d).toLowerCase()); ov.remove(); toast('Carrito guardado'); }
      catch (e) { console.error(e); b.disabled = false; b.textContent = 'Guardar'; toast('No se pudo guardar. Probá de nuevo.'); }
    });
    if (kidIn) q('#kDel').addEventListener('click', async () => {
      if (!confirm(`¿Borrar el ${kNombre(k).toLowerCase()}? Su etiqueta QR deja de servir. Lo que ya se contó queda guardado.`)) return;
      try { await S.db.doc('campanas/' + c.id).update({ ['carritos.' + kidIn]: S.del() }); auditar(c.id, 'borro_carrito', 'borró el ' + kNombre(k).toLowerCase(), { antes: JSON.parse(JSON.stringify(k)), ref: 'carrito:' + kidIn }); ov.remove(); toast('Carrito borrado'); }
      catch (e) { toast('No se pudo borrar.'); }
    });
  }
  // Ficha del carrito (desde la lista o escaneando su QR): qué tiene y en qué turnos se usó
  async function fichaCarrito(cid, kid) {
    const c = S.campanas[cid], k = c && (c.carritos || {})[kid]; if (!k) return;
    await cargarPubs();
    let usos = Object.values(S.coord.cid === cid ? (S.coord.ent || {}) : {});
    if (S.coord.cid !== cid) { try { const qs = await S.db.collection('entregas').where('cid', '==', cid).get(); usos = []; qs.forEach(d => usos.push(d.data())); } catch (e) { usos = []; } }
    if (conMant(c) && S.coord.cid !== cid) { try { const qs = await S.db.collection('problemas').where('cid', '==', cid).get(); S.coord.prob = S.coord.prob || {}; qs.forEach(d => { S.coord.prob[d.id] = d.data(); }); } catch (e) { /* sin permiso o sin señal */ } }
    usos = usos.filter(e => e.k === kid).sort((a, b) => (b.fecha + b.tid).localeCompare(a.fecha + a.tid)).slice(0, 6);
    const pt = (c.puntos || {})[k.habitual], its = Object.keys(k.items || {});
    const ov = sheet(`<div class="kok">${kNum(k, 'big')}<span class="tx"><b>${esc(kNombre(k))}</b><small>${esc(c.nombre)}${pt ? ' · habitual: ' + esc(pt.nombre) : ''}</small></span></div>
      <div class="lbl" style="margin-top:14px">Publicaciones</div><div class="card" style="padding:4px 12px">${its.length ? its.map(x => `<div class="kli">${tapaHTML(x)}<span class="tx"><b>${esc(pubNombre(x))}</b><small>${esc(pubSub((S.pubs || {})[x] || {}))}</small></span><b class="num">${k.items[x]}</b></div>`).join('') : '<div class="empty">Sin publicaciones cargadas.</div>'}</div>
      <div class="lbl">Últimos turnos</div>${usos.length ? `<div class="hist">${usos.map(e => { const t = (c.turnos || {})[e.tid] || {}; return `<div><b>${esc(cap(fmtDia(e.fecha)))}</b> · ${esc(((c.puntos || {})[t.punto] || {}).nombre || '')} ${esc(fmtHora(t.desde || ''))}–${esc(fmtHora(t.hasta || ''))}<br>${esc(resumenItems(e.items))} · ${esc(e.porNombre || '')}${e.modo === 'mano' ? ' (elegido a mano)' : ''}</div>`; }).join('')}</div>` : '<p class="hint">Todavía no se usó.</p>'}
      ${conMant(c) ? mantFichaHTML(c, Object.assign({ kid }, k)) : ''}
      <button type="button" class="btn" id="fkEd" style="margin-top:12px">Editar</button><button type="button" class="btn alt" data-cerrar>Cerrar</button>`);
    ov.querySelector('#fkEd').addEventListener('click', () => { ov.remove(); editarCarrito(c, kid); });
    const otraVez = () => setTimeout(() => { if (!document.querySelector('.ov')) fichaCarrito(cid, kid); }, 200);
    ov.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-kest],[data-pest],[data-krev]'); if (!b) return;
      if (b.dataset.krev !== undefined) { ov.remove(); revisarCarrito(S.campanas[cid], kid, otraVez); return; }
      if (b.dataset.pest) { const [id, est] = b.dataset.pest.split('|'); b.disabled = true; if (await cambiarProblema(id, est)) { ov.remove(); otraVez(); } return; }
      const rep = b.dataset.kest === 'rep'; if (rep === (k.estado === 'rep')) return;
      if (!rep) { if (await cambiarEstadoCarrito(c, kid, false)) { ov.remove(); otraVez(); } return; }
      ov.remove();
      const m = sheet(`<h3>¿Qué le pasa al ${esc(kNombre(k).toLowerCase())}?</h3><p class="hint">Los hermanos que lo escaneen van a ver que está en reparación y el motivo.</p><div class="fld"><label for="kMot">Motivo (opcional)</label><input id="kMot" maxlength="120" placeholder="Rueda trasera rota"></div><button type="button" class="btn" id="kMOk">Marcar en reparación</button><button type="button" class="btn alt" data-cerrar>Cancelar</button>`);
      m.querySelector('#kMOk').addEventListener('click', async () => { if (await cambiarEstadoCarrito(c, kid, true, m.querySelector('#kMot').value.trim())) { m.remove(); otraVez(); } });
    });
  }
  // Hoja de etiquetas para imprimir (QR + número + color)
  const QRLIB = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js';
  function cargarQRLib() {
    if (window.qrcode) return Promise.resolve(window.qrcode);
    if (cargarQRLib.p) return cargarQRLib.p;
    cargarQRLib.p = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = QRLIB; sc.onload = () => (window.qrcode ? res(window.qrcode) : rej(new Error('qr'))); sc.onerror = () => { cargarQRLib.p = null; rej(new Error('qr')); }; document.head.appendChild(sc); });
    return cargarQRLib.p;
  }
  async function imprimirEtiquetas(c) {
    const ks = listaCarritos(c); if (!ks.length) return;
    let qr;
    try { qr = await cargarQRLib(); } catch (e) { toast('No se pudo preparar el QR. Revisá la conexión y probá de nuevo.'); return; }
    const base = location.origin + location.pathname;
    const svg = (txt) => { const q = qr(0, 'M'); q.addData(txt); q.make(); return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); };
    const ov = document.createElement('div'); ov.className = 'etq';
    ov.innerHTML = `<div class="etq-bar"><button type="button" class="btn" id="etPr">${I('share')}Imprimir</button><button type="button" class="btn alt" id="etX">Cerrar</button></div>
      <div class="a4"><div class="tit"><b>Carritos · ${esc(c.nombre)}${c.ciudad ? ' (' + esc(c.ciudad) + ')' : ''}</b><span>PPAM Entre Ríos</span></div>
      ${ks.map(k => `<div class="et">${svg(base + '#/k/' + k.cod)}<div><div class="n">${esc(String(k.n))}</div><div class="c"><i style="background:${colorHex(k)}"></i>${esc(cap(k.color || ''))}</div><small>Carrito ${esc(String(k.n))} · ${esc(c.nombre)}<br>Al terminar tu turno: en la app, "Escanear carrito"</small></div></div>`).join('')}</div>`;
    document.body.appendChild(ov); document.body.classList.add('imprimiendo');
    const cerrar = () => { ov.remove(); document.body.classList.remove('imprimiendo'); };
    ov.querySelector('#etX').addEventListener('click', cerrar);
    ov.querySelector('#etPr').addEventListener('click', () => window.print());
    ov.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrar(); });
    modal(ov, ov);
  }
  /* Lista de publicaciones de toda la provincia (Administración) */
  function adminPublicacionesHTML() {
    const ids = Object.keys(S.pubs || {}).sort((a, b) => S.pubs[a].nombre.localeCompare(S.pubs[b].nombre, 'es'));
    return `<div class="sec">Publicaciones (toda la provincia) <button type="button" class="sbtn pri" data-pubnueva>+ Publicación</button></div><p class="note" style="margin:0 4px 8px">La lista se carga una vez para todas las campañas. Cada coordinador pone después cuántas lleva cada carrito.</p>
      <div class="card">${S.pubs === null ? '<div class="empty">Cargando…</div>' : ids.length ? ids.map(id => `<div class="kli">${tapaHTML(id)}<span class="tx"><b>${esc(S.pubs[id].nombre)}</b><small>${esc(pubSub(S.pubs[id]))}</small></span><button type="button" class="sbtn" data-pubed="${esc(id)}">Editar</button></div>`).join('') : '<div class="empty">Todavía no hay publicaciones. Agregá las que se usan en los carritos.</div>'}</div>`;
  }
  function editarPub(idIn) {
    const x = idIn ? S.pubs[idIn] : { nombre: '', tipo: 'Revista', idioma: 'Español', edicion: '' };
    const st = { foto: x.foto || '' };
    const ov = sheet(`<h3>${idIn ? 'Editar publicación' : 'Nueva publicación'}</h3><p class="hint">Vale para todas las campañas de la provincia.</p>
      <div class="pubup"><div class="tapa grande" id="puF"></div><div class="pills" style="flex-direction:column;align-items:flex-start"><label class="sbtn">${I('camera')}<span id="puFL">${st.foto ? 'Cambiar foto' : 'Subir foto'}</span><input type="file" accept="image/*" id="puFile" hidden></label><button type="button" class="sbtn bad${st.foto ? '' : ' hidden'}" id="puFX">Quitar foto</button></div></div>
      <p class="small-hint">Una foto de la tapa de la publicación impresa, sacada por ustedes (no copiada de otro sitio). Se achica sola antes de subirse.</p>
      <div class="fld"><label for="puN">Nombre</label><input id="puN" maxlength="80" value="${esc(x.nombre)}" placeholder="La Atalaya"></div>
      <div class="two"><div class="fld"><label for="puT">Tipo</label><select id="puT">${TIPOS_PUB.map(t => `<option${t === x.tipo ? ' selected' : ''}>${t}</option>`).join('')}</select></div><div class="fld"><label for="puI">Idioma</label><input id="puI" maxlength="30" value="${esc(x.idioma || '')}"></div></div>
      <div class="fld"><label for="puE">Edición (opcional)</label><input id="puE" maxlength="40" value="${esc(x.edicion || '')}" placeholder="N.º 1 de 2026"></div>
      <button type="button" class="btn" id="puOk">Guardar</button>${idIn ? '<button type="button" class="btn alt" id="puDel" style="color:var(--bad)">Borrar de la lista</button>' : ''}<button type="button" class="btn alt" data-cerrar>Cancelar</button>`);
    const q = (s) => ov.querySelector(s);
    const pintarF = () => { q('#puF').style.backgroundImage = st.foto ? `url('${st.foto}')` : ''; q('#puF').classList.toggle('sin', !st.foto); q('#puF').innerHTML = st.foto ? '' : I('libro', 'width:28px;height:28px'); q('#puFL').textContent = st.foto ? 'Cambiar foto' : 'Subir foto'; q('#puFX').classList.toggle('hidden', !st.foto); };
    pintarF();
    q('#puFile').addEventListener('change', async (e) => { const f = e.target.files && e.target.files[0]; if (!f) return; try { st.foto = await achicar(f, 360); pintarF(); } catch (er) { toast('No se pudo leer esa imagen.'); } });
    q('#puFX').addEventListener('click', () => { st.foto = ''; pintarF(); });
    q('#puOk').addEventListener('click', async () => {
      const d = { nombre: q('#puN').value.trim().slice(0, 80), tipo: q('#puT').value, idioma: q('#puI').value.trim().slice(0, 30) };
      if (!d.nombre) { toast('Poné el nombre de la publicación.'); return; }
      const ed = q('#puE').value.trim().slice(0, 40); if (ed) d.edicion = ed;
      if (st.foto) d.foto = st.foto;
      const b = q('#puOk'); b.disabled = true; b.textContent = 'Guardando…';
      try { await S.db.doc('publicaciones/' + (idIn || 'pub' + uidGen())).set(d); await cargarPubs(true); ov.remove(); toast('Publicación guardada'); render(); }
      catch (e) { console.error(e); b.disabled = false; b.textContent = 'Guardar'; toast('No se pudo guardar. Probá de nuevo.'); }
    });
    if (idIn) q('#puDel').addEventListener('click', async () => {
      if (!confirm('¿Borrar esta publicación de la lista? Si algún carrito la tiene, deja de mostrarse ahí.')) return;
      try { await S.db.doc('publicaciones/' + idIn).delete(); await cargarPubs(true); ov.remove(); toast('Publicación borrada'); render(); } catch (e) { toast('No se pudo borrar.'); }
    });
  }

  /* ---------- Mantenimiento de los carritos ---------- */
  const REVISAR = ['Ruedas', 'Frenos', 'Lona y cartel', 'Limpieza', 'Etiquetas QR legibles'];
  const diasDesde = (iso) => iso ? Math.round((parseIso(hoy()) - parseIso(String(iso).slice(0, 10))) / 864e5) : null;
  const probsDe = (cid, kid) => Object.keys(S.coord.prob || {}).map(id => Object.assign({ id }, S.coord.prob[id])).filter(p => p.cid === cid && p.k === kid).sort((a, b) => String(b.at && b.at.toDate ? b.at.toDate().toISOString() : b.at).localeCompare(String(a.at && a.at.toDate ? a.at.toDate().toISOString() : a.at)));
  const fechaP = (ts) => { const d = ts && (ts.toDate ? ts.toDate() : /^\d{4}-\d{2}-\d{2}$/.test(String(ts)) ? parseIso(String(ts)) : new Date(ts)); return d && !isNaN(d) ? `${d.getDate()} ${MES[d.getMonth()].slice(0, 3)}` : ''; };
  function revisionTxt(c, k) {
    const cada = c.revDias || 30, d = diasDesde(k.revisado);
    if (d === null) return { txt: 'Nunca se revisó', toca: true };
    return { txt: `Última: ${fechaP(k.revisado)} · cada ${cada} días`, toca: d >= cada, falta: cada - d, hace: d };
  }
  function mantBadges(c, k) {
    if (!conMant(c)) return '';
    const ps = probsDe(c.id, k.kid).filter(p => p.estado !== 'ok'), nuevos = ps.filter(p => p.estado === 'nuevo').length, rv = revisionTxt(c, k);
    let h = k.estado === 'rep' ? '<span class="est rep">En reparación</span>' : '<span class="est ok">Disponible</span>';
    if (nuevos) h += `<span class="est pr">${nuevos === 1 ? '1 problema nuevo' : nuevos + ' problemas nuevos'}</span>`;
    else if (ps.length) h += `<span class="est pr">${ps.length === 1 ? '1 en arreglo' : ps.length + ' en arreglo'}</span>`;
    if (rv.toca) h += `<span class="est rv">${rv.hace != null ? 'Revisar · hace ' + rv.hace + ' días' : 'Sin revisión'}</span>`;
    return `<span class="ests">${h}</span>`;
  }
  function mantAvisos(c) {
    if (!conMant(c)) return [];
    const ks = listaCarritos(c), av = [];
    ks.forEach(k => { if (k.estado !== 'rep' && probsDe(c.id, k.kid).some(p => p.estado === 'nuevo' && p.noUsar)) av.push({ t: `Pidieron que no se use el ${kNombre(k).toLowerCase()}`, k: k.kid }); });
    ks.filter(k => k.estado === 'rep' && k.habitual && (c.puntos || {})[k.habitual]).forEach(k => {
      if (!ks.some(o => o.kid !== k.kid && o.habitual === k.habitual && o.estado !== 'rep')) av.push({ t: `${c.puntos[k.habitual].nombre} se queda sin carrito: el ${kNombre(k).toLowerCase()} está en reparación. Asigná otro a ese punto o avisá a los hermanos.` });
    });
    return av;
  }
  async function cambiarEstadoCarrito(c, kid, rep, motivo) {
    const k = c.carritos[kid], upd = { ['carritos.' + kid + '.estado']: rep ? 'rep' : 'ok' };
    upd['carritos.' + kid + '.motivo'] = rep && motivo ? motivo.slice(0, 120) : S.del();
    try { await S.db.doc('campanas/' + c.id).update(upd); auditar(c.id, rep ? 'carrito_rep' : 'carrito_ok', (rep ? 'marcó en reparación el ' : 'marcó como disponible el ') + kNombre(k).toLowerCase() + (rep && motivo ? ': ' + motivo.slice(0, 120) : '')); toast(rep ? 'Marcado en reparación' : 'Carrito disponible'); return true; }
    catch (e) { console.error(e); toast('No se pudo guardar.'); return false; }
  }
  async function cambiarProblema(id, estado) {
    try { await S.db.doc('problemas/' + id).update({ estado, cambio: { por: S.user.email.toLowerCase(), at: new Date().toISOString() } }); return true; }
    catch (e) { console.error(e); toast('No se pudo guardar.'); return false; }
  }
  function mantFichaHTML(c, k) {
    const ps = probsDe(c.id, k.kid), abiertos = ps.filter(p => p.estado !== 'ok'), rv = revisionTxt(c, k);
    let h = `<div class="seg3" role="group" aria-label="Estado del carrito"><button type="button" data-kest="ok" class="${k.estado === 'rep' ? '' : 'on'}" aria-pressed="${k.estado === 'rep' ? 'false' : 'true'}">Disponible</button><button type="button" data-kest="rep" class="${k.estado === 'rep' ? 'on' : ''}" aria-pressed="${k.estado === 'rep' ? 'true' : 'false'}">En reparación</button></div>`;
    if (k.estado === 'rep' && k.motivo) h += `<p class="hint" style="margin:-6px 0 10px">${esc(k.motivo)}</p>`;
    h += '<div class="lbl">Problemas</div>' + (abiertos.length ? abiertos.map(p => `<div class="pb">${p.foto ? `<span class="ph" style="background-image:url('${p.foto}')" role="img" aria-label="Foto del problema"></span>` : ''}<div class="tx"><b>${esc(p.tipo)} · <span class="${p.estado === 'nuevo' ? 'pnu' : 'par'}">${p.estado === 'nuevo' ? 'Nuevo' : 'En arreglo'}</span></b>${p.nota ? `<small>"${esc(p.nota)}"</small>` : ''}${p.noUsar ? '<small class="pnu">Pidió que no se use</small>' : ''}<small>${esc(p.porNombre || '')} · ${esc(fechaP(p.at))}</small></div><div class="acts">${p.estado === 'nuevo' ? `<button type="button" class="sbtn" data-pest="${esc(p.id)}|arreglo">En arreglo</button>` : ''}<button type="button" class="sbtn pri" data-pest="${esc(p.id)}|ok">Arreglado</button></div></div>`).join('') : '<p class="hint">Sin problemas pendientes.</p>');
    h += `<div class="lbl">Revisión</div><div class="rv"><span class="tx"><b>${esc(rv.txt)}</b>${rv.hace != null ? `<small>${rv.toca ? 'Ya le toca' : 'Le toca en ' + rv.falta + (rv.falta === 1 ? ' día' : ' días')}</small>` : ''}</span><button type="button" class="sbtn" data-krev>Revisar ahora</button></div>`;
    const hist = [];
    ps.forEach(p => { hist.push([p.at && p.at.toDate ? p.at.toDate().toISOString() : String(p.at || ''), `<b>${esc(fechaP(p.at))}</b> · ${esc(p.porNombre || '')} informó: ${esc(p.tipo.toLowerCase())}`]); if (p.estado === 'ok' && p.cambio) hist.push([String(p.cambio.at || ''), `<b>${esc(fechaP(p.cambio.at))}</b> · Arreglado: ${esc(p.tipo.toLowerCase())}`]); });
    (k.revs || []).forEach(r => hist.push([String(r.f || ''), `<b>${esc(fechaP(r.f))}</b> · Revisión${r.mal && r.mal.length ? ' (a arreglar: ' + esc(r.mal.join(', ').toLowerCase()) + ')' : ' completa'}${r.por ? ' · ' + esc(r.por) : ''}`]));
    hist.sort((a, b) => b[0].localeCompare(a[0]));
    if (hist.length) h += `<div class="lbl">Historial</div><div class="hist">${hist.slice(0, 8).map(x => `<div>${x[1]}</div>`).join('')}</div>`;
    return h;
  }
  function revisarCarrito(c, kid, listo) {
    const k = c.carritos[kid];
    const ov = sheet(`<h3>Revisión del ${esc(kNombre(k).toLowerCase())}</h3><p class="hint">Tildá lo que está bien. Lo que no, queda como problema para arreglar.</p>
      <div class="ckl">${REVISAR.map((t, i) => `<label><input type="checkbox" data-rv="${i}" checked> <span>${esc(t)}</span></label>`).join('')}</div>
      <div class="fld" style="margin-top:8px"><label for="rvN">Nota (opcional)</label><textarea id="rvN" rows="2" maxlength="300"></textarea></div>
      <button type="button" class="btn" id="rvOk">Guardar revisión</button><button type="button" class="btn alt" data-cerrar>Cancelar</button>`);
    ov.querySelector('#rvOk').addEventListener('click', async () => {
      const mal = [...ov.querySelectorAll('[data-rv]')].filter(x => !x.checked).map(x => REVISAR[+x.dataset.rv]), nota = ov.querySelector('#rvN').value.trim().slice(0, 300);
      const r = { f: new Date().toISOString(), por: (S.user.displayName || S.user.email || '').slice(0, 60) }; if (mal.length) r.mal = mal; if (nota) r.nota = nota;
      const revs = [r, ...(k.revs || [])].slice(0, 10), b = S.db.batch();
      b.update(S.db.doc('campanas/' + c.id), { ['carritos.' + kid + '.revisado']: hoy(), ['carritos.' + kid + '.revs']: revs });
      if (mal.length) b.set(S.db.collection('problemas').doc(Date.now().toString(36) + Math.random().toString(36).slice(2, 8)), Object.assign({ cid: c.id, k: kid, tipo: mal.join(', ').slice(0, 80), por: S.yo, porNombre: ((S.user.displayName || S.user.email || '') + ' (revisión)').slice(0, 80), at: S.ahora(), estado: 'nuevo' }, nota ? { nota } : {}));
      const bt = ov.querySelector('#rvOk'); bt.disabled = true; bt.textContent = 'Guardando…';
      try { await b.commit(); auditar(c.id, 'reviso_carrito', 'revisó el ' + kNombre(k).toLowerCase() + (mal.length ? ' (a arreglar: ' + mal.join(', ').toLowerCase() + ')' : ' (todo bien)')); ov.remove(); toast('Revisión guardada'); if (listo) listo(); }
      catch (e) { console.error(e); bt.disabled = false; bt.textContent = 'Guardar revisión'; toast('No se pudo guardar.'); }
    });
  }
  /* ---------- Informes (v62): cobertura, participación y publicaciones. Solo cantidades, nunca nombres de hermanos ---------- */
  const dowOf = (s) => parseIso(s).getDay();
  const nowMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
  const termino = (fecha, hasta) => fecha < hoy() || (fecha === hoy() && minutos(hasta) <= nowMin());
  const lunesDe = (iso) => { const d = parseIso(iso); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return isoOf(d); };
  const pctOf = (x, y) => y ? Math.round(x * 100 / y) : 0;
  const horasTxt = (h) => (h > 0 && h < 10 && h % 1 ? h.toFixed(1).replace('.', ',') : Math.round(h).toLocaleString('es-AR')) + ' h';
  const nTxt = (n) => Number(n || 0).toLocaleString('es-AR');
  const diaCorto = (iso) => { const d = parseIso(iso); return `${d.getDate()} ${MES[d.getMonth()].slice(0, 3)}`; };
  const fechaDe = (x) => { const d = x && (x.toDate ? x.toDate() : new Date(x)); return d && !isNaN(d) ? isoOf(d) : ''; };
  function periodoInf(k, c) {
    const h0 = hoy();
    if (k === 'semana') { const a = lunesDe(h0); return [a, addDays(a, 6)]; }
    if (k === 'mes') { const a = h0.slice(0, 8) + '01', x = parseIso(a); x.setMonth(x.getMonth() + 1); x.setDate(0); return [a, isoOf(x)]; }
    if (k === 'anio') return [h0.slice(0, 4) + '-01-01', h0.slice(0, 4) + '-12-31'];
    if (k === 'anioant') { const y = +h0.slice(0, 4) - 1; return [y + '-01-01', y + '-12-31']; }
    return [(c && c.desde) || h0, (c && c.hasta) || h0];
  }
  const periodoTxt = (a, b) => a === b ? cap(fmtDia(a)) : `del ${diaCorto(a)} al ${diaCorto(b)} de ${b.slice(0, 4)}`;
  // Una campaña en el período [a, b]. Cobertura y horas: solo los turnos que ya terminaron.
  function calcInforme(c, peds, ents, a, b) {
    const R = { turnos: 0, lug: 0, cub: 0, sem: {}, mes: {}, fr: {}, uids: new Set(), horas: 0, cong: {}, conf: 0, manual: 0, sinConf: 0, rech: 0, pubs: {}, pubsPto: {}, pubsTot: 0 };
    if (!c || !c.desde || !c.hasta) return R;
    const ini = c.desde > a ? c.desde : a, fin = c.hasta < b ? c.hasta : b;
    if (ini > fin) return R;
    const enP = (f) => f && f >= ini && f <= fin;
    const confDe = {};
    peds.forEach(p => { if (p.estado === 'confirmado' && enP(p.fecha)) (confDe[p.fecha + '|' + p.tid] = confDe[p.fecha + '|' + p.tid] || new Set()).add(p.uid); });
    const tope = fin < hoy() ? fin : hoy();
    for (let d = ini; d <= tope; d = addDays(d, 1)) {
      turnosDelDia(c, d).forEach(t => {
        if (!termino(d, t.hasta)) return;
        const n = cupoDe(c, t), k = (confDe[d + '|' + t.id] || new Set()).size, cub = Math.min(n, k);
        R.turnos++; R.lug += n; R.cub += cub;
        const s = R.sem[lunesDe(d)] = R.sem[lunesDe(d)] || { lug: 0, cub: 0 }; s.lug += n; s.cub += cub;
        const m = R.mes[d.slice(0, 7)] = R.mes[d.slice(0, 7)] || { lug: 0, cub: 0 }; m.lug += n; m.cub += cub;
        const fk = t.punto + '|' + dowOf(d) + '|' + t.desde + '|' + t.hasta;
        const f = R.fr[fk] = R.fr[fk] || { punto: t.punto, w: dowOf(d), desde: t.desde, hasta: t.hasta, veces: 0, llenas: 0 };
        f.veces++; if (k >= n) f.llenas++;
      });
    }
    peds.forEach(p => {
      if (!enP(p.fecha)) return;
      if (p.estado === 'confirmado') {
        R.conf++; if (p.manual) R.manual++;
        const tt = (c.turnos || {})[p.tid] || {}, desde = p.desde || tt.desde, hasta = p.hasta || tt.hasta;
        if (hasta && termino(p.fecha, hasta)) {
          const h = Math.max(0, minutos(hasta) - minutos(desde)) / 60, cg = congCorta(p.congregacion) || 'Sin congregación';
          R.uids.add(p.uid); R.horas += h;
          const g = R.cong[cg] = R.cong[cg] || { uids: new Set(), horas: 0 }; g.uids.add(p.uid); g.horas += h;
        }
      } else if (p.estado === 'pendiente' && termino(p.fecha, p.hasta || ((c.turnos || {})[p.tid] || {}).hasta)) R.sinConf++;
      else if (p.estado === 'rechazado') R.rech++;
    });
    ents.forEach(e => {
      if (!enP(e.fecha)) return;
      const pto = ((c.turnos || {})[e.tid] || {}).punto;
      Object.keys(e.items || {}).forEach(x => { const n = Math.max(0, +e.items[x] || 0); R.pubs[x] = (R.pubs[x] || 0) + n; R.pubsTot += n; if (pto) R.pubsPto[pto] = (R.pubsPto[pto] || 0) + n; });
    });
    return R;
  }
  const barra = (p, oro) => `<span class="inf-bar" aria-hidden="true"><i${oro ? ' class="g"' : ''} style="width:${Math.max(0, Math.min(100, p))}%"></i></span>`;
  const fila = (izq, der, extra) => `<div class="inf-r"><span class="l">${izq}</span>${extra || ''}${der}</div>`;
  const kpisHTML = (ks) => `<div class="kpis inf-k">${ks.map(([v, l], i) => `<div class="kpi${i === 0 ? ' hl' : ''}"><b class="num">${v}</b><span>${l}</span></div>`).join('')}</div>`;
  function congFilas(cong, max) {
    const l = Object.keys(cong).map(k => ({ k, n: cong[k].uids.size, h: cong[k].horas })).sort((x, y) => y.h - x.h || x.k.localeCompare(y.k));
    const top = l.slice(0, max), resto = l.slice(max);
    if (resto.length) top.push({ k: `Otras (${resto.length})`, n: resto.reduce((s, x) => s + x.n, 0), h: resto.reduce((s, x) => s + x.h, 0) });
    return top;
  }
  function pubFilas(R, max) {
    const l = Object.keys(R.pubs).map(x => ({ k: pubNombre(x), n: R.pubs[x] })).sort((x, y) => y.n - x.n);
    const top = l.slice(0, max), resto = l.slice(max);
    if (resto.length) top.push({ k: `Otras (${resto.length})`, n: resto.reduce((s, x) => s + x.n, 0) });
    return top;
  }
  // Informe de una campaña: datos de cálculo listos para pantalla, WhatsApp y PDF
  function infCampana(c) {
    const k = S.coord.infP || 'toda', [a, b] = periodoInf(k, c);
    const R = calcInforme(c, Object.values(S.coord.pedidos || {}), Object.values(S.coord.ent || {}), a, b);
    const ini = c.desde > a ? c.desde : a, fin = c.hasta < b ? c.hasta : b;
    const canc = Object.values(S.coord.aud || {}).filter(x => x.tipo === 'cancelo' && x.cid === c.id).filter(x => { const f = fechaDe(x.at); return f && f >= ini && f <= fin; }).length;
    const probs = Object.values(S.coord.prob || {}).filter(x => { const f = fechaDe(x.at); return f && f >= ini && f <= fin; });
    const fr = Object.values(R.fr).filter(f => f.veces >= 2);
    const pn = (f) => `${((c.puntos || {})[f.punto] || {}).nombre || 'Punto'} · ${DOW[f.w].toLowerCase()} ${fmtHora(f.desde)} a ${fmtHora(f.hasta)}`;
    const dificiles = fr.filter(f => f.llenas / f.veces < 0.67).sort((x, y) => x.llenas / x.veces - y.llenas / y.veces || y.veces - x.veces).slice(0, 4).map(f => ({ t: pn(f), s: `Completo ${f.llenas} de ${f.veces} veces`, p: pctOf(f.llenas, f.veces) }));
    const llenos = fr.filter(f => f.llenas === f.veces).sort((x, y) => y.veces - x.veces).slice(0, 3).map(pn);
    const sem = Object.keys(R.sem).sort().map(s => ({ t: `Semana del ${diaCorto(s)}`, p: pctOf(R.sem[s].cub, R.sem[s].lug) }));
    const ptos = Object.keys(R.pubsPto).map(p => ({ k: ((c.puntos || {})[p] || {}).nombre || 'Punto', n: R.pubsPto[p] })).sort((x, y) => y.n - x.n);
    return { k, a: ini, b: fin, R, canc, probs, dificiles, llenos, sem, ptos, cong: congFilas(R.cong, 5), pubs: pubFilas(R, 6), rep: Object.values(c.carritos || {}).filter(x => x.estado === 'rep').length };
  }
  function coordInforme(c) {
    const I0 = infCampana(c), R = I0.R;
    const seg = [['toda', 'Toda la campaña'], ['mes', 'Este mes'], ['semana', 'Esta semana']];
    let h = `<div class="seg2 infp" role="group" aria-label="Período">${seg.map(([x, l]) => `<button type="button" data-infp="${x}" class="${I0.k === x ? 'on' : ''}" aria-pressed="${I0.k === x}">${l}</button>`).join('')}</div>`;
    if (!R.turnos) return h + `<div class="card"><div class="empty">${c.desde > hoy() ? 'La campaña todavía no empezó. El informe se arma con los turnos que ya pasaron.' : I0.a > I0.b ? 'La campaña no tiene días en este período.' : 'En este período todavía no terminó ningún turno.'}</div></div>`;
    h += kpisHTML([[pctOf(R.cub, R.lug) + '%', 'lugares cubiertos'], [nTxt(R.uids.size), R.uids.size === 1 ? 'hermano participó' : 'hermanos participaron'], [horasTxt(R.horas), 'de predicación']]);
    h += '<p class="inf-nota">Cuenta los turnos que ya pasaron. Las horas salen de los turnos confirmados: la app no registra si cada hermano fue.</p>';
    if (I0.sem.length > 1) h += '<div class="sec">Cobertura por semana</div><div class="card inf-c">' + I0.sem.map(s => fila(s.t, `<b class="n">${s.p}%</b>`, barra(s.p))).join('') + '</div>';
    if (I0.dificiles.length || I0.llenos.length) {
      h += '<div class="sec">Horarios que cuesta cubrir</div><div class="card inf-c">';
      h += I0.dificiles.length ? I0.dificiles.map(d => fila(`<b>${esc(d.t)}</b><small>${d.s}</small>`, '', barra(d.p, true))).join('') : '<p class="inf-p">Ningún horario quedó corto más de una vez.</p>';
      if (I0.llenos.length) h += `<p class="inf-p">Siempre completos: ${I0.llenos.map(esc).join(' · ')}.</p>`;
      h += '</div>';
    }
    if (I0.cong.length) h += '<div class="sec">Participación por congregación</div><div class="card inf-c">' + I0.cong.map(g => fila(esc(g.k), `<b class="n">${horasTxt(g.h)}</b>`, `<span class="s">${g.n} ${g.n === 1 ? 'hermano' : 'hermanos'}</span>`)).join('') + '</div>';
    h += `<div class="sec">Pedidos</div><div class="card inf-c inf-g4"><div><b class="num">${nTxt(R.conf)}</b><span>confirmados</span></div><div><b class="num">${nTxt(R.manual)}</b><span>anotados por un coordinador</span></div><div><b class="num">${nTxt(I0.canc)}</b><span>cancelados por el hermano</span></div><div><b class="num">${nTxt(R.sinConf)}</b><span>quedaron sin confirmar</span></div></div>`;
    if (R.pubsTot) {
      const mx = I0.pubs.length ? I0.pubs[0].n : 1;
      h += `<div class="sec">Publicaciones dejadas · ${nTxt(R.pubsTot)}</div><div class="card inf-c">` + I0.pubs.map(p => fila(esc(p.k), `<b class="n">${nTxt(p.n)}</b>`, barra(pctOf(p.n, mx)))).join('');
      if (I0.ptos.length > 1) h += `<p class="inf-p">Por punto: ${I0.ptos.map(p => `${esc(p.k)} ${nTxt(p.n)}`).join(' · ')}.</p>`;
      h += '</div>';
    }
    if (conMant(c)) {
      const res = I0.probs.filter(x => x.estado === 'resuelto').length;
      h += `<div class="sec">Carritos</div><div class="card inf-c"><p class="inf-p" style="margin:0"><b>${I0.probs.length === 1 ? '1 problema informado' : I0.probs.length + ' problemas informados'}</b>${I0.probs.length ? ` · ${res === 1 ? '1 resuelto' : res + ' resueltos'}` : ''}${I0.rep ? `<br>${I0.rep === 1 ? '1 carrito' : I0.rep + ' carritos'} en reparación ahora` : ''}</p></div>`;
    }
    h += `<div class="inf-acts"><button type="button" class="btn" data-infwa>${I('chat')}WhatsApp</button><button type="button" class="btn alt" data-infpdf>${I('down')}PDF</button></div><p class="inf-nota" style="margin-top:8px">Para mandar al comité de servicio. El informe no lleva nombres ni celulares.</p>`;
    return h;
  }
  function textoInforme(c) {
    const I0 = infCampana(c), R = I0.R;
    if (!R.turnos) return '';
    let t = `*Informe PPAM · ${c.nombre}*${c.ciudad ? ' (' + c.ciudad + ')' : ''}\n${cap(periodoTxt(I0.a, I0.b))}\n\n`;
    t += `Lugares cubiertos: ${pctOf(R.cub, R.lug)}%\nHermanos que participaron: ${R.uids.size}\nHoras de predicación: ${horasTxt(R.horas)}\n`;
    if (I0.cong.length) t += '\n*Por congregación*\n' + I0.cong.map(g => `${g.k}: ${horasTxt(g.h)} (${g.n} ${g.n === 1 ? 'hermano' : 'hermanos'})`).join('\n') + '\n';
    if (I0.dificiles.length) t += '\n*Horarios que cuesta cubrir*\n' + I0.dificiles.map(d => `${d.t}: ${d.s.toLowerCase()}`).join('\n') + '\n';
    t += `\n*Pedidos*\nConfirmados: ${R.conf} · Anotados por un coordinador: ${R.manual} · Cancelados: ${I0.canc} · Sin confirmar: ${R.sinConf}\n`;
    if (R.pubsTot) t += `\n*Publicaciones dejadas: ${R.pubsTot}*\n` + I0.pubs.map(p => `${p.k}: ${p.n}`).join('\n') + '\n';
    return t + '\n_Cuenta los turnos que ya pasaron. Sin nombres de hermanos._';
  }
  // Ventana para imprimir o guardar como PDF (la misma forma para los dos informes)
  function imprimirInforme(titulo, sub, kpis, secs) {
    const w = window.open('', '_blank');
    if (!w) { toast('El navegador bloqueó la ventana para imprimir. Permitila y probá de nuevo.'); return; }
    const tabla = (s) => `<h2>${esc(s.t)}</h2><table>${s.cab ? `<thead><tr>${s.cab.map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead>` : ''}<tbody>${s.filas.map(r => `<tr>${r.map(x => `<td>${esc(String(x))}</td>`).join('')}</tr>`).join('')}</tbody></table>${s.nota ? `<p class="n">${esc(s.nota)}</p>` : ''}`;
    w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>body{font:13px/1.4 system-ui,sans-serif;color:#1d2622;margin:24px}h1{font-size:19px;margin:0 0 2px;color:#12433F}.sub{color:#5F6A74;margin:0 0 14px}.k{display:flex;gap:10px;margin:0 0 6px}.k div{flex:1;border:1px solid #ccc;border-radius:8px;padding:8px 10px}.k b{display:block;font-size:18px;color:#12433F}h2{font-size:14px;margin:18px 0 6px;color:#12433F}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ccc;padding:5px 7px;text-align:left}th{background:#f1f4f3}td:not(:first-child),th:not(:first-child){text-align:right}.n{color:#5F6A74;font-size:12px;margin:6px 0 0}.pie{color:#5F6A74;font-size:11px;margin-top:22px}</style></head><body><h1>${esc(titulo)}</h1><p class="sub">${esc(sub)}</p><div class="k">${kpis.map(([v, l]) => `<div><b>${esc(String(v))}</b>${esc(l)}</div>`).join('')}</div>${secs.filter(s => s.filas.length).map(tabla).join('')}<p class="pie">PPAM Entre Ríos · generado el ${esc(fmtDia(hoy()))}. Cuenta los turnos que ya pasaron; las horas salen de los turnos confirmados. Sin nombres de hermanos.</p></body></html>`);
    w.document.close(); w.focus(); setTimeout(() => { try { w.print(); } catch (e) { /* nada */ } }, 300);
  }
  function pdfInforme(c) {
    const I0 = infCampana(c), R = I0.R;
    imprimirInforme(`Informe PPAM · ${c.nombre}`, `${c.ciudad ? c.ciudad + ' · ' : ''}${periodoTxt(I0.a, I0.b)}`,
      [[pctOf(R.cub, R.lug) + '%', 'lugares cubiertos'], [R.uids.size, 'hermanos participaron'], [horasTxt(R.horas), 'de predicación']],
      [{ t: 'Cobertura por semana', cab: ['Semana', 'Cubierto'], filas: I0.sem.map(s => [s.t, s.p + '%']) },
        { t: 'Horarios que cuesta cubrir', cab: ['Horario', 'Completo'], filas: I0.dificiles.map(d => [d.t, d.s.replace('Completo ', '')]), nota: I0.llenos.length ? 'Siempre completos: ' + I0.llenos.join(' · ') : '' },
        { t: 'Participación por congregación', cab: ['Congregación', 'Hermanos', 'Horas'], filas: I0.cong.map(g => [g.k, g.n, horasTxt(g.h)]) },
        { t: 'Pedidos', filas: [['Confirmados', R.conf], ['Anotados por un coordinador', R.manual], ['Cancelados por el hermano', I0.canc], ['Quedaron sin confirmar', R.sinConf]] },
        { t: 'Publicaciones dejadas · ' + R.pubsTot, cab: ['Publicación', 'Cantidad'], filas: R.pubsTot ? I0.pubs.map(p => [p.k, p.n]) : [], nota: I0.ptos.length > 1 ? 'Por punto: ' + I0.ptos.map(p => p.k + ' ' + p.n).join(' · ') : '' }]);
  }
  function bindInforme(c) {
    app0().querySelectorAll('[data-infp]').forEach(b => b.addEventListener('click', () => { S.coord.infP = b.dataset.infp; renderCoord(); }));
    const wa = app0().querySelector('[data-infwa]'); if (wa) wa.addEventListener('click', () => { const t = textoInforme(c); if (t) compartir(t); });
    const pdf = app0().querySelector('[data-infpdf]'); if (pdf) pdf.addEventListener('click', () => pdfInforme(c));
  }

  /* Informe de la PPAM (administración): todas las campañas del período. Se calcula al abrirlo, no en vivo. */
  async function datosInf(cid) {
    S.infCache = S.infCache || {};
    const x = S.infCache[cid]; if (x && Date.now() - x.t < 10 * 60e3) return x;
    const [qp, qe] = await Promise.all([S.db.collection('pedidos').where('cid', '==', cid).get(), S.db.collection('entregas').where('cid', '==', cid).get().catch(() => null)]);
    const peds = [], ents = []; qp.forEach(d => peds.push(d.data())); if (qe) qe.forEach(d => ents.push(d.data()));
    return (S.infCache[cid] = { t: Date.now(), peds, ents });
  }
  function infPPAM(datos, a, b) {
    const filas = [], uids = new Set(), cong = {}, ciu = {}, mes = {};
    let lug = 0, cub = 0, horas = 0, pubs = 0;
    datos.forEach(({ c, d }) => {
      const R = calcInforme(c, d.peds, d.ents, a, b); if (!R.turnos) return;
      filas.push({ c, R });
      R.uids.forEach(u => uids.add(u)); lug += R.lug; cub += R.cub; horas += R.horas; pubs += R.pubsTot;
      Object.keys(R.cong).forEach(k => { const g = cong[k] = cong[k] || { uids: new Set(), horas: 0 }; R.cong[k].uids.forEach(u => g.uids.add(u)); g.horas += R.cong[k].horas; });
      const ck = c.ciudad || 'Sin ciudad', z = ciu[ck] = ciu[ck] || { camps: 0, uids: new Set(), horas: 0 }; z.camps++; R.uids.forEach(u => z.uids.add(u)); z.horas += R.horas;
      Object.keys(R.mes).forEach(m => { const x = mes[m] = mes[m] || { lug: 0, cub: 0 }; x.lug += R.mes[m].lug; x.cub += R.mes[m].cub; });
    });
    filas.sort((x, y) => String(x.c.desde).localeCompare(String(y.c.desde)));
    const conH = new Set(Object.keys(cong).filter(k => cong[k].horas > 0));
    const sinPart = [...new Set((S.publico.congregaciones || []).map(congCorta))].filter(k => k && !conH.has(k)).sort((x, y) => x.localeCompare(y));
    return { filas, uids, cong, ciu, mes, lug, cub, horas, pubs, conH, sinPart };
  }
  async function abrirInformePPAM() {
    S.infG = S.infG || { k: 'anio', a: '', b: '' };
    const ov = sheet('<div class="inf-body"><div class="empty">Cargando…</div></div>'); ov.classList.add('infov');
    let G = null, rango = null, n = 0;
    const pinta = async () => {
      const yo = ++n, st = S.infG, body = ov.querySelector('.inf-body'); if (!body) return;
      let [a, b] = st.k === 'elegir' ? [st.a || hoy().slice(0, 8) + '01', st.b || hoy()] : periodoInf(st.k);
      if (a > b) [a, b] = [b, a];
      const seg = [['mes', 'Este mes'], ['anio', 'Este año'], ['anioant', 'Año pasado'], ['elegir', 'Elegir fechas']];
      let h = `<h3>Informe de la PPAM</h3><p class="hint">Todas las campañas de Entre Ríos · ${esc(periodoTxt(a, b))}</p><div class="seg2 infp" role="group" aria-label="Período">${seg.map(([x, l]) => `<button type="button" data-infg="${x}" class="${st.k === x ? 'on' : ''}" aria-pressed="${st.k === x}">${l}</button>`).join('')}</div>`;
      if (st.k === 'elegir') h += `<div class="two"><div class="fld"><label for="infA">Desde</label><input type="date" id="infA" value="${esc(a)}"></div><div class="fld"><label for="infB">Hasta</label><input type="date" id="infB" value="${esc(b)}"></div></div>`;
      const cs = Object.values(S.campanas).filter(c => c.desde && c.hasta && c.desde <= b && c.hasta >= a && Object.keys(c.turnos || {}).length);
      if (!cs.length) { body.innerHTML = h + '<div class="card"><div class="empty">No hay campañas con turnos en este período.</div></div><button type="button" class="btn alt" data-cerrar>Cerrar</button>'; return; }
      body.innerHTML = h + '<div class="empty">Calculando…</div>';
      let datos;
      try { datos = await Promise.all(cs.map(async c => ({ c, d: await datosInf(c.id) }))); }
      catch (e) { if (yo !== n) return; console.error(e); registrarError('aviso', 'Informe PPAM: ' + String(e.code || e.message || e)); body.innerHTML = h + `<div class="empty">No se pudo armar el informe. Revisá la conexión y probá de nuevo.</div><button type="button" class="btn alt" data-cerrar>Cerrar</button>`; return; }
      if (yo !== n || !document.body.contains(ov)) return;
      G = infPPAM(datos, a, b); rango = [a, b];
      if (!G.filas.length) { body.innerHTML = h + '<div class="card"><div class="empty">En este período todavía no terminó ningún turno.</div></div><button type="button" class="btn alt" data-cerrar>Cerrar</button>'; return; }
      h += kpisHTML([[G.filas.length, G.filas.length === 1 ? 'campaña' : 'campañas'], [nTxt(G.uids.size), 'hermanos participaron'], [horasTxt(G.horas), 'de predicación']]);
      h += kpisHTML([[pctOf(G.cub, G.lug) + '%', 'lugares cubiertos'], [nTxt(G.pubs), 'publicaciones dejadas'], [G.conH.size, G.conH.size === 1 ? 'congregación' : 'congregaciones']]).replace('kpi hl', 'kpi');
      h += '<p class="inf-nota">Cuenta los turnos que ya pasaron. Las horas salen de los turnos confirmados. Solo números: sin nombres de hermanos.</p>';
      const ms = Object.keys(G.mes).sort();
      if (ms.length > 1) h += `<div class="sec">Cobertura mes a mes</div><div class="card inf-c"><div class="inf-cols">${ms.map(m => { const p = pctOf(G.mes[m].cub, G.mes[m].lug); return `<div class="col"><b class="num">${p}%</b><i style="height:${Math.max(4, Math.round(p * 0.9))}px"></i><span>${MES[+m.slice(5, 7) - 1].slice(0, 3)}</span></div>`; }).join('')}</div></div>`;
      h += '<div class="sec">Campañas</div><div class="card inf-c">' + G.filas.map(({ c, R }) => { const p = pctOf(R.cub, R.lug); return `<div class="inf-r inf-camp"><span class="l"><b>${esc(c.nombre)}</b><small>${esc([c.ciudad, campRango(c)].filter(Boolean).join(' · '))}</small></span>${barra(p, p < 70)}<b class="n">${p}%</b><small class="inf-sub">${R.uids.size} ${R.uids.size === 1 ? 'hermano' : 'hermanos'} · ${horasTxt(R.horas)}${R.pubsTot ? ' · ' + nTxt(R.pubsTot) + ' publicaciones' : ''}</small></div>`; }).join('') + '</div>';
      const cius = Object.keys(G.ciu).sort((x, y) => G.ciu[y].horas - G.ciu[x].horas);
      if (cius.length > 1) h += '<div class="sec">Por ciudad</div><div class="card inf-c">' + cius.map(k => { const z = G.ciu[k]; return fila(esc(k), `<b class="n">${horasTxt(z.horas)}</b>`, `<span class="s">${z.camps} ${z.camps === 1 ? 'campaña' : 'campañas'} · ${z.uids.size} ${z.uids.size === 1 ? 'hermano' : 'hermanos'}</span>`); }).join('') + '</div>';
      const cg = congFilas(G.cong, 99);
      h += '<div class="sec">Por congregación</div><div class="card inf-c">' + cg.map(g => fila(esc(g.k), `<b class="n">${horasTxt(g.h)}</b>`, `<span class="s">${g.n} ${g.n === 1 ? 'hermano' : 'hermanos'}</span>`)).join('');
      if (G.sinPart.length) h += `<details class="inf-det"><summary>Sin participación en este período: <b>${G.sinPart.length}</b></summary><p class="inf-p">${G.sinPart.map(esc).join(' · ')}</p></details>`;
      h += `</div><div class="inf-acts"><button type="button" class="btn" data-infgpdf>${I('down')}Descargar PDF</button></div><button type="button" class="btn alt" data-cerrar style="margin-top:8px">Cerrar</button>`;
      body.innerHTML = h;
    };
    ov.addEventListener('click', (e) => {
      const bt = e.target.closest('[data-infg],[data-infgpdf]'); if (!bt) return;
      e.stopPropagation();
      if (bt.dataset.infg) { S.infG.k = bt.dataset.infg; pinta(); return; }
      if (G && rango) { const [a, b] = rango; imprimirInforme('Informe de la PPAM Entre Ríos', periodoTxt(a, b),
        [[G.filas.length, G.filas.length === 1 ? 'campaña' : 'campañas'], [G.uids.size, 'hermanos participaron'], [horasTxt(G.horas), 'de predicación'], [pctOf(G.cub, G.lug) + '%', 'lugares cubiertos'], [G.pubs, 'publicaciones dejadas']],
        [{ t: 'Cobertura mes a mes', cab: ['Mes', 'Cubierto'], filas: Object.keys(G.mes).sort().map(m => [cap(MES[+m.slice(5, 7) - 1]) + ' ' + m.slice(0, 4), pctOf(G.mes[m].cub, G.mes[m].lug) + '%']) },
          { t: 'Campañas', cab: ['Campaña', 'Ciudad', 'Cubierto', 'Hermanos', 'Horas', 'Publicaciones'], filas: G.filas.map(({ c, R }) => [c.nombre, c.ciudad || '', pctOf(R.cub, R.lug) + '%', R.uids.size, horasTxt(R.horas), R.pubsTot]) },
          { t: 'Por ciudad', cab: ['Ciudad', 'Campañas', 'Hermanos', 'Horas'], filas: Object.keys(G.ciu).map(k => [k, G.ciu[k].camps, G.ciu[k].uids.size, horasTxt(G.ciu[k].horas)]) },
          { t: 'Por congregación', cab: ['Congregación', 'Hermanos', 'Horas'], filas: congFilas(G.cong, 99).map(g => [g.k, g.n, horasTxt(g.h)]), nota: G.sinPart.length ? 'Sin participación en este período: ' + G.sinPart.join(' · ') : '' }]); }
    });
    ov.addEventListener('change', (e) => { if (e.target.id === 'infA' || e.target.id === 'infB') { S.infG.a = (ov.querySelector('#infA') || {}).value || ''; S.infG.b = (ov.querySelector('#infB') || {}).value || ''; if (S.infG.a && S.infG.b) pinta(); } });
    pinta();
  }
  return { mandarAcceso, abrirInformePPAM, editarDeposito, menuPersona, listaCompleta, fichaCarrito, renderHermanos, renderCoord, renderAdmin, renderSoporte, anotarHermano, restaurar, abrirHistorialGeneral, cambiarEstado, textoVoluntarios, textoDia, copiarHorarios, editarPunto, editarTurno, nuevaCampana, editarCoordinadores, cambiarReporte, abrirBuscadorCoord };
};
