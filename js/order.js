// Cardapio Quatinga v2 - order.js
// Fluxo do funcionario: findEmployeeByRGF, displayExistingOrder, checkExistingOrder,
// handleWizardSelection, validateForm, openConfirmationModal, submitOrder.
// Carregado em 6o lugar no index.html. Escopo global via window.

(function (global) {
  const fb = global.fb;
  const auth = global.auth;
  const weekDays = global.weekDays;
  const getDayId = global.getDayId;
  const esc = global.escapeHtml;
  const S = function () { return global.__state; };

  // Nome salvo neste aparelho por RGF: a tela do pedido abre com ele sem esperar a internet
  const NAME_KEY = 'employeeName:';
  function cachedEmployeeName(rgf) {
    try { return (rgf && localStorage.getItem(NAME_KEY + rgf)) || ''; } catch (e) { return ''; }
  }

  // ===== Busca funcionario por RGF (com autofill do nome) =====
  async function findEmployeeByRGF(rgf) {
    const nameInput = document.getElementById('employeeName');
    if (!rgf || !auth.currentUser) { nameInput.value = ''; nameInput.placeholder = 'Preenchido automaticamente'; return false; }
    const show = (docSnap) => {
      // Resposta atrasada de um RGF que já foi trocado: não põe o nome de um no pedido do outro
      if (document.getElementById('employeeRGF').value.trim() !== rgf) return false;
      try {
        if (docSnap.exists) localStorage.setItem(NAME_KEY + rgf, docSnap.data().nome || '');
        else localStorage.removeItem(NAME_KEY + rgf);
      } catch (e) { /* sem storage */ }
      nameInput.value = docSnap.exists ? docSnap.data().nome : '';
      nameInput.placeholder = docSnap.exists ? 'Preenchido automaticamente' : 'RGF não encontrado';
      return docSnap.exists;
    };
    try {
      // O servidor trouxe outro resultado (nome mudou ou RGF saiu): corrige e refaz a tela do pedido
      const docSnap = await fb.getCacheFirst(fb.doc(global.db, "funcionarios", rgf), (fresh) => {
        if (document.getElementById('employeeRGF').value.trim() !== rgf) return;
        show(fresh);
        global.validateForm();
      });
      return show(docSnap);
    } catch (error) {
      if (document.getElementById('employeeRGF').value.trim() !== rgf) return false;
      // Sem internet e sem cache do banco: fica com o nome salvo neste aparelho
      nameInput.value = cachedEmployeeName(rgf);
      nameInput.placeholder = nameInput.value ? 'Preenchido automaticamente' : 'Erro';
      return !!nameInput.value;
    }
  }

  // ===== Mostra pedido existente =====
  function displayExistingOrder(orderData) {
    const st = S();
    const detailsContainer = document.getElementById('existing-order-details');
    detailsContainer.innerHTML = '';
    document.getElementById('existing-order-title').textContent = st.viewingNextWeek ? "Pedido da próxima semana feito!" : "Pedido feito!";
    detailsContainer.innerHTML = weekDays.map(day => {
      const dayId = getDayId(day);
      return orderData[dayId] ? summaryRow(day, orderData[dayId], orderData[`${dayId}_notes`]) : '';
    }).join('');
  }

  // Linha do resumo (pedido feito e revisão): dia à esquerda, prato e observação à direita
  // Com o cardápio digitado, mostra o nome do prato (e a guarnição) em vez de só "Opção"
  function summaryRow(day, choice, notes) {
    const holiday = choice === 'FERIADO';
    const mt = ((S().weeklyMenu || {}).menuText || {})[getDayId(day)];
    const field = { 'Prato Principal': 'principal', 'Opção': 'opcao' }[choice];
    const dish = !holiday && field && mt && typeof mt === 'object' ? (mt[field] || '') : '';
    const garnish = dish && mt.guarnicao ? mt.guarnicao : '';
    // Chip colorido da opção (a mesma cor dos botões da tela de pedido); o nome do prato vem abaixo
    const idx = (global.mealOptions || []).findIndex(o => o.name === choice);
    const chip = holiday ? '' : `<span class="summary-label"${idx >= 0 ? ` data-opt="${idx}"` : ''}>${esc(choice)}</span>`;
    const main = holiday ? 'Feriado' : (dish ? `<span class="summary-dish">${esc(dish)}</span>` : '');
    return `<div class="summary-row${holiday ? ' holiday' : ''}"><span class="summary-day">${esc(day.replace('-feira', ''))}</span><span class="summary-choice">${chip}${main}${garnish ? `<small>com ${esc(garnish)}</small>` : ''}${notes ? `<small class="summary-note">${esc(notes)}</small>` : ''}</span></div>`;
  }

  // ===== Verifica se ja existe pedido do funcionario =====
  async function checkExistingOrder(rgf) {
    if (!rgf || !auth.currentUser) return;
    try {
      const q = fb.query(fb.collection(global.db, "pedidosDaSemana"), fb.where("employeeRGF", "==", rgf));
      // Abre com os pedidos salvos no celular; se o servidor trouxer outro resultado, refaz a tela
      const snapshot = await fb.getCacheFirst(q, (fresh) => {
        if (document.getElementById('employeeRGF').value.trim() === rgf) showOrderState(fresh, rgf);
      });
      if (document.getElementById('employeeRGF').value.trim() === rgf) showOrderState(snapshot, rgf);
    } catch (error) { console.error(error); }
  }

  function showOrderState(snapshot, rgf) {
    const st = S();
    try {
      const wizardContainer = document.getElementById('order-wizard-container');
      const existingContainer = document.getElementById('existing-order-container');
      const publicReportBtnContainer = document.getElementById('publicReportButtonContainer');
      let latestOrder = null;
      let latestTime = 0;
      // Pedido da semana atual, mesmo vendo a próxima: alimenta a caixa "Hoje o seu almoço é"
      let currentOrder = null;
      let currentTime = 0;
      if (!snapshot.empty) {
        snapshot.forEach(doc => {
          const data = doc.data();
          const isNext = !!data.isNextWeek;
          const time = data.timestamp ? fb.safeToMillis(data.timestamp) : 0;
          if (isNext === st.viewingNextWeek && time >= latestTime) { latestTime = time; latestOrder = data; }
          if (!isNext && time >= currentTime) { currentTime = time; currentOrder = data; }
        });
      }
      st.todayOrder = currentOrder;
      if (global.renderToday) global.renderToday();
      if (latestOrder) {
        displayExistingOrder(latestOrder);
        wizardContainer.classList.add('hidden');
        existingContainer.classList.remove('hidden');
        publicReportBtnContainer.classList.remove('hidden');
        return;
      }
      existingContainer.classList.add('hidden');
      publicReportBtnContainer.classList.add('hidden');
      // v3.1: se a imagem do cardápio não mudou e o usuário já está escolhendo,
      // NÃO zera as escolhas nem volta pro passo 0 (fix do bug visual).
      const stImgChanged = st.menuImageChanged;
      if (stImgChanged || st.userChoices.length === 0) {
        st.currentDayIndex = -1;
        st.userChoices = [];
        st.dayNotes = {};
      }
      renderWizardStep(st.currentDayIndex);
      // Tem pedido para fazer: a tela de pedido (foto grande + escolha) abre sozinha,
      // uma vez por RGF e semana; "Voltar" leva à tela normal
      const autoKey = rgf + '|' + (st.viewingNextWeek ? 'next' : 'cur');
      const homeVisible = document.getElementById('form-container')?.offsetParent !== null;
      if (st.orderScreenAutoKey !== autoKey && homeVisible && st.weeklyMenu.menuImageBase64 && typeof menuViewerOpen === 'function') {
        st.orderScreenAutoKey = autoKey;
        if (!(typeof MENU_VIEWER !== 'undefined' && MENU_VIEWER.isOpen)) menuViewerOpen();
      }
    } catch (error) { console.error(error); }
  }

  // ===== Selecao no wizard =====
  // Marca a opção do dia ativo e, depois de mostrar a marcação, passa sozinho
  // para o próximo dia que falta (os chips deixam voltar a qualquer dia)
  function handleWizardSelection(event) {
    const st = S();
    const choiceBtn = event.target.closest('.wizard-btn');
    if (!choiceBtn) return;
    const index = st.currentDayIndex;
    if (!(index >= 0 && index < weekDays.length)) return;
    st.userChoices[index] = {
      day: weekDays[index],
      choice: choiceBtn.dataset.value,
      notes: document.getElementById('wizard-notes').value.trim()
    };
    renderWizardStep(index);
    const pending = global.findPendingDay(st, index);
    if (pending !== -1) {
      st.wizardAdvanceTimer = setTimeout(() => {
        if (st.currentDayIndex === index) renderWizardStep(pending);
      }, 650); // tempo para ver o botão "pular" e a marca ✓ antes de passar ao próximo dia
    }
  }

  // Botão da barra: "Próximo dia" vai ao próximo pendente; com tudo escolhido abre a revisão
  function handleWizardNext() {
    const st = S();
    const pending = global.findPendingDay(st, st.currentDayIndex);
    if (pending === -1) openConfirmationModal();
    else renderWizardStep(pending);
  }

  function handleWizardDayChip(event) {
    const chip = event.target.closest('.day-chip');
    if (!chip) return;
    renderWizardStep(Number(chip.dataset.dayIndex));
  }

  // Observação fica guardada por dia, mesmo antes de escolher o prato
  function handleWizardNotes(event) {
    const st = S();
    const index = st.currentDayIndex;
    if (!st.dayNotes) st.dayNotes = {};
    st.dayNotes[index] = event.target.value;
    const current = st.userChoices[index];
    if (current && current.choice !== 'FERIADO') current.notes = event.target.value.trim();
  }

  // ===== Valida formulario e decide o que mostrar =====
  async function validateForm() {
    const st = S();
    if (!auth.currentUser) return;
    const nameInput = document.getElementById('employeeName');
    const rgfInput = document.getElementById('employeeRGF');
    const name = nameInput?.value.trim();
    const rgf = rgfInput?.value.trim();
    const guidanceSection = document.getElementById('guidanceSection');
    const orderSection = document.getElementById('order-section');
    const publicReportBtnContainer = document.getElementById('publicReportButtonContainer');
    const isValidUser = name && rgf;

    if (isValidUser && !st.autoSwitchDone && st.currentMenuData.nextMenuImageBase64) {
      try {
        const q = fb.query(fb.collection(global.db, "pedidosDaSemana"), fb.where("employeeRGF", "==", rgf));
        const snap = await fb.getCacheFirst(q);
        let hasNextOrder = false;
        snap.forEach(doc => { if (doc.data().isNextWeek === true) hasNextOrder = true; });
        if (!hasNextOrder) {
          st.viewingNextWeek = true;
          st.autoSwitchDone = true;
          updateUserViewUI();
          return;
        } else { st.autoSwitchDone = true; }
      } catch (err) { st.autoSwitchDone = true; }
    }

    if (st.weeklyMenu.menuImageBase64) {
      if (!isValidUser) {
        orderSection.classList.add('hidden');
        publicReportBtnContainer.classList.add('hidden');
        guidanceSection.classList.remove('hidden');
        document.getElementById('guidanceText').textContent = 'Por favor, insira o seu RGF para começar.';
      } else {
        guidanceSection.classList.add('hidden');
        orderSection.classList.remove('hidden');
        await checkExistingOrder(rgf);
        if (document.activeElement === rgfInput) {
          setTimeout(() => { document.getElementById('order-section').scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 150);
        }
      }
    } else {
      orderSection.classList.add('hidden');
      publicReportBtnContainer.classList.add('hidden');
      guidanceSection.classList.remove('hidden');
      document.getElementById('guidanceText').textContent = 'Nenhum cardápio disponível para a seleção atual.';
    }
  }

  // ===== Modal de confirmacao do pedido =====
  function openConfirmationModal() {
    const st = S();
    // Finalizado de dentro do zoom: fecha o visualizador, senão a confirmação abre por trás dele
    st.reviewFromOrderScreen = typeof MENU_VIEWER !== 'undefined' && MENU_VIEWER.isOpen;
    if (st.reviewFromOrderScreen && typeof menuViewerClose === 'function') menuViewerClose();
    st.tempOrderData = {
      employeeName: document.getElementById('employeeName').value.trim(),
      employeeRGF: document.getElementById('employeeRGF').value.trim(),
      timestamp: fb.serverTimestamp()
    };
    const summaryContainer = document.getElementById('confirmation-summary');
    // userChoices é indexado pelo dia (0 = segunda): os chips deixam escolher fora de ordem
    const items = st.userChoices.filter(item => item && item.day);
    items.forEach(item => {
      const dayId = getDayId(item.day);
      st.tempOrderData[dayId] = item.choice;
      if (item.notes && item.choice !== 'FERIADO') st.tempOrderData[`${dayId}_notes`] = item.notes;
    });
    summaryContainer.innerHTML = items.map(item => summaryRow(item.day, item.choice, item.choice === 'FERIADO' ? '' : item.notes)).join('');
    document.getElementById('confirmation-week').textContent = `Semana de ${global.getWeekRangeText()}`;
    document.getElementById('confirmation-modal').classList.remove('hidden');
  }

  // Depois de enviar: a lista da semana com o nome dos pratos de verdade (cardápio digitado, quando
  // o ADM preencheu) e a opção escolhida em cada dia. Feriado não entra na lista.
  function renderSuccessWeek(st) {
    const box = document.getElementById('success-week');
    const list = document.getElementById('success-week-list');
    if (!box || !list) return;
    const rows = weekDays.map(day => {
      const dayId = getDayId(day);
      const choice = st.tempOrderData[dayId];
      return choice && choice !== 'FERIADO' ? summaryRow(day, choice, st.tempOrderData[`${dayId}_notes`]) : '';
    }).join('');
    list.innerHTML = rows;
    box.classList.toggle('hidden', !rows);
  }

  // ===== Envia pedido =====
  // A tela só diz "Pedido enviado!" depois que o banco confirma. Sem internet (ou com sinal ruim) diz
  // que ficou guardado no celular; se o banco recusar, volta para a revisão com as escolhas intactas.
  const CONFIRM_WAIT_MS = 8000;

  function showSuccess(st, sent) {
    const name = st.tempOrderData.employeeName;
    document.getElementById('confirmation-modal').classList.add('hidden');
    document.getElementById('form-container').classList.add('hidden');
    document.getElementById('success-message').classList.remove('hidden');
    document.getElementById('success-message').classList.toggle('waiting', !sent);
    document.getElementById('success-title').textContent = sent ? 'Pedido enviado!' : 'Pedido guardado no celular';
    document.getElementById('success-text').textContent = sent
      ? `Obrigado, ${name}. O seu pedido foi registrado com sucesso.`
      : `${name}, o seu pedido ainda não chegou à cozinha. Ele será enviado sozinho quando a internet voltar: abra o app de novo com internet para conferir.`;
    renderSuccessWeek(st);
  }

  async function submitOrder() {
    const st = S();
    if (!auth.currentUser || st.sendingOrder) return;
    st.sendingOrder = true;
    const button = document.getElementById('submitOrder');
    const editButton = document.getElementById('btn-edit-wizard');
    button.disabled = true; editButton.disabled = true;
    button.textContent = 'Enviando...';
    const order = { ...st.tempOrderData, isNextWeek: st.viewingNextWeek };
    const refused = (error) => {
      console.error('[pedido] recusado:', error);
      document.getElementById('success-message').classList.add('hidden');
      document.getElementById('form-container').classList.remove('hidden');
      document.getElementById('confirmation-modal').classList.remove('hidden');
      showToast('O pedido NÃO foi enviado. Toque em "Confirmar e enviar" de novo; se repetir, avise o encarregado.', 'error', 10000);
    };
    try {
      // O Firebase guarda no celular na hora e envia assim que houver internet
      const sending = fb.addDoc(fb.collection(global.db, "pedidosDaSemana"), order);
      const wait = navigator.onLine ? CONFIRM_WAIT_MS : 0;
      const result = await Promise.race([
        sending.then(() => 'sent'),
        new Promise(r => setTimeout(() => r('waiting'), wait))
      ]);
      if (result === 'sent') {
        if (global.triggerOrderDoneNotification) global.triggerOrderDoneNotification(order);
        showSuccess(st, true);
        showToast("Pedido enviado com sucesso!", 'success');
        return;
      }
      // Fica na fila (sobrevive a fechar o app); o aviso ao ADM vai junto quando o pedido chegar
      if (global.triggerOrderDoneNotification) global.triggerOrderDoneNotification(order);
      showSuccess(st, false);
      sending.then(() => { showSuccess(st, true); showToast("Pedido enviado com sucesso!", 'success'); }, refused);
    } catch (error) {
      refused(error);
    } finally {
      st.sendingOrder = false;
      button.disabled = false; editButton.disabled = false;
      button.textContent = 'Confirmar e enviar';
    }
  }

  // Outra pessoa neste aparelho: as escolhas de quem estava antes não podem ir no pedido dela
  function resetOrderChoices() {
    const st = S();
    st.userChoices = [];
    st.dayNotes = {};
    st.currentDayIndex = -1;
    st.todayOrder = null;
    st.orderScreenAutoKey = null;
  }

  global.resetOrderChoices = resetOrderChoices;
  global.findEmployeeByRGF = findEmployeeByRGF;
  global.cachedEmployeeName = cachedEmployeeName;
  global.displayExistingOrder = displayExistingOrder;
  global.checkExistingOrder = checkExistingOrder;
  global.handleWizardSelection = handleWizardSelection;
  global.handleWizardNext = handleWizardNext;
  global.handleWizardDayChip = handleWizardDayChip;
  global.handleWizardNotes = handleWizardNotes;
  // Toda validação termina redesenhando a tela de início (home.js)
  global.validateForm = async function () {
    try { await validateForm(); } finally { if (global.renderHome) global.renderHome(); }
  };
  global.openConfirmationModal = openConfirmationModal;
  global.submitOrder = submitOrder;
})(window);