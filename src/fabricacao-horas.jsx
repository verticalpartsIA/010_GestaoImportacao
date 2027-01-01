/* ============================================================
   fabricacao-horas.jsx — horas trabalhadas na ordem (31/12/2026). Mesma função e mesmas tabelas do PCP (pcp-hh): quem trabalhou e quantas
   horas. O valor só aparece para quem tem pcp.ver_hh. Vincular a pessoa ao cadastro do Omie continua no PCP.
   window.FabHoras
   ============================================================ */
(function () {
  'use strict';
  const P = window.FabPecas, sb = () => window.__VP_SB.sb;
  async function chamar(corpo) {
    const { data, error } = await sb().functions.invoke('pcp-hh', { body: { ...corpo, solicitante_email: (window.__VP_USER || {}).email } });
    if (error) { let m = 'Sem resposta do servidor. Confira a lista antes de repetir.'; try { m = (await error.context.json()).error || m; } catch (e) { /* mantém */ } throw new Error(m); }
    return data;
  }
  const reais = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  window.FabHoras = function FabHoras({ ordem, pode }) {
    const [lista, setLista] = React.useState(null), [pessoas, setPessoas] = React.useState([]), [custos, setCustos] = React.useState(null);
    const [form, setForm] = React.useState({ id: null, email: '', horas: '' }), [msg, setMsg] = React.useState(null), [ocupado, setOcupado] = React.useState(false);
    const carregar = React.useCallback(async () => {
      const { data, error } = await sb().from('pcp_hh_apontamentos').select('id, colaborador_email, colaborador_nome, horas').eq('ordem_id', ordem.id).order('created_at');
      if (error) { setMsg('Não deu para carregar as horas.'); return; }
      setLista(data || []);
      if (pode.ver_hh && (data || []).length) { try { setCustos((await chamar({ acao: 'custos', ordem_ids: [ordem.id] })).custos || {}); } catch (e) { setCustos(null); } }
    }, [ordem.id, pode.ver_hh]);
    React.useEffect(() => { carregar(); }, [carregar]);
    React.useEffect(() => {
      if (!pode.apontar_hh) return;
      sb().from('colaboradores_vpsistema').select('id, email, nome, departamento').eq('is_active', true).order('nome').then(({ data }) => setPessoas((data || []).map((c) => ({ email: c.email || c.id, nome: c.nome }))));
    }, [pode.apontar_hh]);
    const log = (acao, quem) => window.VPLog && window.VPLog.registrar && window.VPLog.registrar({ modulo: 'Fabricação', acao, alvo: `${ordem.numero} — ${quem}` });
    const enviar = async (corpo, acao, quem) => {
      if (ocupado) return;
      setOcupado(true); setMsg(null);
      try {
        const r = await chamar(corpo);
        setForm({ id: null, email: '', horas: '' }); log(acao, quem);
        if (r && r.custo_calculado === false) setMsg('Horas gravadas. O valor da hora desta pessoa precisa ser ligado ao Omie no PCP.');
      } catch (e) { setMsg(e.message); }
      await carregar(); setOcupado(false);
    };
    const salvar = (ev) => {
      ev.preventDefault();
      const h = P.lerNumero(form.horas);
      if (!form.email || !h) return setMsg('Escolha a pessoa e escreva as horas.');
      const nome = (pessoas.find((x) => x.email === form.email) || {}).nome || form.email;
      enviar(form.id ? { acao: 'editar', apontamento_id: form.id, colaborador_email: form.email, horas: h } : { acao: 'apontar', ordem_id: ordem.id, colaborador_email: form.email, horas: h }, form.id ? 'Alterou horas' : 'Apontou horas', `${nome}: ${P.num(h)} h`);
    };
    const total = (lista || []).reduce((t, a) => t + Number(a.horas), 0);
    const custo = custos && Object.values(custos).reduce((t, c) => t + Number(c.custo || 0), 0);
    if (!pode.apontar_hh && lista && !lista.length) return null;   // quem não aponta não precisa ver um quadro vazio
    return (
      <section className="fab-cartao pad fab-nprint">
        <h2>Horas trabalhadas{total ? `: ${P.num(total)} h` : ''}</h2>
        {pode.ver_hh && custo > 0 && <p className="fab-medio">Custo: {reais(custo)}</p>}
        {!lista && !msg && <p className="fab-medio">Carregando…</p>}
        {(lista || []).map((a) => (
          <div className="fab-hora" key={a.id}>
            <span>{a.colaborador_nome || a.colaborador_email}: <b>{P.num(a.horas)} h</b></span>
            {pode.apontar_hh && <span>
              <button className="fab-b l" disabled={ocupado} onClick={() => setForm({ id: a.id, email: a.colaborador_email, horas: String(a.horas).replace('.', ',') })}>Mudar</button>
              <button className="fab-b l" disabled={ocupado} onClick={() => { if (window.confirm(`Tirar as horas de ${a.colaborador_nome || a.colaborador_email}?`)) enviar({ acao: 'remover', apontamento_id: a.id }, 'Removeu horas', a.colaborador_nome || a.colaborador_email); }}>Tirar</button></span>}
          </div>))}
        {pode.apontar_hh && (
          <form className="fab-linha" onSubmit={salvar}>
            <select className="fab-f cresce" aria-label="Quem trabalhou" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}>
              <option value="">Quem trabalhou</option>{pessoas.map((x) => <option key={x.email} value={x.email}>{x.nome}</option>)}
              {form.email && !pessoas.some((x) => x.email === form.email) && <option value={form.email}>{form.email}</option>}
            </select>
            <input className="fab-f curto" aria-label="Horas" inputMode="decimal" placeholder="Horas" value={form.horas} onChange={(e) => setForm({ ...form, horas: e.target.value })} />
            <button className="fab-b" disabled={ocupado}>{ocupado ? 'Gravando…' : form.id ? 'Salvar' : 'Apontar'}</button>
            {form.id && <button type="button" className="fab-b l" onClick={() => setForm({ id: null, email: '', horas: '' })}>Voltar</button>}
          </form>)}
        {msg && <p className="fab-nota" role="status">{msg}</p>}
      </section>
    );
  };
}());
