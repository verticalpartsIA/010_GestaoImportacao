/* ============================================================
   pi.jsx — Gestão Importação · Proforma Invoice (P.I.)
   Fase 1 da consolidação de importação dentro do VP Gestão. Uma P.I. pode
   ser vinculada a um Embarque (opcional) — o mesmo "Embarques" que já
   existe hoje na Importação.
   ============================================================ */

const PI_STATUS = ['Em andamento', 'Concluída', 'Aguardando documentos', 'Cancelada'];
const PI_INCOTERMS = ['EXW', 'FCA', 'FAS', 'FOB', 'CFR', 'CIF', 'CPT', 'CIP', 'DAP', 'DPU', 'DDP'];
const PI_MOEDAS = ['USD', 'EUR', 'BRL', 'CNY', 'GBP'];
const PI_UNIDADES = ['un', 'kg', 'g', 'ton', 'm', 'm²', 'm³', 'L', 'mL', 'cx', 'pct', 'par', 'cj'];
const PI_STATUS_PRODUCAO = ['Não iniciada', 'Em produção', 'Concluída', 'Atrasada'];
const PI_TAXA_TIPOS = [
  { value: '%', label: '% (percentual sobre o valor dos itens)' },
  { value: 'BRL', label: 'Moeda Brasileira (R$)' },
  { value: 'USD', label: 'Dólar (US$)' },
];

function fmtDate(d) { return d ? new Date(d + 'T12:00:00').toLocaleDateString('pt-BR') : '—'; }
function fmtNum(v) { return (v == null || v === '') ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2 }); }
function embarqueLabel(e) { return e ? (e.nome_embarque || e.referencia_embarque || e.awb_bl || 'Embarque ' + e.id) : ''; }

function PIField({ label, children, span }) {
  return (
    <div className="stack" style={{ gap: 4, gridColumn: span ? `span ${span}` : undefined }}>
      <label className="up-eyebrow muted">{label}</label>
      {children}
    </div>
  );
}
function PIInput({ value, onChange, type = 'text', placeholder, step, list }) {
  return <input className="input" type={type} step={step} list={list} value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}/>;
}

/* ---------- Sugestões do Cadastro de Fornecedores (datalist) ----------
   Usado por P.I./RFQ/Embarques/IMS pra sugerir nomes já cadastrados sem
   forçar FK — os campos continuam texto livre (mesmo padrão do material
   de referência: agente de carga e empresa de desembaraço também eram
   datalist, não select obrigatório). categoria filtra por tipo (ex.:
   "Agente de Carga"); omitido, traz todos os fornecedores ativos. */
function CadFornecedorDatalist({ id, categoria }) {
  const [opcoes, setOpcoes] = React.useState([]);
  React.useEffect(() => {
    if (!window.CadastrosFornecedoresStore) return;
    window.CadastrosFornecedoresStore.listarAtivos(categoria).then(setOpcoes).catch(() => setOpcoes([]));
  }, [categoria]);
  return (
    <datalist id={id}>
      {opcoes.map((f) => <option key={f.id} value={f.nome_fantasia || f.razao_social}/>)}
    </datalist>
  );
}
function PISelect({ value, onChange, options, placeholder }) {
  return (
    <select className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
      <option value="">{placeholder || '—'}</option>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

/* ---------- Multi-valor (Nºs de série / Categorias) ---------- */
function PIMultiText({ label, values, onChange, placeholder }) {
  const list = values && values.length ? values : [''];
  const update = (i, v) => onChange(list.map((x, idx) => (idx === i ? v : x)));
  const add = () => onChange([...list, '']);
  const remove = (i) => { const next = list.filter((_, idx) => idx !== i); onChange(next.length ? next : ['']); };
  return (
    <div className="stack" style={{ gap: 6 }}>
      <label className="up-eyebrow muted">{label}</label>
      {list.map((v, i) => (
        <div key={i} className="row gap-2">
          <input className="input" style={{ flex: 1 }} value={v || ''} onChange={(e) => update(i, e.target.value)} placeholder={placeholder}/>
          <Button variant="ghost" size="sm" icon="trash" onClick={() => remove(i)}/>
        </div>
      ))}
      <Button variant="outline" size="sm" icon="plus" onClick={add}>Adicionar {label}</Button>
    </div>
  );
}

/* ---------- Itens da P.I. ---------- */
function PIItensSection({ itens, onChange, moeda }) {
  const store = window.PIStore;
  const add = () => onChange([...(itens || []), { descricao_produto: '', codigo_produto: '', quantidade: '', unidade_medida: 'un', ncm: '', valor_unitario: '' }]);
  const remove = (i) => onChange(itens.filter((_, idx) => idx !== i));
  const update = (i, field, v) => onChange(itens.map((it, idx) => (idx === i ? { ...it, [field]: v } : it)));
  /* Código digitado → puxa descrição, unidade e NCM do cadastro (espera a pessoa parar de digitar) */
  const itensRef = React.useRef(itens); itensRef.current = itens;
  const onChangeRef = React.useRef(onChange); onChangeRef.current = onChange;
  const timers = React.useRef({});
  const autoRef = React.useRef({});
  const [achado, setAchado] = React.useState({});
  const mudarCodigo = (i, v) => {
    update(i, 'codigo_produto', v);
    clearTimeout(timers.current[i]);
    setAchado((a) => ({ ...a, [i]: null }));
    timers.current[i] = setTimeout(async () => {
      const p = await store.buscarProdutoPorCodigo(v);
      if (!p) { if (String(v || '').trim().length >= 3) setAchado((a) => ({ ...a, [i]: 'nao' })); return; }
      const atual = itensRef.current || [];
      if (!atual[i] || atual[i].codigo_produto !== v) return; /* mudou enquanto buscava */
      /* Só preenche campo livre: vazio, ou ainda igual ao que o cadastro preencheu antes
         (a pessoa não mexeu). O que ela digitou nunca é sobrescrito. */
      const ant = autoRef.current[i] || {};
      const livre = (atualV, antV, padrao) => !atualV || atualV === padrao && !antV || atualV === antV;
      autoRef.current[i] = {};
      onChangeRef.current(atual.map((it, idx) => {
        if (idx !== i) return it;
        const n = { ...it };
        if (p.descricao && livre(it.descricao_produto, ant.descricao)) { n.descricao_produto = p.descricao; autoRef.current[i].descricao = p.descricao; }
        if (p.unidade && livre(it.unidade_medida, ant.unidade, 'un')) { n.unidade_medida = p.unidade; autoRef.current[i].unidade = p.unidade; }
        if (p.ncm && livre(it.ncm, ant.ncm)) { n.ncm = p.ncm; autoRef.current[i].ncm = p.ncm; }
        return n;
      }));
      setAchado((a) => ({ ...a, [i]: 'sim' }));
    }, 500);
  };
  const total = store.calcTotalGeral(itens);

  return (
    <Card title="Itens da P.I." sub="Adicione quantos itens forem necessários — o valor total é calculado automaticamente.">
      {window.NcmWarningBanner && <window.NcmWarningBanner codigos={(itens || []).map((it) => it.codigo_produto)} />}
      {(!itens || itens.length === 0) ? (
        <p className="small muted" style={{ textAlign: 'center', padding: '24px 0' }}>Nenhum item adicionado.</p>
      ) : (
        <div className="stack" style={{ gap: 10 }}>
          {itens.map((item, i) => (
            <div key={i} style={{ border: '1px solid var(--border)', borderRadius: 6, padding: 12 }}>
              <div className="row sb" style={{ marginBottom: 8 }}>
                <span className="small muted">Item {i + 1}</span>
                <Button variant="ghost" size="sm" icon="trash" onClick={() => remove(i)}/>
              </div>
              <div className="grid-3" style={{ gap: 10 }}>
                <PIField label="Descrição do produto *" span={2}><PIInput value={item.descricao_produto} onChange={(v) => update(i, 'descricao_produto', v)}/></PIField>
                <PIField label="Código">
                  <PIInput value={item.codigo_produto} onChange={(v) => mudarCodigo(i, v)} placeholder="Ex.: VPEL-031"/>
                  {achado[i] === 'sim' && <span className="small" style={{ color: 'var(--vp-success, #1a7f37)' }}>✓ Campos vazios preenchidos pelo cadastro</span>}
                  {achado[i] === 'nao' && <span className="small muted">Código não encontrado — preencha à mão</span>}
                </PIField>
                <PIField label="Quantidade *"><PIInput type="number" step="0.01" value={item.quantidade} onChange={(v) => update(i, 'quantidade', v)}/></PIField>
                <PIField label="Unidade"><PISelect value={item.unidade_medida} onChange={(v) => update(i, 'unidade_medida', v)} options={PI_UNIDADES}/></PIField>
                <PIField label="NCM"><PIInput value={item.ncm} onChange={(v) => update(i, 'ncm', v)}/></PIField>
                <PIField label="Valor unitário *"><PIInput type="number" step="0.01" value={item.valor_unitario} onChange={(v) => update(i, 'valor_unitario', v)}/></PIField>
              </div>
              <div style={{ textAlign: 'right', marginTop: 6, fontSize: 12 }}>
                <span className="muted">Total do item: </span><b>{store.fmtMoeda(store.calcItemTotal(item), moeda)}</b>
              </div>
            </div>
          ))}
        </div>
      )}
      <Button variant="outline" size="sm" icon="plus" style={{ marginTop: 10 }} onClick={add}>Adicionar item</Button>
      <div className="row sb" style={{ marginTop: 14, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
        <span/>
        <div style={{ textAlign: 'right' }}>
          <div className="small muted">Valor total da P.I.</div>
          <div style={{ fontSize: 18, fontWeight: 800 }}>{store.fmtMoeda(total, moeda)}</div>
        </div>
      </div>
    </Card>
  );
}

/* ---------- Taxas adicionais (Frete Local, Seguro, Taxa administrativa…) ----------
   Pedido do usuário a partir de um Commercial Invoice real (ex.: "Local
   Freight" somado ao "Parts Cost" pra chegar no "Total Amount"). Cada taxa
   pergunta: (1) o tipo de valor — % sobre o valor dos itens, Moeda
   Brasileira (R$) ou Dólar (US$); (2) qual é a taxa (descrição livre). */
function PIModalTaxa({ initialData, onClose, onSave }) {
  const [tipo, setTipo] = React.useState(initialData?.tipo || '%');
  const [descricao, setDescricao] = React.useState(initialData?.descricao || '');
  const [valor, setValor] = React.useState(initialData?.valor ?? '');

  const salvar = () => {
    if (!descricao.trim()) return window.toast?.('Informe qual é a taxa (ex.: Frete Local, Seguro).', 'warning');
    if (valor === '' || isNaN(Number(valor)) || Number(valor) <= 0) return window.toast?.('Informe um valor válido.', 'warning');
    onSave({ tipo, descricao: descricao.trim(), valor: Number(valor) });
    onClose();
  };

  return (
    <Modal title={initialData ? 'Editar taxa' : 'Adicionar Taxas'} onClose={onClose} width={440}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={salvar}>{initialData ? 'Salvar' : 'Adicionar'}</Button></>}>
      <div className="stack" style={{ gap: 12 }}>
        <PIField label="Tipo de taxa *">
          <select className="input" value={tipo} onChange={(e) => setTipo(e.target.value)}>
            {PI_TAXA_TIPOS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </PIField>
        <PIField label="Qual taxa? *">
          <PIInput value={descricao} onChange={setDescricao} placeholder="Ex.: Frete local, Seguro, Taxa administrativa"/>
        </PIField>
        <PIField label={tipo === '%' ? 'Percentual (%) *' : `Valor (${tipo}) *`}>
          <PIInput type="number" step="0.01" value={valor} onChange={setValor} placeholder={tipo === '%' ? 'Ex.: 5' : 'Ex.: 56.00'}/>
        </PIField>
      </div>
    </Modal>
  );
}

function PITaxasSection({ taxas, onChange, moeda, subtotalItens }) {
  const store = window.PIStore;
  const [modalAberto, setModalAberto] = React.useState(false);
  const [editando, setEditando] = React.useState(null); // {index, taxa} | null

  const adicionar = (taxa) => onChange([...(taxas || []), taxa]);
  const salvarEdicao = (taxa) => onChange(taxas.map((t, idx) => (idx === editando.index ? taxa : t)));
  const remove = (i) => onChange(taxas.filter((_, idx) => idx !== i));
  const totalTaxas = store.calcTotalTaxas(taxas, subtotalItens, moeda);

  return (
    <Card title="Taxas adicionais" sub="Frete local, seguro, taxa administrativa etc. — em %, Moeda Brasileira (R$) ou Dólar (US$).">
      {(!taxas || taxas.length === 0) ? (
        <p className="small muted" style={{ textAlign: 'center', padding: '16px 0' }}>Nenhuma taxa adicionada.</p>
      ) : (
        <div className="stack" style={{ gap: 8 }}>
          {taxas.map((t, i) => {
            const valorCalculado = store.calcTaxaValor(t, subtotalItens);
            const moedaCalculo = t.tipo === '%' ? moeda : t.tipo;
            const moedaDivergente = t.tipo !== '%' && t.tipo !== moeda;
            return (
              <div key={i} className="row sb" style={{ border: '1px solid var(--border)', borderRadius: 6, padding: 10 }}>
                <div>
                  <div className="small" style={{ fontWeight: 600 }}>{t.descricao || '—'}</div>
                  <div className="small muted">
                    {t.tipo === '%' ? `${t.valor}%` : store.fmtMoeda(t.valor, t.tipo)}
                    <span> · calculado: </span><b>{store.fmtMoeda(valorCalculado, moedaCalculo)}</b>
                    {moedaDivergente && <span> · moeda diferente da P.I., não somada ao total automaticamente</span>}
                  </div>
                </div>
                <div className="row gap-1">
                  <Button variant="ghost" size="sm" icon="edit" title="Editar" onClick={() => setEditando({ index: i, taxa: t })}/>
                  <Button variant="ghost" size="sm" icon="trash" title="Remover" onClick={() => remove(i)}/>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <Button variant="outline" size="sm" icon="plus" style={{ marginTop: 10 }} onClick={() => setModalAberto(true)}>Adicionar Taxas</Button>
      {taxas && taxas.length > 0 && (
        <div className="row sb" style={{ marginTop: 14, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
          <span/>
          <div style={{ textAlign: 'right' }}>
            <div className="small muted">Total de taxas ({moeda})</div>
            <div style={{ fontSize: 16, fontWeight: 800 }}>{store.fmtMoeda(totalTaxas, moeda)}</div>
          </div>
        </div>
      )}
      {modalAberto && <PIModalTaxa onClose={() => setModalAberto(false)} onSave={adicionar}/>}
      {editando && <PIModalTaxa initialData={editando.taxa} onClose={() => setEditando(null)} onSave={salvarEdicao}/>}
    </Card>
  );
}

/* ---------- Pagamentos adicionais ---------- */
function PIPagamentosAdicionais({ pagamentos, onChange }) {
  const add = () => onChange([...(pagamentos || []), { data: '', valor: '', cotacao_dolar: '' }]);
  const remove = (i) => onChange(pagamentos.filter((_, idx) => idx !== i));
  const update = (i, field, v) => onChange(pagamentos.map((p, idx) => (idx === i ? { ...p, [field]: v } : p)));
  return (
    <Card title="Pagamentos adicionais" sub="Além do 1º e 2º pagamento.">
      {(!pagamentos || pagamentos.length === 0) ? (
        <p className="small muted" style={{ textAlign: 'center', padding: '16px 0' }}>Nenhum pagamento adicional.</p>
      ) : (
        <div className="stack" style={{ gap: 8 }}>
          {pagamentos.map((p, i) => (
            <div key={i} style={{ border: '1px solid var(--border)', borderRadius: 6, padding: 10 }}>
              <div className="row sb" style={{ marginBottom: 6 }}>
                <span className="small muted">Pagamento {i + 3}º</span>
                <Button variant="ghost" size="sm" icon="trash" onClick={() => remove(i)}/>
              </div>
              <div className="grid-3" style={{ gap: 10 }}>
                <PIField label="Data"><PIInput type="date" value={p.data} onChange={(v) => update(i, 'data', v)}/></PIField>
                <PIField label="Valor"><PIInput type="number" step="0.01" value={p.valor} onChange={(v) => update(i, 'valor', v)}/></PIField>
                <PIField label="Cotação USD (R$)"><PIInput type="number" step="0.0001" placeholder="5.1200" value={p.cotacao_dolar} onChange={(v) => update(i, 'cotacao_dolar', v)}/></PIField>
              </div>
            </div>
          ))}
        </div>
      )}
      <Button variant="outline" size="sm" icon="plus" style={{ marginTop: 10 }} onClick={add}>Adicionar pagamento</Button>
    </Card>
  );
}

/* ---------- Transferências de pagamento entre P.I.s ---------- */
function PITransferencias({ transferencias, onChange, moeda }) {
  const lista = transferencias || [];
  const add = () => onChange([...lista, { direcao: 'recebida', pi_numero: '', data: '', valor: '', obs: '' }]);
  const remove = (i) => onChange(lista.filter((_, idx) => idx !== i));
  const update = (i, field, v) => onChange(lista.map((t, idx) => (idx === i ? { ...t, [field]: v } : t)));
  return (
    <Card title="Transferência de pagamento entre P.I.s" sub="Pagamento feito numa P.I. que quitava outra. Os pagamentos originais não mudam; só o % paga desconta o que saiu e soma o que entrou.">
      {lista.length === 0 ? (
        <p className="small muted" style={{ textAlign: 'center', padding: '16px 0' }}>Nenhuma transferência.</p>
      ) : (
        <div className="stack" style={{ gap: 8 }}>
          {lista.map((t, i) => (
            <div key={i} style={{ border: '1px solid var(--border)', borderRadius: 6, padding: 10 }}>
              <div className="row sb" style={{ marginBottom: 6 }}>
                <span className="small muted">{t.direcao === 'enviada' ? 'Enviada para' : 'Recebida de'} {t.pi_numero || 'outra P.I.'}</span>
                <Button variant="ghost" size="sm" icon="trash" onClick={() => remove(i)}/>
              </div>
              <div className="grid-3" style={{ gap: 10 }}>
                <PIField label="Sentido">
                  <select className="input" value={t.direcao} onChange={(e) => update(i, 'direcao', e.target.value)}>
                    <option value="recebida">Recebida (outra P.I. pagou esta)</option>
                    <option value="enviada">Enviada (paguei aqui algo de outra P.I.)</option>
                  </select>
                </PIField>
                <PIField label="Nº da outra P.I."><PIInput value={t.pi_numero} onChange={(v) => update(i, 'pi_numero', v)}/></PIField>
                <PIField label={`Valor (${moeda || 'USD'})`}><PIInput type="number" step="0.01" value={t.valor} onChange={(v) => update(i, 'valor', v)}/></PIField>
                <PIField label="Data do pagamento original"><PIInput type="date" value={t.data} onChange={(v) => update(i, 'data', v)}/></PIField>
                <PIField label="Observação" span={2}><PIInput value={t.obs} onChange={(v) => update(i, 'obs', v)} placeholder="Ex.: sinal de 30% pago junto com a SCVP260522"/></PIField>
              </div>
            </div>
          ))}
        </div>
      )}
      <Button variant="outline" size="sm" icon="plus" style={{ marginTop: 10 }} onClick={add}>Adicionar transferência</Button>
    </Card>
  );
}

/* ---------- Produção ---------- */
function PIProducaoSection({ value, onChange, piId }) {
  const [uploading, setUploading] = React.useState(false);
  const v = value || {};
  const set = (field, val) => onChange({ ...v, [field]: val });

  const onFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    setUploading(true);
    try {
      const novos = [];
      for (const file of files) { try { novos.push(await window.PIStore.uploadAnexoProducao(piId || 'novo', file)); } catch (e) { window.toast?.('Falha no upload: ' + e.message, 'error'); } }
      set('anexos', [...(v.anexos || []), ...novos]);
    } finally { setUploading(false); }
  };
  const removeAnexo = async (i) => {
    const a = (v.anexos || [])[i];
    if (a?.path) await window.PIStore.removerAnexoProducao(a.path);
    set('anexos', (v.anexos || []).filter((_, idx) => idx !== i));
  };

  return (
    <Card title="Produção" sub="Quando a P.I. estiver vinculada a um Embarque, esse status aparece lá também (só leitura).">
      <div className="grid-3" style={{ gap: 10 }}>
        <PIField label="Status da produção"><PISelect value={v.status} onChange={(x) => set('status', x)} options={PI_STATUS_PRODUCAO}/></PIField>
        <PIField label="Data de início"><PIInput type="date" value={v.data_inicio} onChange={(x) => set('data_inicio', x)}/></PIField>
        <PIField label="Previsão de conclusão"><PIInput type="date" value={v.previsao_conclusao} onChange={(x) => set('previsao_conclusao', x)}/></PIField>
        <PIField label="Data de conclusão"><PIInput type="date" value={v.data_conclusao} onChange={(x) => set('data_conclusao', x)}/></PIField>
      </div>
      <label className="row gap-2" style={{ marginTop: 12, border: '1px solid var(--border)', borderRadius: 6, padding: 10, cursor: 'pointer' }}>
        <input type="checkbox" checked={!!v.cargo_ready} onChange={(e) => set('cargo_ready', e.target.checked)}/>
        <span className="small">Cargo Ready (mercadoria pronta)</span>
      </label>
      <div style={{ marginTop: 12 }}>
        <label className="up-eyebrow muted">Observações da produção</label>
        <textarea className="input" rows={3} value={v.observacoes || ''} onChange={(e) => set('observacoes', e.target.value)}/>
      </div>
      <div style={{ marginTop: 12 }}>
        <label className="up-eyebrow muted">Anexos (fotos, relatórios, certificados)</label>
        <div className="stack" style={{ gap: 6, marginTop: 6 }}>
          {(v.anexos || []).map((a, i) => (
            <div key={i} className="row sb" style={{ border: '1px solid var(--border)', borderRadius: 6, padding: 8, background: 'var(--vp-gray-50)' }}>
              <a href={a.url} target="_blank" rel="noreferrer" className="small" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.nome}</a>
              <Button variant="ghost" size="sm" icon="trash" onClick={() => removeAnexo(i)}/>
            </div>
          ))}
        </div>
        <label style={{ display: 'inline-block', marginTop: 8 }}>
          <input type="file" multiple style={{ display: 'none' }} disabled={uploading} onChange={(e) => { onFiles(e.target.files); e.target.value = ''; }}/>
          <span className="btn btn--outline btn--sm">{uploading ? 'Enviando…' : '+ Adicionar anexos'}</span>
        </label>
      </div>
    </Card>
  );
}

/* ---------- Status em semáforo + instrução ao passar o mouse ---------- */
/* Verde = tudo certo · Amarelo = em andamento · Vermelho = parada esperando algo · Cinza = cancelada. */
const PI_SEMAFORO = {
  'Concluída': { cor: '#1f9d55', fundo: 'rgba(31,157,85,.14)' },
  'Em andamento': { cor: '#d99a00', fundo: 'rgba(245,184,0,.20)' },
  'Aguardando documentos': { cor: '#d6342a', fundo: 'rgba(214,52,42,.14)' },
  'Cancelada': { cor: '#8a8a8a', fundo: 'rgba(138,138,138,.16)' },
};
/* Diz ao operador, com base nos dados reais da P.I., o que falta ou o que vem a seguir. */
function piInstrucaoStatus(pi, embarque) {
  const itens = pi.itens || [];
  const rascunho = window.PIStore.ehRascunhoAutomatico(pi) || String(pi.numero_pi || '').startsWith('RASCUNHO-');
  const semCodigo = itens.filter((i) => !String(i.codigo_produto || '').trim()).length;
  const semNcm = itens.filter((i) => !String(i.ncm || '').trim()).length;
  const falta = [];
  if (rascunho) falta.push('• Proforma Invoice (P.I.) assinada do fornecedor — informe o número real no lugar do provisório');
  if (!itens.length) falta.push('• Itens da P.I. (nenhum item lançado)');
  else {
    if (semCodigo) falta.push(`• Código do produto em ${semCodigo} de ${itens.length} item(ns)`);
    if (semNcm) falta.push(`• NCM em ${semNcm} de ${itens.length} item(ns)`);
  }
  if (!pi.data_abertura) falta.push('• Data de abertura da P.I.');
  if (!pi.fornecedor) falta.push('• Fornecedor');
  const quitado = pi.valor_total ? window.PIStore.calcValorQuitado(pi) / pi.valor_total * 100 : 0;
  switch (pi.status) {
    case 'Aguardando documentos':
      return falta.length ? 'Aguardando documentos. Falta:\n' + falta.join('\n') + '\n\nClique em Editar para completar.'
        : 'Aguardando documentos, mas os dados da P.I. estão completos. Se já recebeu tudo, mude o status para "Em andamento" ao editar.';
    case 'Em andamento': {
      const prox = [];
      if (quitado < 100) prox.push(`• Pagamento: ${Math.round(quitado)}% pago`);
      if (!embarque) prox.push('• Vincular a um embarque (botão do elo)');
      if ((pi.producao || {}).status !== 'Concluída') prox.push('• Produção ainda não concluída');
      return 'Em andamento.' + (prox.length ? '\nPendente:\n' + prox.join('\n') : '\nTudo em dia — conclua a P.I. quando o embarque chegar.');
    }
    case 'Concluída': {
      const aberto = [];
      if (quitado < 100) aberto.push(`• Pagamento: só ${Math.round(quitado)}% pago`);
      if ((pi.producao || {}).status !== 'Concluída') aberto.push('• Produção não marcada como concluída');
      if (!embarque) aberto.push('• Sem embarque vinculado');
      return aberto.length ? 'Marcada como Concluída, mas confira:\n' + aberto.join('\n') : 'Concluída: pagamento e produção em dia; embarque vinculado (a etapa do embarque não é conferida aqui).';
    }
    case 'Cancelada': return 'Cancelada: esta P.I. não segue mais no fluxo.';
    default: return pi.status || '';
  }
}
function PIStatusSemaforo({ pi, embarque }) {
  const m = PI_SEMAFORO[pi.status] || PI_SEMAFORO['Em andamento'];
  return (
    <span title={piInstrucaoStatus(pi, embarque)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '3px 10px', borderRadius: 999, background: m.fundo, color: m.cor, fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap', cursor: 'help' }}>
      <span style={{ width: 10, height: 10, borderRadius: '50%', background: m.cor, boxShadow: `0 0 0 2px ${m.fundo}` }}/>
      {pi.status}
    </span>
  );
}

/* ---------- Formulário completo (Nova/Editar P.I.) ---------- */
const PI_EMPTY = {
  numero_pi: '', fornecedor: '', incoterms: '', data_solicitacao_pagamento: '', numero_requisicao: '', numero_cotacao: '',
  numeros_serie: [], categorias: [], embarque_id: '', data_abertura: '', data_prontidao: '',
  status: 'Em andamento', moeda: 'USD', itens: [], taxas: [],
  data_primeiro_pagamento: '', valor_primeiro_pagamento: '', cotacao_dolar_primeiro_pagamento: '',
  data_segundo_pagamento: '', valor_segundo_pagamento: '', cotacao_dolar_segundo_pagamento: '',
  pagamentos_adicionais: [], transferencias_pagamento: [], producao: {}, observacoes: '',
};

/* Seletor único de embarque (10/12/2026): grupos Marítimo / Aéreo Formal / Aéreo Courier. Uma P.I. é de UMA modalidade só,
   então escolher um já desfaz o outro. Valor "m:<id>" ou "a:<id>" (EmbAereoCalc.codificarEscolha/decodificarEscolha). */
function PIEmbarqueSelect({ value, onChange, embarques, aereos }) {
  const formais = (aereos || []).filter((a) => a.regime === 'formal');
  const couriers = (aereos || []).filter((a) => a.regime === 'courier');
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Nenhum (desvincular)</option>
      <optgroup label="Marítimo">{(embarques || []).map((e) => <option key={'m' + e.id} value={'m:' + e.id}>{embarqueLabel(e)}</option>)}</optgroup>
      <optgroup label="Aéreo — Formal">{formais.map((a) => <option key={'a' + a.id} value={'a:' + a.id}>{a.nome}</option>)}</optgroup>
      <optgroup label="Aéreo — Courier">{couriers.map((a) => <option key={'a' + a.id} value={'a:' + a.id}>{a.nome}</option>)}</optgroup>
    </select>
  );
}

function PIForm({ embarques, aereos, initialData, isEdit, onSubmit, onCancel, saving }) {
  const [form, setForm] = React.useState(() => (initialData ? { ...PI_EMPTY, ...initialData } : PI_EMPTY));
  const [tab, setTab] = React.useState('id');
  const [gate, setGate] = React.useState(null); // {checking, ok, motivo} — só relevante em P.I. nova com Nº Cotação preenchido
  const [checkingGate, setCheckingGate] = React.useState(false);
  const [cotacaoInfo, setCotacaoInfo] = React.useState(null); // {checking} | {encontrada:false} | {encontrada:true, masterId, resumo}
  const set = (field) => (v) => setForm((f) => ({ ...f, [field]: v }));
  const store = window.PIStore;
  /* Nº da cotação: antes só na criação (as 13 P.I. reais ficaram sem Nº e a cadeia Compra → P.I. → Embarque nunca
     fechou). Agora P.I. salva sem Nº pode receber o Nº na edição; depois de gravado, fica travado. */
  const cotacaoTravada = !!(isEdit && initialData && initialData.numero_cotacao != null && initialData.numero_cotacao !== '');

  /* O Nº da Cotação precisa corresponder a uma cotação de verdade — sem
     isso a P.I. fica "solta", sem ligação nenhuma com o que o cliente
     pediu. Busca via o mesmo motor de herança já usado pela Proposta
     (PropostaHeranca) e mostra o Master ID (ex.: VPEL-EL0902) confirmando
     a cotação certa antes de seguir.
     15/09 — Herança automática de Produtos: quando a cotação é encontrada,
     popula automaticamente form.itens com os modelos/quantidades/valores
     da precificação. Só em Nova P.I., não em edição. */
  React.useEffect(() => {
    if (cotacaoTravada || !form.numero_cotacao || !window.PropostaHeranca || !window.MasterIdEngine) { setCotacaoInfo(null); return; }
    let cancelado = false;
    setCotacaoInfo({ checking: true });
    window.PropostaHeranca.buscarFontes(Number(form.numero_cotacao))
      .then((fontes) => {
        if (cancelado) return;
        if (!fontes.encontrado) { setCotacaoInfo({ encontrada: false }); return; }
        const masterId = window.MasterIdEngine.etapaId('cotacao', fontes.numeroCotacao);
        const cliente = (fontes.cliente || {}).razao_social || null;
        const fornecedor = (fontes.cotacao || {}).fornecedor || null;
        setCotacaoInfo({ encontrada: true, masterId, cliente, fornecedor });

        /* Herança automática dos Produtos (modelos da precificação) */
        if (!isEdit && fontes.precificacao && fontes.precificacao.modelos && fontes.precificacao.modelos.length > 0) { // edição: não sobrescreve os itens já lançados
          const itensHerdados = fontes.precificacao.modelos.map((m) => ({
            descricao_produto: m.modelo || 'Equipamento',
            codigo_produto: '',
            quantidade: m.quantidade || 1,
            unidade_medida: 'un',
            ncm: '',
            valor_unitario: m.valorUnitarioUsd || 0,
          }));
          console.log('[PIForm] Herdando', itensHerdados.length, 'itens da cotação', fontes.numeroCotacao);
          setForm((f) => ({ ...f, itens: itensHerdados }));
        } else {
          console.log('[PIForm] Cotação encontrada mas sem modelos:', fontes.numeroCotacao, 'precificacao:', !!fontes.precificacao, 'modelos:', fontes.precificacao?.modelos?.length);
        }
      })
      .catch(() => { if (!cancelado) setCotacaoInfo({ encontrada: false }); });
    return () => { cancelado = true; };
  }, [form.numero_cotacao, cotacaoTravada]);

  const valorTotalItens = store.calcTotalGeral(form.itens);
  const totalTaxas = store.calcTotalTaxas(form.taxas, valorTotalItens, form.moeda);
  const valorTotalComTaxas = valorTotalItens + totalTaxas;
  const pago1 = parseFloat(form.valor_primeiro_pagamento) || 0;
  const pago2 = parseFloat(form.valor_segundo_pagamento) || 0;
  const pagoAdicional = store.somaPagamentosAdicionais(form.pagamentos_adicionais);
  const totalPago = pago1 + pago2 + pagoAdicional;
  const saldoTransf = store.saldoTransferencias(form.transferencias_pagamento);
  const totalQuitado = totalPago + saldoTransf;
  const percPaga = valorTotalComTaxas > 0 ? (totalQuitado / valorTotalComTaxas) * 100 : 0;

  /* Compra de equipamento — gate do CEO + gatilhos automáticos, só faz
     sentido conferir na criação (o "start" da compra) e quando a P.I. está
     vinculada a uma cotação. Ver decisoes-store.js › verificarGateCompra.
     06/10/2026 (issue #728): esta prévia roda enquanto a pessoa DIGITA o Nº
     ("951" passa por 9 e 95) — por isso é somenteLeitura (nunca cria nem
     reabre decisão) e espera a digitação parar. Quem cria/reabre a decisão
     do CEO é só o submit abaixo, com a cotação confirmada. */
  React.useEffect(() => {
    if (cotacaoTravada || !form.numero_cotacao || !window.DecisoesStore) { setGate(null); setCheckingGate(false); return; }
    let cancelado = false;
    setCheckingGate(true);
    const t = setTimeout(() => {
      window.DecisoesStore.verificarGateCompra(Number(form.numero_cotacao), { somenteLeitura: true })
        .then((r) => { if (!cancelado) setGate(r); })
        .catch(() => { if (!cancelado) setGate(null); })
        .finally(() => { if (!cancelado) setCheckingGate(false); });
    }, 500);
    return () => { cancelado = true; clearTimeout(t); };
  }, [form.numero_cotacao, cotacaoTravada]);

  const submit = async () => {
    if (!form.numero_pi.trim()) return window.toast?.('Informe o número da P.I.', 'warning');
    if (!cotacaoTravada && form.numero_cotacao && cotacaoInfo && cotacaoInfo.checking) {
      return window.toast?.('Aguarde a verificação do Nº da cotação terminar.', 'warning');
    }
    if (!cotacaoTravada && form.numero_cotacao && cotacaoInfo && cotacaoInfo.encontrada === false) {
      return window.toast?.(`Nenhuma cotação Nº ${form.numero_cotacao} encontrada — confira o número antes de continuar.`, 'warning');
    }
    if (!cotacaoTravada && form.numero_cotacao && window.DecisoesStore) {
      const r = await window.DecisoesStore.verificarGateCompra(Number(form.numero_cotacao));
      if (!r.ok) return window.toast?.(r.motivo, 'warning');
    }
    onSubmit(form);
  };

  return (
    <Card title={isEdit ? 'Editar P.I.' : 'Nova P.I.'}>
      <Tabs tabs={[
        { key: 'id', label: 'Identificação', icon: 'fileText' },
        { key: 'produtos', label: 'Produtos', icon: 'package' },
        { key: 'pagamento', label: 'Pagamento', icon: 'dollar' },
        { key: 'producao', label: 'Produção', icon: 'factory' },
      ]} active={tab} onChange={setTab}/>

      {tab === 'id' && (
        <div className="stack" style={{ gap: 14, marginTop: 14 }}>
          <div className="grid-3" style={{ gap: 12 }}>
            <PIField label="Número da P.I. *"><PIInput value={form.numero_pi} onChange={set('numero_pi')}/></PIField>
            <PIField label="Nº Cotação — só para equipamento (vazio = varejo/estoque)"><PIInput type="number" value={form.numero_cotacao} onChange={set('numero_cotacao')} disabled={cotacaoTravada}/></PIField>
            <PIField label="Data de abertura *"><PIInput type="date" value={form.data_abertura} onChange={set('data_abertura')}/></PIField>
            <PIField label="Status"><PISelect value={form.status} onChange={set('status')} options={PI_STATUS}/></PIField>
            <PIField label="Data de prontidão do pedido"><PIInput type="date" value={form.data_prontidao} onChange={set('data_prontidao')}/></PIField>
            <PIField label="Moeda"><PISelect value={form.moeda} onChange={set('moeda')} options={PI_MOEDAS}/></PIField>
            <PIField label="Vincular ao embarque" span={3}>
              <PIEmbarqueSelect embarques={embarques} aereos={aereos}
                value={window.EmbAereoCalc.codificarEscolha(form.embarque_id, form.embarque_aereo_id)}
                onChange={(v) => { const d = window.EmbAereoCalc.decodificarEscolha(v); setForm((f) => ({ ...f, embarque_id: d.maritimoId || '', embarque_aereo_id: d.aereoId || '' })); }}/>
            </PIField>
          </div>

          <div className="grid-2" style={{ gap: 12, border: '1px solid var(--border)', borderRadius: 6, padding: 12, background: 'var(--vp-gray-50)', marginTop: 10 }}>
            <PIField label="Fornecedor">
              <PIInput value={form.fornecedor} onChange={set('fornecedor')} placeholder="Razão social do fornecedor" list="dl-fornecedores-pi"/>
              <CadFornecedorDatalist id="dl-fornecedores-pi" categoria="Fornecedor"/>
            </PIField>
            <PIField label="Incoterms"><PISelect value={form.incoterms} onChange={set('incoterms')} options={PI_INCOTERMS}/></PIField>
            <PIField label="Data da solicitação de pagamento"><PIInput type="date" value={form.data_solicitacao_pagamento} onChange={set('data_solicitacao_pagamento')}/></PIField>
            <PIField label="Nº da requisição"><PIInput value={form.numero_requisicao} onChange={set('numero_requisicao')}/></PIField>
            <PIMultiText label="Nºs de série" values={form.numeros_serie} onChange={set('numeros_serie')} placeholder="Nº de série do equipamento"/>
            <PIMultiText label="Categorias" values={form.categorias} onChange={set('categorias')} placeholder="Categoria do equipamento"/>
          </div>

          {!cotacaoTravada && form.numero_cotacao && (
            <div style={{
              padding: '10px 14px', borderRadius: 6, fontSize: 12.5,
              background: cotacaoInfo?.checking ? 'var(--vp-gray-50)' : cotacaoInfo?.encontrada ? '#eafaf0' : '#fdecea',
              border: '1px solid ' + (cotacaoInfo?.checking ? 'var(--border)' : cotacaoInfo?.encontrada ? '#00aa00' : '#e04b3f'),
              color: cotacaoInfo?.checking ? 'var(--fg3)' : cotacaoInfo?.encontrada ? '#00701f' : '#a3261a',
            }}>
              {cotacaoInfo?.checking ? 'Verificando se essa cotação existe…'
               : cotacaoInfo?.encontrada
                 ? `✓ Cotação encontrada — ${cotacaoInfo.masterId}${cotacaoInfo.cliente ? ` · ${cotacaoInfo.cliente}` : ''}${cotacaoInfo.fornecedor ? ` · Fornecedor: ${cotacaoInfo.fornecedor}` : ''}`
                 : `✕ Nenhuma cotação Nº ${form.numero_cotacao} encontrada — confira o número antes de continuar.`}
            </div>
          )}

          {!cotacaoTravada && form.numero_cotacao && (
            <div style={{
              padding: '10px 14px', borderRadius: 6, fontSize: 12.5,
              background: checkingGate ? 'var(--vp-gray-50)' : gate?.ok ? '#eafaf0' : '#fff8e6',
              border: '1px solid ' + (checkingGate ? 'var(--border)' : gate?.ok ? '#00aa00' : '#FBB039'),
              color: checkingGate ? 'var(--fg3)' : gate?.ok ? '#00701f' : '#8a5a00',
            }}>
              {checkingGate ? 'Verificando aprovação do CEO e gatilhos de compra…'
               : gate?.ok ? '✓ Compra liberada — CEO aprovou e os gatilhos automáticos (contrato + sinal + aval) já fecharam.'
               : `○ ${gate?.motivo || 'Compra ainda não liberada.'}`}
            </div>
          )}
        </div>
      )}

      {tab === 'produtos' && (
        <div className="stack" style={{ gap: 14, marginTop: 14 }}>
          <PIItensSection itens={form.itens} onChange={set('itens')} moeda={form.moeda}/>
          <PITaxasSection taxas={form.taxas} onChange={set('taxas')} moeda={form.moeda} subtotalItens={valorTotalItens}/>
        </div>
      )}

      {tab === 'pagamento' && (
        <div className="stack" style={{ gap: 14, marginTop: 14 }}>
          <Card title="1º Pagamento">
            <div className="grid-3" style={{ gap: 10 }}>
              <PIField label="Data"><PIInput type="date" value={form.data_primeiro_pagamento} onChange={set('data_primeiro_pagamento')}/></PIField>
              <PIField label="Valor"><PIInput type="number" step="0.01" value={form.valor_primeiro_pagamento} onChange={set('valor_primeiro_pagamento')}/></PIField>
              <PIField label="Cotação USD (R$)"><PIInput type="number" step="0.0001" placeholder="5.1200" value={form.cotacao_dolar_primeiro_pagamento} onChange={set('cotacao_dolar_primeiro_pagamento')}/></PIField>
            </div>
          </Card>
          <Card title="2º Pagamento">
            <div className="grid-3" style={{ gap: 10 }}>
              <PIField label="Data"><PIInput type="date" value={form.data_segundo_pagamento} onChange={set('data_segundo_pagamento')}/></PIField>
              <PIField label="Valor"><PIInput type="number" step="0.01" value={form.valor_segundo_pagamento} onChange={set('valor_segundo_pagamento')}/></PIField>
              <PIField label="Cotação USD (R$)"><PIInput type="number" step="0.0001" placeholder="5.1200" value={form.cotacao_dolar_segundo_pagamento} onChange={set('cotacao_dolar_segundo_pagamento')}/></PIField>
            </div>
          </Card>
          <PIPagamentosAdicionais pagamentos={form.pagamentos_adicionais} onChange={set('pagamentos_adicionais')}/>
          <PITransferencias transferencias={form.transferencias_pagamento} onChange={set('transferencias_pagamento')} moeda={form.moeda}/>
          <div className="row sb" style={{ border: '1px solid var(--border)', borderRadius: 6, padding: 12 }}>
            <div className="small">
              <span className="muted">Total pago: </span><b>{store.fmtMoeda(totalPago, form.moeda)}</b>
              {saldoTransf !== 0 && <><span className="muted" style={{ margin: '0 8px' }}>·</span><span className="muted">Transferências: </span><b>{saldoTransf > 0 ? '+' : '−'}{store.fmtMoeda(Math.abs(saldoTransf), form.moeda)}</b></>}
              <span className="muted" style={{ margin: '0 8px' }}>·</span>
              <span className="muted">Total dos itens: </span><b>{store.fmtMoeda(valorTotalItens, form.moeda)}</b>
              {totalTaxas > 0 && <><span className="muted" style={{ margin: '0 8px' }}>·</span><span className="muted">Taxas: </span><b>{store.fmtMoeda(totalTaxas, form.moeda)}</b></>}
              <span className="muted" style={{ margin: '0 8px' }}>·</span>
              <span className="muted">Total da P.I.: </span><b>{store.fmtMoeda(valorTotalComTaxas, form.moeda)}</b>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="small muted">% paga</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: percPaga >= 100 ? 'var(--vp-success)' : percPaga > 0 ? 'var(--vp-warning-ink)' : undefined }}>{percPaga.toFixed(1)}%</div>
            </div>
          </div>
        </div>
      )}

      {tab === 'producao' && <div style={{ marginTop: 14 }}><PIProducaoSection value={form.producao} onChange={set('producao')} piId={initialData?.id}/></div>}

      <div style={{ marginTop: 16 }}>
        <label className="up-eyebrow muted">Observações gerais</label>
        <textarea className="input" rows={2} value={form.observacoes} onChange={(e) => set('observacoes')(e.target.value)}/>
      </div>

      <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
        <Button variant="ghost" onClick={onCancel}>Cancelar</Button>
        <Button variant="primary" onClick={submit} disabled={saving}>{saving ? 'Salvando…' : (isEdit ? 'Salvar alterações' : 'Salvar P.I.')}</Button>
      </div>
    </Card>
  );
}

/* ---------- Vincular embarque (modal rápido, fora do form) ---------- */
function PIModalVincularEmbarque({ pi, embarques, aereos, aereo, onClose, onSaved }) {
  const C = window.EmbAereoCalc;
  const [selected, setSelected] = React.useState(C.codificarEscolha(pi.embarque_id, aereo ? aereo.id : null));
  const [saving, setSaving] = React.useState(false);
  const salvar = async () => {
    setSaving(true);
    try { await window.PIStore.definirEmbarque(pi.id, C.decodificarEscolha(selected)); window.toast?.('Vínculo salvo.', 'success'); onSaved(); onClose(); }
    catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
    finally { setSaving(false); }
  };
  return (
    <Modal title={`Vincular P.I. ${pi.numero_pi} a Embarque`} onClose={onClose} width={480}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={salvar} disabled={saving}>{saving ? 'Salvando…' : 'Salvar vínculo'}</Button></>}>
      <div className="small muted" style={{ marginBottom: 8 }}>A P.I. é de uma modalidade só: marítima <b>ou</b> aérea. Escolher um embarque troca o vínculo anterior.</div>
      {pi.embarque_id && aereo && <div className="small" style={{ marginBottom: 8, color: 'var(--vp-danger, #b91c1c)' }}>⚠ Esta P.I. consta nos dois (marítimo e aéreo "{aereo.nome}"). Ao salvar, fica só o escolhido abaixo.</div>}
      <PIEmbarqueSelect value={selected} onChange={setSelected} embarques={embarques} aereos={aereos}/>
    </Modal>
  );
}

/* ---------- Página ---------- */
function PIPage() {
  console.log('🎯 PI PAGE LOADED - v13 - URL reflete Nova/Editar/Vincular');
  const [pis, setPis] = React.useState(null);
  const [embarques, setEmbarques] = React.useState([]);
  const [aereoPorPI, setAereoPorPI] = React.useState({});
  const [aereos, setAereos] = React.useState([]);
  const [search, setSearch] = React.useState('');
  const [filterStatus, setFilterStatus] = React.useState('Todos');
  const [saving, setSaving] = React.useState(false);
  const ord = window.useOrdenacao(); // 23/10 (pedido do usuário) — ordenação por coluna

  /* Formulário (Nova/Editar) e o modal de vincular embarque refletidos na URL:
     /gestao-importacao/pi-importacao              → lista
     /gestao-importacao/pi-importacao/novo         → nova P.I.
     /gestao-importacao/pi-importacao/<id>         → editar aquela P.I.
     /gestao-importacao/pi-importacao/<id>/vincular → modal de vínculo, sobre a lista */
  const [rotaId] = window.useRotaId('pi-importacao');
  const [sub] = window.useRotaItem('pi-importacao', rotaId);

  const reload = React.useCallback(() => {
    window.PIStore.listarTodas().then(setPis).catch(() => setPis([]));
    window.__VP_SB?.sb?.from('embarques_importacao').select('id, nome_embarque, referencia_embarque, awb_bl').order('created_at', { ascending: false }).then(({ data }) => setEmbarques(data || []));
    /* Vínculo aéreo mora em embarques_aereos_pi (não em pi_importacao.embarque_id): só leitura aqui. Falha vira aviso, não "sem vínculo". */
    if (window.EmbarquesAereoStore?.mapaPIparaEmbarque) {
      window.EmbarquesAereoStore.mapaPIparaEmbarque().then(setAereoPorPI)
        .catch((e) => window.toast?.('Não consegui ler os vínculos com embarque aéreo: ' + e.message, 'error'));
      window.EmbarquesAereoStore.listarEmbarquesParaVinculo().then(setAereos)
        .catch((e) => window.toast?.('Não consegui listar os embarques aéreos: ' + e.message, 'error'));
    }
  }, []);
  React.useEffect(() => {
    reload();
    /* Rede de segurança da P.I. automática: compra já liberada e ainda sem P.I. ganha o rascunho. */
    window.PIStore.sincronizarRascunhosAutomaticos().then((n) => {
      if (n > 0) { reload(); window.toast?.(`${n} P.I. automática(s) criada(s) a partir de compra liberada — confira e informe o número da P.I.`, 'success'); }
    });
  }, [reload]);

  const embarquesMap = React.useMemo(() => Object.fromEntries(embarques.map((e) => [e.id, e])), [embarques]);

  const showForm = rotaId === 'novo' || (!!rotaId && sub !== 'vincular');
  const editingBase = (pis && rotaId && rotaId !== 'novo' && sub !== 'vincular') ? (pis.find((p) => p.id === rotaId) || null) : null;
  const editing = editingBase ? { ...editingBase, embarque_aereo_id: (aereoPorPI[editingBase.id] || {}).id || '' } : null;
  const vincular = (pis && rotaId && sub === 'vincular') ? (pis.find((p) => p.id === rotaId) || null) : null;

  const abrirNova = () => { if (window.VpRouter) window.VpRouter.navigate('pi-importacao', 'novo'); };
  const abrirEditar = (pi) => { if (window.VpRouter) window.VpRouter.navigate('pi-importacao', pi.id); };
  const abrirVincular = (pi) => { if (window.VpRouter) window.VpRouter.navigate('pi-importacao', pi.id, 'vincular'); };
  const fecharModal = () => { if (window.VpRouter) window.VpRouter.navigate('pi-importacao', null); };

  const salvar = async (form) => {
    setSaving(true);
    try {
      const salvo = editing ? await window.PIStore.atualizar(editing.id, form) : await window.PIStore.criar(form);
      /* Vínculo aéreo mora em embarques_aereos_pi: grava (ou desfaz) depois da P.I. salva. */
      const tinhaAereo = editing && aereoPorPI[editing.id];
      if (form.embarque_aereo_id || tinhaAereo) await window.EmbarquesAereoStore.definirEmbarqueDaPI(salvo.id, form.embarque_aereo_id || null);
      window.toast?.(editing ? 'P.I. atualizada.' : 'P.I. criada.', 'success');
      fecharModal(); reload();
    } catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
    finally { setSaving(false); }
  };

  const excluir = async (pi) => {
    if (!window.confirm(`Excluir a P.I. ${pi.numero_pi}? Esta ação não pode ser desfeita.`)) return;
    try { await window.PIStore.remover(pi.id); window.toast?.('P.I. excluída.', 'success'); reload(); }
    catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
  };

  if (pis === null) return <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--fg3)', fontSize: 13 }}>Carregando…</div>;

  const filtered = pis.filter((pi) => {
    const s = search.toLowerCase();
    const embLabel = (embarqueLabel(embarquesMap[pi.embarque_id]) + ' ' + (aereoPorPI[pi.id] ? aereoPorPI[pi.id].nome : '')).toLowerCase();
    const masterId = pi.numero_cotacao != null ? window.MasterIdEngine.etapaId('cotacao', pi.numero_cotacao).toLowerCase() : '';
    const matchSearch = !s || (pi.numero_pi || '').toLowerCase().includes(s) || (pi.fornecedor || '').toLowerCase().includes(s) || embLabel.includes(s) || masterId.includes(s) || String(pi.numero_cotacao ?? '').includes(s);
    const matchStatus = filterStatus === 'Todos' || pi.status === filterStatus;
    return matchSearch && matchStatus;
  });
  const linhasOrdenadas = ord.aplicar(filtered, {
    numeroPi: (pi) => pi.numero_pi,
    numeroCotacao: (pi) => pi.numero_cotacao,
    fornecedor: (pi) => pi.fornecedor,
    abertura: (pi) => (pi.data_abertura ? new Date(pi.data_abertura).getTime() : null),
    status: (pi) => pi.status,
    producao: (pi) => (pi.producao || {}).status,
    valorTotal: (pi) => (pi.valor_total != null ? Number(pi.valor_total) : null),
    itens: (pi) => (pi.itens || []).length,
    percPaga: (pi) => (pi.valor_total ? (window.PIStore.calcValorQuitado(pi) / pi.valor_total) * 100 : 0),
    maritimo: (pi) => embarqueLabel(embarquesMap[pi.embarque_id]),
    aereoFormal: (pi) => (((aereoPorPI[pi.id] || {}).regime === 'formal') ? aereoPorPI[pi.id].nome : ''),
    aereoCourier: (pi) => (((aereoPorPI[pi.id] || {}).regime === 'courier') ? aereoPorPI[pi.id].nome : ''),
  });

  return (
    <div className="page fade-in">
      <div className="page-head">
        <div className="page-head__l">
          <div className="page-head__eyebrow"><span className="vp-rule"/>Importação · Gestão Importação</div>
          <h1 className="page-head__title">Proforma Invoices (P.I.)</h1>
          <p className="page-head__sub">Gerencie todas as P.I. e vincule-as aos embarques.</p>
        </div>
        <div className="page-head__r">
          <Button variant="primary" icon="plus" onClick={abrirNova}>Nova P.I.</Button>
        </div>
      </div>

      {showForm && (
        <div style={{ marginBottom: 20 }}>
          <PIForm embarques={embarques} aereos={aereos} initialData={editing} isEdit={!!editing} saving={saving}
            onSubmit={salvar} onCancel={fecharModal}/>
        </div>
      )}

      <div className="row gap-2" style={{ marginBottom: 14 }}>
        <input className="input" style={{ flex: 1 }} placeholder="Buscar por nº PI, nº/Master ID da cotação, fornecedor ou embarque…" value={search} onChange={(e) => setSearch(e.target.value)}/>
        <select className="input" style={{ width: 220 }} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
          <option value="Todos">Todos os status</option>
          {PI_STATUS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {/* Cabeçalho congelado: a tabela rola dentro da própria caixa e o <thead> fica preso no topo. */}
      <div className="table-wrap" style={{ maxHeight: 'calc(100vh - 290px)', overflowY: 'auto' }}>
        <table className="t">
          <thead><tr>
            {ord.th('numeroPi', 'Nº P.I.', { style: { position: 'sticky', top: 0, zIndex: 2 } })}
            {ord.th('numeroCotacao', 'Nº Cotação', { style: { position: 'sticky', top: 0, zIndex: 2 } })}
            {ord.th('fornecedor', 'Fornecedor', { style: { position: 'sticky', top: 0, zIndex: 2 } })}
            {ord.th('abertura', 'Abertura', { style: { position: 'sticky', top: 0, zIndex: 2 } })}
            {ord.th('status', 'Status', { style: { position: 'sticky', top: 0, zIndex: 2 } })}
            {ord.th('producao', 'Produção', { style: { position: 'sticky', top: 0, zIndex: 2 } })}
            {ord.th('valorTotal', 'Valor total', { style: { position: 'sticky', top: 0, zIndex: 2 } })}
            {ord.th('itens', 'Itens', { style: { position: 'sticky', top: 0, zIndex: 2 } })}
            {ord.th('percPaga', '% paga', { style: { position: 'sticky', top: 0, zIndex: 2 } })}
            {ord.th('maritimo', 'Marítimo', { style: { position: 'sticky', top: 0, zIndex: 2 } })}
            {ord.th('aereoFormal', 'Aéreo Formal', { style: { position: 'sticky', top: 0, zIndex: 2 } })}
            {ord.th('aereoCourier', 'Aéreo Courier', { style: { position: 'sticky', top: 0, zIndex: 2 } })}
            <th style={{ position: 'sticky', top: 0, zIndex: 2 }}></th>
          </tr></thead>
          <tbody>
            {filtered.length === 0 && (
              <tr><td colSpan={99} style={{ textAlign: 'center', padding: '48px 0', color: 'var(--fg3)', fontSize: 13 }}>Nenhuma P.I. encontrada.</td></tr>
            )}
            {linhasOrdenadas.map((pi) => {
              const embarque = embarquesMap[pi.embarque_id];
              const aereo = aereoPorPI[pi.id];
              const itens = pi.itens || [];
              const percPaga = pi.valor_total ? (window.PIStore.calcValorQuitado(pi) / pi.valor_total) * 100 : 0;
              const prod = pi.producao || {};
              return (
                <tr key={pi.id}>
                  <td className="mono">{pi.numero_pi}{window.PIStore.ehRascunhoAutomatico(pi) && <div><Badge variant="warning">Rascunho automático</Badge></div>}</td>
                  <td className="mono small">{pi.numero_cotacao != null ? window.MasterIdEngine.etapaId('cotacao', pi.numero_cotacao) : <span className="muted">—</span>}</td>
                  <td>{pi.fornecedor || '—'}</td>
                  <td>{fmtDate(pi.data_abertura)}</td>
                  <td><PIStatusSemaforo pi={pi} embarque={embarque}/></td>
                  <td>{prod.status ? <StatusBadge status={prod.status}/> : <span className="muted small">—</span>}</td>
                  <td className="cell-money">{pi.valor_total ? window.PIStore.fmtMoeda(pi.valor_total, pi.moeda) : '—'}</td>
                  <td>{itens.length}</td>
                  <td>{fmtNum(percPaga)}%</td>
                  <td>{embarque ? <span className="small">{embarqueLabel(embarque)}</span> : <span className="muted small">—</span>}</td>
                  <td>{aereo && aereo.regime === 'formal' ? <span className="small">✈ {aereo.nome}{embarque ? ' ⚠' : ''}</span> : <span className="muted small">—</span>}</td>
                  <td>{aereo && aereo.regime === 'courier' ? <span className="small">✈ {aereo.nome}{embarque ? ' ⚠' : ''}</span> : <span className="muted small">—</span>}</td>
                  <td>
                    <div className="row gap-1">
                      <Button variant="ghost" size="sm" icon="edit" title="Editar" onClick={() => abrirEditar(pi)}/>
                      <Button variant="ghost" size="sm" icon="link" title="Vincular embarque" onClick={() => abrirVincular(pi)}/>
                      <Button variant="ghost" size="sm" icon="trash" title="Excluir" onClick={() => excluir(pi)}/>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {vincular && <PIModalVincularEmbarque pi={vincular} embarques={embarques} aereos={aereos} aereo={aereoPorPI[vincular.id]} onClose={fecharModal} onSaved={reload}/>}
    </div>
  );
}

window.PIPage = PIPage;
