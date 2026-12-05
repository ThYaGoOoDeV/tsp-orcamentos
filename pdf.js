// Gerador de PDF mínimo (sem bibliotecas): A4, texto Helvetica, retângulos, linhas e uma imagem JPEG.
// Coordenadas em milímetros, com origem no canto superior esquerdo.
(function () {
  'use strict';
  var MM = 72 / 25.4, W = 210, H = 297;
  var SPECIAL = {8364: 128, 8211: 150, 8212: 151, 8216: 145, 8217: 146, 8220: 147, 8221: 148, 8226: 149, 8230: 133};

  function code(ch) {
    var c = ch.charCodeAt(0);
    if (c < 128 || (c >= 160 && c < 256)) return c;
    return SPECIAL[c] || 63;
  }
  function hex2rgb(h) {
    h = h.replace('#', '');
    return [0, 2, 4].map(function (i) { return (parseInt(h.substr(i, 2), 16) / 255).toFixed(3); }).join(' ');
  }
  function num(n) { return (Math.round(n * 100) / 100).toString(); }
  function esc(s) { return s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)'); }

  function jpegInfo(bytes) {
    var i = 2;
    while (i < bytes.length) {
      if (bytes[i] !== 0xFF) { i++; continue; }
      var m = bytes[i + 1];
      if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC)
        return { h: (bytes[i + 5] << 8) | bytes[i + 6], w: (bytes[i + 7] << 8) | bytes[i + 8], n: bytes[i + 9] };
      i += 2 + ((bytes[i + 2] << 8) | bytes[i + 3]);
    }
    throw new Error('JPEG inválido');
  }

  function Doc(logo) {
    this.pages = [];
    this.logo = logo ? { bytes: logo, info: jpegInfo(logo) } : null;
    this.page = null;
  }
  Doc.prototype.addPage = function () { this.page = []; this.pages.push(this.page); return this; };
  Doc.prototype.width = function (s, size, bold) {
    var t = window.PDF_WIDTHS[bold ? 'F2' : 'F1'], w = 0;
    for (var i = 0; i < s.length; i++) w += t[code(s[i])];
    return w * size / 1000 / MM;  // mm
  };
  Doc.prototype.wrap = function (s, maxW, size, bold) {
    var out = [];
    String(s == null ? '' : s).split(/\r?\n/).forEach(function (par) {
      var line = '';
      par.split(/\s+/).forEach(function (w) {
        if (!w) return;
        var t = line ? line + ' ' + w : w;
        if (this.width(t, size, bold) <= maxW || !line) line = t; else { out.push(line); line = w; }
      }, this);
      out.push(line);
    }, this);
    return out;
  };
  // align: 'l' | 'r' | 'c'
  Doc.prototype.text = function (s, x, y, o) {
    o = o || {};
    s = String(s == null ? '' : s);
    var size = o.size || 10, w = this.width(s, size, o.bold);
    if (o.align === 'r') x -= w; else if (o.align === 'c') x -= w / 2;
    var bytes = '';
    for (var i = 0; i < s.length; i++) bytes += String.fromCharCode(code(s[i]));
    this.page.push('BT /' + (o.bold ? 'F2' : 'F1') + ' ' + size + ' Tf ' + hex2rgb(o.color || '#111111') + ' rg ' +
      num(x * MM) + ' ' + num((H - y) * MM) + ' Td (' + esc(bytes) + ') Tj ET');
    return w;
  };
  Doc.prototype.rect = function (x, y, w, h, o) {
    o = o || {};
    var op = [];
    if (o.fill) op.push(hex2rgb(o.fill) + ' rg');
    if (o.stroke) op.push(hex2rgb(o.stroke) + ' RG ' + (o.lw || 0.25) + ' w');
    op.push(num(x * MM) + ' ' + num((H - y - h) * MM) + ' ' + num(w * MM) + ' ' + num(h * MM) + ' re ' +
      (o.fill && o.stroke ? 'B' : o.fill ? 'f' : 'S'));
    this.page.push('q ' + op.join(' ') + ' Q');
  };
  Doc.prototype.line = function (x1, y1, x2, y2, color, lw) {
    this.page.push('q ' + hex2rgb(color || '#000000') + ' RG ' + (lw || 0.25) + ' w ' + num(x1 * MM) + ' ' + num((H - y1) * MM) +
      ' m ' + num(x2 * MM) + ' ' + num((H - y2) * MM) + ' l S Q');
  };
  Doc.prototype.image = function (x, y, maxW, maxH) {
    if (!this.logo) return;
    var r = this.logo.info.w / this.logo.info.h, w = maxW, h = w / r;
    if (h > maxH) { h = maxH; w = h * r; }
    this.page.push('q ' + num(w * MM) + ' 0 0 ' + num(h * MM) + ' ' + num(x * MM) + ' ' + num((H - y - h) * MM) + ' cm /Im1 Do Q');
  };

  Doc.prototype.build = function (meta) {
    var objs = [], self = this;
    function add(s) { objs.push(s); return objs.length; }
    var font = function (n) { return '<< /Type /Font /Subtype /Type1 /BaseFont /' + n + ' /Encoding /WinAnsiEncoding >>'; };
    add('<< /Type /Catalog /Pages 2 0 R >>');          // 1
    add('PAGES');                                      // 2 (preenchido depois)
    add(font('Helvetica'));                            // 3
    add(font('Helvetica-Bold'));                       // 4
    var res = '/Font << /F1 3 0 R /F2 4 0 R >>';
    if (this.logo) {
      var bin = '';
      for (var i = 0; i < this.logo.bytes.length; i += 8192)
        bin += String.fromCharCode.apply(null, this.logo.bytes.subarray(i, i + 8192));
      add('<< /Type /XObject /Subtype /Image /Width ' + this.logo.info.w + ' /Height ' + this.logo.info.h +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + bin.length + ' >>\nstream\n' + bin + '\nendstream');
      res += ' /XObject << /Im1 5 0 R >>';
    }
    var kids = [];
    this.pages.forEach(function (p) {
      var c = p.join('\n');
      var cid = add('<< /Length ' + c.length + ' >>\nstream\n' + c + '\nendstream');
      var pid = add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + num(W * MM) + ' ' + num(H * MM) + '] /Resources << ' + res +
        ' >> /Contents ' + cid + ' 0 R >>');
      kids.push(pid + ' 0 R');
    });
    objs[1] = '<< /Type /Pages /Count ' + kids.length + ' /Kids [' + kids.join(' ') + '] >>';
    var info = add('<< /Title (' + esc(String(meta.title || '').replace(/[^\x20-\xFF]/g, '?')) + ') /Producer (TSP 3D Studio) >>');
    var out = '%PDF-1.4\n', offs = [];
    objs.forEach(function (o, i) { offs.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
    var xref = out.length;
    out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n';
    offs.forEach(function (o) { out += ('0000000000' + o).slice(-10) + ' 00000 n \n'; });
    out += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R /Info ' + info + ' 0 R >>\nstartxref\n' + xref + '\n%%EOF';
    var u = new Uint8Array(out.length);
    for (var k = 0; k < out.length; k++) u[k] = out.charCodeAt(k) & 255;
    return new Blob([u], { type: 'application/pdf' });
  };

  // ---------------------------------------------------------------- orçamento (mesmo layout do sistema do PC)
  function brl(v) {
    var c = Math.round(Math.abs(v) * 100), ent = String(Math.floor(c / 100)), cen = ('0' + (c % 100)).slice(-2);
    ent = ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (v < 0 && c > 0 ? '-' : '') + 'R$ ' + ent + ',' + cen;
  }
  function dataBr(iso) { var p = String(iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; }
  window.PdfOrcamento = function (o, cfg, logoBytes) {
    var e = cfg.empresa, d = new Doc(logoBytes), L = 16, R = W - 16, CW = R - L;
    var AM = '#FFB800', GR = '#111111';
    function fundo() {
      d.addPage();
      d.rect(0, 0, W, 38, { fill: GR });
      d.rect(0, 38, W, 1.2, { fill: AM });
      d.image(14, 3, 62, 32);
      d.text('ORÇAMENTO Nº ' + o.numero, R + 2, 14, { size: 11, bold: true, color: '#ffffff', align: 'r' });
      [e.nome, e.doc, e.tel, e.email, e.end].forEach(function (l, k) {
        d.text(l || '', R + 2, 20 + k * 4.2, { size: 8.5, color: '#cfd2d6', align: 'r' });
      });
      d.text((e.nome || '') + '  |  ' + (e.slogan || ''), W / 2, 287, { size: 8, color: '#666B70', align: 'c' });
      return 46;
    }
    var y = fundo();
    var valid = '';
    try {
      var dt = new Date(o.data + 'T12:00:00'); dt.setDate(dt.getDate() + (parseInt(cfg.validade_dias, 10) || 7));
      valid = dataBr(dt.getFullYear() + '-' + ('0' + (dt.getMonth() + 1)).slice(-2) + '-' + ('0' + dt.getDate()).slice(-2));
    } catch (x) { }
    function par(lab, val, x, yy) { var w = d.text(lab + ' ', x, yy, { size: 9.5, bold: true }); d.text(val, x + w, yy, { size: 9.5 }); }
    par('Cliente:', o.cliente || '', L, y + 4);          par('Data:', dataBr(o.data), 116, y + 4);
    par('Contato:', o.contato || '', L, y + 10);         par('Validade da proposta:', valid, 116, y + 10);
    par('Forma de pagamento:', o.forma_pagamento || '', L, y + 16); par('Prazo de entrega:', (o.prazo_dias || 0) + ' dias', 116, y + 16);
    d.line(L, y + 19.5, R, y + 19.5, AM, 0.6);
    y += 26;
    var cols = [10, 88, 16, 32, 32], xs = [L];
    cols.forEach(function (c, i) { xs.push(xs[i] + c); });
    function cab() {
      d.rect(L, y, CW, 7.5, { fill: GR });
      ['#', 'Descrição', 'Qtd', 'Valor unit.', 'Total'].forEach(function (t, i) {
        var al = i === 0 ? 'c' : i === 1 ? 'l' : 'r', x = al === 'c' ? xs[i] + cols[i] / 2 : al === 'l' ? xs[i] + 2 : xs[i + 1] - 2;
        d.text(t, x, y + 5, { size: 9, bold: true, color: '#ffffff', align: al });
      });
      y += 7.5;
    }
    cab();
    o.itens.forEach(function (it, n) {
      var lines = d.wrap(it.descricao, cols[1] - 4, 9, false), h = Math.max(lines.length * 4.4 + 3.6, 9);
      if (y + h > 272) { y = fundo(); cab(); }
      d.rect(L, y, CW, h, { fill: n % 2 ? '#F5F5F5' : '#ffffff', stroke: '#d5d8dc' });
      var base = y + h / 2 + 1.2;
      d.text(String(n + 1), xs[0] + cols[0] / 2, base, { size: 9, align: 'c' });
      lines.forEach(function (l, k) { d.text(l, xs[1] + 2, y + 5.6 + k * 4.4, { size: 9 }); });
      d.text(String(it.qtd), xs[3] - 2, base, { size: 9, align: 'r' });
      d.text(brl(it.preco_unit), xs[4] - 2, base, { size: 9, align: 'r' });
      d.text(brl(Math.round(it.preco_unit * it.qtd * 100) / 100), xs[5] - 2, base, { size: 9, align: 'r' });
      y += h;
    });
    y += 5;
    if (y + 40 > 272) y = fundo();
    var desc = Math.round(o.subtotal * (o.desconto_pct || 0) / 100 * 100) / 100;
    [['Subtotal', brl(o.subtotal)], ['Desconto', brl(-desc)], ['Frete', brl(o.frete || 0)]].forEach(function (r) {
      d.text(r[0], R - 40 - 2, y + 5, { size: 10, align: 'r' }); d.text(r[1], R - 2, y + 5, { size: 10, align: 'r' }); y += 7;
    });
    d.rect(R - 80, y, 80, 8, { fill: AM });
    d.line(R - 80, y, R, y, GR, 0.8);
    d.text('TOTAL', R - 42, y + 5.8, { size: 12, bold: true, align: 'r' });
    d.text(brl(o.total), R - 2, y + 5.8, { size: 12, bold: true, align: 'r' });
    y += 8;
    var gramas = 0, minutos = 0;
    o.itens.forEach(function (it) { gramas += (it.peso_g || 0) * it.qtd; minutos += (it.tempo_min || 0) * it.qtd; });
    var hh = ('0' + Math.floor(minutos / 60)).slice(-2) + ':' + ('0' + (minutos % 60)).slice(-2);
    y += 9;
    if (y + 20 > 272) y = fundo();
    d.text('Observações', L, y, { size: 9.5, bold: true });
    var linhas = ['Total de material (filamento): ' + gramas + ' g  |  Tempo total de impressão: ' + hh];
    if ((o.observacoes || '').trim()) linhas = linhas.concat(d.wrap(o.observacoes, CW, 9.5, false));
    linhas.forEach(function (l) {
      if (y + 5 > 275) y = fundo();
      y += 4.8; d.text(l, L, y, { size: 9.5 });
    });
    y += 12;
    if (y > 275) y = fundo();
    d.text('Obrigado pela preferência!', W / 2, y, { size: 11, bold: true, color: '#b07d00', align: 'c' });
    return d.build({ title: 'Orçamento ' + o.numero });
  };
  window.brl = brl;
  window.dataBr = dataBr;
})();
