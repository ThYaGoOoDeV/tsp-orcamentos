(function () {
  'use strict';
  var KEY = 'tsp3d_app_v1', APP_VERSAO = 2;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); };
  var hoje = function () { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };

  // ---------------------------------------------------------------- dados
  function padrao() {
    return {
      cfg: {
        empresa: {nome: 'TSP 3D Studio', doc: '', tel: '', email: '', end: '', slogan: 'Tecnologia que ganha forma.'},
        validade_dias: 7,
        precos: {margem_pct: 100, falha_pct: 0, taxas_pct: 0, imposto_pct: 0, valor_hora_mo: 25, tarifa_kwh: 0.95},
        filamentos: [], impressoras: [], produtos: [],
        formas_pagamento: ['Pix', 'Cartão de crédito', 'Cartão de débito', 'Dinheiro', 'Transferência', 'Boleto'],
        config_em: ''
      },
      orcs: [], proximo: 5001, draft: null, filtro: 'todos', sel: {}
    };
  }
  var S = carregar();
  function carregar() {
    var d = padrao();
    try {
      var j = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (j && j.cfg) {
        Object.keys(j).forEach(function (k) { if (k !== 'cfg') d[k] = j[k]; });
        Object.keys(j.cfg).forEach(function (k) { d.cfg[k] = j.cfg[k]; });
        d.cfg.empresa = Object.assign(padrao().cfg.empresa, j.cfg.empresa);
        d.cfg.precos = Object.assign(padrao().cfg.precos, j.cfg.precos);
      }
    } catch (e) { }
    return d;
  }
  function salvar() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { aviso('Não foi possível salvar no celular (armazenamento bloqueado ou cheio).', true); }
  }
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { }

  // ---------------------------------------------------------------- utilidades
  var tt;
  function aviso(msg, erro) {
    var t = $('#toast'); t.textContent = msg; t.className = erro ? 'e' : ''; t.style.display = 'block';
    clearTimeout(tt); tt = setTimeout(function () { t.style.display = 'none'; }, erro ? 5000 : 2800);
  }
  function parseNum(s) {
    var t = String(s == null ? '' : s).replace(/[R$\s]/g, '');
    if (t === '') return 0;
    if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.');
    var n = Number(t);
    return isFinite(n) ? n : NaN;
  }
  function parseHHMM(s) {
    s = String(s == null ? '' : s).trim();
    if (s === '') return 0;
    var m = /^(\d{1,4})(?::([0-5]\d))?$/.exec(s);
    return m ? parseInt(m[1], 10) * 60 + (m[2] ? parseInt(m[2], 10) : 0) : NaN;
  }
  function fmtHHMM(min) { min = Math.round(min || 0); return ('0' + Math.floor(min / 60)).slice(-2) + ':' + ('0' + (min % 60)).slice(-2); }
  function r2(x) { return Math.round((x + 1e-9) * 100) / 100; }
  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }
  function numStr(n, casas) { return Number(n || 0).toFixed(casas == null ? 2 : casas).replace('.', ','); }

  // ---------------------------------------------------------------- cálculo (igual ao sistema do PC)
  function calcItem(it) {
    var p = S.cfg.precos, falha = p.falha_pct / 100, margem = p.margem_pct / 100, div = 1 - p.taxas_pct / 100 - p.imposto_pct / 100;
    var fil = S.cfg.filamentos.filter(function (f) { return String(f.id) === String(it.insumo_id); })[0];
    var imp = S.cfg.impressoras.filter(function (f) { return String(f.id) === String(it.impressora_id); })[0];
    var material = it.peso_g * (1 + falha) * (fil ? fil.custo_g : 0);
    var maquina = it.tempo_min / 60 * (1 + falha) * (imp ? imp.custo_h : 0);
    var mao = it.mo_min / 60 * p.valor_hora_mo;
    var custo = material + maquina + mao + it.embalagem;
    var calc = div > 0 ? r2(custo * (1 + margem) / div) : 0;
    var preco = it.preco_final > 0 ? r2(it.preco_final) : calc;
    return {custo: custo, calc: calc, preco: preco, total: r2(preco * it.qtd)};
  }
  function calcOrc(itens, descPct, frete) {
    var sub = 0, custo = 0, p = S.cfg.precos, div = 1 - p.taxas_pct / 100 - p.imposto_pct / 100;
    itens.forEach(function (it) { var c = calcItem(it); sub += c.total; custo += c.custo * it.qtd; });
    sub = r2(sub);
    var desc = r2(sub * descPct / 100), base = sub - desc, lucro = base * div - custo;
    return {subtotal: sub, desconto: desc, total: r2(base + frete), custo: custo, lucro: lucro, margem: base > 0 ? lucro / base : 0};
  }

  // ---------------------------------------------------------------- navegação
  var aba = 'novo';
  function ir(nome) {
    if (aba === 'novo') coletarDraft();
    aba = nome;
    $$('.tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === nome); });
    ({novo: telaNovo, salvos: telaSalvos, config: telaConfig})[nome]();
    window.scrollTo(0, 0);
    var n = S.orcs.filter(function (o) { return o.status === 'Aprovado' && !o.exportado_em; }).length;
    var b = $('#badge-salvos'); b.hidden = !n; b.textContent = n;
  }
  $('.tabs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) ir(b.dataset.tab); });

  // ---------------------------------------------------------------- tela: novo / editar orçamento
  function novoDraft() {
    return {editUid: null, data: hoje(), cliente: '', contato: '', prazo_dias: '7',
            forma_pagamento: S.cfg.formas_pagamento[0] || '', desconto_pct: '0', frete: '0,00', observacoes: '', itens: [linhaVazia()]};
  }
  function linhaVazia() {
    var imp = S.cfg.impressoras[0];
    return {cod: '', descricao: '', qtd: '1', insumo_id: '', peso_g: '', tempo: '', impressora_id: imp ? String(imp.id) : '', mo: '', emb: '', final: ''};
  }
  function opts(lista, sel, vazio, rot) {
    return (vazio ? '<option value=""></option>' : '') + lista.map(function (x) {
      return '<option value="' + esc(x.id) + '"' + (String(x.id) === String(sel) ? ' selected' : '') + '>' + esc(rot ? rot(x) : x.nome) + '</option>';
    }).join('');
  }
  function htmlLinha(l, i) {
    return '<div class="peca"><div class="peca-h"><b>Peça ' + (i + 1) + '</b><button type="button" class="s x rm">Remover</button></div>' +
      '<div class="g2"><div><label>Cód. do produto</label><input name="cod" inputmode="numeric" list="dl-prod" placeholder="ex.: 1000" value="' + esc(l.cod) + '"></div>' +
      '<div><label>Quantidade</label><input name="qtd" inputmode="numeric" value="' + esc(l.qtd) + '"></div></div>' +
      '<div class="cod-msg"></div>' +
      '<div class="f"><label>Descrição da peça</label><input name="descricao" value="' + esc(l.descricao) + '"></div>' +
      '<div class="g2"><div><label>Filamento</label><select name="insumo_id">' + opts(S.cfg.filamentos, l.insumo_id, true) + '</select></div>' +
      '<div><label>Peso por peça (g)</label><input name="peso_g" inputmode="numeric" value="' + esc(l.peso_g) + '"></div></div>' +
      '<div class="g2"><div><label>Tempo por peça (HH:MM)</label><input name="tempo" class="hhmm" inputmode="numeric" placeholder="00:00" value="' + esc(l.tempo) + '"></div>' +
      '<div><label>Impressora</label><select name="impressora_id">' + opts(S.cfg.impressoras, l.impressora_id, true) + '</select></div></div>' +
      '<div class="g2"><div><label>Mão de obra/peça (HH:MM)</label><input name="mo" class="hhmm" inputmode="numeric" placeholder="00:00" value="' + esc(l.mo) + '"></div>' +
      '<div><label>Embalagem/peça (R$)</label><input name="emb" inputmode="decimal" value="' + esc(l.emb) + '"></div></div>' +
      '<div class="g2"><div><label>Valor final unitário (R$) — opcional</label><input name="final" inputmode="decimal" placeholder="ex.: 22,00" value="' + esc(l.final) + '"></div>' +
      '<div><label>Calculado (unit.)</label><div class="calc-v pc">-</div></div></div>' +
      '<div class="preco"><span class="muted">Valor unitário · total</span><span class="pl">-</span></div></div>';
  }
  function telaNovo() {
    var d = S.draft || (S.draft = novoDraft());
    var aviso0 = !S.cfg.impressoras.length || !S.cfg.filamentos.length
      ? '<div class="card" style="border-color:#6b5200"><b>Configure antes de orçar.</b><div class="muted">Importe o arquivo do sistema do PC (ou cadastre impressora e filamento) na aba Config.</div><button class="s" id="ir-config" style="margin-top:8px">Abrir Config</button></div>' : '';
    $('#view').innerHTML = aviso0 +
      '<form id="f" autocomplete="off"><div class="card"><h2>' + (d.editUid ? 'Editando orçamento' : 'Novo orçamento') + '</h2>' +
      '<div class="f"><label>Cliente *</label><input name="cliente" value="' + esc(d.cliente) + '"></div>' +
      '<div class="f"><label>Contato (telefone / e-mail)</label><input name="contato" value="' + esc(d.contato) + '"></div>' +
      '<div class="g2"><div><label>Data</label><input type="date" name="data" value="' + esc(d.data) + '"></div>' +
      '<div><label>Prazo de entrega (dias)</label><input name="prazo_dias" inputmode="numeric" value="' + esc(d.prazo_dias) + '"></div></div>' +
      '<div class="g3"><div style="grid-column:span 1"><label>Pagamento</label><select name="forma_pagamento"><option value=""></option>' +
      S.cfg.formas_pagamento.map(function (f) { return '<option' + (f === d.forma_pagamento ? ' selected' : '') + '>' + esc(f) + '</option>'; }).join('') + '</select></div>' +
      '<div><label>Desconto (%)</label><input name="desconto_pct" inputmode="decimal" value="' + esc(d.desconto_pct) + '"></div>' +
      '<div><label>Frete (R$)</label><input name="frete" inputmode="decimal" value="' + esc(d.frete) + '"></div></div>' +
      '<div><label>Observações (aparecem no PDF)</label><textarea name="observacoes">' + esc(d.observacoes) + '</textarea></div></div>' +
      '<div id="linhas">' + d.itens.map(htmlLinha).join('') + '</div>' +
      '<button type="button" id="add" style="width:100%;margin-bottom:14px">+ Adicionar peça</button>' +
      '<div class="card"><h2>Resumo</h2><div class="res"><span>Subtotal</span><b id="r-sub">-</b><span>(-) Desconto</span><b id="r-desc">-</b><span>(+) Frete</span><b id="r-frete">-</b><span><b>TOTAL</b></span><b class="t" id="r-tot">-</b></div>' +
      '<details><summary>Análise interna (não vai no PDF)</summary><div class="res"><span>Custo total</span><b id="r-custo">-</b><span>Lucro estimado</span><b id="r-lucro">-</b><span>Margem real</span><b id="r-margem">-</b></div></details></div>' +
      '<div class="row"><button type="button" class="p" id="salvar">Salvar</button><button type="button" id="salvar-pdf">Salvar e PDF</button></div>' +
      '<div class="row" style="margin-top:10px"><button type="button" class="x" id="limpar">' + (d.editUid ? 'Cancelar edição' : 'Limpar formulário') + '</button></div></form>' +
      '<datalist id="dl-prod">' + S.cfg.produtos.map(function (p) { return '<option value="' + p.codigo + '">' + esc(p.nome) + '</option>'; }).join('') + '</datalist>';
    var b = $('#ir-config'); if (b) b.onclick = function () { ir('config'); };
    recalcular();
  }
  function lerLinha(el) {
    var o = {};
    $$('input,select', el).forEach(function (i) { o[i.name] = i.value; });
    return o;
  }
  function coletarDraft() {
    var f = $('#f'); if (!f || !S.draft) return;
    var d = S.draft;
    ['data', 'cliente', 'contato', 'prazo_dias', 'forma_pagamento', 'desconto_pct', 'frete', 'observacoes'].forEach(function (k) { d[k] = f.elements[k].value; });
    d.itens = $$('.peca', f).map(lerLinha);
    salvar();
  }
  function itensValidos(d, estrito) {
    var out = [];
    for (var i = 0; i < d.itens.length; i++) {
      var l = d.itens[i];
      if (!String(l.descricao).trim()) continue;
      var it = {cod: String(l.cod).trim(), descricao: String(l.descricao).trim(), qtd: parseNum(l.qtd || '1'), insumo_id: l.insumo_id, peso_g: parseNum(l.peso_g),
                tempo_min: parseHHMM(l.tempo), impressora_id: l.impressora_id, mo_min: parseHHMM(l.mo), embalagem: parseNum(l.emb), preco_final: parseNum(l.final)};
      var ruim = ['qtd', 'peso_g', 'tempo_min', 'mo_min', 'embalagem', 'preco_final'].filter(function (k) { return isNaN(it[k]) || it[k] < 0; });
      if (ruim.length || it.qtd < 1 || Math.round(it.qtd) !== it.qtd) {
        if (estrito) throw new Error('Peça ' + (i + 1) + ': confira quantidade, peso, tempos (HH:MM) e embalagem.');
        continue;
      }
      it.peso_g = Math.round(it.peso_g);
      out.push(it);
    }
    return out;
  }
  function recalcular() {
    var f = $('#f'); if (!f) return;
    var d = {desconto_pct: f.elements.desconto_pct.value, frete: f.elements.frete.value};
    var itens = $$('.peca', f).map(lerLinha);
    var tmp = {itens: itens}, validos;
    try { validos = itensValidos(tmp, false); } catch (e) { validos = []; }
    var ps = $$('.peca', f);
    ps.forEach(function (el) {
      var l = lerLinha(el), pl = $('.pl', el);
      var it = itensValidos({itens: [l]}, false)[0];
      if (it) { var c = calcItem(it); pl.textContent = brl(c.preco) + ' · ' + brl(c.total); $('.pc', el).textContent = brl(c.calc); var fi = $('[name=final]', el); fi.placeholder = numStr(c.calc); } else { pl.textContent = '-'; $('.pc', el).textContent = '-'; }
    });
    var dp = parseNum(d.desconto_pct), fr = parseNum(d.frete);
    var r = calcOrc(validos, isNaN(dp) ? 0 : dp, isNaN(fr) ? 0 : fr);
    $('#r-sub').textContent = brl(r.subtotal); $('#r-desc').textContent = brl(-r.desconto); $('#r-frete').textContent = brl(isNaN(fr) ? 0 : fr);
    $('#r-tot').textContent = brl(r.total); $('#r-custo').textContent = brl(r.custo); $('#r-lucro').textContent = brl(r.lucro);
    $('#r-margem').textContent = (r.margem * 100).toFixed(1).replace('.', ',') + '%';
    $$('.peca-h b', f).forEach(function (b, i) { b.textContent = 'Peça ' + (i + 1); });
  }
  function mascaraHHMM(inp) {
    var v = inp.value.replace(/\D/g, '').slice(0, 6);
    if (v.length >= 3) v = v.slice(0, -2) + ':' + v.slice(-2);
    inp.value = v;
  }
  function preencherProduto(el) {
    var cod = $('[name=cod]', el).value.trim(), msg = $('.cod-msg', el);
    msg.textContent = ''; msg.className = 'cod-msg';
    if (!cod) return;
    var p = S.cfg.produtos.filter(function (x) { return String(x.codigo) === cod; })[0];
    if (!p) { msg.textContent = 'Código ' + cod + ' não encontrado no catálogo (você pode digitar à mão).'; msg.className = 'cod-msg e'; return; }
    $('[name=descricao]', el).value = p.nome;
    $('[name=peso_g]', el).value = p.peso_g;
    $('[name=tempo]', el).value = fmtHHMM(p.tempo_min);
    $('[name=mo]', el).value = fmtHHMM(p.mo_min);
    $('[name=emb]', el).value = numStr(p.embalagem);
    var fil = S.cfg.filamentos.filter(function (x) { return String(x.id) === String(p.insumo_id); })[0];
    if (fil) $('[name=insumo_id]', el).value = fil.id;
    msg.textContent = '✓ ' + p.nome + ' (pode ajustar os campos)';
  }
  document.addEventListener('input', function (e) {
    if (!e.target.closest('#f')) return;
    if (e.target.classList.contains('hhmm')) mascaraHHMM(e.target);
    recalcular(); clearTimeout(salvar.t); salvar.t = setTimeout(coletarDraft, 400);
  });
  document.addEventListener('change', function (e) {
    var f = e.target.closest('#f'); if (!f) return;
    if (e.target.name === 'cod') { preencherProduto(e.target.closest('.peca')); }
    if (e.target.classList.contains('hhmm')) {
      var m = parseHHMM(e.target.value); if (!isNaN(m) && e.target.value.trim()) e.target.value = fmtHHMM(m);
    }
    recalcular(); coletarDraft();
  });
  document.addEventListener('click', function (e) {
    var f = e.target.closest('#f'); if (!f) return;
    if (e.target.id === 'add') {
      coletarDraft();
      if (S.draft.itens.length >= 20) return aviso('Máximo de 20 peças por orçamento.', true);
      S.draft.itens.push(linhaVazia()); telaNovo(); window.scrollTo(0, document.body.scrollHeight);
    } else if (e.target.classList.contains('rm')) {
      coletarDraft();
      if (S.draft.itens.length > 1) { S.draft.itens.splice($$('.peca', f).indexOf(e.target.closest('.peca')), 1); salvar(); telaNovo(); }
    } else if (e.target.id === 'salvar' || e.target.id === 'salvar-pdf') {
      gravar(e.target.id === 'salvar-pdf');
    } else if (e.target.id === 'limpar') {
      if (confirm('Descartar o que está no formulário?')) { S.draft = novoDraft(); salvar(); telaNovo(); }
    }
  });

  function gravar(comPdf) {
    coletarDraft();
    var d = S.draft, itens;
    try {
      if (!d.cliente.trim()) throw new Error('Informe o nome do cliente.');
      itens = itensValidos(d, true);
      if (!itens.length) throw new Error('Inclua ao menos uma peça com descrição e quantidade.');
      var dp = parseNum(d.desconto_pct), fr = parseNum(d.frete), pz = parseNum(d.prazo_dias);
      if (isNaN(dp) || dp < 0 || dp > 100) throw new Error('Desconto inválido (0 a 100%).');
      if (isNaN(fr) || fr < 0) throw new Error('Frete inválido.');
      if (isNaN(pz) || pz < 0) throw new Error('Prazo inválido.');
      var lista = itens.map(function (it) {
        var c = calcItem(it);
        if (c.preco <= 0) throw new Error('"' + it.descricao + '": preço zerado. Informe peso/tempo e confira a Config.');
        var fil = S.cfg.filamentos.filter(function (x) { return String(x.id) === String(it.insumo_id); })[0];
        var imp = S.cfg.impressoras.filter(function (x) { return String(x.id) === String(it.impressora_id); })[0];
        return {cod: it.cod, descricao: it.descricao, qtd: it.qtd, insumo_id: it.insumo_id || null, insumo_nome: fil ? fil.nome : '', peso_g: it.peso_g,
                tempo_min: it.tempo_min, impressora_id: it.impressora_id || null, impressora_nome: imp ? imp.nome : '', mo_min: it.mo_min,
                embalagem: it.embalagem, preco_unit: c.preco, preco_calc: c.calc, preco_final: it.preco_final > 0 ? it.preco_final : null};
      });
      var r = calcOrc(itens, dp, fr);
      var existente = d.editUid && S.orcs.filter(function (o) { return o.uid === d.editUid; })[0];
      var o = existente || {uid: uid(), numero: S.proximo++, status: 'Aberto', criado_em: new Date().toISOString()};
      if (existente && existente.status !== 'Aberto') throw new Error('Só é possível editar orçamentos em aberto.');
      Object.assign(o, {data: d.data || hoje(), cliente: d.cliente.trim(), contato: d.contato.trim(), prazo_dias: pz, forma_pagamento: d.forma_pagamento,
                        desconto_pct: dp, frete: fr, observacoes: d.observacoes.trim(), itens: lista, subtotal: r.subtotal, total: r.total,
                        custo_total: r2(r.custo), lucro: r2(r.lucro), exportado_em: null});
      if (!existente) S.orcs.push(o);
      S.draft = null; salvar();
      aviso('Orçamento ' + o.numero + ' salvo.');
      if (comPdf) { pdfOrc(o); }
      ir('salvos');
    } catch (err) { aviso(err.message, true); }
  }

  // ---------------------------------------------------------------- arquivos e compartilhamento
  function baixar(blob, nome) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }
  function compartilhar(blob, nome, titulo) {
    var file;
    try { file = new File([blob], nome, {type: blob.type}); } catch (e) { baixar(blob, nome); return Promise.resolve('baixado'); }
    if (navigator.canShare && navigator.canShare({files: [file]})) {
      return navigator.share({files: [file], title: titulo || nome}).then(function () { return 'ok'; }).catch(function (e) {
        if (e && e.name === 'AbortError') return 'cancelado';
        baixar(blob, nome); return 'baixado';
      });
    }
    baixar(blob, nome); return Promise.resolve('baixado');
  }
  var logoCache = null;
  function logo() {
    if (logoCache) return Promise.resolve(logoCache);
    return fetch('logo_pdf.jpg').then(function (r) { return r.arrayBuffer(); }).then(function (b) { return (logoCache = new Uint8Array(b)); }).catch(function () { return null; });
  }
  function nomeArq(s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, ''); }
  function pdfOrc(o) {
    return logo().then(function (lg) {
      var blob = PdfOrcamento(o, S.cfg, lg);
      return compartilhar(blob, 'Orcamento_' + o.numero + '_' + nomeArq(o.cliente) + '.pdf', 'Orçamento ' + o.numero);
    }).catch(function (e) { aviso('Falha ao gerar o PDF: ' + e.message, true); });
  }
  function exportarOrcs(lista) {
    var payload = {formato: 'tsp3d-orcamentos', versao: 1, app_versao: APP_VERSAO, gerado_em: new Date().toISOString(),
                   orcamentos: lista.map(function (o) {
                     return {uid: o.uid, numero: o.numero, data: o.data, cliente: o.cliente, contato: o.contato, prazo_dias: o.prazo_dias,
                             forma_pagamento: o.forma_pagamento, desconto_pct: o.desconto_pct, frete: o.frete, observacoes: o.observacoes,
                             status: o.status, data_aprovacao: o.data_aprovacao || null, itens: o.itens};
                   })};
    var blob = new Blob([JSON.stringify(payload, null, 1)], {type: 'text/plain'});
    return compartilhar(blob, 'tsp3d_orcamentos_' + hoje() + '.txt', 'Orçamentos TSP 3D Studio').then(function (r) {
      if (r === 'ok' || r === 'baixado') {
        lista.forEach(function (o) { o.exportado_em = new Date().toISOString(); });
        S.sel = {}; salvar(); telaSalvos(); ir('salvos');
        aviso(r === 'baixado' ? 'Arquivo salvo no celular (pasta Downloads). Envie para o PC.' : 'Pronto! Abra o arquivo no PC pelo sistema.');
      }
    });
  }
  function lerArquivoJson(file) {
    return new Promise(function (ok, no) {
      var r = new FileReader();
      r.onload = function () { try { ok(JSON.parse(String(r.result).replace(/^﻿/, ''))); } catch (e) { no(new Error('Arquivo inválido. Use o arquivo .txt gerado pelo sistema, sem editar.')); } };
      r.onerror = function () { no(new Error('Não foi possível ler o arquivo.')); };
      r.readAsText(file);
    });
  }

  // ---------------------------------------------------------------- tela: salvos
  function telaSalvos() {
    var f = S.filtro || 'todos';
    var lista = S.orcs.slice().sort(function (a, b) { return b.numero - a.numero; }).filter(function (o) { return f === 'todos' || o.status === f; });
    var nSel = Object.keys(S.sel).filter(function (k) { return S.sel[k]; }).length;
    var chips = [['todos', 'Todos'], ['Aberto', 'Em aberto'], ['Aprovado', 'Aprovados'], ['Perdido', 'Perdidos']].map(function (c) {
      return '<button data-filtro="' + c[0] + '" class="' + (f === c[0] ? 'on' : '') + '">' + c[1] + '</button>';
    }).join('');
    $('#view').innerHTML = '<div class="chips">' + chips + '</div>' +
      '<div class="row" style="margin-bottom:12px"><button class="s" id="sel-aprov">Selecionar aprovados não enviados</button><button class="s" id="sel-limpar">Limpar seleção</button></div>' +
      (lista.length ? lista.map(function (o) {
        var acoes = '<button class="s" data-a="pdf" data-u="' + o.uid + '">PDF</button>';
        if (o.status === 'Aberto') acoes += '<button class="s" data-a="edit" data-u="' + o.uid + '">Editar</button><button class="s v" data-a="aprovar" data-u="' + o.uid + '">Aprovar</button><button class="s" data-a="perdido" data-u="' + o.uid + '">Perdido</button>';
        if (o.status === 'Perdido') acoes += '<button class="s" data-a="reabrir" data-u="' + o.uid + '">Reabrir</button>';
        if (o.status === 'Aprovado') acoes += '<button class="s" data-a="reabrir" data-u="' + o.uid + '">Voltar p/ aberto</button>';
        acoes += '<button class="s x" data-a="excluir" data-u="' + o.uid + '">Excluir</button>';
        var resumo = o.itens.map(function (i) { return i.qtd + 'x ' + i.descricao; }).join(' + ');
        return '<div class="card orc"><input type="checkbox" data-sel="' + o.uid + '"' + (S.sel[o.uid] ? ' checked' : '') + '>' +
          '<div><span class="n">Nº ' + o.numero + '</span> · ' + esc(o.cliente) + '<div class="muted">' + dataBr(o.data) + ' · ' + esc(resumo.length > 90 ? resumo.slice(0, 90) + '…' : resumo) + '</div>' +
          '<span class="badge b-' + o.status + '">' + o.status + '</span>' + (o.exportado_em ? ' <span class="enviado">✓ enviado ao PC</span>' : '') + '</div>' +
          '<div class="tot">' + brl(o.total) + '</div><div class="acoes">' + acoes + '</div></div>';
      }).join('') : '<div class="vazio">Nenhum orçamento aqui ainda.</div>') +
      (nSel ? '<div class="barra"><button class="p" id="compartilhar">Compartilhar ' + nSel + ' p/ o PC</button></div>' : '');
  }
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t.dataset && t.dataset.filtro) { S.filtro = t.dataset.filtro; salvar(); return telaSalvos(); }
    if (t.id === 'sel-aprov') { S.sel = {}; S.orcs.forEach(function (o) { if (o.status === 'Aprovado' && !o.exportado_em) S.sel[o.uid] = true; }); salvar(); return telaSalvos(); }
    if (t.id === 'sel-limpar') { S.sel = {}; salvar(); return telaSalvos(); }
    if (t.id === 'compartilhar') {
      var lista = S.orcs.filter(function (o) { return S.sel[o.uid]; });
      var abertos = lista.filter(function (o) { return o.status === 'Aberto'; }).length;
      if (abertos && !confirm(abertos + ' orçamento(s) ainda estão "em aberto". Enviar mesmo assim? (entram no PC sem virar ordem de produção)')) return;
      return exportarOrcs(lista);
    }
    var u = t.dataset && t.dataset.u, a = t.dataset && t.dataset.a;
    if (!a) return;
    var o = S.orcs.filter(function (x) { return x.uid === u; })[0]; if (!o) return;
    if (a === 'pdf') return pdfOrc(o);
    if (a === 'edit') {
      S.draft = {editUid: o.uid, data: o.data, cliente: o.cliente, contato: o.contato, prazo_dias: String(o.prazo_dias), forma_pagamento: o.forma_pagamento,
                 desconto_pct: numStr(o.desconto_pct, 2).replace(/,00$/, ''), frete: numStr(o.frete), observacoes: o.observacoes,
                 itens: o.itens.map(function (i) { return {cod: i.cod || '', descricao: i.descricao, qtd: String(i.qtd), insumo_id: i.insumo_id == null ? '' : String(i.insumo_id),
                   peso_g: String(i.peso_g), tempo: fmtHHMM(i.tempo_min), impressora_id: i.impressora_id == null ? '' : String(i.impressora_id), mo: fmtHHMM(i.mo_min), emb: numStr(i.embalagem), final: i.preco_final > 0 ? numStr(i.preco_final) : ''}; })};
      salvar(); return ir('novo');
    }
    if (a === 'aprovar') { o.status = 'Aprovado'; o.data_aprovacao = hoje(); o.exportado_em = null; }
    if (a === 'perdido') { o.status = 'Perdido'; o.exportado_em = null; }
    if (a === 'reabrir') { o.status = 'Aberto'; o.data_aprovacao = null; o.exportado_em = null; }
    if (a === 'excluir') { if (!confirm('Excluir o orçamento ' + o.numero + '? Isso não pode ser desfeito.')) return; S.orcs = S.orcs.filter(function (x) { return x.uid !== u; }); delete S.sel[u]; }
    salvar(); ir('salvos');
  });
  document.addEventListener('change', function (e) {
    if (e.target.dataset && e.target.dataset.sel) { S.sel[e.target.dataset.sel] = e.target.checked; salvar(); telaSalvos(); }
  });

  // ---------------------------------------------------------------- tela: configurações
  function telaConfig() {
    var c = S.cfg, p = c.precos, e = c.empresa;
    var fi = function (n, l, v, tipo) { return '<div><label>' + l + '</label><input data-cfg="' + n + '" inputmode="' + (tipo || 'decimal') + '" value="' + esc(v) + '"></div>'; };
    $('#view').innerHTML =
      '<div class="card"><h2>Importar do sistema do PC</h2><div class="muted" style="margin-bottom:8px">Escolha o arquivo <b>tsp3d_config_....txt</b> gerado no sistema (menu Comercial &gt; App do celular).' +
      (c.config_em ? ' Última importação: ' + esc(c.config_em.slice(0, 10).split('-').reverse().join('/')) + '.' : '') + '</div>' +
      '<input type="file" id="arq-config" accept=".txt,.json,text/plain,application/json"><div class="muted" id="resumo-cfg" style="margin-top:6px">' + c.filamentos.length + ' filamento(s), ' + c.impressoras.length + ' impressora(s), ' + c.produtos.length + ' produto(s) no catálogo.</div></div>' +
      '<div class="card"><h2>Preços</h2><div class="g2">' + fi('precos.margem_pct', 'Margem de lucro (%)', numStr(p.margem_pct, 1).replace(/,0$/, '')) + fi('precos.falha_pct', 'Falha / desperdício (%)', numStr(p.falha_pct, 1).replace(/,0$/, '')) + '</div>' +
      '<div class="g2">' + fi('precos.taxas_pct', 'Taxas de pagamento (%)', numStr(p.taxas_pct, 1).replace(/,0$/, '')) + fi('precos.imposto_pct', 'Imposto (%)', numStr(p.imposto_pct, 1).replace(/,0$/, '')) + '</div>' +
      '<div class="g2">' + fi('precos.valor_hora_mo', 'Mão de obra (R$/hora)', numStr(p.valor_hora_mo)) + fi('precos.tarifa_kwh', 'Energia (R$/kWh)', numStr(p.tarifa_kwh, 4)) + '</div>' +
      '<div class="muted">Preço = custo × (1 + margem) ÷ (1 − taxas − imposto). Igual ao sistema do PC.</div></div>' +
      '<div class="card"><h2>Filamentos</h2>' + c.filamentos.map(function (f, i) {
        return '<div class="lin"><div><label>' + esc(f.nome) + ' · R$/kg</label><input data-fil="' + i + '" inputmode="decimal" value="' + numStr(f.custo_g * 1000) + '"></div><span></span><button class="x" data-delfil="' + i + '">×</button></div>';
      }).join('') + '<h3>Adicionar filamento</h3><div class="lin"><div><label>Nome (ex.: PLA Preto)</label><input id="nf-nome"></div><div><label>R$/kg</label><input id="nf-preco" inputmode="decimal" style="width:90px"></div><button id="add-fil" class="p">+</button></div></div>' +
      '<div class="card"><h2>Impressoras</h2>' + c.impressoras.map(function (m, i) {
        return '<div class="lin"><div><label>' + esc(m.nome) + ' · custo R$/hora</label><input data-imp="' + i + '" inputmode="decimal" value="' + numStr(m.custo_h, 4) + '"></div><span></span><button class="x" data-delimp="' + i + '">×</button></div>';
      }).join('') + '<h3>Adicionar impressora</h3><div class="f"><label>Nome</label><input id="ni-nome"></div>' +
      '<div class="g2"><div><label>Valor de compra (R$)</label><input id="ni-compra" inputmode="decimal"></div><div><label>Valor residual (R$)</label><input id="ni-resid" inputmode="decimal"></div></div>' +
      '<div class="g2"><div><label>Vida útil (horas)</label><input id="ni-vida" inputmode="numeric" placeholder="5000"></div><div><label>Potência média (W)</label><input id="ni-w" inputmode="numeric" placeholder="150"></div></div>' +
      '<div class="muted" style="margin-bottom:8px">Custo/hora = depreciação (compra − residual ÷ vida útil) + energia (W × tarifa kWh). Você pode ajustar o valor depois.</div><button id="add-imp" class="p" style="width:100%">Adicionar impressora</button></div>' +
      '<div class="card"><h2>Empresa (aparece no PDF)</h2>' +
      ['nome:Nome', 'doc:CNPJ / CPF', 'tel:Telefone / WhatsApp', 'email:E-mail', 'end:Cidade / UF', 'slogan:Slogan'].map(function (s) { var k = s.split(':'); return '<div class="f"><label>' + k[1] + '</label><input data-cfg="empresa.' + k[0] + '" value="' + esc(e[k[0]]) + '"></div>'; }).join('') +
      '<div class="g2">' + fi('validade_dias', 'Validade da proposta (dias)', c.validade_dias, 'numeric') + fi('proximo', 'Próximo nº de orçamento', S.proximo, 'numeric') + '</div>' +
      '<div class="muted">Os números do app começam em 5001 para nunca repetir os do PC.</div></div>' +
      '<div class="card"><h2>Formas de pagamento</h2><textarea data-cfg="formas">' + esc(c.formas_pagamento.join(', ')) + '</textarea><div class="muted">Separe por vírgula.</div></div>' +
      '<div class="card"><h2>Backup do app</h2><div class="muted" style="margin-bottom:8px">Guarda tudo (configuração, orçamentos e rascunho) em um arquivo. Faça de vez em quando.</div>' +
      '<div class="row"><button id="bk-exp">Exportar backup</button><button id="bk-imp">Restaurar backup</button></div><input type="file" id="arq-bk" accept=".txt,.json,text/plain,application/json" hidden></div>' +
      '<div class="muted" style="text-align:center;margin:10px 0 20px">TSP 3D Studio · app de orçamentos v' + APP_VERSAO + '</div>';
  }
  function setPath(obj, path, v) { var ks = path.split('.'); while (ks.length > 1) obj = obj[ks.shift()]; obj[ks[0]] = v; }
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'arq-config') {
      var fl = t.files[0]; if (!fl) return;
      lerArquivoJson(fl).then(function (j) {
        if (j.formato !== 'tsp3d-config') throw new Error('Este não é o arquivo de configuração do sistema (tsp3d_config).');
        var c = S.cfg;
        c.empresa = Object.assign(c.empresa, j.empresa || {}); c.validade_dias = j.validade_dias || c.validade_dias;
        c.precos = Object.assign(c.precos, j.precos || {});
        c.filamentos = (j.filamentos || []).map(function (f) { return {id: f.id, nome: f.nome, custo_g: Number(f.custo_g) || 0}; });
        c.impressoras = (j.impressoras || []).map(function (m) { return {id: m.id, nome: m.nome, custo_h: Number(m.custo_h) || 0}; });
        c.formas_pagamento = (j.formas_pagamento && j.formas_pagamento.length) ? j.formas_pagamento : c.formas_pagamento;
        c.produtos = j.produtos || []; c.config_em = new Date().toISOString();
        salvar(); S.draft = null; salvar(); telaConfig(); aviso('Configuração importada: ' + c.filamentos.length + ' filamentos, ' + c.impressoras.length + ' impressoras, ' + c.produtos.length + ' produtos.');
      }).catch(function (err) { aviso(err.message, true); t.value = ''; });
      return;
    }
    if (t.id === 'arq-bk') {
      var f2 = t.files[0]; if (!f2) return;
      lerArquivoJson(f2).then(function (j) {
        if (!j || !j.cfg || !Array.isArray(j.orcs)) throw new Error('Este não é um backup do app.');
        if (!confirm('Substituir tudo o que está no app por este backup?')) return;
        localStorage.setItem(KEY, JSON.stringify(j)); S = carregar(); ir('config'); aviso('Backup restaurado.');
      }).catch(function (err) { aviso(err.message, true); });
      return;
    }
    if (t.dataset && t.dataset.cfg) {
      var k = t.dataset.cfg, v = t.value;
      if (k === 'formas') S.cfg.formas_pagamento = v.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
      else if (k.indexOf('empresa.') === 0) setPath(S.cfg, k, v.trim());
      else if (k === 'proximo') { var n = parseInt(v, 10); if (n > 0) S.proximo = n; else aviso('Número inválido.', true); }
      else if (k === 'validade_dias') { var d = parseInt(v, 10); if (d > 0) S.cfg.validade_dias = d; }
      else { var x = parseNum(v); if (isNaN(x) || x < 0) { aviso('Valor inválido.', true); return; } setPath(S.cfg, k, x); }
      salvar(); aviso('Salvo.'); return;
    }
    if (t.dataset && t.dataset.fil !== undefined) { var g = parseNum(t.value); if (isNaN(g) || g < 0) return aviso('Valor inválido.', true); S.cfg.filamentos[t.dataset.fil].custo_g = g / 1000; salvar(); aviso('Salvo.'); }
    if (t.dataset && t.dataset.imp !== undefined) { var h = parseNum(t.value); if (isNaN(h) || h < 0) return aviso('Valor inválido.', true); S.cfg.impressoras[t.dataset.imp].custo_h = h; salvar(); aviso('Salvo.'); }
  });
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t.dataset && t.dataset.delfil !== undefined) { if (confirm('Remover este filamento?')) { S.cfg.filamentos.splice(t.dataset.delfil, 1); salvar(); telaConfig(); } }
    if (t.dataset && t.dataset.delimp !== undefined) { if (confirm('Remover esta impressora?')) { S.cfg.impressoras.splice(t.dataset.delimp, 1); salvar(); telaConfig(); } }
    if (t.id === 'add-fil') {
      var nome = $('#nf-nome').value.trim(), preco = parseNum($('#nf-preco').value);
      if (!nome || isNaN(preco) || preco <= 0) return aviso('Informe o nome e o preço por kg.', true);
      S.cfg.filamentos.push({id: 'app-' + uid().slice(0, 8), nome: nome, custo_g: preco / 1000}); salvar(); telaConfig();
    }
    if (t.id === 'add-imp') {
      var n = $('#ni-nome').value.trim(), compra = parseNum($('#ni-compra').value), res = parseNum($('#ni-resid').value), vida = parseNum($('#ni-vida').value), w = parseNum($('#ni-w').value);
      if (!n || [compra, res, vida, w].some(isNaN) || vida <= 0) return aviso('Informe nome, valor de compra e vida útil (horas).', true);
      var custo = Math.max(compra - res, 0) / vida + w / 1000 * S.cfg.precos.tarifa_kwh;
      S.cfg.impressoras.push({id: 'app-' + uid().slice(0, 8), nome: n, custo_h: Math.round(custo * 10000) / 10000}); salvar(); telaConfig();
    }
    if (t.id === 'bk-exp') compartilhar(new Blob([JSON.stringify(S)], {type: 'text/plain'}), 'tsp3d_app_backup_' + hoje() + '.txt', 'Backup do app');
    if (t.id === 'bk-imp') $('#arq-bk').click();
  });

  // ---------------------------------------------------------------- início
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(function () { });
  ir(S.cfg.impressoras.length ? 'novo' : 'config');
})();
