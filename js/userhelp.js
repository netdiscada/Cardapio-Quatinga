// Cardapio Quatinga v3.2 - userhelp.js
// Abas do funcionario: Feriados e Pagamento (com consulta RGF). A aba Links fica em links.js.
// Calendario e escala de pagamento vem de PrefeituraDados (prefeituraDados.js), de todos os anos publicados.

(function (global) {
  const PD = global.PrefeituraDados;
  const esc = PD.escapar;
  const MES_ABREV = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const p2 = (n) => String(n).padStart(2, '0');
  const diaMes = (d) => `${p2(d.getDate())}/${p2(d.getMonth() + 1)}`;
  const hojeZerado = () => { const h = new Date(); h.setHours(0, 0, 0, 0); return h; };
  const faltam = (d) => { const n = Math.round((d - hojeZerado()) / 86400000); return n === 0 ? 'É hoje!' : n === 1 ? 'É amanhã!' : `Faltam ${n} dias`; };
  const facultativo = (e) => e.tipo === 'ponto_facultativo';
  const nomeEvento = (e) => (e.obs ? `${e.titulo} (${e.obs})` : e.titulo);

  // Anos que têm alguma data publicada (o atual sempre aparece)
  function anos() {
    const lista = new Set([new Date().getFullYear()]);
    [...PD.feriados(), ...PD.pagamentos()].forEach((e) => lista.add(Number(e.data.slice(0, 4))));
    return [...lista].filter((a) => a >= new Date().getFullYear()).sort();
  }
  const seletorAnos = (ano) => (anos().length < 2 ? '' : `<div class="year-tabs">${anos().map((a) => `<button type="button" data-ano="${a}" class="${a === ano ? 'on' : ''}">${a}</button>`).join('')}</div>`);
  const aviso = (titulo) => `<div class="pub-aviso"><strong>${titulo}</strong><span>A prefeitura ainda não publicou o restante. Aparece aqui sozinho quando sair.</span></div>`;
  const rodape = () => {
    const quando = PD.atualizadoEm().split('-').reverse().join('/');
    return `<p class="text-[10px] text-gray-400 dark:text-gray-500 mt-3 text-right">fonte: prefeitura de Mogi das Cruzes${quando ? ' · atualizado em ' + quando : ''}</p>`;
  };

  // ===== Render: Feriados =====
  // Mês mostrado no calendário (null = o mês atual)
  let vista = null;
  let mostrarPassados = false;

  function renderCalendar(mes, ano) {
    const hoje = hojeZerado();
    const porDia = {};
    PD.feriados().forEach((f) => { (porDia[f.data] = porDia[f.data] || []).push(f); });
    const seta = (id, label, d) => `<button type="button" id="${id}" class="p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors" aria-label="${label}">
      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="${d}"></path></svg></button>`;
    let html = `<div class="bg-white dark:bg-zinc-900 rounded-xl shadow-sm p-4 mb-4 border border-gray-100 dark:border-zinc-800">
      <div class="flex items-center justify-between mb-4">
        ${seta('cal-prev', 'Mês anterior', 'M15 19l-7-7 7-7')}
        <h3 class="font-bold text-lg text-gray-800 dark:text-gray-100 text-center flex-1">${MESES[mes]} de ${ano}</h3>
        ${seta('cal-next', 'Próximo mês', 'M9 5l7 7-7 7')}
      </div>
      <div class="grid grid-cols-7 gap-1 mb-1">${DIAS_CURTOS.map((d) => `<div class="text-center text-xs font-bold text-gray-500 dark:text-gray-400 py-1">${d}</div>`).join('')}</div>
      <div class="grid grid-cols-7 gap-1" id="calendar-grid">`;
    for (let i = 0; i < new Date(ano, mes, 1).getDay(); i++) html += '<div class="aspect-square"></div>';
    const diasNoMes = new Date(ano, mes + 1, 0).getDate();
    for (let dia = 1; dia <= diasNoMes; dia++) {
      const feriados = porDia[`${ano}-${p2(mes + 1)}-${p2(dia)}`] || [];
      let classes = 'aspect-square flex flex-col items-center justify-center text-sm rounded-lg transition-all';
      if (+new Date(ano, mes, dia) === +hoje) {
        classes += ' bg-blue-500 text-white font-bold shadow-lg ring-2 ring-blue-400';
      } else if (feriados.length) {
        classes += feriados.some(facultativo)
          ? ' bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 font-bold border-2 border-amber-300 dark:border-amber-700'
          : ' bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-300 font-bold border-2 border-red-300 dark:border-red-700';
      } else {
        classes += ' text-gray-800 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-zinc-800';
      }
      const dica = feriados.length ? ` title="${esc(feriados.map(nomeEvento).join(', '))}"` : '';
      html += `<div class="${classes}"${dica} data-dia="${dia}">${dia}</div>`;
    }
    return html + '</div></div>';
  }

  function renderList(ano) {
    const hoje = hojeZerado();
    const proximo = PD.feriados().find((f) => PD.data(f.data) >= hoje);
    const lista = PD.feriados().filter((f) => f.data.startsWith(String(ano)));
    let html = '';
    if (proximo && Number(proximo.data.slice(0, 4)) >= ano) {
      const d = PD.data(proximo.data);
      html += `<div class="feature-card">
        <span class="feature-kicker">Próximo feriado ou ponto facultativo</span>
        <span class="feature-title">${esc(proximo.titulo)}</span>
        <span class="feature-text">${esc(proximo.dia_semana)}, ${diaMes(d)}${d.getFullYear() !== hoje.getFullYear() ? '/' + d.getFullYear() : ''}</span>
        <span class="feature-chip">${faltam(d)}</span>
      </div>`;
    }
    lista.forEach((f) => {
      const d = PD.data(f.data);
      const eProximo = f === proximo;
      const destaque = eProximo ? ' ring-2 ring-blue-400 bg-blue-50 dark:bg-blue-900/20' : (d < hoje ? ' opacity-50 past-holiday' : '');
      const detalhe = `${facultativo(f) ? 'Ponto facultativo' : 'Feriado'}${f.obs ? ' · ' + esc(f.obs) : ''}${f.lei ? ' · toque para ver a lei' : ''}`;
      html += `<details class="holiday-item rounded-lg border border-gray-100 dark:border-zinc-800${destaque}">
        <summary class="flex items-center justify-between gap-2 p-2">
          <div class="min-w-0"><p class="font-bold text-sm text-gray-800 dark:text-gray-100">${esc(f.titulo)}${eProximo ? '<span class="ml-1 text-[10px] font-bold text-blue-600 dark:text-blue-400">PRÓXIMO</span>' : ''}</p><p class="text-[10px] text-gray-400">${detalhe}</p></div>
          <div class="text-right whitespace-nowrap"><p class="text-sm font-bold ${facultativo(f) ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400'}">${diaMes(d)}</p><p class="text-[10px] text-gray-400">${esc(f.dia_semana)}</p></div>
        </summary>
        ${f.lei ? `<p class="holiday-law">${esc(f.lei)}</p>` : ''}
      </details>`;
    });
    return html;
  }

  function renderUserHolidays() {
    const listEl = document.getElementById('user-holidays-list');
    if (!listEl) return;
    const hoje = hojeZerado();
    if (!vista) vista = { mes: hoje.getMonth(), ano: hoje.getFullYear() };
    const lista = PD.feriados().filter((f) => f.data.startsWith(String(vista.ano)));
    const temPassado = lista.some((f) => PD.data(f.data) < hoje);
    listEl.innerHTML = `
      ${seletorAnos(vista.ano)}
      <div id="calendar-container">${renderCalendar(vista.mes, vista.ano)}</div>
      <div class="border-t border-gray-200 dark:border-zinc-800 pt-4">
        <h3 class="font-bold text-gray-800 dark:text-gray-100 mb-3 text-sm">Lista de feriados de ${vista.ano}</h3>
        <div id="holidays-list" class="space-y-1.5${mostrarPassados ? '' : ' hide-past'}">${renderList(vista.ano)}</div>
        ${vista.ano > hoje.getFullYear() && lista.length < 10 ? aviso(`Calendário de ${vista.ano} incompleto`) : ''}
        ${temPassado ? `<button type="button" id="toggle-past-holidays" class="btn-ghost w-full mt-3">${mostrarPassados ? 'Esconder' : 'Mostrar'} feriados que já passaram</button>` : ''}
      </div>
      ${rodape()}`;

    // Um listener só: a lista é redesenhada quando chegam dados novos
    if (listEl.dataset.ligado) return;
    listEl.dataset.ligado = '1';
    listEl.addEventListener('click', (e) => {
      const ano = e.target.closest('[data-ano]');
      const seta = e.target.closest('#cal-prev, #cal-next');
      if (ano) {
        const a = Number(ano.dataset.ano);
        vista = { ano: a, mes: a === new Date().getFullYear() ? new Date().getMonth() : 0 };
      } else if (seta) {
        const d = new Date(vista.ano, vista.mes + (seta.id === 'cal-prev' ? -1 : 1), 1);
        vista = { mes: d.getMonth(), ano: d.getFullYear() };
      } else if (e.target.closest('#toggle-past-holidays')) {
        mostrarPassados = !mostrarPassados;
      } else {
        return;
      }
      renderUserHolidays();
    });
  }

  // ===== Render: Pagamento =====
  const CLASSE_PAG = { pagamento: 'pay', adiantamento: 'adv', decimo_terceiro: 'bonus' };
  const COR_PAG = { pagamento: 'green', adiantamento: 'blue', decimo_terceiro: 'amber' };
  let anoPag = null;
  let mostrarMeses = false;

  function rotuloPagamento(e) {
    if (e.tipo === 'pagamento') return 'Pagamento';
    if (e.tipo === 'adiantamento') return 'Adiantamento';
    return Number(e.data.slice(5, 7)) === 11 ? '1ª parcela 13º' : '2ª parcela 13º';
  }

  function renderUserPayment() {
    const tableEl = document.getElementById('user-payment-table');
    const nextEl = document.getElementById('user-next-payment');
    if (!tableEl) return;
    const hoje = hojeZerado();
    if (!anoPag) anoPag = hoje.getFullYear();
    // Um cartão por mês: próximos primeiro; os que já passaram ficam atrás de um botão.
    // Cada data tem nome (Pagamento, Adiantamento, 13º) para não misturar.
    const doAno = PD.pagamentos().filter((e) => e.data.startsWith(String(anoPag)));
    const meses = [...new Set(doAno.map((e) => Number(e.data.slice(5, 7)) - 1))];
    const ordem = { pagamento: 0, adiantamento: 1, decimo_terceiro: 2 };
    const cards = meses.map((m) => {
      const itens = doAno.filter((e) => Number(e.data.slice(5, 7)) - 1 === m).sort((a, b) => ordem[a.tipo] - ordem[b.tipo]);
      const passou = itens.every((e) => PD.data(e.data) < hoje);
      const atual = hoje.getMonth() === m && hoje.getFullYear() === anoPag;
      const linhas = itens.map((e) => `<div class="pay-item ${CLASSE_PAG[e.tipo]}${PD.data(e.data) < hoje ? ' done' : ''}"><span>${e.tipo === 'decimo_terceiro' ? '13º salário · ' + rotuloPagamento(e).replace(' 13º', '') : rotuloPagamento(e)}</span><strong>${diaMes(PD.data(e.data))}</strong></div>`);
      return `<div class="pay-month${passou ? ' past-month' : ''}${atual ? ' current' : ''}"><div class="pay-month-name">${MESES[m]}${atual ? ' <span>este mês</span>' : ''}</div><div class="pay-items">${linhas.join('')}</div></div>`;
    });
    const temPassado = doAno.some((e) => PD.data(e.data) < hoje);
    tableEl.innerHTML = `${seletorAnos(anoPag)}
      <div id="pay-months" class="pay-months${mostrarMeses ? '' : ' hide-past'}">${cards.join('')}</div>
      ${anoPag > hoje.getFullYear() && meses.length < 12 ? aviso(meses.length ? `Escala de ${anoPag}: só ${meses.map((m) => MESES[m].toLowerCase()).join(', ')}` : `Escala de ${anoPag} ainda não publicada`) : ''}
      ${temPassado ? `<button type="button" id="toggle-past-months" class="btn-ghost w-full mt-3">${mostrarMeses ? 'Esconder' : 'Mostrar'} meses que já passaram</button>` : ''}`;
    if (!tableEl.dataset.ligado) {
      tableEl.dataset.ligado = '1';
      tableEl.addEventListener('click', (e) => {
        const ano = e.target.closest('[data-ano]');
        if (ano) anoPag = Number(ano.dataset.ano);
        else if (e.target.closest('#toggle-past-months')) mostrarMeses = !mostrarMeses;
        else return;
        renderUserPayment();
      });
    }

    // Cartao do proximo evento (pagamento, adiantamento ou 13º), mesmo que seja no ano seguinte
    const proximo = PD.pagamentos().find((e) => PD.data(e.data) >= hoje);
    if (!nextEl) return;
    if (!proximo) { nextEl.className = 'hidden'; nextEl.innerHTML = ''; return; }
    const d = PD.data(proximo.data);
    nextEl.innerHTML = `<span class="feature-kicker">${proximo.tipo === 'decimo_terceiro' ? 'Próxima' : 'Próximo'} ${rotuloPagamento(proximo).toLowerCase()}</span>
      <span class="feature-title">Dia ${p2(d.getDate())}/${MES_ABREV[d.getMonth()]}${d.getFullYear() !== hoje.getFullYear() ? ' de ' + d.getFullYear() : ''}</span>
      <span class="feature-chip">${faltam(d)}</span>`;
    nextEl.className = 'feature-card';
    nextEl.dataset.cor = COR_PAG[proximo.tipo];
  }

  // ===== Abas do funcionario =====
  function bindUserTabs() {
    const nav = document.getElementById('user-tabs');
    if (!nav) return;

    const showUserPanel = (name) => {
      // Esconde o conteudo principal do cardapio quando sai da aba menu
      const menuContent = document.getElementById('form-container');
      const menuSections = document.querySelectorAll('#user-view > [data-user-panel], #user-view > section[data-user-panel]');
      document.querySelectorAll('#user-view section[data-user-panel]').forEach(sec => {
        sec.classList.toggle('hidden', sec.dataset.userPanel !== name);
      });
      // aba menu = mostra o fluxo normal (form-container), outras = escondem
      if (menuContent) menuContent.classList.toggle('hidden', name !== 'menu');
      // atualiza botoes
      document.querySelectorAll('#user-tabs .admin-tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.userTab === name);
      });
      global.__state.userActiveTab = name;
    };

    nav.addEventListener('click', (e) => {
      const btn = e.target.closest('.admin-tab-btn');
      // O botão ADM da barra não é uma aba (não tem data-user-tab): só abre o painel do ADM
      if (!btn || !btn.dataset.userTab) return;
      showUserPanel(btn.dataset.userTab);
    });

    showUserPanel(global.__state.userActiveTab || 'menu');
  }

  // ===== Consulta RGF (funcionario) =====
  function fmtMoneyUser(v) {
    const n = parseFloat(String(v).replace(',', '.'));
    if (isNaN(n)) return '—';
    return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
  function fmtDateUser(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('pt-BR');
  }

  function userRgfSetStatus(msg, type) {
    const el = document.getElementById('user-rgf-consult-status');
    if (!el) return;
    el.textContent = msg;
    el.className = 'mb-4 text-sm font-semibold ' + (type === 'error' ? 'text-red-600 dark:text-red-400'
      : type === 'loading' ? 'text-blue-600 dark:text-blue-400'
      : 'text-green-600 dark:text-green-400');
  }

  // ===== Busca 13º salário (folha de 13º) =====
  async function fetchDecimoTerceiro(rgf, ano) {
    try {
      const results = await global.Prefeitura.folhasDoAno(rgf, ano);
      if (!results) return null;
      const data = { results };
      console.log('[13º] Folhas encontradas:', data.results.map(r => ({ tipo: r.tipo_folha, mes: r.mes, ano: r.ano, id: r.idfunselec })));
      
      // Procura folha de 13º (busca mais ampla)
      const decimo = data.results.find(r => 
        r.tipo_folha && (
          r.tipo_folha.includes('13') || 
          r.tipo_folha.toLowerCase().includes('decimo') || 
          r.tipo_folha.toLowerCase().includes('décimo') ||
          r.tipo_folha.toLowerCase().includes('decimo terceiro') ||
          r.tipo_folha.toLowerCase().includes('13º') ||
          r.tipo_folha.toLowerCase().includes('decimo terceiro salario')
        )
      );
      
      // Fallback: se não achou por tipo, tenta achar por mês (dezembro/janeiro costuma ser 13º)
      if (!decimo) {
        const candidatos = data.results.filter(r => r.mes === 12 || r.mes === 1);
        if (candidatos.length > 0) {
          console.log('[13º] Fallback: usando folha de dez/jan como candidato a 13º', candidatos);
          // Pega a mais recente
          candidatos.sort((a, b) => (b.ano * 12 + b.mes) - (a.ano * 12 + a.mes));
          return await fetchDecimoTerceiroDetalhe(candidatos[0]);
        }
        return null;
      }
      
      return await fetchDecimoTerceiroDetalhe(decimo);
    } catch (e) {
      console.error('[13º] Erro:', e);
      return null;
    }
  }

  async function fetchDecimoTerceiroDetalhe(folha) {
    try {
      const verbas = await global.Prefeitura.detalheFolha(folha.idfunselec);
      if (verbas.length > 0) {
        const liquido = verbas.reduce((acc, v) => acc + (v.tipoVerba === 'Rendimentos' ? parseFloat(v.valorverba) : -parseFloat(v.valorverba)), 0);
        return { competencia: `${MES_ABREV[(folha.mes || 1) - 1]}/${folha.ano}`, liquido, verbas };
      }
      return { competencia: `${MES_ABREV[(folha.mes || 1) - 1]}/${folha.ano}`, liquido: parseFloat(folha.liquido), verbas: [] };
    } catch (e) {
      console.error('[13º] Erro ao buscar detalhe:', e);
      return null;
    }
  }

  function userRgfRender(latest, verbas, decimo) {
    const resultEl = document.getElementById('user-rgf-consult-result');
    if (!resultEl) return;
    const badge = latest.situacao === 'Ativo'
      ? '<span class="inline-block px-2 py-0.5 text-xs font-bold rounded-full bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300">Ativo</span>'
      : `<span class="inline-block px-2 py-0.5 text-xs font-bold rounded-full bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300">${latest.situacao || 'Inativo'}</span>`;
    // Busca o adiantamento nas verbas de desconto
    const adiantamentoVerba = verbas && verbas.find(v => v.desnoverba && v.desnoverba.includes('ADIANTAMENTO'));
    const adiantamentoValor = adiantamentoVerba ? Math.abs(parseFloat(adiantamentoVerba.valorverba)) : 0;
    const salarioRestante = parseFloat(latest.liquido) - adiantamentoValor;
    
    // Monta HTML do 13º se existir
    let decimoHtml = '';
    if (decimo) {
      decimoHtml = `
        <div class="rounded-xl border border-amber-200 dark:border-amber-800 overflow-hidden mt-3">
          <div class="bg-amber-500 px-4 py-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="min-w-0">
                <p class="text-white/80 text-[10px] font-semibold uppercase tracking-wide">13º Salário</p>
                <h3 class="text-lg font-bold text-white leading-tight truncate">${decimo.competencia}</h3>
              </div>
            </div>
          </div>
          <div class="p-4 space-y-2 bg-white dark:bg-zinc-900">
            <div class="flex justify-between gap-2 text-sm"><span class="text-gray-500 dark:text-gray-400">Líquido 13º</span><span class="font-bold text-amber-700 dark:text-amber-400">${fmtMoneyUser(decimo.liquido)}</span></div>
          </div>
        </div>`;
    }
    
    let html = `
      <div class="rounded-xl border border-gray-200 dark:border-zinc-700 overflow-hidden">
        <div class="bg-blue-600 dark:bg-blue-500 px-4 py-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="min-w-0">
              <p class="text-white/80 text-[10px] font-semibold uppercase tracking-wide">Matrícula ${latest.matricula.split('/')[0]}</p>
              <h3 class="text-lg font-bold text-white leading-tight truncate">${latest.nome}</h3>
            </div>
            ${badge}
          </div>
        </div>
        <div class="p-4 space-y-2 bg-white dark:bg-zinc-900">
          <div class="flex justify-between gap-2 text-sm"><span class="text-gray-500 dark:text-gray-400">Função</span><span class="font-semibold text-gray-800 dark:text-gray-100 text-right">${latest.cargo || '—'}</span></div>
          <div class="flex justify-between gap-2 text-sm"><span class="text-gray-500 dark:text-gray-400">Local</span><span class="font-semibold text-gray-800 dark:text-gray-100 text-right">${latest.localtrabalho || '—'}</span></div>
          <div class="flex justify-between gap-2 text-sm"><span class="text-gray-500 dark:text-gray-400">Secretaria</span><span class="font-semibold text-gray-800 dark:text-gray-100 text-right">${latest.secretaria || '—'}</span></div>
          <div class="flex justify-between gap-2 text-sm"><span class="text-gray-500 dark:text-gray-400">Tipo Contrato</span><span class="font-semibold text-gray-800 dark:text-gray-100 text-right">${latest.tipocontrato || '—'}</span></div>
          <div class="flex justify-between gap-2 text-sm"><span class="text-gray-500 dark:text-gray-400">Admissão</span><span class="font-semibold text-gray-800 dark:text-gray-100 text-right">${latest.dataadmissao ? new Date(latest.dataadmissao).toLocaleDateString('pt-BR') : '—'}</span></div>
          <div class="flex justify-between gap-2 text-sm"><span class="text-gray-500 dark:text-gray-400">Horas Semanais</span><span class="font-semibold text-gray-800 dark:text-gray-100 text-right">${latest.horas_semanais ? latest.horas_semanais.replace('.', ',') + 'h' : '—'}</span></div>
          <div class="flex justify-between gap-2 text-sm"><span class="text-gray-500 dark:text-gray-400">Salário Base</span><span class="font-semibold text-gray-800 dark:text-gray-100 text-right">${fmtMoneyUser(latest.salariobase)}</span></div>
          <div class="flex justify-between gap-2 text-sm"><span class="text-gray-500 dark:text-gray-400">Competência</span><span class="font-semibold text-gray-800 dark:text-gray-100">${MES_ABREV[(latest.mes || 1) - 1]}/${latest.ano}</span></div>
          <div class="flex justify-between gap-2 text-sm"><span class="text-gray-500 dark:text-gray-400">Bruto</span><span class="font-bold text-green-700 dark:text-green-400">${fmtMoneyUser(latest.bruto)}</span></div>
          <div class="flex justify-between gap-2 text-sm"><span class="text-gray-500 dark:text-gray-400">Líquido total</span><span class="font-bold text-blue-700 dark:text-blue-400">${fmtMoneyUser(latest.liquido)}</span></div>
          <div class="flex justify-between gap-2 text-sm border-t border-gray-100 dark:border-zinc-800 pt-2 mt-1"><span class="text-gray-500 dark:text-gray-400">Dia 20 (adiantamento)</span><span class="font-bold text-green-700 dark:text-green-400">${fmtMoneyUser(adiantamentoValor)}</span></div>
          <div class="flex justify-between gap-2 text-sm"><span class="text-gray-500 dark:text-gray-400">Dia 5 (salário)</span><span class="font-bold text-green-700 dark:text-green-400">${fmtMoneyUser(salarioRestante)}</span></div>
        </div>
      </div>`;
    if (verbas && verbas.length > 0) {
      const rend = verbas.filter(v => v.tipoVerba === 'Rendimentos');
      const desc = verbas.filter(v => v.tipoVerba === 'Descontos');
      const verbaRow = (v) => `<div class="flex justify-between gap-2 py-1 text-sm border-b border-gray-100 dark:border-zinc-800"><span class="text-gray-700 dark:text-gray-300 flex-1">${v.desnoverba}</span><span class="font-bold ${v.tipoVerba === 'Rendimentos' ? 'text-green-700 dark:text-green-400' : 'text-red-600 dark:text-red-400'} whitespace-nowrap">${v.tipoVerba === 'Rendimentos' ? '+' : '−'} ${fmtMoneyUser(Math.abs(parseFloat(v.valorverba)))}</span></div>`;
      const totalR = rend.reduce((s, v) => s + Math.abs(parseFloat(v.valorverba)), 0);
      const totalD = desc.reduce((s, v) => s + Math.abs(parseFloat(v.valorverba)), 0);
      const liq = totalR - totalD;
      const temAdiantamento = desc.some(v => /ADIANTAMENTO/i.test(v.desnoverba));
      const notaAdiantamento = temAdiantamento
        ? `<p class="mt-2 text-xs text-amber-600 dark:text-amber-400 font-medium">ℹ️ Inclui desconto de adiantamento salarial (valor pago antecipadamente no mês). O "líquido" acima é o valor final depositado.</p>`
        : '';
      html += `\n        <div class="rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-4 mt-3">\n          <div class="flex flex-wrap justify-between items-center gap-2 mb-3">\n            <h4 class="font-bold text-gray-800 dark:text-gray-100">Contracheque — ${MES_ABREV[(latest.mes || 1) - 1]}/${latest.ano}</h4>\n            <span class="text-xs text-gray-500 dark:text-gray-400 font-medium">fonte: portal da transparência</span>\n          </div>\n          <p class="text-xs font-bold text-gray-400 uppercase mb-1">Rendimentos</p>\n          ${rend.map(verbaRow).join('')}\n          <p class="text-xs font-bold text-gray-400 uppercase mt-4 mb-1">Descontos</p>\n          ${desc.map(verbaRow).join('')}\n          <div class="mt-4 pt-3 border-t-2 border-gray-200 dark:border-zinc-700 grid grid-cols-3 gap-2 text-center">\n            <div><p class="text-xs text-gray-500 dark:text-gray-400 font-bold uppercase">Bruto</p><p class="font-bold text-green-700 dark:text-green-400 text-sm">${fmtMoneyUser(totalR)}</p></div>\n            <div><p class="text-xs text-gray-500 dark:text-gray-400 font-bold uppercase">Descontos</p><p class="font-bold text-red-600 dark:text-red-400 text-sm">${fmtMoneyUser(totalD)}</p></div>\n            <div><p class="text-xs text-gray-500 dark:text-gray-400 font-bold uppercase">Líquido</p><p class="font-bold text-blue-700 dark:text-blue-400 text-sm text-base">${fmtMoneyUser(liq)}</p></div>\n          </div>\n          ${notaAdiantamento}\n        </div>`;
    }
    resultEl.innerHTML = html;
  }

  async function handleUserRgfConsult(e) {
    e.preventDefault();
    const input = document.getElementById('user-rgf-consult-input');
    const resultEl = document.getElementById('user-rgf-consult-result');
    const btn = document.getElementById('user-rgf-consult-btn');
    if (!input || !resultEl) return;
    const termo = input.value.trim();
    if (!termo) { userRgfSetStatus('Digite um RGF ou nome para consultar.', 'error'); return; }

    // Tipo de pesquisa: valor salvo pelo popup, ou 'auto' (detecta automaticamente)
    const tipo = window.__rgfFiltroTipo || 'auto';

    // Normaliza RGF digitado com ou sem sufixo "/0": "22823/0" -> "22823"
    const parteInteira = termo.split('/')[0];
    const rgf = parteInteira.replace(/\D/g, '');
    // Só dígitos e barras = busca por RGF (certeza absoluta); senão = busca por nome
    const ehRGF = /^[\d\/]+$/.test(termo) && rgf.length > 0;

    btn.disabled = true;
    const original = btn.textContent;
    btn.textContent = 'Consultando...';
    resultEl.innerHTML = '';
    userRgfSetStatus(ehRGF ? 'Consultando RGF ' + termo + '...' : 'Buscando por nome "' + termo + '"...', 'loading');

    try {
      if (tipo === 'matricula' || ehRGF) {
        // ===== BUSCA POR MATRÍCULA (certeza absoluta) =====
        await consultarPorRGF(rgf);
      } else if (tipo === 'nome') {
        // ===== BUSCA POR NOME (múltiplos resultados) =====
        await consultarPorNome(termo);
      } else if (tipo === 'cargo') {
        await consultarPorCampo('cargo', termo);
      } else if (tipo === 'secretaria') {
        await consultarPorCampo('secretaria', termo);
      } else if (tipo === 'situacao') {
        await consultarPorCampo('situacao', termo);
      } else {
        // auto: detecta automaticamente
        if (ehRGF) {
          await consultarPorRGF(rgf);
        } else {
          await consultarPorNome(termo);
        }
      }
    } catch (err) {
      userRgfSetStatus('Erro na consulta: ' + err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = original;
    }
  }

  // ===== Consulta genérica por campo da API (cargo, secretaria, situacao) =====
  async function consultarPorCampo(campo, termo) {
    // até 10 páginas (500 registros) para campos com muitos resultados
    const todosResultados = await global.Prefeitura.buscarPorCampo(campo, termo, 10);

    if (todosResultados.length === 0) {
      userRgfSetStatus('Nenhum registro encontrado para ' + campo + ' "' + termo + '".', 'error');
      return;
    }

    // Remove duplicados pela matrícula (parte antes do /), mantendo o mais recente
    const porFuncionario = new Map();
    todosResultados.forEach(r => {
      const chave = (r.matricula || '').split('/')[0];
      const existente = porFuncionario.get(chave);
      if (!existente || (r.ano * 12 + r.mes) > (existente.ano * 12 + existente.mes)) {
        porFuncionario.set(chave, r);
      }
    });

    const funcionarios = Array.from(porFuncionario.values());
    userRgfSetStatus(`${funcionarios.length} resultado${funcionarios.length !== 1 ? 's' : ''} para ${campo} "${termo}".`, 'success');
    userRgfRenderList(funcionarios);
  }

  // ===== Consulta por RGF (único resultado, certeza absoluta) =====
  async function consultarPorRGF(rgf) {
    const results = await global.Prefeitura.folhasDoRgf(rgf, 8);
    if (results.length === 0) {
      userRgfSetStatus('Nenhum registro encontrado para o RGF ' + rgf + '.', 'error');
      return;
    }
    const latest = global.Prefeitura.folhaMaisRecente(results);
    userRgfSetStatus(`${latest.nome} — competência ${MES_ABREV[(latest.mes || 1) - 1]}/${latest.ano}.`, 'success');

    // Detalhe opcional: sem ele o resumo aparece mesmo assim
    const detalhe = await global.Prefeitura.detalheFolha(latest.idfunselec).catch(() => []);
    const verbas = detalhe.length > 0 ? detalhe : null;

    userRgfRender(latest, verbas);

    // Busca 13º em background
    const decimo = await fetchDecimoTerceiro(rgf, new Date().getFullYear());
    if (decimo) {
      userRgfRender(latest, verbas, decimo);
    }
  }

  // ===== Consulta por Nome (múltiplos resultados em tabela) =====
  async function consultarPorNome(termo) {
    // até 10 páginas (500 registros)
    const todosResultados = await global.Prefeitura.buscarPorCampo('nome', termo, 10);

    if (todosResultados.length === 0) {
      userRgfSetStatus('Nenhum funcionário encontrado com o nome "' + termo + '".', 'error');
      return;
    }

    // Remove duplicados pela matrícula (parte antes do /), mantendo o mais recente
    const porFuncionario = new Map();
    todosResultados.forEach(r => {
      const chave = (r.matricula || '').split('/')[0];
      const existente = porFuncionario.get(chave);
      if (!existente || (r.ano * 12 + r.mes) > (existente.ano * 12 + existente.mes)) {
        porFuncionario.set(chave, r);
      }
    });

    const funcionarios = Array.from(porFuncionario.values());
    userRgfSetStatus(`${funcionarios.length} funcionário${funcionarios.length !== 1 ? 's' : ''} encontrado${funcionarios.length !== 1 ? 's' : ''} para "${termo}".`, 'success');
    userRgfRenderList(funcionarios);
  }

  // ===== Renderiza tabela de funcionários encontrados por nome =====
  function userRgfRenderList(funcionarios) {
    const resultEl = document.getElementById('user-rgf-consult-result');
    if (!resultEl) return;

    // Estado para refiltro local da tabela
    window.__rgfFiltroLista = funcionarios || window.__rgfFiltroLista || [];

    const html = `
      <div class="rounded-xl border border-gray-200 dark:border-zinc-700 overflow-hidden">
        <div class="bg-blue-600 dark:bg-blue-500 px-4 py-3">
          <h4 class="text-white font-bold text-sm uppercase tracking-wide">Selecione o funcionário</h4>
        </div>
        <div class="p-3">
          <!-- Campo de refinamento local (filtra sem chamar a API) -->
          <div class="mb-3">
            <input type="text" id="user-rgf-filtro-local" placeholder="Filtrar resultados (nome, RGF, cargo, secretaria...)" class="w-full px-3 py-2 border border-gray-300 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm transition-colors">
          </div>
          <div class="p-3 overflow-x-auto">
            <table id="user-rgf-tabela" class="min-w-full bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 text-sm">
              <thead class="bg-gray-50 dark:bg-zinc-800">
                <tr>
                  <th class="px-3 py-2 border-b border-gray-200 dark:border-zinc-700 text-left font-bold text-gray-700 dark:text-gray-300">RGF</th>
                  <th class="px-3 py-2 border-b border-gray-200 dark:border-zinc-700 text-left font-bold text-gray-700 dark:text-gray-300">Nome</th>
                  <th class="px-3 py-2 border-b border-gray-200 dark:border-zinc-700 text-left font-bold text-gray-700 dark:text-gray-300">Cargo</th>
                  <th class="px-3 py-2 border-b border-gray-200 dark:border-zinc-700 text-left font-bold text-gray-700 dark:text-gray-300">Secretaria</th>
                  <th class="px-3 py-2 border-b border-gray-200 dark:border-zinc-700 text-left font-bold text-gray-700 dark:text-gray-300">Situação</th>
                  <th class="px-3 py-2 border-b border-gray-200 dark:border-zinc-700 text-left font-bold text-gray-700 dark:text-gray-300">Ação</th>
                </tr>
              </thead>
              <tbody id="user-rgf-tabela-corpo">
                ${funcionarios.map(f => `
                  <tr class="border-b border-gray-100 dark:border-zinc-800 hover:bg-gray-50 dark:hover:bg-zinc-800 cursor-pointer select-none rgf-list-row"
                      data-rgf="${f.matricula}"
                      data-nome="${f.nome}"
                      data-cargo="${f.cargo || '—'}"
                      data-secretaria="${f.secretaria || '—'}"
                      data-situacao="${f.situacao || '—'}"
                      data-idfunselec="${f.idfunselec || ''}">
                    <td class="px-3 py-2 border-b border-gray-100 dark:border-zinc-800 font-mono font-medium text-gray-800 dark:text-gray-200">${f.matricula}</td>
                    <td class="px-3 py-2 border-b border-gray-100 dark:border-zinc-800 font-bold text-gray-800 dark:text-gray-100">${f.nome}</td>
                    <td class="px-3 py-2 border-b border-gray-100 dark:border-zinc-800 text-gray-600 dark:text-gray-400 truncate max-w-[150px]">${f.cargo || '—'}</td>
                    <td class="px-3 py-2 border-b border-gray-100 dark:border-zinc-800 text-gray-600 dark:text-gray-400 truncate max-w-[150px]">${f.secretaria || '—'}</td>
                    <td class="px-3 py-2 border-b border-gray-100 dark:border-zinc-800">
                      <span class="inline-block px-2 py-0.5 rounded text-xs font-bold ${f.situacao === 'Ativo' ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300' : 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'}">${f.situacao || '—'}</span>
                    </td>
                    <td class="px-3 py-2 border-b border-gray-100 dark:border-zinc-800">
                      <button class="px-3 py-1 bg-blue-600 dark:bg-blue-500 text-white text-xs font-bold rounded hover:bg-blue-700 dark:hover:bg-blue-400">Selecionar</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          <p class="text-[10px] text-gray-400 dark:text-gray-500 mt-2 text-center" id="user-rgf-filtro-contador">${funcionarios.length} resultado${funcionarios.length !== 1 ? 's' : ''}</p>
        </div>
      </div>
    `;
    resultEl.innerHTML = html;

    // Bind nos botões de selecionar
    resultEl.querySelectorAll('.rgf-list-row button').forEach(btn => {
      btn.addEventListener('click', () => {
        const row = btn.closest('.rgf-list-row');
        // Pega só a parte antes do "/" : "22823/0" -> "22823"
        const rgf = row.dataset.rgf.split('/')[0].replace(/\D/g, '');
        const nome = row.dataset.nome || '';
        const input = document.getElementById('user-rgf-consult-input');
        if (input) input.value = rgf;
        // Carrega direto os dados do funcionário selecionado
        consultarPorRGF(rgf);
      });
    });

    // Bind do refinamento local da tabela (filtra sem chamar a API)
    const filtroLocalInput = document.getElementById('user-rgf-filtro-local');
    const tbody = document.getElementById('user-rgf-tabela-corpo');
    const contadorEl = document.getElementById('user-rgf-filtro-contador');
    if (filtroLocalInput && tbody) {
      filtroLocalInput.addEventListener('input', () => {
        const texto = filtroLocalInput.value.toLowerCase().trim();
        if (!texto) {
          tbody.innerHTML = window.__rgfFiltroLista.map(f => `
            <tr class="border-b border-gray-100 dark:border-zinc-800 hover:bg-gray-50 dark:hover:bg-zinc-800 cursor-pointer select-none rgf-list-row"
                data-rgf="${f.matricula}"
                data-nome="${f.nome}"
                data-cargo="${f.cargo || '—'}"
                data-secretaria="${f.secretaria || '—'}"
                data-situacao="${f.situacao || '—'}"
                data-idfunselec="${f.idfunselec || ''}">
              <td class="px-3 py-2 border-b border-gray-100 dark:border-zinc-800 font-mono font-medium text-gray-800 dark:text-gray-200">${f.matricula}</td>
              <td class="px-3 py-2 border-b border-gray-100 dark:border-zinc-800 font-bold text-gray-800 dark:text-gray-100">${f.nome}</td>
              <td class="px-3 py-2 border-b border-gray-100 dark:border-zinc-800 text-gray-600 dark:text-gray-400 truncate max-w-[150px]">${f.cargo || '—'}</td>
              <td class="px-3 py-2 border-b border-gray-100 dark:border-zinc-800 text-gray-600 dark:text-gray-400 truncate max-w-[150px]">${f.secretaria || '—'}</td>
              <td class="px-3 py-2 border-b border-gray-100 dark:border-zinc-800">
                <span class="inline-block px-2 py-0.5 rounded text-xs font-bold ${f.situacao === 'Ativo' ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300' : 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'}">${f.situacao || '—'}</span>
              </td>
              <td class="px-3 py-2 border-b border-gray-100 dark:border-zinc-800">
                <button class="px-3 py-1 bg-blue-600 dark:bg-blue-500 text-white text-xs font-bold rounded hover:bg-blue-700 dark:hover:bg-blue-400">Selecionar</button>
              </td>
            </tr>
          `).join('');
          if (contadorEl) contadorEl.textContent = window.__rgfFiltroLista.length + ' resultado' + (window.__rgfFiltroLista.length !== 1 ? 's' : '');
          _bindRowButtons(tbody);
          return;
        }
        const filtrados = window.__rgfFiltroLista.filter(f => {
          const campo = (f.matricula || '') + ' ' + (f.nome || '') + ' ' + (f.cargo || '') + ' ' + (f.secretaria || '') + ' ' + (f.situacao || '');
          return campo.toLowerCase().includes(texto);
        });
        tbody.innerHTML = filtrados.map(f => `
          <tr class="border-b border-gray-100 dark:border-zinc-800 hover:bg-gray-50 dark:hover:bg-zinc-800 cursor-pointer select-none rgf-list-row"
              data-rgf="${f.matricula}"
              data-nome="${f.nome}"
              data-cargo="${f.cargo || '—'}"
              data-secretaria="${f.secretaria || '—'}"
              data-situacao="${f.situacao || '—'}"
              data-idfunselec="${f.idfunselec || ''}">
            <td class="px-3 py-2 border-b border-gray-100 dark:border-zinc-800 font-mono font-medium text-gray-800 dark:text-gray-200">${f.matricula}</td>
            <td class="px-3 py-2 border-b border-gray-100 dark:border-zinc-800 font-bold text-gray-800 dark:text-gray-100">${f.nome}</td>
            <td class="px-3 py-2 border-b border-gray-100 dark:border-zinc-800 text-gray-600 dark:text-gray-400 truncate max-w-[150px]">${f.cargo || '—'}</td>
            <td class="px-3 py-2 border-b border-gray-100 dark:border-zinc-800 text-gray-600 dark:text-gray-400 truncate max-w-[150px]">${f.secretaria || '—'}</td>
            <td class="px-3 py-2 border-b border-gray-100 dark:border-zinc-800">
              <span class="inline-block px-2 py-0.5 rounded text-xs font-bold ${f.situacao === 'Ativo' ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300' : 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'}">${f.situacao || '—'}</span>
            </td>
            <td class="px-3 py-2 border-b border-gray-100 dark:border-zinc-800">
              <button class="px-3 py-1 bg-blue-600 dark:bg-blue-500 text-white text-xs font-bold rounded hover:bg-blue-700 dark:hover:bg-blue-400">Selecionar</button>
            </td>
          </tr>
        `).join('');
        if (contadorEl) contadorEl.textContent = filtrados.length + ' resultado' + (filtrados.length !== 1 ? 's' : '');
        _bindRowButtons(tbody);
      });
    }
  }

  // Re-bind dos botoes Selecionar apos re-render do tbody
  function _bindRowButtons(tbody) {
    tbody.querySelectorAll('.rgf-list-row button').forEach(btn => {
      btn.addEventListener('click', () => {
        const row = btn.closest('.rgf-list-row');
        const rgf = row.dataset.rgf.split('/')[0].replace(/\D/g, '');
        const input = document.getElementById('user-rgf-consult-input');
        if (input) input.value = rgf;
        consultarPorRGF(rgf);
      });
    });
  }

  function bindUserRgfConsult() {
    const form = document.getElementById('user-rgf-consult-form');
    if (!form) return;
    form.addEventListener('submit', handleUserRgfConsult);

    // Popup de tipo de pesquisa
    const filtroBtn = document.getElementById('user-rgf-filtro-btn');
    const filtroPopup = document.getElementById('user-rgf-filtro-popup');
    if (filtroBtn && filtroPopup) {
      // Abre/fecha popup
      filtroBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        filtroPopup.classList.toggle('hidden');
      });

      // Seleciona tipo de pesquisa
      filtroPopup.querySelectorAll('[data-filtro]').forEach(btn => {
        btn.addEventListener('click', () => {
          window.__rgfFiltroTipo = btn.dataset.filtro;
          filtroPopup.classList.add('hidden');
          // Atualiza visual do botão principal para mostrar o tipo ativo
          const tipos = { nome: 'Nome', matricula: 'Matrícula', cargo: 'Cargo', secretaria: 'Secretaria', situacao: 'Situação' };
          filtroBtn.title = 'Tipo: ' + (tipos[btn.dataset.filtro] || 'Auto');
          filtroBtn.textContent = '🔍 ' + (tipos[btn.dataset.filtro] || 'Filtro');
        });
      });

      // Fecha popup ao clicar fora
      document.addEventListener('click', (e) => {
        if (!filtroPopup.contains(e.target) && e.target !== filtroBtn) {
          filtroPopup.classList.add('hidden');
        }
      });
    }
  }

  // ===== Consulta de feriado por data (para uso do admin e outros módulos) =====
  function isHolidayDate(date) {
    if (!(date instanceof Date) || isNaN(date.getTime())) return null;
    const chave = `${date.getFullYear()}-${p2(date.getMonth() + 1)}-${p2(date.getDate())}`;
    const f = PD.feriados().find((e) => e.data === chave);
    if (!f) return { isHoliday: false };
    return { isHoliday: true, evento: nomeEvento(f), tipo: facultativo(f) ? 'facultativo' : 'feriado', diaSemana: f.dia_semana };
  }

  global.isHolidayDate = isHolidayDate;

  // Próximo feriado em dia útil (de hoje em diante) para o cartão da tela de início
  function getNextHoliday() {
    const hoje = hojeZerado();
    for (const f of PD.feriados()) {
      const data = PD.data(f.data);
      if (data >= hoje && data.getDay() !== 0 && data.getDay() !== 6) return { data, evento: nomeEvento(f) };
    }
    return null;
  }

  // Próximo pagamento, adiantamento ou 13º
  function getNextPaymentEvent() {
    const hoje = hojeZerado();
    const e = PD.pagamentos().find((p) => PD.data(p.data) >= hoje);
    return e ? { label: rotuloPagamento(e), data: PD.data(e.data) } : null;
  }

  global.getNextHoliday = getNextHoliday;
  global.getNextPaymentEvent = getNextPaymentEvent;

  // Chegaram dados novos da prefeitura: redesenha o que usa
  PD.aoAtualizar(() => {
    renderUserHolidays();
    renderUserPayment();
    if (global.renderHome) global.renderHome();
  });

  // ===== Boot =====
  function initUserHelp() {
    renderUserHolidays();
    renderUserPayment();
    bindUserTabs();
    bindUserRgfConsult();
  }

  global.initUserHelp = initUserHelp;
})(window);