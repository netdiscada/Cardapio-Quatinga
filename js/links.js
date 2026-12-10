// Cardapio Quatinga - links.js
// Aba Links: os links do portal da prefeitura (PrefeituraDados), com os mais usados pelos servidores primeiro.
// A ordem e os ícones são escolhidos aqui; link novo no portal aparece sozinho em "Outros".

(function (global) {
  const PD = global.PrefeituraDados;
  const esc = PD.escapar;

  // Desenhos próprios, no mesmo traço dos ícones do site
  const ICONES = {
    holerite: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M12.5 10v8M14.5 11.5c-.5-.8-3.8-1.2-3.8.7 0 1.8 3.8 1 3.8 2.9 0 1.8-3.3 1.6-3.9.7"/>',
    relogio: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    ferias: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"/>',
    cracha: '<rect x="4.5" y="5" width="15" height="16" rx="2.5"/><path d="M9.500 5V3h5v2"/><circle cx="12" cy="11.500" r="2.200"/><path d="M8.500 17.500c.6-2 6.400-2 7 0"/>',
    email: '<rect x="3" y="5.500" width="18" height="13" rx="2.500"/><path d="M4 7.500l8 6 8-6"/>',
    processo: '<rect x="3.500" y="3.500" width="7" height="6" rx="1.500"/><rect x="13.500" y="14.500" width="7" height="6" rx="1.500"/><path d="M10.500 6.500H15a2 2 0 0 1 2 2v6"/><path d="M14.800 12.300L17 14.500l2.200-2.200"/>',
    rede: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c3 3 3 14 0 17M12 3.500c-3 3-3 14 0 17"/>',
    protocolo: '<path d="M4 13l2.500-8h11L20 13v6H4z"/><path d="M4 13h4.500l1.500 2.500h4l1.500-2.500H20"/>',
    avaliacao: '<path d="M12 4l2.400 4.900 5.400.8-3.900 3.800.9 5.400-4.800-2.500-4.800 2.500.9-5.400L4.200 9.700l5.400-.8z"/>',
    curso: '<path d="M2.500 9L12 5l9.500 4-9.500 4z"/><path d="M6.500 11v5c2.500 2.500 8.500 2.500 11 0v-5M21.500 9v5"/>',
    cipa: '<path d="M12 3l8 3v5c0 5-3.500 8.500-8 10-4.500-1.500-8-5-8-10V6z"/><path d="M12 8.500v6M9 11.500h6"/>',
    manual: '<path d="M12 6.500C10 5 7 4.500 4 5v13c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500v13"/>',
    predio: '<path d="M4 20.500V5l9-1.500v17M13 9l7 1.500v10M2.500 20.500h19"/><path d="M7.500 8h2M7.500 11.500h2M7.500 15h2M16 13.500h1M16 17h1"/>',
    pessoas: '<circle cx="9" cy="8.500" r="3"/><path d="M3.500 19c.5-5 10.500-5 11 0M15.500 6a3 3 0 0 1 0 5.500M17 15c2 .5 3.300 2 3.500 4"/>',
    arquivo: '<rect x="3.500" y="4" width="17" height="5" rx="1.500"/><path d="M5 9v11h14V9M9.500 13h5"/>',
    caixa: '<path d="M12 3l8.500 4.500v9L12 21l-8.500-4.500v-9z"/><path d="M3.500 7.500L12 12l8.500-4.500M12 12v9"/>',
    painel: '<rect x="3.500" y="3.500" width="7.500" height="9" rx="1.500"/><rect x="13" y="3.500" width="7.500" height="5.500" rx="1.500"/><rect x="13" y="11.500" width="7.500" height="9" rx="1.500"/><rect x="3.500" y="15" width="7.500" height="5.500" rx="1.500"/>',
    codigo: '<path d="M8.500 7l-5 5 5 5M15.500 7l5 5-5 5"/>',
    social: '<path d="M12 20s-8-4.800-8-10.500C4 5 10 3.500 12 8c2-4.500 8-3 8 1.500C20 15.200 12 20 12 20z"/>',
    visor: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
    ouvidoria: '<path d="M4 10v4h3l8 5V5l-8 5zM18 9c1.500 1.500 1.500 4.500 0 6M7.500 14l1 6h2.500"/>',
    link: '<path d="M14 3h7v7M10 14L21 3M19 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5"/>',
    busca: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500L21 21"/>'
  };
  const svg = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[n]}</svg>`;
  const SETA = '<svg class="lk-seta" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

  // [id no portal, nome curto, explicação, ícone, cor, palavras para a busca]
  const DESTAQUES = [
    [2, 'Holerite', 'Demonstrativo de pagamento', 'holerite', 'verde', 'contracheque salario pagamento'],
    [25, 'iZeus', 'Ponto e requerimentos', 'relogio', 'azul', 'frequencia folha de ponto abono falta requerimento']
  ];
  // [id, nome, ícone, cor, palavras para a busca]
  const GRADE = [
    [8, 'Férias', 'ferias', 'laranja', 'agendamento'], [6, 'Protocolo RH', 'cracha', 'rosa', 'portal rh'],
    [11, 'Webmail', 'email', 'azul', 'email e-mail'], [29, 'SEI', 'processo', 'petroleo', 'sei cidades processo'],
    [7, 'Intranet', 'rede', 'verde', 'online'], [5, 'Protocolo Geral', 'protocolo', 'laranja', 'interno']
  ];
  const GRUPOS = [
    ['RH e carreira', [[19, 'Avaliação de desempenho', 'avaliacao'], [9, 'Cursos de capacitação', 'curso'], [20, 'Eleições CIPA', 'cipa'],
      [33, 'Manual do recadastramento (PDF)', 'manual'], [24, 'Smar RH', 'pessoas'], [26, 'Portal do Servidor antigo', 'predio']]],
    ['Sistemas de trabalho', [[30, 'ArquivoDOC', 'arquivo'], [16, 'Materiais e patrimônio', 'caixa'], [28, 'CGI · Gestão Integrada', 'painel'],
      [15, 'Rede de Assistência Social', 'social'], [17, 'Visor SUAS', 'visor'], [23, 'Sirius Tecnologia', 'codigo'], [10, 'Manual do SEI Cidades', 'manual']]],
    ['Atendimento', [[22, 'Ouvidoria (Colab Gov)', 'ouvidoria']]]
  ];
  // "Requerimentos" abre o mesmo endereço do iZeus: um bloco só
  const REPETIDOS = { 1: 25 };

  const limpar = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  function montar() {
    const porId = new Map(PD.links().map((l) => [l.id, l]));
    const usados = new Set();
    Object.keys(REPETIDOS).forEach((id) => { if (porId.has(REPETIDOS[id])) usados.add(Number(id)); });
    const abre = (id, classe, busca) => {
      const l = porId.get(id);
      usados.add(id);
      return `<a class="${classe}" data-busca="${esc(limpar(busca + ' ' + l.titulo))}" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">`;
    };
    const destaques = DESTAQUES.filter((x) => porId.has(x[0])).map(([id, nome, desc, icone, cor, busca]) =>
      `${abre(id, 'lk-destaque ' + cor, nome + ' ' + desc + ' ' + busca)}<span class="lk-ic">${svg(icone)}</span><strong>${nome}</strong><span class="lk-desc">${desc}</span></a>`).join('');
    const grade = GRADE.filter((x) => porId.has(x[0])).map(([id, nome, icone, cor, busca]) =>
      `${abre(id, 'lk-tile ' + cor, nome + ' ' + busca)}<span class="lk-ic">${svg(icone)}</span><span class="lk-nome">${nome}</span></a>`).join('');
    const lista = (titulo, itens) => (!itens.length ? '' : `<div class="lk-bloco"><h3>${titulo}</h3><div class="lk-lista">${itens.map(([id, nome, icone]) =>
      `${abre(id, 'lk-linha', nome)}<span class="lk-ic">${svg(icone)}</span><span class="lk-nome">${esc(nome)}</span>${SETA}</a>`).join('')}</div></div>`);
    const grupos = GRUPOS.map(([t, itens]) => lista(t, itens.filter((x) => porId.has(x[0])))).join('');
    const outros = lista('Outros', PD.links().filter((l) => !usados.has(l.id)).map((l) => [l.id, l.titulo, 'link']));
    return `${destaques || grade ? `<div class="lk-bloco">${destaques ? `<div class="lk-destaques">${destaques}</div>` : ''}<div class="lk-grade">${grade}</div></div>` : ''}${grupos}${outros}`;
  }

  function filtrar() {
    const campo = document.getElementById('lk-q');
    const termo = limpar(campo.value.trim());
    let achados = 0;
    document.querySelectorAll('#user-links-list [data-busca]').forEach((a) => {
      const ok = !termo || a.dataset.busca.includes(termo);
      a.classList.toggle('hidden', !ok);
      if (ok) achados++;
    });
    document.querySelectorAll('#user-links-list .lk-bloco').forEach((b) => b.classList.toggle('hidden', !b.querySelector('[data-busca]:not(.hidden)')));
    document.getElementById('lk-vazio').classList.toggle('hidden', achados > 0);
  }

  function renderLinks() {
    const lista = document.getElementById('user-links-list');
    if (!lista) return;
    lista.innerHTML = montar();
    filtrar();
  }

  function init() {
    const campo = document.getElementById('lk-q');
    if (!campo) return;
    campo.addEventListener('input', filtrar);
    renderLinks();
    PD.aoAtualizar(renderLinks);
  }

  init();
})(window);
