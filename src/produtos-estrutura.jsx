/* ============================================================
   produtos-estrutura.jsx — Logística e Produção · Produtos e Estrutura (31/12/2026, etapa 1 da limpeza do menu).
   Barra de abas da tela única que juntou Matérias-Primas, Produtos, Montagem do Produto, Simulação e Calculadora de Cabos.
   Cada aba É a rota de sempre (o componente de cada uma não mudou): por isso link antigo, F5, Voltar e os atalhos do PCP
   continuam valendo. Quais abas aparecem: menu-acesso-calc.js. Com uma aba só, a barra não aparece.
   ============================================================ */
function ProdutosEstruturaTela({ route, setRoute, setSubsel, children }) {
  const [, forcar] = React.useState(0);
  React.useEffect(() => {
    const on = () => forcar((n) => n + 1);
    window.addEventListener('vpprd:user', on);
    return () => window.removeEventListener('vpprd:user', on);
  }, []);
  const abas = window.MenuAcesso.abasDaTela(route, (window.__VP_USER || {}).gruposAlocados);
  return (
    <>
      {abas.length > 1 && (
        <nav className="tabs pe-abas" aria-label="Produtos e Estrutura">
          {abas.map((a) => {
            const ativa = a.rotas.includes(route);
            return (
              <button type="button" key={a.rota} className={'tab' + (ativa ? ' is-active' : '')} aria-current={ativa ? 'page' : undefined}
                onClick={() => { if (ativa) return; setSubsel(null); setRoute(a.rota); }}>{a.aba}</button>
            );
          })}
        </nav>
      )}
      {children}
    </>
  );
}
window.ProdutosEstruturaTela = ProdutosEstruturaTela;
