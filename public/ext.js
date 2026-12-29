/* Planet'Claim — compléments d'ergonomie, chargés après l'application.
   Gardés à part pour survivre à une régénération de index.html (scripts/build.py).

   « Créer le ticket sinistre » : à l'origine, transformer une déclaration en
   sinistre passait uniquement par le bouton « Clôturer » de la liste, puis
   l'option « Créer un ticket ». On ajoute un accès direct :
     - dans la liste des déclarations, à côté de « Clôturer » ;
     - dans la fiche d'une déclaration (même close sans ticket).
   Le bouton appelle le circuit normal de l'application (potNewTicket) :
   formulaire prérempli, confirmation, puis la déclaration passe en « Ticket créé ». */
(function () {
  'use strict';
  const ok = () => { try { return MODE !== 'cf' && canA('create') && canA('potw'); } catch (_) { return false; } };
  const pot = id => { try { return (POT || []).find(x => x.id === id); } catch (_) { return null; } };

  function rowButtons() {
    if (!ok()) return;
    document.querySelectorAll('[data-pcl]').forEach(b => {
      if (b.hidden || b.parentElement.querySelector('[data-pnt]')) return;
      const x = document.createElement('button');
      x.type = 'button'; x.className = 'keep p'; x.dataset.pnt = b.dataset.pcl;
      x.textContent = '→ Sinistre'; x.title = 'Créer le ticket sinistre prérempli depuis cette déclaration';
      x.style.marginLeft = '6px';
      b.after(x);
    });
  }
  function dialogButton() {
    const el = document.getElementById('pd');
    if (!el || !el.open || !ok()) return;
    const p = pot(el.dataset.id), save = el.querySelector('#pds');
    if (!p || !save || p.statut === 'Ticket créé' || el.querySelector('[data-pnt]')) return;
    const x = document.createElement('button');
    x.type = 'button'; x.className = 'p'; x.dataset.pnt = p.id;
    x.textContent = 'Créer le ticket sinistre';
    x.title = 'Ouvre le formulaire de ticket prérempli avec cette déclaration';
    save.parentElement.insertBefore(x, save.parentElement.firstChild);
  }

  let t = null;
  new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => { rowButtons(); dialogButton(); }, 30); })
    .observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open', 'hidden'] });

  // Capture : passe avant le clic « ouvrir la fiche » de la ligne.
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-pnt]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const p = pot(b.dataset.pnt);
    if (!p) return;
    const pd = document.getElementById('pd');
    if (pd && pd.open) {
      const dirty = [...pd.querySelectorAll('[data-p]')].some(i => !i.disabled && String(p[i.dataset.p] || '') !== i.value.trim() && !['constat', 'dateCmd', 'dateLiv', 'le'].includes(i.dataset.p));
      if (dirty && !confirm('Les modifications non enregistrées de cette fiche ne seront pas reprises dans le ticket. Continuer ?')) return;
      pd.close();
    }
    potNewTicket(p);
  }, true);
})();

/* ---------- Balancier : filtres ----------
   Le Balancier est entièrement calculé à partir des dossiers (D). On filtre D le
   temps du rendu : tous les onglets (par dossier, mois, annuel, global,
   statistiques, déclaration) et leurs exports suivent le filtre.
   Préfixes pcbalf / pcxflt / pcf- : l'application utilise déjà data-bf et data-pcf. */
(function () {
  'use strict';
  const KEY = 'pc.balFilters';
  const FIELDS = [
    ['carr', 'Transporteur'],
    ['adh', 'Adhérent'],
    ['pays', 'Pays de destination'],
    ['zone', 'Zone'],
    ['type', 'Type de sinistre'],
    ['statut', 'Statut'],
    ['ass', 'Assurance'],
  ];
  const EMPTY = '__vide__';
  let BF = {};
  try { BF = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { BF = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(BF)); } catch (_) {} };
  const txt = v => String(v == null ? '' : v).trim();
  const low = v => { try { return dnorm(v); } catch (_) { return txt(v).toLowerCase(); } };
  const val = (d, k) => { if (k === 'zone') { try { return txt(zoneOf(d)); } catch (_) {} } return txt(d[k]); };
  const active = () => FIELDS.some(([k]) => BF[k]) || !!txt(BF.q);
  function match(d) {
    for (const [k] of FIELDS) {
      const f = BF[k]; if (!f) continue;
      const v = val(d, k);
      if (f === EMPTY ? v !== '' : v !== f) return false;
    }
    const q = low(BF.q || '');
    if (q && !low([d.client, d.email, d.num, d.cmd, d.track, d.refCF, d.adh].join(' ')).includes(q)) return false;
    return true;
  }
  const h = s => { try { return esc(s); } catch (_) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); } };

  function bar(all, n) {
    const sel = ([k, label]) => {
      const C = {};
      all.forEach(d => { const v = val(d, k); C[v] = (C[v] || 0) + 1; });
      const opts = Object.keys(C).filter(v => v !== '').sort((a, b) => a.localeCompare(b, 'fr'));
      const cur = BF[k] || '';
      if (cur && cur !== EMPTY && !opts.includes(cur)) opts.unshift(cur);
      return `<label>${label}<select data-pcxflt="${k}"${cur ? ' class="on"' : ''}><option value="">Tous</option>${opts.map(v => `<option value="${h(v)}"${v === cur ? ' selected' : ''}>${h(v)} (${C[v] || 0})</option>`).join('')}${C[''] ? `<option value="${EMPTY}"${cur === EMPTY ? ' selected' : ''}>Non renseigné (${C['']})</option>` : ''}</select></label>`;
    };
    let note = '';
    try { if (BALT === 'dec' && active()) note = '<p class="m" style="margin:6px 0 0">Les totaux de l’export mensuel Coste Fermon (tous envois) ne sont pas filtrés ; les lignes sinistres le sont.</p>'; } catch (_) {}
    return `<div id="pcbalf" class="pcbalf"><div class="pcbalf-g">${FIELDS.map(sel).join('')}<label class="pcbalf-q">Client (destinataire), commande, suivi<input type="search" id="pcf-q" value="${h(BF.q || '')}" placeholder="Nom, n° de commande, n° de suivi…"></label></div>
<div class="pcbalf-s"><span>${active() ? `<b>${n}</b> dossier${n > 1 ? 's' : ''} sur ${all.length} · filtre actif` : `${all.length} dossiers · aucun filtre`}</span>${active() ? '<button type="button" class="keep" id="pcf-x">Réinitialiser les filtres</button>' : ''}</div>${note}</div>`;
  }

  if (!document.getElementById('pcbalf-css')) {
    const st = document.createElement('style'); st.id = 'pcbalf-css';
    st.textContent = `.pcbalf{border:1px solid var(--ln);border-radius:8px;background:var(--sf);padding:12px 14px;margin:8px 0 14px}
.pcbalf-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px 10px}
.pcbalf label{display:flex;flex-direction:column;gap:3px;font-size:12px;color:var(--mut);margin:0}
.pcbalf select,.pcbalf input{width:100%;padding:6px 8px;border:1px solid var(--ln);border-radius:6px;background:var(--sf);color:var(--ink);font:inherit;font-size:13px}
.pcbalf select.on{border-color:var(--ac);box-shadow:0 0 0 1px var(--ac)}
.pcbalf-q{grid-column:span 2}@media(max-width:520px){.pcbalf-q{grid-column:auto}}
.pcbalf-s{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:10px;font-size:13px}`;
    document.head.appendChild(st);
  }

  if (typeof balHtml !== 'function') return;
  const orig = balHtml;
  balHtml = function () {
    const all = D;
    let html, n = all.length;
    try {
      if (active()) { D = all.filter(match); n = D.length; }
      html = orig.apply(this, arguments);
    } finally { D = all; }
    try { if (BALT === 'his') return html; } catch (_) {}
    const i = html.indexOf('<p class="hbar">');
    const j = i < 0 ? -1 : html.indexOf('</p>', i);
    return j < 0 ? bar(all, n) + html : html.slice(0, j + 4) + bar(all, n) + html.slice(j + 4);
  };

  const redraw = () => { try { if (view === 'bal') page(); } catch (_) {} };
  document.addEventListener('change', e => {
    const k = e.target.dataset && e.target.dataset.pcxflt; if (!k) return;
    if (e.target.value) BF[k] = e.target.value; else delete BF[k];
    save(); redraw();
  });
  let tq = null;
  document.addEventListener('input', e => {
    if (e.target.id !== 'pcf-q') return;
    const v = e.target.value; clearTimeout(tq);
    tq = setTimeout(() => {
      BF.q = v; save(); redraw();
      const q = document.getElementById('pcf-q');
      if (q) { q.focus(); try { q.setSelectionRange(v.length, v.length); } catch (_) {} }
    }, 350);
  });
  // Une déclaration (mensuelle ou annuelle) doit porter sur tous les dossiers : on bloque son
  // enregistrement tant qu'un filtre est actif, pour ne jamais stocker de chiffres partiels.
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-bal="dsave"],[data-bal="asave"]');
    if (!b || !active()) return;
    e.preventDefault(); e.stopPropagation();
    alert('Des filtres sont actifs dans le Balancier : la déclaration ne serait calculée que sur une partie des dossiers.\n\nCliquez sur « Réinitialiser les filtres », vérifiez les montants, puis enregistrez.');
  }, true);
  document.addEventListener('click', e => {
    if (e.target.id !== 'pcf-x') return;
    BF = {}; save(); redraw();
  });
})();

/* ---------- Paramètres → Utilisateurs : comptes de connexion Supabase ----------
   Dans l'app d'origine (claude.ai), « + Ajouter par e-mail » créait seulement une fiche
   « fict_… » : les gens se connectaient avec leur compte claude.ai. Ici, chaque personne
   a besoin d'un compte de connexion Supabase. On branche donc cet écran sur la fonction
   de gestion des comptes (admin seulement) :
     - « + Ajouter par e-mail » crée aussi le compte et affiche le mot de passe provisoire ;
     - la fiche d'un utilisateur propose « Créer / réinitialiser l'accès de connexion » ;
     - la corbeille propose de supprimer aussi le compte de connexion ;
     - à sa 1re connexion, la personne récupère la catégorie et les droits réglés
       sur sa fiche provisoire (fiche « fict_… » au même e-mail). */
(function () {
  'use strict';
  const isAdmin = () => { try { return !!ADMIN && MODE !== 'cf'; } catch (_) { return false; } };
  const fnName = () => (window.SUPABASE_CONFIG && window.SUPABASE_CONFIG.adminFunction) || 'admin-users';
  const e = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const okMail = m => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m);
  const pend = () => { try { return PEND.size > 0; } catch (_) { return false; } };

  async function call(body) {
    const { data, error } = await PCRT.sb.functions.invoke(fnName(), { body });
    if (error) {
      let m = error.message, st = error.context && error.context.status;
      try { const j = await error.context.json(); m = j.error || j.message || m; } catch (_) {}
      if (st === 404) m = 'fonction de gestion des comptes introuvable (voir GUIDE.md, étape 6 bis)';
      else if (/Failed to send|Relay|Fetch/i.test(error.name + ' ' + m)) m = 'fonction de gestion des comptes injoignable pour le moment, réessayez';
      throw new Error(m);
    }
    return data;
  }

  // ---- fenêtre pop-up ----
  if (!document.getElementById('pcxpw-css')) {
    const st = document.createElement('style'); st.id = 'pcxpw-css';
    st.textContent = `#pcxpw{width:min(520px,94vw);border:1px solid var(--ln);border-radius:10px;padding:24px 26px;background:var(--sf);color:var(--ink);font:14px/1.55 Poppins,system-ui,sans-serif}#pcxpw::backdrop{background:rgba(11,37,48,.5)}
#pcxpw h2{margin:0 0 10px;font-size:19px}#pcxpw h2.ok{color:var(--done)}#pcxpw h2.ko{color:var(--ko)}
#pcxpw .pw{display:block;margin:10px 0 14px;padding:14px;border:1px dashed var(--done);border-radius:8px;text-align:center;font:600 22px ui-monospace,monospace;letter-spacing:1px;user-select:all}
#pcxpw .acts{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:14px}
.pcxacc{margin:14px 0 0;padding:12px 14px;border:1px solid var(--ln);border-radius:8px;background:var(--bg)}.pcxacc p{margin:0 0 8px}`;
    document.head.appendChild(st);
  }
  function popup(html) {
    let d = document.getElementById('pcxpw');
    if (!d) { d = document.createElement('dialog'); d.id = 'pcxpw'; document.body.appendChild(d); }
    d.innerHTML = html;
    if (!d.open) d.showModal();
    d.querySelectorAll('[data-pcx-close]').forEach(b => (b.onclick = () => d.close()));
    return d;
  }
  function showPw(email, pw, title) {
    const site = location.origin + '/';
    const msg = `Bonjour,\n\nVotre accès à Planet’Claim (suivi des sinistres) est prêt.\nAdresse : ${site}\nIdentifiant : ${email}\nMot de passe provisoire : ${pw}\n\nMerci de le changer dès la première connexion (bouton « Mot de passe » en bas à gauche).`;
    const d = popup(`<h2 class="ok">✓ ${e(title)}</h2><p>${e(email)}</p><p class="m" style="margin:0">Mot de passe provisoire :</p>
<code class="pw" id="pcxpw-v">${e(pw)}</code>
<p class="m">Il ne sera plus affiché après fermeture. Envoyez l’adresse par e-mail et le mot de passe par un autre canal (SMS, téléphone). La personne le change au premier usage (bouton « Mot de passe » en bas à gauche).</p>${pend() ? '<p style="background:var(--ac2);padding:8px 10px;border-radius:6px;margin:0">Après fermeture, cliquez sur <b>ENREGISTRER</b> en bas de l’écran pour ajouter sa fiche à la liste des utilisateurs.</p>' : ''}
<div class="acts"><button type="button" class="keep" id="pcxpw-c1">Copier le mot de passe</button><button type="button" class="keep" id="pcxpw-c2">Copier le message à envoyer</button><button type="button" class="p" data-pcx-close>J’ai noté, fermer</button></div>`);
    const cp = (id, t) => { d.querySelector(id).onclick = ev => navigator.clipboard.writeText(t).then(() => (ev.target.textContent = 'Copié ✓')).catch(() => alert('Copie impossible : sélectionnez le texte et copiez-le à la main.')); };
    cp('#pcxpw-c1', pw); cp('#pcxpw-c2', msg);
  }
  function showExists(email) {
    const d = popup(`<h2>Compte déjà existant</h2><p>Un compte de connexion existe déjà pour <b>${e(email)}</b> : son accès est enregistré et son mot de passe actuel est conservé.</p>
<p class="m">S’il ne le connaît pas (ou plus), générez-en un nouveau provisoire.</p>
<div class="acts"><button type="button" class="keep" data-pcx-close>Fermer</button><button type="button" class="p" id="pcxpw-rs">Générer un mot de passe provisoire</button></div>`);
    d.querySelector('#pcxpw-rs').onclick = async ev => {
      ev.target.disabled = true;
      try { const r = await call({ action: 'reset', email }); showPw(email, r.password, 'Nouveau mot de passe'); }
      catch (x) { ev.target.disabled = false; alert('Impossible : ' + x.message); }
    };
  }
  function showFail(email, why) {
    popup(`<h2 class="ko">Compte de connexion non créé</h2><p><b>${e(email)}</b> est ajouté à la liste, mais son compte de connexion n’a pas pu être créé : ${e(why)}.</p>
<p>Ouvrez sa fiche (clic sur sa ligne) et utilisez <b>« Créer l’accès de connexion »</b> pour réessayer.</p><div class="acts"><button type="button" class="p" data-pcx-close>Fermer</button></div>`);
  }
  async function ensureAccount(email, name) {
    const r = await call({ action: 'create', email, name: name || '', role: 'staff' });
    if (r.created) showPw(email, r.password, 'Accès créé'); else showExists(email);
  }

  // ---- « + Ajouter par e-mail » : crée aussi le compte (l'app ajoute la fiche juste après) ----
  document.addEventListener('click', ev => {
    if (!ev.target || ev.target.id !== 'pm-fadd' || !isAdmin()) return;
    const em = ((document.getElementById('pm-ne') || {}).value || '').trim().toLowerCase();
    if (!okMail(em)) return; // l'app affiche déjà « Saisissez un e-mail valide »
    ensureAccount(em, '').catch(x => showFail(em, x.message));
  }, true);

  // ---- fiche utilisateur : bouton « Créer / réinitialiser l'accès de connexion » ----
  function editorButtons() {
    if (!isAdmin()) return;
    document.querySelectorAll('.pced[data-pid]').forEach(p => {
      if (p.querySelector('.pcxacc')) return;
      const id = p.dataset.pid; let me = '';
      try { if (id === ME.id) return; me = (TEAM[id] || {}).email || ''; } catch (_) { return; }
      const box = document.createElement('div'); box.className = 'pcxacc';
      box.innerHTML = `<p><b>Accès de connexion</b><br><span class="m">Crée son compte Supabase s’il n’existe pas, sinon propose un nouveau mot de passe provisoire.</span></p><button type="button" class="p" data-pcxacc="${e(id)}">Créer / réinitialiser l’accès de connexion</button>`;
      const col = p.querySelector('.pccols > div') || p; col.appendChild(box);
      if (!me) box.querySelector('button').title = 'Renseignez d’abord son e-mail et enregistrez';
    });
  }
  document.addEventListener('click', async ev => {
    const b = ev.target.closest && ev.target.closest('[data-pcxacc]'); if (!b) return;
    const id = b.dataset.pcxacc, inp = document.querySelector('[data-fe="' + id + '"]');
    let tm = {}; try { tm = TEAM[id] || {}; } catch (_) {}
    const em = ((inp && inp.value) || tm.email || '').trim().toLowerCase();
    if (!okMail(em)) return alert('Renseignez un e-mail valide pour cet utilisateur.');
    b.disabled = true;
    try { await ensureAccount(em, tm.name || ''); } catch (x) { alert('Impossible : ' + x.message); } finally { b.disabled = false; }
  });

  // ---- corbeille : proposer de supprimer aussi le compte de connexion ----
  document.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('[data-fdel]'); if (!b || !isAdmin()) return;
    let em = ''; try { em = String((TEAM[b.dataset.fdel] || {}).email || '').trim().toLowerCase(); } catch (_) {}
    if (!okMail(em) || em === (PCRT.session() || {}).email) return;
    if (confirm('Supprimer aussi le compte de connexion de ' + em + ' ?\n\nOK : la personne ne pourra plus se connecter.\nAnnuler : elle est seulement retirée de cette liste.'))
      call({ action: 'delete', email: em }).catch(x => alert('Compte de connexion non supprimé : ' + x.message));
  }, true);

  // ---- texte d'aide de l'app d'origine (parlait du partage claude.ai) ----
  function helpText() {
    const s = document.querySelector('#pcusers .pcbar.pcbl .m');
    if (s && !s.dataset.pcx) { s.dataset.pcx = '1'; s.textContent = '« + Ajouter par e-mail » crée la fiche ET le compte de connexion (mot de passe provisoire à communiquer). Attribuez ensuite une catégorie à chacun.'; }
  }

  let t = null;
  new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => { editorButtons(); helpText(); }, 40); })
    .observe(document.body, { subtree: true, childList: true });

  // ---- 1re connexion : reprendre la catégorie/les droits de la fiche provisoire au même e-mail ----
  (async () => {
    if (!window.PCRT) return;
    const S = await PCRT.ready;
    if (!S || S.role === 'cf') return;
    let db; try { db = await claude.use('db'); } catch (_) { return; }
    for (let i = 0; i < 60; i++) { try { if (TEAM && Object.keys(TEAM).length && PERMS && PERMS.users) break; } catch (_) {} await new Promise(r => setTimeout(r, 500)); }
    let fid, P, tm;
    try {
      fid = Object.keys(TEAM).find(k => k.indexOf('fict_') === 0 && String((TEAM[k] || {}).email || '').trim().toLowerCase() === S.email);
      if (!fid) return;
      P = JSON.parse(JSON.stringify(PERMS)); tm = TEAM[fid] || {};
    } catch (_) { return; }
    try {
      if (P.users && P.users[fid]) { if (!P.users[S.uid]) P.users[S.uid] = P.users[fid]; delete P.users[fid]; await db.doc('config/perms').set(P); }
      const cur = (await db.doc('team/' + S.uid).get()).data() || {};
      const o = { ...tm, ...cur, id: S.uid, email: tm.email || cur.email || S.email, name: cur.name || tm.name || '', added: tm.added || cur.added || Date.now(), seen: Date.now() };
      delete o.fict;
      await db.doc('team/' + S.uid).set(o);
      await db.doc('team/' + fid).delete();
    } catch (x) { console.warn('Reprise de la fiche provisoire impossible', x); }
  })();
})();

/* ---------- Numéros de dossier cliquables partout ----------
   Chaque « S_1234 » (n° de dossier) et chaque n° de commande (« Commande 1234 »)
   affiché dans les pages (tableau de bord, balancier, remboursements, déclarations,
   historique, statistiques…) devient un lien qui ouvre le dossier dans le panneau de
   droite, sans quitter la page en cours. Les liens « data-open » de l'app aussi. */
(function () {
  'use strict';
  const SKIP = 'input,textarea,select,option,button,a,script,style,code,.pcxid,#dr,#pcrtg,#pcxpw,svg';
  const RX = /\bS_\d{2,7}\b|(?:\b[Cc]ommande|\bID(?: commande)?|\bn° de commande)\s*:?\s*(\d{3,7})\b/g;
  let IDX = null, IDXN = -1;
  function index() {
    let L; try { L = D; } catch (_) { return null; }
    if (IDX && IDXN === L.length) return IDX;
    const byNum = new Map(), byCmd = new Map(), dup = new Set();
    L.forEach(d => {
      if (d.num) byNum.set(String(d.num).trim(), d.id);
      const c = String(d.cmd || '').replace(/\D/g, '');
      if (c) { if (byCmd.has(c) && byCmd.get(c) !== d.id) dup.add(c); else byCmd.set(c, d.id); }
    });
    dup.forEach(c => byCmd.delete(c)); // commande ambiguë : pas de lien
    IDX = { byNum, byCmd }; IDXN = L.length; return IDX;
  }
  function linkify(root) {
    const ix = index(); if (!ix || !root) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: n => (!n.nodeValue || n.nodeValue.length < 4 || !/S_\d|ommande|ID|n° de/.test(n.nodeValue) || (n.parentElement && n.parentElement.closest(SKIP))) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    });
    const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
    nodes.forEach(n => {
      const t = n.nodeValue; let m, last = 0, frag = null; RX.lastIndex = 0;
      while ((m = RX.exec(t))) {
        let id, s = m.index, txt = m[0];
        if (m[1]) { id = ix.byCmd.get(m[1]); s = m.index + m[0].lastIndexOf(m[1]); txt = m[1]; }
        else id = ix.byNum.get(m[0]);
        if (!id) continue;
        frag = frag || document.createDocumentFragment();
        frag.appendChild(document.createTextNode(t.slice(last, s)));
        const a = document.createElement('a'); a.href = '#'; a.className = 'pcxid'; a.dataset.pcxid = id; a.textContent = txt; a.title = 'Ouvrir le dossier';
        frag.appendChild(a); last = s + txt.length;
      }
      if (frag) { frag.appendChild(document.createTextNode(t.slice(last))); n.parentNode.replaceChild(frag, n); }
    });
  }
  function openDossier(id) {
    document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} });
    try {
      drawer(id);
      const dr = document.getElementById('dr');
      if (!dr || dr.hidden || dr.offsetParent === null && getComputedStyle(dr).position !== 'fixed') { go('dossiers'); drawer(id); }
    } catch (x) { console.warn(x); }
  }
  // Clic sur nos liens et sur les liens « Ouvrir le dossier » de l'app : panneau de droite, sans changer de page.
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('[data-pcxid],#v-p a[data-open]');
    if (!a) return;
    e.preventDefault(); e.stopPropagation();
    openDossier(a.dataset.pcxid || a.dataset.open);
  }, true);

  if (!document.getElementById('pcxid-css')) {
    const st = document.createElement('style'); st.id = 'pcxid-css';
    st.textContent = 'a.pcxid{color:inherit;text-decoration:underline;text-decoration-color:var(--tl,#2d92a8);text-decoration-thickness:1.5px;text-underline-offset:2px;cursor:pointer}a.pcxid:hover{color:var(--tl,#2d92a8)}';
    document.head.appendChild(st);
  }
  let t = null;
  const run = () => { clearTimeout(t); t = setTimeout(() => { linkify(document.getElementById('v-p')); document.querySelectorAll('dialog[open]').forEach(linkify); }, 60); };
  new MutationObserver(run).observe(document.body, { subtree: true, childList: true });
  run();
})();
