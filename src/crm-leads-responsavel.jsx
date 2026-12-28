/* CRM › Leads — campo "Responsável" escolhido na lista de vendedores (window.CRMLeadResponsavel).
   Se a lista não vier (erro ou banco sem a função), volta ao texto livre de antes. */
function useCLVendedores() {
  const [lista, setLista] = React.useState(null); // null = carregando, [] = indisponível
  React.useEffect(() => {
    let vivo = true;
    window.CrmLeadsTrilhaStore.vendedores()
      .then((l) => { if (vivo) setLista(l); })
      .catch((e) => { console.warn('[crm] lista de vendedores indisponível:', e); if (vivo) setLista([]); });
    return () => { vivo = false; };
  }, []);
  return lista;
}

function CLResponsavel({ lista, nome, email, onChange }) {
  const rotulo = <label className="up-eyebrow muted">Responsável (Comercial) *</label>;
  if (lista === null) {
    return <div className="stack" style={{ gap: 4 }}>{rotulo}<select className="input" disabled><option>Carregando vendedores…</option></select></div>;
  }
  if (!lista.length) {
    return (
      <div className="stack" style={{ gap: 4 }}>
        {rotulo}
        <input className="input" type="text" value={nome} placeholder="Nome do vendedor" onChange={(e) => onChange(e.target.value, '')}/>
        <span style={{ fontSize: 11.5, color: 'var(--fg3)' }}>A lista de vendedores não carregou; digite o nome.</span>
      </div>
    );
  }
  const escolhido = window.CrmLeadsTrilhaCalc.acharVendedor(lista, { owner: nome, owner_email: email });
  return (
    <div className="stack" style={{ gap: 4 }}>
      {rotulo}
      <select className="input" aria-label="Responsável (Comercial)" value={escolhido ? escolhido.email : ''}
        onChange={(e) => { const v = lista.find((x) => x.email === e.target.value); onChange(v ? v.nome : '', v ? v.email : ''); }}>
        <option value="">Selecione…</option>
        {lista.map((v) => <option key={v.email} value={v.email}>{v.nome}</option>)}
      </select>
      {nome && !escolhido && <span style={{ fontSize: 11.5, color: 'var(--vp-danger)' }}>Hoje está "{nome}", que não está na lista.</span>}
    </div>
  );
}

Object.assign(window, { useCLVendedores, CRMLeadResponsavel: CLResponsavel });
