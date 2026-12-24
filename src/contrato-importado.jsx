/* ============================================================
   contrato-importado.jsx — "Importar contrato assinado" (fase 1) e detalhe do contrato importado.
   Aberto de Contratos & Minutas (operacoes.jsx). Regras: contrato-importado-calc.js; dados: -store.js.
   ============================================================ */

const CIM_PASSOS = ['Arquivos', 'Dados do contrato', 'Cotação', 'Situação'];
const CIM_TIPOS = { elevador: 'Elevador', escada: 'Escada rolante', esteira: 'Esteira rolante' };

function CimCampo({ label, children, style }) {
  return (
    <label className="stack" style={{ gap: 4, ...style }}>
      <span className="up-eyebrow muted">{label}</span>
      {children}
    </label>
  );
}

function CimTexto({ label, value, onChange, type = 'text', placeholder, style }) {
  return (
    <CimCampo label={label} style={style}>
      <input className="input" type={type} value={value || ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value)}/>
    </CimCampo>
  );
}

function cimPrevia(file) {
  const url = React.useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  React.useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return url;
}

function ContratoImportadoModal({ onClose, onImported }) {
  const C = window.ContratoImportadoCalc;
  const S = window.ContratoImportadoStore;
  const [passo, setPasso] = React.useState(0);
  const [f, setF] = React.useState({
    arquivoContrato: null, arquivoDesenho: null, arquivoComprovante: null, desenhoModo: '', desenhoPaginas: '', desenhoIds: [],
    numeroOriginal: '', dataAssinatura: '', meio: '', comprador: { tipoPessoa: 'PJ' }, representante: {},
    equipamentos: [{ tipo: 'elevador', quantidade: '1', descricao: '' }], obraEndereco: '', obraNome: '', valorTotal: '',
    parcelas: [{ quando: '', percentual: '', valor: '' }], justificativaParcelas: '', observacaoJuridico: '',
    propostaId: '', situacao: { sinalPago: '', sinalQuando: '', sinalValor: '', equipamentoComprado: '', andamento: '' },
  });
  const [propostas, setPropostas] = React.useState([]);
  const [desenhos, setDesenhos] = React.useState([]);
  const [busca, setBusca] = React.useState('');
  const [salvando, setSalvando] = React.useState(false);
  const previa = cimPrevia(f.arquivoContrato);

  React.useEffect(() => {
    S.propostasParaVinculo().then(setPropostas).catch((e) => window.toast?.('Não foi possível listar as propostas: ' + e.message, 'error'));
    S.desenhosCadastrados().then(setDesenhos).catch((e) => window.toast?.('Não foi possível listar os desenhos: ' + e.message, 'error'));
  }, []);

  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const setEm = (grupo, k, v) => setF((p) => ({ ...p, [grupo]: { ...p[grupo], [k]: v } }));
  const setLinha = (lista, i, k, v) => setF((p) => ({ ...p, [lista]: p[lista].map((x, j) => (j === i ? { ...x, [k]: v } : x)) }));
  const tirar = (lista, i) => setF((p) => ({ ...p, [lista]: p[lista].filter((_, j) => j !== i) }));

  const proposta = propostas.find((p) => p.id === f.propostaId) || null;
  const sugeridas = C.sugerirPropostas(f, propostas).slice(0, 5);
  const q = busca.trim().toLowerCase();
  const achadas = q.length < 3 ? [] : propostas.filter((p) => `${p.numero_documento} ${p.titulo} ${p.numero_cotacao || ''}`.toLowerCase().includes(q)).slice(0, 8);
  const difs = C.divergencias(f, proposta);
  const { erros, avisos } = C.validar(f);

  const fechar = () => {
    if (salvando) return;
    if (f.arquivoContrato && !window.confirm('Descartar a importação em andamento?')) return;
    onClose();
  };

  const confirmar = async () => {
    if (erros.length) return window.toast?.(erros[0], 'warning');
    setSalvando(true);
    try {
      const n = (v) => C.paraNumero(v);
      const r = await S.importar({
        proposta_id: f.propostaId || null,
        numero_original: f.numeroOriginal.trim(), data_assinatura: f.dataAssinatura, meio: f.meio,
        valor_total: n(f.valorTotal),
        parcelas: f.parcelas.map((p) => ({ quando: p.quando.trim(), percentual: n(p.percentual), valor: n(p.valor) })),
        dados: {
          comprador: f.comprador, representante: f.representante,
          equipamentos: f.equipamentos.map((e) => ({ ...e, quantidade: n(e.quantidade) })),
          obra: { endereco: f.obraEndereco, nome: f.obraNome }, justificativa_parcelas: f.justificativaParcelas, situacao: f.situacao,
        },
        divergencias: difs, observacao_juridico: f.observacaoJuridico,
        desenho_modo: f.desenhoModo, desenho_ids: f.desenhoIds, desenho_paginas: f.desenhoPaginas,
        sinal_pago: f.situacao.sinalPago === 'sim', equipamento_comprado: f.situacao.equipamentoComprado === 'sim',
      }, {
        contrato: f.arquivoContrato,
        desenho: f.desenhoModo === 'separado' ? f.arquivoDesenho : null,
        comprovante: f.arquivoComprovante,
      });
      window.toast?.(`Contrato ${r.numero_documento} importado (cotação Nº ${r.numero_cotacao}).`, 'success');
      onImported?.(r);
    } catch (e) {
      window.toast?.('Não foi possível importar: ' + e.message, 'error');
      setSalvando(false);
    }
  };

  const arquivo = (label, campo) => (
    <CimCampo label={label}>
      <input className="input" type="file" data-vpc-arquivo={label} accept="application/pdf,.pdf" onChange={(e) => set(campo, e.target.files[0] || null)}/>
      {f[campo] && <span className="small muted">{f[campo].name}</span>}
    </CimCampo>
  );
  const escolha = (valor, onChange, opcoes, rotulo) => (
    <select className="input" data-vpc-rotulo={rotulo} value={valor || ''} onChange={(e) => onChange(e.target.value)}>
      <option value="">Escolha…</option>
      {Object.entries(opcoes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
    </select>
  );
  const linhaProposta = (p) => (
    <label key={p.id} className="row gap-2" style={{ cursor: 'pointer' }}>
      <input type="radio" name="cim-prop" checked={f.propostaId === p.id} onChange={() => set('propostaId', p.id)}/>
      <span className="small"><b>{p.numero_documento}</b> · {p.titulo} · {p.valor_total ? fmtBRL(p.valor_total) : 'sem valor'} · {p.numero_cotacao ? `cotação ${p.numero_cotacao}` : 'sem Nº de cotação'}</span>
    </label>
  );

  return (
    <Modal title="Importar contrato assinado" width={passo === 1 ? 1180 : 760} onClose={fechar} footer={
      <div className="row sb" style={{ width: '100%' }}>
        <Button variant="ghost" data-vpc-botao={passo ? 'Voltar' : undefined} onClick={passo ? () => setPasso(passo - 1) : fechar} disabled={salvando}>{passo ? 'Voltar' : 'Cancelar'}</Button>
        {passo < 3
          ? <Button variant="primary" data-vpc-botao="Avançar" iconRight="arrowRight" onClick={() => setPasso(passo + 1)}>Avançar</Button>
          : <Button variant="primary" icon="check" onClick={confirmar} disabled={salvando || erros.length > 0}>{salvando ? 'Importando…' : 'Confirmar importação'}</Button>}
      </div>
    }>
      <div className="row gap-2" style={{ marginBottom: 14, flexWrap: 'wrap' }}>
        {CIM_PASSOS.map((p, i) => <Badge key={p} variant={i === passo ? 'warning' : 'neutral'} onClick={() => setPasso(i)}>{i + 1}. {p}</Badge>)}
      </div>

      <div className="small muted" style={{ marginBottom: 10 }}>
        Copiloto nesta tela: pode preencher os campos e clicar em Avançar, Voltar, + Equipamento e + Parcela, sempre com o seu "Aplicar".
        Não anexa arquivo (esse passo é seu) e não confirma, cancela nem remove nada.
      </div>

      {passo === 0 && (
        <div className="stack" style={{ gap: 12 }}>
          {arquivo('Contrato assinado (PDF, até 50 MB)', 'arquivoContrato')}
          <CimCampo label="Desenho / Projeto de Instalação assinado">{escolha(f.desenhoModo, (v) => set('desenhoModo', v), C.DESENHO_MODOS)}</CimCampo>
          {f.desenhoModo === 'mesmo_pdf' && <CimTexto label="Páginas do desenho no PDF" value={f.desenhoPaginas} placeholder="ex.: 17-19" onChange={(v) => set('desenhoPaginas', v)}/>}
          {f.desenhoModo === 'separado' && arquivo('Desenho assinado (PDF)', 'arquivoDesenho')}
          {f.desenhoModo === 'cadastrado' && (
            <div className="stack" style={{ gap: 4, maxHeight: 200, overflow: 'auto' }}>
              <span className="small muted">Se o arquivo cadastrado não tiver a assinatura, escolha "Arquivo separado" e anexe o assinado.</span>
              {desenhos.map((d) => (
                <label key={d.id} className="row gap-2">
                  <input type="checkbox" checked={f.desenhoIds.includes(d.id)}
                    onChange={(e) => set('desenhoIds', e.target.checked ? [...f.desenhoIds, d.id] : f.desenhoIds.filter((x) => x !== d.id))}/>
                  <span className="small">{d.referencia} · {d.arquivo_nome} · {d.numero_cotacao ? `cotação ${d.numero_cotacao}` : 'sem cotação'}</span>
                </label>
              ))}
            </div>
          )}
          {arquivo('Comprovante de assinatura (opcional se já estiver no PDF)', 'arquivoComprovante')}
        </div>
      )}

      {passo === 1 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 16 }}>
          <div style={{ minHeight: 520, border: '1px solid var(--border)' }}>
            {previa ? <iframe title="Contrato assinado" src={previa} style={{ width: '100%', height: '100%', minHeight: 520, border: 0 }}/>
              : <div className="muted small" style={{ padding: 16 }}>Anexe o PDF no passo 1 para conferir lado a lado.</div>}
          </div>
          <div className="stack" style={{ gap: 10, maxHeight: '60vh', overflow: 'auto', paddingRight: 6 }}>
            <div className="grid-2" style={{ gap: 8 }}>
              <CimTexto label="Nº original do contrato" value={f.numeroOriginal} onChange={(v) => set('numeroOriginal', v)}/>
              <CimTexto label="Data da assinatura" type="date" value={f.dataAssinatura} onChange={(v) => set('dataAssinatura', v)}/>
              <CimCampo label="Como foi assinado">{escolha(f.meio, (v) => set('meio', v), C.MEIOS)}</CimCampo>
              <CimCampo label="Comprador">{escolha(f.comprador.tipoPessoa, (v) => setEm('comprador', 'tipoPessoa', v), { PJ: 'Pessoa jurídica', PF: 'Pessoa física' })}</CimCampo>
              <CimTexto label="Razão social ou nome" value={f.comprador.nome} onChange={(v) => setEm('comprador', 'nome', v)}/>
              <CimTexto label={f.comprador.tipoPessoa === 'PF' ? 'CPF' : 'CNPJ'} value={f.comprador.documento} onChange={(v) => setEm('comprador', 'documento', v)}/>
            </div>
            <CimTexto label="Endereço do comprador" value={f.comprador.endereco} onChange={(v) => setEm('comprador', 'endereco', v)}/>
            <div className="grid-2" style={{ gap: 8 }}>
              <CimTexto label="Representante" value={f.representante.nome} onChange={(v) => setEm('representante', 'nome', v)}/>
              <CimTexto label="CPF do representante" value={f.representante.cpf} onChange={(v) => setEm('representante', 'cpf', v)}/>
              <CimTexto label="Cargo" value={f.representante.cargo} onChange={(v) => setEm('representante', 'cargo', v)}/>
              <CimTexto label="Telefone / e-mail" value={f.comprador.contato} onChange={(v) => setEm('comprador', 'contato', v)}/>
            </div>

            <span className="up-eyebrow muted">Equipamentos</span>
            {f.equipamentos.map((e, i) => (
              <div key={i} className="card stack" style={{ padding: 8, gap: 6 }}>
                <div className="row gap-2">
                  {escolha(e.tipo, (v) => setLinha('equipamentos', i, 'tipo', v), CIM_TIPOS, `Equipamento ${i + 1}: tipo`)}
                  <input className="input" style={{ width: 90 }} value={e.quantidade} placeholder="Qtd." data-vpc-rotulo={`Equipamento ${i + 1}: quantidade`} onChange={(ev) => setLinha('equipamentos', i, 'quantidade', ev.target.value)}/>
                  {f.equipamentos.length > 1 && <Button variant="ghost" size="sm" onClick={() => tirar('equipamentos', i)}>Remover</Button>}
                </div>
                <textarea className="input" rows={2} value={e.descricao} data-vpc-rotulo={`Equipamento ${i + 1}: descrição`} placeholder="Descrição da cláusula de objeto (capacidade, paradas, modelo…)" onChange={(ev) => setLinha('equipamentos', i, 'descricao', ev.target.value)}/>
              </div>
            ))}
            <Button variant="outline" size="sm" icon="plus" data-vpc-botao="+ Equipamento" onClick={() => set('equipamentos', [...f.equipamentos, { tipo: 'elevador', quantidade: '1', descricao: '' }])}>Equipamento</Button>

            <CimTexto label="Endereço completo de entrega" value={f.obraEndereco} onChange={(v) => set('obraEndereco', v)}/>
            <CimTexto label="Nome do empreendimento (opcional)" value={f.obraNome} onChange={(v) => set('obraNome', v)}/>
            <CimTexto label="Valor total (R$)" value={f.valorTotal} onChange={(v) => set('valorTotal', v)}/>
            <span className="up-eyebrow muted">Parcelas · soma {fmtBRL(C.somaParcelas(f.parcelas))}</span>
            {f.parcelas.map((p, i) => (
              <div key={i} className="row gap-2">
                <input className="input" style={{ flex: 2 }} value={p.quando} data-vpc-rotulo={`Parcela ${i + 1}: vencimento ou evento`} placeholder="Vencimento ou evento" onChange={(e) => setLinha('parcelas', i, 'quando', e.target.value)}/>
                <input className="input" style={{ width: 70 }} value={p.percentual} data-vpc-rotulo={`Parcela ${i + 1}: percentual`} placeholder="%" onChange={(e) => setLinha('parcelas', i, 'percentual', e.target.value)}/>
                <input className="input" style={{ flex: 1 }} value={p.valor} data-vpc-rotulo={`Parcela ${i + 1}: valor em reais`} placeholder="Valor" onChange={(e) => setLinha('parcelas', i, 'valor', e.target.value)}/>
                {f.parcelas.length > 1 && <Button variant="ghost" size="sm" onClick={() => tirar('parcelas', i)}>×</Button>}
              </div>
            ))}
            <Button variant="outline" size="sm" icon="plus" data-vpc-botao="+ Parcela" onClick={() => set('parcelas', [...f.parcelas, { quando: '', percentual: '', valor: '' }])}>Parcela</Button>
            {f.valorTotal && !C.parcelasFecham(f.parcelas, f.valorTotal) && (
              <CimTexto label="Por que a soma difere do total" value={f.justificativaParcelas} onChange={(v) => set('justificativaParcelas', v)}/>
            )}
            <CimCampo label="Cláusulas fora do padrão (visível para Engenharia e Financeiro)">
              <textarea className="input" rows={3} value={f.observacaoJuridico} onChange={(e) => set('observacaoJuridico', e.target.value)}/>
            </CimCampo>
          </div>
        </div>
      )}

      {passo === 2 && (
        <div className="stack" style={{ gap: 10 }}>
          <label className="row gap-2">
            <input type="radio" name="cim-prop" checked={!f.propostaId} onChange={() => set('propostaId', '')}/>
            <span className="small"><b>Não existe proposta no sistema</b> — criar registro legado (LEGADO-nnn) com os dados do contrato</span>
          </label>
          {sugeridas.length > 0 && <span className="up-eyebrow muted">Sugeridas pelo CNPJ/CPF, nome e valor</span>}
          {sugeridas.map(linhaProposta)}
          <CimTexto label="Buscar proposta (número, título ou cotação)" value={busca} onChange={setBusca} placeholder="ao menos 3 letras"/>
          {achadas.filter((p) => !sugeridas.some((s) => s.id === p.id)).map(linhaProposta)}
          {proposta && !sugeridas.concat(achadas).some((p) => p.id === proposta.id) && linhaProposta(proposta)}
          {(!proposta || !proposta.numero_cotacao) && <div className="small muted">Sem Nº de cotação, o sistema reserva o próximo da sequência oficial. O Nº original do contrato fica ao lado.</div>}
          {difs.length > 0 && (
            <div className="small" style={{ color: '#9f1239' }}>
              Vale o contrato assinado. Diferenças registradas: {difs.map((d) => `${d.campo} (proposta: ${d.proposta} · contrato: ${d.contrato})`).join('; ')}
            </div>
          )}
        </div>
      )}

      {passo === 3 && (
        <div className="stack" style={{ gap: 12 }}>
          <CimCampo label="O sinal já foi pago?">{escolha(f.situacao.sinalPago, (v) => setEm('situacao', 'sinalPago', v), { sim: 'Sim', nao: 'Não' })}</CimCampo>
          {f.situacao.sinalPago === 'sim' && (
            <div className="grid-2" style={{ gap: 8 }}>
              <CimTexto label="Quando" type="date" value={f.situacao.sinalQuando} onChange={(v) => setEm('situacao', 'sinalQuando', v)}/>
              <CimTexto label="Quanto (R$)" value={f.situacao.sinalValor} onChange={(v) => setEm('situacao', 'sinalValor', v)}/>
            </div>
          )}
          <CimCampo label="O equipamento já foi comprado na China?">{escolha(f.situacao.equipamentoComprado, (v) => setEm('situacao', 'equipamentoComprado', v), { sim: 'Sim — não gerar nova compra', nao: 'Não' })}</CimCampo>
          <CimCampo label="Já foi embarcado, entregue ou instalado?">{escolha(f.situacao.andamento, (v) => setEm('situacao', 'andamento', v), { nao: 'Ainda não', embarcado: 'Embarcado', entregue: 'Entregue', instalado: 'Instalado' })}</CimCampo>
          {erros.length > 0 && <div className="small" style={{ color: '#9f1239' }}>Falta: {erros.join(' ')}</div>}
          {avisos.length > 0 && <div className="small muted">Atenção: {avisos.join(' ')}</div>}
          <div className="small muted">A importação não envia e-mail nem link ao cliente. Os avais Jurídico e de Pagamento continuam valendo.</div>
        </div>
      )}
    </Modal>
  );
}

/* Contrato importado: dados, PDFs e cancelamento. */
function ContratoImportadoDetalhe({ contrato, onClose, onChanged }) {
  const S = window.ContratoImportadoStore;
  const [linha, setLinha] = React.useState(undefined);
  const [podeImportar, setPodeImportar] = React.useState(false);
  React.useEffect(() => {
    let vivo = true;
    S.listar().then((l) => { if (vivo) setLinha(l.find((x) => x.contrato_id === contrato.id) || null); })
      .catch((e) => { if (vivo) setLinha(null); window.toast?.(e.message, 'error'); });
    S.temAlcada('juridico', 'importar_contrato').then((v) => { if (vivo) setPodeImportar(v); });
    return () => { vivo = false; };
  }, [contrato.id]);

  const cancelar = async () => {
    const motivo = window.prompt('Cancelar a importação. Informe o motivo (10 letras ou mais):');
    if (motivo == null) return;
    try { await S.cancelar(linha.id, motivo); window.toast?.('Importação cancelada.', 'success'); onChanged?.(); }
    catch (e) { window.toast?.(e.message, 'error'); }
  };
  const abrir = (papel) => S.abrirArquivo(linha.id, papel).catch((e) => window.toast?.(e.message, 'error'));

  return (
    <Modal title={`Contrato importado · ${contrato.numero_documento || ''}`} onClose={onClose} width={640}>
      {linha === undefined && <div className="muted small">Carregando…</div>}
      {linha === null && <div className="muted small">Sem permissão para ver os dados deste contrato.</div>}
      {linha && (
        <div className="stack" style={{ gap: 8 }}>
          <div><b>{linha.cliente_nome}</b></div>
          <div className="small">Cotação Nº {linha.numero_cotacao} · Nº original {linha.numero_original} · assinado em {linha.data_assinatura.split('-').reverse().join('/')}</div>
          <div className="small">Valor {fmtBRL(linha.valor_total)}</div>
          <div className="small">{(linha.parcelas || []).map((p, i) => <div key={i}>{i + 1}. {p.quando} — {fmtBRL(p.valor)}</div>)}</div>
          {linha.observacao_juridico && <div className="small"><b>Jurídico:</b> {linha.observacao_juridico}</div>}
          {linha.eng_divergencia && <div className="small" style={{ color: '#9f1239' }}>Divergência da Engenharia: {linha.eng_divergencia}</div>}
          {linha.cancelado_em && <div className="small" style={{ color: '#9f1239' }}>Importação cancelada: {linha.cancelado_motivo}</div>}
          <div className="row gap-2" style={{ flexWrap: 'wrap' }}>
            {(linha.arquivos || []).map((a) => <Button key={a.path} variant="outline" size="sm" icon="fileText" onClick={() => abrir(a.papel)}>Abrir {a.papel}</Button>)}
            {podeImportar && !linha.cancelado_em && <Button variant="ghost" size="sm" onClick={cancelar}>Cancelar importação</Button>}
          </div>
        </div>
      )}
    </Modal>
  );
}

Object.assign(window, { ContratoImportadoModal, ContratoImportadoDetalhe });
