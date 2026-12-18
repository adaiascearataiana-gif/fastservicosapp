/* =====================================================================
   FAST — RECURSOS NOVOS (carregado depois de fast-4067.js)
   3  Alerta de rota atrasada            15 Galeria de fotos por rota
   6  Avisar cliente / acompanhamento    18 Bloqueio por PIN
   8  Ficha (histórico) do cliente       20 Backup semanal no Google Drive
   9  Tabela de preços por destino       22 Indicadores no Centro de Operações
   10 Cobrança de pendentes (WhatsApp+PIX) 24 Busca completa
   11 Fechamento do período + PDF
   ===================================================================== */
(function () {
  'use strict';
  var W = window;
  if (W.__fastRecursos) return;
  W.__fastRecursos = true;

  var LINK_CLIENTE = 'https://adaiascearataiana-gif.github.io/fastservicosapp/app-cliente/';

  /* ---------------- utilidades ---------------- */
  function $(id) { return document.getElementById(id); }
  function bd() { try { return bancoDados || {}; } catch (e) { return {}; } }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(v) { return String(v == null ? '' : v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  function moeda(n) { return (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
  function num(v) {
    if (typeof v === 'number') return v;
    try { if (typeof fastParseMoeda === 'function') return fastParseMoeda(v) || 0; } catch (e) {}
    var s = String(v || '').replace(/[^\d,.-]/g, ''); if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    return Number(s) || 0;
  }
  function dataBR(iso) { var p = String(iso || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : (iso || '—'); }
  function hojeISO(d) { d = d || new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function aviso(msg, tipo) { try { if (typeof mostrarNotificacao === 'function') { mostrarNotificacao(msg, tipo || 'success'); return; } } catch (e) {} try { console.log(msg); } catch (e) {} }
  function token() { try { return W.fastObterTokenSupabase ? W.fastObterTokenSupabase() : null; } catch (e) { return null; } }
  function cab(extra) {
    var h = { 'apikey': SUPABASE_KEY, 'Content-Type': 'application/json' };
    var t = token(); h['Authorization'] = 'Bearer ' + (t || SUPABASE_KEY);
    return Object.assign(h, extra || {});
  }
  function pago(r) { return /receb|pago/i.test(String(r && r.status || '')); }
  function rotas() { return (bd().rotas || []).filter(function (r) { return r && !r.teste; }); }
  function acharCliente(nome) {
    var n = norm(nome);
    return (bd().clientes || []).filter(function (c) { return c && (norm(c.nome) === n || norm(c.apelido) === n); })[0] || null;
  }
  function telefoneDe(nome) {
    var c = acharCliente(nome); if (!c) return '';
    var t = String(c.whatsapp || c.telefone || c.celular || '').replace(/\D/g, '');
    if (!t) return '';
    if (t.length <= 11) t = '55' + t;
    return t;
  }
  function abrirWhats(tel, texto) {
    var url = 'https://wa.me/' + (tel || '') + '?text=' + encodeURIComponent(texto);
    try { W.open(url, '_blank'); } catch (e) { location.href = url; }
  }

  /* ---------------- janela (modal) própria ---------------- */
  var css = document.createElement('style');
  css.id = 'fast-recursos-css';
  css.textContent = [
    '.frx-ov{position:fixed;inset:0;z-index:2147482000;background:rgba(15,23,42,.55);display:flex;align-items:flex-end;justify-content:center;padding:0}',
    '@media(min-width:720px){.frx-ov{align-items:center;padding:20px}}',
    '.frx-cx{background:var(--card-bg,#fff);color:var(--text-main,#0f172a);width:100%;max-width:760px;max-height:88vh;max-height:calc(100dvh - 24px);display:flex;flex-direction:column;border-radius:20px 20px 0 0;box-shadow:0 20px 60px rgba(0,0,0,.35);font-family:inherit}',
    '@media(min-width:720px){.frx-cx{border-radius:20px}}',
    '.frx-hd{display:flex;align-items:center;gap:10px;padding:16px 18px;border-bottom:1px solid var(--border,#e2e8f0)}',
    '.frx-hd h3{margin:0;font-size:17px;font-weight:800;flex:1}',
    '.frx-x{border:1px solid var(--border,#e2e8f0);background:transparent;color:inherit;border-radius:10px;width:40px;height:40px;font-size:18px;cursor:pointer}',
    '.frx-bd{padding:14px 18px;overflow:auto;flex:1}',
    '.frx-ft{flex:0 0 auto;padding:10px 14px calc(10px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--border,#e2e8f0);display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;background:inherit;border-radius:0 0 20px 20px}',
    '.frx-hd{flex:0 0 auto}.frx-bd{min-height:0}',
    '@media(max-width:560px){.frx-ft .frx-btn{flex:1 1 auto}}',
    '.frx-btn{border:0;border-radius:12px;padding:11px 16px;font-weight:700;font-size:14px;cursor:pointer;background:#4f46e5;color:#fff;min-height:44px}',
    '.frx-btn.sec{background:transparent;color:inherit;border:1px solid var(--border,#cbd5e1)}',
    '.frx-btn.ok{background:#16a34a}.frx-btn.wa{background:#22c55e;color:#052e16}.frx-btn.pq{padding:7px 10px;min-height:36px;font-size:13px}',
    '.frx-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-bottom:12px}',
    '.frx-kpi-btn{display:block;width:100%;text-align:left;font:inherit;color:inherit;background:transparent;cursor:pointer;transition:border-color .15s,box-shadow .15s}.frx-kpi-btn:hover,.frx-kpi-btn:focus-visible{border-color:#dc2626!important;box-shadow:0 0 0 3px rgba(220,38,38,.12);outline:none}.frx-kpi-btn:active{transform:scale(.99)}',
    '.frx-kpi{border:1px solid var(--border,#e2e8f0);border-radius:14px;padding:10px 12px}.frx-kpi small{display:block;font-size:11px;font-weight:700;opacity:.7;text-transform:uppercase}.frx-kpi b{font-size:17px}',
    // tabela de preços: compacta, tudo centralizado e a coluna Destino do tamanho do maior nome
    '.frx-precos{display:table!important;width:auto!important;min-width:100%;table-layout:auto!important;margin:0 auto!important}' +
    '.frx-precos thead{display:table-header-group!important}.frx-precos tbody{display:table-row-group!important}.frx-precos tr{display:table-row!important;height:auto!important}' +
    '.frx-precos th,.frx-precos td{display:table-cell!important;padding:6px 8px!important;text-align:center!important;vertical-align:middle!important;height:auto!important;min-height:0!important;line-height:1.3!important}' +
    '.frx-precos td::before{content:none!important;display:none!important}' +
    '.frx-precos th:first-child,.frx-precos td:first-child{white-space:nowrap!important;width:1%!important;font-weight:600}' +
    '.frx-precos input.frx-in{width:96px!important;min-width:0!important;height:36px!important;min-height:0!important;padding:4px 6px!important;text-align:center!important;margin:0 auto!important;display:block}',
    // 5.3.5: tabela de preços em grade própria — Destino do tamanho do maior nome, Usos e Valor centralizados
    '.frx-pg{display:grid;grid-template-columns:fit-content(62%) auto auto;width:fit-content;max-width:100%;margin:0 auto;border:1px solid var(--border,#e2e8f0);border-radius:14px;overflow:hidden;font-size:15px}' +
    '.frx-pg>div{padding:7px 12px;display:flex;align-items:center;min-width:0;border-bottom:1px solid var(--border,#e2e8f0)}' +
    '.frx-pg>.h{font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;opacity:.75;background:rgba(100,116,139,.10);padding-top:9px;padding-bottom:9px}' +
    '.frx-pg>.n{font-weight:600;overflow-wrap:anywhere;line-height:1.25}.frx-pg>.u,.frx-pg>.v{justify-content:center;text-align:center}' +
    '.frx-pg>.z{background:rgba(100,116,139,.06)}.frx-pg>.vazio{grid-column:1/-1;justify-content:center;opacity:.7}' +
    '.frx-pg .v{gap:6px}.frx-pg .v input.frx-in{width:118px!important;min-width:0!important;height:42px!important;padding:4px 8px!important;text-align:center!important;font-size:16px!important;font-weight:700}' +
    '.frx-pg .frx-volta{padding:3px 8px!important;min-height:0!important;margin-left:6px;flex:none;font-size:13px}.frx-pg .n .frx-pill{margin-left:6px;flex:none}',
    '.frx-tb{width:100%;border-collapse:collapse;font-size:13px}.frx-tb th,.frx-tb td{padding:8px 6px;border-bottom:1px solid var(--border,#e2e8f0);text-align:left;vertical-align:top}.frx-tb th{font-size:11px;text-transform:uppercase;opacity:.7}',
    '.frx-wrap{overflow-x:auto}.frx-in{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid var(--border,#cbd5e1);background:var(--input-bg,#fff);color:inherit;font-size:15px}',
    '.frx-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px}.frx-row>label{font-size:12px;font-weight:700;opacity:.75}',
    '.frx-muted{opacity:.7;font-size:12px}.frx-pill{display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:800;background:#fef3c7;color:#92400e}',
    '.frx-fotos{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px}.frx-fotos figure{margin:0;border-radius:12px;overflow:hidden;border:1px solid var(--border,#e2e8f0);background:#0001;aspect-ratio:1;display:grid;place-items:center;cursor:pointer}.frx-fotos img{width:100%;height:100%;object-fit:cover}',
    '#frxTools{margin:0 0 16px}#frxTools .frx-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}',
    '#frxTools .frx-tool{border:1px solid var(--border,#e2e8f0);background:var(--card-bg,#fff);color:inherit;border-radius:14px;padding:12px;text-align:left;font-weight:700;font-size:14px;cursor:pointer;min-height:56px}',
    '#frxTools .frx-tool{display:block!important;text-align:left!important;white-space:normal!important;line-height:1.3}',
    '#frxTools .frx-tool span{display:block!important;font-size:11px;font-weight:600;opacity:.65;margin-top:3px}',
    '.frx-precohint{font-size:11px;font-weight:700;color:#16a34a;margin-top:4px}',
    '.frx-av{margin-left:6px}',
    '#frxEnvios{margin:0 0 14px}.frx-env{border:2px dashed #22c55e;border-radius:18px;padding:14px;margin-bottom:10px;background:var(--card-bg,#fff)}',
    '.frx-env-hd{font-weight:800;font-size:16px;margin-bottom:6px}.frx-env-lista{margin:0 0 8px;padding-left:18px;font-size:13px}.frx-env-lista li{margin:2px 0}',
    '.frx-env-fotos{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;align-items:center}.frx-env-fotos img{width:58px;height:58px;object-fit:cover;border-radius:10px;border:1px solid var(--border,#e2e8f0)}',
    '.frx-env-bt{display:flex;gap:8px;flex-wrap:wrap}.frx-env-bt .frx-btn{flex:1 1 auto}',
    '#frxPin{position:fixed;inset:0;z-index:2147483600;background:linear-gradient(160deg,#0f172a,#1e293b);display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}',
    '#frxPin .c{width:min(340px,92vw);text-align:center;color:#fff}#frxPin h2{margin:6px 0 4px;font-size:20px}#frxPin p{margin:0 0 14px;opacity:.75;font-size:14px}',
    '#frxPin .dots{display:flex;gap:12px;justify-content:center;margin:12px 0 18px}#frxPin .dots i{width:14px;height:14px;border-radius:50%;border:2px solid #fff;display:block}#frxPin .dots i.on{background:#fff}',
    '#frxPin .kp{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}#frxPin .kp button{height:64px;border-radius:18px;border:0;background:#ffffff1f;color:#fff;font-size:24px;font-weight:700}',
    '#frxPin .err{color:#fca5a5;min-height:20px;font-size:13px;margin-top:10px}#frxPin .lk{background:none;border:0;color:#c7d2fe;margin-top:12px;font-size:13px;text-decoration:underline}'
  ].join('\n');
  (document.head || document.documentElement).appendChild(css);

  function janela(titulo, corpo, botoes) {
    var ov = document.createElement('div'); ov.className = 'frx-ov';
    ov.innerHTML = '<div class="frx-cx" role="dialog" aria-modal="true"><div class="frx-hd"><h3></h3><button type="button" class="frx-x" aria-label="Fechar">✕</button></div><div class="frx-bd"></div><div class="frx-ft"></div></div>';
    ov.querySelector('h3').textContent = titulo;
    var b = ov.querySelector('.frx-bd'); if (typeof corpo === 'string') b.innerHTML = corpo; else b.appendChild(corpo);
    var ft = ov.querySelector('.frx-ft');
    (botoes || []).forEach(function (bt) {
      var e = document.createElement('button'); e.type = 'button'; e.className = 'frx-btn ' + (bt.cls || ''); e.textContent = bt.txt;
      e.onclick = function () { bt.fn(fechar, ov); }; ft.appendChild(e);
    });
    if (!botoes || !botoes.length) ft.style.display = 'none';
    function fechar() { ov.remove(); }
    ov.querySelector('.frx-x').onclick = fechar;
    ov.addEventListener('click', function (e) { if (e.target === ov) fechar(); });
    ov.style.setProperty('visibility', 'visible', 'important');
    try { ov.setAttribute('popover', 'manual'); ov.style.cssText += ';margin:0;border:0;width:100vw;height:100vh;height:100dvh;max-width:none;max-height:none;padding-bottom:env(safe-area-inset-bottom,0px);box-sizing:border-box;'; } catch (e) {}
    document.body.appendChild(ov);
    try { if (ov.showPopover) ov.showPopover(); } catch (e) {}
    return { el: ov, corpo: b, fechar: fechar };
  }

  /* ---------------- configurações compartilhadas (tabela fast_config) ---------------- */
  var CFG_LOCAL = 'fast68_config_v1';
  var CFG = (function () { try { return JSON.parse(localStorage.getItem(CFG_LOCAL) || '{}') || {}; } catch (e) { return {}; } })();
  var cfgFalta = false;
  function cfgGravarLocal() { try { localStorage.setItem(CFG_LOCAL, JSON.stringify(CFG)); } catch (e) {} }
  async function cfgCarregar() {
    if (!token() || !navigator.onLine) return;
    try {
      var r = await fetch(SUPABASE_URL + '/fast_config?select=chave,valor,updated_at', { headers: cab(), cache: 'no-store' });
      if (r.status === 404) { cfgFalta = true; return; }
      if (!r.ok) return;
      cfgFalta = false;
      (await r.json()).forEach(function (l) { CFG[l.chave] = l.valor; });
      cfgGravarLocal();
    } catch (e) {}
  }
  async function cfgSalvar(chave, valor) {
    CFG[chave] = valor; cfgGravarLocal();
    try {
      var r = await fetch(SUPABASE_URL + '/fast_config', { method: 'POST', headers: cab({ 'Prefer': 'resolution=merge-duplicates,return=minimal' }), body: JSON.stringify([{ chave: chave, valor: valor, updated_at: new Date().toISOString() }]) });
      if (r.status === 404) { cfgFalta = true; aviso('Salvo só neste aparelho. Rode o SQL da tabela fast_config para valer em todos.', 'warning'); }
      return r.ok;
    } catch (e) { return false; }
  }
  setTimeout(cfgCarregar, 6000);
  setInterval(cfgCarregar, 5 * 60000);

  /* =====================================================================
     9) TABELA DE PREÇOS POR DESTINO
     ===================================================================== */
  function sugestoesPreco() {
    var m = {};
    function add(dest, valor, data) {
      var k = norm(dest), v = Number(valor) || 0; if (!k || v <= 0) return;
      var e = m[k] || (m[k] = { destino: String(dest).trim(), usos: 0, valores: {}, ultimo: '', ultimoValor: 0 });
      e.usos++; e.valores[v] = (e.valores[v] || 0) + 1;
      if (String(data || '') >= e.ultimo) { e.ultimo = String(data || ''); e.ultimoValor = v; }
    }
    rotas().forEach(function (r) { String(r.destino || '').split(/\s*\|\s*|\s*;\s*/).length === 1 && add(r.destino, r.valor, r.data); });
    var seq = bd().sequencias || {};
    Object.keys(seq).forEach(function (d) { (seq[d] || []).forEach(function (it) { if (it && !it.rotaId) add(it.destino, it.valor, d); }); });
    Object.keys(m).forEach(function (k) {
      var e = m[k], melhor = 0, vezes = -1;
      Object.keys(e.valores).forEach(function (v) { var n = e.valores[v]; if (n > vezes || (n === vezes && Number(v) === e.ultimoValor)) { vezes = n; melhor = Number(v); } });
      e.valor = melhor;
    });
    return m;
  }
  function tabelaPrecos() {
    var sug = sugestoesPreco(), man = (CFG.precos_destino && typeof CFG.precos_destino === 'object') ? CFG.precos_destino : {};
    var t = {};
    Object.keys(sug).forEach(function (k) { t[k] = { destino: sug[k].destino, valor: sug[k].valor, usos: sug[k].usos, manual: false }; });
    Object.keys(man).forEach(function (k) { var x = man[k]; if (!x) return; t[k] = { destino: x.destino || (t[k] && t[k].destino) || k, valor: Number(x.valor) || 0, usos: t[k] ? t[k].usos : 0, manual: true }; });
    return t;
  }
  function precoDe(destino) { var k = norm(destino); if (!k) return 0; var t = tabelaPrecos()[k]; return t ? t.valor : 0; }
  W.fastPrecoDestino = precoDe;
  /* 5.2.7 — imagens no Atendimento (PAINEL) */
  function supTexto(t) {
    var s0 = String(t || ''), m = s0.match(/\[img\](https?:\/\/\S+)/);
    if (!m) return esc(s0);
    var resto = s0.replace(m[0], '').trim();
    return (resto ? esc(resto) + '<br>' : '') + '<img src="' + esc(m[1]) + '" data-sup-ver="' + esc(m[1]) + '" alt="Imagem" style="max-width:220px;max-height:220px;border-radius:10px;margin-top:4px;cursor:pointer;display:block">';
  }
  function supVer(u) { if (typeof W.fastVerImagem === 'function') W.fastVerImagem(u); else W.open(u, '_blank'); }
  async function supSubir(file) {
    var b = await new Promise(function (res, rej) { var u = URL.createObjectURL(file), img = new Image(); img.onload = function () { var e = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * e); c.height = Math.round(img.naturalHeight * e); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(function (x) { x ? res(x) : rej(new Error('imagem')); }, 'image/jpeg', 0.82); }; img.onerror = function () { rej(new Error('Formato de imagem não suportado')); }; img.src = u; });
    var nome = 'empresa/' + Date.now() + '_' + Math.random().toString(36).slice(2, 8) + '.jpg', base = String(SUPABASE_URL).replace(/\/rest\/v1\/?$/, '');
    var r = await fetch(base + '/storage/v1/object/suporte/' + nome, { method: 'POST', headers: Object.assign(supabaseHeaders(), { 'Content-Type': 'image/jpeg', 'x-upsert': 'true' }), body: b });
    if (!r.ok) throw new Error('Não foi possível enviar a imagem (' + r.status + '). Rode o SQL 5.2.7.');
    return base + '/storage/v1/object/public/suporte/' + nome;
  }
  W.fastTabelaPrecosDados = function () { try { return tabelaPrecos(); } catch (e) { return {}; } };

  W.fastTabelaPrecos = function () {
    var t = tabelaPrecos();
    var chaves = Object.keys(t).sort(function (a, b) { return (t[b].usos - t[a].usos) || t[a].destino.localeCompare(t[b].destino, 'pt-BR'); });
    var div = document.createElement('div');
    div.innerHTML = '<p class="frx-muted" style="margin:0 0 10px">Preços sugeridos pelo valor mais cobrado de cada destino nas rotas já cadastradas. Mude o que quiser — o valor entra sozinho ao digitar o destino numa rota nova.</p>' +
      '<div class="frx-row"><input class="frx-in" id="frxPrecoBusca" placeholder="Buscar destino…"></div>' +
      '<div class="frx-row"><input class="frx-in" id="frxNovoDest" placeholder="Novo destino" style="flex:2;min-width:140px"><input class="frx-in" id="frxNovoVal" inputmode="decimal" placeholder="R$ 0,00" style="flex:1;min-width:90px"><button type="button" class="frx-btn pq" id="frxNovoAdd">Adicionar</button></div>' +
      '<div class="frx-pg" id="frxPrecoBody"></div>';
    var edits = {};
    function desenhar() {
      var q = norm(($('frxPrecoBusca') || {}).value || '');
      var cab = '<div class="h">Destino</div><div class="h u">Usos</div><div class="h v">Valor</div>';
      $('frxPrecoBody').innerHTML = cab + (chaves.filter(function (k) { return !q || k.indexOf(q) >= 0; }).slice(0, 400).map(function (k, i) {
        var e = t[k], v = edits[k] != null ? edits[k] : e.valor, z = i % 2 ? ' z' : '';
        return '<div class="n' + z + '">' + esc(e.destino) + (e.manual ? '<span class="frx-pill">editado</span><button type="button" class="frx-btn sec pq frx-volta" data-r="' + esc(k) + '" title="Voltar ao valor sugerido">↺</button>' : '') + '</div>' +
          '<div class="u' + z + '">' + (e.usos || 0) + '</div>' +
          '<div class="v' + z + '"><input class="frx-in" data-k="' + esc(k) + '" inputmode="decimal" value="' + esc(v ? v.toFixed(2).replace('.', ',') : '') + '"></div>';
      }).join('') || '<div class="vazio">Nenhum destino.</div>');
    }
    var j = janela('💲 Tabela de preços por destino', div, [
      { txt: 'Fechar', cls: 'sec', fn: function (f) { f(); } },
      { txt: 'Salvar', cls: 'ok', fn: async function (f) {
        var man = Object.assign({}, CFG.precos_destino || {});
        Object.keys(edits).forEach(function (k) { man[k] = { destino: t[k] ? t[k].destino : k, valor: edits[k] }; });
        await cfgSalvar('precos_destino', man); aviso('Tabela de preços salva.'); f();
      } }
    ]);
    desenhar();
    $('frxPrecoBusca').oninput = desenhar;
    j.corpo.addEventListener('input', function (e) { var k = e.target.getAttribute && e.target.getAttribute('data-k'); if (k != null) edits[k] = num(e.target.value); });
    j.corpo.addEventListener('click', async function (e) {
      var k = e.target.getAttribute && e.target.getAttribute('data-r'); if (k == null) return;
      var man = Object.assign({}, CFG.precos_destino || {}); delete man[k];
      await cfgSalvar('precos_destino', man); t = tabelaPrecos(); delete edits[k]; desenhar();
    });
    $('frxNovoAdd').onclick = function () {
      var d = ($('frxNovoDest').value || '').trim(), v = num($('frxNovoVal').value); if (!d || !v) { aviso('Informe destino e valor.', 'warning'); return; }
      var k = norm(d); if (!t[k]) { t[k] = { destino: d, valor: v, usos: 0, manual: true }; chaves.unshift(k); }
      edits[k] = v; $('frxNovoDest').value = ''; $('frxNovoVal').value = ''; desenhar();
    };
  };

  // preenche o valor sozinho ao digitar o destino (só se o valor estiver vazio/zerado)
  var CAMPOS_PRECO = [['txtDestino', 'txtValorRota'], ['seqDestino', 'seqValor'], ['editTxtDestino', 'editTxtValorRota']];
  function aplicarPreco(idDest, idVal) {
    var d = $(idDest), v = $(idVal); if (!d || !v) return;
    if (num(v.value) > 0) return;
    var p = precoDe(d.value); if (!p) return;
    v.value = moeda(p);
    try { v.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
    var h = v.parentNode.querySelector('.frx-precohint');
    if (!h) { h = document.createElement('div'); h.className = 'frx-precohint'; (v.closest('div') || v.parentNode).appendChild(h); }
    h.textContent = '✓ Preço da tabela para ' + d.value.trim();
    setTimeout(function () { if (h) h.remove(); }, 6000);
  }
  document.addEventListener('change', function (e) { CAMPOS_PRECO.forEach(function (c) { if (e.target && e.target.id === c[0]) aplicarPreco(c[0], c[1]); }); }, true);
  document.addEventListener('focusout', function (e) { CAMPOS_PRECO.forEach(function (c) { if (e.target && e.target.id === c[0]) setTimeout(function () { aplicarPreco(c[0], c[1]); }, 120); }); }, true);

  /* =====================================================================
     8) FICHA DO CLIENTE   |   10) COBRANÇA DE PENDENTES
     ===================================================================== */
  function rotasDoCliente(nome) { var n = norm(nome); return rotas().filter(function (r) { return norm(r.cliente) === n; }); }
  function textoCobranca(nome, pend) {
    var pix = CFG.pix || {};
    var linhas = pend.slice().sort(function (a, b) { return String(a.data).localeCompare(String(b.data)); }).slice(0, 20).map(function (r) {
      return '• ' + dataBR(r.data) + ' — ' + (r.destino || r.origem || 'serviço') + ': ' + moeda(r.valor);
    });
    var total = pend.reduce(function (s, r) { return s + (Number(r.valor) || 0); }, 0);
    return 'Olá ' + nome + '! Tudo bem? 😊\n\nSegue o resumo dos serviços da FAST em aberto:\n' + linhas.join('\n') +
      (pend.length > 20 ? '\n… e mais ' + (pend.length - 20) + ' serviço(s)' : '') +
      '\n\n*Total: ' + moeda(total) + '*' +
      (pix.chave ? '\n\nPIX: ' + pix.chave + (pix.nome ? ' (' + pix.nome + ')' : '') : '') +
      '\n\nQualquer dúvida, é só chamar. Obrigado!';
  }
  W.fastFichaCliente = function (nome) {
    var rs = rotasDoCliente(nome).sort(function (a, b) { return String(b.data || '').localeCompare(String(a.data || '')); });
    var tot = 0, rec = 0, pen = 0, dests = {};
    rs.forEach(function (r) { var v = Number(r.valor) || 0; tot += v; if (pago(r)) rec += v; else pen += v; var d = String(r.destino || '').trim(); if (d) dests[d] = (dests[d] || 0) + 1; });
    var top = Object.keys(dests).sort(function (a, b) { return dests[b] - dests[a]; }).slice(0, 3);
    var c = acharCliente(nome) || {};
    var pend = rs.filter(function (r) { return !pago(r); });
    var html = '<div class="frx-muted" style="margin-bottom:10px">' + esc([c.whatsapp || c.telefone, c.email].filter(Boolean).join(' • ') || 'Sem contato cadastrado') + '</div>' +
      '<div class="frx-kpis">' +
      '<div class="frx-kpi"><small>Rotas</small><b>' + rs.length + '</b></div>' +
      '<div class="frx-kpi"><small>Faturado</small><b>' + moeda(tot) + '</b></div>' +
      '<div class="frx-kpi"><small>Recebido</small><b>' + moeda(rec) + '</b></div>' +
      '<div class="frx-kpi"><small>A receber</small><b style="color:#dc2626">' + moeda(pen) + '</b></div>' +
      '<div class="frx-kpi"><small>Ticket médio</small><b>' + moeda(rs.length ? tot / rs.length : 0) + '</b></div>' +
      '<div class="frx-kpi"><small>Cliente desde</small><b>' + (rs.length ? dataBR(rs[rs.length - 1].data) : '—') + '</b></div>' +
      '</div>' +
      (top.length ? '<p class="frx-muted">Destinos mais usados: <b>' + top.map(esc).join(', ') + '</b></p>' : '') +
      '<div class="frx-wrap"><table class="frx-tb"><thead><tr><th>Data</th><th>Destino</th><th>Pagamento</th><th>Valor</th></tr></thead><tbody>' +
      rs.slice(0, 60).map(function (r) { return '<tr><td>' + dataBR(r.data) + '</td><td>' + esc(r.destino || '—') + '</td><td>' + (pago(r) ? '✅ Recebido' : '<span class="frx-pill">Pendente</span>') + '</td><td>' + moeda(r.valor) + '</td></tr>'; }).join('') +
      '</tbody></table></div>' + (rs.length > 60 ? '<p class="frx-muted">Mostrando as 60 mais recentes de ' + rs.length + '.</p>' : '');
    var bts = [{ txt: 'Fechar', cls: 'sec', fn: function (f) { f(); } },
      { txt: '📲 Enviar acompanhamento', cls: 'sec', fn: function () { abrirWhats(telefoneDe(nome), 'Olá ' + nome + '! Acompanhe suas entregas e o histórico com a FAST pelo app: ' + LINK_CLIENTE); } }];
    if (pend.length) bts.push({ txt: '💬 Cobrar ' + moeda(pen), cls: 'wa', fn: function () { abrirWhats(telefoneDe(nome), textoCobranca(nome, pend)); } });
    janela('👤 ' + nome, html, bts);
  };

  /* 5.4.5 — "A receber (total)" virou botão: mostra TODAS as rotas pendentes (as mesmas que
     entram na soma do card), agrupadas por cliente, com o total de cada um. Tocar numa rota abre
     a rota para editar/marcar como recebida. */
  /* 5.4.6 — RECEBER PAGAMENTO direto na lista de pendentes (uma rota ou tudo do cliente).
     Faz o mesmo que tocar no selo "Pendente" da rota: marca Recebido, atualiza as Rotas do Dia,
     salva e envia na hora para os outros aparelhos. Tem "Desfazer" por alguns segundos. */
  function marcarRecebido(ids, forma) {
    var agora = new Date().toISOString(), antes = [], set = {};
    ids.forEach(function (i) { set[String(i)] = 1; });
    (bd().rotas || []).forEach(function (r) {
      if (!r || !set[String(r.id)] || pago(r)) return;
      antes.push({ id: String(r.id), status: r.status, pagamento: r.pagamento, dataPagamento: r.dataPagamento });
      r.status = 'Recebido'; if (forma) r.pagamento = forma; else if (!r.pagamento) r.pagamento = 'PIX';
      r.dataPagamento = agora; r.updatedAt = agora;
    });
    acertarSeq(antes.map(function (a) { return a.id; }), 'Recebido');
    gravar();
    var quer = {}; antes.forEach(function (a) { quer[a.id] = { status: 'Recebido', pagamento: forma || null }; });
    garantir(quer);
    return antes;
  }
  /* uma sincronização que já estava em andamento pode trazer de volta o estado de segundos atrás;
     por 30 s, se isso acontecer, o que a pessoa escolheu é aplicado de novo (e sobe com carimbo novo). */
  var GARANTIR = {}, tGarantir = 0;
  function garantir(quer) {
    var ate = Date.now() + 30000;
    Object.keys(quer).forEach(function (k) { GARANTIR[k] = { st: quer[k].status, pg: quer[k].pagamento, ate: ate }; });
    if (tGarantir) return;
    tGarantir = setInterval(function () {
      var agora = Date.now(), mudou = [], vivos = 0;
      (bd().rotas || []).forEach(function (r) {
        var g = r && GARANTIR[String(r.id)]; if (!g) return;
        if (agora > g.ate) { delete GARANTIR[String(r.id)]; return; }
        vivos++;
        if (String(r.status || '') !== g.st) { r.status = g.st; if (g.pg) r.pagamento = g.pg; r.updatedAt = new Date().toISOString(); mudou.push(String(r.id)); }
      });
      if (mudou.length) { acertarSeq(mudou, null, (function () { var m = {}; mudou.forEach(function (k) { m[k] = { status: GARANTIR[k].st }; }); return m; })()); try { salvarStorage(); } catch (e) {} try { if (typeof renderizar === 'function') renderizar(); } catch (e) {} }
      if (!vivos && !Object.keys(GARANTIR).length) { clearInterval(tGarantir); tGarantir = 0; }
    }, 400);
  }
  function desfazerRecebido(antes) {
    var agora = new Date().toISOString(), mapa = {};
    antes.forEach(function (a) { mapa[a.id] = a; });
    (bd().rotas || []).forEach(function (r) {
      var a = r && mapa[String(r.id)]; if (!a) return;
      r.status = a.status || 'Pendente'; r.pagamento = a.pagamento; r.dataPagamento = a.dataPagamento; r.updatedAt = agora;
    });
    acertarSeq(Object.keys(mapa), null, mapa);
    gravar();
    var quer = {}; Object.keys(mapa).forEach(function (k) { quer[k] = { status: mapa[k].status || 'Pendente', pagamento: mapa[k].pagamento || null }; });
    garantir(quer);
  }
  function acertarSeq(ids, st, mapa) {
    var set = {}; ids.forEach(function (i) { set[String(i)] = 1; });
    var seq = bd().sequencias || {};
    Object.keys(seq).forEach(function (d) { (seq[d] || []).forEach(function (it) {
      if (it && it.rotaId != null && set[String(it.rotaId)]) it.statusPagamento = st || ((mapa[String(it.rotaId)] || {}).status || 'Pendente');
    }); });
  }
  function gravar() {
    try { salvarStorage(); } catch (e) {}
    try { if (typeof renderizar === 'function') renderizar(); } catch (e) {}
    try { if (typeof renderizarSequencia === 'function') renderizarSequencia(); } catch (e) {}
    try { if (typeof sincronizarAgora === 'function') sincronizarAgora(); } catch (e) {}
    try { if (typeof atualizarAppBadge === 'function') atualizarAppBadge(); } catch (e) {}
    try { painelFerramentas(); } catch (e) {}
  }
  function avisoDesfazer(msg, antes, depois) {
    var t = document.getElementById('frxDesfazer'); if (t) t.remove();
    t = document.createElement('div'); t.id = 'frxDesfazer'; t.setAttribute('role', 'status');
    t.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:2147483002;max-width:520px;margin:0 auto;display:flex;gap:10px;align-items:center;padding:12px 14px;border-radius:14px;background:#14532d;color:#fff;font:600 14px/1.3 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35)';
    t.innerHTML = '<div style="flex:1"></div><button type="button" style="flex:none;min-height:40px;padding:0 14px;border:0;border-radius:10px;background:#fff;color:#14532d;font-weight:800">Desfazer</button>';
    t.firstChild.textContent = msg;
    t.querySelector('button').onclick = function () { t.remove(); desfazerRecebido(antes); aviso('Recebimento desfeito — voltou para Pendente.', 'info'); if (depois) depois(); };
    document.body.appendChild(t);
    setTimeout(function () { try { t.remove(); } catch (e) {} }, 9000);
  }
  // pergunta a forma de pagamento e confirma
  function confirmarRecebimento(titulo, rs, depois) {
    var tot = rs.reduce(function (a, r) { return a + (Number(r.valor) || 0); }, 0);
    var formaAtual = (rs[0] && rs[0].pagamento) || 'PIX';
    var formas = ['PIX', 'Dinheiro', 'Cartão', 'Transferência'];
    var html = '<p style="margin:0 0 10px"><b>' + esc(titulo) + '</b><br><span class="frx-muted">' + rs.length + ' rota(s) · </span><b style="color:#15803d">' + moeda(tot) + '</b></p>' +
      '<p class="frx-muted" style="margin:0 0 8px">Como foi pago?</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">' +
      formas.map(function (f) { return '<button type="button" class="frx-btn ' + (f === formaAtual ? 'wa' : 'sec') + '" data-forma="' + esc(f) + '" style="min-height:48px">' + esc(f) + '</button>'; }).join('') + '</div>';
    var j = janela('✅ Confirmar recebimento', html, [{ txt: 'Cancelar', cls: 'sec', fn: function (f) { f(); } }]);
    j.corpo.addEventListener('click', function (e) {
      var b = e.target.closest('[data-forma]'); if (!b) return;
      var forma = b.getAttribute('data-forma');
      var antes = marcarRecebido(rs.map(function (r) { return r.id; }), forma);
      j.fechar();
      if (typeof notifEnviar === 'function') try { notifEnviar('Pagamento Recebido', titulo + ' — ' + moeda(tot) + ' (' + forma + ')'); } catch (er) {}
      avisoDesfazer('✅ Recebido: ' + moeda(tot) + ' (' + forma + ')', antes, depois);
      if (depois) depois();
    });
  }

  /* 5.5.3: toque no nome do cliente -> aba Rotas já filtrada pelo nome + pagamento Pendente (sem filtrar à mão) */
  W.fastVerRotasDoCliente = function (nome) {
    try {
      function set(id, v) { var el = document.getElementById(id); if (el) el.value = v; }
      set('filtroNome', nome === 'Sem cliente' ? '' : nome);
      set('filtroStatus', 'Pendente');
      ['filtroDataInicio', 'filtroDataFim', 'filtroRotaOrigem', 'filtroRotaDestino'].forEach(function (id) { set(id, ''); });
      ['filtroTipoVolume', 'filtroStatusRota', 'filtroModo'].forEach(function (id) { set(id, 'TODOS'); });
      if (typeof W.trocarAba === 'function') W.trocarAba(null, 'rotas');
      if (typeof W.renderizar === 'function') W.renderizar();
      setTimeout(function () {
        var m = document.querySelector('main'); if (m) m.scrollTop = 0;
        try { window.scrollTo(0, 0); } catch (e) {}
      }, 80);
    } catch (e) { try { console.warn('fastVerRotasDoCliente:', e); } catch (x) {} }
  };

  W.fastPendentesReceber = function (rolar) {
    var grupos = {}, total = 0, qtd = 0;
    rotas().forEach(function (r) {
      if (pago(r)) return;
      var v = Number(r.valor) || 0; total += v; qtd++;
      var nome = String(r.cliente || '').trim() || 'Sem cliente';
      var k = norm(nome) || 'sem cliente';
      var g = grupos[k] || (grupos[k] = { nome: nome, total: 0, rotas: [] });
      g.total += v; g.rotas.push(r);
    });
    var lista = Object.keys(grupos).map(function (k) { return grupos[k]; }).sort(function (a, b) { return b.total - a.total; });
    lista.forEach(function (g) { g.rotas.sort(function (a, b) { return String(a.data || '').localeCompare(String(b.data || '')); }); });
    var ref = [];
    var html = '<div class="frx-kpis"><div class="frx-kpi"><small>A receber</small><b style="color:#dc2626">' + moeda(total) + '</b></div>' +
      '<div class="frx-kpi"><small>Rotas pendentes</small><b>' + qtd + '</b></div><div class="frx-kpi"><small>Clientes</small><b>' + lista.length + '</b></div></div>' +
      (lista.map(function (g, gi) {
        return '<div style="border:1px solid var(--border,#e2e8f0);border-radius:14px;margin:0 0 10px;overflow:hidden">' +
          '<div style="display:flex;align-items:center;gap:8px;padding:10px 12px;background:rgba(220,38,38,.06)"><div style="flex:1;min-width:0"><b data-pnome="' + gi + '" title="Ver as rotas pendentes deste cliente" style="cursor:pointer;text-decoration:underline;text-decoration-style:dotted;text-underline-offset:3px">' + esc(g.nome) + '</b><div class="frx-muted">' + g.rotas.length + ' rota(s) · desde ' + dataBR(g.rotas[0].data) + '</div></div>' +
          '<b style="color:#dc2626;white-space:nowrap">' + moeda(g.total) + '</b>' +
          '</div><div style="display:flex;gap:8px;flex-wrap:wrap;padding:0 12px 10px;background:rgba(220,38,38,.06)">' +
          '<button type="button" class="frx-btn pq" data-prec="' + gi + '" style="background:#15803d;color:#fff;border-color:#15803d">✅ Recebeu tudo (' + moeda(g.total) + ')</button>' +
          (g.nome !== 'Sem cliente' && telefoneDe(g.nome) ? '<button type="button" class="frx-btn wa pq" data-pcob="' + gi + '">💬 Cobrar</button>' : '') + '</div>' +
          g.rotas.map(function (r) {
            var i = ref.push(r) - 1;
            return '<div data-prota="' + i + '" style="display:flex;gap:10px;align-items:center;padding:9px 12px;border-top:1px solid var(--border,#e2e8f0);cursor:pointer">' +
              '<div style="width:52px;flex:none;font-weight:700">' + esc(dataBR(r.data).slice(0, 5)) + '</div>' +
              '<div style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc((r.origem || '—') + ' → ' + (r.destino || '—')) + (r.status ? ' <span class="frx-pill">' + esc(r.status) + '</span>' : '') + '</div>' +
              '<div style="white-space:nowrap;font-weight:700">' + moeda(r.valor) + '</div>' +
              '<button type="button" data-precr="' + i + '" title="Marcar esta rota como recebida" aria-label="Recebido" style="flex:none;min-width:44px;min-height:40px;border-radius:10px;border:1px solid #15803d;background:#f0fdf4;color:#15803d;font-weight:800;cursor:pointer">✅</button></div>';
          }).join('') + '</div>';
      }).join('') || '<p class="frx-muted">Nenhum valor pendente. 🎉</p>');
    var j = janela('💰 Pendentes a receber', html, [
      { txt: 'Fechar', cls: 'sec', fn: function (f) { f(); } },
      { txt: '💬 Cobrança (WhatsApp + PIX)', cls: 'wa', fn: function (f) { f(); W.fastCobranca(); } }
    ]);
    function reabrir() { var y = j.corpo.scrollTop; j.fechar(); W.fastPendentesReceber(y); }
    if (rolar) setTimeout(function () { j.corpo.scrollTop = rolar; }, 0);
    j.corpo.addEventListener('click', function (e) {
      var pn = e.target.closest('[data-pnome]');
      if (pn) { var gn = lista[+pn.getAttribute('data-pnome')]; j.fechar(); W.fastVerRotasDoCliente(gn.nome); return; }
      var rc = e.target.closest('[data-prec]');
      if (rc) { var gg = lista[+rc.getAttribute('data-prec')]; confirmarRecebimento(gg.nome, gg.rotas.slice(), reabrir); return; }
      var rr = e.target.closest('[data-precr]');
      if (rr) { var ro = ref[+rr.getAttribute('data-precr')]; confirmarRecebimento((ro.cliente || 'Sem cliente') + ' · ' + dataBR(ro.data), [ro], reabrir); return; }
      var c = e.target.closest('[data-pcob]');
      if (c) { var g = lista[+c.getAttribute('data-pcob')]; abrirWhats(telefoneDe(g.nome), textoCobranca(g.nome, g.rotas)); return; }
      var l = e.target.closest('[data-prota]');
      if (l) {
        var r = ref[+l.getAttribute('data-prota')];
        /* 5.7.18: tocar na rota fecha a lista e abre o CARD dela na aba Rotas do Dia
           (troca para a data da rota se for outra). Se a rota não estiver na fila de nenhum dia,
           cai na janela Editar Rota por cima da lista, como antes. */
        var seqs = (bd().sequencias || {}), achada = null;
        Object.keys(seqs).forEach(function (d) {
          if (achada || !Array.isArray(seqs[d])) return;
          var it = seqs[d].filter(function (x) { return x && String(x.rotaId) === String(r.id); })[0];
          if (it) achada = { data: d, id: it.id };
        });
        if (achada) {
          j.fechar();
          try { if (typeof W.trocarAba === 'function') W.trocarAba(null, 'rotasDia'); } catch (e1) {}
          var dp = document.getElementById('dpDataSequencia');
          if (dp && dp.value !== achada.data) {
            dp.value = achada.data;
            try { if (typeof W.carregarSequenciaDia === 'function') W.carregarSequenciaDia(); } catch (e2) {}
          }
          [250, 700].forEach(function (ms, n) {
            setTimeout(function () {
              try {
                var c = document.querySelector('#containerSequencia .seq-item[data-item-id="' + String(achada.id).replace(/["\\]/g, '') + '"]');
                if (c || n) W.fastIrParaCardRota([achada.id, r.id]);
              } catch (e3) {}
            }, ms);
          });
          return;
        }
        try { if (typeof abrirModalEditarRota === 'function') abrirModalEditarRota(String(r.id)); } catch (er) {}
        var modal = document.getElementById('modalEditarRota');
        if (!modal || !modal.classList.contains('active')) return;
        modal.style.setProperty('z-index', '2147482500', 'important');
        var obs = new MutationObserver(function () {
          if (modal.classList.contains('active')) return;
          obs.disconnect();
          modal.style.removeProperty('z-index');
          var y = j.corpo.scrollTop;
          j.fechar();
          W.fastPendentesReceber(y);
        });
        obs.observe(modal, { attributes: true, attributeFilter: ['class'] });
      }
    });
  };

  W.fastCobranca = function () {
    var porCli = {};
    rotas().forEach(function (r) { if (pago(r)) return; var k = norm(r.cliente); if (!k) return; var e = porCli[k] || (porCli[k] = { nome: r.cliente, total: 0, rotas: [], antiga: '9999' }); e.total += Number(r.valor) || 0; e.rotas.push(r); if (String(r.data || '') < e.antiga) e.antiga = String(r.data || ''); });
    var lista = Object.keys(porCli).map(function (k) { return porCli[k]; }).filter(function (e) { return e.total > 0; }).sort(function (a, b) { return b.total - a.total; });
    var total = lista.reduce(function (s, e) { return s + e.total; }, 0);
    var pix = CFG.pix || {};
    var html = '<div class="frx-kpis"><div class="frx-kpi"><small>A receber</small><b style="color:#dc2626">' + moeda(total) + '</b></div><div class="frx-kpi"><small>Clientes devendo</small><b>' + lista.length + '</b></div></div>' +
      '<div class="frx-row"><label style="width:100%">Chave PIX que vai na mensagem</label><input class="frx-in" id="frxPixChave" placeholder="CPF, CNPJ, e-mail, celular ou chave aleatória" value="' + esc(pix.chave || '') + '" style="flex:2;min-width:180px"><input class="frx-in" id="frxPixNome" placeholder="Nome do recebedor" value="' + esc(pix.nome || '') + '" style="flex:1;min-width:120px"><button type="button" class="frx-btn pq" id="frxPixSalvar">Salvar PIX</button></div>' +
      '<div class="frx-wrap"><table class="frx-tb"><thead><tr><th>Cliente</th><th>Rotas</th><th>Desde</th><th>Total</th><th></th></tr></thead><tbody>' +
      (lista.map(function (e, i) {
        return '<tr><td><b>' + esc(e.nome) + '</b>' + (telefoneDe(e.nome) ? '' : '<div class="frx-muted">sem WhatsApp</div>') + '</td><td>' + e.rotas.length + '</td><td>' + dataBR(e.antiga) + '</td><td><b>' + moeda(e.total) + '</b></td>' +
          '<td style="white-space:nowrap"><button type="button" class="frx-btn wa pq" data-cob="' + i + '">💬 Cobrar</button> <button type="button" class="frx-btn sec pq" data-fic="' + i + '">Ficha</button></td></tr>';
      }).join('') || '<tr><td colspan="5" class="frx-muted">Nenhum valor pendente. 🎉</td></tr>') +
      '</tbody></table></div>';
    var j = janela('💰 Cobrança de pendentes', html, [{ txt: 'Fechar', cls: 'sec', fn: function (f) { f(); } }]);
    j.corpo.addEventListener('click', function (e) {
      var a = e.target.getAttribute('data-cob'), b = e.target.getAttribute('data-fic');
      if (a != null) { var x = lista[+a]; abrirWhats(telefoneDe(x.nome), textoCobranca(x.nome, x.rotas)); }
      if (b != null) W.fastFichaCliente(lista[+b].nome);
    });
    $('frxPixSalvar').onclick = async function () { await cfgSalvar('pix', { chave: $('frxPixChave').value.trim(), nome: $('frxPixNome').value.trim() }); aviso('Chave PIX salva.'); };
  };

  // botão "Histórico" em cada cliente da aba Clientes
  function botoesClientes() {
    var tb = $('tabelaClientesBody'); if (!tb) return;
    tb.querySelectorAll('input.cli-sel-linha[data-cli-nome]').forEach(function (cb) {
      var tr = cb.closest('tr'); if (!tr || tr.querySelector('.frx-cli')) return;
      var td = tr.children[1] || tr.children[0];
      // na MESMA linha dos botões Editar/Excluir (antes ia embaixo e deixava a linha alta)
      var ref = td.querySelector('button:last-of-type') || td.lastElementChild;
      var linha = ref ? ref.parentNode : td;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'frx-cli';
      b.title = 'Histórico do cliente';
      // (os botões desta coluna têm letra "zerada" pelo tema; por isso o tamanho vai no próprio texto)
      b.innerHTML = '<span style="font-size:15px;line-height:1">📊</span><span class="frx-cli-txt" style="font-size:12px;line-height:1"> Histórico</span>';
      var h = ref && ref.offsetHeight ? ref.offsetHeight : 32;
      b.style.cssText = 'height:' + h + 'px;min-height:0;padding:0 10px;margin:0;border-radius:8px;border:1px solid var(--border,#cbd5e1);background:var(--card-bg,#fff);color:inherit;font-weight:700;font-size:12px;white-space:nowrap;display:inline-flex;align-items:center;gap:2px;cursor:pointer;vertical-align:middle';
      // o tema força 30 px e sem espaçamento nos botões desta coluna: este precisa caber o texto
      [['width', 'auto'], ['min-width', 'auto'], ['max-width', 'none'], ['flex', '0 0 auto'], ['padding', '0 10px'], ['overflow', 'visible'], ['justify-content', 'center']]
        .forEach(function (kv) { b.style.setProperty(kv[0], kv[1], 'important'); });
      b.style.setProperty('font-size', '12px', 'important');
      b.onclick = function (ev) { ev.stopPropagation(); W.fastFichaCliente(cb.getAttribute('data-cli-nome')); };
      linha.appendChild(b);
      linha.style.setProperty('display', 'inline-flex', 'important'); linha.style.setProperty('flex-wrap', 'nowrap', 'important');
      linha.style.setProperty('align-items', 'center', 'important'); linha.style.setProperty('gap', '6px', 'important');
      td.style.setProperty('white-space', 'nowrap', 'important');
    });
  }
  // tabela de clientes mais compacta (linhas e colunas com menos espaço sobrando)
  (function () {
    var css = document.createElement('style');
    css.textContent = '#clientesTable th,#clientesTable td{padding-top:6px!important;padding-bottom:6px!important;padding-left:8px!important;padding-right:8px!important}' +
      '#clientesTable td{vertical-align:middle!important}#clientesTable{border-spacing:0!important}' +
      '#clientesTable td .actions-cell{overflow:visible!important;max-width:none!important}' +
      '@media(min-width:701px){#clientesTable tr>td:nth-child(2),#clientesTable tr>th:nth-child(2){min-width:190px!important;width:190px!important;overflow:visible!important}}' +
      '@media(max-width:700px){#clientesTable .frx-cli .frx-cli-txt{display:none}#clientesTable tr>td:nth-child(2){min-width:112px!important;overflow:visible!important}}';
    (document.head || document.documentElement).appendChild(css);
  })();

  /* =====================================================================
     6) AVISAR CLIENTE (acompanhamento) — botão em cada card das Rotas do Dia
     ===================================================================== */
  function itemSeq(id) {
    var seq = bd().sequencias || {}, f = null;
    Object.keys(seq).some(function (d) { return (seq[d] || []).some(function (x) { if (x && String(x.id) === String(id)) { f = x; return true; } return false; }); });
    return f;
  }
  function botoesAvisar() {
    document.querySelectorAll('.seq-item[data-item-id]').forEach(function (card) {
      if (card.querySelector('.frx-av')) return;
      var ref = card.querySelector('.btn-whatsapp'); if (!ref) return;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'btn-secondary frx-av'; b.style.cssText = 'padding:8px 12px;font-size:13px';
      b.innerHTML = '📲 Avisar cliente';
      b.onclick = function (ev) {
        ev.stopPropagation();
        var it = itemSeq(card.getAttribute('data-item-id')); if (!it) return;
        var concl = /CONCLU/i.test(String(it.status || ''));
        var txt = concl
          ? 'Olá ' + (it.cliente || '') + '! ✅ Sua entrega para ' + (it.destino || 'o destino') + ' foi concluída pela FAST.' + (it.dataConclusao ? ' (' + new Date(it.dataConclusao).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + ')' : '') + '\nVeja o histórico e as entregas no app: ' + LINK_CLIENTE
          : 'Olá ' + (it.cliente || '') + '! 🚚 Sua entrega para ' + (it.destino || 'o destino') + ' está a caminho com a FAST' + (it.motorista ? ' (motorista ' + it.motorista + ')' : '') + '.' + (it.codigoRastreio ? '\n📦 Código de rastreio: *' + it.codigoRastreio + '*\nRastreie aqui: ' + W.fastLinkRastreio(it.codigoRastreio) : '') + '\nAcompanhe também pelo app: ' + LINK_CLIENTE;
        abrirWhats(telefoneDe(it.cliente), txt);
      };
      ref.parentNode.appendChild(b);
    });
  }

  /* =====================================================================
     15) GALERIA DE FOTOS POR ROTA (clique na coluna Imagem / Fotos)
     ===================================================================== */
  async function urlFoto(ref) {
    try { if (typeof resolverFotoParaURL === 'function') return await resolverFotoParaURL(ref); } catch (e) {}
    return /^(data:|https?:|blob:)/.test(ref) ? ref : null;
  }
  async function linkPastaDrive(rota) {
    try {
      if (typeof abrirDBFotos !== 'function') return '';
      var db = await abrirDBFotos();
      var led = await new Promise(function (res) { try { var q = db.transaction('driveLedger', 'readonly').objectStore('driveLedger').getAll(); q.onsuccess = function () { res(q.result || []); }; q.onerror = function () { res([]); }; } catch (e) { res([]); } });
      var ids = {}; ids[String(rota.id)] = 1;
      var seq = bd().sequencias || {}; Object.keys(seq).forEach(function (d) { (seq[d] || []).forEach(function (it) { if (it && String(it.rotaId) === String(rota.id)) ids[String(it.id)] = 1; }); });
      var e = led.filter(function (x) { return ids[String(x.itemId || '')] && (x.driveFolderLink || x.driveFolderId); })[0];
      return e ? (e.driveFolderLink || 'https://drive.google.com/drive/folders/' + encodeURIComponent(e.driveFolderId)) : '';
    } catch (e) { return ''; }
  }
  W.fastGaleriaRota = async function (id) {
    var r = (bd().rotas || []).filter(function (x) { return String(x.id) === String(id); })[0]; if (!r) return;
    try { if (W.fastReconciliarFotos) W.fastReconciliarFotos(); } catch (e) {}
    var fotos = (Array.isArray(r.fotos) ? r.fotos : (r.foto ? [r.foto] : [])).filter(Boolean);
    var div = document.createElement('div');
    div.innerHTML = '<p class="frx-muted" style="margin:0 0 10px">' + esc(r.cliente || '') + ' · ' + esc(r.destino || '') + ' · ' + dataBR(r.data) + '</p>' +
      (fotos.length ? '<div class="frx-fotos">' + fotos.map(function (f, i) { return '<figure data-i="' + i + '"><span class="frx-muted">carregando…</span></figure>'; }).join('') + '</div>' : '<p>Nenhuma foto nesta rota ainda.</p>');
    var urls = [];
    var pasta = await linkPastaDrive(r);
    var bts = [{ txt: 'Fechar', cls: 'sec', fn: function (f) { f(); } }];
    if (pasta) bts.push({ txt: '📁 Abrir pasta no Drive', cls: 'sec', fn: function () { W.open(pasta, '_blank'); } });
    if (fotos.length) bts.push({ txt: '⬇️ Baixar todas', cls: 'ok', fn: function () {
      urls.forEach(function (u, i) { if (!u) return; setTimeout(function () { var a = document.createElement('a'); a.href = u; a.download = (r.cliente || 'rota') + ' - ' + dataBR(r.data).replace(/\//g, '-') + ' - Foto ' + (i + 1) + '.jpg'; document.body.appendChild(a); a.click(); a.remove(); }, i * 400); });
    } });
    var j = janela('🖼️ Fotos da rota (' + fotos.length + ')', div, bts);
    fotos.forEach(function (f, i) {
      urlFoto(f).then(function (u) {
        urls[i] = u;
        var fig = j.corpo.querySelector('figure[data-i="' + i + '"]'); if (!fig) return;
        fig.innerHTML = u ? '<img alt="Foto ' + (i + 1) + '" src="' + esc(u) + '">' : '<span class="frx-muted" style="padding:6px;text-align:center">Ainda subindo para o Drive</span>';
      });
    });
    j.corpo.addEventListener('click', function (e) {
      var fig = e.target.closest && e.target.closest('figure'); if (!fig) return;
      var u = urls[+fig.getAttribute('data-i')]; if (!u) return;
      janela('Foto ' + (+fig.getAttribute('data-i') + 1), '<img src="' + esc(u) + '" style="width:100%;border-radius:12px">', [{ txt: 'Fechar', cls: 'sec', fn: function (f) { f(); } }]);
    });
  };
  document.addEventListener('click', function (e) {
    var cel = e.target.closest && e.target.closest('#tabelaRotasBody td.f63-img, #fastRelatorioRotasBody tr td:nth-child(9)');
    if (!cel) return;
    var tr = cel.closest('tr'); if (!tr) return;
    var id = tr.getAttribute('data-rota-id');
    if (!id) { var b = tr.querySelector('[onclick*="abrirModalEditarRota("]'); var m = b && String(b.getAttribute('onclick')).match(/abrirModalEditarRota\('([^']+)'/); id = m && m[1]; }
    if (id) { e.preventDefault(); e.stopPropagation(); W.fastGaleriaRota(id); }
  }, true);

  /* =====================================================================
     11) FECHAMENTO DO PERÍODO + PDF
     ===================================================================== */
  function segunda(d) { var x = new Date(d); var w = (x.getDay() + 6) % 7; x.setDate(x.getDate() - w); return x; }
  function dadosPeriodo(de, ate) {
    var rs = rotas().filter(function (r) { var d = String(r.data || '').slice(0, 10); return d >= de && d <= ate; });
    var ds = (bd().despesas || []).filter(function (d) { var x = String(d.data || '').slice(0, 10); return x >= de && x <= ate; });
    var de2 = (bd().despesasEmpresa || []).filter(function (d) { var x = String(d.data || d.vencimento || '').slice(0, 10); return x >= de && x <= ate; });
    var fat = 0, rec = 0, porCli = {}, porDia = {};
    rs.forEach(function (r) { var v = Number(r.valor) || 0; fat += v; if (pago(r)) rec += v; var c = r.cliente || '—'; (porCli[c] = porCli[c] || { n: 0, v: 0 }); porCli[c].n++; porCli[c].v += v; var d = String(r.data).slice(0, 10); (porDia[d] = porDia[d] || { n: 0, v: 0 }); porDia[d].n++; porDia[d].v += v; });
    var desp = ds.reduce(function (s, d) { return s + (Number(d.valor) || 0); }, 0) + de2.reduce(function (s, d) { return s + (Number(d.valor) || 0); }, 0);
    return { rs: rs, fat: fat, rec: rec, pen: fat - rec, desp: desp, lucro: fat - desp, porCli: porCli, porDia: porDia, nDesp: ds.length + de2.length };
  }
  function htmlFechamento(de, ate, x) {
    var cl = Object.keys(x.porCli).sort(function (a, b) { return x.porCli[b].v - x.porCli[a].v; });
    var di = Object.keys(x.porDia).sort();
    return '<div class="frx-kpis">' +
      '<div class="frx-kpi"><small>Serviços</small><b>' + x.rs.length + '</b></div>' +
      '<div class="frx-kpi"><small>Faturado</small><b>' + moeda(x.fat) + '</b></div>' +
      '<div class="frx-kpi"><small>Recebido</small><b>' + moeda(x.rec) + '</b></div>' +
      '<div class="frx-kpi"><small>A receber</small><b>' + moeda(x.pen) + '</b></div>' +
      '<div class="frx-kpi"><small>Despesas</small><b>' + moeda(x.desp) + '</b></div>' +
      '<div class="frx-kpi"><small>Resultado</small><b style="color:' + (x.lucro >= 0 ? '#16a34a' : '#dc2626') + '">' + moeda(x.lucro) + '</b></div></div>' +
      '<h4 style="margin:12px 0 6px">Por cliente</h4><div class="frx-wrap"><table class="frx-tb"><thead><tr><th>Cliente</th><th>Serviços</th><th>Valor</th></tr></thead><tbody>' +
      cl.map(function (c) { return '<tr><td>' + esc(c) + '</td><td>' + x.porCli[c].n + '</td><td>' + moeda(x.porCli[c].v) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<h4 style="margin:12px 0 6px">Por dia</h4><div class="frx-wrap"><table class="frx-tb"><thead><tr><th>Dia</th><th>Serviços</th><th>Valor</th></tr></thead><tbody>' +
      di.map(function (d) { return '<tr><td>' + dataBR(d) + '</td><td>' + x.porDia[d].n + '</td><td>' + moeda(x.porDia[d].v) + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function imprimir(titulo, html) {
    var doc = '<!doctype html><html><head><meta charset="utf-8"><title>' + esc(titulo) + '</title><style>body{font-family:Arial,sans-serif;color:#111;margin:24px}h1{font-size:20px}h4{margin:16px 0 6px}.frx-kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.frx-kpi{border:1px solid #ccc;border-radius:8px;padding:8px}.frx-kpi small{display:block;font-size:10px;text-transform:uppercase;color:#555}.frx-kpi b{font-size:15px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border-bottom:1px solid #ddd;padding:6px;text-align:left}th{font-size:10px;text-transform:uppercase;color:#555}</style></head><body><h1>FAST SERVIÇOS — ' + esc(titulo) + '</h1>' + html + '<p style="font-size:10px;color:#777;margin-top:20px">Gerado em ' + new Date().toLocaleString('pt-BR') + '</p></body></html>';
    var f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    document.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(doc); f.contentDocument.close();
    setTimeout(function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { aviso('Este app não permite imprimir. Abra pelo navegador para gerar o PDF.', 'warning'); } setTimeout(function () { f.remove(); }, 60000); }, 400);
  }
  W.fastFechamentoPeriodo = function () {
    var hoje = new Date(), de = hojeISO(segunda(hoje)), ate = hojeISO(hoje);
    var div = document.createElement('div');
    div.innerHTML = '<div class="frx-row"><button type="button" class="frx-btn sec pq" data-p="hoje">Hoje</button><button type="button" class="frx-btn sec pq" data-p="semana">Esta semana</button><button type="button" class="frx-btn sec pq" data-p="semanaant">Semana passada</button><button type="button" class="frx-btn sec pq" data-p="mes">Este mês</button></div>' +
      '<div class="frx-row"><label>De</label><input type="date" class="frx-in" id="frxDe" style="flex:1;min-width:130px"><label>até</label><input type="date" class="frx-in" id="frxAte" style="flex:1;min-width:130px"></div><div id="frxFechBody"></div>';
    var j = janela('🧾 Fechamento do período', div, [
      { txt: 'Fechar', cls: 'sec', fn: function (f) { f(); } },
      { txt: '💬 Resumo no WhatsApp', cls: 'sec', fn: function () {
        var x = dadosPeriodo($('frxDe').value, $('frxAte').value);
        abrirWhats('', '*Fechamento FAST — ' + dataBR($('frxDe').value) + ' a ' + dataBR($('frxAte').value) + '*\nServiços: ' + x.rs.length + '\nFaturado: ' + moeda(x.fat) + '\nRecebido: ' + moeda(x.rec) + '\nA receber: ' + moeda(x.pen) + '\nDespesas: ' + moeda(x.desp) + '\n*Resultado: ' + moeda(x.lucro) + '*');
      } },
      { txt: '📄 Gerar PDF', cls: 'ok', fn: function () {
        var a = $('frxDe').value, b = $('frxAte').value;
        imprimir('Fechamento ' + dataBR(a) + ' a ' + dataBR(b), htmlFechamento(a, b, dadosPeriodo(a, b)));
      } }
    ]);
    function desenhar() { $('frxFechBody').innerHTML = htmlFechamento($('frxDe').value, $('frxAte').value, dadosPeriodo($('frxDe').value, $('frxAte').value)); }
    $('frxDe').value = de; $('frxAte').value = ate; desenhar();
    $('frxDe').onchange = desenhar; $('frxAte').onchange = desenhar;
    j.corpo.addEventListener('click', function (e) {
      var p = e.target.getAttribute && e.target.getAttribute('data-p'); if (!p) return;
      var h = new Date(), a, b = hojeISO(h);
      if (p === 'hoje') a = b;
      if (p === 'semana') a = hojeISO(segunda(h));
      if (p === 'semanaant') { var s = segunda(h); s.setDate(s.getDate() - 7); a = hojeISO(s); var f = new Date(s); f.setDate(f.getDate() + 6); b = hojeISO(f); }
      if (p === 'mes') a = b.slice(0, 8) + '01';
      $('frxDe').value = a; $('frxAte').value = b; desenhar();
    });
  };

  /* =====================================================================
     3) ALERTA DE ROTA ATRASADA (Rotas do Dia de hoje)
     ===================================================================== */
  var ALERTA_KEY = 'fast68_alertas_atraso';
  function checarAtrasos() {
    if (typeof W.fastEstadoPrazoRota !== 'function') return;
    var hoje = hojeISO(), lista = (bd().sequencias || {})[hoje] || [];
    var ja = {}; try { ja = JSON.parse(localStorage.getItem(ALERTA_KEY) || '{}'); } catch (e) {}
    if (ja.dia !== hoje) ja = { dia: hoje, ids: {} };
    var novos = [];
    lista.forEach(function (it) {
      if (!it || it.teste || ja.ids[it.id]) return;
      var rota = it.rotaId ? (bd().rotas || []).filter(function (r) { return String(r.id) === String(it.rotaId); })[0] : null;
      var st; try { st = W.fastEstadoPrazoRota(it, rota, hoje); } catch (e) { return; }
      if (st && st.classe === 'vermelho') { ja.ids[it.id] = 1; novos.push(it); }
    });
    try { localStorage.setItem(ALERTA_KEY, JSON.stringify(ja)); } catch (e) {}
    if (!novos.length) return;
    var txt = novos.length === 1 ? '⏰ Rota atrasada: ' + (novos[0].cliente || '') + ' → ' + (novos[0].destino || '') : '⏰ ' + novos.length + ' rotas do dia estão atrasadas';
    aviso(txt, 'warning');
    try { if (W.Notification && Notification.permission === 'granted') new Notification('FAST — rota atrasada', { body: txt.replace('⏰ ', '') }); } catch (e) {}
  }
  setInterval(checarAtrasos, 120000);
  W.addEventListener('load', function () { setTimeout(checarAtrasos, 15000); });

  /* =====================================================================
     20) BACKUP SEMANAL NO GOOGLE DRIVE (dados, sem as fotos)
     ===================================================================== */
  var PASTA_BKP = 'FAST - Backups semanais', bkpRodando = false;
  function driveTk() {
    try {
      var exp = Number(localStorage.getItem('fast_drive_access_token_expires_at') || 0);
      var t = sessionStorage.getItem('fast_drive_access_token') || localStorage.getItem('fast_drive_access_token') || '';
      return t && (!exp || Date.now() < exp) ? t : '';
    } catch (e) { return ''; }
  }
  async function gapi(url, opt, tk) { opt = opt || {}; opt.headers = Object.assign({ Authorization: 'Bearer ' + tk }, opt.headers || {}); var r = await fetch(url, opt); if (!r.ok) throw new Error('Drive ' + r.status); return r.json(); }
  async function backupSemanal(forcar) {
    if (bkpRodando) return;
    var tk = driveTk(); if (!tk || !navigator.onLine) { if (forcar) aviso('Google Drive não conectado neste aparelho.', 'warning'); return; }
    try { var ult = Number(localStorage.getItem('fast68_bkp_check') || 0); if (!forcar && Date.now() - ult < 6 * 3600000) return; } catch (e) {}
    bkpRodando = true;
    try {
      localStorage.setItem('fast68_bkp_check', String(Date.now()));
      var pai = localStorage.getItem('fast_drive_folder_id') || ((bd().integracoes || {}).googleDrive || {}).folderId || '';
      var q = "name='" + PASTA_BKP + "' and mimeType='application/vnd.google-apps.folder' and trashed=false" + (pai ? " and '" + pai + "' in parents" : '');
      var j = await gapi('https://www.googleapis.com/drive/v3/files?spaces=drive&fields=files(id)&q=' + encodeURIComponent(q), {}, tk);
      var pasta = j.files && j.files[0] && j.files[0].id;
      if (!pasta) pasta = (await gapi('https://www.googleapis.com/drive/v3/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pai ? { name: PASTA_BKP, mimeType: 'application/vnd.google-apps.folder', parents: [pai] } : { name: PASTA_BKP, mimeType: 'application/vnd.google-apps.folder' }) }, tk)).id;
      var lst = await gapi('https://www.googleapis.com/drive/v3/files?spaces=drive&orderBy=createdTime desc&fields=files(id,name,createdTime)&q=' + encodeURIComponent("'" + pasta + "' in parents and trashed=false"), {}, tk);
      var arqs = lst.files || [];
      if (!forcar && arqs[0] && Date.now() - Date.parse(arqs[0].createdTime) < 7 * 86400000) { localStorage.setItem('fast68_bkp_ultimo', arqs[0].createdTime); return; }
      var dados = JSON.stringify(bd(), function (k, v) { return (typeof v === 'string' && v.length > 2000 && /^data:/.test(v)) ? '[foto]' : v; });
      var nome = 'FAST-backup-' + hojeISO() + '.json', bdr = 'frxbkp' + Date.now();
      var corpo = '--' + bdr + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify({ name: nome, parents: [pasta] }) + '\r\n--' + bdr + '\r\nContent-Type: application/json\r\n\r\n' + dados + '\r\n--' + bdr + '--';
      await gapi('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + bdr }, body: corpo }, tk);
      localStorage.setItem('fast68_bkp_ultimo', new Date().toISOString());
      // mantém só os 8 mais recentes
      for (var i = 7; i < arqs.length; i++) { try { await fetch('https://www.googleapis.com/drive/v3/files/' + arqs[i].id, { method: 'PATCH', headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) }); } catch (e) {} }
      if (forcar) aviso('Backup salvo no Google Drive (' + PASTA_BKP + ').');
    } catch (e) { if (forcar) aviso('Não foi possível salvar o backup agora: ' + e.message, 'error'); }
    finally { bkpRodando = false; }
  }
  W.fastBackupAgora = function () { return backupSemanal(true); };
  setInterval(function () { backupSemanal(false); }, 30 * 60000);
  W.addEventListener('load', function () { setTimeout(function () { backupSemanal(false); }, 60000); });

  /* =====================================================================
     18) BLOQUEIO POR PIN (alternativa à biometria)
     ===================================================================== */
  var PIN_KEY = 'fast68_pin_v1', saiuEm = 0, pinAberto = false;
  function pinCfg() { try { return JSON.parse(localStorage.getItem(PIN_KEY) || 'null'); } catch (e) { return null; } }
  async function hashPin(pin, sal) {
    var dados = new TextEncoder().encode(sal + ':' + pin);
    var h = await crypto.subtle.digest('SHA-256', dados);
    return Array.prototype.map.call(new Uint8Array(h), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  function tecladoPin(titulo, sub, aoConfirmar, permitirSair) {
    if (pinAberto) return; pinAberto = true;
    var d = document.createElement('div'); d.id = 'frxPin';
    d.innerHTML = '<div class="c"><div style="font-size:42px">🔒</div><h2></h2><p></p><div class="dots"></div><div class="kp"></div><div class="err"></div>' + (permitirSair ? '<button class="lk" type="button" id="frxPinSair">Esqueci o PIN — entrar com e-mail e senha</button>' : '<button class="lk" type="button" id="frxPinCanc">Cancelar</button>') + '</div>';
    d.querySelector('h2').textContent = titulo; d.querySelector('p').textContent = sub;
    try { d.setAttribute('popover', 'manual'); d.style.cssText = 'margin:0;border:0;width:100vw;height:100vh;height:100dvh;max-width:none;max-height:none;'; } catch (e) {}
    d.style.setProperty('visibility', 'visible', 'important');
    document.body.appendChild(d); try { if (d.showPopover) d.showPopover(); } catch (e) {}
    var digitado = '', tam = 6;
    var dots = d.querySelector('.dots'), kp = d.querySelector('.kp'), err = d.querySelector('.err');
    function pintar() { dots.innerHTML = ''; for (var i = 0; i < Math.max(4, digitado.length); i++) { var x = document.createElement('i'); if (i < digitado.length) x.className = 'on'; dots.appendChild(x); } }
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'OK', '0', '⌫'].forEach(function (k) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = k;
      b.onclick = async function () {
        err.textContent = '';
        if (k === '⌫') digitado = digitado.slice(0, -1);
        else if (k === 'OK') {
          if (digitado.length < 4) { err.textContent = 'Use de 4 a 6 números.'; return; }
          var r = await aoConfirmar(digitado);
          if (r === true) { fechar(); return; }
          err.textContent = r || 'PIN incorreto.'; digitado = '';
        } else if (digitado.length < tam) digitado += k;
        pintar();
      };
      kp.appendChild(b);
    });
    function fechar() { pinAberto = false; d.remove(); }
    var sair = d.querySelector('#frxPinSair');
    if (sair) sair.onclick = function () { try { localStorage.removeItem(PIN_KEY); localStorage.removeItem('fast_supa_session'); } catch (e) {} location.reload(); };
    var canc = d.querySelector('#frxPinCanc'); if (canc) canc.onclick = fechar;
    pintar();
  }
  function travarPin() {
    var c = pinCfg(); if (!c || !c.hash || pinAberto) return;
    var erros = 0;
    tecladoPin('FAST', 'Digite seu PIN para continuar', async function (pin) {
      if (await hashPin(pin, c.sal) === c.hash) return true;
      erros++; if (erros >= 5) { await new Promise(function (r) { setTimeout(r, 30000); }); erros = 0; return 'Muitas tentativas. Tente de novo.'; }
      return 'PIN incorreto.';
    }, true);
  }
  W.fastConfigurarPin = function () {
    var c = pinCfg();
    var html = '<p>' + (c ? '✅ O bloqueio por PIN está <b>ativado</b> neste aparelho.' : 'Com o PIN, o app pede uma senha numérica rápida ao abrir e ao voltar depois de alguns minutos — útil onde a biometria não funciona.') + '</p>' +
      '<div class="frx-row"><label style="width:100%">Pedir o PIN depois de ficar fora do app por</label><select class="frx-in" id="frxPinTempo"><option value="0">Imediatamente</option><option value="1">1 minuto</option><option value="2">2 minutos</option><option value="5">5 minutos</option><option value="15">15 minutos</option></select></div>';
    var bts = [{ txt: 'Fechar', cls: 'sec', fn: function (f) { f(); } }];
    if (c) bts.push({ txt: 'Desativar PIN', cls: 'sec', fn: function (f) { localStorage.removeItem(PIN_KEY); aviso('PIN desativado.'); f(); } });
    bts.push({ txt: c ? 'Trocar PIN' : 'Criar PIN', cls: 'ok', fn: function (f) {
      var tempo = Number($('frxPinTempo').value) || 0; f();
      var primeiro = null;
      tecladoPin('Novo PIN', 'Escolha de 4 a 6 números', async function (pin) {
        if (!primeiro) { primeiro = pin; setTimeout(function () { var p = document.querySelector('#frxPin p'); if (p) p.textContent = 'Digite o mesmo PIN de novo'; }, 0); return 'Confirme o PIN'; }
        if (pin !== primeiro) { primeiro = null; return 'Os PINs não conferem. Comece de novo.'; }
        var sal = Math.random().toString(36).slice(2) + Date.now().toString(36);
        localStorage.setItem(PIN_KEY, JSON.stringify({ sal: sal, hash: await hashPin(pin, sal), minutos: tempo }));
        aviso('PIN ativado neste aparelho.'); return true;
      }, false);
    } });
    var j = janela('🔢 Bloqueio por PIN', html, bts);
    if (c) $('frxPinTempo').value = String(c.minutos || 0);
    $('frxPinTempo').onchange = function () { var x = pinCfg(); if (x) { x.minutos = Number(this.value) || 0; localStorage.setItem(PIN_KEY, JSON.stringify(x)); } };
  };
  document.addEventListener('visibilitychange', function () {
    var c = pinCfg(); if (!c) return;
    if (document.hidden) { saiuEm = Date.now(); return; }
    if (saiuEm && Date.now() - saiuEm >= (Number(c.minutos) || 0) * 60000) travarPin();
    saiuEm = 0;
  });
  function pinAoAbrir() { var c = pinCfg(); if (c && token()) travarPin(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(pinAoAbrir, 300); }, { once: true }); else setTimeout(pinAoAbrir, 300);

  /* =====================================================================
     24) BUSCA COMPLETA (rotas, rotas do dia, clientes, motoristas, despesas)
     ===================================================================== */
  W.fastBuscaCompleta = function () {
    var div = document.createElement('div');
    div.innerHTML = '<input class="frx-in" id="frxBusca" placeholder="Cliente, destino, motorista, despesa, data (dd/mm)…" autocomplete="off"><div id="frxBuscaRes" style="margin-top:10px"></div>';
    var j = janela('🔍 Buscar em tudo', div, [{ txt: 'Fechar', cls: 'sec', fn: function (f) { f(); } }]);
    var res = [];
    function buscar() {
      var q = norm($('frxBusca').value); res = [];
      if (q.length < 2) { $('frxBuscaRes').innerHTML = '<p class="frx-muted">Digite pelo menos 2 letras.</p>'; return; }
      function bate() { for (var i = 0; i < arguments.length; i++) if (norm(arguments[i]).indexOf(q) >= 0) return true; return false; }
      rotas().slice().sort(function (a, b) { return String(b.data || '').localeCompare(String(a.data || '')); }).forEach(function (r) {
        if (bate(r.cliente, r.origem, r.destino, r.descricao, dataBR(r.data))) res.push({ t: 'Rota', i: '🚚', a: r.cliente, b: dataBR(r.data) + ' · ' + (r.origem || '') + ' → ' + (r.destino || '') + ' · ' + moeda(r.valor), go: function () { if (typeof abrirModalEditarRota === 'function') abrirModalEditarRota(String(r.id)); } });
      });
      var seq = bd().sequencias || {};
      Object.keys(seq).sort().reverse().forEach(function (d) { (seq[d] || []).forEach(function (it) {
        if (it && !it.rotaId && bate(it.cliente, it.destino, it.motorista, dataBR(d))) res.push({ t: 'Rota do dia', i: '📅', a: it.cliente, b: dataBR(d) + ' · ' + (it.destino || '') + (it.motorista ? ' · ' + it.motorista : ''), go: function () { try { trocarAba(null, 'rotasDia'); var dp = $('dpDataSequencia'); if (dp) { dp.value = d; dp.dispatchEvent(new Event('change', { bubbles: true })); } } catch (e) {} } });
      }); });
      (bd().clientes || []).forEach(function (c) { if (c && bate(c.nome, c.apelido, c.telefone, c.whatsapp, c.email, c.doc)) res.push({ t: 'Cliente', i: '👤', a: c.nome, b: [c.whatsapp || c.telefone, c.email].filter(Boolean).join(' · '), go: function () { W.fastFichaCliente(c.nome); } }); });
      (bd().motoristas || []).forEach(function (m) { if (m && bate(m.nome, m.cpf, m.telefone, m.placa)) res.push({ t: 'Motorista', i: '🪪', a: m.nome, b: [m.telefone, m.placa].filter(Boolean).join(' · '), go: function () { try { trocarAba(null, 'motoristas'); } catch (e) {} } }); });
      (bd().despesas || []).forEach(function (x) { if (x && bate(x.descricao, x.local, x.categoria, dataBR(x.data))) res.push({ t: 'Despesa', i: '🧾', a: x.descricao || x.categoria, b: dataBR(x.data) + ' · ' + moeda(x.valor), go: function () { try { trocarAba(null, 'despesas'); } catch (e) {} } }); });
      (bd().destinos || []).forEach(function (x) { if (x && bate(x.nome, x.bairro, x.endereco)) res.push({ t: 'Lugar', i: '📍', a: x.nome, b: [x.bairro, x.endereco].filter(Boolean).join(' · '), go: function () { try { trocarAba(null, 'lugares'); } catch (e) {} } }); });
      var tot = res.length; res = res.slice(0, 80);
      $('frxBuscaRes').innerHTML = (res.map(function (x, i) { return '<div data-i="' + i + '" style="display:flex;gap:10px;padding:10px 4px;border-bottom:1px solid var(--border,#e2e8f0);cursor:pointer"><div style="font-size:20px">' + x.i + '</div><div style="min-width:0"><div style="font-weight:700">' + esc(x.a || '—') + ' <span class="frx-muted">· ' + x.t + '</span></div><div class="frx-muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(x.b || '') + '</div></div></div>'; }).join('') || '<p class="frx-muted">Nada encontrado.</p>') + (tot > 80 ? '<p class="frx-muted">Mostrando 80 de ' + tot + '. Refine a busca.</p>' : '');
    }
    $('frxBusca').oninput = buscar; buscar(); setTimeout(function () { $('frxBusca').focus(); }, 80);
    $('frxBuscaRes').addEventListener('click', function (e) { var el = e.target.closest('[data-i]'); if (!el) return; var x = res[+el.getAttribute('data-i')]; j.fechar(); if (x && x.go) x.go(); });
  };

  /* =====================================================================
     22) INDICADORES + painel de ferramentas no Centro de Operações
     ===================================================================== */
  function kpisHtml() {
    var h = hojeISO(), mes = h.slice(0, 7), ant = (function () { var d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return hojeISO(d).slice(0, 7); })();
    var fm = 0, fa = 0, rec = 0, hj = 0, cli = {};
    rotas().forEach(function (r) { var d = String(r.data || ''), v = Number(r.valor) || 0; if (d.slice(0, 7) === mes) { fm += v; cli[r.cliente] = (cli[r.cliente] || 0) + v; } if (d.slice(0, 7) === ant) fa += v; if (!pago(r)) rec += v; if (d.slice(0, 10) === h) hj++; });
    var top = Object.keys(cli).sort(function (a, b) { return cli[b] - cli[a]; }).slice(0, 3);
    var varc = fa ? Math.round((fm - fa) / fa * 100) : 0;
    return '<div class="frx-kpis" style="margin-bottom:10px">' +
      '<div class="frx-kpi"><small>Faturamento do mês</small><b>' + moeda(fm) + '</b>' + (fa ? '<div class="frx-muted">' + (varc >= 0 ? '▲ ' : '▼ ') + Math.abs(varc) + '% vs mês passado</div>' : '') + '</div>' +
      '<button type="button" class="frx-kpi frx-kpi-btn" data-a="pend" title="Ver as rotas pendentes"><small>A receber (total)</small><b style="color:#dc2626">' + moeda(rec) + '</b><div class="frx-muted">toque para ver ›</div></button>' +
      '<div class="frx-kpi"><small>Rotas hoje</small><b>' + hj + '</b></div>' +
      '<div class="frx-kpi"><small>Top clientes do mês</small><b style="font-size:13px">' + (top.map(esc).join('<br>') || '—') + '</b></div></div>';
  }
  function painelFerramentas() {
    var aba = $('central'); if (!aba) return;
    var box = $('frxTools');
    if (!box) {
      box = document.createElement('div'); box.id = 'frxTools'; box.className = 'card';
      var alvo = aba.querySelector('.card') || aba.firstElementChild;
      if (alvo && alvo.nextSibling) aba.insertBefore(box, alvo.nextSibling); else aba.appendChild(box);
    }
    var ult = ''; try { ult = localStorage.getItem('fast68_bkp_ultimo') || ''; } catch (e) {}
    box.innerHTML = '<div style="font-weight:800;font-size:16px;margin-bottom:10px">⚙️ Ferramentas FAST</div>' + kpisHtml() +
      '<div class="frx-grid">' +
      '<button type="button" class="frx-tool" data-a="busca">🔍 Buscar em tudo<span>clientes, rotas, despesas…</span></button>' +
      '<button type="button" class="frx-tool" data-a="cob">💰 Cobrança<span>pendentes + WhatsApp + PIX</span></button>' +
      '<button type="button" class="frx-tool" data-a="fech">🧾 Fechamento<span>dia, semana, mês + PDF</span></button>' +
      '<button type="button" class="frx-tool" data-a="preco">💲 Tabela de preços<span>valor por destino</span></button>' +
      '<button type="button" class="frx-tool" data-a="pix">💳 Meu PIX<span>chave para receber dos clientes</span></button>' +
      '<button type="button" class="frx-tool" data-a="recibos">🧾 Recibos<span>gerar, imprimir e enviar</span></button>' +
      '<button type="button" class="frx-tool" data-a="pedcli">📥 Pedidos e pagamentos<span>dos clientes pelo app</span></button>' +
      '<button type="button" class="frx-tool" data-a="avisos">🔔 Avisos de pedidos<span>som e notificação do celular</span></button>' +
      '<button type="button" class="frx-tool" data-a="pin">🔢 Bloqueio por PIN<span>' + (pinCfg() ? 'ativado' : 'desativado') + '</span></button>' +
      '<button type="button" class="frx-tool" data-a="sup">🎧 Central de Suporte<span>' + (SUP.abertos ? SUP.abertos + ' aguardando resposta' : 'clientes e motoristas') + '</span></button>' +
      '<button type="button" class="frx-tool" data-a="rastreios">📦 Rastreios e coletas<span>códigos, motoristas e fotos</span></button>' +
      '<button type="button" class="frx-tool" data-a="atalhos">⌨️ Atalhos do teclado<span>no computador: Alt+Shift+letra</span></button>' +
      '<button type="button" class="frx-tool" data-a="diag">🩺 Sincronização<span>login, tempo real, fotos</span></button>' +
      '<button type="button" class="frx-tool" data-a="conf">🔎 Conferir rotas<span>somas erradas, repetidas, teste</span></button>' +
      '<button type="button" class="frx-tool" data-a="bkp">☁️ Backup no Drive<span>' + (ult ? 'último: ' + new Date(ult).toLocaleDateString('pt-BR') : 'semanal, automático') + '</span></button>' +
      '</div>' + (cfgFalta ? '<p class="frx-muted" style="margin-top:8px">⚠️ Falta rodar o SQL da tabela fast_config para a tabela de preços e o PIX valerem em todos os aparelhos.</p>' : '');
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#frxTools [data-a]'); if (!b) return;
    var a = b.getAttribute('data-a');
    if (a === 'busca') W.fastBuscaCompleta();
    if (a === 'pend') W.fastPendentesReceber();
    if (a === 'conf') W.fastConferirRotas();
    if (a === 'sup') W.fastCentralSuporte();
    if (a === 'diag' && W.fastDiagnosticoSync) W.fastDiagnosticoSync();
    if (a === 'atalhos') W.fastAtalhos();
    if (a === 'rastreios') W.fastRastreios();
    if (a === 'cob') W.fastCobranca();
    if (a === 'fech') W.fastFechamentoPeriodo();
    if (a === 'preco') W.fastTabelaPrecos();
    if (a === 'pix') { if (W.fastConfigPix) W.fastConfigPix(); }
    if (a === 'recibos') { if (W.fastRecibos) W.fastRecibos(); }
    if (a === 'pedcli') { if (W.fastPedidosClientes) W.fastPedidosClientes(); }
    if (a === 'avisos') { if (W.fastAvisosConfig) W.fastAvisosConfig(); }
    if (a === 'pin') W.fastConfigurarPin();
    if (a === 'bkp') W.fastBackupAgora().then(painelFerramentas);
  });

  /* ---------------- PADRÃO DE CAMPOS LADO A LADO (Adicionar rota e Filtros) ----------------
     Mesmo arranjo da janela Editar Rota:
       Cliente | Origem · Destino | Data · Tipo | Qtd · Valor(− +) · Pagamento | Status pag. · Status rota */
  (function () {
    var st = document.createElement('style');
    st.textContent = [
      '.f68g{display:grid!important;grid-template-columns:repeat(12,minmax(0,1fr))!important;gap:10px!important;grid-template-areas:none!important}',
      '.f68g>*{grid-column:1/-1!important;grid-area:auto!important;min-width:0;margin:0!important}',
      '.f68g>.g6{grid-column:span 6!important}.f68g>.g4{grid-column:span 4!important}.f68g>.g2{grid-column:span 2!important}',
      '.f68g>.g6>label,.f68g>.g4>label,.f68g>.g2>label{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}',
      '.f68g input,.f68g select{width:100%!important;min-width:0!important;box-sizing:border-box}',
      '.f68g .g2 input{text-align:center;padding-left:4px!important;padding-right:4px!important}',
      '.f68g .gv>div{gap:4px!important}.f68g .gv input{flex:1 1 auto;padding-left:8px!important;padding-right:4px!important}',
      '.f68g .gv .fast-step-btn{flex:0 0 34px;width:34px!important;min-width:34px!important;padding:0!important;display:grid;place-items:center}',
      '.f68g .g4 select,.f68g .g6 select{padding-left:8px!important;padding-right:20px!important}',
      '@media(max-width:380px){.f68g>div>label{font-size:11px!important}}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
    function bloco(grid, id) { var e = document.getElementById(id); if (!e) return null; while (e && e.parentNode !== grid) e = e.parentNode; return e; }
    function rot(el, t) { var l = el && el.querySelector('label'); if (l && !l.querySelector('input')) l.textContent = t; }
    function ordenar(grid, lista) {
      var ref = lista[0];
      for (var i = 1; i < lista.length; i++) { if (!lista[i]) continue; grid.insertBefore(lista[i], ref.nextSibling); ref = lista[i]; }
    }
    // estilos em linha com prioridade máxima: o app tem regras próprias (ordem, áreas e
    // largura dos campos no celular) que venceriam uma folha de estilo comum
    function fixar(grid) {
      var assin = (grid.clientWidth >= 760 ? 'L' : 'S') + grid.children.length;
      if (grid.__frxAssin === assin) return;
      grid.__frxAssin = assin;
      var imp = function (el, k, v) { el.style.setProperty(k, v, 'important'); };
      imp(grid, 'display', 'grid'); imp(grid, 'grid-template-columns', 'repeat(12,minmax(0,1fr))'); imp(grid, 'grid-template-areas', 'none'); imp(grid, 'gap', '10px');
      var largo = (grid.clientWidth || 0) >= 760;     // PAINEL no computador: campos mais compactos
      Array.prototype.forEach.call(grid.children, function (el, i) {
        var n = largo ? el.getAttribute('data-gd') : el.getAttribute('data-gm');
        var span = n ? 'span ' + n : (el.classList.contains('g6') ? 'span 6' : el.classList.contains('g4') ? 'span 4' : el.classList.contains('g2') ? 'span 2' : '1 / -1');
        imp(el, 'grid-area', 'auto');          // primeiro: "grid-area" zera a coluna
        imp(el, 'grid-row', 'auto'); imp(el, 'grid-column', span); imp(el, 'order', String(i));
        imp(el, 'min-width', '0'); imp(el, 'width', 'auto'); imp(el, 'max-width', 'none');
      });
    }
    function formAdicionar() {
      var f = document.getElementById('formRota'); var g = f && f.querySelector('.grid-form');
      if (!g || g.classList.contains('f68g')) return;
      var b = {}; ['txtCliente', 'txtOrigem', 'txtDestino', 'containerDestinosExtrasRota', 'dpDataRota', 'cbTipoVolume', 'txtQtdMercadorias', 'txtValorRota', 'cbPagamento', 'cbStatusRota', 'cbStatusExecucao'].forEach(function (id) { b[id] = bloco(g, id); });
      if (!b.txtCliente || !b.txtOrigem || !b.txtDestino || !b.dpDataRota || !b.txtValorRota) return;
      ordenar(g, [b.txtCliente, b.txtOrigem, b.txtDestino, b.containerDestinosExtrasRota, b.dpDataRota, b.cbTipoVolume, b.txtQtdMercadorias, b.txtValorRota, b.cbPagamento, b.cbStatusRota, b.cbStatusExecucao]);
      [b.txtOrigem, b.txtDestino, b.dpDataRota, b.cbTipoVolume, b.cbStatusRota, b.cbStatusExecucao].forEach(function (e) { if (e) e.classList.add('g6'); });
      if (b.txtQtdMercadorias) b.txtQtdMercadorias.classList.add('g2');
      b.txtValorRota.classList.add('g6', 'gv');
      if (b.cbPagamento) b.cbPagamento.classList.add('g4');
      rot(b.txtQtdMercadorias, 'Qtd.'); rot(b.cbPagamento, 'Pagamento:'); rot(b.cbStatusRota, 'Status pag.:'); rot(b.cbStatusExecucao, 'Status rota:');
      // celular | computador
      var sp = { txtCliente: [12, 4], txtOrigem: [6, 4], txtDestino: [6, 4], dpDataRota: [6, 3], cbTipoVolume: [6, 3], txtQtdMercadorias: [2, 2], txtValorRota: [6, 4], cbPagamento: [4, 4], cbStatusRota: [6, 4], cbStatusExecucao: [6, 4] };
      Object.keys(sp).forEach(function (k) { if (b[k]) { b[k].setAttribute('data-gm', sp[k][0]); b[k].setAttribute('data-gd', sp[k][1]); } });
      g.classList.add('f68g'); fixar(g);
    }
    function filtros(grid, ids) {
      if (!grid || grid.classList.contains('f68g')) return;
      var b = {}; Object.keys(ids).forEach(function (k) { b[k] = bloco(grid, ids[k]); });
      if (!b.cli || !b.ori || !b.des || !b.ini || !b.fim) return;
      ordenar(grid, [b.cli, b.ori, b.des, b.ini, b.fim, b.tipo, b.pag, b.exec]);
      [b.ori, b.des, b.ini, b.fim].forEach(function (e) { e.classList.add('g6'); });
      [b.tipo, b.pag, b.exec].forEach(function (e) { if (e) e.classList.add('g4'); });
      rot(b.cli, 'Cliente:'); rot(b.ori, 'Origem:'); rot(b.des, 'Destino:'); rot(b.ini, 'Data inicial:'); rot(b.fim, 'Data final:');
      rot(b.tipo, 'Tipo:'); rot(b.pag, 'Pagamento:'); rot(b.exec, 'Status:');
      var sp = { cli: [12, 4], ori: [6, 4], des: [6, 4], ini: [6, 3], fim: [6, 3], tipo: [4, 2], pag: [4, 2], exec: [4, 2] };
      Object.keys(sp).forEach(function (k) { if (b[k]) { b[k].setAttribute('data-gm', sp[k][0]); b[k].setAttribute('data-gd', sp[k][1]); } });
      grid.classList.add('f68g'); fixar(grid);
    }
    function arrumar() {
      document.querySelectorAll('.f68g').forEach(function (g) { try { fixar(g); } catch (e) {} });
      // "Esta rota é TESTE" não quebra letra por letra
      ['chkRotaTeste', 'editChkRotaTeste'].forEach(function (id) { var c = document.getElementById(id), l = c && c.closest('label'); if (l) { l.style.setProperty('flex', '0 0 auto', 'important'); l.style.setProperty('white-space', 'nowrap', 'important'); } });
      try { formAdicionar(); } catch (e) {}
      try { var c = document.querySelector('.fast-filtros-rotas .grid-form'); filtros(c, { cli: 'filtroNome', ori: 'filtroRotaOrigem', des: 'filtroRotaDestino', ini: 'filtroDataInicio', fim: 'filtroDataFim', tipo: 'filtroTipoVolume', pag: 'filtroStatus', exec: 'filtroStatusRota' }); } catch (e) {}
      try { var r = document.querySelector('.fast-route-report-filters'); filtros(r, { cli: 'fastRelFiltroCliente', ori: 'fastRelFiltroOrigem', des: 'fastRelFiltroDestino', ini: 'fastRelFiltroInicio', fim: 'fastRelFiltroFim', tipo: 'fastRelFiltroTipo', pag: 'fastRelFiltroStatus', exec: 'fastRelFiltroExec' }); } catch (e) {}
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrumar, { once: true }); else arrumar();
    W.addEventListener('load', function () { arrumar(); setTimeout(arrumar, 1500); });
    var tRz = 0; W.addEventListener('resize', function () { clearTimeout(tRz); tRz = setTimeout(arrumar, 200); });
    setInterval(arrumar, 3000);
  })();

  /* ---------------- CAMPOS DE NÚMERO: ao tocar, ficam vazios para digitar o novo ----------------
     Vale para quantidade, valor (R$), desconto, salário, km… em todo o sistema.
     Se sair sem digitar nada, volta o número que estava. Não vale para telefone,
     CEP, documentos e número de endereço (esses a gente costuma só corrigir). */
  var NAO_LIMPAR = /(telefone|whats|celular|fone|cep|cpf|cnpj|rg\b|motoristarg|cnh|rntrc|renavam|placa|numero$|ano$|pin|senha|cartao|agencia|conta|documento|codigo|search|busca|filtro)/i;
  function campoNumerico(el) {
    if (!el || el.tagName !== 'INPUT' || el.readOnly || el.disabled) return false;
    var id = String(el.id || '') + ' ' + String(el.name || '') + ' ' + String(el.className || '');
    if ([el.id, el.name].some(function (x) { return x && NAO_LIMPAR.test(String(x)); })) return false;
    if (/(telefone|whats|celular|cep|cpf|cnpj|placa|senha|pin)/i.test(String(el.className || '') + ' ' + (el.getAttribute('placeholder') || ''))) return false;
    if (el.type === 'number') return true;
    var foco = el.getAttribute('onfocus') || '', inp = el.getAttribute('oninput') || '';
    if (/fastMoeda/.test(foco + inp)) return true;
    if (/(^|[\s_-])(qtd|quant|valor|preco|desconto|multa|salario|km|litros?)/i.test(id) && /numeric|decimal/.test(el.getAttribute('inputmode') || '')) return true;
    return false;
  }
  function vazioOuZero(v) { var t = String(v || '').trim(); return !t; }
  document.addEventListener('focusin', function (e) {
    var el = e.target; if (!campoNumerico(el)) return;
    if (el.hasAttribute('data-num-anterior')) return;
    if (vazioOuZero(el.value)) return;
    el.setAttribute('data-num-anterior', el.value);
    el.value = '';
  }, true);
  // "blur" na captura roda ANTES das rotinas do próprio campo (ex.: formatar R$),
  // então o número antigo volta antes de qualquer formatação
  document.addEventListener('blur', function (e) {
    var el = e.target; if (!el || el.tagName !== 'INPUT' || !el.hasAttribute('data-num-anterior')) return;
    var ant = el.getAttribute('data-num-anterior'); el.removeAttribute('data-num-anterior');
    if (String(el.value).trim() === '') {
      el.value = ant;
      try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch (er) {}
    }
  }, true);

  /* ---------------- EDITAR ROTA → reflete em TUDO (Rotas do Dia, relatório, lista) ----------------
     O FAST já levava a edição para a Rota do Dia ligada, exceto quando ela estava
     CONCLUÍDA. Agora qualquer campo editado (cliente, origem, destino, valor, qtd.,
     descrição) vai também para a Rota do Dia concluída — mantendo status, horário
     e fotos — e o relatório é redesenhado na hora. Nos outros aparelhos, a mudança
     chega pela sincronização e o relatório se atualiza sozinho. */
  function propagarEdicao(id) {
    var r = (bd().rotas || []).filter(function (x) { return String(x.id) === String(id); })[0];
    if (!r) return false;
    var seq = bd().sequencias || {}, mudou = false;
    Object.keys(seq).forEach(function (d) {
      (seq[d] || []).forEach(function (it) {
        if (!it || it.agrupado) return;
        var liga = (it.rotaId != null && String(it.rotaId) === String(id)) || (it.rotaId == null && String(it.id) === String(id));
        if (!liga) return;
        var novo = { cliente: r.cliente || '', origem: r.origem || '', destino: r.destino || '', valor: Number(r.valor) || 0, qtdMercadorias: Number(r.qtdMercadorias) || 1, obs: r.descricao || '' };
        Object.keys(novo).forEach(function (k) {
          if (String(it[k] == null ? '' : it[k]) !== String(novo[k])) { it[k] = novo[k]; mudou = true; }
        });
        if (mudou) { it.updatedAt = new Date().toISOString(); }
      });
    });
    return mudou;
  }
  function redesenharTudo() {
    try { if (typeof renderizarSequencia === 'function') renderizarSequencia(); } catch (e) {}
    try { if (typeof W.fastRelatorioRotasRender === 'function') W.fastRelatorioRotasRender(); } catch (e) {}
  }
  function instalarEdicaoTotal() {
    var f = W.salvarEdicaoRotaModal;
    if (typeof f !== 'function' || f.__frx) return;
    var g = function () {
      var id = ($('editRotaId') || {}).value;
      var r = f.apply(this, arguments);
      try {
        if (id && propagarEdicao(id)) { try { salvarStorage(); } catch (e) {} }
        setTimeout(redesenharTudo, 150);
      } catch (e) {}
      return r;
    };
    g.__frx = true; W.salvarEdicaoRotaModal = g;
    try { var form = $('formEditarRota') || ($('editRotaId') && $('editRotaId').form); if (form && form.getAttribute('onsubmit') && form.getAttribute('onsubmit').indexOf('salvarEdicaoRotaModal') >= 0) form.onsubmit = function (ev) { return W.salvarEdicaoRotaModal(ev); }; } catch (e) {}
  }
  W.addEventListener('load', function () { setTimeout(instalarEdicaoTotal, 1000); });
  setInterval(instalarEdicaoTotal, 5000);
  // dados que mudaram (aqui ou vindos de outro aparelho) → relatório redesenhado
  var refRotas = null, refSeq = null, tRel = 0;
  setInterval(function () {
    var b = bd();
    if (b.rotas === refRotas && b.sequencias === refSeq) return;
    var primeira = refRotas === null;
    refRotas = b.rotas; refSeq = b.sequencias;
    if (primeira) return;
    var corpo = $('fastRelatorioRotasBody');
    if (corpo && corpo.offsetParent) { clearTimeout(tRel); tRel = setTimeout(function () { try { W.fastRelatorioRotasRender(); } catch (e) {} }, 300); }
  }, 2000);
  // salvou algo neste aparelho (Rotas do Dia, edição, foto) → relatório atualizado
  (function () {
    var t = 0;
    function ligar() {
      var f = W.salvarStorage; if (typeof f !== 'function' || f.__frxRel) return;
      var g = function () { var r = f.apply(this, arguments); clearTimeout(t); t = setTimeout(function () { var c = $('fastRelatorioRotasBody'); if (c && c.offsetParent) { try { W.fastRelatorioRotasRender(); } catch (e) {} } }, 500); return r; };
      Object.keys(f).forEach(function (k) { try { g[k] = f[k]; } catch (e) {} });
      g.__frxRel = true; W.salvarStorage = g;
    }
    W.addEventListener('load', function () { setTimeout(ligar, 1500); });
    setInterval(ligar, 5000);
  })();

  /* ---------------- ENVIAR FOTOS (WhatsApp) ----------------
     1) No app Android 5.0.2+, o "compartilhar" do navegador não existe dentro do app:
        aqui ele passa a usar o compartilhamento do próprio Android (FASTCompartilhar),
        então todos os botões "Enviar Fotos" (uma rota, agrupada ou várias) funcionam.
     2) Nenhuma etapa de preparo pode travar o botão em "Preparando…": cada foto tem
        tempo-limite; se o carimbo do destino demorar, vai a foto sem carimbo. */
  function comLimite(prom, ms, valorSeEstourar) {
    return new Promise(function (res) {
      var feito = false;
      var t = setTimeout(function () { if (!feito) { feito = true; res(valorSeEstourar); } }, ms);
      Promise.resolve(prom).then(function (v) { if (!feito) { feito = true; clearTimeout(t); res(v); } }, function () { if (!feito) { feito = true; clearTimeout(t); res(valorSeEstourar); } });
    });
  }
  function instalarLimitesFotos() {
    var c = W.fastCarimbarDestino;
    if (typeof c === 'function' && !c.__frx) {
      var c2 = function (file) { return comLimite(c.apply(this, arguments), 10000, file); };
      c2.__frx = true; W.fastCarimbarDestino = c2;
    }
    var r = W.resolverFotoParaFile;
    if (typeof r === 'function' && !r.__frx) {
      var r2 = function () { return comLimite(r.apply(this, arguments), 25000, null); };
      r2.__frx = true; W.resolverFotoParaFile = r2;
    }
  }
  W.addEventListener('load', function () { instalarLimitesFotos(); setTimeout(instalarLimitesFotos, 2500); });
  setInterval(instalarLimitesFotos, 6000);

  (function () {
    var ponte = W.FASTCompartilhar;
    if (!ponte || typeof ponte.compartilhar !== 'function') return;
    try { if (typeof ponte.disponivel === 'function' && !ponte.disponivel()) return; } catch (e) {}
    var pend = {};
    W.fastCompartilharResultado = function (id, ok, msg) {
      var p = pend[id]; if (!p) return; delete pend[id];
      if (ok) p.res(); else { var e = new Error(msg || 'Não foi possível compartilhar'); p.rej(e); }
    };
    function paraBase64(file) {
      return new Promise(function (res, rej) {
        var fr = new FileReader();
        fr.onload = function () { res(String(fr.result || '').split(',')[1] || ''); };
        fr.onerror = function () { rej(fr.error || new Error('leitura')); };
        fr.readAsDataURL(file);
      });
    }
    function canShare(d) { return !!(d && ((d.files && d.files.length) || d.text || d.url)); }
    async function share(d) {
      d = d || {};
      var arqs = [];
      var lista = Array.prototype.slice.call(d.files || []);
      for (var i = 0; i < lista.length; i++) {
        var f = lista[i];
        arqs.push({ nome: f.name || ('foto_' + (i + 1) + '.jpg'), tipo: f.type || 'image/jpeg', base64: await paraBase64(f) });
      }
      var texto = [d.text || '', d.url || ''].filter(Boolean).join('\n');
      if (!arqs.length && !texto) texto = d.title || '';
      var id = 'c' + Date.now() + Math.random().toString(36).slice(2, 7);
      return new Promise(function (res, rej) {
        pend[id] = { res: res, rej: rej };
        try { ponte.compartilhar(JSON.stringify({ texto: texto, arquivos: arqs }), id); }
        catch (e) { delete pend[id]; rej(e); return; }
        setTimeout(function () { if (pend[id]) { delete pend[id]; res(); } }, 30000);
      });
    }
    try { Object.defineProperty(navigator, 'share', { value: share, configurable: true, writable: true }); } catch (e) { try { navigator.share = share; } catch (er) {} }
    try { Object.defineProperty(navigator, 'canShare', { value: canShare, configurable: true, writable: true }); } catch (e) { try { navigator.canShare = canShare; } catch (er) {} }
    W.__fastShareNativo = true;
  })();

  /* =====================================================================
     AGRUPAR = só para ENVIAR AS FOTOS JUNTAS
     Não cria mais uma "rota" (sem Concluir, Navegar etc.): sobe um card de envio
     no topo das Rotas do Dia, com as fotos de todas as rotas escolhidas e a
     legenda com cada destino. As rotas continuam normais, cada uma no seu card.
     ===================================================================== */
  var ENV_KEY = 'envios_agrupados';
  function envios() { var e = CFG[ENV_KEY]; return (e && typeof e === 'object') ? e : {}; }
  function dataSeqAtual() { return ($('dpDataSequencia') || {}).value || hojeISO(); }
  function itemPorId(data, id) { return ((bd().sequencias || {})[data] || []).filter(function (x) { return x && String(x.id) === String(id); })[0] || null; }
  function fotosDoItem(it) {
    try {
      var r = it && it.rotaId != null ? (bd().rotas || []).filter(function (x) { return String(x.id) === String(it.rotaId); })[0] : null;
      if (typeof W.obterFotosDoItem === 'function') return (W.obterFotosDoItem(it, r) || []).filter(Boolean);
    } catch (e) {}
    return [].concat(it && it.fotos || []).filter(Boolean);
  }
  async function salvarEnvios(obj) {
    // limpa grupos com mais de 7 dias
    var lim = hojeISO(new Date(Date.now() - 7 * 86400000));
    Object.keys(obj).forEach(function (k) { if (!obj[k] || String(obj[k].data || '') < lim) delete obj[k]; });
    await cfgSalvar(ENV_KEY, obj);
    desenharEnvios(true);
  }
  function criarEnvioAgrupado() {
    var data = dataSeqAtual(), lista = (bd().sequencias || {})[data] || [];
    var idx = Array.prototype.slice.call(document.querySelectorAll('.seq-checkbox:checked')).map(function (cb) { return Number(cb.value); })
      .filter(function (i, p, a) { return Number.isInteger(i) && lista[i] && a.indexOf(i) === p; });
    if (idx.length < 2) { aviso('Selecione pelo menos 2 rotas para juntar as fotos.', 'warning'); return; }
    var ids = idx.map(function (i) { return String(lista[i].id); });
    var obj = Object.assign({}, envios());
    var id = 'env_' + Date.now().toString(36);
    obj[id] = { id: id, data: data, itens: ids, criadoEm: new Date().toISOString() };
    salvarEnvios(obj);
    try { if (typeof limparSelecaoSeq === 'function') limparSelecaoSeq(); else document.querySelectorAll('.seq-checkbox:checked').forEach(function (c) { c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); }); } catch (e) {}
    try { if (typeof fecharModalAgrupar === 'function') fecharModalAgrupar(); } catch (e) {}
    var nf = ids.reduce(function (s2, x) { return s2 + fotosDoItem(itemPorId(data, x)).length; }, 0);
    aviso('Fotos de ' + ids.length + ' rotas juntas (' + nf + ' fotos) no card de envio, no topo das Rotas do Dia.');
    setTimeout(function () { var el = $('frxEnvios'); if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 300);
  }
  async function enviarGrupo(g, btn) {
    var html = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.innerHTML = 'Preparando…'; }
    try {
      var arquivos = [], pares = [], n = 0;
      for (var a = 0; a < g.itens.length; a++) {
        var it = itemPorId(g.data, g.itens[a]); if (!it) continue;
        var refs = fotosDoItem(it);
        for (var b2 = 0; b2 < refs.length; b2++) {
          var dest = (W.fastFotoDestino ? W.fastFotoDestino(it, refs[b2], '') : '') || it.destino || 'Destino';
          var f = W.resolverFotoParaFile ? await W.resolverFotoParaFile(refs[b2], 'foto_' + (n + 1) + '.jpg') : null;
          if (!f) continue;
          if (W.fastCarimbarDestino) f = await W.fastCarimbarDestino(f, dest);
          n++;
          var nome = String(dest).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) + ' ' + n + '.jpg';
          try { f = new File([f], nome, { type: f.type || 'image/jpeg' }); } catch (e) {}
          arquivos.push(f); pares.push({ destino: dest });
          if (btn) btn.innerHTML = 'Preparando ' + n + '…';
        }
      }
      if (!arquivos.length) { aviso('Essas rotas ainda não têm fotos.', 'warning'); return; }
      var legenda = W.fastLegendaLista ? W.fastLegendaLista(pares) : pares.map(function (p, i) { return 'Foto ' + (i + 1) + ': ' + p.destino; }).join('\n');
      var pode = false; try { pode = !!(navigator.share && navigator.canShare && navigator.canShare({ files: arquivos })); } catch (e) {}
      if (pode) {
        if (btn) btn.innerHTML = 'Enviando ' + arquivos.length + ' fotos…';
        try { await navigator.share({ files: arquivos, title: 'Fotos das entregas', text: legenda }); }
        catch (e) { if (!(e && e.name === 'AbortError')) throw e; return; }
        aviso('As ' + arquivos.length + ' fotos foram enviadas juntas, com a legenda de cada destino.');
      } else {
        arquivos.forEach(function (f2, i) { setTimeout(function () { var u = URL.createObjectURL(f2), l = document.createElement('a'); l.href = u; l.download = f2.name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 3000); }, i * 300); });
        abrirWhats('', legenda);
        aviso(arquivos.length + ' fotos baixadas com o nome do destino. Anexe no WhatsApp que abriu.');
      }
    } catch (e) { aviso('Não foi possível enviar as fotos: ' + ((e && e.message) || e), 'error'); }
    finally { if (btn) { btn.disabled = false; btn.innerHTML = html; } }
  }
  var assinaturaEnvios = '';
  function desenharEnvios(forcar) {
    var cont = $('containerSequencia'); if (!cont) return;
    var data = dataSeqAtual();
    var grupos = Object.keys(envios()).map(function (k) { return envios()[k]; }).filter(function (g) { return g && g.data === data; })
      .sort(function (a, b) { return String(b.criadoEm).localeCompare(String(a.criadoEm)); });
    var caixa = $('frxEnvios');
    var sig = data + '|' + JSON.stringify(grupos) + '|' + grupos.map(function (g) { return g.itens.map(function (x) { var it = itemPorId(data, x); return it ? fotosDoItem(it).length + (it.destino || '') : '-'; }).join(','); }).join(';');
    if (!grupos.length) { if (caixa) caixa.remove(); assinaturaEnvios = ''; return; }
    if (caixa && caixa.parentNode === cont && cont.firstChild === caixa && sig === assinaturaEnvios && !forcar) return;
    assinaturaEnvios = sig;
    if (!caixa) { caixa = document.createElement('div'); caixa.id = 'frxEnvios'; }
    if (cont.firstChild !== caixa) cont.insertBefore(caixa, cont.firstChild);
    caixa.innerHTML = grupos.map(function (g) {
      var linhas = [], total = 0;
      g.itens.forEach(function (x) { var it = itemPorId(data, x); if (!it) return; var nf = fotosDoItem(it).length; total += nf; linhas.push('<li><b>' + esc(it.destino || '—') + '</b> <span class="frx-muted">· ' + esc(it.cliente || '') + ' · ' + nf + ' foto(s)</span></li>'); });
      return '<div class="frx-env" data-g="' + esc(g.id) + '"><div class="frx-env-hd">📦 Envio agrupado <span class="frx-muted">· ' + linhas.length + ' rotas · ' + total + ' fotos</span></div>' +
        '<ul class="frx-env-lista">' + (linhas.join('') || '<li class="frx-muted">As rotas deste grupo foram removidas.</li>') + '</ul>' +
        '<div class="frx-env-fotos" data-fotos="' + esc(g.id) + '"></div>' +
        '<div class="frx-env-bt"><button type="button" class="frx-btn wa" data-env="' + esc(g.id) + '">💬 Enviar todas as fotos</button><button type="button" class="frx-btn sec" data-desf="' + esc(g.id) + '">Desfazer</button></div></div>';
    }).join('');
    grupos.forEach(function (g) {
      var alvo = caixa.querySelector('[data-fotos="' + g.id + '"]'); if (!alvo) return;
      var refs = []; g.itens.forEach(function (x) { var it = itemPorId(data, x); if (it) fotosDoItem(it).forEach(function (r) { if (refs.indexOf(r) < 0) refs.push(r); }); });
      refs.slice(0, 12).forEach(function (r) {
        var im = document.createElement('img'); im.alt = ''; alvo.appendChild(im);
        urlFoto(r).then(function (u) { if (u) im.src = u; else im.remove(); });
      });
      if (refs.length > 12) { var mais = document.createElement('span'); mais.className = 'frx-muted'; mais.textContent = '+' + (refs.length - 12); alvo.appendChild(mais); }
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#frxEnvios [data-env], #frxEnvios [data-desf]'); if (!b) return;
    var gid = b.getAttribute('data-env') || b.getAttribute('data-desf'), g = envios()[gid]; if (!g) return;
    if (b.hasAttribute('data-env')) enviarGrupo(g, b);
    else { var obj = Object.assign({}, envios()); delete obj[gid]; salvarEnvios(obj); aviso('Envio agrupado desfeito. As rotas continuam normais.'); }
  });
  // "Enviar Fotos" com várias rotas selecionadas: tudo num ÚNICO envio (antes abria
  // o WhatsApp uma vez para cada foto)
  function enviarSelecionadasJuntas(btn) {
    var data = dataSeqAtual(), lista = (bd().sequencias || {})[data] || [];
    var idx = Array.prototype.slice.call(document.querySelectorAll('.seq-checkbox:checked')).map(function (cb) { return Number(cb.value); })
      .filter(function (i, p2, a2) { return Number.isInteger(i) && lista[i] && a2.indexOf(i) === p2; });
    if (!idx.length) { aviso('Selecione as rotas para enviar as fotos.', 'warning'); return; }
    return enviarGrupo({ data: data, itens: idx.map(function (i) { return String(lista[i].id); }) }, btn && btn.tagName ? btn : null);
  }
  function instalarAgrupar() {
    var es = W.enviarFotosSelecionadasWhatsApp;
    if (typeof es === 'function' && !es.__frx) {
      var es2 = function (btn) { return enviarSelecionadasJuntas(btn || (W.event && W.event.target && W.event.target.closest && W.event.target.closest('button'))); };
      es2.__frx = true; W.enviarFotosSelecionadasWhatsApp = es2;
    }
    if (W.confirmarAgrupamento && W.confirmarAgrupamento.__frx && W.abrirModalAgrupar && W.abrirModalAgrupar.__frx) return;
    var f1 = function () { criarEnvioAgrupado(); }; f1.__frx = true;
    W.confirmarAgrupamento = f1;
    var f2 = function () { criarEnvioAgrupado(); }; f2.__frx = true;
    W.abrirModalAgrupar = f2;
  }
  W.addEventListener('load', function () { setTimeout(instalarAgrupar, 1500); setTimeout(instalarAgrupar, 4000); });
  setInterval(instalarAgrupar, 6000);
  document.addEventListener('change', function (e) { if (e.target && e.target.id === 'dpDataSequencia') setTimeout(function () { desenharEnvios(true); }, 300); }, true);

  /* ---------------- PUXAR A ÚLTIMA ROTA DO CLIENTE: sempre uma rota INDIVIDUAL ----------------
     Ao escolher o cliente, o FAST preenche os campos com a última rota dele. Ele
     podia pegar um card AGRUPADO antigo — que guarda a SOMA das rotas (ex.: Qtd. 4,
     valor somado e "Centro, Japão, Austrália…") — e trazer esses totais para a rota
     nova. Agora só rotas individuais servem de modelo; a soma fica só nos totais
     do cliente (relatório, ficha, fechamento). */
  function nomeChave(v) { try { return destNormalizarNome(v); } catch (e) { return norm(v); } }
  function ehAgrupado(it) { var c = function (x) { return Array.isArray(x) && x.length > 0; }; return !!(it && (it.agrupado === true || c(it.itensOriginais) || c(it.rotasOriginais) || c(it.itensAgrupados))); }
  function ultimaIndividual(nome) {
    var k = nomeChave(nome); if (!k) return null;
    var cands = [];
    (bd().rotas || []).forEach(function (r) { if (r && !r.teste && !ehAgrupado(r) && nomeChave(r.cliente) === k) cands.push({ o: r, data: String(r.data || ''), id: Number(r.id) || 0 }); });
    var seqs = bd().sequencias || {};
    Object.keys(seqs).forEach(function (d) { (seqs[d] || []).forEach(function (it) { if (it && !it.teste && !ehAgrupado(it) && nomeChave(it.cliente) === k) cands.push({ o: Object.assign({ data: d }, it), data: d, id: Number(String(it.id).replace(/\D/g, '').slice(0, 13)) || 0 }); }); });
    if (!cands.length) return null;
    cands.sort(function (a, b) { return a.data !== b.data ? b.data.localeCompare(a.data) : b.id - a.id; });
    var base = Object.assign({}, cands[0].o);
    ['origem', 'destino', 'qtdMercadorias', 'descricao', 'obs', 'motorista', 'pagamento'].forEach(function (f) {
      if (base[f] == null || base[f] === '') { for (var i = 1; i < cands.length; i++) { var v = cands[i].o[f]; if (v != null && v !== '') { base[f] = v; break; } } }
    });
    if (!(Number(base.valor) > 0)) { for (var j = 1; j < cands.length; j++) { if (Number(cands[j].o.valor) > 0) { base.valor = Number(cands[j].o.valor); break; } } }
    return base;
  }
  function instalarUltimaIndividual() {
    if (W.obterUltimaRotaCliente && W.obterUltimaRotaCliente.__frx && W.preencherPreviewRota && W.preencherPreviewRota.__frx) return;
    var o = function (nome) { return ultimaIndividual(nome); }; o.__frx = true;
    W.obterUltimaRotaCliente = o; W.fastUltimaRotaCompleta = o;
    var p = function (nomeCliente) {
      var idEd = String(($('seqItemId') || {}).value || '').trim();
      if (idEd) {
        var dd = ($('dpDataSequencia') || {}).value || '';
        var existe = ((bd().sequencias || {})[dd] || []).some(function (i) { return i && String(i.id) === idEd; });
        if (existe) { try { atualizarPreviewAba2(); } catch (e) {} return; }
        $('seqItemId').value = '';
      }
      var u = ultimaIndividual(nomeCliente);
      if (!u) { try { atualizarPreviewAba2(); } catch (e) {} return; }
      var set = function (id, v) { var el = $(id); if (el) el.value = v == null ? '' : v; };
      set('seqOrigem', u.origem || '');
      set('seqDestino', u.destino || '');
      var qtd = u.qtdMercadorias != null && u.qtdMercadorias !== '' ? u.qtdMercadorias : (u.qtdVolumes || 1);
      set('seqQtdDestino', qtd);
      var valor = Number(u.valor) || 0;
      try { fastSetMoeda('seqValorDestino', valor); } catch (e) {}
      try { fastSetMoeda('seqValor', valor); } catch (e) {}
      set('seqQtdVolumes', qtd);
      set('seqObs', '');   // 5.3.8: observação não é puxada da rota anterior
      var mot = $('seqMotorista');
      if (mot && u.motorista) { var alvo = nomeChave(u.motorista), ok = false; Array.prototype.forEach.call(mot.options, function (op) { if (!ok && (nomeChave(op.value) === alvo || nomeChave(op.text) === alvo)) { mot.value = op.value; ok = true; } }); }
      try { atualizarPreviewAba2(); } catch (e) {}
    };
    p.__frx = true; W.preencherDadosClienteSeq = p;
    // Aba Rotas: a pré-visualização puxava o LOTE inteiro do último lançamento (ex.: as 4
    // rotas Centro, Japão, Austrália e Brasil, com o valor somado). Agora puxa só a última
    // rota, individual, com a quantidade e o valor dela.
    var pv = W.preencherPreviewRota;
    if (typeof pv === 'function' && !pv.__frx) {
      var pv2 = function (nome) {
        var k = nomeChave(nome), lista = (bd().rotas || []).filter(function (r) { return r && !r.teste && !ehAgrupado(r) && nomeChave(r.cliente) === k; });
        if (!lista.length) return pv.apply(this, arguments);
        lista.sort(function (a, b) { var d = String(b.data || '').localeCompare(String(a.data || '')); return d || (Number(b.id) || 0) - (Number(a.id) || 0); });
        var u = lista[0], orig = W.obterRotasDoCliente;
        W.obterRotasDoCliente = function () { return [u]; };
        try { return pv.apply(this, arguments); } finally { W.obterRotasDoCliente = orig; }
      };
      pv2.__frx = true; W.preencherPreviewRota = pv2;
    }
  }
  W.addEventListener('load', function () { setTimeout(instalarUltimaIndividual, 1200); setTimeout(instalarUltimaIndividual, 3500); });
  setInterval(instalarUltimaIndividual, 6000);

  /* =====================================================================
     CONFERIR ROTAS — procura o que pode estar somando errado no painel de
     Rotas e no Relatório: rotas de TESTE, rotas "juntadas" que repetem
     outras, rotas repetidas e Qtd. copiada para todas as rotas de um lote.
     ===================================================================== */
  function auditarRotas() {
    var rs = (bd().rotas || []).filter(Boolean), out = { teste: [], compostas: [], repetidas: [], qtdLote: [] };
    rs.forEach(function (r) { if (r.teste) out.teste.push(r); });
    var reais = rs.filter(function (r) { return !r.teste; });
    // rotas com vários destinos num campo só que repetem rotas individuais do mesmo dia
    reais.forEach(function (r) {
      var partes = String(r.destino || '').split(/\s*[,;|]\s*|\s+\+\s+/).map(function (x) { return norm(x); }).filter(Boolean);
      if (partes.length < 2) return;
      var irmas = reais.filter(function (o) { return o !== r && norm(o.cliente) === norm(r.cliente) && String(o.data) === String(r.data) && partes.indexOf(norm(o.destino)) >= 0; });
      if (irmas.length >= 2) out.compostas.push({ r: r, irmas: irmas });
    });
    // repetidas: mesmo cliente, data, origem, destino e valor
    var vistos = {};
    reais.slice().sort(function (a2, b2) { return (Number(a2.id) || 0) - (Number(b2.id) || 0); }).forEach(function (r) {
      var k = [norm(r.cliente), r.data, norm(r.origem), norm(r.destino), Number(r.valor) || 0].join('|');
      if (vistos[k]) out.repetidas.push({ r: r, original: vistos[k] }); else vistos[k] = r;
    });
    // lote (mesmo cliente, data e origem, criadas juntas) em que TODAS têm Qtd. = nº de rotas do lote
    var lotes = {};
    reais.forEach(function (r) { var k = [norm(r.cliente), r.data, norm(r.origem)].join('|'); (lotes[k] = lotes[k] || []).push(r); });
    Object.keys(lotes).forEach(function (k) {
      var l = lotes[k].slice().sort(function (a2, b2) { return (Number(a2.id) || 0) - (Number(b2.id) || 0); });
      var grupo = [l[0]];
      for (var i = 1; i <= l.length; i++) {
        var r = l[i];
        if (r && Math.abs((Number(r.id) || 0) - (Number(grupo[grupo.length - 1].id) || 0)) < 5000) { grupo.push(r); continue; }
        if (grupo.length >= 2 && grupo.every(function (x) { return Number(x.qtdMercadorias) === grupo.length; })) out.qtdLote.push(grupo.slice());
        if (r) grupo = [r];
      }
    });
    return out;
  }
  W.fastAuditarRotas = auditarRotas;
  W.fastConferirRotas = function () {
    var a = auditarRotas(), soma = function (l) { return l.reduce(function (t, r) { return t + (Number(r.valor) || 0); }, 0); };
    var linha = function (r, extra) {
      return '<div style="border:1px solid var(--border,#e2e8f0);border-radius:12px;padding:10px 12px;margin:6px 0">' +
        '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>' + esc(r.cliente || '—') + ' → ' + esc(r.destino || '—') + '</b><b>' + moeda(r.valor) + '</b></div>' +
        '<div class="frx-muted">' + dataBR(r.data) + (extra ? ' · ' + extra : '') + '</div>' +
        '<div style="display:flex;gap:6px;margin-top:8px"><button type="button" class="frx-btn sec pq" data-ver="' + esc(r.id) + '">Ver</button><button type="button" class="frx-btn pq" style="background:#dc2626" data-exc="' + esc(r.id) + '">Excluir</button></div></div>';
    };
    var tabela = function (corpo) { return corpo; };
    var html = '';
    var nada = !a.teste.length && !a.compostas.length && !a.repetidas.length && !a.qtdLote.length;
    if (nada) html = '<p style="font-size:16px">✅ Nada somando errado. Todas as ' + (bd().rotas || []).length + ' rotas são individuais, sem repetições, sem rotas de teste e sem Qtd. copiada.</p>';
    if (a.compostas.length) html += '<h4 style="margin:6px 0">🔁 Rotas que juntam outras (' + a.compostas.length + ') — somam ' + moeda(soma(a.compostas.map(function (x) { return x.r; }))) + ' a mais</h4><p class="frx-muted">Têm vários destinos num campo só e repetem rotas individuais do mesmo dia.</p>' +
      tabela(a.compostas.map(function (x) { return linha(x.r, 'repete: ' + x.irmas.map(function (o) { return esc(o.destino) + ' (' + moeda(o.valor) + ')'; }).join(', ')); }).join(''));
    if (a.repetidas.length) html += '<h4 style="margin:12px 0 6px">📄 Rotas repetidas (' + a.repetidas.length + ') — somam ' + moeda(soma(a.repetidas.map(function (x) { return x.r; }))) + ' a mais</h4><p class="frx-muted">Mesmo cliente, data, origem, destino e valor de outra rota. Confira antes de excluir: pode ser um serviço feito duas vezes.</p>' +
      tabela(a.repetidas.map(function (x) { return linha(x.r, 'igual à rota de ' + dataBR(x.original.data)); }).join(''));
    if (a.teste.length) html += '<h4 style="margin:12px 0 6px">🧪 Rotas de TESTE (' + a.teste.length + ') — somam ' + moeda(soma(a.teste)) + ' nos totais</h4><p class="frx-muted">Rotas marcadas como teste entram no relatório e no painel de Rotas até serem apagadas.</p>' + tabela(a.teste.map(function (r) { return linha(r); }).join('')) +
      '<div style="margin:6px 0 12px"><button type="button" class="frx-btn pq" style="background:#dc2626" data-limpateste="1">Apagar as ' + a.teste.length + ' rotas de teste</button></div>';
    if (a.qtdLote.length) html += '<h4 style="margin:12px 0 6px">🔢 Qtd. copiada para todas as rotas de um lançamento (' + a.qtdLote.length + ')</h4><p class="frx-muted">Ex.: 4 destinos lançados juntos e cada rota ficou com Qtd. 4 (o total), em vez da quantidade de cada uma.</p>' +
      a.qtdLote.map(function (g, gi) { return tabela(g.map(function (r) { return linha(r, 'Qtd. ' + r.qtdMercadorias); }).join('')) + '<div style="margin:6px 0 12px"><button type="button" class="frx-btn ok pq" data-qtd="' + gi + '">Deixar Qtd. 1 em cada uma destas ' + g.length + ' rotas</button></div>'; }).join('');
    var j = janela('🔎 Conferir rotas', html, [{ txt: 'Fechar', cls: 'sec', fn: function (f) { f(); } }]);
    j.corpo.addEventListener('click', function (e) {
      var v = e.target.getAttribute('data-ver'), x = e.target.getAttribute('data-exc'), q = e.target.getAttribute('data-qtd');
      if (v) { j.fechar(); try { abrirModalEditarRota(String(v)); } catch (er) {} }
      if (x) { j.fechar(); try { deletarRota(String(x)); } catch (er) {} }
      if (e.target.getAttribute('data-limpateste')) {
        try {
          var b2 = bd(), ids = {}; a.teste.forEach(function (r) { ids[String(r.id)] = 1; try { if (typeof W.fastLixeiraGuardar === 'function') W.fastLixeiraGuardar(r.data || '', null, r); } catch (er) {} });
          if (!Array.isArray(b2.rotasExcluidas)) b2.rotasExcluidas = [];
          Object.keys(ids).forEach(function (k) { if (b2.rotasExcluidas.indexOf(k) < 0) b2.rotasExcluidas.push(k); });
          b2.rotas = (b2.rotas || []).filter(function (r) { return !(r && ids[String(r.id)]); });
          var sq = b2.sequencias || {};
          Object.keys(sq).forEach(function (d) { sq[d] = (sq[d] || []).filter(function (it) { return !(it && it.rotaId != null && ids[String(it.rotaId)]); }); });
          salvarStorage(); try { renderizar(); } catch (er) {} try { renderizarSequencia(); } catch (er) {} try { W.fastRelatorioRotasRender(); } catch (er) {}
          aviso(a.teste.length + ' rota(s) de teste apagada(s). Ficam na lixeira, se precisar recuperar.');
        } catch (er) {}
        e.target.disabled = true; e.target.textContent = '✓ Apagadas';
      }
      if (q != null) {
        a.qtdLote[+q].forEach(function (r) { r.qtdMercadorias = 1; r.updatedAt = new Date().toISOString(); });
        try { salvarStorage(); } catch (er) {}
        try { renderizar(); } catch (er) {}
        e.target.disabled = true; e.target.textContent = '✓ Ajustado';
      }
    });
  };


  /* =====================================================================
     ROTAS DO DIA SEM "PISCAR" (botões no lugar)
     A lista era redesenhada a cada sincronização — mesmo sem nada mudar — e o
     botão "Avisar cliente" entrava um instante depois, empurrando os outros.
     Agora: (1) só redesenha quando algo mudou de verdade; (2) enquanto você edita
     uma rota (ou digita), o redesenho espera você terminar; (3) os botões extras
     entram no mesmo instante, sempre no fim, sem mexer nos outros; (4) a tela
     não pula de posição.
     ===================================================================== */
  var ultimaAcao = 0;
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t && t.type === 'file' && t.closest && t.closest('#containerSequencia, .seq-item')) {
      [1500, 4000].forEach(function (ms) { setTimeout(function () { W.__frxForcarLista = true; try { renderizarSequencia(); } catch (er) {} }, ms); });
    }
  }, true);
  ['pointerdown', 'keydown', 'change'].forEach(function (ev) { document.addEventListener(ev, function () { ultimaAcao = Date.now(); }, true); });
  function editandoAgora() {
    try {
      // (antes: "há um item em edição no formulário" — se a edição era abandonada sem
      // salvar, a lista NUNCA mais era redesenhada, e a foto escolhida na galeria não
      // aparecia no card. Agora só conta se você estiver mesmo digitando no formulário.)
      var m = $('modalSequencia'); if (m && m.classList.contains('active')) return true;
      var f6 = $('f66SeqEdit'); if (f6 && f6.offsetParent !== null && getComputedStyle(f6).display !== 'none') return true;
      var er = $('modalEditarRota'); if (er && getComputedStyle(er).display !== 'none' && er.offsetParent !== null) return true;
      var a = document.activeElement;
      if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.closest && a.closest('#rotasDia') && !a.closest('.rd-filter-driver,#fastFiltroSeqStatusWrap') && a.type !== 'checkbox' && a.type !== 'date') return true;
    } catch (e) {}
    return false;
  }
  function assinaturaLista() {
    try {
      var d = ($('dpDataSequencia') || {}).value || '';
      // 5.3.8: TODOS os filtros das Rotas do Dia entram na assinatura (cliente, origem e
      // destino digitados também) — senão a lista não se redesenhava ao filtrar.
      var filtros = Array.prototype.map.call(document.querySelectorAll('#rotasDia .rd-filter-driver select, #rotasDia #fastFiltroSeqStatus, #rotasDia input[type=search], #rotasDia [id^="filtroSeq"], #rotasDia [id^="filtro"]:not([type=date])'), function (x) { return (x.id || '') + '=' + (x.type === 'checkbox' ? x.checked : x.value); }).join('|');
      // 5.3.8: assinatura "canônica" — ignora a ordem das chaves, campos vazios e carimbos
      // de sincronização. Antes, cada sincronização trazia o MESMO item com as chaves em outra
      // ordem (ou com campos vazios a mais) e a lista inteira era redesenhada à toa (tela piscando).
      var ign = { updatedAt: 1, ultimaModificacao: 1, statusUpdatedAt: 1, ordem: 1, updated_at: 1, _sync: 1, sincronizadoEm: 1 };
      function vazio(v) { return v === undefined || v === null || v === '' || v === false || (Array.isArray(v) && !v.length) || (v && typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length); }
      var itens = ((bd().sequencias || {})[d] || []).map(function (it) {
        if (!it) return '';
        var ks = Object.keys(it).filter(function (k) { return !ign[k] && !vazio(it[k]); }).sort();
        return ks.map(function (k) { var v = it[k]; return k + '=' + (typeof v === 'object' ? JSON.stringify(v) : String(v)); }).join('&');
      }).join('\n');
      return d + '#' + filtros + '#' + hsh(itens) + '#' + itens.length;
    } catch (e) { return String(Math.random()); }
  }
  function hsh(t) { var h = 0; for (var i = 0; i < t.length; i++) { h = ((h << 5) - h + t.charCodeAt(i)) | 0; } return String(h); }
  var sigLista = '', esperandoRender = false;
  function instalarListaEstavel() {
    var f = W.renderizarSequencia;
    if (typeof f !== 'function' || f.__frxEst) return;
    var g = function () {
      // 5.3.8: se esta camada já está dentro de outra igual (aconteceu de haver duas),
      // a de dentro só repassa — antes a de fora "gastava" o pedido de redesenho forçado
      // e a de dentro, achando que nada mudou, não redesenhava (ex.: foto que chegou do
      // Drive ficava com a miniatura em branco).
      if (W.__frxEstDentro) return f.apply(this, arguments);
      W.__frxEstDentro = true;
      try { return gInterno.apply(this, arguments); } finally { W.__frxEstDentro = false; }
    };
    var gInterno = function () {
      var cont = $('containerSequencia');
      var forcado = W.__frxForcarLista === true;
      var porUsuario = Date.now() - ultimaAcao < 1200 || forcado;
      W.__frxForcarLista = false;
      // 1) editando: espera terminar (salvar/fechar), depois redesenha uma vez só
      if (!porUsuario && editandoAgora()) {
        if (!esperandoRender) {
          esperandoRender = true;
          var desde = Date.now();
          // espera terminar a edição — mas nunca mais que 2 minutos
          var t = setInterval(function () { if (!editandoAgora() || Date.now() - desde > 120000) { clearInterval(t); esperandoRender = false; W.__frxForcarLista = true; g(); } }, 400);
        }
        return;
      }
      // 2) nada mudou: não redesenha (era isso que fazia os botões piscarem)
      var sig = assinaturaLista();
      // 5.3.8: mesmo logo após um toque, se nada mudou NÃO redesenha (eram 3 redesenhos
      // seguidos ao concluir uma rota — a tela piscava e mexia).
      if (!forcado && sig === sigLista && cont && cont.children.length) return;
      // 3) redesenha mantendo a posição da tela
      var y = W.scrollY;
      var r = f.apply(this, arguments);
      sigLista = sig;
      try { botoesAvisar(); } catch (e) {}
      try { botoesColeta(false); } catch (e) {}
      try { desenharEnvios(true); } catch (e) {}
      if (!porUsuario && Math.abs(W.scrollY - y) > 2) { try { W.scrollTo(0, y); } catch (e) {} }
      return r;
    };
    Object.keys(f).forEach(function (k) { try { g[k] = f[k]; } catch (e) {} });
    g.__frxEst = true; W.renderizarSequencia = g;
  }
  instalarListaEstavel();
  W.addEventListener('load', function () { instalarListaEstavel(); setTimeout(instalarListaEstavel, 1500); setTimeout(instalarListaEstavel, 4000); });
  setInterval(instalarListaEstavel, 5000);

  /* ---------------- ROTAS DO DIA: botões do formulário ----------------
     Carregar | Marcar Todos
     Agrupar  | Desmembrar Rotas
     LIMPAR   | Salvar e Adicionar Outra                                  */
  function limparFormSeq() {
    try {
      var f = $('formModalSeq'); if (f) f.reset();
      try { limparDestinosExtras(); } catch (e) {}
      var ce = $('containerCamposExtras'); if (ce) ce.innerHTML = '';
      ['seqItemId', 'seqQtdDestino', 'seqValorDestino'].forEach(function (id) { var el = $(id); if (el) el.value = ''; });
      var t = $('modalSeqTitulo'); if (t) t.innerHTML = '<i class="fa-solid fa-calendar-plus"></i> Criação de rotas';
      var ls = $('listaSugestoesSeq'); if (ls) { ls.innerHTML = ''; ls.style.display = 'none'; }
      try { atualizarPreviewAba2(); } catch (e) {}
      var c = $('seqCliente'); if (c) c.focus();
    } catch (e) {}
  }
  W.fastLimparFormSeq = limparFormSeq;
  function arrumarBotoesSeq() {
    var form = $('formModalSeq'); if (!form) return;
    var grid = form.querySelector('.rd-actions-grid'); if (!grid) return;
    var agr = grid.querySelector('[onclick*="abrirModalAgrupar"]'), desm = grid.querySelector('[onclick*="desmembrarRotas"]');
    if (agr && desm && agr.nextElementSibling !== desm) { grid.insertBefore(desm, agr.nextSibling); }
    if (desm) { desm.style.removeProperty('grid-column'); desm.style.setProperty('grid-column', 'auto', 'important'); }
    var acoes = grid.parentNode, salvar = acoes && acoes.querySelector('button[type=submit]');
    if (salvar && !acoes.querySelector('.frx-limpar-seq')) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'btn-secondary ripple frx-limpar-seq';
      // (o "\u200B" impede outra rotina antiga de esconder botões chamados só "Limpar")
      b.innerHTML = '<i class="fa-solid fa-eraser"></i> Limpar\u200B';
      b.onclick = limparFormSeq;
      acoes.insertBefore(b, salvar);
    }
    if (salvar && !acoes.__frxFlex) {
      acoes.__frxFlex = true;
      var linha = document.createElement('div'); linha.className = 'frx-linha-salvar';
      linha.style.cssText = 'display:grid;grid-template-columns:1fr 2fr;gap:10px;width:100%;margin-top:10px';
      var lp = acoes.querySelector('.frx-limpar-seq');
      acoes.insertBefore(linha, salvar); linha.appendChild(lp); linha.appendChild(salvar);
      [lp, salvar].forEach(function (x) { x.style.setProperty('width', '100%', 'important'); x.style.setProperty('min-height', '48px', 'important'); x.style.setProperty('margin', '0', 'important'); });
    }
  }
  W.addEventListener('load', function () { arrumarBotoesSeq(); setTimeout(arrumarBotoesSeq, 1500); });
  setInterval(arrumarBotoesSeq, 4000);

  /* ---------------- SUGESTÕES nos filtros (só o nome já cadastrado) ---------------- */
  var CAMPOS_SUG = {
    filtroSeqCliente: 'cliente', filtroSeqOrigem: 'origem', filtroSeqDestino: 'destino',
    filtroNome: 'cliente', /* 5.3.8: filtro de cliente da aba Rotas também sugere os nomes */
    filtroRotaOrigem: 'origem', filtroRotaDestino: 'destino',
    fastRelFiltroCliente: 'cliente', fastRelFiltroOrigem: 'origem', fastRelFiltroDestino: 'destino',
    // edição de rota (aba Rotas), editor rápido das Rotas do Dia e destino do Adicionar rota
    editTxtCliente: 'cliente', editTxtOrigem: 'origem', editTxtDestino: 'destino',
    f66eCli: 'cliente', f66eOri: 'origem', f66eDes: 'destino', txtDestino: 'destino'
  };
  function tipoCampo(el) {
    if (!el || el.tagName !== 'INPUT') return '';
    if (el.dataset && el.dataset.f538lug === '1') return '';   // 5.3.8: destino do ROTAS tem lista própria (LUGARES com endereço)
    if (CAMPOS_SUG[el.id]) return CAMPOS_SUG[el.id];
    // destinos extras (Adicionar rota e Rotas do Dia) e o destino principal das Rotas do Dia
    if (el.classList && (el.classList.contains('destino-extra-input') || el.classList.contains('destino-extra-rota-input') || el.classList.contains('seq-destino-input'))) return 'destino';
    return '';
  }
  var cacheSug = { em: 0, d: null };
  function valoresSug() {
    if (cacheSug.d && Date.now() - cacheSug.em < 15000) return cacheSug.d;
    var m = { cliente: {}, origem: {}, destino: {} };
    function add(t, v) { v = String(v == null ? '' : v).trim(); if (!v || v === '-' || /[,;|]/.test(v)) return; var k = norm(v); if (!k) return; var e = m[t][k] || (m[t][k] = { n: 0, nomes: {} }); e.n++; e.nomes[v] = (e.nomes[v] || 0) + 1; }
    // 5.3.8: sugestões só do que está CADASTRADO (Clientes e Lugares). Antes entravam também
    // nomes digitados em rotas antigas (ex.: "Jaci" aparecia sem existir em lugar nenhum).
    (bd().clientes || []).forEach(function (c) { if (c) add('cliente', c.nome); });
    (bd().destinos || []).forEach(function (x) { if (x) { add('destino', x.nome); add('origem', x.nome); } });
    var out = {};
    Object.keys(m).forEach(function (t) {
      out[t] = Object.keys(m[t]).map(function (k) { var e = m[t][k], melhor = Object.keys(e.nomes).sort(function (a2, b2) { return e.nomes[b2] - e.nomes[a2]; })[0]; return { k: k, nome: melhor, n: e.n }; });
    });
    cacheSug = { em: Date.now(), d: out };
    return out;
  }
  var caixaSug = null, campoSug = null;
  function fecharSug() { if (caixaSug) caixaSug.style.setProperty('display', 'none', 'important'); }
  function mostrarSug(inp) {
    var tipo = tipoCampo(inp); if (!tipo) return;
    var q = norm(inp.value);
    if (!q) { fecharSug(); return; }
    var lista = valoresSug()[tipo].filter(function (x) { return x.k.indexOf(q) >= 0 && x.k !== q; })
      .sort(function (a2, b2) { var pa = a2.k.indexOf(q) === 0 ? 0 : 1, pb = b2.k.indexOf(q) === 0 ? 0 : 1; return pa - pb || b2.n - a2.n || a2.nome.localeCompare(b2.nome, 'pt-BR'); }).slice(0, 8);
    if (!lista.length) { fecharSug(); return; }
    if (!caixaSug) {
      // a lista fica "solta" na tela, logo abaixo do campo (antes ficava dentro da linha
      // do campo e, nas Rotas do Dia, espremia o Destino e aparecia ao lado)
      caixaSug = document.createElement('div'); caixaSug.className = 'frx-sug'; caixaSug.setAttribute('role', 'listbox');
      [['position', 'fixed'], ['z-index', '2147483000'], ['display', 'none'], ['background', 'var(--card-bg,#fff)'], ['border', '1px solid var(--border,#cbd5e1)'],
       ['border-radius', '12px'], ['box-shadow', '0 12px 30px rgba(15,23,42,.18)'], ['overflow', 'hidden auto'], ['max-height', '260px'], ['margin', '0'], ['padding', '0']]
        .forEach(function (kv) { caixaSug.style.setProperty(kv[0], kv[1], 'important'); });
      caixaSug.addEventListener('mousedown', function (e) { e.preventDefault(); });
      caixaSug.addEventListener('pointerdown', function (e) { e.preventDefault(); });
      caixaSug.addEventListener('click', function (e) {
        var it = e.target.closest && e.target.closest('[data-v]'); if (!it || !campoSug) return;
        campoSug.value = it.getAttribute('data-v'); fecharSug();
        try { campoSug.dispatchEvent(new Event('input', { bubbles: true })); campoSug.dispatchEvent(new Event('change', { bubbles: true })); } catch (er) {}
      });
      document.body.appendChild(caixaSug);
      var reposicionar = function () { if (caixaSug.style.display !== 'none' && campoSug) posicionarSug(campoSug); };
      W.addEventListener('scroll', reposicionar, true); W.addEventListener('resize', reposicionar);
      if (W.visualViewport) { W.visualViewport.addEventListener('resize', reposicionar); W.visualViewport.addEventListener('scroll', reposicionar); }
    }
    campoSug = inp;
    caixaSug.innerHTML = lista.map(function (x) { return '<div class="suggestion-item" role="option" data-v="' + esc(x.nome) + '">' + esc(x.nome) + '</div>'; }).join('');
    caixaSug.style.setProperty('display', 'block', 'important');
    posicionarSug(inp);
  }
  function posicionarSug(inp) {
    var r = inp.getBoundingClientRect();
    if (!r.width || r.bottom < 0) { fecharSug(); return; }
    var vv = W.visualViewport, altTela = vv ? vv.height + vv.offsetTop : W.innerHeight, largTela = W.innerWidth;
    var larg = Math.min(Math.max(r.width, 220), largTela - 16), esq = Math.min(Math.max(8, r.left), largTela - larg - 8);
    var alt = Math.min(caixaSug.scrollHeight || 200, 260);
    var embaixo = altTela - r.bottom, top = (embaixo < alt + 12 && r.top > embaixo) ? (r.top - alt - 4) : (r.bottom + 4);   // sem espaço (teclado): abre para cima
    caixaSug.style.setProperty('left', esq + 'px', 'important');
    caixaSug.style.setProperty('top', top + 'px', 'important');
    caixaSug.style.setProperty('width', larg + 'px', 'important');
  }
  document.addEventListener('input', function (e) { if (tipoCampo(e.target)) mostrarSug(e.target); }, true);
  document.addEventListener('focusin', function (e) { if (tipoCampo(e.target) && e.target.value) mostrarSug(e.target); }, true);
  document.addEventListener('focusout', function (e) { var inp = e.target; if (tipoCampo(inp)) setTimeout(function () { if (campoSug === inp && document.activeElement !== inp) fecharSug(); }, 150); }, true);

  /* ---------------- BOTÕES FUNCIONAM NO PRIMEIRO TOQUE, COM O TECLADO ABERTO ----------------
     Ao tocar num botão com o teclado aberto, o campo perdia o foco ANTES do clique:
     o teclado fechava, a tela se reajustava e o botão "fugia" do dedo — o toque se
     perdia e era preciso tocar de novo. Agora o toque no botão não tira o foco do
     campo (a tela não se mexe), o botão funciona na hora e, se for de salvar/
     concluir, o teclado fecha logo depois. */
  function campoDeTexto(el) {
    if (!el) return false;
    if (el.isContentEditable) return true;
    if (el.tagName === 'TEXTAREA') return true;
    if (el.tagName !== 'INPUT') return false;
    return /^(text|search|email|tel|number|password|url|)$/i.test(el.type || '');
  }
  function alvoBotao(t) {
    var b = t && t.closest && t.closest('button, [role="button"], .btn-primary, .btn-secondary, .btn-success, .btn-danger, .btn-warning, .btn-whatsapp, .frx-btn');
    if (!b) return null;
    if (b.closest('.suggestions-list, .frx-sug, #frxPin')) return null;      // listas de sugestão já cuidam disso
    if (b.tagName === 'INPUT' || b.tagName === 'LABEL') return null;
    return b;
  }
  function segurarFoco(e) {
    var ativo = document.activeElement;
    if (!campoDeTexto(ativo)) return;
    var b = alvoBotao(e.target);
    if (!b || b.disabled || b.contains(ativo)) return;
    e.preventDefault();   // não deixa o campo perder o foco agora (a tela não se mexe)
  }
  document.addEventListener('pointerdown', segurarFoco, true);
  document.addEventListener('mousedown', segurarFoco, true);
  // No clique (antes da ação do botão), o campo é confirmado: formatação, valor
  // digitado e "mudou" rodam primeiro — e o teclado fecha em seguida.
  document.addEventListener('click', function (e) {
    var b = alvoBotao(e.target); if (!b || b.disabled) return;
    var a2 = document.activeElement;
    if (campoDeTexto(a2) && !b.contains(a2)) { try { a2.blur(); } catch (er) {} }
  }, true);

  /* =====================================================================
     CENTRAL DE SUPORTE (PAINEL) — responde os atendimentos dos apps Cliente e
     Motorista e edita o que eles veem (contatos, horário, aviso, perguntas).
     ===================================================================== */
  var SUP = { abertos: 0, ultimoAviso: 0, falta: false };
  async function supGet(caminho) {
    var r = await fetch(SUPABASE_URL + '/' + caminho, { headers: cab(), cache: 'no-store' });
    if (r.status === 404) { SUP.falta = true; throw new Error('Falta rodar o SQL da Central de Atendimento no Supabase.'); }
    if (!r.ok) throw new Error('Sem permissão ou falha (' + r.status + ').');
    return r.json();
  }
  async function supEnviar(metodo, caminho, corpo, prefer) {
    var r = await fetch(SUPABASE_URL + '/' + caminho, { method: metodo, headers: cab({ 'Prefer': prefer || 'return=minimal' }), body: JSON.stringify(corpo) });
    if (!r.ok) { var t = ''; try { t = await r.text(); } catch (e) {} throw new Error('Falha (' + r.status + ') ' + t.slice(0, 120)); }
  }
  async function supContar() {
    if (!token() || !navigator.onLine) return;
    try {
      var l = await supGet('suporte_chamados?select=id,nao_lidas_empresa,status&or=(status.eq.aberto,nao_lidas_empresa.gt.0)&limit=200');
      var n = l.filter(function (x) { return x.nao_lidas_empresa > 0 || x.status === 'aberto'; }).length;
      var novas = l.reduce(function (t, x) { return t + (x.nao_lidas_empresa || 0); }, 0);
      if (novas > SUP.ultimoAviso) aviso('🎧 Nova mensagem na Central de Suporte (' + novas + ').', 'info');
      SUP.ultimoAviso = novas; SUP.abertos = n;
      var sp = document.querySelector('#frxTools [data-a="sup"] span'); if (sp) sp.textContent = n ? n + ' aguardando resposta' : 'clientes e motoristas';
    } catch (e) {}
  }
  setTimeout(supContar, 9000); setInterval(function () { if (!document.hidden) supContar(); }, 60000);
  function quandoBR(s2) { try { var d = new Date(s2); return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } }

  W.fastCentralSuporte = function () {
    var div = document.createElement('div');
    div.innerHTML = '<div class="frx-row"><button type="button" class="frx-btn pq" data-aba="at">Atendimentos</button><button type="button" class="frx-btn sec pq" data-aba="ct">O que aparece nos apps</button></div><div id="frxSupCorpo"></div>';
    var j = janela('🎧 Central de Suporte', div, [{ txt: 'Fechar', cls: 'sec', fn: function (f) { clearInterval(tSup); f(); } }]);
    var corpoS = $('frxSupCorpo'), filtro = 'abertos', tSup = 0, atual = null;
    function abas(qual) { div.querySelectorAll('[data-aba]').forEach(function (b2) { b2.className = 'frx-btn pq' + (b2.getAttribute('data-aba') === qual ? '' : ' sec'); }); }
    async function lista() {
      abas('at'); atual = null; clearInterval(tSup);
      corpoS.innerHTML = '<p class="frx-muted">Carregando…</p>';
      try {
        var l = await supGet('suporte_chamados?select=*&order=atualizado_em.desc&limit=150' + (filtro === 'abertos' ? '&status=neq.fechado' : ''));
        corpoS.innerHTML = '<div class="frx-row"><button type="button" class="frx-btn ' + (filtro === 'abertos' ? '' : 'sec ') + 'pq" data-f="abertos">Em andamento</button><button type="button" class="frx-btn ' + (filtro === 'todos' ? '' : 'sec ') + 'pq" data-f="todos">Todos</button></div>' +
          (l.map(function (x) {
            var tag = x.status === 'fechado' ? '✔️ Encerrado' : x.status === 'respondido' ? '💬 Respondido' : '🟡 Aguardando';
            return '<div data-c="' + x.id + '" style="border:1px solid var(--border,#e2e8f0);border-radius:12px;padding:10px 12px;margin:6px 0;cursor:pointer">' +
              '<div style="display:flex;justify-content:space-between;gap:8px"><b>' + (x.origem === 'motorista' ? '🚚 ' : '👤 ') + esc(x.nome || 'Sem nome') + '</b><span class="frx-muted">' + tag + '</span></div>' +
              '<div>' + esc(x.assunto || '') + (x.nao_lidas_empresa ? ' <span class="frx-pill" style="background:#fee2e2;color:#991b1b">' + x.nao_lidas_empresa + ' nova(s)</span>' : '') + '</div>' +
              '<div class="frx-muted">' + esc([x.email, x.contato].filter(Boolean).join(' · ')) + ' · ' + quandoBR(x.atualizado_em) + '</div></div>';
          }).join('') || '<p class="frx-muted">Nenhum atendimento ' + (filtro === 'abertos' ? 'em andamento' : '') + '.</p>');
      } catch (e) { corpoS.innerHTML = '<p style="color:#b91c1c;font-weight:700">' + esc(e.message) + '</p>'; }
    }
    async function conversa(id) {
      atual = id;
      try {
        var c = (await supGet('suporte_chamados?select=*&id=eq.' + id))[0]; if (!c) return lista();
        var m = await supGet('suporte_mensagens?select=*&chamado_id=eq.' + id + '&order=id.asc');
        corpoS.innerHTML = '<div class="frx-row"><button type="button" class="frx-btn sec pq" data-voltar>← Voltar</button>' + (c.status !== 'fechado' ? '<button type="button" class="frx-btn sec pq" data-encerrar>Encerrar atendimento</button>' : '') + '</div>' +
          '<div style="margin-bottom:8px"><b>' + (c.origem === 'motorista' ? '🚚 Motorista ' : '👤 Cliente ') + esc(c.nome || '') + '</b><div class="frx-muted">' + esc([c.assunto, c.email, c.contato].filter(Boolean).join(' · ')) + '</div></div>' +
          '<div id="frxSupMsgs" style="max-height:46vh;overflow:auto">' + m.map(function (x) {
            var emp = x.autor === 'empresa';
            return '<div style="max-width:85%;margin:6px 0;' + (emp ? 'margin-left:auto;background:#4f46e5;color:#fff' : 'background:#f1f5f9;color:#0f172a') + ';padding:9px 12px;border-radius:14px;white-space:pre-wrap">' + supTexto(x.texto) + '<div style="font-size:11px;opacity:.7;margin-top:3px">' + (emp ? 'FAST · ' : '') + quandoBR(x.criado_em) + '</div></div>';
          }).join('') + '</div>' +
          '<textarea class="frx-in" id="frxSupResp" rows="3" maxlength="2000" placeholder="Responder…" style="margin-top:8px"></textarea>' +
          '<div class="frx-row" style="margin-top:8px"><button type="button" class="frx-btn sec" data-sup-anexo title="Enviar imagem da galeria" style="flex:0 0 54px">📎</button><input type="file" accept="image/*" id="frxSupAnexo" hidden><button type="button" class="frx-btn ok" data-responder style="flex:1">Enviar resposta</button></div>';
        var cx = $('frxSupMsgs'); if (cx) cx.scrollTop = cx.scrollHeight;
        if (c.nao_lidas_empresa) { try { await supEnviar('PATCH', 'suporte_chamados?id=eq.' + id, { nao_lidas_empresa: 0 }); } catch (e) {} supContar(); }
        clearInterval(tSup); tSup = setInterval(function () { var ta = $('frxSupResp'); if (atual === id && !(ta && ta.value) && document.body.contains(corpoS)) conversa(id); }, 20000);
        corpoS.__chamado = c;
      } catch (e) { corpoS.innerHTML = '<p style="color:#b91c1c;font-weight:700">' + esc(e.message) + '</p>'; }
    }
    async function conteudoTela() {
      abas('ct'); atual = null; clearInterval(tSup);
      corpoS.innerHTML = '<p class="frx-muted">Carregando…</p>';
      var c = {};
      try { var l = await supGet('suporte_conteudo?select=dados&id=eq.1'); c = (l[0] && l[0].dados) || {}; } catch (e) { corpoS.innerHTML = '<p style="color:#b91c1c;font-weight:700">' + esc(e.message) + '</p>'; return; }
      var perguntas = Array.isArray(c.perguntas) ? c.perguntas.slice() : [];
      function campo(id, rot, v, tipo) { return '<label class="frx-muted" style="display:block;margin-top:10px">' + rot + '</label>' + (tipo === 'area' ? '<textarea class="frx-in" id="' + id + '" rows="3">' + esc(v || '') + '</textarea>' : '<input class="frx-in" id="' + id + '" value="' + esc(v || '') + '">'); }
      function desenharPerg() {
        $('frxSupPerg').innerHTML = perguntas.map(function (p2, i) {
          return '<div style="border:1px solid var(--border,#e2e8f0);border-radius:12px;padding:10px;margin:6px 0"><input class="frx-in" data-pq="' + i + '" placeholder="Pergunta" value="' + esc(p2.pergunta || '') + '">' +
            '<textarea class="frx-in" data-pr="' + i + '" rows="2" placeholder="Resposta" style="margin-top:6px">' + esc(p2.resposta || '') + '</textarea>' +
            '<div class="frx-row" style="margin:6px 0 0"><select class="frx-in" data-pp="' + i + '" style="flex:1"><option value="todos">Para todos</option><option value="cliente">Só clientes</option><option value="motorista">Só motoristas</option></select><button type="button" class="frx-btn sec pq" data-prm="' + i + '">Remover</button></div></div>';
        }).join('') || '<p class="frx-muted">Nenhuma pergunta ainda.</p>';
        perguntas.forEach(function (p2, i) { var sl = corpoS.querySelector('[data-pp="' + i + '"]'); if (sl) sl.value = p2.para || 'todos'; });
      }
      corpoS.innerHTML = '<p class="frx-muted" style="margin:0">Isto aparece na Central de Atendimento dos apps Cliente e Motorista.</p>' +
        campo('frxSupAviso', '📢 Aviso em destaque (deixe vazio para não mostrar)', c.aviso, 'area') +
        campo('frxSupWa', '💬 WhatsApp de atendimento (com DDD)', c.whatsapp) +
        campo('frxSupTel', '📞 Telefone para ligar', c.telefone) +
        campo('frxSupEmail', '✉️ E-mail', c.email) +
        campo('frxSupHor', '🕒 Horário de atendimento', c.horario || 'Segunda a sábado, das 8h às 18h') +
        campo('frxSupMsg', 'Mensagem de boas-vindas', c.mensagem, 'area') +
        campo('frxSupAss', 'Assuntos para escolher (um por linha; vazio = padrão)', (c.assuntos || []).join('\n'), 'area') +
        '<h4 style="margin:14px 0 4px">Perguntas frequentes</h4><div id="frxSupPerg"></div><button type="button" class="frx-btn sec pq" data-padd>➕ Adicionar pergunta</button>' +
        '<div class="frx-row" style="margin-top:14px"><button type="button" class="frx-btn ok" data-salvar-ct style="flex:1">Salvar o que aparece nos apps</button></div>';
      desenharPerg();
      corpoS.__perguntas = perguntas; corpoS.__desenharPerg = desenharPerg;
    }
    j.corpo.addEventListener('input', function (e) {
      var pg = corpoS.__perguntas; if (!pg) return;
      var a2 = e.target.getAttribute('data-pq'), b2 = e.target.getAttribute('data-pr');
      if (a2 != null) pg[+a2].pergunta = e.target.value; if (b2 != null) pg[+b2].resposta = e.target.value;
    });
    j.corpo.addEventListener('change', function (e) { var pg = corpoS.__perguntas, c2 = e.target.getAttribute('data-pp'); if (pg && c2 != null) pg[+c2].para = e.target.value; });
    j.corpo.addEventListener('click', async function (e) {
      var t = e.target;
      var ab = t.getAttribute('data-aba'); if (ab === 'at') return lista(); if (ab === 'ct') return conteudoTela();
      var f2 = t.getAttribute('data-f'); if (f2) { filtro = f2; return lista(); }
      var c3 = t.closest && t.closest('[data-c]'); if (c3) return conversa(c3.getAttribute('data-c'));
      if (t.hasAttribute('data-voltar')) return lista();
      if (t.hasAttribute('data-padd')) { corpoS.__perguntas.push({ pergunta: '', resposta: '', para: 'todos' }); return corpoS.__desenharPerg(); }
      var rm = t.getAttribute('data-prm'); if (rm != null) { corpoS.__perguntas.splice(+rm, 1); return corpoS.__desenharPerg(); }
      if (t.hasAttribute('data-encerrar') && atual) { try { await supEnviar('PATCH', 'suporte_chamados?id=eq.' + atual, { status: 'fechado', atualizado_em: new Date().toISOString() }); aviso('Atendimento encerrado.'); lista(); } catch (er) { aviso(er.message, 'error'); } return; }
      if (t.hasAttribute('data-sup-ver')) { supVer(t.getAttribute('data-sup-ver')); return; }
      if (t.hasAttribute('data-sup-anexo') && atual) {
        var fi = $('frxSupAnexo'); if (!fi) return;
        fi.onchange = async function () {
          var f = fi.files && fi.files[0]; fi.value = ''; if (!f) return;
          t.disabled = true; t.textContent = '⏳';
          try {
            var u = await supSubir(f), leg = (($('frxSupResp') || {}).value || '').trim(), c5 = corpoS.__chamado || {};
            await supEnviar('POST', 'suporte_mensagens', [{ chamado_id: Number(atual), autor: 'empresa', texto: ((leg ? leg + ' ' : '') + '[img]' + u).slice(0, 2000) }]);
            await supEnviar('PATCH', 'suporte_chamados?id=eq.' + atual, { status: 'respondido', atualizado_em: new Date().toISOString(), nao_lidas_empresa: 0, nao_lidas_usuario: (Number(c5.nao_lidas_usuario) || 0) + 1 });
            if ($('frxSupResp')) $('frxSupResp').value = ''; conversa(atual);
          } catch (er) { aviso(er.message || er, 'error'); t.disabled = false; t.textContent = '📎'; }
        };
        fi.click(); return;
      }
      if (t.hasAttribute('data-responder') && atual) {
        var ta = $('frxSupResp'), v = (ta.value || '').trim(); if (!v) return;
        t.disabled = true;
        try {
          var c4 = corpoS.__chamado || {};
          await supEnviar('POST', 'suporte_mensagens', [{ chamado_id: Number(atual), autor: 'empresa', texto: v.slice(0, 2000) }]);
          await supEnviar('PATCH', 'suporte_chamados?id=eq.' + atual, { status: 'respondido', atualizado_em: new Date().toISOString(), nao_lidas_empresa: 0, nao_lidas_usuario: (Number(c4.nao_lidas_usuario) || 0) + 1 });
          ta.value = ''; conversa(atual);
        } catch (er) { aviso(er.message, 'error'); t.disabled = false; }
        return;
      }
      if (t.hasAttribute('data-salvar-ct')) {
        var val = function (id) { return (($(id) || {}).value || '').trim(); };
        var dados = { aviso: val('frxSupAviso'), whatsapp: val('frxSupWa'), telefone: val('frxSupTel'), email: val('frxSupEmail'), horario: val('frxSupHor'), mensagem: val('frxSupMsg'),
          assuntos: val('frxSupAss').split('\n').map(function (x) { return x.trim(); }).filter(Boolean),
          perguntas: (corpoS.__perguntas || []).filter(function (p3) { return p3 && String(p3.pergunta || '').trim(); }) };
        t.disabled = true;
        try { await supEnviar('POST', 'suporte_conteudo', [{ id: 1, dados: dados, updated_at: new Date().toISOString() }], 'resolution=merge-duplicates,return=minimal'); aviso('Salvo. Já aparece nos apps Cliente e Motorista.'); }
        catch (er) { aviso(er.message, 'error'); }
        t.disabled = false;
      }
    });
    lista();
  };

  /* ---------------- NAVEGAR: Mapa do FAST, Google Maps ou Waze (com "usar sempre") ---------------- */
  function instalarNavegar() {
    var f = W.navAbrirGpsDropdown;
    if (typeof W.fastNavegar !== 'function' || (f && f.__frx)) return;
    var g = function (ev, destino) { try { if (ev && ev.stopPropagation) ev.stopPropagation(); } catch (e) {} W.fastNavegar(destino); };
    g.__frx = true; W.navAbrirGpsDropdown = g;
  }
  W.addEventListener('load', function () { instalarNavegar(); setTimeout(instalarNavegar, 2000); });
  setInterval(instalarNavegar, 5000);

  /* ---------------- NOMES: primeira letra de cada palavra maiúscula, o resto como digitado ----------------
     "jose adailton de medeiros" → "Jose Adailton De Medeiros"; siglas digitadas em
     maiúsculas continuam assim (WM, FCF, CE, MGZ). Antes, o cadastro de clientes e
     de motoristas deixava o resto em minúsculas ("Fcf", "Wm"). */
  function primeiraMaiuscula(txt) {
    return String(txt).replace(/(^|[\s\-\/(])([a-zà-ÿ])/g, function (m, sep, l) { return sep + l.toUpperCase(); });
  }
  function aplicarNome(el) {
    if (!el || el.value == null) return;
    var novo = primeiraMaiuscula(el.value);
    if (novo === el.value) return;
    var p1 = el.selectionStart, p2 = el.selectionEnd;
    el.value = novo;
    try { if (p1 != null) el.setSelectionRange(p1, p2); } catch (e) {}
  }
  var CAMPOS_NOME = {
    txtCliente: 1, txtOrigem: 1, txtDestino: 1, seqCliente: 1, seqOrigem: 1, seqDestino: 1,
    editTxtCliente: 1, editTxtOrigem: 1, editTxtDestino: 1, f66eCli: 1, f66eOri: 1, f66eDes: 1,
    clienteNome: 1, clienteApelido: 1, clienteResponsavel: 1, clienteLogradouro: 1, clienteBairro: 1, clienteCidadeUf: 1,
    motoristaNome: 1, motoristaLogradouro: 1, motoristaBairro: 1, motoristaCidadeUf: 1, motoristaVeiculo: 1, motoristaCor: 1,
    editDestinoNome: 1, editDestinoBairro: 1, editDestinoEndereco: 1, empNomeFantasia: 1, empBairro: 1
  };
  function campoDeNome(el) {
    if (!el || el.tagName !== 'INPUT' || (el.type && el.type !== 'text' && el.type !== 'search')) return false;
    if (CAMPOS_NOME[el.id]) return true;
    var c = el.classList; return !!(c && (c.contains('destino-extra-input') || c.contains('destino-extra-rota-input') || c.contains('seq-destino-input')));
  }
  document.addEventListener('input', function (e) {
    if (e.isComposing || W.__fastIMECompondo) return;      // ditado por voz: espera terminar
    if (campoDeNome(e.target)) aplicarNome(e.target);
  });
  document.addEventListener('compositionend', function (e) { if (campoDeNome(e.target)) setTimeout(function () { aplicarNome(e.target); }, 0); }, true);
  (function () {
    function ligar() {
      var f = W.capitalizarNome; if (typeof f !== 'function' || f.__frx) return;
      var g = function (input) { if (W.__fastIMECompondo) return f.apply(this, arguments); aplicarNome(input); };
      g.__frx = true; W.capitalizarNome = g;
    }
    ligar(); W.addEventListener('load', function () { ligar(); setTimeout(ligar, 2000); });
  })();

  /* ---------------- ATALHOS DE TECLADO (computador) ----------------
     Alt + Shift + letra. Não usa Ctrl+A/C/V/X/Z/Y/S/P/F nem outros de edição,
     nem os do navegador (Alt+Shift+B, I, T, A). Ctrl + / abre os comandos. */
  function irPara(aba, foco) {
    try { if (typeof W.proIr === 'function') W.proIr(aba); else trocarAba(null, aba); } catch (e) { try { trocarAba(null, aba); } catch (er) {} }
    if (foco) setTimeout(function () { var el = $(foco); if (el) el.focus(); }, 350);
  }
  var ATALHOS = [
    ['KeyH', 'Início (Centro de Operações)', function () { irPara('central'); }, 'central'],
    ['KeyN', 'Nova rota', function () { irPara('rotas', 'txtCliente'); }, 'rotas'],
    ['KeyR', 'Rotas', function () { irPara('rotas'); }, null],
    ['KeyD', 'Rotas do Dia', function () { irPara('rotasDia', 'seqCliente'); }, 'rotasDia'],
    ['KeyM', 'Mapa & Rastreamento', function () { irPara('rastreamento'); }, 'rastreamento'],
    ['KeyG', 'Dashboard (gráficos)', function () { irPara('dashboard'); }, 'dashboard'],
    ['KeyE', 'Despesas', function () { irPara('despesas'); }, 'despesas'],
    ['KeyC', 'Clientes', function () { irPara('clientes'); }, 'clientes'],
    ['KeyO', 'Motoristas', function () { irPara('motoristas'); }, 'motoristas'],
    ['KeyL', 'Lugares', function () { irPara('lugares'); }, 'lugares'],
    ['KeyU', 'Recursos Humanos', function () { irPara('rh'); }, 'rh'],
    ['KeyQ', 'Buscar em tudo', function () { W.fastBuscaCompleta(); }, null],
    ['KeyK', 'Cobrança', function () { W.fastCobranca(); }, null],
    ['KeyF', 'Fechamento do período', function () { W.fastFechamentoPeriodo(); }, null],
    ['KeyP', 'Tabela de preços', function () { W.fastTabelaPrecos(); }, null],
    ['KeyV', 'Conferir rotas', function () { W.fastConferirRotas(); }, null],
    ['KeyS', 'Central de Suporte', function () { W.fastCentralSuporte(); }, null],
    ['KeyY', 'Sincronização', function () { if (W.fastDiagnosticoSync) W.fastDiagnosticoSync(); }, null],
    ['KeyJ', 'Configurações', function () { irPara('configuracoes'); }, 'configuracoes'],
    ['KeyW', 'Rastreios e coletas', function () { W.fastRastreios(); }, null]
  ];
  function rotuloAtalho(code) { return 'Alt+Shift+' + code.replace('Key', ''); }
  document.addEventListener('keydown', function (e) {
    if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey || e.repeat) return;
    var a = ATALHOS.filter(function (x) { return x[0] === e.code; })[0]; if (!a) return;
    e.preventDefault(); e.stopPropagation();
    try { if (typeof W.proFecharComandos === 'function') W.proFecharComandos(); } catch (er) {}
    try { a[2](); } catch (er) {}
  }, true);
  W.fastAtalhos = function () {
    janela('⌨️ Atalhos do teclado', '<p class="frx-muted" style="margin:0 0 10px">Segure <b>Alt</b> e <b>Shift</b> e aperte a letra. <b>Ctrl + /</b> abre os comandos.</p>' +
      '<div class="frx-wrap"><table class="frx-tb"><tbody>' + ATALHOS.map(function (x) { return '<tr><td><kbd style="font:700 12px monospace;background:#eef2ff;border:1px solid #c7d2fe;border-radius:6px;padding:2px 6px;white-space:nowrap">' + rotuloAtalho(x[0]) + '</kbd></td><td>' + esc(x[1]) + '</td></tr>'; }).join('') + '</tbody></table></div>',
      [{ txt: 'Fechar', cls: 'sec', fn: function (f) { f(); } }]);
  };
  // atalhos aparecem na lista de comandos (Ctrl + /), que também ganha as Ferramentas FAST
  function instalarComandos() {
    var f = W.proFiltrarComandos;
    if (typeof f !== 'function' || f.__frx) return;
    var g = function (q) {
      var r = f.apply(this, arguments);
      try {
        var box = $('proCmdList'); if (!box) return r;
        var qq = norm(q || '');
        var presentes = {};
        box.querySelectorAll('.pro-cmd-item').forEach(function (it) {
          var m = String(it.getAttribute('onclick') || '').match(/proIr\('([^']+)'\)/);
          if (m) presentes[m[1]] = 1;
          var a = m && ATALHOS.filter(function (x) { return x[3] === m[1]; })[0];
          if (a && !it.querySelector('.frx-kbd')) { var k = document.createElement('kbd'); k.className = 'frx-kbd'; k.textContent = rotuloAtalho(a[0]); it.appendChild(k); }
        });
        ATALHOS.filter(function (x) { return (!x[3] || !presentes[x[3]]) && x[0] !== 'KeyR' && (!qq || norm(x[1]).indexOf(qq) >= 0); }).forEach(function (x) {
          var bt = document.createElement('button'); bt.type = 'button'; bt.className = 'pro-cmd-item';
          bt.innerHTML = '<span>⚙️ ' + esc(x[1]) + '</span><kbd class="frx-kbd">' + rotuloAtalho(x[0]) + '</kbd>';
          bt.onclick = function () { try { W.proFecharComandos(); } catch (e) {} x[2](); };
          box.appendChild(bt);
        });
        if (!qq || 'atalhos teclado'.indexOf(qq) >= 0) {
          var at = document.createElement('button'); at.type = 'button'; at.className = 'pro-cmd-item';
          at.innerHTML = '<span>⌨️ Ver todos os atalhos do teclado</span><kbd class="frx-kbd">Ctrl+/</kbd>';
          at.onclick = function () { try { W.proFecharComandos(); } catch (e) {} W.fastAtalhos(); };
          box.appendChild(at);
        }
      } catch (e) {}
      return r;
    };
    g.__frx = true; W.proFiltrarComandos = g;
  }
  (function () {
    var css = document.createElement('style');
    css.textContent = '.frx-kbd{margin-left:auto;font:700 11px/1 ui-monospace,monospace;background:#eef2ff;color:#3730a3;border:1px solid #c7d2fe;border-radius:6px;padding:3px 6px;white-space:nowrap}' +
      '@media(hover:none),(max-width:820px){.frx-kbd{display:none}}';
    (document.head || document.documentElement).appendChild(css);
  })();
  W.addEventListener('load', function () { instalarComandos(); setTimeout(instalarComandos, 2000); });
  setInterval(instalarComandos, 6000);

  /* ---------------- UMA SÓ LISTA DE LETRAS ----------------
     Lugares (e Motoristas, RH, Clientes) tinham duas fileiras de letras: a antiga
     "Filtrar por letra" e a nova "Letra: Todos (N)", que mostra a contagem e
     trabalha junto com as páginas e o Unificar. Fica só a nova. */
  function umaListaDeLetras() {
    document.querySelectorAll('.tab-content').forEach(function (aba) {
      if (!aba.querySelector('[id^="f47bar_"]')) return;
      aba.querySelectorAll('.fast118-alpha, #alfabetoFiltro').forEach(function (velha) {
        if (velha.__frxOculta) return;
        // antes de esconder, volta a antiga para "Todos" (para não ficar filtrando escondida)
        var ativa = velha.querySelector('button.active[data-l]:not([data-l=""]), button.ativo[data-letra]:not([data-letra=""])');
        if (ativa) { var todos = velha.querySelector('button[data-l=""], button[data-letra=""]'); if (todos) todos.click(); }
        velha.style.setProperty('display', 'none', 'important');
        velha.__frxOculta = true;
      });
    });
  }
  W.addEventListener('load', function () { umaListaDeLetras(); setTimeout(umaListaDeLetras, 1500); setTimeout(umaListaDeLetras, 4000); });
  setInterval(umaListaDeLetras, 3000);

  /* =====================================================================
     DESPESAS — FORMA DE PAGAMENTO
     • Mostra com ícone e cor: PIX (verde), DINHEIRO (âmbar), DÉBITO (azul),
       CRÉDITO (roxo, com o nome do cartão), BOLETO (cinza).
     • Despesas antigas que guardaram a forma em outro campo (pagamento,
       formaPagamento, tipoPagamento…) passam a mostrar na coluna.
     ===================================================================== */
  function normalizarForma(v) {
    var t = norm(v); if (!t) return '';
    if (/\bpix\b/.test(t)) return 'PIX';
    if (/cred/.test(t)) return 'CARTAO CREDITO';
    if (/deb/.test(t)) return 'CARTAO DEBITO';
    if (/dinheiro|a vista|avista|especie|cash/.test(t)) return 'A VISTA';
    if (/boleto/.test(t)) return 'BOLETO';
    if (/^(cartao|card)$/.test(t)) return 'CARTAO DEBITO';
    return 'OUTROS';
  }
  function completarFormas() {
    var mudou = 0;
    (bd().despesas || []).forEach(function (d) {
      if (!d) return;
      if (d.formaPgto) { var n = normalizarForma(d.formaPgto); if (n && n !== 'OUTROS' && n !== d.formaPgto) { d.formaPgto = n; mudou++; } return; }
      var alt = d.formaPagamento || d.tipoPagamento || d.pagamento || d.meioPagamento || d.formaDePagamento || d.pgto || '';
      var n2 = normalizarForma(alt);
      if (n2) { d.formaPgto = n2; mudou++; }
    });
    if (mudou) { try { salvarStorage(); } catch (e) {} try { renderizar(); } catch (e) {} }
    return mudou;
  }
  W.fastCompletarFormasPgto = completarFormas;
  W.addEventListener('load', function () { setTimeout(completarFormas, 7000); });
  setInterval(function () { if (!document.hidden) completarFormas(); }, 120000);

  var FORMAS = {
    'PIX': ['fa-bolt', 'PIX', '#16a34a', '#dcfce7'],
    'A VISTA': ['fa-money-bill-wave', 'DINHEIRO', '#b45309', '#fef3c7'],
    'CARTAO DEBITO': ['fa-credit-card', 'DÉBITO', '#1d4ed8', '#dbeafe'],
    'CARTAO CREDITO': ['fa-credit-card', 'CRÉDITO', '#7c3aed', '#ede9fe'],
    'BOLETO': ['fa-barcode', 'BOLETO', '#475569', '#f1f5f9'],
    'OUTROS': ['fa-ellipsis', 'OUTROS', '#475569', '#f1f5f9']
  };
  // mesmo selo das despesas para a forma de pagamento das ROTAS (lista e relatório)
  W.fastFormaPgtoHtml = function (v) {
    var k = normalizarForma(v);
    if (!k) return '<span style="color:var(--text-faint);font-size:12px;">&mdash;</span>';
    var x = FORMAS[k] || FORMAS.OUTROS;
    return '<span style="display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:800;color:' + x[2] + ';background:' + x[3] + ';border-radius:999px;padding:3px 9px;white-space:nowrap"><i class="fa-solid ' + x[0] + '"></i>' + x[1] + '</span>';
  };
  function instalarFormas() {
    var f = W.fastFormatarPgtoDespesa;
    if (typeof f !== 'function' || f.__frx) return;
    var g = function (d) {
      try {
        var k = normalizarForma(d && (d.formaPgto || d.formaPagamento || d.tipoPagamento || d.pagamento));
        if (!k) return '<span style="color:var(--text-faint);font-size:12px;">&mdash;</span>';
        var x = FORMAS[k] || FORMAS.OUTROS;
        var cartao = (k === 'CARTAO CREDITO' && d && d.nomeCartao) ? '<br><span style="font-size:11px;color:var(--text-faint);">' + esc(String(d.nomeCartao).trim()) + '</span>' : '';
        return '<span style="display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:800;color:' + x[2] + ';background:' + x[3] + ';border-radius:999px;padding:3px 9px;white-space:nowrap"><i class="fa-solid ' + x[0] + '"></i>' + x[1] + '</span>' + cartao;
      } catch (e) { return f.apply(this, arguments); }
    };
    g.__frx = true; W.fastFormatarPgtoDespesa = g;
    // nomes mais claros no formulário (os valores gravados continuam os mesmos)
    ['cbFormaPgtoDespesa', 'editFormaPgtoDespesa'].forEach(function (id) {
      var sel = $(id); if (!sel) return;
      Array.prototype.forEach.call(sel.options, function (o) {
        if (o.value === 'A VISTA') o.textContent = 'Dinheiro (à vista)';
        if (o.value === 'CARTAO DEBITO') o.textContent = 'Cartão de débito';
        if (o.value === 'CARTAO CREDITO') o.textContent = 'Cartão de crédito';
        if (o.value === 'BOLETO') o.textContent = 'Boleto';
        if (o.value === 'OUTROS') o.textContent = 'Outros';
      });
    });
    try { renderizar(); } catch (e) {}
  }
  W.addEventListener('load', function () { setTimeout(instalarFormas, 1500); setTimeout(instalarFormas, 4000); });

  /* ROTAS e RELATÓRIO DE ROTAS: a forma de pagamento com o mesmo ícone e cor das
     despesas (PIX, DINHEIRO, DÉBITO, CRÉDITO, BOLETO). Usa o que já está gravado. */
  function pillForma(txt) {
    var k = normalizarForma(txt); if (!k || k === 'OUTROS') return '';
    var x = FORMAS[k];
    return '<span class="frx-pgto" style="display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:800;color:' + x[2] + ';background:' + x[3] + ';border-radius:999px;padding:3px 9px;white-space:nowrap"><i class="fa-solid ' + x[0] + '"></i>' + x[1] + '</span>';
  }
  W.fastPillFormaPgto = pillForma;
  function decorarPagamentos() {
    ['tabelaRotasBody', 'fastRelatorioRotasBody'].forEach(function (id) {
      var tb = $(id); if (!tb) return;
      var tabela = tb.closest('table'); if (!tabela) return;
      var ths = Array.prototype.slice.call(tabela.querySelectorAll('thead th'));
      var cols = []; ths.forEach(function (th, i) { var t = norm(th.textContent); if ((/pagamento|pgto/.test(t)) && !/status/.test(t)) cols.push(i); });
      if (!cols.length) return;
      Array.prototype.forEach.call(tb.rows, function (tr) {
        cols.forEach(function (ci) {
          var td = tr.cells[ci]; if (!td || td.querySelector('.frx-pgto') || td.querySelector('.badge-status')) return;
          var p = pillForma(td.textContent.trim()); if (p) td.innerHTML = p;
        });
      });
    });
  }
  W.fastDecorarPagamentos = decorarPagamentos;
  (function () {
    var obs = new MutationObserver(function () { clearTimeout(obs.__t); obs.__t = setTimeout(decorarPagamentos, 60); });
    function ligar() { ['tabelaRotasBody', 'fastRelatorioRotasBody'].forEach(function (id) { var el = $(id); if (el && !el.__frxPg) { el.__frxPg = true; obs.observe(el, { childList: true }); } }); decorarPagamentos(); }
    W.addEventListener('load', function () { ligar(); setTimeout(ligar, 2000); });
    setInterval(ligar, 4000);
  })();
  setInterval(instalarFormas, 6000);

  /* =====================================================================
     CÓDIGO DE RASTREIO (5.1.4)
     • 5 caracteres no alfabeto "Base32 de Crockford" (0-9 e A-Z sem I, L, O, U):
       fácil de ler e ditar, sem confundir 0/O ou 1/I/L. 32^5 ≈ 33,5 milhões.
     • Cada rota ganha o seu; a Rota do Dia ligada usa o da rota; a Rota do Dia
       avulsa ganha um próprio. O código é calculado a partir do número da rota,
       então todos os aparelhos chegam ao MESMO código.
     • Quando 1/4 dos códigos de 5 caracteres estiver em uso, os novos passam a
       ter 6 (e assim por diante). Se dois coincidirem, o novo pega outro.
     ===================================================================== */
  var ALFA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  function fnv(str, semente) { var h = semente >>> 0; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function montarCodigo(chave, tentativa, L) {
    var base = 'FAST|' + chave + '|' + tentativa, a = fnv(base, 2166136261), b = fnv(base, 3735928559), out = '';
    for (var i = 0; i < L; i++) { var bits = i < 6 ? (a >>> (i * 5)) : (b >>> ((i - 6) * 5)); out += ALFA.charAt(bits & 31); }
    return out;
  }
  function limparCodigo(t) { return String(t || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1'); }
  W.fastLimparCodigo = limparCodigo;
  var usoCod = null;
  function mapaCodigos() {
    var m = {};
    (bd().rotas || []).forEach(function (r) { if (r && r.codigoRastreio) m[r.codigoRastreio] = 'R' + r.id; });
    var sq = bd().sequencias || {};
    Object.keys(sq).forEach(function (d) { (sq[d] || []).forEach(function (it) { if (it && it.codigoRastreio && it.rotaId == null) m[it.codigoRastreio] = m[it.codigoRastreio] || ('S' + it.id); }); });
    /* 5.3.8: contagem guardada (antes era recontada a cada código novo — muito lento com muitas rotas) */
    try { Object.defineProperty(m, '__total', { value: Object.keys(m).length, writable: true, enumerable: false }); } catch (e) {}
    return m;
  }
  function novoCodigo(chave, usados) {
    var total = typeof usados.__total === 'number' ? usados.__total : Object.keys(usados).length, L = 5;
    while (total > 0.25 * Math.pow(32, L) && L < 12) L++;
    for (; L <= 12; L++) {
      for (var t = 0; t < 6; t++) { var c = montarCodigo(chave, t, L); if (!usados[c] || usados[c] === chave) return c; }
    }
    return montarCodigo(chave + Date.now(), 0, 12);
  }
  W.fastCodigoPara = function (obj, tipo) {
    try {
      if (!obj) return null;
      if (obj.codigoRastreio) return obj.codigoRastreio;
      if (tipo === 'seq' && obj.rotaId != null) {
        var r = (bd().rotas || []).filter(function (x) { return String(x.id) === String(obj.rotaId); })[0];
        if (r) return r.codigoRastreio || W.fastCodigoPara(r, 'rota');
      }
      if (!usoCod) usoCod = mapaCodigos();
      var chave = (tipo === 'rota' ? 'R' : 'S') + obj.id, c = novoCodigo(chave, usoCod);
      if (!usoCod[c] && typeof usoCod.__total === 'number') usoCod.__total++;
      usoCod[c] = chave;
      return c;
    } catch (e) { return null; }
  };
  function garantirCodigos() {
    var b2 = bd(); if (!Array.isArray(b2.rotas)) return 0;
    usoCod = mapaCodigos();
    var mud = 0;
    b2.rotas.slice().sort(function (x, y) { return (Number(x.id) || 0) - (Number(y.id) || 0); }).forEach(function (r) {
      if (r && !r.codigoRastreio && r.id != null) { r.codigoRastreio = W.fastCodigoPara(r, 'rota'); mud++; }
    });
    var porId = {}; b2.rotas.forEach(function (r) { if (r) porId[String(r.id)] = r; });
    var sq = b2.sequencias || {};
    Object.keys(sq).sort().forEach(function (d) {
      (sq[d] || []).forEach(function (it) {
        if (!it || it.id == null) return;
        var r = it.rotaId != null ? porId[String(it.rotaId)] : null;
        var c = r ? r.codigoRastreio : (it.codigoRastreio || W.fastCodigoPara(it, 'seq'));
        if (c && it.codigoRastreio !== c) { it.codigoRastreio = c; mud++; }
      });
    });
    if (mud) { try { salvarStorage(); } catch (e) {} }
    return mud;
  }
  W.fastGarantirCodigos = garantirCodigos;
  setTimeout(garantirCodigos, 800);
  W.addEventListener('load', function () { setTimeout(garantirCodigos, 2500); });
  setInterval(function () { if (!document.hidden) garantirCodigos(); }, 30000);
  (function () {   // rota nova/salva: código na hora
    function ligar() {
      var f = W.salvarStorage; if (typeof f !== 'function' || f.__frxCod) return;
      var t = 0;
      var g = function () { var r = f.apply(this, arguments); clearTimeout(t); t = setTimeout(garantirCodigos, 400); return r; };
      Object.keys(f).forEach(function (k) { try { g[k] = f[k]; } catch (e) {} });
      g.__frxCod = true; W.salvarStorage = g;
    }
    W.addEventListener('load', function () { setTimeout(ligar, 1800); });
    setInterval(ligar, 6000);
  })();

  var URL_RASTREIO = 'https://adaiascearataiana-gif.github.io/fastservicosapp/rastreio.html';
  W.fastLinkRastreio = function (c) { return URL_RASTREIO + '?c=' + encodeURIComponent(c || ''); };
  function seloCodigo(c) {
    return '<span class="frx-cod" title="Código de rastreio — toque para copiar" data-cod="' + esc(c) + '">📦 ' + esc(c) + '</span>';
  }
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('.frx-cod'); if (!el) return;
    e.stopPropagation();
    var c = el.getAttribute('data-cod'), txt = c + ' — ' + W.fastLinkRastreio(c);
    try { navigator.clipboard.writeText(txt).then(function () { aviso('Código ' + c + ' copiado (com o link de rastreio).'); }, function () { prompt('Código de rastreio:', txt); }); }
    catch (er) { prompt('Código de rastreio:', txt); }
  }, true);
  (function () {
    var css = document.createElement('style');
    css.textContent = '.frx-cod{display:inline-flex;align-items:center;gap:3px;font:800 11px/1 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.06em;color:#0f766e;background:#ccfbf1;border:1px solid #99f6e4;border-radius:999px;padding:3px 8px;cursor:pointer;white-space:nowrap;vertical-align:middle}';
    (document.head || document.documentElement).appendChild(css);
  })();
  // mostra o código nos cards das Rotas do Dia e na janela Editar Rota
  function mostrarCodigos() {
    var data = ($('dpDataSequencia') || {}).value, lista = (bd().sequencias || {})[data] || [];
    document.querySelectorAll('#containerSequencia .seq-item[data-item-id]').forEach(function (card) {
      if (card.querySelector('.frx-cod')) return;
      var it = lista.filter(function (x) { return x && String(x.id) === card.getAttribute('data-item-id'); })[0];
      if (!it || !it.codigoRastreio) return;
      var alvo = card.querySelector('.seq-item-header, .seq-header, .seq-card-head') || card.firstElementChild;
      var w = document.createElement('div'); w.style.cssText = 'margin:6px 0 2px'; w.innerHTML = seloCodigo(it.codigoRastreio);
      if (alvo && alvo.parentNode === card) card.insertBefore(w, alvo.nextSibling); else card.insertBefore(w, card.firstChild);
    });
    var id = ($('editRotaId') || {}).value, modal = $('modalEditarRota');
    if (id && modal && !modal.querySelector('.frx-cod-ed')) {
      var r = (bd().rotas || []).filter(function (x) { return String(x.id) === String(id); })[0];
      if (r && r.codigoRastreio) {
        var form = $('formEditarRotaModal');
        var d = document.createElement('div'); d.className = 'frx-cod-ed'; d.style.cssText = 'margin:0 0 10px';
        d.innerHTML = '<span style="font-size:12px;font-weight:700;color:var(--text-muted)">Código de rastreio: </span>' + seloCodigo(r.codigoRastreio);
        if (form) form.insertBefore(d, form.firstChild);
      }
    }
    if (!id && modal) { var v = modal.querySelector('.frx-cod-ed'); if (v) v.remove(); }
  }
  setInterval(mostrarCodigos, 1200);
  (function () {   // abrir outra rota no Editar: troca o código mostrado
    var f = W.abrirModalEditarRota;
    function ligar() { var orig = W.abrirModalEditarRota; if (typeof orig !== 'function' || orig.__frxCod) return; var g = function () { var m = $('modalEditarRota'); if (m) { var v = m.querySelector('.frx-cod-ed'); if (v) v.remove(); } return orig.apply(this, arguments); }; g.__frxCod = true; W.abrirModalEditarRota = g; }
    W.addEventListener('load', function () { setTimeout(ligar, 1500); }); setInterval(ligar, 6000);
  })();

  /* ---------------- DESPESAS ANTIGAS: busca a forma de pagamento nas cópias de segurança do aparelho ---------------- */
  async function formasDasCopias() {
    var faltam = (bd().despesas || []).filter(function (d) { return d && !d.formaPgto; });
    if (!faltam.length) return 0;
    var achadas = {};
    function olhar(dados) {
      try { var o = typeof dados === 'string' ? JSON.parse(dados) : dados; (o && o.despesas || []).forEach(function (d) { if (d && d.id != null && d.formaPgto && !achadas[String(d.id)]) achadas[String(d.id)] = d; }); } catch (e) {}
    }
    try {
      var db = await new Promise(function (res) { try { var q = indexedDB.open('fastapp_enterprise_db'); q.onsuccess = function () { res(q.result); }; q.onerror = function () { res(null); }; } catch (e) { res(null); } });
      if (db) {
        var nomes = Array.prototype.slice.call(db.objectStoreNames);
        for (var i = 0; i < nomes.length; i++) {
          if (!/snapshot|state/i.test(nomes[i])) continue;
          var todos = await new Promise(function (res) { try { var r = db.transaction(nomes[i], 'readonly').objectStore(nomes[i]).getAll(); r.onsuccess = function () { res(r.result || []); }; r.onerror = function () { res([]); }; } catch (e) { res([]); } });
          todos.forEach(function (x) { olhar(x && (x.dados || x.data || x.payload || x.estado || x.value || x)); });
        }
      }
    } catch (e) {}
    ['fast_autobackup', 'fastapp_last_known_good'].forEach(function (k) { try { var v = localStorage.getItem(k); if (v) olhar(v); } catch (e) {} });
    var n = 0;
    faltam.forEach(function (d) { var a = achadas[String(d.id)]; if (a) { d.formaPgto = a.formaPgto; if (a.nomeCartao && !d.nomeCartao) d.nomeCartao = a.nomeCartao; n++; } });
    if (n) { try { salvarStorage(); } catch (e) {} try { renderizar(); } catch (e) {} aviso(n + ' despesa(s) antigas recuperaram a forma de pagamento.'); }
    return n;
  }
  W.fastRecuperarFormasPgto = formasDasCopias;
  W.addEventListener('load', function () { setTimeout(formasDasCopias, 9000); });

  /* =====================================================================
     5.1.5 — FOTO DA COLETA (o motorista pegou a mercadoria)
     A foto ganha uma faixa com: COLETA · motorista · destino · cliente · data e
     hora, e vai para o Google Drive em
       <pasta do FAST> / FAST - Coletas dos motoristas / <nome do motorista>
     com o nome "Coleta - 05-10-2026 14h32 - Destino - Motorista.jpg" e a mesma
     legenda na descrição do arquivo. Vale para o app do Motorista (a foto chega
     pelo banco e o PAINEL/FAST manda para o Drive) e para o botão 📦 Coleta das
     Rotas do Dia.
     ===================================================================== */
  var PASTA_COLETAS = 'FAST - Coletas dos motoristas';
  W.fastPodeColeta = function () { return !!driveTk() && navigator.onLine; };
  // hora como se escreve em português: 16h38min (sem dois-pontos, sem espaço, sem ponto)
  function horaPT(d) { d = d ? new Date(d) : new Date(); var p = function (n) { return (n < 10 ? '0' : '') + n; }; return p(d.getHours()) + 'h' + p(d.getMinutes()) + 'min'; }
  W.fastHoraPT = horaPT;
  function dataHoraBR(d) { d = d ? new Date(d) : new Date(); return d.toLocaleDateString('pt-BR') + ', às ' + horaPT(d); }
  function legendaColeta(m) {
    return ['📦 COLETA DA MERCADORIA', 'Motorista: ' + (m.motorista || '—'), 'Destino: ' + (m.destino || '—') + (m.cliente ? ' · Cliente: ' + m.cliente : ''), (m.codigo ? 'Rastreio: ' + m.codigo + ' · ' : '') + dataHoraBR(m.em)];
  }
  W.fastLegendaColeta = legendaColeta;
  // desenha a faixa com a legenda na parte de baixo da foto
  function carimbarColeta(fonte, linhas) {
    return new Promise(function (res, rej) {
      var url = typeof fonte === 'string' ? fonte : URL.createObjectURL(fonte), img = new Image();
      img.onload = function () {
        try {
          var max = 1600, w = img.naturalWidth, h = img.naturalHeight, e = Math.min(1, max / Math.max(w, h));
          w = Math.round(w * e); h = Math.round(h * e);
          var fs = Math.max(14, Math.round(w / 34)), pad = Math.round(fs * 0.6), alt = linhas.length * fs * 1.35 + pad * 2;
          var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          var cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, w, h);
          cx.fillStyle = 'rgba(15,23,42,.78)'; cx.fillRect(0, h - alt, w, alt);
          cx.fillStyle = '#fff'; cx.textBaseline = 'top';
          linhas.forEach(function (t, i) { cx.font = (i === 0 ? '800 ' : '600 ') + fs + 'px system-ui, sans-serif'; cx.fillText(t, pad, h - alt + pad + i * fs * 1.35, w - pad * 2); });
          if (typeof fonte !== 'string') URL.revokeObjectURL(url);
          cv.toBlob(function (b) { b ? res(b) : rej(new Error('foto')); }, 'image/jpeg', 0.85);
        } catch (er) { rej(er); }
      };
      img.onerror = function () { rej(new Error('imagem inválida')); };
      img.src = url;
    });
  }
  W.fastCarimbarColeta = carimbarColeta;
  async function pastaDrive(nome, pai, tk) {
    var ck = 'fast515_pasta_' + (pai || 'raiz') + '_' + nome;
    try { var c = localStorage.getItem(ck); if (c) return c; } catch (e) {}
    var q = "name='" + String(nome).replace(/'/g, "\\'") + "' and mimeType='application/vnd.google-apps.folder' and trashed=false" + (pai ? " and '" + pai + "' in parents" : '');
    var j = await gapi('https://www.googleapis.com/drive/v3/files?spaces=drive&fields=files(id)&q=' + encodeURIComponent(q), {}, tk);
    var id = j.files && j.files[0] && j.files[0].id;
    if (!id) id = (await gapi('https://www.googleapis.com/drive/v3/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pai ? { name: nome, mimeType: 'application/vnd.google-apps.folder', parents: [pai] } : { name: nome, mimeType: 'application/vnd.google-apps.folder' }) }, tk)).id;
    try { localStorage.setItem(ck, id); } catch (e) {}
    return id;
  }
  async function enviarColetaDrive(blob, m) {
    var tk = driveTk(); if (!tk) throw new Error('Google Drive não conectado neste aparelho.');
    var raiz = localStorage.getItem('fast_drive_folder_id') || ((bd().integracoes || {}).googleDrive || {}).folderId || '';
    var p1 = await pastaDrive(PASTA_COLETAS, raiz, tk);
    var p2 = await pastaDrive(String(m.motorista || 'Sem motorista').trim() || 'Sem motorista', p1, tk);
    var d = new Date(m.em || Date.now());
    var quando = d.toLocaleDateString('pt-BR').replace(/\//g, '-') + ' ' + horaPT(d);
    var nome = ('Coleta - ' + quando + ' - ' + (m.destino || 'Destino') + ' - ' + (m.motorista || 'Motorista')).replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 150) + '.jpg';
    var meta = { name: nome, parents: [p2], description: legendaColeta(m).join('\n') };
    var bdr = 'frxcol' + Date.now();
    var corpo = new Blob(['--' + bdr + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) + '\r\n--' + bdr + '\r\nContent-Type: image/jpeg\r\n\r\n', blob, '\r\n--' + bdr + '--'], { type: 'multipart/related; boundary=' + bdr });
    var r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'multipart/related; boundary=' + bdr }, body: corpo });
    if (!r.ok) throw new Error('Drive ' + r.status);
    return (await r.json()).id;
  }
  function marcarColeta(itemId, m, driveId) {
    var sq = bd().sequencias || {}, info = { em: m.em, motorista: m.motorista || '', foto: driveId || '' };
    Object.keys(sq).forEach(function (d) { (sq[d] || []).forEach(function (it) { if (it && String(it.id) === String(itemId)) { it.coleta = info; it.updatedAt = new Date().toISOString(); } }); });
    try { var reg = JSON.parse(localStorage.getItem('fast515_coletas') || '{}'); reg[String(itemId)] = info; localStorage.setItem('fast515_coletas', JSON.stringify(reg)); } catch (e) {}
    try { salvarStorage(); } catch (e) {}   // a coleta vai para os outros aparelhos junto com a Rota do Dia
  }
  W.fastLinkFotoDrive = function (id) { return id ? 'https://drive.google.com/file/d/' + encodeURIComponent(id) + '/view' : ''; };
  // foto de coleta que veio do app do Motorista (tabela motorista_fotos, tipo = coleta)
  W.fastProcessarColeta = async function (l) {
    var m = { motorista: l.motorista_nome || '', destino: l.destino || '', cliente: l.cliente || '', em: l.criado_em || new Date().toISOString(), codigo: '' };
    var sq = bd().sequencias || {};
    Object.keys(sq).forEach(function (d) { (sq[d] || []).forEach(function (it) { if (it && String(it.id) === String(l.item_id)) m.codigo = it.codigoRastreio || ''; }); });
    var blob;
    if (l.legenda) {   // o app do Motorista já carimbou na hora da coleta
      var bin = atob(String(l.foto || '').split(',').pop()), arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      blob = new Blob([arr], { type: 'image/jpeg' });
    } else blob = await carimbarColeta(l.foto, legendaColeta(m));
    var idDrive = await enviarColetaDrive(blob, m);
    marcarColeta(l.item_id, m, idDrive);
    aviso('📦 Coleta registrada: ' + (m.motorista || 'motorista') + ' pegou a mercadoria para ' + (m.destino || 'o destino') + '. Foto no Drive.');
    return true;
  };
  // botão 📦 Coleta nos cards das Rotas do Dia (FAST / ROTAS / PAINEL)
  var inpColeta = null, itemColeta = null;
  function abrirColeta(itemId) {
    var data = ($('dpDataSequencia') || {}).value, it = ((bd().sequencias || {})[data] || []).filter(function (x) { return x && String(x.id) === String(itemId); })[0];
    if (!it) return;
    if (!driveTk()) { aviso('Conecte o Google Drive neste aparelho para guardar a foto da coleta.', 'warning'); return; }
    itemColeta = it;
    if (!inpColeta) {
      inpColeta = document.createElement('input'); inpColeta.type = 'file'; inpColeta.accept = 'image/*'; inpColeta.setAttribute('capture', 'environment'); inpColeta.style.display = 'none';
      document.body.appendChild(inpColeta);
      inpColeta.addEventListener('change', async function () {
        var f = inpColeta.files && inpColeta.files[0], it2 = itemColeta; inpColeta.value = '';
        if (!f || !it2) return;
        var m = { motorista: it2.motorista || '', destino: it2.destino || '', cliente: it2.cliente || '', em: new Date().toISOString(), codigo: it2.codigoRastreio || '' };
        if (!m.motorista) { var nm = prompt('Quem pegou a mercadoria? (nome do motorista)', ''); if (nm == null) return; m.motorista = nm.trim(); }
        aviso('Enviando a foto da coleta para o Google Drive…', 'info');
        try { var blob = await carimbarColeta(f, legendaColeta(m)); var idDr = await enviarColetaDrive(blob, m); marcarColeta(it2.id, m, idDr); aviso('📦 Coleta registrada e salva no Drive (' + PASTA_COLETAS + ' / ' + (m.motorista || 'Sem motorista') + ').'); botoesColeta(true); }
        catch (e) { aviso('Não foi possível salvar a coleta: ' + (e.message || e), 'error'); }
      });
    }
    inpColeta.click();
  }
  W.fastFotoColeta = abrirColeta;
  function botoesColeta(forcar) {
    var data = ($('dpDataSequencia') || {}).value, lista = (bd().sequencias || {})[data] || [], reg = {};
    try { reg = JSON.parse(localStorage.getItem('fast515_coletas') || '{}'); } catch (e) {}
    document.querySelectorAll('#containerSequencia .seq-item[data-item-id]').forEach(function (card) {
      var id = card.getAttribute('data-item-id'), it = lista.filter(function (x) { return x && String(x.id) === id; })[0];
      if (!it) return;
      var ok = it.coleta || reg[id], b = card.querySelector('.frx-coleta');
      if (b && !forcar) return;
      if (!b) {
        var ref = card.querySelector('.btn-whatsapp') || card.querySelector('.frx-av'); if (!ref) return;
        b = document.createElement('button'); b.type = 'button'; b.className = 'btn-secondary ripple frx-coleta';
        b.onclick = function (ev) {
          ev.stopPropagation();
          var dd = ($('dpDataSequencia') || {}).value, x = ((bd().sequencias || {})[dd] || []).filter(function (y) { return y && String(y.id) === id; })[0], c2 = x && x.coleta;
          if (!c2 || !c2.foto) { abrirColeta(id); return; }
          janela('📦 Coleta da mercadoria', '<p style="margin:0 0 6px"><b>' + esc(c2.motorista || 'Motorista') + '</b> pegou a mercadoria para <b>' + esc(x.destino || '') + '</b></p><p class="frx-muted" style="margin:0">' + dataHoraBR(c2.em) + '</p>',
            [{ txt: 'Tirar outra foto', cls: 'sec', fn: function (f) { f(); abrirColeta(id); } }, { txt: '🖼️ Ver a foto no Drive', fn: function (f) { f(); W.open(W.fastLinkFotoDrive(c2.foto), '_blank'); } }]);
        };
        ref.parentNode.appendChild(b);
      }
      b.innerHTML = ok ? '📦 Coletada às ' + horaPT(ok.em) + (ok.motorista ? ' · ' + esc(String(ok.motorista).split(' ')[0]) : '') : '📦 Foto da coleta';
      b.title = ok ? 'Coleta registrada — toque para tirar outra foto' : 'O motorista pegou a mercadoria: tire a foto (vai para o Google Drive)';
    });
  }
  setInterval(function () { botoesColeta(false); }, 1500);

  /* =====================================================================
     📦 RASTREIOS E COLETAS (PAINEL) — todas as mercadorias com o código de
     rastreio, o motorista, a coleta (com a foto no Drive) e a entrega.
     ===================================================================== */
  function listaRastreios() {
    var sq = bd().sequencias || {}, porRota = {}, avulsos = [];
    Object.keys(sq).forEach(function (d) { (sq[d] || []).forEach(function (it) { if (!it || ehAgrupado(it)) return; var o = Object.assign({ __data: d }, it); if (it.rotaId != null) porRota[String(it.rotaId)] = o; else avulsos.push(o); }); });
    var out = [];
    (bd().rotas || []).forEach(function (r) {
      if (!r || r.teste) return;
      var it = porRota[String(r.id)] || {};
      out.push({ codigo: r.codigoRastreio || it.codigoRastreio || '', data: r.data || it.__data || '', cliente: r.cliente || it.cliente || '', origem: r.origem || it.origem || '', destino: r.destino || it.destino || '',
        motorista: it.motorista || r.motorista || '', status: it.status || r.statusExecucao || '', chegada: it.chegadaEm || '', entregue: it.dataConclusao || '', coleta: it.coleta || null, rotaId: r.id });
    });
    avulsos.forEach(function (it) {
      out.push({ codigo: it.codigoRastreio || '', data: it.__data, cliente: it.cliente || '', origem: it.origem || '', destino: it.destino || '', motorista: it.motorista || '', status: it.status || '', chegada: it.chegadaEm || '', entregue: it.dataConclusao || '', coleta: it.coleta || null });
    });
    return out.sort(function (a2, b2) { return String(b2.data).localeCompare(String(a2.data)); });
  }
  W.fastListaRastreios = listaRastreios;
  W.fastRastreios = function () {
    var todos = listaRastreios(), mots = {};
    todos.forEach(function (x) { if (x.motorista) mots[x.motorista] = 1; });
    var html = '<div class="frx-grid2"><input class="frx-in" data-q placeholder="Código, cliente ou destino">' +
      '<select class="frx-in" data-m><option value="">Todos os motoristas</option>' + Object.keys(mots).sort().map(function (m) { return '<option>' + esc(m) + '</option>'; }).join('') + '</select>' +
      '<input class="frx-in" type="date" data-de><input class="frx-in" type="date" data-ate></div><div class="frx-muted" data-n style="margin:8px 0"></div><div data-lista></div>';
    var j = janela('📦 Rastreios e coletas', html, [{ txt: 'Fechar', cls: 'sec', fn: function (f) { f(); } }]);
    var limite = 60;
    function desenhar() {
      var q = norm(j.corpo.querySelector('[data-q]').value), mo = j.corpo.querySelector('[data-m]').value, de = j.corpo.querySelector('[data-de]').value, ate = j.corpo.querySelector('[data-ate]').value;
      var f = todos.filter(function (x) {
        if (mo && x.motorista !== mo) return false;
        if (de && String(x.data) < de) return false;
        if (ate && String(x.data) > ate) return false;
        if (q && norm([x.codigo, x.cliente, x.destino, x.origem, x.motorista].join(' ')).indexOf(q) < 0) return false;
        return true;
      });
      j.corpo.querySelector('[data-n]').textContent = f.length + ' mercadoria(s)' + (f.filter(function (x) { return x.coleta; }).length ? ' · ' + f.filter(function (x) { return x.coleta; }).length + ' com foto da coleta' : '');
      j.corpo.querySelector('[data-lista]').innerHTML = f.slice(0, limite).map(function (x) {
        var st = x.entregue ? '✅ Entregue ' + dataHoraBR(x.entregue) : x.chegada ? '📍 Chegou ' + dataHoraBR(x.chegada) : (x.status || 'Programada');
        return '<div style="border:1px solid var(--border,#e2e8f0);border-radius:12px;padding:10px 12px;margin:6px 0">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center">' + (x.codigo ? seloCodigo(x.codigo) : '<span class="frx-muted">sem código</span>') + '<span class="frx-muted">' + dataBR(x.data) + '</span></div>' +
          '<div style="margin-top:6px"><b>' + esc(x.cliente || '—') + '</b> → ' + esc(x.destino || '—') + '</div>' +
          '<div class="frx-muted">' + (x.motorista ? '🚚 ' + esc(x.motorista) + ' · ' : '') + esc(st) + '</div>' +
          (x.coleta ? '<div style="margin-top:4px">📦 Coletada por <b>' + esc(x.coleta.motorista || '—') + '</b> em ' + dataHoraBR(x.coleta.em) + (x.coleta.foto ? ' · <a href="' + W.fastLinkFotoDrive(x.coleta.foto) + '" target="_blank" rel="noopener">ver foto</a>' : '') + '</div>' : '') +
          (x.codigo ? '<div style="margin-top:6px"><a href="' + W.fastLinkRastreio(x.codigo) + '" target="_blank" rel="noopener" style="font-weight:700">Abrir o rastreio ›</a></div>' : '') + '</div>';
      }).join('') + (f.length > limite ? '<button type="button" class="frx-btn sec" data-mais style="width:100%">Mostrar mais</button>' : '') || '<p class="frx-muted">Nada encontrado.</p>';
    }
    j.corpo.addEventListener('input', function () { limite = 60; desenhar(); });
    j.corpo.addEventListener('change', function () { limite = 60; desenhar(); });
    j.corpo.addEventListener('click', function (e) { if (e.target.hasAttribute('data-mais')) { limite += 60; desenhar(); } });
    desenhar();
  };

  /* ---------------- ROTAS: forma de pagamento com o mesmo ícone e cor das despesas ----------------
     Vale para a lista de Rotas, o Relatório de Rotas e o histórico do cliente.
     Usa o que já está gravado em cada rota (PIX, Dinheiro/À vista, Débito,
     Crédito, Boleto…), sem mudar os dados. */
  function pilulaPgto(txt) {
    var k = normalizarForma(txt); if (!k) return '';
    var x = FORMAS[k] || FORMAS.OUTROS;
    var rot = k === 'OUTROS' ? esc(String(txt).trim().toUpperCase()) : x[1];
    return '<span class="frx-pgto" style="display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:800;color:' + x[2] + ';background:' + x[3] + ';border-radius:999px;padding:3px 9px;white-space:nowrap"><i class="fa-solid ' + x[0] + '"></i>' + rot + '</span>';
  }
  W.fastPilulaPgto = pilulaPgto;
  function decorarPgtoRotas() {
    [['tabelaRotasBody', 9], ['fastRelatorioRotasBody', null], ['tabelaHistoricoClienteBody', null]].forEach(function (cfg) {
      var tb = $(cfg[0]); if (!tb) return;
      var tabela = tb.closest('table'); if (!tabela) return;
      var idx = -1;
      Array.prototype.forEach.call(tabela.querySelectorAll('thead th'), function (th, i) { if (idx < 0 && /^pagamento$/i.test((th.textContent || '').trim())) idx = i; });
      if (idx < 0) return;
      Array.prototype.forEach.call(tb.rows, function (tr) {
        var td = tr.cells[idx]; if (!td || td.querySelector('.frx-pgto') || td.colSpan > 1) return;
        // troca só o TEXTO da forma de pagamento (o que mais houver na célula, como o status, fica)
        var nos = [], w = document.createTreeWalker(td, NodeFilter.SHOW_TEXT);
        while (w.nextNode()) nos.push(w.currentNode);
        nos.some(function (n) {
          var t = (n.nodeValue || '').trim(); if (!t || t === '—' || t === '-') return false;
          var k = normalizarForma(t); if (!k || k === 'OUTROS') return false;
          var span = document.createElement('span'); span.innerHTML = pilulaPgto(t);
          n.parentNode.replaceChild(span.firstChild, n);
          return true;
        });
      });
    });
  }
  W.fastDecorarPgtoRotas = decorarPgtoRotas;
  setInterval(function () { if (!document.hidden) decorarPgtoRotas(); }, 1200);
  function instalarPgtoRotas() {
    var f = W.renderizar;
    if (typeof f === 'function' && !f.__frxPg) {
      var g = function () { var r = f.apply(this, arguments); try { decorarPgtoRotas(); } catch (e) {} return r; };
      Object.keys(f).forEach(function (k) { try { g[k] = f[k]; } catch (e) {} });
      g.__frxPg = true; W.renderizar = g;
    }
    var rr = W.fastRelatorioRotasRender;
    if (typeof rr === 'function' && !rr.__frxPg) {
      var rr2 = function () { var p = rr.apply(this, arguments); Promise.resolve(p).then(function () { try { decorarPgtoRotas(); } catch (e) {} }); return p; };
      Object.keys(rr).forEach(function (k) { try { rr2[k] = rr[k]; } catch (e) {} });
      rr2.__frxPg = true; W.fastRelatorioRotasRender = rr2;
    }
  }
  W.addEventListener('load', function () { setTimeout(instalarPgtoRotas, 2000); });
  setInterval(instalarPgtoRotas, 6000);

  /* ---------------- FOTO PELA GALERIA: sempre entra no card certo ----------------
     1) O card guarda a POSIÇÃO da rota na lista; se a lista mudou (sincronização)
        e a tela ainda não tinha sido redesenhada, a foto ia para OUTRA rota ou
        não achava nenhuma. Agora a rota é achada pelo próprio card tocado.
     2) Conferência: se em 12 s a foto não apareceu no card, ela é salva por um
        caminho alternativo (reduz a foto, guarda no aparelho e manda para o Drive). */
  function comprimirSimples(file, max, q) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        try {
          var w = img.naturalWidth, h = img.naturalHeight, e = Math.min(1, max / Math.max(w, h));
          var cv = document.createElement('canvas'); cv.width = Math.round(w * e); cv.height = Math.round(h * e);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          URL.revokeObjectURL(url); res(cv.toDataURL('image/jpeg', q));
        } catch (er) { URL.revokeObjectURL(url); rej(er); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('formato de imagem não suportado (' + (file.type || file.name) + ')')); };
      img.src = url;
    });
  }
  async function salvarFotoAlternativo(item, files, dataSel) {
    var refs = [], erros = [];
    for (var i = 0; i < files.length; i++) {
      try {
        var b64 = await comprimirSimples(files[i], 1920, 0.88), chave = item.id + '_' + Date.now() + '_' + i;
        var ok = await guardarFotoIndexedDB(chave, b64);
        if (ok) refs.push('idb:' + chave); else erros.push('armazenamento do aparelho cheio');
      } catch (e) { erros.push(e.message || String(e)); }
    }
    if (refs.length) {
      if (!Array.isArray(item.fotos)) item.fotos = [];
      refs.forEach(function (r) { if (item.fotos.indexOf(r) < 0) item.fotos.push(r); });
      item.foto = item.fotos[0] || ''; item.updatedAt = new Date().toISOString();
      var rv = item.rotaId != null ? (bd().rotas || []).filter(function (x) { return String(x.id) === String(item.rotaId); })[0] : null;
      if (rv) { rv.fotos = item.fotos.slice(); rv.foto = item.foto; }
      try { salvarStorage(); } catch (e) {}
      W.__frxForcarLista = true; try { renderizarSequencia(); } catch (e) {}
      try { if (typeof W.fastDriveEnfileirarArquivos === 'function') W.fastDriveEnfileirarArquivos(files, item, dataSel).catch(function () {}); } catch (e) {}
      aviso('📷 ' + refs.length + ' foto(s) salva(s) no card.');
    }
    if (erros.length) aviso('Não foi possível salvar ' + erros.length + ' foto(s): ' + erros[0], 'error');
  }
  function instalarFotoGaleria() {
    var f = W.salvarFotoRota;
    if (typeof f !== 'function' || f.__frx) return;
    var g = function (dataSel, index, ev) {
      var alvo = null, files = [];
      try {
        files = Array.prototype.slice.call((ev && ev.target && ev.target.files) || []);
        var lista = (bd().sequencias || {})[dataSel] || [];
        var card = ev && ev.target && ev.target.closest && ev.target.closest('[data-item-id]');
        var idCard = card && card.getAttribute('data-item-id');
        var pelaCard = idCard ? lista.filter(function (x) { return x && String(x.id) === String(idCard); })[0] : null;
        if (pelaCard && lista[index] !== pelaCard) index = lista.indexOf(pelaCard);   // posição velha: corrige
        alvo = pelaCard || lista[index] || null;
      } catch (e) {}
      var antes = alvo ? [].concat(alvo.fotos || []).length : 0, idAlvo = alvo ? String(alvo.id) : '';
      var r = f.call(this, dataSel, index, ev);
      if (idAlvo && files.length) {
        // 5.3.8: a conferência só salva pelo caminho alternativo se o envio normal
        // NÃO terminou em 90 s (antes era 12 s: com internet lenta o envio normal ainda
        // estava em andamento, e a mesma foto entrava duas vezes — ou dezenas de vezes).
        var ini = Date.now(), assin = idAlvo + '|' + files.map(function (x) { return x.name + ':' + x.size; }).join(',');
        W.__frxConf = W.__frxConf || {};
        if (W.__frxConf[assin] && Date.now() - W.__frxConf[assin] < 120000) return r;   // já há uma conferência para esta foto
        W.__frxConf[assin] = ini;
        var conferir = function () {
          // a sincronização pode ter trocado os objetos: procura a rota de novo pelo código
          var sq = bd().sequencias || {}, atual = null;
          Object.keys(sq).some(function (d) { atual = (sq[d] || []).filter(function (x) { return x && String(x.id) === idAlvo; })[0]; return !!atual; });
          if (!atual || [].concat(atual.fotos || []).length > antes) return;   // entrou normalmente
          if (Date.now() - ini < 90000) { setTimeout(conferir, 5000); return; }   // ainda salvando: espera
          salvarFotoAlternativo(atual, files, dataSel);
        };
        setTimeout(conferir, 12000);
      }
      return r;
    };
    Object.keys(f).forEach(function (k) { try { g[k] = f[k]; } catch (e) {} });   // 5.3.8: mantém as marcas das outras camadas
    g.__frx = true; W.salvarFotoRota = g;
  }
  instalarFotoGaleria();
  W.addEventListener('load', function () { instalarFotoGaleria(); setTimeout(instalarFotoGaleria, 2000); });
  setInterval(instalarFotoGaleria, 5000);

  /* ---------------- EDITAR ROTA DO DIA → vale também para a rota ligada ----------------
     A janela "Editar rota do dia" mudava só o card do dia. Como a ROTA é a
     principal, a sincronização seguinte copiava os dados dela de volta para o
     card — e a edição "voltava ao que estava" segundos depois. Agora a mesma
     edição vai também para a rota ligada. */
  function levarParaRota(it) {
    if (!it || it.rotaId == null) return false;
    var r = (bd().rotas || []).filter(function (x) { return x && String(x.id) === String(it.rotaId); })[0];
    if (!r) return false;
    var mudou = false, par = [['cliente', 'cliente'], ['origem', 'origem'], ['destino', 'destino'], ['obs', 'descricao'], ['valor', 'valor'], ['qtdMercadorias', 'qtdMercadorias'], ['motorista', 'motorista']];
    par.forEach(function (p) {
      var v = it[p[0]]; if (v === undefined) return;
      if (p[0] === 'valor' || p[0] === 'qtdMercadorias') v = Number(v) || 0;
      if (String(r[p[1]] == null ? '' : r[p[1]]) !== String(v == null ? '' : v)) { r[p[1]] = v; mudou = true; }
    });
    if (mudou) r.updatedAt = new Date().toISOString();
    return mudou;
  }
  W.fastLevarSeqParaRota = levarParaRota;
  function instalarEditarSeq() {
    var f = W.abrirModalEditarSeq;
    if (typeof f !== 'function' || f.__frxRota) return;
    var g = function (itemId) {
      var r = f.apply(this, arguments);
      try {
        var ok = $('f66eOk');
        if (ok && !ok.__frx) {
          ok.__frx = true;
          ok.addEventListener('click', function () {
            setTimeout(function () {
              var sq = bd().sequencias || {}, it = null;
              Object.keys(sq).some(function (d) { it = (sq[d] || []).filter(function (x) { return x && String(x.id) === String(itemId); })[0]; return !!it; });
              if (levarParaRota(it)) { try { salvarStorage(); } catch (e) {} try { renderizar(); } catch (e) {} }
            }, 0);
          });
        }
      } catch (e) {}
      return r;
    };
    g.__frxRota = true; W.abrirModalEditarSeq = g;
  }
  W.addEventListener('load', function () { setTimeout(instalarEditarSeq, 1500); setTimeout(instalarEditarSeq, 4000); });
  setInterval(instalarEditarSeq, 5000);

  /* ---------------- câmera ao vivo: garante que a imagem comece a rodar ----------------
     O código original liga a câmera mas não manda o vídeo "tocar"; com economia de
     bateria/dados o Chrome deixa parado e mostra só o símbolo ▶ cinza. */
  var POSTER_VAZIO = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  function tocarCamera(v) {
    if (v && !v.getAttribute('poster')) v.setAttribute('poster', POSTER_VAZIO);   // sem o "▶" cinza do Android
    if (!v || !v.srcObject || !v.paused) return;
    v.muted = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
    try { var p = v.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
  }
  ['loadedmetadata', 'loadeddata', 'canplay'].forEach(function (ev) {
    document.addEventListener(ev, function (e) { if (e.target && e.target.id === 'fastCameraAoVivoVideo') tocarCamera(e.target); }, true);
  });
  document.addEventListener('click', function (e) { if (e.target && e.target.id === 'fastCameraAoVivoVideo') tocarCamera(e.target); }, true);
  setInterval(function () { var v = document.getElementById('fastCameraAoVivoVideo'); if (v) tocarCamera(v); }, 700);

  /* No app Android 5.0.1+, o botão Câmera abre a câmera do PRÓPRIO celular (mais rápida e
     confiável que a câmera ao vivo dentro do app). A foto volta direto para a rota. */
  function versaoApk() {
    var m = String(navigator.userAgent || '').match(/FASTAndroid\/(\d+)\.(\d+)\.(\d+)/);
    return m ? (+m[1]) * 10000 + (+m[2]) * 100 + (+m[3]) : 0;
  }
  function instalarCameraNativa() {
    var f = W.abrirCameraAoVivo;
    if (typeof f !== 'function' || f.__frxNativa) return;
    var g = function (dataSel, index, fallbackId) {
      if (versaoApk() >= 50001) {
        var inp = fallbackId ? document.getElementById(fallbackId) : null;
        if (inp) { inp.click(); return; }
      }
      return f.apply(this, arguments);
    };
    g.__frxNativa = true; g.__f68 = true; W.abrirCameraAoVivo = g;
  }
  // instala por último (depois do arquivo de sincronização), para ficar por cima dele
  W.addEventListener('load', function () { setTimeout(instalarCameraNativa, 1200); setTimeout(instalarCameraNativa, 3000); });
  setInterval(instalarCameraNativa, 5000);

  /* ---------------- ciclo: injeta botões quando as telas são redesenhadas ---------------- */
  var tPainel = 0;
  function rodada() {
    try { desenharEnvios(false); } catch (e) {}
    try { botoesClientes(); } catch (e) {}
    try { botoesAvisar(); } catch (e) {}
    if (!$('frxTools')) { clearTimeout(tPainel); tPainel = setTimeout(function () { try { painelFerramentas(); } catch (e) {} }, 400); }
  }
  // atualiza os indicadores ao abrir o Centro de Operações
  document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('[onclick*="central"],[data-pro-tab="central"]'); if (t) setTimeout(function () { try { painelFerramentas(); } catch (er) {} }, 300); }, true);
  var obs = null;
  function iniciar() {
    rodada();
    if (!obs && W.MutationObserver) {
      var pend = 0;
      obs = new MutationObserver(function (muts) {
        // ignora mudanças feitas por este próprio arquivo
        for (var i = 0; i < muts.length; i++) { var t = muts[i].target; if (t && t.closest && (t.closest('#frxTools') || t.closest('.frx-ov') || t.closest('#frxPin'))) continue; clearTimeout(pend); pend = setTimeout(rodada, 250); return; }
      });
      // só observa as áreas onde estes botões entram (antes era a página inteira,
      // o que rodava a cada mudança mínima da tela)
      var observados = [];
      var ligarObs = function () {
        ['containerSequencia', 'tabelaClientesBody', 'central'].forEach(function (id) {
          var el = $(id); if (el && observados.indexOf(el) < 0) { observados.push(el); obs.observe(el, { childList: true, subtree: id !== 'central' }); }
        });
      };
      ligarObs(); setTimeout(ligarObs, 2000); setTimeout(ligarObs, 6000);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar, { once: true }); else iniciar();
  W.addEventListener('load', function () { setTimeout(rodada, 1500); });
  setInterval(function () { try { if (!document.hidden && $('frxTools') && $('frxTools').offsetParent) painelFerramentas(); } catch (e) {} }, 15000);
  [4000, 10000, 20000].forEach(function (t) { setTimeout(function () { try { painelFerramentas(); } catch (e) {} }, t); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(function () { try { painelFerramentas(); } catch (e) {} }, 800); });
})();
