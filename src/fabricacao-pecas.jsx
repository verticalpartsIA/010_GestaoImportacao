/* ============================================================
   fabricacao-pecas.jsx — peças comuns da tela Fabricação (hub) e da tela da oficina (celular): ícones, selo, barra, aviso de erro com
   "Tentar de novo", formulário de problema e o controle de gravação. Regra da casa: nada aparece marcado antes de o banco confirmar.
   window.FabPecas
   ============================================================ */
(function () {
  'use strict';
  const S = () => window.FabSituacao;
  const TRACOS = {
    ok: 'M4 12l5 5L20 6', alerta: 'M12 4 2.5 20h19zM12 10v4M12 17v.5', volta: 'M15 5l-7 7 7 7', imp: 'M7 8V3h10v5M7 17H4v-7h16v7h-3M7 14h10v7H7z',
    cel: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2', pausa: 'M9 5v14M15 5v14', nao: 'M6 6l12 12M18 6 6 18',
  };
  const Ico = ({ n }) => <svg className="fab-i" viewBox="0 0 24 24" aria-hidden="true"><path d={TRACOS[n]} /></svg>;
  const Selo = ({ tom, ico, children }) => <span className={'fab-selo' + (tom ? ' t-' + tom : '')}>{ico && <Ico n={ico} />}{children}</span>;
  const Barra = ({ pct, tom, rotulo }) => <div className={'fab-barra' + (tom === 'par' ? ' t-par' : tom ? ' ' + tom : '')} role="img" aria-label={rotulo || `${pct}%`}><i style={{ width: pct + '%' }} /></div>;

  const dia = (v) => { const d = S().dataPura(v); return d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : ''; };
  const quando = (v) => { if (!v) return ''; const d = new Date(v); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
  const num = (v) => (v == null || v === '' ? '' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 3 }));
  /* "1,5" e "1.5" valem 1,5; vazio ou texto devolve null. */
  const lerNumero = (t) => { const s = String(t == null ? '' : t).trim().replace(',', '.'); return /^\d+(\.\d+)?$/.test(s) ? Number(s) : null; };

  function Erro({ erro, onFechar }) {
    if (!erro) return null;
    return (
      <div className="fab-aviso t-er fab-nprint" role="alert">
        <Ico n="alerta" /><div><b>Não gravou</b>{erro.msg}</div>
        {erro.repetir && <button className="fab-b" onClick={erro.repetir}>Tentar de novo</button>}
        <button className="fab-b l" onClick={onFechar}>Fechar</button>
      </div>
    );
  }

  /* Uma gravação por vez. gravar(chave, fn, { ok, repetir }): `chave` diz qual botão mostra "Gravando…". Em falha sem resposta, oferece repetir:
     só se usa onde repetir não duplica (o banco ignora a segunda marca). Depois do erro recarrega, para a tela mostrar o que ficou no banco. */
  function useGravar(aplicar, recarregar) {
    const [gravando, setGravando] = React.useState(null);
    const [erro, setErro] = React.useState(null);
    const vivo = React.useRef(true), ocupado = React.useRef(false);
    React.useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
    const gravar = async (chave, fn, op) => {
      if (ocupado.current) return false;   // dois toques seguidos (luva) contam como um
      ocupado.current = true; setGravando(chave); setErro(null);
      try {
        const r = await fn();
        if (vivo.current && r && r.ordem) aplicar(r.ordem);
        if (vivo.current && op && op.ok) op.ok(r);
        return true;
      } catch (e) {
        if (vivo.current) {
          setErro({ msg: e.message, repetir: e.regra || (op && op.repetir === false) ? null : () => gravar(chave, fn, op) });
          recarregar();
        }
        return false;
      } finally { ocupado.current = false; if (vivo.current) setGravando(null); }
    };
    return { gravando, erro, limparErro: () => setErro(null), gravar };
  }

  /* Carga com repetição a cada 60 s e ao voltar para a aba. Resposta velha (pedida antes de uma gravação ou de outra carga) é ignorada. */
  function useCarga(buscar, chave) {
    const [dados, setDados] = React.useState(undefined);   // undefined = carregando
    const [erro, setErro] = React.useState(null);
    const seq = React.useRef(0), fn = React.useRef(buscar);
    fn.current = buscar;
    const carregar = React.useCallback(async () => {
      const n = ++seq.current;
      try { const d = await fn.current(); if (n === seq.current) { setDados(d); setErro(null); } }
      catch (e) { if (n === seq.current) setErro(e.message); }
    }, []);
    const aplicar = React.useCallback((d) => { seq.current++; setDados(d); setErro(null); }, []);
    React.useEffect(() => {
      setDados(undefined); setErro(null); carregar();
      const t = setInterval(() => { if (!document.hidden) carregar(); }, 60000);
      const v = () => { if (!document.hidden) carregar(); };
      document.addEventListener('visibilitychange', v);
      return () => { seq.current++; clearInterval(t); document.removeEventListener('visibilitychange', v); };
    }, [chave]);
    return { dados, erro, carregar, aplicar };
  }

  /* "Falta peça ou tem problema". A pergunta que importa é se dá para continuar: por isso não tem resposta pronta. */
  function FormProblema({ materiais, grande, gravando, onEnviar, onFechar }) {
    const [codigo, setCodigo] = React.useState(''), [texto, setTexto] = React.useState(''), [para, setPara] = React.useState(null), [erro, setErro] = React.useState('');
    const id = React.useId ? React.useId() : 'fabp';
    const enviar = (ev) => {
      ev.preventDefault();
      if (!codigo.trim() && !texto.trim()) return setErro('Diga qual peça falta ou qual é o problema.');
      if (para === null) return setErro('Responda se dá para continuar.');
      setErro(''); onEnviar({ codigo: codigo.trim(), texto: texto.trim(), para });
    };
    return (
      <form className={'fab-form' + (grande ? ' g' : '')} onSubmit={enviar} noValidate>
        <label htmlFor={id + 'c'}>Peça que falta <span className="fab-fraco">(deixe vazio se for outro problema)</span></label>
        <input id={id + 'c'} className="fab-f" list={id + 'l'} value={codigo} onChange={(e) => setCodigo(e.target.value)} autoComplete="off" placeholder="Código da peça" autoFocus />
        <datalist id={id + 'l'}>{(materiais || []).map((m) => <option key={m.codigo} value={m.codigo}>{m.descricao || ''}</option>)}</datalist>
        <label htmlFor={id + 't'}>O que aconteceu</label>
        <input id={id + 't'} className="fab-f" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={300} placeholder="Exemplo: veio 1, faltam 2" />
        <fieldset><legend>Dá para continuar o trabalho?</legend>
          <div className="fab-esc">
            <label className={para === false ? 'on' : ''}><input type="radio" name={id + 'p'} checked={para === false} onChange={() => setPara(false)} />Sim, dá para continuar</label>
            <label className={para === true ? 'on' : ''}><input type="radio" name={id + 'p'} checked={para === true} onChange={() => setPara(true)} />Não, parou</label>
          </div>
        </fieldset>
        {erro && <p className="fab-nota t-er" role="alert">{erro}</p>}
        <div className="fab-linha"><button className={'fab-b p' + (grande ? ' g' : '')} aria-disabled={!!gravando}>{gravando === 'avisar' ? 'Gravando…' : 'Avisar'}</button><button type="button" className="fab-b l" onClick={onFechar}>Voltar</button></div>
      </form>
    );
  }

  /* Sobra do corte: no hub e na oficina. */
  function Sobra({ sobra, gravando, onSalvar }) {
    const [q, setQ] = React.useState(''), [obs, setObs] = React.useState(''), [msg, setMsg] = React.useState('');
    return (
      <section className="fab-cartao pad"><h2>Sobra do corte</h2>
        <p className="fab-medio">{sobra ? `${num(sobra.quantidade)}${sobra.obs ? `. ${sobra.obs}` : ''}` : 'Nenhuma registrada.'}</p>
        <form className="fab-linha fab-nprint" onSubmit={(e) => { e.preventDefault(); const n = lerNumero(q); if (n === null) return setMsg('Escreva quanto sobrou, em número.'); setMsg(''); onSalvar(n, obs.trim()); }}>
          <input className="fab-f curto" aria-label="Quanto sobrou" inputMode="decimal" placeholder="Quanto" value={q} onChange={(e) => setQ(e.target.value)} />
          <input className="fab-f cresce" aria-label="Onde guardou" placeholder="Onde guardou" maxLength={300} value={obs} onChange={(e) => setObs(e.target.value)} />
          <button className="fab-b" aria-disabled={!!gravando}>{gravando === 'sobra' ? 'Gravando…' : sobra ? 'Trocar' : 'Guardar'}</button></form>
        {msg && <p className="fab-nota t-er" role="alert">{msg}</p>}
      </section>);
  }

  window.FabPecas = { Sobra, Ico, Selo, Barra, Erro, FormProblema, useGravar, useCarga, dia, quando, num, lerNumero };
}());
