/* Cotações de Varejo — baixar o pedido (lote) para dupla conferência: Excel (.xlsx) e PDF.
   Conteúdo = o que está decidido no lote (uma linha por fornecedor × item, com quantidade, preço da faixa e total).
   O Excel usa ExcelJS (cdnjs, carregado só quando a pessoa pede); o PDF usa o jsPDF que o app já carrega. Só lê: nada é gravado. */
(function () {
  'use strict';
  const C = () => window.CotacoesVarejoCalc;

  function carregarExcelJS() {
    return new Promise((ok, falha) => {
      if (window.ExcelJS) return ok(window.ExcelJS);
      const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js';
      sc.onload = () => (window.ExcelJS ? ok(window.ExcelJS) : falha(new Error('Não consegui carregar o gerador de Excel.')));
      sc.onerror = () => falha(new Error('Não consegui carregar o gerador de Excel (sem internet?).'));
      document.head.appendChild(sc);
    });
  }

  function textoMedida(l) { return l.medida > 0 ? l.medida.toLocaleString('pt-BR') + ' ' + (l.medida_unidade || 'm') : ''; }
  function textoCert(l) {
    if (l.tem_certificado) return 'Sim (sinalizou)';
    if (l.exige_certificado) return 'Exige — ainda não sinalizou';
    return '—';
  }

  /* Agrupa as linhas por fornecedor: [{ fornecedor, moeda, linhas, total }] */
  function porFornecedor(linhas) {
    const m = new Map();
    (linhas || []).forEach((l) => {
      const k = l.fornecedor + '|' + l.moeda;
      if (!m.has(k)) m.set(k, { fornecedor: l.fornecedor, moeda: l.moeda, linhas: [], total: 0, semPreco: 0 });
      const g = m.get(k); g.linhas.push(l); g.total += l.total; if (l.semPreco) g.semPreco++;
    });
    return Array.from(m.values());
  }
  function totaisPorMoeda(grupos) {
    const t = {}; grupos.forEach((g) => { t[g.moeda] = (t[g.moeda] || 0) + g.total; }); return t;
  }
  function nomeArquivo(lote, ext) {
    const base = String((lote && (lote.numero || lote.titulo)) || 'lote').replace(/[^\w.-]+/g, '_');
    return base + '_pedido_conferencia.' + ext;
  }
  function baixarBlob(blob, nome) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  function nomeAba(nome, usados) {
    let b = String(nome || 'Fornecedor').replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 28) || 'Fornecedor'; let n = b; let i = 2;
    while (usados.has(n.toLowerCase())) { n = b.slice(0, 26) + ' ' + i++; }
    usados.add(n.toLowerCase()); return n;
  }

  async function baixarExcel(lote, linhas, semPedido) {
    const ExcelJS = await carregarExcelJS();
    const wb = new ExcelJS.Workbook(); wb.creator = 'VP Gestão'; wb.created = new Date();
    const grupos = porFornecedor(linhas);
    const usados = new Set(['geral']);
    const cab = ['Fornecedor', 'Moeda', 'Código', 'Descrição', 'Un.', 'Quantidade', 'Medida por peça', 'Preço unit. (por peça)', 'Total', 'Prazo (dias)', 'Certificado'];
    const largura = [30, 8, 16, 52, 7, 12, 14, 14, 15, 12, 26];
    const estiloCab = (ws) => {
      ws.columns = cab.map((h, i) => ({ header: h, width: largura[i] }));
      const r = ws.getRow(1); r.font = { bold: true }; r.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDE68A' } };
      ws.views = [{ state: 'frozen', ySplit: 1 }]; ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cab.length } };
    };
    const addLinha = (ws, l) => {
      const row = ws.addRow([l.fornecedor, l.moeda, l.codigo, l.descricao, l.unidade, l.quantidade, textoMedida(l), l.semPreco ? null : l.preco, l.semPreco ? null : l.total, l.prazo, textoCert(l)]);
      row.getCell(6).numFmt = '#,##0.###'; row.getCell(8).numFmt = '#,##0.0000'; row.getCell(9).numFmt = '#,##0.00';
      if (l.semPreco) { row.getCell(8).value = 'sem preço'; row.getCell(8).font = { color: { argb: 'FFB91C1C' } }; }
    };
    const wsG = wb.addWorksheet('Geral'); estiloCab(wsG);
    (linhas || []).forEach((l) => addLinha(wsG, l));
    wsG.addRow([]);
    const tm = totaisPorMoeda(grupos);
    Object.keys(tm).forEach((m) => { const r = wsG.addRow(['TOTAL ' + m, m, '', '', '', '', '', '', tm[m]]); r.font = { bold: true }; r.getCell(9).numFmt = '#,##0.00'; });
    const sp = semPedido || [];
    if (sp.length) {
      wsG.addRow([]);
      const rt = wsG.addRow(['Respondeu a cotação, mas SEM quantidade decidida (fora do pedido):']); rt.font = { bold: true, color: { argb: 'FFB45309' } };
      sp.forEach((f) => wsG.addRow([f.fornecedor, f.moeda]));
    }
    grupos.forEach((g) => {
      const ws = wb.addWorksheet(nomeAba(g.fornecedor, usados)); estiloCab(ws);
      g.linhas.forEach((l) => addLinha(ws, l));
      ws.addRow([]); const r = ws.addRow(['TOTAL ' + g.moeda, g.moeda, '', '', '', '', '', '', g.total]); r.font = { bold: true }; r.getCell(9).numFmt = '#,##0.00';
    });
    sp.forEach((f) => {
      const ws = wb.addWorksheet(nomeAba(f.fornecedor, usados)); estiloCab(ws);
      ws.addRow(['Respondeu a cotação, mas nenhuma quantidade foi decidida para ele — não entra no pedido. Abaixo: o que ele cotou (quantidade = a pedida no lote; sem totais).']).font = { italic: true, color: { argb: 'FFB45309' } };
      (f.linhas || []).forEach((l) => addLinha(ws, l));
    });
    const buf = await wb.xlsx.writeBuffer();
    baixarBlob(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nomeArquivo(lote, 'xlsx'));
  }

  const fmt = (n, d) => Number(n).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });

  function baixarPDF(lote, linhas, semPedido) {
    const J = window.jspdf && window.jspdf.jsPDF; if (!J) throw new Error('O gerador de PDF não carregou — recarregue a página.');
    const doc = new J({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const W = 297; const H = 210; const M = 10; const topo = 18; const base = H - 12;
    const cols = [{ t: 'Código', w: 30 }, { t: 'Descrição', w: 100 }, { t: 'Un.', w: 12 }, { t: 'Quantidade', w: 22, r: true }, { t: 'Medida/peça', w: 23, r: true }, { t: 'Preço unit.', w: 28, r: true }, { t: 'Total', w: 32, r: true }, { t: 'Certificado', w: 30 }];
    let y = topo; let pag = 1;
    const grupos = porFornecedor(linhas);
    const cabPag = () => {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text('Pedido para conferência — ' + (lote.numero || '') + (lote.titulo ? ' · ' + lote.titulo : ''), M, 10);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.text('Gerado em ' + new Date().toLocaleString('pt-BR'), W - M, 10, { align: 'right' });
      y = topo;
    };
    const rodape = () => { doc.setFontSize(8); doc.setFont('helvetica', 'normal'); doc.text('Página ' + pag, W - M, H - 6, { align: 'right' }); };
    const novaPag = () => { rodape(); doc.addPage(); pag++; cabPag(); };
    const cabTab = () => {
      doc.setFillColor(253, 230, 138); doc.rect(M, y - 4, W - 2 * M, 6, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(8);
      let x = M + 1; cols.forEach((c) => { doc.text(c.t, c.r ? x + c.w - 2 : x, y, c.r ? { align: 'right' } : undefined); x += c.w; }); y += 5;
    };
    cabPag();
    grupos.forEach((g) => {
      if (y + 24 > base) novaPag();
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text(g.fornecedor + ' — ' + g.moeda, M, y); y += 5;
      cabTab();
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
      g.linhas.forEach((l) => {
        const desc = doc.splitTextToSize(String(l.descricao || ''), cols[1].w - 2); const alt = Math.max(5, desc.length * 3.6 + 1.5);
        if (y + alt > base) { novaPag(); doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.text(g.fornecedor + ' (continuação)', M, y); y += 5; cabTab(); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); }
        let x = M + 1;
        const celulas = [String(l.codigo), desc, String(l.unidade || ''), fmt(l.quantidade, 0), textoMedida(l) || '—', l.semPreco ? 'sem preço' : fmt(l.preco, 4), l.semPreco ? '—' : fmt(l.total, 2), textoCert(l)];
        celulas.forEach((v, i) => { const c = cols[i]; doc.text(v, c.r ? x + c.w - 2 : x, y, c.r ? { align: 'right' } : undefined); x += c.w; });
        doc.setDrawColor(220); doc.line(M, y + alt - 3.4, W - M, y + alt - 3.4); y += alt;
      });
      doc.setFont('helvetica', 'bold'); doc.text('TOTAL ' + g.moeda + ': ' + fmt(g.total, 2), W - M, y + 1, { align: 'right' }); y += 9;
    });
    if (y + 12 > base) novaPag();
    if ((semPedido || []).length) { doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.text('Respondeu, mas sem quantidade decidida (fora do pedido): ' + semPedido.map((f) => f.fornecedor).join('; '), M, y, { maxWidth: W - 2 * M }); y += 8; }
    const tm = totaisPorMoeda(grupos); doc.setFont('helvetica', 'bold'); doc.setFontSize(9);
    doc.text('Total do pedido: ' + Object.keys(tm).map((m) => m + ' ' + fmt(tm[m], 2)).join('  +  '), M, y);
    rodape();
    doc.save(nomeArquivo(lote, 'pdf'));
  }

  window.CotacoesVarejoExport = { baixarExcel, baixarPDF, porFornecedor, totaisPorMoeda, textoCert, textoMedida, nomeArquivo };
})();
