/* ============================================================
   contrato-instalador-preview.jsx
   Renderiza o documento (A4) a partir do model do engine.
   Componente compartilhado entre o app (vpprd) e a página
   pública de assinatura (assinar.html).
   ============================================================ */

function CI_ClauseItem({ it, marcar }) {
  /* `marcar`: destaque das cláusulas alteradas, só para conferência dentro do sistema. Quem assina e o PDF não recebem. */
  const alterado = marcar && it.alterado ? ' ci-doc-alterado' : '';
  if (it.bank) {
    return (
      <div className={'ci-doc-item ci-doc-bank' + alterado}>
        <p><span className="ci-doc-n">{it.n}</span>{it.text}</p>
        <div className="ci-doc-bank-grid">
          <div><span>Banco</span><b>{it.bank.banco}</b></div>
          <div><span>Agência</span><b>{it.bank.ag}</b></div>
          <div><span>Conta</span><b>{it.bank.conta}</b></div>
          <div><span>Chave PIX</span><b>{it.bank.pix}</b></div>
        </div>
      </div>
    );
  }
  return (
    <div className={'ci-doc-item' + (it.destaque ? ' ci-doc-destaque' : '') + alterado}>
      <p>{it.n ? <span className="ci-doc-n">{it.n}</span> : null}{it.text}</p>
      {it.list && (
        it.listType === 'alpha'
          ? <ol className="ci-doc-list-alpha">{it.list.map((li, i) => <li key={i}>{li}</li>)}</ol>
          : <ul className="ci-doc-list">{it.list.map((li, i) => <li key={i}>{li}</li>)}</ul>
      )}
    </div>
  );
}

/* REGRA TRAVADA (05/10/2026, ver CLAUDE.md): contrato ASSINADO mostra quem assinou
   digitalmente (papel, nome, data/hora Brasília, dispositivo, IP, hash). `assinaturas`
   = [{papel,nome,em,dispositivo,ip,hash}]; vazio/ausente = documento como sempre foi. */
function CI_fmtDataHora(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/* Assinatura da fila da VerticalParts (Contratante — CEO, Testemunha 1 e 2): nome, data/hora, hash e token, ou "aguardando assinatura". */
function CI_FilaSlot({ f }) {
  if (!f) return null;
  const au = f.audit || {};
  if (f.status !== 'assinado' || !au.signedAt) return <span className="ci-doc-digital-meta ci-doc-fila-aguarda">aguardando assinatura</span>;
  return (
    <div className="ci-doc-digital-item">
      {au.signatureData ? <img className="ci-doc-digital-img" src={au.signatureData} alt={'Assinatura de ' + (au.signerName || f.nome)} /> : <span className="ci-doc-digital-name">{au.signerName || f.nome}</span>}
      <span className="ci-doc-digital-meta">Assinado em {CI_fmtDataHora(au.signedAt)} (horário de Brasília)</span>
      <span className="ci-doc-digital-hash">Hash: {au.hash || ''}</span>
      {f.token && <span className="ci-doc-digital-hash">Token: {f.token}</span>}
    </div>
  );
}

function CIContractPreview({ doc, highlightConditional, assinaturas, fila, marcar }) {
  const filaPorOrdem = (n) => (Array.isArray(fila) ? fila.find((f) => f.ordem === n) : null);
  const ct = doc.contratante;
  const cd = doc.contratada;
  return (
    <div className="ci-doc-sheet" id="ci-contract-doc">
      <div className="ci-doc-head">
        <img className="ci-doc-logo" src="/assets/logo-black-yellow.png" alt="VerticalParts" />
        <div className="ci-doc-meta">
          <span className="ci-doc-meta-label">Nº do Contrato</span>
          <span className="ci-doc-meta-num">{doc.numero}</span>
        </div>
      </div>

      <h1 className="ci-doc-title">{doc.titulo}</h1>
      {marcar && doc.temAlteracoes && <p className="ci-doc-p ci-doc-alterado">Os trechos em vermelho sublinhado são alterações deste contrato. Quem assina e o PDF recebem o texto sem destaque.</p>}

      <p className="ci-doc-p ci-doc-intro">{doc.ehDistrato ? 'Pelo presente instrumento de distrato, as partes a seguir nomeadas:' : 'Pelo presente contrato de prestação de serviços, as partes a seguir nomeadas:'}</p>

      <p className="ci-doc-p">
        <b>{ct.razaoSocial}</b>, inscrita no CNPJ/MF sob o nº {ct.cnpj}, com sede à {ct.endereco}, neste ato representada por <b>{ct.representante}</b>, {ct.repNacionalidade}, {ct.repEstadoCivil}, {ct.repProfissao}, portador do RG: {ct.repRG} e do CPF: {ct.repCPF}, com escritório no endereço acima mencionado, doravante denominada simplesmente <b>CONTRATANTE</b>
      </p>
      <p className="ci-doc-p ci-doc-e">e,</p>
      <p className="ci-doc-p">
        <b>{cd.razao}</b>, inscrita no CNPJ sob o nº {cd.cnpj}, com sede à {cd.endereco}, neste ato representada nos termos de seu ato constitutivo por <b>{cd.responsavel}</b>, {cd.nacionalidade}, {cd.estadoCivil}, {cd.profissao}, portador da cédula de identidade RG de nº {cd.rg}, inscrito no CPF nº {cd.cpf}, residente e domiciliado na {cd.enderecoResp}, doravante denominada <b>CONTRATADA</b>,
      </p>

      <p className="ci-doc-p">{doc.ehDistrato
        ? 'As partes acima identificadas têm, entre si, justo e acertado o presente Termo de Distrato, que se regerá pelas cláusulas seguintes.'
        : 'As partes acima identificadas têm, entre si, justo e acertado o presente Contrato de Prestação de Serviços Técnicos de Profissional Autônomo, que se regerá pelas cláusulas seguintes e pelas condições de preço, forma e termo de pagamento descritas no presente.'}</p>

      {doc.clauses.map((c) => (
        <section key={c.id} className={'ci-doc-clause' + (c.conditional && highlightConditional ? ' ci-doc-clause--cond' : '')}>
          <h2 className="ci-doc-clause-title">
            CLÁUSULA {c.ord} – {c.titulo}
            {c.conditional && highlightConditional && <span className="ci-doc-cond-tag">Inserida automaticamente</span>}
          </h2>
          {c.items.map((it, j) => <CI_ClauseItem key={j} it={it} marcar={marcar} />)}
        </section>
      ))}

      <p className="ci-doc-p ci-doc-closing">{doc.ehDistrato
        ? 'E por estarem assim justos e acordados, as partes firmam o presente distrato em 02 (duas) vias de igual teor e forma, na presença das testemunhas abaixo.'
        : 'E por estarem assim justos e contratados, as partes firmam o presente em 02 (duas) vias de igual teor e forma, na presença das testemunhas abaixo.'}</p>

      <p className="ci-doc-p ci-doc-local">{doc.cidadeAssinatura}, {doc.dataDia} de {doc.dataMes} de {doc.dataAno}.</p>

      <div className="ci-doc-sign-block">
        <div className="ci-doc-sign">
          <span className="ci-doc-sign-role">CONTRATANTE:</span>
          <span className="ci-doc-sign-co">VERTICAL PARTS LTDA.</span>
          <div className="ci-doc-sign-line"></div>
          <span className="ci-doc-sign-name">{doc.contratante.representante}</span>
          <span className="ci-doc-sign-cpf">CPF: {doc.contratante.repCPF}</span>
          <CI_FilaSlot f={filaPorOrdem(1)}/>
        </div>
        <div className="ci-doc-sign">
          <span className="ci-doc-sign-role">CONTRATADA:</span>
          <span className="ci-doc-sign-co">{cd.razao}</span>
          <div className="ci-doc-sign-line"></div>
          <span className="ci-doc-sign-name">{cd.responsavel}</span>
          <span className="ci-doc-sign-cpf">CPF: {cd.cpf}</span>
        </div>
      </div>

      {Array.isArray(assinaturas) && assinaturas.length > 0 && (
        <div className="ci-doc-digital">
          <span className="ci-doc-sign-role">ASSINATURAS DIGITAIS</span>
          {assinaturas.map((a, i) => (
            <div className="ci-doc-digital-item" key={i}>
              <span className="ci-doc-digital-role">{a.papel}</span>
              {a.imagem
                ? <img className="ci-doc-digital-img" src={a.imagem} alt={'Assinatura de ' + a.nome} />
                : <span className="ci-doc-digital-name">{a.nome}</span>}
              <span className="ci-doc-digital-meta">Assinado em {CI_fmtDataHora(a.em)} (horário de Brasília) · {a.dispositivo || 'dispositivo não informado'}</span>
              <span className="ci-doc-digital-meta">IP: {a.ip || 'não informado'}</span>
              <span className="ci-doc-digital-hash">Hash: {a.hash || ''}</span>
              {a.token && <span className="ci-doc-digital-hash">Token: {a.token}</span>}
            </div>
          ))}
        </div>
      )}

      <div className="ci-doc-witness">
        <div className="ci-doc-sign">
          <span className="ci-doc-sign-role">TESTEMUNHA 1:</span>
          <div className="ci-doc-sign-line"></div>
          <span className="ci-doc-sign-cpf">Nome: &nbsp; CPF:</span>
          <CI_FilaSlot f={filaPorOrdem(2)}/>
        </div>
        <div className="ci-doc-sign">
          <span className="ci-doc-sign-role">TESTEMUNHA 2:</span>
          <div className="ci-doc-sign-line"></div>
          <span className="ci-doc-sign-cpf">Nome: &nbsp; CPF:</span>
          <CI_FilaSlot f={filaPorOrdem(3)}/>
        </div>
      </div>

      {/* Selo OEA (Conformidade – Qualificado) no rodapé do documento, à esquerda. */}
      <div className="ci-doc-selo">
        <img src="/assets/selo-oea-conformidade-qualificado.png" alt="Operador Econômico Autorizado – Conformidade – Qualificado" />
      </div>
    </div>
  );
}

window.CIContractPreview = CIContractPreview;
window.CI_ClauseItem = CI_ClauseItem;
