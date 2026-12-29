/* CRM › Análise (financeira): quem pode ver. A trava de verdade está no banco (analise_pode() + RLS);
   aqui só decide se o menu e a tela aparecem. Sem resposta do banco = não pode (falha fechada).
   docs/modulos/02_crm.md, 2.5.12. */
(function (root) {
  let cache = null; // { email, promessa }
  const email = () => String((root.__VP_USER || {}).email || '').toLowerCase();

  function pode() {
    const e = email();
    if (cache && cache.email === e) return cache.promessa;
    const promessa = Promise.resolve()
      .then(() => root.__VP_SB.sb.rpc('analise_pode'))
      .then(({ data, error }) => {
        if (error) throw error;
        return data === true;
      })
      .catch((erro) => {
        console.warn('[analise] não foi possível conferir o acesso:', erro && erro.message);
        cache = null; // tenta de novo na próxima vez
        return false;
      });
    cache = { email: e, promessa };
    return promessa;
  }

  const api = { pode };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AnaliseAcesso = api;
})(typeof window !== 'undefined' ? window : globalThis);
