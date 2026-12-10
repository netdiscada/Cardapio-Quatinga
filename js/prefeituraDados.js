// Cardapio Quatinga - prefeituraDados.js
// Calendário, escala de pagamento e links da prefeitura. O deploy do site grava dados/prefeitura.json
// todo dia (tools/atualizar-prefeitura.mjs); aqui o app lê na ordem: o que já foi baixado neste
// celular, senão o que veio dentro do app (prefeituraSemente.js), e depois busca o do dia.

(function (global) {
  const CHAVE = 'prefeituraDados';
  const SITE = 'https://netdiscada.github.io/Cardapio-Quatinga/';
  const ouvintes = [];

  const valido = (d) => !!d && Array.isArray(d.calendario) && d.calendario.length >= 20 && Array.isArray(d.links) &&
    typeof d.atualizado_em === 'string';

  let atual = global.PREFEITURA_SEMENTE || { atualizado_em: '', calendario: [], links: [] };
  try {
    const guardado = JSON.parse(localStorage.getItem(CHAVE) || 'null');
    // app atualizado pode trazer dados mais novos que os guardados no celular
    if (valido(guardado) && guardado.atualizado_em >= atual.atualizado_em) atual = guardado;
  } catch (e) {}

  // 'AAAA-MM-DD' vira data local (new Date(texto) usaria UTC e voltaria um dia)
  function data(texto) {
    const [a, m, d] = texto.split('-').map(Number);
    return new Date(a, m - 1, d);
  }

  function escapar(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  const ehFeriado = (e) => e.tipo === 'feriado' || e.tipo === 'ponto_facultativo';

  async function buscar() {
    const nativo = !!(global.Capacitor && global.Capacitor.isNativePlatform && global.Capacitor.isNativePlatform());
    // No APK os arquivos são os do pacote: o do dia vem do site publicado
    const url = (nativo ? SITE : '') + 'dados/prefeitura.json?t=' + Date.now();
    try {
      const r = await fetch(url, { cache: 'no-store' });
      if (!r.ok) return;
      const novo = await r.json();
      if (!valido(novo) || novo.atualizado_em < atual.atualizado_em) return;
      const mudou = JSON.stringify(novo) !== JSON.stringify(atual);
      atual = novo;
      try { localStorage.setItem(CHAVE, JSON.stringify(novo)); } catch (e) {}
      if (mudou) ouvintes.forEach((f) => { try { f(); } catch (e) { console.warn('[prefeitura] tela não redesenhou:', e); } });
    } catch (e) {
      console.warn('[prefeitura] sem dados novos agora:', e.message);
    }
  }

  global.PrefeituraDados = {
    feriados: () => atual.calendario.filter(ehFeriado),
    pagamentos: () => atual.calendario.filter((e) => !ehFeriado(e)),
    links: () => atual.links,
    atualizadoEm: () => atual.atualizado_em,
    aoAtualizar: (f) => ouvintes.push(f),
    buscar,
    data,
    escapar
  };

  buscar();
  // App que fica aberto na memória: confere de novo ao voltar para a tela, no máximo 1x por hora
  let ultima = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - ultima > 3600000) { ultima = Date.now(); buscar(); }
  });
})(window);
