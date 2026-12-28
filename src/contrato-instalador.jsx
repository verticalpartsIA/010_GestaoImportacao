/* ============================================================
   contrato-instalador.jsx
   ContratoInstaladorPage — wizard + dashboard + send modal,
   tudo integrado e persistindo no Supabase vpprd.
   ============================================================ */
const { useState: _ciUS, useEffect: _ciUE, useMemo: _ciUM, useRef: _ciUR } = React;

/* ============================================================
   FORM FIELDS (compartilhados pelo wizard)
   ============================================================ */
function CIField({ label, value, onChange, placeholder, mask, error, hint, required, mono, width, type }) {
  const handle = (e) => {
    let v = e.target.value;
    if (mask && window.CI[mask]) v = window.CI[mask](v);
    onChange(v);
  };
  return (
    <div className={'ci-field' + (width ? ' ci-field--' + width : '')}>
      <label>{label}{required && <span className="ci-req">*</span>}</label>
      <input
        className={'ci-input' + (mono ? ' ci-input--mono' : '') + (error ? ' ci-input--error' : '')}
        type={type}
        value={value || ''}
        onChange={handle}
        placeholder={placeholder}
        inputMode={mask === 'maskMoeda' || mask === 'maskCNPJ' || mask === 'maskCPF' || mask === 'maskCEP' ? 'numeric' : undefined}
      />
      {error ? <span className="ci-field-err">{error}</span> : (hint ? <span className="ci-field-hint">{hint}</span> : null)}
    </div>
  );
}

function CIMoneyField({ label, value, onChange, error, hint, required, width }) {
  const handle = (e) => onChange(window.CI.maskMoeda(e.target.value));
  const num = window.CI.moedaParaNumero(value);
  return (
    <div className={'ci-field' + (width ? ' ci-field--' + width : '')}>
      <label>{label}{required && <span className="ci-req">*</span>}</label>
      <div className={'ci-input ci-input--prefix' + (error ? ' ci-input--error' : '')}>
        <span className="ci-input-prefix">R$</span>
        <input className="ci-input-bare ci-input--mono" value={value || ''} onChange={handle} placeholder="0,00" inputMode="numeric" />
      </div>
      {num > 0 && <span className="ci-field-extenso">{window.CI.valorExtenso(num)}</span>}
      {error ? <span className="ci-field-err">{error}</span> : (hint ? <span className="ci-field-hint">{hint}</span> : null)}
    </div>
  );
}

function CITextArea({ label, value, onChange, placeholder, rows, hint, error }) {
  return (
    <div className="ci-field ci-field--full">
      <label>{label}</label>
      <textarea className={'ci-input ci-textarea' + (error ? ' ci-input--error' : '')} rows={rows || 3} value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}></textarea>
      {error ? <span className="ci-field-err">{error}</span> : (hint ? <span className="ci-field-hint">{hint}</span> : null)}
    </div>
  );
}

function CISelect({ label, value, onChange, options, width }) {
  return (
    <div className={'ci-field' + (width ? ' ci-field--' + width : '')}>
      <label>{label}</label>
      <div className="ci-select-wrap">
        <select className="ci-input ci-select" value={value} onChange={(e) => onChange(e.target.value)}>
          {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <span className="ci-select-caret">▾</span>
      </div>
    </div>
  );
}

function CIRadioCards({ value, onChange, options, columns }) {
  return (
    <div className="ci-radio-cards" style={{ gridTemplateColumns: `repeat(${columns || options.length}, 1fr)` }}>
      {options.map(o => (
        <button key={o.id} type="button"
          className={'ci-radio-card' + (value === o.id ? ' ci-radio-card--on' : '')}
          onClick={() => onChange(o.id)}>
          <span className="ci-radio-card-dot"></span>
          <span className="ci-radio-card-label">{o.label}</span>
          {o.desc && <span className="ci-radio-card-desc">{o.desc}</span>}
        </button>
      ))}
    </div>
  );
}

function CISegmented({ value, onChange, options }) {
  return (
    <div className="ci-segmented">
      {options.map(o => (
        <button key={o.value} type="button"
          className={'ci-seg' + (value === o.value ? ' ci-seg--on' : '')}
          onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

function CICheckRow({ checked, onChange, label }) {
  return (
    <button type="button" className={'ci-check-row' + (checked ? ' ci-check-row--on' : '')} onClick={() => onChange(!checked)}>
      <span className="ci-check-box">{checked && <span className="ci-check-mark">✓</span>}</span>
      <span className="ci-check-label">{label}</span>
    </button>
  );
}

function CIStepper({ label, value, onChange, min, max }) {
  const v = parseInt(value, 10) || 0;
  const set = (n) => onChange(Math.max(min ?? 0, Math.min(max ?? 999, n)));
  return (
    <div className="ci-field ci-field--qty">
      <label>{label}</label>
      <div className="ci-stepper">
        <button type="button" onClick={() => set(v - 1)}>−</button>
        <input className="ci-input--mono" value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} inputMode="numeric" />
        <button type="button" onClick={() => set(v + 1)}>+</button>
      </div>
    </div>
  );
}

function CIStepHeader({ kicker, title, desc }) {
  return (
    <div className="ci-step-head">
      <span className="ci-step-kicker">{kicker}</span>
      <h2 className="ci-step-title">{title}</h2>
      {desc && <p className="ci-step-desc">{desc}</p>}
    </div>
  );
}

/* ============================================================
   WIZARD STEPS
   ============================================================ */
function CIStepModalidade({ s, set, setMany }) {
  return (
    <div className="ci-step">
      <CIStepHeader kicker="Passo 1 — Início" title="Modalidade do contrato" desc="Escolha o tipo de serviço. As cláusulas se adaptam automaticamente." />
      <CIDossieEntrada s={s} setMany={setMany} />
      <CIRadioCards value={s.modalidade} onChange={(v) => set('modalidade', v)} options={window.CI.MODALIDADES} columns={1} />
    </div>
  );
}

/* Aviso de homologação (achado "Melhoria" da auditoria de código):
   a seleção de parceiro instalador no Contrato Instalador não checava
   RHHomologacao — o alerta só existia rio abaixo, na liberação da
   Instalação (InstalacaoObraStore). Aqui é aviso, não bloqueio: uma
   contratação pode legitimamente começar antes da homologação estar
   completa, mas quem está criando o contrato precisa ver isso na hora,
   não só quando a obra já estiver pronta pra começar. */
function CIHomologacaoAviso({ cnpj }) {
  const [match, setMatch] = React.useState(null); // null | {found:false} | {found:true, nome, status}

  React.useEffect(() => {
    let vivo = true;
    if (!window.CI.isCNPJValid(cnpj) || !window.RHHomologacao) { setMatch(null); return; }
    const digits = window.CI.onlyDigits(cnpj);
    window.RHHomologacao.listarMontadores().then(async (lista) => {
      if (!vivo) return;
      const m = (lista || []).find((p) => window.CI.onlyDigits(p.cnpj || '') === digits);
      if (!m) { setMatch({ found: false }); return; }
      // statusGeralPorColaboradores lê parceiros_documentos_colaborador (schema
      // pós-migração 25/08) — statusGeral() antigo lia certificacoes (jsonb
      // obsoleto, ninguém mais grava nele desde a migração).
      const { status } = await window.RHHomologacao.statusGeralPorColaboradores(m.id);
      if (!vivo) return;
      setMatch({ found: true, nome: m.nome, status });
    }).catch(() => { if (vivo) setMatch(null); });
    return () => { vivo = false; };
  }, [cnpj]);

  if (!match) return null;
  if (!match.found) {
    return <div className="ci-cond-alert"><span className="ci-cond-dot"></span>Este CNPJ não está cadastrado em Homologação de Parceiros Instaladores — o contrato pode ser criado, mas a obra só libera com parceiro homologado.</div>;
  }
  if (match.status !== 'ok') {
    return <div className="ci-cond-alert"><span className="ci-cond-dot"></span>Parceiro "{match.nome}" encontrado em Homologação, mas o status está <b>{match.status}</b> — confira certificações antes de iniciar a obra.</div>;
  }
  return null;
}

/* Seletores do Jurídico (15/10): empresa instaladora e cliente da obra, em
   ordem alfabética. Só preenchem/guardam dados — o texto do contrato não muda. */
const _ciNorm = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const _ciOrdenar = (lista, chave) => [...lista].sort((a, b) => _ciNorm(chave(a)).localeCompare(_ciNorm(chave(b)), 'pt-BR'));

/* Lista suspensa de verdade: abre ao clicar/focar, mostra todas as opções
   (A–Z), filtra ao digitar e fecha ao escolher ou clicar fora. */
function CIComboLista({ value, onTexto, opcoes, onEscolher, placeholder, erro, carregando }) {
  const [aberto, setAberto] = React.useState(false);
  const [filtrar, setFiltrar] = React.useState(false);
  const ref = React.useRef(null);
  React.useEffect(() => {
    const fora = (e) => { if (ref.current && !ref.current.contains(e.target)) setAberto(false); };
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, []);
  const q = _ciNorm(value);
  const visiveis = filtrar && q ? opcoes.filter((o) => _ciNorm(o.label).includes(q)) : opcoes;
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <input className={'ci-input' + (erro ? ' ci-input--error' : '')} style={{ paddingRight: 30 }} value={value || ''} autoComplete="off"
        placeholder={placeholder}
        onFocus={() => { setFiltrar(false); setAberto(true); }}
        onClick={() => { setFiltrar(false); setAberto(true); }}
        onChange={(e) => { setFiltrar(true); setAberto(true); onTexto(e.target.value); }}
        onKeyDown={(e) => { if (e.key === 'Escape') setAberto(false); }} />
      <span onMouseDown={(e) => { e.preventDefault(); setFiltrar(false); setAberto((a) => !a); }}
        style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', cursor: 'pointer', color: 'var(--ci-fg3)' }}>▾</span>
      {aberto && (
        <div style={{ position: 'absolute', zIndex: 60, left: 0, right: 0, top: '100%', marginTop: 2, maxHeight: 260, overflowY: 'auto',
          background: '#fff', color: '#111', border: '1px solid var(--ci-line)', borderRadius: 3, boxShadow: '0 6px 18px rgba(0,0,0,.15)' }}>
          {carregando && <div style={{ padding: '9px 11px', fontSize: 13 }}>Carregando…</div>}
          {!carregando && visiveis.length === 0 && <div style={{ padding: '9px 11px', fontSize: 13, color: 'var(--ci-fg3)' }}>Nenhum cadastro encontrado — pode digitar um novo.</div>}
          {visiveis.map((o) => (
            <div key={o.id} onMouseDown={(e) => { e.preventDefault(); onEscolher(o); setAberto(false); }}
              style={{ padding: '8px 11px', fontSize: 13, cursor: 'pointer' }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#fff4d6'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = ''; }}>{o.label}</div>
          ))}
        </div>
      )}
    </div>
  );
}

/* Dados da empresa instaladora (cadastro) → campos da Contratada. O nº do logradouro é extraído do texto
   ("Rua X, 123 - sala 4" → rua "Rua X - sala 4", nº "123"); sem nº reconhecível o campo fica pro operador. */
function ciPatchContratada(p, nomeFallback) {
  const out = { c_razao: p.nome || nomeFallback || '' };
  if (p.cnpj) out.c_cnpj = window.CI.maskCNPJ ? window.CI.maskCNPJ(p.cnpj) : p.cnpj;
  if (p.endereco_logradouro) {
    const l = window.CIDossie ? window.CIDossie.splitLogradouro(p.endereco_logradouro) : { rua: p.endereco_logradouro, numero: '', complemento: '' };
    out.c_rua = l.complemento ? `${l.rua} - ${l.complemento}` : l.rua;
    if (l.numero) out.c_numero = l.numero;
  }
  if (p.endereco_bairro) out.c_bairro = p.endereco_bairro;
  if (p.endereco_cidade) out.c_cidade = p.endereco_cidade;
  if (p.endereco_estado) out.c_estado = String(p.endereco_estado).toUpperCase().slice(0, 2);
  if (p.endereco_cep) out.c_cep = window.CI.maskCEP ? window.CI.maskCEP(p.endereco_cep) : p.endereco_cep;
  return out;
}
/* Responsável legal = colaborador Proprietário/Sócio da empresa (o 1º, por ordem alfabética). Devolve só o que existe. */
async function ciBuscarResponsavel(empresaId) {
  try {
    const cols = await (window.RHHomologacao?.listarColaboradoresPorEmpresa?.(empresaId) || Promise.resolve([]));
    const resp = window.InstaladoresPlanilhaCalc.responsavelLegal(cols);
    if (!resp) return {};
    const out = {};
    if (resp.nome_completo) out.r_nome = resp.nome_completo;
    if (resp.cpf) out.r_cpf = window.CI.maskCPF ? window.CI.maskCPF(resp.cpf) : resp.cpf;
    if (resp.rg) out.r_rg = window.CI.maskRG ? window.CI.maskRG(resp.rg) : resp.rg;
    if (resp.nacionalidade) out.r_nacionalidade = resp.nacionalidade;
    if (resp.estado_civil) out.r_estadoCivil = resp.estado_civil;
    if (resp.profissao) out.r_profissao = resp.profissao;
    return out;
  } catch (_) { return {}; }
}

/* Passo 1: o nº do Dossiê (DOS-M013) já identifica equipamento, obra, cliente, instalador e o preço combinado. */
function CIDossieEntrada({ s, setMany }) {
  const [texto, setTexto] = _ciUS(s.dossieNumero || '');
  const [estado, setEstado] = _ciUS(null);   // null | {tipo:'ok'|'aviso'|'erro', msg, faltas?}
  const [buscando, setBuscando] = _ciUS(false);

  const puxar = async () => {
    const ids = window.CIDossie.extrairNumeros(texto);
    if (!ids.length) return;
    setBuscando(true); setEstado(null);
    try {
      const sb = window.__VP_SB?.sb;
      const { data: achados, error } = await sb.from('dossier_obra')
        .select('id, client_name, building_name, city, state, equip_type, parceiro_instalador_id, cliente_id, endereco_logradouro, endereco_numero, endereco_complemento, endereco_bairro, endereco_cep').in('id', ids);
      if (error) throw error;
      const { data: equipamentos } = await sb.from('equipamentos_obra').select('dossier_id, numero_serie, descricao, tipo').in('dossier_id', ids);
      const mapa = {}; (achados || []).forEach((d) => { mapa[d.id] = d; });
      const faltando = ids.filter((id) => !mapa[id]);
      if (faltando.length) { setEstado({ tipo: 'erro', msg: `Dossiê não encontrado: ${faltando.join(', ')}. Confira o número (ex.: DOS-M013).` }); setBuscando(false); return; }
      const dossies = ids.map((id) => mapa[id]);
      const acordos = {};
      for (const id of ids) { const a = await window.InstaladorAcordosStore?.obterAtivoPorDossier(id); if (a) acordos[id] = a; }
      const r = window.CIDossie.montarPatchVarios({ dossies, acordos, mask: window.CI.maskMoeda, equipamentos: equipamentos || [] });
      if (r.erro) { setEstado({ tipo: 'erro', msg: r.erro }); setBuscando(false); return; }
      const patch = r.patch;
      const parceiroId = (acordos[ids[0]] && acordos[ids[0]].parceiro_instalador_id) || dossies.map((d) => d.parceiro_instalador_id).find(Boolean)
        || ids.map((id) => acordos[id] && acordos[id].parceiro_instalador_id).find(Boolean);
      const parceiro = parceiroId ? await window.RHHomologacao?.obterMontador(parceiroId) : null;
      if (parceiro) {
        Object.assign(patch, ciPatchContratada(parceiro));
        Object.assign(patch, await ciBuscarResponsavel(parceiro.id));
      }
      setMany(patch);
      const faltas = [];
      if (!parceiro) faltas.push('empresa instaladora (os Dossiês não têm instalador — escolha no Passo 2)');
      if (!ids.every((id) => acordos[id])) faltas.push('preço combinado de ' + ids.filter((id) => !acordos[id]).join(', ') + ' (a Engenharia cadastra em Pagamentos a Instaladores › Preços combinados)');
      if (parceiro && !patch.r_nome) faltas.push('responsável legal (cadastre um colaborador Proprietário/Sócio na empresa)');
      (r.avisos || []).forEach((v) => faltas.push(v));
      const resumo = ids.length === 1 ? `${dossies[0].client_name} — ${dossies[0].building_name}` : `${ids.length} equipamentos (${ids.join(', ')}) — ${dossies[0].client_name}`;
      setEstado({ tipo: faltas.length ? 'aviso' : 'ok', msg: `Dossiê(s) carregado(s): ${resumo}.`, faltas });
    } catch (e) { setEstado({ tipo: 'erro', msg: 'Não foi possível ler os Dossiês: ' + (e.message || e) }); }
    setBuscando(false);
  };

  return (
    <div className="ci-field-group">
      <h3 className="ci-group-title">Número(s) do Dossiê</h3>
      <p className="ci-field-hint" style={{ marginBottom: 8 }}>Informe o Dossiê (ou vários, separados por vírgula — ex.: DOS-M013, DOS-M014, da mesma empresa instaladora) e o contrato já nasce com equipamento, obra, cliente, empresa instaladora, valor e parcelas. O que faltar aparece abaixo.</p>
      <div style={{ display: 'flex', gap: 8 }}>
        <input className="ci-input ci-input--mono" value={texto} placeholder="DOS-M013, DOS-M014"
          onChange={(e) => setTexto(e.target.value.toUpperCase())} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); puxar(); } }} />
        <button type="button" className="ci-btn ci-btn--dark" disabled={buscando || !texto.trim()} onClick={puxar}>{buscando ? 'Buscando…' : 'Puxar dados'}</button>
      </div>
      {estado && (
        <div className={estado.tipo === 'erro' ? 'ci-field-err' : 'ci-cond-alert'} style={{ marginTop: 8 }}>
          <div>{estado.tipo === 'ok' ? '✓ ' : ''}{estado.msg}</div>
          {estado.faltas && estado.faltas.length > 0 && <ul style={{ margin: '6px 0 0 18px' }}>{estado.faltas.map((f) => <li key={f}>Falta: {f}</li>)}</ul>}
        </div>
      )}
    </div>
  );
}

function CIRazaoSocialCombo({ s, set, errors }) {
  const [lista, setLista] = React.useState([]);
  React.useEffect(() => {
    let vivo = true;
    (window.RHHomologacao?.listarMontadores?.() || Promise.resolve([]))
      .then((l) => { if (vivo) setLista(_ciOrdenar(l || [], (p) => p.nome)); })
      .catch(() => {});
    return () => { vivo = false; };
  }, []);
  const preencher = (v) => {
    set('c_razao', v);
    const p = lista.find((x) => _ciNorm(x.nome) === _ciNorm(v));
    if (!p) return;
    Object.entries(ciPatchContratada(p, v)).forEach(([k, val]) => set(k, val));
    ciBuscarResponsavel(p.id).then((patch) => {
      Object.entries(patch).forEach(([k, val]) => {
        if (k === 'r_nacionalidade' ? s.r_nacionalidade === 'brasileiro(a)' : !(s[k] || '').trim()) set(k, val);
      });
    });
  };
  return (
    <div className="ci-field ci-field--full">
      <label>Razão social<span className="ci-req">*</span></label>
      <CIComboLista value={s.c_razao} onTexto={preencher} erro={!!errors.c_razao}
        opcoes={lista.map((p) => ({ id: p.id, label: p.nome }))} onEscolher={(o) => preencher(o.label)}
        placeholder="Clique para escolher a empresa instaladora ou digite uma nova" />
      {errors.c_razao ? <span className="ci-field-err">{errors.c_razao}</span> : <span className="ci-field-hint">Empresas de Cadastros › Instaladores. Ao escolher, CNPJ e endereço são preenchidos. Empresa nova? Basta digitar.</span>}
    </div>
  );
}

function CISeletorClienteObra({ s, set }) {
  const [lista, setLista] = React.useState(null);
  React.useEffect(() => {
    let vivo = true;
    (window.CadastrosClientesStore?.listarTodos?.() || Promise.resolve([]))
      .then((l) => {
        if (!vivo) return;
        const ok = (l || []).filter((c) => c.ativo !== false && (c.razao_social || c.nome_fantasia));
        setLista(_ciOrdenar(ok, (c) => c.razao_social || c.nome_fantasia));
      })
      .catch(() => { if (vivo) setLista([]); });
    return () => { vivo = false; };
  }, []);
  const novo = !!s.clienteObraNovo;
  return (
    <div className="ci-field-group">
      <h3 className="ci-group-title">Cliente da obra</h3>
      <p className="ci-field-hint" style={{ marginBottom: 8 }}>Para qual cliente o instalador vai montar o equipamento. Fica registrado no contrato (não altera o texto).</p>
      {!novo && (
        <div className="ci-field ci-field--full">
          <CIComboLista value={s.clienteObraNome} carregando={lista === null}
            onTexto={(v) => { set('clienteObraNome', v); set('clienteObraId', null); }}
            opcoes={(lista || []).map((c) => ({ id: c.id, label: c.razao_social || c.nome_fantasia }))}
            onEscolher={(o) => { set('clienteObraId', o.id); set('clienteObraNome', o.label); }}
            placeholder="Clique para escolher o cliente (A–Z)" />
        </div>
      )}
      <CICheckRow checked={novo} onChange={(v) => { set('clienteObraNovo', v); set('clienteObraId', null); set('clienteObraNome', ''); }} label="Cliente ainda não cadastrado (digitar o nome)" />
      {novo && <CIField label="Nome do cliente" width="full" value={s.clienteObraNome} onChange={(v) => set('clienteObraNome', v)} placeholder="Razão social do cliente da obra" hint="Depois cadastre o cliente em Cadastros › Clientes." />}
    </div>
  );
}

function CIStepPartes({ s, set, errors }) {
  return (
    <div className="ci-step">
      <CIStepHeader kicker="Passo 2 — Partes" title="Dados da Contratada" desc="A Contratante (Vertical Parts) já está fixada. Preencha os dados da empresa contratada." />
      <div className="ci-contratante-note">
        <span className="ci-cn-label">Contratante (fixo)</span>
        <strong>VERTICAL PARTS LTDA-ME</strong>
        <span className="ci-cn-meta">CNPJ 15.822.325/0001-27 · Guarulhos/SP · Rep. Diego Yutaka Maeno</span>
      </div>
      <div className="ci-field-group">
        <h3 className="ci-group-title">Empresa</h3>
        <div className="ci-grid">
          <CIRazaoSocialCombo s={s} set={set} errors={errors} />
          <CIField label="CNPJ" required mask="maskCNPJ" mono value={s.c_cnpj} onChange={(v) => set('c_cnpj', v)} placeholder="00.000.000/0000-00" error={errors.c_cnpj} />
        </div>
        <CIHomologacaoAviso cnpj={s.c_cnpj} />
        <div className="ci-grid">
          <CIField label="Logradouro (Rua/Av.)" required width="wide" value={s.c_rua} onChange={(v) => set('c_rua', v)} placeholder="Rua Exemplo" error={errors.c_rua} />
          <CIField label="Número" required width="narrow" value={s.c_numero} onChange={(v) => set('c_numero', v)} placeholder="123" error={errors.c_numero} />
        </div>
        <div className="ci-grid">
          <CIField label="Bairro" required value={s.c_bairro} onChange={(v) => set('c_bairro', v)} placeholder="Centro" error={errors.c_bairro} />
          <CIField label="Cidade" required value={s.c_cidade} onChange={(v) => set('c_cidade', v)} placeholder="São Paulo" error={errors.c_cidade} />
          <CIField label="UF" required width="narrow" value={s.c_estado} onChange={(v) => set('c_estado', v.toUpperCase().slice(0, 2))} placeholder="SP" error={errors.c_estado} />
          <CIField label="CEP" required mask="maskCEP" mono value={s.c_cep} onChange={(v) => set('c_cep', v)} placeholder="00000-000" error={errors.c_cep} />
        </div>
      </div>
      <div className="ci-field-group">
        <h3 className="ci-group-title">Responsável legal</h3>
        <div className="ci-grid">
          <CIField label="Nome completo" required width="full" value={s.r_nome} onChange={(v) => set('r_nome', v)} placeholder="Nome do responsável" error={errors.r_nome} />
        </div>
        <div className="ci-grid">
          <CIField label="Nacionalidade" required value={s.r_nacionalidade} onChange={(v) => set('r_nacionalidade', v)} placeholder="brasileiro(a)" error={errors.r_nacionalidade} />
          <CIField label="Estado civil" required value={s.r_estadoCivil} onChange={(v) => set('r_estadoCivil', v)} placeholder="casado(a)" error={errors.r_estadoCivil} />
          <CIField label="Profissão" required value={s.r_profissao} onChange={(v) => set('r_profissao', v)} placeholder="empresário(a)" error={errors.r_profissao} />
        </div>
        <div className="ci-grid">
          <CIField label="RG" required mask="maskRG" mono value={s.r_rg} onChange={(v) => set('r_rg', v)} placeholder="00.000.000-0" error={errors.r_rg} />
          <CIField label="CPF" required mask="maskCPF" mono value={s.r_cpf} onChange={(v) => set('r_cpf', v)} placeholder="000.000.000-00" error={errors.r_cpf} />
        </div>
        <CICheckRow checked={s.r_mesmoEndereco} onChange={(v) => set('r_mesmoEndereco', v)} label="Responsável reside no mesmo endereço da empresa" />
        {!s.r_mesmoEndereco && (
          <div className="ci-grid ci-grid--indent">
            <CIField label="Logradouro" required width="wide" value={s.r_rua} onChange={(v) => set('r_rua', v)} placeholder="Rua Exemplo" error={errors.r_rua} />
            <CIField label="Número" required width="narrow" value={s.r_numero} onChange={(v) => set('r_numero', v)} placeholder="123" error={errors.r_numero} />
            <CIField label="Bairro" required value={s.r_bairro} onChange={(v) => set('r_bairro', v)} placeholder="Centro" error={errors.r_bairro} />
            <CIField label="Cidade" required value={s.r_cidade} onChange={(v) => set('r_cidade', v)} placeholder="São Paulo" error={errors.r_cidade} />
            <CIField label="UF" required width="narrow" value={s.r_estado} onChange={(v) => set('r_estado', v.toUpperCase().slice(0, 2))} placeholder="SP" error={errors.r_estado} />
            <CIField label="CEP" required mask="maskCEP" mono value={s.r_cep} onChange={(v) => set('r_cep', v)} placeholder="00000-000" error={errors.r_cep} />
          </div>
        )}
      </div>
    </div>
  );
}

/* Master ID (Fase 2) — puxa uma Proposta já com Master ID (vinda da
   Precificação) e permite marcar QUAIS ativos (elevadores individuais)
   este contrato de instalação cobre — ex.: Instalador X monta os ativos
   1 e 2, Instalador Y monta o ativo 3, na mesma obra. Some silenciosamente
   se ainda não houver nenhuma Proposta com Master ID. */
function CISeletorProposta({ propostaId, ativosIndices, onSelecionarProposta, onLimparProposta, onToggleAtivo }) {
  const [propostas, setPropostas] = _ciUS(null);

  _ciUE(() => {
    window.__VP_SB?.sb.from('propostas')
      .select('id, numero_documento, numero_cotacao, master_id, titulo, data_json')
      .not('master_id', 'is', null)
      .order('criado_em', { ascending: false }).limit(200)
      .then(({ data }) => setPropostas(data || []));
  }, []);

  if (!propostas || !propostas.length) return null;
  const selecionada = propostas.find((p) => p.id === propostaId);
  /* Equipamento ocultado na Proposta não é vendido, logo não é instalado (visão comercial). */
  const djSel = selecionada && selecionada.data_json;
  const ativos = (djSel && (window.PropostaOpcoes ? window.PropostaOpcoes.projetar(djSel, 'elevador') : djSel).ativos) || [];

  return (
    <div className="ci-field-group">
      <h3 className="ci-group-title">Herdar de uma Proposta (Master ID)</h3>
      <CISelect label="Proposta" value={propostaId || ''}
        onChange={(id) => {
          /* "— selecione —" desvincula (antes não fazia nada, e não dava
             pra voltar a contrato avulso depois de escolher uma Proposta). */
          if (!id) { onLimparProposta(); return; }
          const p = propostas.find((x) => x.id === id); if (p) onSelecionarProposta(p);
        }}
        options={[{ value: '', label: '— selecione uma proposta —' }, ...propostas.map((p) => ({ value: p.id, label: `${p.master_id} · ${p.numero_documento} · ${p.titulo || ''}` }))]}
        width="full"/>
      {ativos.length > 0 && (
        <div style={{ marginTop: 10 }}>
          <div className="ci-group-title" style={{ fontSize: 12 }}>Ativos cobertos por este contrato</div>
          {ativos.map((a) => (
            <CICheckRow key={a.indice} checked={(ativosIndices || []).includes(a.indice)}
              onChange={() => onToggleAtivo(a.indice)}
              label={`${a.codigo || a.identificador} — ${a.identificador}${a.modelo ? ' · ' + a.modelo : ''}`}/>
          ))}
        </div>
      )}
    </div>
  );
}

/* Vínculo real com dossier_obra (Trilha B, 01/09) — sem isso, as parcelas
   do contrato não têm como saber qual checklist observar pra liberar
   pagamento automaticamente. Busca simples por cliente/obra/id; múltiplos
   dossiês cobertos pelo mesmo contrato (ex.: instalador monta 2 elevadores
   da mesma obra sob um único contrato). */
function CISeletorObras({ dossierIds, onToggle }) {
  const [busca, setBusca] = _ciUS('');
  const [resultados, setResultados] = _ciUS([]);
  const [selecionados, setSelecionados] = _ciUS([]);

  _ciUE(() => {
    if (!dossierIds || !dossierIds.length) { setSelecionados([]); return; }
    window.__VP_SB?.sb.from('dossier_obra').select('id, client_name, building_name').in('id', dossierIds)
      .then(({ data }) => setSelecionados(data || []));
  }, [JSON.stringify(dossierIds || [])]);

  _ciUE(() => {
    /* Tira caracteres que quebram a sintaxe do filtro .or() do PostgREST
       (vírgula, parênteses, %, *) — digitar "Silva, Jose" dava erro mudo. */
    const q = busca.replace(/[,()%*\\]/g, ' ').trim();
    if (q.length < 2) { setResultados([]); return; }
    const t = setTimeout(() => {
      window.__VP_SB?.sb.from('dossier_obra').select('id, client_name, building_name')
        .or(`client_name.ilike.%${q}%,building_name.ilike.%${q}%,id.ilike.%${q}%`)
        .limit(15).then(({ data }) => setResultados(data || []));
    }, 300);
    return () => clearTimeout(t);
  }, [busca]);

  return (
    <div className="ci-field-group">
      <h3 className="ci-group-title">Obra / Dossiê vinculado</h3>
      <p className="ci-field-hint" style={{ marginBottom: 8 }}>
        Vincule o(s) dossiê(s)/equipamento(s) reais cobertos por este contrato — é o que libera as parcelas automaticamente conforme a instalação avança.
      </p>
      {selecionados.length > 0 && (
        <div style={{ marginBottom: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {selecionados.map((d) => (
            <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f0f8f0', border: '1px solid #cce6cc', borderRadius: 6, padding: '6px 10px', fontSize: 13 }}>
              <span>✓ {d.id} — {d.building_name || d.client_name}</span>
              <button type="button" className="ci-btn ci-btn--ghost" onClick={() => onToggle(d.id)}>remover</button>
            </div>
          ))}
        </div>
      )}
      <input className="ci-input" placeholder="Buscar por cliente, obra ou nº do dossiê (DOS-...)" value={busca} onChange={(e) => setBusca(e.target.value)} />
      {resultados.length > 0 && (
        <div style={{ marginTop: 6, border: '1px solid #ddd', borderRadius: 6 }}>
          {resultados.map((d) => (
            <div key={d.id} style={{ padding: 8, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', fontSize: 13 }}
              onClick={() => { onToggle(d.id); setBusca(''); setResultados([]); }}>
              <span>{d.id} — {d.building_name || d.client_name}</span>
              {(dossierIds || []).includes(d.id) && <span>✓</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* Equipamentos cobertos + Nº do contrato (29/09). O Nº nasce assim que há ao
   menos um equipamento (ativo da Proposta marcado, ou nº de série/projeto
   digitado) e fica FIXO depois — trocar equipamentos não muda o número.
   Com Proposta: VPNI-<Nº da cotação>. Sem Proposta: VPNI-<1º nº informado>.
   Já existindo contrato com a mesma base (ex.: 2 montadores na mesma obra),
   o novo ganha -2, -3… */
function CIEquipamentosNumero({ s, set, errors }) {
  const [texto, setTexto] = _ciUS('');
  const [conflitos, setConflitos] = _ciUS([]);
  const lista = window.CI.equipamentosDoContrato(s);
  const base = window.CI.numeroBaseContrato(s);

  _ciUE(() => {
    let vivo = true;
    if (s.numeroContrato || !base) return;
    window.CIStore.reservarNumero(base).then((n) => {
      if (!vivo || !n) return;
      set('numeroContratoBase', base);
      set('numeroContrato', n);
    });
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, s.numeroContrato]);

  /* Elevador já preso a outro instalador: o rascunho salva, mas o banco recusa o envio. */
  const [ocupados, setOcupados] = _ciUS([]);
  _ciUE(() => {
    let vivo = true;
    if (!lista.length || !window.CIStore.conflitosSerie) { setOcupados([]); return undefined; }
    window.CIStore.conflitosSerie(s).then((r) => { if (vivo) setOcupados(r); }).catch(() => {});
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(lista), s.modalidade, s.c_cnpj, s.c_razao]);

  /* Aviso (não bloqueia): ativo já coberto por outro contrato da mesma Proposta. */
  _ciUE(() => {
    let vivo = true;
    setConflitos([]);
    const sb = window.__VP_SB && window.__VP_SB.sb;
    if (!sb || !s.propostaId || !(s.ativosIndices || []).length) return;
    sb.from('contratos_instalador').select('numero_documento, ativos_indices, status').eq('proposta_id', s.propostaId)
      .then(({ data }) => {
        if (!vivo) return;
        setConflitos((data || []).filter((c) => c.status !== 'recusado' && c.status !== 'expirado'
          && (c.ativos_indices || []).some((i) => (s.ativosIndices || []).includes(i))).map((c) => c.numero_documento));
      });
    return () => { vivo = false; };
  }, [s.propostaId, JSON.stringify(s.ativosIndices || [])]);

  const adicionar = () => {
    const novos = texto.split(/[,;\n]/).map((v) => v.trim().toUpperCase()).filter(Boolean);
    if (!novos.length) return;
    const atual = s.equipamentosManuais || [];
    set('equipamentosManuais', [...atual, ...novos.filter((v, i) => !atual.includes(v) && novos.indexOf(v) === i)]);
    setTexto('');
  };
  const remover = (v) => set('equipamentosManuais', (s.equipamentosManuais || []).filter((x) => x !== v));

  return (
    <div className="ci-field-group">
      <h3 className="ci-group-title">Equipamentos cobertos por este contrato *</h3>
      <p className="ci-field-hint" style={{ marginBottom: 8 }}>
        {s.propostaId
          ? 'Marque os ativos da Proposta acima e/ou digite nº de série. Cada montador tem o seu contrato, com os equipamentos que ele vai montar — o número do contrato nasce daqui.'
          : 'Sem Proposta: informe o nº do projeto ou o nº de série de cada equipamento (separe por vírgula). O número do contrato nasce do 1º informado.'}
      </p>
      {lista.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
          {lista.map((v) => {
            const manual = (s.equipamentosManuais || []).includes(v);
            return (
              <span key={v} className="ci-cond-pill ci-cond-pill--info" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {v}{manual && <button type="button" className="ci-btn ci-btn--ghost" style={{ padding: '0 4px' }} onClick={() => remover(v)} title="Remover">✕</button>}
              </span>
            );
          })}
        </div>
      )}
      <div style={{ display: 'flex', gap: 8 }}>
        <input className={'ci-input' + (errors.equipamentos ? ' ci-input--error' : '')} value={texto} placeholder="Nº do projeto ou nº de série (Enter para adicionar)"
          onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); adicionar(); } }} />
        <button type="button" className="ci-btn ci-btn--dark" onClick={adicionar}>Adicionar</button>
      </div>
      {errors.equipamentos && <span className="ci-field-err">{errors.equipamentos}</span>}
      <div className="ci-contratante-note" style={{ marginTop: 10 }}>
        <span className="ci-cn-label">Nº do contrato</span>
        <strong>{s.numeroContrato || (base ? 'gerando…' : 'nasce quando você informar os equipamentos')}</strong>
        {s.numeroContrato && <span className="ci-cn-meta">Fixo — trocar os equipamentos depois não muda o número.</span>}
      </div>
      {ocupados.length > 0 && (
        <div className="ci-cond-alert" role="alert"><span className="ci-cond-dot"></span><span><b>Este contrato não poderá ser enviado.</b> {ocupados.map((o) => 'Nº de série ' + o.chave + ' já está com ' + (o.instalador || 'outro instalador') + ' no contrato ' + o.numero_documento).join('; ')}. Encerre aquele contrato (distrato, rescisão ou anulação) antes. O rascunho pode ser salvo.</span></div>
      )}
      {conflitos.length > 0 && (
        <div className="ci-cond-alert"><span className="ci-cond-dot"></span>Atenção: algum(ns) destes ativos já consta(m) em outro contrato desta Proposta ({conflitos.join(', ')}). Confirme que não é uma contratação em duplicidade.</div>
      )}
    </div>
  );
}

function CIStepObjeto({ s, set, errors }) {
  errors = errors || {};
  const isElevador = s.equipamento === 'elevador';
  const remocao = window.CI.isRemocao(s);
  const especial = window.CI.isCargaEspecial(s);

  const aplicarProposta = (p) => {
    set('masterId', p.master_id); set('propostaId', p.id); set('ativosIndices', []);
    set('numeroContrato', null); set('numeroContratoBase', null);  // número nasce de novo a partir da cotação
    /* Nº da cotação (alimenta EventosFluxo/Aval Financeiro no createDraft —
       antes nunca era preenchido). Cai pro parse do Master ID se a coluna
       vier vazia. */
    set('numeroCotacao', p.numero_cotacao ?? window.MasterIdEngine?.parseNumeroCotacao?.(p.master_id) ?? null);
    /* Snapshot dos ativos (com custoInstalacaoMaoDeObraRs por equipamento) —
       usado no Passo 5 pra sugerir o Valor total (Fase 3b da granularidade). */
    set('ativosSnapshot', (p.data_json && (window.PropostaOpcoes ? window.PropostaOpcoes.projetar(p.data_json, 'elevador') : p.data_json).ativos) || []);
    const valores = p.data_json?.elevador?.valores;
    if (valores?.quantidade) set('quantidade', Number(valores.quantidade) || s.quantidade);
  };
  const limparProposta = () => {
    set('masterId', null); set('propostaId', null); set('ativosIndices', []); set('ativosSnapshot', []); set('numeroCotacao', null);
    set('numeroContrato', null); set('numeroContratoBase', null);
  };
  const toggleAtivo = (indice) => {
    const atual = s.ativosIndices || [];
    set('ativosIndices', atual.includes(indice) ? atual.filter((i) => i !== indice) : [...atual, indice]);
  };
  const toggleDossier = (dossierId) => {
    const atual = s.dossierIds || [];
    set('dossierIds', atual.includes(dossierId) ? atual.filter((i) => i !== dossierId) : [...atual, dossierId]);
  };

  return (
    <div className="ci-step">
      <CIStepHeader kicker="Passo 3 — Objeto" title="Objeto do contrato" desc="Defina o equipamento e o escopo. Os campos mudam conforme o tipo selecionado." />
      <CISeletorObras dossierIds={s.dossierIds} onToggle={toggleDossier} />
      <CISeletorProposta propostaId={s.propostaId} ativosIndices={s.ativosIndices} onSelecionarProposta={aplicarProposta} onLimparProposta={limparProposta} onToggleAtivo={toggleAtivo}/>
      {!s.propostaId && (
        <div className="ci-cond-alert"><span className="ci-cond-dot"></span>Contrato avulso (sem Proposta vinculada): o envio continua exigindo o aval da Juliana (WhatsApp ou Central de Decisões), e o vínculo automático de respostas por e-mail só funciona quando o instalador responde ao próprio e-mail enviado (sem Nº de Cotação não há vínculo por assunto). Se possível, selecione a Proposta de origem acima antes de continuar.</div>
      )}
      <CIEquipamentosNumero s={s} set={set} errors={errors} />
      <CISeletorClienteObra s={s} set={set} />
      <div className="ci-field-group">
        <h3 className="ci-group-title">Equipamento</h3>
        <CIRadioCards value={s.equipamento} onChange={(v) => set('equipamento', v)} options={window.CI.EQUIPAMENTOS} columns={3} />
        <div className="ci-grid" style={{ marginTop: 16 }}>
          <CIStepper label="Quantidade" value={s.quantidade} onChange={(v) => set('quantidade', v)} min={1} max={99} />
          <div className="ci-field ci-field--fixed-brand">
            <label>Marca</label>
            <div className="ci-brand-lock"><span>Vertical Parts</span><span className="ci-lock-ico">🔒</span></div>
          </div>
        </div>
      </div>
      {isElevador && (
        <div className="ci-field-group ci-field-group--cond">
          <h3 className="ci-group-title">Especificações do elevador</h3>
          <div className="ci-grid">
            <CISelect label="Tipo de elevador" value={s.tipoElevador} onChange={(v) => set('tipoElevador', v)} options={window.CI.TIPOS_ELEVADOR.map(t => ({ value: t.id, label: t.label }))} />
            <CISelect label="Quantidade de paradas" value={s.paradas} onChange={(v) => set('paradas', v)} options={window.CI.PARADAS_OPCOES.map(p => ({ value: p, label: p }))} />
            {s.paradas === 'Personalizado' && <CIField label="Paradas (qtd.)" required width="narrow" mono value={s.paradasCustom} onChange={(v) => set('paradasCustom', v.replace(/\D/g, ''))} placeholder="30" error={errors.paradasCustom} />}
          </div>
          <div className="ci-grid">
            <CIField label="Capacidade de carga (kg)" mono value={s.capacidadeCarga} onChange={(v) => set('capacidadeCarga', v.replace(/[^\d.,]/g, ''))} placeholder="1000" hint="Acima de 1.000 kg ativa a cláusula de equipamento especial." />
          </div>
          <CICheckRow checked={s.cargaEspecial} onChange={(v) => set('cargaEspecial', v)} label="Marcar como carga especial (içamento / reforço NR-12 e NR-18)" />
          {especial && <div className="ci-cond-alert"><span className="ci-cond-dot"></span>Cláusula de Equipamento Especial será inserida.</div>}
        </div>
      )}
      {remocao && (
        <div className="ci-field-group ci-field-group--cond">
          <h3 className="ci-group-title">{s.modalidade === 'remocao_adequacao' ? 'Nova instalação' : 'Destino da remoção'}</h3>
          <CIField label={s.modalidade === 'remocao_adequacao' ? 'Local da nova instalação' : 'Destino do equipamento removido'} required width="full" value={s.destino} onChange={(v) => set('destino', v)} placeholder="Endereço / destino" error={errors.destino} />
        </div>
      )}
      <div className="ci-field-group">
        <h3 className="ci-group-title">Escopo</h3>
        <CITextArea label={window.CI.fasesDoContrato(s).length ? 'Descrição dos serviços (opcional — há fases marcadas)' : 'Descrição dos serviços *'} value={s.descricaoServicos} onChange={(v) => set('descricaoServicos', v)} rows={3} placeholder="Detalhe os serviços (montagem, alinhamento, testes, etc.)" error={errors.descricaoServicos} />
        {s.equipamento === 'elevador' && !remocao && (
          <div className="ci-field-group ci-field-group--cond">
            <h3 className="ci-group-title">Fases da montagem (opcional)</h3>
            <div className="ci-hint" style={{ marginBottom: 6 }}>As fases marcadas entram na cláusula 1.2, somadas à descrição acima. O texto de cada fase pode ser editado. Esta opção só existe para elevador.</div>
            {window.CI.FASES_MONTAGEM.map(f => {
              const on = !!(s.fasesAtivas || {})[f.id];
              const txt = (s.fasesTexto || {})[f.id];
              const padrao = f.texto.replace(/\{andares\}/g, window.CI.andaresDe(s));
              return (
                <div key={f.id}>
                  <CICheckRow checked={on} onChange={(v) => set('fasesAtivas', { ...(s.fasesAtivas || {}), [f.id]: v })} label={f.label} />
                  {on && <CITextArea label="" value={txt != null ? txt : padrao} onChange={(v) => set('fasesTexto', { ...(s.fasesTexto || {}), [f.id]: v })} rows={3} />}
                </div>
              );
            })}
          </div>
        )}
        <CITextArea label="Local do serviço *" value={s.localServico} onChange={(v) => set('localServico', v)} rows={2} placeholder="Endereço completo de onde será realizado o serviço" hint="Endereço da obra onde o serviço acontece." error={errors.localServico} />
        <div className="ci-field-group ci-field-group--cond">
          <h3 className="ci-group-title">Prazo e cronograma (opcional)</h3>
          {(() => {
            const c = s.cronograma || { ativo: false, prazoDias: '', criterio: '', marcos: {} };
            const setC = (patch) => set('cronograma', { ...c, ...patch });
            const alerta = window.CI.alertaCronograma(s);
            return (
              <>
                <CICheckRow checked={!!c.ativo} onChange={(v) => setC({ ativo: v })} label="Incluir a cláusula de prazo e cronograma de evolução da obra" />
                {c.ativo && (
                  <>
                    <div className="ci-grid">
                      <CIField label="Prazo total de execução (dias)" required width="narrow" mono value={c.prazoDias} onChange={(v) => setC({ prazoDias: v.replace(/\D/g, '') })} placeholder="25" error={errors.prazoDias} />
                      <CISelect label="Contagem do prazo (a validar com o Jurídico)" value={c.criterio || ''} onChange={(v) => setC({ criterio: v })}
                        options={[{ value: '', label: 'Não especificar' }, { value: 'corridos', label: 'Dias corridos' }, { value: 'uteis', label: 'Dias úteis' }]} />
                    </div>
                    <div className="ci-field-hint" style={{ margin: '6px 0' }}>Marque só os marcos que valem para este contrato; cada um tem a sua data.</div>
                    {window.CI.MARCOS_CRONOGRAMA.map((m) => {
                      const mm = (c.marcos || {})[m.id] || { on: false, data: '' };
                      const setM = (patch) => setC({ marcos: { ...(c.marcos || {}), [m.id]: { ...mm, ...patch } } });
                      return (
                        <div key={m.id} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                          <CICheckRow checked={!!mm.on} onChange={(v) => setM({ on: v })} label={m.label} />
                          {mm.on && <CIField label="" type="date" width="narrow" value={mm.data || ''} onChange={(v) => setM({ data: v })} />}
                        </div>
                      );
                    })}
                    {errors.cronograma && <span className="ci-field-err">{errors.cronograma}</span>}
                    {alerta && <div className="ci-cond-alert"><span className="ci-cond-dot"></span>{alerta}</div>}
                  </>
                )}
              </>
            );
          })()}
        </div>
      </div>
    </div>
  );
}

function CIStepLogistica({ s, set, errors }) {
  errors = errors || {};
  const longa = window.CI.isLongaDistancia(s);
  const km = parseFloat(String(s.distancia).replace(',', '.')) || 0;
  /* Distância automática (15/10/2026): da sede (Guarulhos) até o centro da cidade da obra, por estrada. Só roda enquanto o
     campo está vazio ou foi preenchido pelo próprio cálculo; se o operador digitar um valor, passa a valer o dele. */
  const [calc, setCalc] = _ciUS(null);   // { estado: 'calculando'|'ok'|'erro', fonte?, msg? }
  const [tick, setTick] = _ciUS(0);
  const cid = (s.obraCidade || '').trim();
  const uf = (s.obraEstado || '').trim();
  _ciUE(() => {
    if (!cid || uf.length !== 2 || !window.DistanciaObra) return;
    if (s.distancia && s.distanciaAuto !== true) return;   // valor manual: não mexe
    let vivo = true;
    setCalc({ estado: 'calculando' });
    const t = setTimeout(async () => {
      try {
        const r = await window.DistanciaObra.calcular({ cidade: cid, uf });
        if (!vivo) return;
        set('distancia', window.DistanciaObra.formatarKm(r.km));
        set('distanciaAuto', true);
        setCalc({ estado: 'ok', fonte: r.fonte });
      } catch (e) { if (vivo) setCalc({ estado: 'erro', msg: e.message || 'Não foi possível calcular.' }); }
    }, 700);
    return () => { vivo = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cid, uf, tick]);
  const perto = km >= 85 && km <= 115;
  return (
    <div className="ci-step">
      <CIStepHeader kicker="Passo 4 — Logística" title="Logística e local" desc="Localização da obra e distância de Guarulhos/SP. A partir de 100 km uma cláusula de deslocamento é inserida." />
      <div className="ci-field-group">
        <div className="ci-grid">
          <CIField label="Cidade da obra" required={longa} value={s.obraCidade} onChange={(v) => set('obraCidade', v)} placeholder="Campinas" error={errors.obraCidade} />
          <CIField label="UF" required={longa} width="narrow" value={s.obraEstado} onChange={(v) => set('obraEstado', v.toUpperCase().slice(0, 2))} placeholder="SP" error={errors.obraEstado} />
          <CIField label="Distância de Guarulhos/SP (km)" mono value={s.distancia} onChange={(v) => { set('distancia', v.replace(/[^\d.,]/g, '')); set('distanciaAuto', false); }} placeholder={calc && calc.estado === 'calculando' ? 'calculando…' : '0'}
            hint={s.distanciaAuto === true && calc && calc.estado === 'ok'
              ? (calc.fonte === 'rota' ? `Calculada pela estrada, da sede (Rua Armandina Braga de Almeida, 383, Guarulhos) até o centro de ${cid}/${uf}. Pode editar.` : 'Estimativa em linha reta × 1,3 (a rota por estrada não respondeu). Pode editar.')
              : '≥ 100 km ativa a cláusula de logística.'} />
        </div>
        {calc && calc.estado === 'erro' && <div className="ci-field-err" style={{ marginTop: 6 }}>{calc.msg} Digite a distância manualmente.</div>}
        {s.distanciaAuto !== true && cid && uf.length === 2 && (
          <div style={{ marginTop: 6 }}><button type="button" className="ci-btn ci-btn--ghost" onClick={() => { set('distanciaAuto', true); setTick((n) => n + 1); }}>↻ Calcular automaticamente (sede → {cid}/{uf})</button></div>
        )}
        {perto && s.distanciaAuto === true && <div className="ci-cond-alert"><span className="ci-cond-dot"></span>A distância está perto do limite de 100 km (medida até o centro da cidade). Se a obra fica longe do centro, confira e ajuste o valor.</div>}
        <div className={'ci-distance-gauge' + (longa ? ' ci-distance-gauge--on' : '')}>
          <div className="ci-dg-track"><div className="ci-dg-fill" style={{ width: Math.min(100, (km / 200) * 100) + '%' }}></div><div className="ci-dg-mark" style={{ left: '50%' }}><span>100 km</span></div></div>
          <div className="ci-dg-status">{longa ? `${km} km — cláusula de logística ativada` : (km > 0 ? `${km} km — dentro do raio padrão` : 'Informe a distância')}</div>
        </div>
      </div>
      {longa && (
        <div className="ci-field-group ci-field-group--cond">
          <h3 className="ci-group-title">Cláusula de logística e deslocamento</h3>
          <p className="ci-hint" style={{ margin: 0 }}>Texto padrão definido pelo Jurídico: a logística e o deslocamento ficam por conta da CONTRATADA e já estão incluídos no preço ajustado. Não há nada a escolher aqui.</p>
        </div>
      )}
    </div>
  );
}

/* Pré-preenche banco/agência/conta/PIX a partir do cadastro da empresa
   (Cadastros → Empresas Instaladoras / RH Operacional → Homologação —
   mesma tabela parceiros_instaladores) pelo CNPJ já digitado no Passo 2.
   Só preenche se os 4 campos ainda estiverem vazios — nunca sobrescreve o
   que o usuário já digitou nesse contrato (reabrir rascunho, editar,
   corrigir dado desatualizado do cadastro etc.). Sem dado bancário
   cadastrado na empresa, some silenciosamente — comportamento de hoje
   (digitar na mão) continua igual. */
function CIBancoPrefill({ cnpj, s, set }) {
  const [status, setStatus] = _ciUS(null); // null | 'found'

  _ciUE(() => {
    let vivo = true;
    if (!window.CI.isCNPJValid(cnpj) || !window.RHHomologacao) return;
    if (s.banco || s.agencia || s.conta || s.pix) return;
    const digits = window.CI.onlyDigits(cnpj);
    window.RHHomologacao.listarMontadores().then((lista) => {
      if (!vivo) return;
      const m = (lista || []).find((p) => window.CI.onlyDigits(p.cnpj || '') === digits);
      if (!m || (!m.banco && !m.agencia && !m.conta && !m.pix)) return;
      set('banco', m.banco || '');
      set('agencia', m.agencia || '');
      set('conta', m.conta || '');
      set('pix', m.pix || '');
      setStatus('found');
    }).catch(() => {});
    return () => { vivo = false; };
  }, [cnpj]);

  if (status !== 'found') return null;
  return <div className="ci-cond-alert"><span className="ci-cond-dot"></span>Dados bancários preenchidos automaticamente a partir do cadastro da empresa (Cadastros → Empresas Instaladoras). Confira antes de gerar o contrato.</div>;
}

function CIStepPagamento({ s, set, errors }) {
  /* Sugestão de valor (Fase 3b da granularidade) — soma o custo de mão de
     obra de instalação (calculado por equipamento em Precificação) dos
     ativos vinculados a este contrato. Só sugere: pré-preenche o campo
     enquanto ele estiver vazio, nunca sobrescreve um valor já digitado. */
  const sugestaoInstalacao = (s.ativosSnapshot || [])
    .filter((a) => (s.ativosIndices || []).includes(a.indice))
    .reduce((t, a) => t + (Number(a.custoInstalacaoMaoDeObraRs) || 0), 0);
  _ciUE(() => {
    if (sugestaoInstalacao > 0 && !s.valorTotal) {
      set('valorTotal', window.CI.maskMoeda(String(Math.round(sugestaoInstalacao * 100))));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sugestaoInstalacao]);

  const addParcela = () => set('parcelas', [...(s.parcelas || []), { valor: '', data: '', descricao: '' }]);
  const updateParcela = (i, k, v) => {
    const arr = [...s.parcelas];
    arr[i] = { ...arr[i], [k]: k === 'valor' ? window.CI.maskMoeda(v) : v };
    set('parcelas', arr);
  };
  const removeParcela = (i) => set('parcelas', s.parcelas.filter((_, j) => j !== i));
  return (
    <div className="ci-step">
      <CIStepHeader kicker="Passo 5 — Pagamento" title="Valores e pagamento" desc="Valor total, parcelamento e dados bancários. O valor por extenso é gerado automaticamente." />
      <div className="ci-field-group">
        <div className="ci-grid">
          <CIMoneyField label="Valor total do contrato" required width="wide" value={s.valorTotal} onChange={(v) => set('valorTotal', v)} error={errors.valorTotal} />
        </div>
        {sugestaoInstalacao > 0 && (
          <p className="ci-field-hint">
            Sugestão com base na Precificação: <b>R$ {window.CI.fmtMoeda(sugestaoInstalacao)}</b> (mão de obra do(s) equipamento(s) vinculado(s)).{' '}
            <button type="button" className="ci-btn ci-btn--ghost" style={{ padding: '0 4px' }}
              onClick={() => set('valorTotal', window.CI.maskMoeda(String(Math.round(sugestaoInstalacao * 100))))}>
              Usar este valor
            </button>
          </p>
        )}
        <label className="ci-mini-label">Forma de pagamento</label>
        <CISegmented value={s.formaPagamento} onChange={(v) => set('formaPagamento', v)} options={[
          { value: '2', label: '2 parcelas (50/50)' },
          { value: '3', label: '3 parcelas' },
          { value: 'custom', label: 'Personalizado' },
        ]} />
        {(s.formaPagamento === '2' || s.formaPagamento === '3') && (
          <div className="ci-grid" style={{ marginTop: 8 }}>
            {Array.from({ length: Number(s.formaPagamento) }).map((_, i) => (
              <CIField key={i} label={`${i + 1}ª parcela — data prevista (opcional)`} type="date" width="narrow" value={(s.datasParcelas || [])[i] || ''}
                onChange={(v) => { const a = [...(s.datasParcelas || ['', '', ''])]; a[i] = v; set('datasParcelas', a); }} />
            ))}
          </div>
        )}
        {s.formaPagamento === 'custom' && (
          <div className="ci-parcelas">
            {(s.parcelas || []).map((p, i) => (
              <div className="ci-parcela-row" key={i}>
                <span className="ci-parcela-n">{i + 1}ª</span>
                <div className="ci-parcela-fields">
                  <div className="ci-input ci-input--prefix ci-parcela-money">
                    <span className="ci-input-prefix">R$</span>
                    <input className="ci-input-bare ci-input--mono" value={p.valor} onChange={(e) => updateParcela(i, 'valor', e.target.value)} placeholder="0,00" inputMode="numeric" />
                  </div>
                  <input className="ci-input" value={p.descricao} onChange={(e) => updateParcela(i, 'descricao', e.target.value)} placeholder="Descrição / marco (ex.: na assinatura)" />
                  <input className="ci-input" type="date" title="Data prevista (opcional)" value={/^\d{4}-\d{2}-\d{2}$/.test(p.data || '') ? p.data : ''} onChange={(e) => updateParcela(i, 'data', e.target.value)} />
                </div>
                <button type="button" className="ci-parcela-del" onClick={() => removeParcela(i)}>✕</button>
              </div>
            ))}
            <button type="button" className="ci-add-parcela" onClick={addParcela}>+ Adicionar parcela</button>
            {(() => {
              const total = Math.round(window.CI.moedaParaNumero(s.valorTotal) * 100);
              const soma = (s.parcelas || []).reduce((t, p) => t + Math.round(window.CI.moedaParaNumero(p.valor) * 100), 0);
              if (!total) return null;
              const dif = total - soma;
              return <p className={dif === 0 ? 'ci-field-hint' : 'ci-field-err'}>
                {dif === 0 ? '✓ Soma das parcelas confere com o valor total.' : `Soma das parcelas: R$ ${window.CI.fmtMoeda(soma / 100)} — ${dif > 0 ? 'faltam' : 'sobram'} R$ ${window.CI.fmtMoeda(Math.abs(dif) / 100)} para fechar o valor total.`}
              </p>;
            })()}
            {errors.parcelas && <span className="ci-field-err">{errors.parcelas}</span>}
          </div>
        )}
        <CICheckRow checked={s.condicionarUltimaParcela === true} onChange={(v) => set('condicionarUltimaParcela', v)}
          label="Condicionar a última parcela à aprovação na vistoria técnica e à emissão dos laudos de conformidade (cláusula 5.1, antes dos dados bancários)" />
        {(s.dossierIds || []).length === 0 && s.formaPagamento !== 'custom' && (
          <div className="ci-cond-alert"><span className="ci-cond-dot"></span>Sem obra/dossiê vinculado (Passo 3): só a 1ª parcela ("início dos trabalhos") nasce liberada para pagamento; as demais só liberam automaticamente quando o contrato estiver ligado a um dossiê.</div>
        )}
      </div>
      <div className="ci-field-group">
        <h3 className="ci-group-title">Dados bancários da Contratada</h3>
        <CIBancoPrefill cnpj={s.c_cnpj} s={s} set={set} />
        <div className="ci-grid">
          <CIField label="Banco" value={s.banco} onChange={(v) => set('banco', v)} placeholder="Banco do Brasil" />
          <CIField label="Agência" width="narrow" mono value={s.agencia} onChange={(v) => set('agencia', v)} placeholder="0000" />
          <CIField label="Conta" mono value={s.conta} onChange={(v) => set('conta', v)} placeholder="00000-0" />
        </div>
        <CIField label="Chave PIX" width="full" mono value={s.pix} onChange={(v) => set('pix', v)} placeholder="CNPJ, e-mail, telefone ou chave aleatória" />
      </div>
    </div>
  );
}

/* Anexos obrigatórios (Cláusula 2.13) — até 01/09 era um checklist manual
   solto (`s.anexos`, 10 itens fixos), sem nenhuma ligação com o status real
   de homologação da Contratada — marcar/desmarcar aqui não refletia (nem
   alimentava) parceiros_documentos_empresa/-colaborador. Vira leitura
   automática, somente leitura: busca a empresa pelo CNPJ do Passo 2 e
   mostra o status real (escopo empresa) vindo do catálogo completo via
   RHHomologacao.statusDocumentosEmpresa. Não bloqueia gerar o contrato
   mesmo com pendência — mesmo espírito não-bloqueante do aviso do Passo 2
   (CIHomologacaoAviso): quem está montando o contrato precisa VER o real,
   a decisão de seguir ou não é dela. */
function CIAnexosStatus({ cnpj }) {
  const [estado, setEstado] = _ciUS(null); // null=carregando | 'sem-cnpj' | 'nao-cadastrada' | {docs:[...]}

  _ciUE(() => {
    let vivo = true;
    if (!window.CI.isCNPJValid(cnpj) || !window.RHHomologacao) { setEstado('sem-cnpj'); return; }
    setEstado(null);
    const digits = window.CI.onlyDigits(cnpj);
    window.RHHomologacao.listarMontadores().then(async (lista) => {
      if (!vivo) return;
      const m = (lista || []).find((p) => window.CI.onlyDigits(p.cnpj || '') === digits);
      if (!m) { setEstado('nao-cadastrada'); return; }
      const docs = await window.RHHomologacao.statusDocumentosEmpresa(m.id);
      if (vivo) setEstado({ nome: m.nome, docs });
    }).catch(() => { if (vivo) setEstado('nao-cadastrada'); });
    return () => { vivo = false; };
  }, [cnpj]);

  const ICON = { entregue: '✓', vencido: '⚠', sem_registro: '—' };
  const COR = { entregue: '#00aa00', vencido: '#cc2222', sem_registro: '#999' };
  const LABEL = { entregue: 'Entregue', vencido: 'Vencido', sem_registro: 'Sem registro' };

  return (
    <div className="ci-field-group">
      <h3 className="ci-group-title">Anexos obrigatórios (Cláusula 2.13)</h3>
      {estado === null && <p className="ci-field-hint">Carregando status real de homologação…</p>}
      {estado === 'sem-cnpj' && <p className="ci-field-hint">Preencha o CNPJ da Contratada no Passo 2 pra ver o status real dos documentos.</p>}
      {estado === 'nao-cadastrada' && (
        <div className="ci-cond-alert"><span className="ci-cond-dot"></span>Empresa não encontrada em Homologação — cadastre em Cadastros → Empresas Instaladoras pra rastrear os documentos aqui. O contrato pode ser gerado mesmo assim; a lista de anexos exigidos continua na Cláusula 2.13.</div>
      )}
      {estado && typeof estado === 'object' && (
        <>
          <p className="ci-field-hint" style={{ marginBottom: 8 }}>Status real de homologação de <b>{estado.nome}</b> — não bloqueia gerar o contrato, é só pra você ver o que falta antes de enviar.</p>
          <div className="ci-anexos-grid">
            {estado.docs.map((d) => (
              <div key={d.documento_id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, padding: '4px 0' }}>
                <span style={{ color: COR[d.status], fontWeight: 700, width: 16, textAlign: 'center' }}>{ICON[d.status]}</span>
                <span>{d.nome}{!d.obrigatorio && <span style={{ color: '#999' }}> · opcional</span>}</span>
                <span style={{ color: COR[d.status], marginLeft: 'auto', fontSize: 11 }}>{LABEL[d.status]}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function CIStepRevisao({ s, set, errors }) {
  errors = errors || {};
  const conds = window.CI.activeConditionals(s);
  return (
    <div className="ci-step">
      <CIStepHeader kicker="Passo 6 — Revisão" title="Anexos e assinatura" desc="Confirme os documentos obrigatórios e a data. Depois é só gerar o contrato." />
      <CIAnexosStatus cnpj={s.c_cnpj} />
      <div className="ci-field-group">
        <h3 className="ci-group-title">Local e data</h3>
        <div className="ci-grid">
          <CIField label="Cidade" value={s.cidadeAssinatura} onChange={(v) => set('cidadeAssinatura', v)} placeholder="Guarulhos" error={errors.cidadeAssinatura} />
          <CIField label="Dia" width="narrow" mono value={s.dataDia} onChange={(v) => set('dataDia', v.replace(/\D/g, '').slice(0, 2))} placeholder="01" error={errors.dataDia} />
          <CISelect label="Mês" value={s.dataMes} onChange={(v) => set('dataMes', v)} options={window.CI.MESES.map(m => ({ value: m, label: m }))} />
          <CIField label="Ano" width="narrow" mono value={s.dataAno} onChange={(v) => set('dataAno', v.replace(/\D/g, '').slice(0, 4))} placeholder="2026" error={errors.dataAno} />
        </div>
      </div>
      <div className="ci-field-group">
        <h3 className="ci-group-title">Cláusulas condicionais ativas</h3>
        {conds.length === 0
          ? <p className="ci-empty-conds">Nenhuma cláusula condicional ativada. O contrato usará apenas as cláusulas padrão.</p>
          : <div className="ci-cond-summary">{conds.map(c => <span key={c.id} className={'ci-cond-pill ci-cond-pill--' + c.tone}>{c.label}</span>)}</div>}
      </div>
    </div>
  );
}

/* ============================================================
   SEND MODAL — WhatsApp / E-mail / Link copiável
   ============================================================ */
function CISendModalLegacy({ record, onClose, onSent }) {
  const [channel, setChannel] = _ciUS(record.channel || 'whatsapp');
  const [contact, setContact] = _ciUS((record.recipient && record.recipient.contact) || '');
  const [name, setName] = _ciUS((record.recipient && record.recipient.name) || record.responsavel_nome || '');
  const [sent, setSent] = _ciUS(false);
  const [copied, setCopied] = _ciUS(false);
  const [sending, setSending] = _ciUS(false);
  /* 20/10 — aval por WhatsApp (da Juliana desde 22/10): quando o envio fica travado esperando o aval, oferece reenviar o pedido (e reabrir se ela recusou). */
  const [aval, setAval] = _ciUS(null);
  const [reenviando, setReenviando] = _ciUS(false);

  const pretty = window.CIStore.prettyUrl(record.token);
  const real = window.CIStore.signUrl(record.token);
  const valorFmt = record.valor_total ? 'R$ ' + window.CI.fmtMoeda(record.valor_total) : '—';

  /* 15/10 — texto enxuto (feedback do usuário no teste real de e-mail). Assunto SEM acento/travessão e curto:
     um assunto longo com "—" foi codificado/quebrado de forma errada e o Gmail mostrou os cabeçalhos MIME como corpo. */
  const obraNome = ((record.form_state && record.form_state.localServico) || '').trim();
  const assuntoEmail = `Contrato ${record.numero_documento} - Assinatura digital`;
  const message =
    `Olá${name ? ' ' + name.split(' ')[0] : ''},\n\n` +
    `Segue o link para assinatura do contrato de instalação de equipamentos${obraNome ? ' da obra ' + obraNome : ''}.\n\n` +
    `Contrato ${record.numero_documento} · Valor: ${valorFmt}\n\n` +
    `Assine pelo link seguro (válido por 7 dias):\n${real}\n\n` +
    `Atenciosamente,\nVertical Parts`;

  const copyLink = () => {
    navigator.clipboard && navigator.clipboard.writeText(real);
    setCopied(true); setTimeout(() => setCopied(false), 1600);
  };

  const handleSend = async () => {
    if (sending) return;
    const numeroCotacao = window.MasterIdEngine?.parseNumeroCotacao?.(record.master_id) ?? null;
    if (window.DecisoesStore) {
      const gate = await window.DecisoesStore.podeContratarInstalador(numeroCotacao, {
        contratoInstaladorId: record.id, contratada: record.contratada_nome, valor: record.valor_total,
      });
      if (!gate.ok) {
        window.toast ? window.toast(gate.motivo, 'warning') : alert(gate.motivo);
        setAval(gate.reenviavel && gate.decisaoId ? { decisaoId: gate.decisaoId, motivo: gate.motivo } : null);
        return;
      }
      setAval(null);
    }
    /* Nº de série já com outro instalador: confere ANTES, para não mandar e-mail com um link que o banco não deixaria valer. */
    const completo = record.form_state ? record : await window.CIStore.getById(record.id);
    const ocupado = (await window.CIStore.conflitosSerie(completo && completo.form_state))[0];
    if (ocupado) {
      const motivo = 'Nº de série ' + ocupado.chave + ' já está com ' + (ocupado.instalador || 'outro instalador') + ' no contrato ' + ocupado.numero_documento + '. Encerre aquele contrato antes de enviar.';
      window.toast ? window.toast(motivo, 'error') : alert(motivo);
      return;
    }
    setSending(true);
    try {
      /* 30/09 — e-mail: só registra "enviado" DEPOIS de o send-email
         confirmar (antes marcava antes, e com falha + mailto o status
         ficava "enviado" sem nada ter saído). */
      let updated = null;
      if (channel !== 'email') updated = await window.CIStore.markSent(record.id, channel, { name, contact });
      if (channel === 'whatsapp') {
        window.open(window.CIStore.whatsAppHref(contact, message), '_blank');
      } else if (channel === 'email') {
        /* 29/09 — mesmo padrão já aplicado em RFQ, Proposta e Contrato de
           Venda: tenta send-email (SMTP direto) primeiro, com referenciaTipo/
           referenciaId (+ numeroCotacao quando existir, já resolvido acima
           pro gate de alçada) pra ficar em Enviados/Linha do Tempo e o
           read-inbox conseguir casar a resposta do instalador de volta a
           este contrato. Cai pro mailto: (como sempre foi) só se o envio
           direto falhar — nunca deixa o vendedor sem alternativa.
           29/09 (2) — achado real corrigido: contrato sem Proposta/
           Formulário de origem (numeroCotacao null) antes pulava o
           send-email inteiro — nunca tentava registrar nada. `send-email`/
           `read-inbox` agora aceitam vínculo só por `referenciaId` (sem
           numeroCotacao) — o vínculo por Message-ID não depende de Nº de
           Cotação nenhum. Sempre tenta send-email; numeroCotacao null não
           é mais motivo pra pular. */
        /* 01/10 — chamada em si extraída pro EmailEnvioHelper (compartilhado
           com RFQ/Proposta/Contrato de Venda); sucesso/falha continuam
           decididos aqui, sem mudança de comportamento. */
        const { enviouDireto } = await window.EmailEnvioHelper.tentarEnviarDireto({
          to: contact, subject: assuntoEmail, text: message,
          numeroCotacao, referenciaTipo: 'contrato_instalador', referenciaId: record.id,
        });
        if (enviouDireto) {
          updated = await window.CIStore.markSent(record.id, channel, { name, contact });
          window.toast?.(`E-mail enviado para ${contact}.`, 'success');
        } else {
          window.open(window.CIStore.mailtoHref(contact, assuntoEmail, message), '_blank');
          window.toast?.('O envio automático por e-mail FALHOU — nada foi enviado e o contrato NÃO foi marcado como enviado. Abrindo seu e-mail padrão para envio manual; depois de enviar, use WhatsApp/Link para registrar o envio.', 'error');
          return;
        }
      }
      setSent(true);
      onSent && onSent(updated);
    } catch (e) {
      alert('Erro ao registrar envio: ' + (e.message || e));
    } finally {
      setSending(false);
    }
  };

  const reenviarAval = async () => {
    if (!aval || reenviando) return;
    setReenviando(true);
    try {
      await window.DecisoesStore.reenviarAvalWhatsApp(aval.decisaoId);
      window.toast?.('Pedido de aval reenviado à Juliana por WhatsApp. Quando ela responder SIM, clique em Enviar de novo.', 'success');
    } catch (e) { window.toast?.('Erro ao reenviar o aval: ' + (e.message || e), 'error'); }
    finally { setReenviando(false); }
  };

  return (
    <div className="ci-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ci-modal">
        <div className="ci-modal-head">
          <div>
            <h2>{sent ? 'Enviado' : 'Enviar para assinatura'}</h2>
            <p>{sent ? 'O contrato está aguardando a assinatura do destinatário.' : 'Gere o link seguro e escolha o canal de envio.'}</p>
          </div>
          <button className="ci-modal-x" onClick={onClose}>✕</button>
        </div>
        <div className="ci-modal-body">
          <div className="ci-mini">
            <span className="ci-mini-num">{record.numero_documento}</span>
            <span className="ci-mini-title">{record.contratada_nome}</span>
            <div className="ci-mini-row"><span>{record.objeto_resumo}</span><b>{valorFmt}</b></div>
          </div>
          {!sent && aval && (
            <div style={{ background: '#FFF8E1', border: '1px solid #F5C518', borderRadius: 6, padding: '10px 12px', marginBottom: 12, fontSize: 13 }}>
              <b>Falta o aval da Juliana.</b> {aval.motivo}
              <div style={{ marginTop: 8 }}>
                <button className="ci-btn ci-btn--ghost" onClick={reenviarAval} disabled={reenviando}>{reenviando ? 'Reenviando…' : 'Reenviar pedido de aval à Juliana (WhatsApp)'}</button>
              </div>
            </div>
          )}
          {!sent ? (
            <>
              <label className="ci-mini-label" style={{ display: 'block', marginBottom: 8 }}>Link único e seguro</label>
              <div className="ci-linkbox">
                <code>{real}</code>
                <button onClick={copyLink}>{copied ? 'Copiado ✓' : 'Copiar'}</button>
              </div>
              <div className="ci-channels">
                <button className={'ci-channel' + (channel === 'whatsapp' ? ' on' : '')} onClick={() => setChannel('whatsapp')}>
                  <span className="ci-channel-icon">📱</span><span>WhatsApp</span><small>Abre o WhatsApp Web</small>
                </button>
                <button className={'ci-channel' + (channel === 'email' ? ' on' : '')} onClick={() => setChannel('email')}>
                  <span className="ci-channel-icon">✉️</span><span>E-mail</span><small>Template profissional</small>
                </button>
                <button className={'ci-channel' + (channel === 'link' ? ' on' : '')} onClick={() => setChannel('link')}>
                  <span className="ci-channel-icon">🔗</span><span>Link</span><small>Copie e envie por fora</small>
                </button>
              </div>
              <div className="ci-field">
                <label>Nome do destinatário</label>
                <input className="ci-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome do signatário" />
              </div>
              {channel !== 'link' && (
                <div className="ci-field">
                  <label>{channel === 'whatsapp' ? 'WhatsApp (com DDD)' : 'E-mail'}</label>
                  <input className="ci-input" value={contact} onChange={(e) => setContact(e.target.value)} placeholder={channel === 'whatsapp' ? '(11) 99999-0000' : 'cliente@empresa.com.br'} />
                </div>
              )}
            </>
          ) : (
            <div className="ci-sent-ok">
              <div className="ci-check">✓</div>
              <h3>Link {channel === 'link' ? 'registrado' : 'enviado via ' + (channel === 'whatsapp' ? 'WhatsApp' : 'E-mail')}</h3>
              <p>Status atualizado para <b>ENVIADO</b>. Você acompanha a abertura e a assinatura no painel.</p>
              <div className="ci-linkbox">
                <code>{real}</code>
                <button onClick={copyLink}>{copied ? 'Copiado ✓' : 'Copiar'}</button>
              </div>
              <a className="ci-btn ci-btn--dark" href={real} target="_blank" rel="noopener" style={{ textDecoration: 'none', marginTop: 8, display:'inline-block' }}>Abrir página de assinatura →</a>
            </div>
          )}
        </div>
        <div className="ci-modal-foot">
          {!sent ? (
            <>
              <button className="ci-btn ci-btn--ghost" onClick={onClose}>Cancelar</button>
              <button className="ci-btn ci-btn--primary" onClick={handleSend} disabled={sending}>
                {sending ? 'Enviando…' : (channel === 'whatsapp' ? 'Enviar pelo WhatsApp →' : channel === 'email' ? 'Enviar por e-mail →' : 'Registrar e copiar link')}
              </button>
            </>
          ) : (
            <button className="ci-btn ci-btn--primary" onClick={onClose}>Concluir</button>
          )}
        </div>
      </div>
    </div>
  );
}

/* 21/10 — rascunho: "Enviar" = pedir o aval da Juliana. O WhatsApp do montador fica gravado no contrato; quando a Juliana responder SIM
   (WhatsApp ou Central de Decisões) o banco marca o contrato como enviado e dispara os avisos de assinatura. O link NÃO aparece aqui
   antes disso (e o servidor recusa a assinatura de rascunho sem aval). */
function CIPedirAvalModal({ record, onClose, onSent }) {
  const [name, setName] = _ciUS((record.recipient && record.recipient.name) || record.responsavel_nome || '');
  const [contact, setContact] = _ciUS((record.recipient && record.recipient.contact) || '');
  const tocouRef = React.useRef(false);   // a pessoa já mexeu no campo: a resposta tardia do cadastro não sobrescreve
  const [cad, setCad] = _ciUS(null);                // telefone do CADASTRO do montador (Cadastros › Instaladores)
  _ciUE(() => {
    let vivo = true;
    window.CIStore.telefoneDoCadastro(record).then((t) => {
      if (!vivo || !t) return;
      setCad(t);
      if (!tocouRef.current) setContact((atual) => (String(atual || '').trim() ? atual : t.telefone));   // só preenche campo vazio e nunca tocado
    });
    return () => { vivo = false; };
  }, [record.id]);
  const [estado, setEstado] = _ciUS(null);          // null | 'aguardando_aval' | 'enviado'
  const [decisaoId, setDecisaoId] = _ciUS(null);
  const [busy, setBusy] = _ciUS(false);
  const [reenviando, setReenviando] = _ciUS(false);
  const [motivoNao, setMotivoNao] = _ciUS('');
  const digitos = (contact || '').replace(/\D/g, '');

  const pedir = async () => {
    if (busy) return;
    if (digitos.length < 10) { window.toast?.('Informe o WhatsApp do montador com DDD — é para onde vai o link depois do aval.', 'warning'); return; }
    setBusy(true);
    try {
      const r = await window.CIStore.pedirEnvio(record.id, name, contact);
      if (r.estado === 'aguardando_aval') {
        const numeroCotacao = window.MasterIdEngine?.parseNumeroCotacao?.(record.master_id) ?? null;
        const gate = await window.DecisoesStore.podeContratarInstalador(numeroCotacao, {
          contratoInstaladorId: record.id, contratada: record.contratada_nome, valor: record.valor_total,
        });
        setDecisaoId(gate.decisaoId || null);
        if (!gate.ok && !gate.reprovada && gate.reenvioPendente && gate.decisaoId) {
          try { await window.DecisoesStore.reenviarAvalWhatsApp(gate.decisaoId); window.toast?.('Nova revisão do contrato: o pedido de aval foi enviado de novo à Juliana.', 'success'); }
          catch (e2) { window.toast?.('O aval foi reaberto, mas o pedido à Juliana não saiu (' + (e2.message || e2) + '). Use "Reenviar pedido de aval".', 'warning'); }
        }
        if (gate.ok) { window.toast?.('O aval já estava aprovado — atualize a tela.', 'info'); }
        else if (gate.reprovada) {
          /* A Juliana já respondeu NÃO a este contrato: nada foi pedido de novo. A pessoa conversa com ela e reenvia daqui. */
          setMotivoNao(gate.motivo || 'A Juliana respondeu NÃO.');
          setEstado('reprovado');
          onSent && onSent();
          return;
        }
      }
      setEstado(r.estado);
      onSent && onSent();
    } catch (e) { window.toast?.('Erro: ' + (e.message || e), 'error'); }
    finally { setBusy(false); }
  };

  const reenviar = async () => {
    if (!decisaoId || reenviando) return;
    setReenviando(true);
    try { await window.DecisoesStore.reenviarAvalWhatsApp(decisaoId); window.toast?.('Pedido de aval reenviado à Juliana por WhatsApp.', 'success'); if (estado === 'reprovado') setEstado('aguardando_aval'); }
    catch (e) { window.toast?.('Erro ao reenviar o aval: ' + (e.message || e), 'error'); }
    finally { setReenviando(false); }
  };

  return (
    <div className="ci-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ci-modal">
        <div className="ci-modal-head">
          <div>
            <h2>{estado === 'reprovado' ? 'Aval recusado pela Juliana' : estado === 'enviado' ? 'Links enviados' : estado === 'aguardando_aval' ? 'Aguardando o aval da Juliana' : 'Enviar para assinatura'}</h2>
            <p>{estado ? 'Você não precisa fazer mais nada neste contrato.' : 'A Juliana autoriza por WhatsApp; depois do SIM os links saem sozinhos.'}</p>
          </div>
          <button className="ci-modal-x" onClick={onClose}>✕</button>
        </div>
        <div className="ci-modal-body">
          <div className="ci-mini">
            <span className="ci-mini-num">{record.numero_documento}</span>
            <span className="ci-mini-title">{record.contratada_nome}</span>
            <div className="ci-mini-row"><span>{record.objeto_resumo}</span><b>{record.valor_total ? 'R$ ' + window.CI.fmtMoeda(record.valor_total) : '—'}</b></div>
          </div>
          {!estado && (
            <>
              <div style={{ background: '#FFF8E1', border: '1px solid #F5C518', borderRadius: 6, padding: '10px 12px', marginBottom: 12, fontSize: 13 }}>
                <b>Como funciona:</b> a Juliana recebe a pergunta no WhatsApp e responde SIM ou NÃO. <b>SIM:</b> o Diego, a Juliana e o Maurício recebem o link de assinatura (em qualquer ordem) e você recebe o link do montador para encaminhar. <b>NÃO:</b> nada é enviado e o Maurício é avisado.
              </div>
              <div className="ci-field">
                <label>Nome do montador</label>
                <input className="ci-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome do signatário" />
              </div>
              <div className="ci-field">
                <label>WhatsApp do montador (com DDD) — obrigatório</label>
                <input className="ci-input" value={contact} onChange={(e) => { tocouRef.current = true; setContact(e.target.value); }} placeholder="(11) 99999-0000" />
                {cad && String(cad.telefone).replace(/\D/g, '') === digitos && <small style={{ color: '#2e7d32' }}>✓ Número do cadastro do montador ({cad.parceiro}).</small>}
                {cad && String(cad.telefone).replace(/\D/g, '') !== digitos && (
                  <small style={{ color: '#b26a00' }}>O cadastro do montador tem outro número: {cad.telefone}. <a href="#" onClick={(e) => { e.preventDefault(); tocouRef.current = true; setContact(cad.telefone); }}>Usar o do cadastro</a></small>
                )}
                {!cad && <small style={{ color: '#666' }}>Sem telefone no cadastro deste montador — digite aqui e atualize o cadastro em Cadastros › Instaladores.</small>}
              </div>
            </>
          )}
          {estado === 'reprovado' && (
            <div className="ci-sent-ok">
              <div className="ci-check">✋</div>
              <h3>A Juliana respondeu NÃO a este contrato</h3>
              <p>{motivoNao}</p>
              <p>Converse com ele e, quando houver acordo, reenvie o pedido: ele volta a ser perguntado por WhatsApp e pode responder SIM. O contrato continua em rascunho e nada foi enviado ao montador. Se o contrato precisar mudar, ajuste-o <b>antes</b> de reenviar.</p>
              {decisaoId && <button className="ci-btn ci-btn--primary" onClick={reenviar} disabled={reenviando}>{reenviando ? 'Reenviando…' : 'Reenviar pedido de aval à Juliana (WhatsApp)'}</button>}
            </div>
          )}
          {estado === 'aguardando_aval' && (
            <div className="ci-sent-ok">
              <div className="ci-check">⏳</div>
              <h3>Pedido de aval enviado à Juliana</h3>
              <p>Quando ela responder <b>SIM</b>, os links de assinatura saem automaticamente. Se responder <b>NÃO</b>, o Maurício é avisado e nada é enviado.</p>
              {decisaoId && <button className="ci-btn ci-btn--ghost" onClick={reenviar} disabled={reenviando}>{reenviando ? 'Reenviando…' : 'Reenviar pedido de aval à Juliana (WhatsApp)'}</button>}
            </div>
          )}
          {estado === 'enviado' && (
            <div className="ci-sent-ok">
              <div className="ci-check">✓</div>
              <h3>Aval já aprovado — links enviados</h3>
              <p>O Diego, a Juliana e o Maurício receberam o link. Você recebe no WhatsApp o link para encaminhar ao montador.</p>
            </div>
          )}
        </div>
        <div className="ci-modal-foot">
          {!estado ? (
            <>
              <button className="ci-btn ci-btn--ghost" onClick={onClose}>Cancelar</button>
              <button className="ci-btn ci-btn--primary" onClick={pedir} disabled={busy}>{busy ? 'Enviando…' : 'Pedir aval e enviar →'}</button>
            </>
          ) : (
            <button className="ci-btn ci-btn--primary" onClick={onClose}>Concluir</button>
          )}
        </div>
      </div>
    </div>
  );
}

function CISendModal(props) {
  return props.record && props.record.status === 'rascunho' ? <CIPedirAvalModal {...props} /> : <CISendModalLegacy {...props} />;
}

/* ============================================================
   WIZARD CONTAINER (panel esquerdo com form, direito com preview)
   ============================================================ */
const CI_WIZ_STEPS = [
  { id: 'modalidade', label: 'Início', sub: 'Modalidade' },
  { id: 'partes', label: 'Partes', sub: 'Contratada' },
  { id: 'objeto', label: 'Objeto', sub: 'Equipamento' },
  { id: 'logistica', label: 'Logística', sub: 'Local & distância' },
  { id: 'pagamento', label: 'Pagamento', sub: 'Valores' },
  { id: 'revisao', label: 'Revisão', sub: 'Anexos & assinatura' },
];

function ciValidateStep(idx, s) {
  const e = {};
  const vazio = (v) => !v || !String(v).trim();
  const obrig = (k, msg) => { if (vazio(s[k])) e[k] = msg; };
  const endereco = (pre) => {
    obrig(pre + 'rua', 'Informe o logradouro.');
    obrig(pre + 'numero', 'Informe o número.');
    if (pre === 'c_') obrig('c_bairro', 'Informe o bairro.'); else obrig('r_bairro', 'Informe o bairro.');
    obrig(pre + 'cidade', 'Informe a cidade.');
    if (!/^[A-Za-z]{2}$/.test((s[pre + 'estado'] || '').trim())) e[pre + 'estado'] = 'UF com 2 letras.';
    if (!window.CI.isCEPValid(s[pre + 'cep'])) e[pre + 'cep'] = 'CEP incompleto (8 dígitos).';
  };
  if (idx === 1) {
    obrig('c_razao', 'Informe a razão social.');
    if (!window.CI.isCNPJValid(s.c_cnpj)) e.c_cnpj = 'CNPJ inválido (confira os dígitos).';
    else if (window.CI.isCNPJContratante(s.c_cnpj)) e.c_cnpj = 'Este é o CNPJ da Vertical Parts — informe o da empresa contratada.';
    endereco('c_');
    obrig('r_nome', 'Informe o responsável.');
    obrig('r_nacionalidade', 'Informe a nacionalidade.');
    obrig('r_estadoCivil', 'Informe o estado civil.');
    obrig('r_profissao', 'Informe a profissão.');
    obrig('r_rg', 'Informe o RG.');
    if (!window.CI.isCPFValid(s.r_cpf)) e.r_cpf = 'CPF inválido (confira os dígitos).';
    if (!s.r_mesmoEndereco) endereco('r_');
  }
  if (idx === 2) {
    if (!window.CI.equipamentosDoContrato(s).length) e.equipamentos = 'Informe ao menos um equipamento (nº de série, nº do projeto ou ativo da Proposta) coberto por este contrato.';
    if (!window.CI.descricaoServicosValida(s)) e.descricaoServicos = 'Descreva os serviços a executar ou marque ao menos uma fase da montagem.';
    obrig('localServico', 'Informe o endereço onde o serviço será realizado.');
    if (s.cronograma && s.cronograma.ativo) {
      if (!(parseInt(String(s.cronograma.prazoDias || '').replace(/\D/g, ''), 10) > 0)) e.prazoDias = 'Informe o prazo total em dias.';
      const semData = window.CI.MARCOS_CRONOGRAMA.filter((m) => { const mm = (s.cronograma.marcos || {})[m.id]; return mm && mm.on && !window.CI.dataBR(mm.data); });
      if (semData.length) e.cronograma = 'Informe a data de: ' + semData.map((m) => m.label).join(', ') + '.';
    }
    if (s.equipamento === 'elevador' && s.paradas === 'Personalizado') obrig('paradasCustom', 'Informe a quantidade de paradas.');
    if (window.CI.isRemocao(s)) obrig('destino', 'Informe o destino / local.');
  }
  if (idx === 3 && window.CI.isLongaDistancia(s)) {
    obrig('obraCidade', 'Informe a cidade da obra.');
    if (!/^[A-Za-z]{2}$/.test((s.obraEstado || '').trim())) e.obraEstado = 'UF com 2 letras.';
  }
  if (idx === 4) {
    const total = Math.round(window.CI.moedaParaNumero(s.valorTotal) * 100);
    if (total <= 0) e.valorTotal = 'Informe o valor total.';
    if (s.formaPagamento === 'custom') {
      const parc = s.parcelas || [];
      const valores = parc.map((p) => Math.round(window.CI.moedaParaNumero(p.valor) * 100));
      if (!parc.length) e.parcelas = 'Adicione ao menos uma parcela.';
      else if (valores.some((v) => v <= 0)) e.parcelas = 'Todas as parcelas precisam ter valor maior que zero.';
      else if (total > 0 && valores.reduce((t, v) => t + v, 0) !== total) e.parcelas = 'A soma das parcelas precisa ser igual ao valor total do contrato.';
    }
  }
  if (idx === 5) {
    const d = parseInt(s.dataDia, 10);
    if (!(d >= 1 && d <= 31)) e.dataDia = 'Dia inválido.';
    if (!/^\d{4}$/.test(s.dataAno || '')) e.dataAno = 'Ano com 4 dígitos.';
    obrig('cidadeAssinatura', 'Informe a cidade.');
  }
  return e;
}

function CIWizard({ onCreated, initial, editando, onSaved, onCancelEdit }) {
  const [s, setS] = _ciUS(editando ? { ...window.CI.defaultState(), ...(editando.form_state || {}) } : (initial || window.CI.defaultState()));
  const [motivoModal, setMotivoModal] = _ciUS(false);
  const [motivo, setMotivo] = _ciUS('');
  const [step, setStep] = _ciUS(0);
  const [errors, setErrors] = _ciUS({});
  const [sendRec, setSendRec] = _ciUS(null);
  const [creating, setCreating] = _ciUS(false);
  const formScrollRef = _ciUR(null);

  _ciUE(() => { if (formScrollRef.current) formScrollRef.current.scrollTop = 0; }, [step]);

  const set = (k, v) => setS(prev => ({ ...prev, [k]: v }));
  const setMany = (patch) => setS(prev => ({ ...prev, ...patch }));
  window.useContratoPadraoNovo?.('instalador', s, !editando, (copia) => set('padrao', copia));

  const docPreview = _ciUM(() => window.CI.buildContract(s, s.numeroContrato || 'VPNI________'), [s]);
  const conds = window.CI.activeConditionals(s);

  const goNext = () => {
    const e = ciValidateStep(step, s);
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    if (step < CI_WIZ_STEPS.length - 1) setStep(step + 1);
  };
  const goPrev = () => { setErrors({}); if (step > 0) setStep(step - 1); };
  const goTo = (i) => { setErrors({}); setStep(i); };

  const completeAll = () => {
    let all = {};
    let firstBad = -1;
    [1, 2, 3, 4, 5].forEach(i => {
      const er = ciValidateStep(i, s);
      if (Object.keys(er).length && firstBad < 0) firstBad = i;
      all = { ...all, ...er };
    });
    if (firstBad >= 0) {
      setErrors(all);
      setStep(firstBad);
      return false;
    }
    return true;
  };

  const handleCreateAndSend = async () => {
    if (!completeAll() || creating) return;
    setCreating(true);
    try {
      const rec = await window.CIStore.createDraft(s);
      /* Só abre o modal de envio. Antes chamava onCreated aqui, que troca a
         aba pro Painel e desmontava o wizard (e o modal junto) na hora —
         o usuário nunca via a tela de enviar. onCreated agora roda ao
         fechar o modal (abaixo). */
      setSendRec(rec);
    } catch (e) {
      alert('Erro ao gerar contrato: ' + (e.message || e));
    } finally {
      setCreating(false);
    }
  };

  const salvarEdicao = async (motivoTxt) => {
    if (!editando || creating) return;
    setCreating(true);
    try {
      const r = await window.CIStore.salvarEdicao(editando.id, s, { motivo: motivoTxt, esperado: editando.atualizado_em });
      setMotivoModal(false);
      onSaved && onSaved(r);
    } catch (e) {
      alert('Não foi possível salvar: ' + (e.message || e));
    } finally {
      setCreating(false);
    }
  };
  const handleSaveEdit = () => {
    if (!completeAll()) return;
    if (editando.status === 'rascunho') salvarEdicao(null); else { setMotivo(''); setMotivoModal(true); }
  };

  const StepComp = [CIStepModalidade, CIStepPartes, CIStepObjeto, CIStepLogistica, CIStepPagamento, CIStepRevisao][step];

  return (
    <div className="ci-wiz">
      {editando && (
        <div className="ci-cond-alert" style={{ margin: '0 0 8px', display: 'flex', gap: 12, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span><span className="ci-cond-dot"></span><b>Editando {editando.numero_documento}</b> — revisão {editando.revisao || 1} ({(window.CIStore.STATUS[editando.status] || {}).label || editando.status}).
            {editando.status === 'rascunho' ? ' Rascunho: a alteração vale no próprio contrato.' : ' Contrato já enviado: ao salvar nasce uma NOVA revisão (a atual fica no histórico, o aval já dado continua valendo e todos assinam de novo).'}</span>
          <button type="button" className="ci-btn ci-btn--ghost" onClick={onCancelEdit}>Cancelar edição</button>
        </div>
      )}
      <nav className="ci-stepbar">
        {CI_WIZ_STEPS.map((st, i) => (
          <button key={st.id} className={'ci-stepbar-item' + (i === step ? ' is-active' : '') + (i < step ? ' is-done' : '')} onClick={() => goTo(i)}>
            <span className="ci-stepbar-num">{i < step ? '✓' : String(i + 1)}</span>
            <span className="ci-stepbar-text"><b>{st.label}</b><small>{st.sub}</small></span>
            {i < CI_WIZ_STEPS.length - 1 && <span className="ci-stepbar-line"></span>}
          </button>
        ))}
      </nav>

      <div className="ci-wiz-body">
        <div className="ci-form-col" ref={formScrollRef}>
          <div className="ci-form-inner">
            <StepComp s={s} set={set} setMany={setMany} errors={errors} goTo={goTo} />
          </div>
          <div className="ci-form-foot">
            <button className="ci-btn ci-btn--ghost" onClick={goPrev} disabled={step === 0}>← Voltar</button>
            <span className="ci-form-foot-meta">Passo {step + 1} de {CI_WIZ_STEPS.length}</span>
            {step < CI_WIZ_STEPS.length - 1
              ? <button className="ci-btn ci-btn--dark" onClick={goNext}>Avançar →</button>
              : <button className="ci-btn ci-btn--primary" onClick={editando ? handleSaveEdit : handleCreateAndSend} disabled={creating}>{editando ? (creating ? 'Salvando…' : 'Salvar alterações') : (creating ? 'Gerando…' : 'Gerar e enviar para assinatura →')}</button>}
          </div>
        </div>
        <div className="ci-preview-col">
          <div className="ci-preview-bar">
            <span className="ci-preview-bar-title">Pré-visualização</span>
            <div className="ci-preview-bar-conds">
              {conds.length === 0
                ? <span className="ci-pv-cond ci-pv-cond--muted">Cláusulas padrão</span>
                : conds.map(c => <span key={c.id} className={'ci-pv-cond ci-pv-cond--' + c.tone}>{c.label}</span>)}
              {window.CIClausulasBotao && <window.CIClausulasBotao s={s} set={set} />}
            </div>
          </div>
          <div className="ci-preview-scroll">
            <window.CIContractPreview doc={docPreview} highlightConditional={true} marcar={true} />
          </div>
        </div>
      </div>

      {motivoModal && editando && (
        <div className="ci-modal-backdrop">
          <div className="ci-modal">
            <div className="ci-modal-head"><div><h2>Criar nova revisão do contrato</h2><p>{editando.numero_documento} — revisão {(editando.revisao || 1) + 1}</p></div></div>
            <div className="ci-modal-body">
              <div className="ci-cond-alert"><span className="ci-cond-dot"></span>Este contrato já foi enviado. Ele <b>não será sobrescrito</b>: a revisão atual, com as assinaturas e o hash dela, fica guardada como histórico. Os links atuais deixam de funcionar, a fila de assinaturas e as parcelas pendentes são canceladas, e a nova revisão volta a <b>rascunho</b>: o aval já dado continua valendo, mas é preciso <b>novas assinaturas</b> de todos. Uma assinatura antiga não vale para o documento novo.</div>
              <div className="ci-field" style={{ marginTop: 10 }}>
                <label>Motivo da alteração (obrigatório, mínimo 10 letras)</label>
                <textarea className="ci-input" rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: endereço da obra corrigido a pedido do Jurídico" />
              </div>
            </div>
            <div className="ci-modal-foot">
              <button className="ci-btn ci-btn--ghost" onClick={() => setMotivoModal(false)} disabled={creating}>Voltar</button>
              <button className="ci-btn ci-btn--primary" onClick={() => salvarEdicao(motivo)} disabled={creating || motivo.trim().length < 10}>{creating ? 'Salvando…' : 'Criar nova revisão'}</button>
            </div>
          </div>
        </div>
      )}
      {sendRec && <CISendModal record={sendRec} onClose={() => { const r = sendRec; setSendRec(null); setS(window.CI.defaultState()); setStep(0); onCreated && onCreated(r); }} onSent={() => {}} />}
    </div>
  );
}

/* ============================================================
   DASHBOARD — listagem dos contratos, timeline, auditoria
   ============================================================ */
function CIBadge({ status }) {
  const st = window.CIStore.STATUS[status] || window.CIStore.STATUS.rascunho;
  return <span className={'ci-badge ci-badge--' + st.tone}><span className="ci-badge-dot"></span>{st.label}</span>;
}

/* 29/09 — indicador "respondeu por e-mail" (mesma investigação/correção do
   Contrato de Venda, ver CVEmailRespondidoBadge em contrato-venda.jsx).
   Só usa `referencia_id` (aponta pra ESTE contrato) — de propósito sem
   fallback por numero_cotacao, porque o mesmo numero_cotacao é
   compartilhado por RFQ/Proposta/Contrato de Venda/Contrato Instalador do
   mesmo negócio — um match só por numero_cotacao não sabe dizer se a
   resposta é sobre ESTE contrato ou outro documento da mesma cotação. */
function CIEmailRespondidoBadge({ contratoId }) {
  const [temResposta, setTemResposta] = React.useState(false);
  React.useEffect(() => {
    let cancelado = false;
    setTemResposta(false);
    const sb = window.__VP_SB && window.__VP_SB.sb;
    if (!sb || !contratoId) return;
    sb.from('emails_projeto').select('id', { count: 'exact', head: true })
      .eq('direcao', 'entrada').is('excluido_em', null).eq('referencia_id', String(contratoId))
      .then(({ count }) => { if (!cancelado) setTemResposta((count || 0) > 0); })
      .catch(() => { if (!cancelado) setTemResposta(false); });
    return () => { cancelado = true; };
  }, [contratoId]);
  if (!temResposta) return null;
  return (
    <span className="ci-badge ci-badge--blue" style={{ marginLeft: 6 }} title="Existe e-mail recebido vinculado a este contrato (Message-ID)">
      <span className="ci-badge-dot"></span>Respondeu por e-mail
    </span>
  );
}

const CI_TL_SEQ = ['rascunho', 'enviado', 'visualizado', 'assinado'];

function CITimeline({ rec, onVer }) {
  const byStatus = {};
  window.CIStore.logDaRevisaoAtual(rec).forEach(l => { byStatus[l.status] = l; });
  const terminal = (rec.status === 'expirado' || rec.status === 'recusado' || rec.status === 'rescindido') ? rec.status : null;
  const curIdx = CI_TL_SEQ.indexOf(rec.status);
  const steps = CI_TL_SEQ.map((sid, i) => {
    const st = window.CIStore.STATUS[sid];
    const entry = byStatus[sid];
    let cls = 'pending';
    if (entry) cls = (i === curIdx && !terminal) ? 'current' : 'done';
    if (terminal && i <= curIdx) cls = 'done';
    return { st, entry, cls };
  });
  if (terminal) {
    const st = window.CIStore.STATUS[terminal];
    steps.push({ st, entry: byStatus[terminal], cls: 'current' });
  }
  return (
    <div className="ci-timeline">
      {steps.map((s, i) => (
        <div key={i} className={'ci-tl-step ' + s.cls}>
          <div className="ci-tl-rail">
            <div className="ci-tl-dot">{s.entry ? s.st.icon : (i + 1)}</div>
            <div className="ci-tl-line"></div>
          </div>
          <div className="ci-tl-body">
            <div className="ci-tl-title">{s.entry && s.entry.meta && s.entry.meta.anulado ? 'Anulado' : s.st.label}</div>
            <div className="ci-tl-meta">
              {s.entry ? window.CIStore.fmtDateTime(s.entry.at) : 'Pendente'}
              {s.entry && s.entry.meta && s.entry.meta.channel ? ' · ' + (s.entry.meta.channel === 'whatsapp' ? 'WhatsApp' : 'E-mail') : ''}
              {s.entry && s.entry.meta && s.entry.meta.ip ? ' · IP ' + s.entry.meta.ip : ''}
              {/* 01/10 — recusa agora traz quem recusou e o motivo (mesmo
                 achado real do Contrato de Venda, cotação 955/AKAI) */}
              {s.entry && s.entry.meta && s.entry.meta.nome ? ' · Por ' + s.entry.meta.nome : ''}
              {s.entry && s.entry.meta && s.entry.meta.motivo ? <div>Motivo: {s.entry.meta.motivo}</div> : ''}
              {s.entry && onVer ? <div><button type="button" className="ci-mini-btn" onClick={() => onVer(null)}>Visualizar documento</button></div> : null}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function CIAuditRow({ k, v }) {
  return <div className="ci-audit-row"><span className="k">{k}</span><span className="v">{v || '—'}</span></div>;
}

/* Contrato anulado: "Reenviar" gera link NOVO (o antigo fica expirado) antes de abrir o envio. */
async function ciReenviar(rec, abrir) {
  try {
    if (rec.status === 'expirado' && rec.audit && rec.audit.anulacao) {
      const novo = await window.CIStore.reabrirAnulado(rec.id);
      abrir(novo);
    } else {
      abrir(rec);
    }
  } catch (e) {
    alert('Não foi possível gerar o novo link: ' + (e.message || e));
  }
}

/* "Assinaturas digitais" (a Contratada/instalador, só a revisão ATUAL) + fila
   da VerticalParts p/ renderizar o documento — mesma montagem que CIDocViewer
   já faz pra "Visualizar documento", reaproveitada pro "Baixar contrato". */
async function ciAssinaturasEFila(rec) {
  const au = rec.audit || {};
  const assinaturas = au.signedAt
    ? [{ papel: 'Contratada (instalador)', nome: au.signerName || '', em: au.signedAt, dispositivo: au.signDevice, ip: au.signIp, hash: au.hash, token: rec.token, imagem: /^data:image\//.test(au.signatureData || '') ? au.signatureData : null }]
    : [];
  let fila = [];
  try { fila = (await window.DocumentoSignatariosStore.listarPorDocumento('contrato_instalador', rec.id) || []).filter((x) => x.status !== 'expirado'); }
  catch (_) { fila = []; }
  return { assinaturas, fila };
}

/* Botão "Baixar contrato" (download em PDF) — 30/10/2026.
   Não há motor react-pdf pra este contrato (diferente de Contrato de Venda/
   Proposta); reaproveita o MESMO renderizador (`CIContractPreview`) já usado
   em "Visualizar documento"/impressão nativa, montado fora da tela com a
   classe `.ci-print-doc` já existente (posição absoluta, não `display:none` —
   precisa de layout de verdade pro html2canvas capturar, mesmo motivo
   documentado no CSS pro print da página pública), e gera um PDF de verdade
   com html2canvas + jsPDF, paginando por bloco atômico (cláusula, bloco de
   assinatura, bloco de assinaturas digitais, testemunhas) — nunca corta um
   desses ao meio entre 2 páginas. Mesmo algoritmo do "Salvar PDF" da Ficha
   Técnica (`ficha-tecnica.jsx`), só com as classes do documento do Instalador.
   Funciona em qualquer status (inclusive assinado, trazendo o bloco de
   assinaturas digitais com IP/dispositivo/hash — REGRA TRAVADA, ver
   CLAUDE.md) — nada aqui grava ou altera nada no banco. */
async function ciBaixarPdf(recLeve) {
  if (!window.html2canvas || !window.jspdf) {
    window.toast ? window.toast('Biblioteca de PDF ainda carregando — tente de novo em instantes.', 'warning') : alert('Biblioteca de PDF ainda carregando — tente de novo em instantes.');
    return;
  }
  let container = null;
  let root = null;
  try {
    // o painel (lista) não carrega doc/form_state — busca o registro completo
    let rec = recLeve;
    if (!rec || !rec.doc) rec = await window.CIStore.getById(recLeve.id);
    if (!rec || !rec.doc || !rec.doc.clauses) throw new Error('Documento ainda não disponível para este contrato.');

    const { assinaturas, fila } = await ciAssinaturasEFila(rec);

    container = document.createElement('div');
    container.className = 'ci-print-doc';
    document.body.appendChild(container);
    root = ReactDOM.createRoot(container);
    await new Promise((resolve) => {
      root.render(<window.CIContractPreview doc={rec.doc} assinaturas={assinaturas} fila={fila} />);
      // 2 ticks de rAF pro React montar e o layout "de verdade" assentar antes
      // do html2canvas capturar (mesmo cuidado do "Salvar PDF" da Ficha Técnica).
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    });

    const sheetEl = container.querySelector('.ci-doc-sheet');
    if (!sheetEl) throw new Error('Não foi possível montar o documento para exportação.');

    // Contrato longo existe de verdade (já teve 1 de 16 páginas, ver o
    // comentário de assinar-app.jsx sobre o "contrato de 16 páginas") —
    // capturar tudo num canvas só, sempre em scale:2, passaria do limite real
    // de altura de canvas do Chromium (~32.767 px) bem no contrato em que
    // mais importa ter o PDF. Reduz a escala só o necessário pra nunca estourar
    // esse teto; a paginação abaixo deriva tudo do canvas de verdade (pxPerMm/
    // pageHeightPx), então se adapta sozinha a qualquer escala usada aqui.
    const sheetBox = sheetEl.getBoundingClientRect();
    const MAX_CANVAS_ALTURA_PX = 28000;
    const scale = Math.min(2, MAX_CANVAS_ALTURA_PX / Math.max(1, sheetBox.height));
    const canvas = await window.html2canvas(sheetEl, { scale, useCORS: true, backgroundColor: '#ffffff', logging: false });
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    const pw = pdf.internal.pageSize.getWidth();
    const ph = pdf.internal.pageSize.getHeight();
    const pxPerMm = canvas.width / pw;
    const pageHeightPx = Math.round(ph * pxPerMm);

    // blocos "atômicos" — nunca partidos ao meio entre 2 páginas
    const cssToCanvas = canvas.width / sheetBox.width;
    const atoms = Array.from(sheetEl.querySelectorAll('.ci-doc-clause, .ci-doc-sign-block, .ci-doc-digital, .ci-doc-witness, .ci-doc-selo'))
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { top: Math.round((r.top - sheetBox.top) * cssToCanvas), bottom: Math.round((r.bottom - sheetBox.top) * cssToCanvas) };
      })
      .filter((a) => a.bottom > 0)
      .sort((a, b) => a.top - b.top);

    const finalCuts = [0];
    let pageStart = 0;
    for (const atom of atoms) {
      if (atom.bottom <= pageStart) continue;
      if (atom.bottom - pageStart > pageHeightPx) {
        if (atom.top > pageStart) { finalCuts.push(atom.top); pageStart = atom.top; }
        while (atom.bottom - pageStart > pageHeightPx) { pageStart += pageHeightPx; finalCuts.push(pageStart); }
      }
    }
    finalCuts.push(canvas.height);
    if (finalCuts.length > 2) {
      const lastH = finalCuts[finalCuts.length - 1] - finalCuts[finalCuts.length - 2];
      if (lastH < pageHeightPx * 0.25) finalCuts.splice(finalCuts.length - 2, 1);
    }

    let first = true;
    for (let i = 1; i < finalCuts.length; i++) {
      const cursor = finalCuts[i - 1];
      const cut = finalCuts[i];
      const sliceH = cut - cursor;
      if (sliceH <= 0) continue;
      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = canvas.width;
      sliceCanvas.height = sliceH;
      const ctx = sliceCanvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
      ctx.drawImage(canvas, 0, cursor, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
      const sliceData = sliceCanvas.toDataURL('image/jpeg', 0.97);
      if (!first) pdf.addPage();
      first = false;
      const naturalH = sliceH / pxPerMm;
      const drawH = Math.min(ph, naturalH);
      const drawW = pw * (drawH / naturalH);
      const offsetX = (pw - drawW) / 2;
      pdf.addImage(sliceData, 'JPEG', offsetX, 0, drawW, drawH, undefined, 'FAST');
    }

    const nomeBase = (rec.numero_documento || 'Contrato').replace(/[\\/:*?"<>|]+/g, '-');
    pdf.save(nomeBase + '-Contrato.pdf');
  } catch (e) {
    console.error('PDF do Contrato do Instalador falhou:', e);
    window.toast ? window.toast('Não foi possível gerar o PDF: ' + (e.message || e), 'error') : alert('Não foi possível gerar o PDF: ' + (e.message || e));
  } finally {
    if (root) root.unmount();
    if (container) container.remove();
  }
}

/* Fila de assinaturas da VerticalParts depois que o Contratado assinou (16/10/2026): Diego → Juliana → Maurício. Só leitura + reenviar o aviso da vez. */
function CIFilaAssinaturas({ rec, podeEditar }) {
  const [linhas, setLinhas] = _ciUS([]);
  const [msg, setMsg] = _ciUS('');
  const carregar = async () => {
    try { setLinhas(await window.DocumentoSignatariosStore.listarPorDocumento('contrato_instalador', rec.id) || []); } catch (_) { setLinhas([]); }
  };
  _ciUE(() => { carregar(); }, [rec.id, rec.status]);
  const ativas = linhas.filter((l) => l.status !== 'expirado');
  if (!ativas.length) return null;
  const situacao = (l) => l.status === 'assinado' ? '✅ assinado' : l.status === 'recusado' ? '❌ recusou' : l.liberada_em ? '⏳ é a vez' : 'aguardando';
  const reenviar = async () => {
    setMsg('');
    try { const r = await window.DocumentoSignatariosStore.reenviarAvisoVezInstalador(rec.id); setMsg('Aviso reenviado para ' + r.para + '.'); }
    catch (e) { setMsg(e.message || String(e)); }
  };
  const haVez = ativas.some((l) => l.liberada_em && ['enviado', 'visualizado'].includes(l.status));
  return (
    <div className="ci-drawer-sec">
      <h3 className="ci-drawer-sec-title">Assinaturas da VerticalParts (em sequência)</h3>
      <div className="ci-audit-rows">
        <CIAuditRow k="1. Contratada (instalador)" v={rec.status === 'assinado' ? '✅ assinado' : '—'} />
        {ativas.map((l) => (
          <CIAuditRow key={l.id} k={(l.ordem + 1) + '. ' + l.papel + ' — ' + l.nome} v={situacao(l) + (l.signed_at ? ' em ' + window.CIStore.fmtDateTime(l.signed_at) : '')} />
        ))}
      </div>
      {podeEditar && haVez && <div className="ci-drawer-actions" style={{ marginTop: 8 }}><button className="ci-btn ci-btn--ghost" onClick={reenviar}>Reenviar aviso da vez</button></div>}
      {msg && <div className="ci-legal-note">{msg}</div>}
    </div>
  );
}

/* Distrato de Contrato do Instalador (30/10/2026) — rescisão motivada e
   bilateral de um contrato JÁ ASSINADO (com execução parcial, inclusive
   parcela paga). Mesmo padrão visual/estrutural de CIFilaAssinaturas, só
   trocando a fonte (contratos_instalador_distratos / CIDistratoStore). */
function CIFilaDistrato({ distrato, podeEditar, onMsg }) {
  const [linhas, setLinhas] = _ciUS([]);
  _ciUE(() => {
    let vivo = true;
    window.CIDistratoStore.fila(distrato.token).then((l) => { if (vivo) setLinhas(l || []); });
    return () => { vivo = false; };
  }, [distrato.id, distrato.status]);
  const ativas = linhas.filter((l) => l.status !== 'expirado');
  if (!ativas.length) return null;
  const situacao = (l) => l.status === 'assinado' ? '✅ assinado' : l.status === 'recusado' ? '❌ recusou' : l.liberada ? '⏳ é a vez' : 'aguardando';
  const haVez = ativas.some((l) => l.liberada && ['enviado', 'visualizado'].includes(l.status));
  const reenviar = async () => {
    try { const r = await window.CIDistratoStore.reenviarAvisoVez(distrato.id); onMsg('Aviso reenviado para ' + r.para + '.'); }
    catch (e) { onMsg(e.message || String(e)); }
  };
  return (
    <div style={{ marginTop: 6, marginBottom: 6 }}>
      <div className="ci-audit-rows">
        <CIAuditRow k="1. Contratada (instalador)" v={distrato.status === 'assinado' || distrato.assinaturas_completas_em ? '✅ assinado' : '—'} />
        {ativas.map((l) => (
          <CIAuditRow key={l.ordem} k={(l.ordem + 1) + '. ' + l.papel + ' — ' + l.nome} v={situacao(l) + (l.signed_at ? ' em ' + window.CIDistratoStore.fmtDateTime(l.signed_at) : '')} />
        ))}
      </div>
      {podeEditar && haVez && <button type="button" className="ci-mini-btn" onClick={reenviar}>Reenviar aviso da vez</button>}
    </div>
  );
}

/* Modal "Gerar Distrato": motivo obrigatório + transferência opcional do
   valor já recebido pelo montador pra um contrato novo (troca de obra). */
function ModalGerarDistrato({ rec, onClose, onGerado }) {
  const [motivo, setMotivo] = _ciUS('');
  const [transferir, setTransferir] = _ciUS(false);
  const [buscaDestino, setBuscaDestino] = _ciUS('');
  const [opcoesDestino, setOpcoesDestino] = _ciUS([]);
  const [destino, setDestino] = _ciUS(null); // {id, numero_documento, contratada_nome}
  const [valorTransfer, setValorTransfer] = _ciUS('');
  const [enviando, setEnviando] = _ciUS(false);
  const [erro, setErro] = _ciUS('');

  /* Prefill do valor a transferir: soma das parcelas já PAGAS deste contrato
     — "o valor que ele recebeu na obra A", como o usuário descreveu o caso. */
  _ciUE(() => {
    if (!transferir || valorTransfer) return undefined;
    let vivo = true;
    (async () => {
      try {
        const parcelas = window.ContratoInstaladorParcelasStore ? await window.ContratoInstaladorParcelasStore.listarParcelas(rec.id) : [];
        if (!vivo) return;
        const pago = (parcelas || []).filter((p) => p.status === 'paga').reduce((t, p) => t + (Number(p.valor) || 0), 0);
        if (pago > 0) setValorTransfer(pago.toFixed(2).replace('.', ','));
      } catch (_) { /* best-effort — a pessoa digita na mão se falhar */ }
    })();
    return () => { vivo = false; };
  }, [transferir, rec.id]);

  /* Busca do contrato de destino (nova obra do montador) entre os demais contratos do painel. */
  _ciUE(() => {
    if (!transferir) { setOpcoesDestino([]); return undefined; }
    const q = buscaDestino.trim().toLowerCase();
    if (q.length < 2) { setOpcoesDestino([]); return undefined; }
    let vivo = true;
    (async () => {
      try {
        const lista = await window.CIStore.listPainel();
        if (!vivo) return;
        const filtradas = (lista || [])
          .filter((c) => c.id !== rec.id && c.status !== 'rascunho')
          .filter((c) => (c.numero_documento || '').toLowerCase().includes(q) || (c.contratada_nome || '').toLowerCase().includes(q) || (c.objeto_resumo || '').toLowerCase().includes(q))
          .slice(0, 8);
        setOpcoesDestino(filtradas);
      } catch (_) { setOpcoesDestino([]); }
    })();
    return () => { vivo = false; };
  }, [transferir, buscaDestino]);

  const podeEnviar = motivo.trim().length >= 10 && (!transferir || (!!destino && window.CI.moedaParaNumero(valorTransfer) > 0));

  const confirmar = async () => {
    if (!podeEnviar || enviando) return;
    setEnviando(true);
    setErro('');
    try {
      const transferencia = (transferir && destino)
        ? { contrato_destino_id: destino.id, contrato_destino_numero: destino.numero_documento, valor: window.CI.moedaParaNumero(valorTransfer) }
        : null;
      /* Lido ANTES de criar o registro: se falhar, não sobra distrato pela metade. */
      const padrao = await window.ContratoPadraoStore.copiaParaContratoNovo('distrato');
      const { id: distratoId, numero_documento: numeroDoc } = await window.CIDistratoStore.gerar(rec.id, motivo.trim(), transferencia);
      // a lista do painel não carrega form_state — busca o registro completo se precisar (mesmo cuidado de ciBaixarPdf)
      let contratoCompleto = rec;
      if (!contratoCompleto || !contratoCompleto.form_state) contratoCompleto = (await window.CIStore.getById(rec.id)) || rec;
      // Data da assinatura do DISTRATO é HOJE, não a data gravada no form_state do
      // contrato original (essa é a data em que o contrato original foi assinado,
      // sempre anterior — o distrato é um ato novo). Cidade mantém a do original.
      const hoje = new Date();
      const sDistrato = { ...(contratoCompleto.form_state || {}),
        dataDia: window.CI.pad2(hoje.getDate()), dataMes: window.CI.MESES[hoje.getMonth()], dataAno: String(hoje.getFullYear()) };
      const doc = window.CI.buildDistratoContract(sDistrato, {
        motivo: motivo.trim(), transferencia, padrao,
        valorTotal: rec.valor_total, numeroContrato: rec.numero_documento, objetoResumo: rec.objeto_resumo,
      }, numeroDoc);
      await window.CIDistratoStore.enviar(distratoId, doc);
      onGerado();
    } catch (e) {
      setErro(e.message || String(e));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="ci-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget && !enviando) onClose(); }}>
      <div className="ci-modal" style={{ maxWidth: 560, width: '92vw' }}>
        <div className="ci-modal-head">
          <div><h2>Gerar Distrato</h2><p>{rec.numero_documento} — {rec.contratada_nome}</p></div>
          <button className="ci-modal-x" onClick={onClose} disabled={enviando}>✕</button>
        </div>
        <div className="ci-modal-body">
          <div className="ci-cond-alert"><span className="ci-cond-dot"></span>
            O Distrato é assinado primeiro pela Contratada (link próprio), seguido da ciência — na mesma sequência de hoje — de Diego (CEO), Juliana e Maurício. Quando todos assinarem, este contrato vira <b>Distratado</b>: as parcelas ainda pendentes são canceladas (as já pagas ficam quitadas, sem restituição) e novos lançamentos ficam bloqueados.
          </div>
          <div className="ci-field" style={{ marginTop: 10 }}>
            <label>Justificativa / Motivo do distrato (obrigatório, mínimo 10 letras)</label>
            <textarea className="ci-input" rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: o montador não pôde concluir a obra e foi substituído" />
          </div>
          <div className="ci-field" style={{ marginTop: 10 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 400 }}>
              <input type="checkbox" checked={transferir} onChange={(e) => { setTransferir(e.target.checked); if (!e.target.checked) { setDestino(null); setValorTransfer(''); setBuscaDestino(''); } }} />
              O montador trocou de obra: o valor já recebido aqui deve ser aproveitado em outro contrato
            </label>
          </div>
          {transferir && (
            <>
              <div className="ci-field" style={{ marginTop: 10 }}>
                <label>Contrato de destino (nova obra)</label>
                {destino
                  ? <div className="ci-legal-note">{destino.numero_documento} — {destino.contratada_nome} <button type="button" className="ci-mini-btn" onClick={() => setDestino(null)}>trocar</button></div>
                  : (
                    <>
                      <input className="ci-input" value={buscaDestino} onChange={(e) => setBuscaDestino(e.target.value)} placeholder="Busque por nº do contrato, montador ou obra…" />
                      {opcoesDestino.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
                          {opcoesDestino.map((c) => (
                            <button key={c.id} type="button" className="ci-mini-btn" style={{ textAlign: 'left' }}
                              onClick={() => { setDestino(c); setOpcoesDestino([]); setBuscaDestino(''); }}>
                              {c.numero_documento} — {c.contratada_nome}{c.objeto_resumo ? ' · ' + c.objeto_resumo : ''}
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
              </div>
              <div className="ci-field" style={{ marginTop: 10 }}>
                <label>Valor a transferir (R$)</label>
                <input className="ci-input" value={valorTransfer} onChange={(e) => setValorTransfer(e.target.value)} placeholder="0,00" />
              </div>
            </>
          )}
          {erro && <div className="ci-legal-note" style={{ color: '#b00020' }}>{erro}</div>}
        </div>
        <div className="ci-modal-foot">
          <button className="ci-btn ci-btn--ghost" onClick={onClose} disabled={enviando}>Cancelar</button>
          <button className="ci-btn ci-btn--primary" onClick={confirmar} disabled={!podeEnviar || enviando}>{enviando ? 'Gerando…' : 'Gerar e enviar Distrato'}</button>
        </div>
      </div>
    </div>
  );
}

/* Seção "Distrato" do painel do contrato: mostra o(s) distrato(s) já gerados
   (histórico — ver CIDistratoStore) e, sem nenhum ativo e o contrato
   ASSINADO, o botão "Gerar Distrato". */
function CIDistratoSection({ rec, podeEditar, onRefresh }) {
  const [distratos, setDistratos] = _ciUS(null); // null = carregando
  const [showModal, setShowModal] = _ciUS(false);
  const [msg, setMsg] = _ciUS('');
  const carregar = async () => {
    if (!window.CIDistratoStore) { setDistratos([]); return; }
    try { setDistratos(await window.CIDistratoStore.listarPorContrato(rec.id)); } catch (_) { setDistratos([]); }
  };
  _ciUE(() => { carregar(); }, [rec.id, rec.status]);
  if (!window.CIDistratoStore) return null;
  if (distratos === null) return null; // carregando — sem seção vazia piscando
  const semAtivo = !distratos.some((d) => d.status !== 'recusado' && d.status !== 'expirado');
  if (!distratos.length && rec.status !== 'assinado') return null; // nada a mostrar e nem sentido gerar ainda
  return (
    <div className="ci-drawer-sec">
      <h3 className="ci-drawer-sec-title">Distrato</h3>
      {!distratos.length && <p className="ci-legal-note">Nenhum distrato gerado para este contrato.</p>}
      {distratos.map((d) => (
        <div key={d.id} style={{ marginBottom: 12 }}>
          <div className="ci-audit-rows">
            <CIAuditRow k={d.numero_documento} v={(window.CIDistratoStore.STATUS[d.status] || {}).label} />
            <CIAuditRow k="Motivo" v={d.motivo} />
            {d.transferencia && d.transferencia.contrato_destino_numero && (
              <CIAuditRow k="Transferência de valor" v={'R$ ' + window.CI.fmtMoeda(d.transferencia.valor) + ' para ' + d.transferencia.contrato_destino_numero} />
            )}
            {d.status === 'recusado' && d.audit && d.audit.refusedBy && <CIAuditRow k="Recusado por" v={d.audit.refusedBy + (d.audit.refusedReason ? ' — ' + d.audit.refusedReason : '')} />}
          </div>
          <CIFilaDistrato distrato={d} podeEditar={podeEditar} onMsg={setMsg} />
          {d.status !== 'rascunho' && <a className="ci-mini-btn" href={window.CIDistratoStore.signUrl(d.token)} target="_blank" rel="noopener">Abrir link de assinatura (Contratada) ↗</a>}
        </div>
      ))}
      {rec.status === 'assinado' && (
        <div className="ci-drawer-actions" style={{ marginTop: 8 }}>
          {podeEditar && semAtivo && <button className="ci-btn ci-btn--ghost" onClick={() => setShowModal(true)}>Gerar Distrato</button>}
          {window.CIRescisaoBotao && <window.CIRescisaoBotao rec={rec} onRefresh={onRefresh} />}
        </div>
      )}
      {msg && <div className="ci-legal-note">{msg}</div>}
      {showModal && (
        <ModalGerarDistrato rec={rec} onClose={() => setShowModal(false)}
          onGerado={() => { setShowModal(false); carregar(); onRefresh && onRefresh(); }} />
      )}
    </div>
  );
}

function CIAuditDrawer({ rec, onClose, onResend, onRefresh, onEditar }) {
  const a = rec.audit || {};
  const [ver, setVer] = _ciUS(undefined);   // undefined = fechado; null = revisão atual; número = revisão anterior
  const [baixando, setBaixando] = _ciUS(false);
  const baixarPdf = async () => {
    if (baixando) return;
    setBaixando(true);
    try { await ciBaixarPdf(rec); } finally { setBaixando(false); }
  };
  const del = async () => {
    if (!window.confirm('Excluir este rascunho? Esta ação não pode ser desfeita.')) return;
    try {
      await window.CIStore.remove(rec.id);
    } catch (e) {
      alert('Não foi possível excluir: ' + (e.message || e));
      return;
    }
    onClose();
    onRefresh();
  };
  const [podeAnular, setPodeAnular] = _ciUS(false);
  _ciUE(() => {
    let vivo = true;
    (async () => {
      try { const ok = await window.PropostaStore.temCapacidade('contrato-instalador', 'editar'); if (vivo) setPodeAnular(!!ok); } catch (_) { if (vivo) setPodeAnular(false); }
    })();
    return () => { vivo = false; };
  }, []);
  const anular = async () => {
    const motivo = window.prompt('ANULAR a assinatura de ' + rec.numero_documento + '?\n\nO link atual deixa de funcionar e o contrato sai do fluxo (nada é apagado, fica no histórico). Depois, troque o montador em Pagamentos a Instaladores > Preços combinados e crie/envie o contrato correto.\n\nMotivo (obrigatório, mínimo 10 letras):');
    if (motivo == null) return;
    try {
      await window.CIStore.anularAssinatura(rec.id, motivo);
    } catch (e) {
      alert('Não foi possível anular: ' + (e.message || e));
      return;
    }
    alert('Contrato anulado. Agora ajuste o montador em "Preços combinados" e gere o novo contrato.');
    onClose();
    onRefresh();
  };
  const valorFmt = rec.valor_total ? 'R$ ' + window.CI.fmtMoeda(rec.valor_total) : '—';
  const signUrl = window.CIStore.signUrl(rec.token);
  const externo = rec.origem === 'externo';
  return (
    <div className="ci-drawer-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ci-drawer">
        {ver !== undefined && <CIDocViewer rec={rec} revisao={ver} onClose={() => setVer(undefined)} />}
        <div className="ci-drawer-head">
          <div>
            <h2>{rec.numero_documento}</h2>
            <div className="ci-drawer-co">{rec.contratada_nome}</div>
            <div style={{ marginTop: 10 }}><CIBadge status={rec.status} /><CIEmailRespondidoBadge contratoId={rec.id}/></div>
          </div>
          <button className="ci-drawer-x" onClick={onClose}>✕</button>
        </div>
        <div className="ci-drawer-body">
          <div className="ci-drawer-sec">
            <h3 className="ci-drawer-sec-title">Linha do tempo</h3>
            <CITimeline rec={rec} onVer={(r) => setVer(r)} />
          </div>
          {externo && window.CIExternoSection && <window.CIExternoSection rec={rec} onRefresh={onRefresh} />}
          <div className="ci-drawer-sec" style={externo ? { display: 'none' } : undefined}>
            <h3 className="ci-drawer-sec-title">Trilha de auditoria</h3>
            <div className="ci-audit">
              <CIAuditRow k="Responsável" v={rec.responsavel_nome} />
              <CIAuditRow k="Objeto" v={rec.objeto_resumo} />
              <CIAuditRow k="Valor" v={valorFmt} />
              <CIAuditRow k="Enviado em" v={window.CIStore.fmtDateTime(rec.sent_at)} />
              <CIAuditRow k="Canal" v={rec.channel === 'whatsapp' ? 'WhatsApp' : rec.channel === 'email' ? 'E-mail' : rec.channel === 'link' ? 'Link copiado' : '—'} />
              <CIAuditRow k="Destinatário" v={rec.recipient && rec.recipient.contact} />
              <CIAuditRow k="Validade do link" v={rec.expires_at ? window.CIStore.fmtDate(rec.expires_at) : '—'} />
              {a.viewedAt && <CIAuditRow k="Visualizado em" v={window.CIStore.fmtDateTime(a.viewedAt)} />}
              {a.viewedAt && <CIAuditRow k="IP (visualização)" v={a.viewIp || 'não capturado'} />}
              {a.viewedAt && <CIAuditRow k="Dispositivo (visualização)" v={a.viewDevice} />}
              {a.signedAt && <CIAuditRow k="Assinado em" v={window.CIStore.fmtDateTime(a.signedAt)} />}
              {a.signedAt && <CIAuditRow k="Signatário" v={a.signerName} />}
              {a.signedAt && <CIAuditRow k="Tipo de assinatura" v={a.signatureType === 'draw' ? 'Desenhada' : 'Digitada'} />}
              {a.signedAt && <CIAuditRow k="IP (assinatura)" v={a.signIp || 'não capturado'} />}
              {a.signedAt && <CIAuditRow k="Dispositivo (assinatura)" v={a.signDevice} />}
              {a.hash && <CIAuditRow k="Hash SHA-256" v={a.hash} />}
            </div>
            {a.signedAt && (
              <div className="ci-legal-note">
                Documento assinado eletronicamente nos termos da MP 2.200-2/2001 e da Lei 14.063/2020.
                A integridade é garantida pelo hash SHA-256 acima.
              </div>
            )}
          </div>
          {(rec.revisoes || []).length > 0 && (
            <div className="ci-drawer-sec">
              <h3 className="ci-drawer-sec-title">Revisões anteriores (histórico imutável)</h3>
              <div className="ci-audit-rows">
                {(rec.revisoes || []).map((x) => (
                  <div key={x.revisao} style={{ marginBottom: 8 }}>
                    <CIAuditRow k={'Revisão ' + x.revisao} v={(window.CIStore.STATUS[x.status] || {}).label + ' · substituída em ' + window.CIStore.fmtDateTime(x.substituida_em) + ' por ' + (x.substituida_por || '—')} />
                    {x.motivo && <CIAuditRow k="Motivo" v={x.motivo} />}
                    {x.audit && x.audit.signedAt && <CIAuditRow k="Assinada por" v={(x.audit.signerName || '') + ' em ' + window.CIStore.fmtDateTime(x.audit.signedAt)} />}
                    <button type="button" className="ci-mini-btn" onClick={() => setVer(x.revisao)}>Visualizar documento</button>
                  </div>
                ))}
              </div>
            </div>
          )}
          {!externo && <CIFilaAssinaturas rec={rec} podeEditar={podeAnular} />}
          {!externo && <CIDistratoSection rec={rec} podeEditar={podeAnular} onRefresh={onRefresh} />}
          {window.CIRescisaoSection && <window.CIRescisaoSection rec={rec} />}
          {!externo && <div className="ci-drawer-sec">
            <h3 className="ci-drawer-sec-title">Ações</h3>
            <div className="ci-drawer-actions">
              <button className="ci-btn ci-btn--ghost" onClick={() => setVer(null)}>Visualizar documento</button>
              <button className="ci-btn ci-btn--ghost" onClick={baixarPdf} disabled={baixando}>{baixando ? 'Gerando PDF…' : '⬇ Baixar contrato'}</button>
              {podeAnular && onEditar && rec.status !== 'rescindido' && <button className="ci-btn ci-btn--ghost" onClick={() => onEditar(rec)}>Editar documento{rec.status === 'rascunho' ? '' : ' (cria nova revisão)'}</button>}
              {rec.status !== 'rascunho' && <a className="ci-btn ci-btn--ghost" href={signUrl} target="_blank" rel="noopener">Abrir link de assinatura ↗</a>}
              {(rec.status === 'enviado' || rec.status === 'visualizado' || rec.status === 'expirado' || rec.status === 'rascunho') &&
                <button className="ci-btn ci-btn--primary" onClick={() => ciReenviar(rec, onResend)}>{rec.status === 'rascunho' ? 'Enviar' : 'Reenviar link'}</button>}
              {rec.status === 'rascunho' && <button className="ci-btn ci-btn--danger" onClick={del}>Excluir rascunho</button>}
              {podeAnular && ['enviado', 'visualizado', 'assinado', 'recusado'].includes(rec.status) && <button className="ci-btn ci-btn--danger" onClick={anular}>Anular assinatura / enviado ao montador errado</button>}
            </div>
          </div>}
        </div>
      </div>
    </div>
  );
}

/* 22/10 (Jurídico, Task 11) — Visualizar documento: a revisão atual ou qualquer revisão anterior (histórico imutável). */
function CIDocViewer({ rec, revisao, onClose }) {
  const atual = rec.revisao || 1;
  const snaps = rec.revisoes || [];
  const [sel, setSel] = _ciUS(revisao == null ? atual : revisao);
  const [filaAtual, setFilaAtual] = _ciUS([]);
  _ciUE(() => {
    let vivo = true;
    window.DocumentoSignatariosStore.listarPorDocumento('contrato_instalador', rec.id)
      .then((l) => { if (vivo) setFilaAtual((l || []).filter((x) => x.status !== 'expirado')); }).catch(() => {});
    return () => { vivo = false; };
  }, [rec.id]);
  const snap = sel === atual ? null : snaps.find((x) => x.revisao === sel);
  const doc = snap ? snap.doc : rec.doc;
  const au = (snap ? snap.audit : rec.audit) || {};
  const fila = snap ? (snap.fila || []) : filaAtual;   // Diego/Juliana/Maurício: a fila viva (atual) ou a guardada na revisão
  const status = snap ? snap.status : rec.status;
  const st = window.CIStore.STATUS[status] || window.CIStore.STATUS.rascunho;
  const assinaturas = au.signedAt
    ? [{ papel: 'Contratada (instalador)', nome: au.signerName || '', em: au.signedAt, dispositivo: au.signDevice, ip: au.signIp, hash: au.hash, token: snap ? snap.token : rec.token, imagem: /^data:image\//.test(au.signatureData || '') ? au.signatureData : null }]
    : [];
  return (
    <div className="ci-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ci-modal" style={{ maxWidth: 920, width: '94vw' }}>
        <div className="ci-modal-head">
          <div>
            <h2>{rec.numero_documento} — revisão {sel}{snap ? ' (substituída)' : ' (atual)'}</h2>
            <p>
              {st.label}{status === 'rascunho' ? ' — minuta, ainda não enviada' : ''}
              {snap ? ` · substituída em ${window.CIStore.fmtDateTime(snap.substituida_em)} por ${snap.substituida_por || '—'}` : ''}
              {snap && snap.motivo ? ` · motivo: ${snap.motivo}` : ''}
              {au.hash ? ` · hash ${String(au.hash).slice(0, 16)}…` : ''}
            </p>
          </div>
          <button className="ci-modal-x" onClick={onClose}>✕</button>
        </div>
        <div className="ci-modal-body" style={{ maxHeight: '74vh', overflow: 'auto' }}>
          {(snaps.length > 0) && (
            <div className="ci-field" style={{ marginBottom: 10 }}>
              <label>Revisão</label>
              <select className="ci-input" value={sel} onChange={(e) => setSel(Number(e.target.value))}>
                {snaps.map((x) => <option key={x.revisao} value={x.revisao}>Revisão {x.revisao} — substituída</option>)}
                <option value={atual}>Revisão {atual} — atual</option>
              </select>
            </div>
          )}
          {doc && doc.clauses ? <window.CIContractPreview doc={doc} assinaturas={assinaturas} fila={fila} /> : <p>Documento indisponível.</p>}
        </div>
      </div>
    </div>
  );
}

function CIDashboard() {
  const [contracts, setContracts] = _ciUS([]);
  const [loading, setLoading] = _ciUS(true);
  const [filter, setFilter] = _ciUS('todos');
  const [query, setQuery] = _ciUS('');
  // Item aberto (drawer de auditoria) na URL — /contrato-instalador/painel/<id>,
  // mesmo padrão de useRotaItem já usado no PCP e no Contrato de Venda.
  const [drawerId, setDrawerId] = window.useRotaItem('contrato-instalador', 'painel');
  const [sendRec, setSendRec] = _ciUS(null);

  const refresh = async () => {
    setLoading(true);
    const list = await window.CIStore.listPainel();
    setContracts(list);
    setLoading(false);
  };

  _ciUE(() => {
    window.CIStore.sweepExpired().then(refresh);
    /* pausa com a aba oculta; ao voltar para a aba atualiza na hora. */
    const t = setInterval(() => { if (!document.hidden) refresh(); }, 15000);
    const vis = () => { if (!document.hidden) refresh(); };
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', vis); };
  }, []);

  const [editRec, setEditRec] = _ciUS(null);
  const [baixandoId, setBaixandoId] = _ciUS(null);
  const baixarPdfDaLinha = async (c) => {
    if (baixandoId) return;
    setBaixandoId(c.id);
    try { await ciBaixarPdf(c); } finally { setBaixandoId(null); }
  };
  const drawerRec = drawerId ? contracts.find(c => c.id === drawerId) : null;
  const [fullRec, setFullRec] = _ciUS(null);   // registro completo (doc, form_state, revisao, revisoes) — a lista do painel não carrega esses campos
  _ciUE(() => {
    if (!drawerId) { setFullRec(null); return undefined; }
    let vivo = true;
    window.CIStore.getById(drawerId).then((r) => { if (vivo) setFullRec(r); });
    return () => { vivo = false; };
  }, [drawerId, drawerRec && drawerRec.status, drawerRec && (drawerRec.log || []).length]);
  const drawerShown = drawerRec ? { ...(fullRec && fullRec.id === drawerRec.id ? fullRec : {}), ...drawerRec } : null;

  const counts = _ciUM(() => {
    const c = { rascunho: 0, enviado: 0, visualizado: 0, assinado: 0 };
    contracts.forEach(x => { if (x.status === 'recusado' || x.status === 'expirado') return; c[x.status] = (c[x.status] || 0) + 1; });
    return c;
  }, [contracts]);

  const filtered = contracts.filter(c => {
    if (filter !== 'todos' && c.status !== filter) return false;
    if (query) {
      const q = query.toLowerCase();
      return ((c.numero_documento || '') + ' ' + (c.contratada_nome || '') + ' ' + (c.responsavel_nome || '')).toLowerCase().includes(q);
    }
    return true;
  });

  const statCards = [
    { id: 'rascunho', tone: 'gray' },
    { id: 'enviado', tone: 'blue' },
    { id: 'visualizado', tone: 'yellow' },
    { id: 'assinado', tone: 'green' },
  ];

  const lastActivity = (c) => {
    const l = (c.log || [])[c.log.length - 1];
    return l ? window.CIStore.relative(l.at) : '';
  };

  return (
    <div className="ci-dash">
      <div className="ci-dash-stats">
        <div className={'ci-stat' + (filter === 'todos' ? ' active' : '')} onClick={() => setFilter('todos')}>
          <div className="ci-stat-top"><span className="ci-stat-num">{contracts.length}</span></div>
          <div className="ci-stat-label">Total</div>
        </div>
        {statCards.map(sc => (
          <div key={sc.id} className={'ci-stat ci-stat--' + sc.tone + (filter === sc.id ? ' active' : '')} onClick={() => setFilter(filter === sc.id ? 'todos' : sc.id)}>
            <div className="ci-stat-top">
              <span className="ci-stat-dot"></span>
              <span className="ci-stat-num">{counts[sc.id] || 0}</span>
            </div>
            <div className="ci-stat-label">{window.CIStore.STATUS[sc.id].label}</div>
          </div>
        ))}
      </div>

      <div className="ci-panel">
        <div className="ci-panel-head">
          <h2>{filter === 'todos' ? 'Todos os contratos' : window.CIStore.STATUS[filter].label}</h2>
          <div className="ci-panel-search">
            <input placeholder="Buscar nº, empresa, responsável…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>
        {loading && contracts.length === 0 ? (
          <div className="ci-empty">Carregando…</div>
        ) : filtered.length === 0 ? (
          <div className="ci-empty">Nenhum contrato {filter !== 'todos' ? 'com este status' : ''}. Crie um novo no gerador.</div>
        ) : (
          <table className="ci-table">
            <thead>
              <tr>
                <th>Contrato</th><th>Objeto</th><th>Valor</th><th>Status</th><th>Atividade</th><th style={{ textAlign: 'right' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(c => (
                <tr key={c.id} onClick={() => setDrawerId(c.id)}>
                  <td><div className="ci-cell-co">{c.contratada_nome}</div><div className="ci-cell-num">{c.numero_documento}{c.origem === 'externo' && <span className="ci-mini-btn" style={{ marginLeft: 6, pointerEvents: 'none' }}>Externo</span>}</div></td>
                  <td><div className="ci-cell-obj">{c.objeto_resumo}</div><div className="ci-cell-resp">{c.responsavel_nome || '—'}</div></td>
                  <td className="ci-cell-val">{c.valor_total ? 'R$ ' + window.CI.fmtMoeda(c.valor_total) : '—'}</td>
                  <td><CIBadge status={c.status} /></td>
                  <td className="ci-cell-time">{lastActivity(c)}</td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <div className="ci-cell-actions">
                      {c.origem === 'externo' ? (
                        <>
                          <button className="ci-icon-btn" title="Visualizar PDF" onClick={() => window.CIExternoStore.abrir(c.id).catch((e) => alert(e.message))}>👁</button>
                          <button className="ci-icon-btn" title="Baixar contrato (PDF)" onClick={() => window.CIExternoStore.baixar(c.id, c.numero_documento).catch((e) => alert(e.message))}>⬇</button>
                        </>
                      ) : (<>
                      <button className="ci-icon-btn" title="Auditoria" onClick={() => setDrawerId(c.id)}>👁</button>
                      <button className="ci-icon-btn" title="Baixar contrato (PDF)" disabled={baixandoId === c.id} onClick={() => baixarPdfDaLinha(c)}>{baixandoId === c.id ? '⏳' : '⬇'}</button>
                      {c.status !== 'rascunho' && <a className="ci-icon-btn" title="Abrir assinatura" href={window.CIStore.signUrl(c.token)} target="_blank" rel="noopener">🔗</a>}
                      {(c.status === 'enviado' || c.status === 'visualizado' || c.status === 'rascunho' || c.status === 'expirado') &&
                        <button className="ci-mini-btn" onClick={() => ciReenviar(c, (r) => { setSendRec(r); refresh(); })}>{c.status === 'rascunho' ? 'Enviar' : 'Reenviar'}</button>}
                      </>)}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {drawerRec && <CIAuditDrawer rec={drawerShown} onClose={() => setDrawerId(null)} onResend={(r) => setSendRec(r)} onRefresh={refresh}
        onEditar={async (r) => { const f = await window.CIStore.getById(r.id); if (!f) { alert('Contrato não encontrado.'); return; } setDrawerId(null); setEditRec(f); }} />}
      {editRec && (
        <div className="ci-edit-overlay">
          <CIWizard editando={editRec} onCancelEdit={() => setEditRec(null)}
            onSaved={(r) => { setEditRec(null); refresh(); setDrawerId(editRec.id);
              window.toast?.(r.nova_revisao ? ('Revisão ' + r.revisao + ' criada em rascunho. Para enviar, clique em "Enviar" (o aval já dado continua valendo).' + (r.aviso ? ' ' + r.aviso : '')) : 'Rascunho atualizado.', r.aviso ? 'warning' : 'success'); }} />
        </div>
      )}
      {sendRec && <CISendModal record={sendRec} onClose={() => setSendRec(null)} onSent={refresh} />}
    </div>
  );
}

/* ============================================================
   PAGE — abas Wizard (novo) / Dashboard (painel)
   ============================================================ */
function ContratoInstaladorPage() {
  // Aba (Painel/Novo) na URL — /contrato-instalador/novo, mesmo padrão de
  // useRouteTab já usado no PCP/Almoxarifado/Contrato de Venda.
  const [tab, setTab] = window.useRouteTab('contrato-instalador', 'painel', ['painel', 'novo', 'padrao']);
  const podePadrao = window.useContratoPadraoAlcada?.();
  const [versao, setVersao] = _ciUS(0);   // recarrega o painel depois de subir um contrato externo
  return (
    <EnterprisePageBase
      module="JURÍDICO"
      page="Contrato Instalador"
      title="CONTRATO INSTALADOR"
      subtitle="Contrato de prestação de serviços para terceiros / montadores · assinatura digital com auditoria"
      actions={
        <div className="ci-page-actions">
          <button className={'ci-tab' + (tab === 'painel' ? ' on' : '')} onClick={() => setTab('painel')}>▦ Painel</button>
          <button className={'ci-tab' + (tab === 'novo' ? ' on' : '')} onClick={() => setTab('novo')}>+ Novo contrato</button>
          {podePadrao && <button className={'ci-tab' + (tab === 'padrao' ? ' on' : '')} onClick={() => setTab('padrao')}>§ Contrato padrão</button>}
          {window.CIExternoBotao && <window.CIExternoBotao onFeito={() => { setTab('painel'); setVersao((v) => v + 1); }} />}
        </div>
      }
    >
      {tab === 'padrao' ? (podePadrao ? <window.ContratoPadraoInstalador /> : podePadrao === false ? <p>Sem permissão para mudar o contrato padrão.</p> : null)
        : tab === 'painel' ? <CIDashboard key={versao} /> : <CIWizard onCreated={() => setTab('painel')} />}
    </EnterprisePageBase>
  );
}

/* Fallback: se o host não definiu EnterprisePageBase, usa wrapper simples */
function EnterprisePageBase(props) {
  if (window.EnterprisePageBase && window.EnterprisePageBase !== EnterprisePageBase) {
    return window.EnterprisePageBase(props);
  }
  return (
    <div className="ci-page">
      <div className="ci-page-head">
        <div className="ci-page-titles">
          <div className="ci-page-kicker">{props.module} · {props.page}</div>
          <h1 className="ci-page-title">{props.title}</h1>
          {props.subtitle && <p className="ci-page-sub">{props.subtitle}</p>}
        </div>
        {props.actions ? <div className="ci-page-actions-wrap">{props.actions}</div> : null}
      </div>
      <div className="ci-page-body">{props.children}</div>
    </div>
  );
}

window.ContratoInstaladorPage = ContratoInstaladorPage;
