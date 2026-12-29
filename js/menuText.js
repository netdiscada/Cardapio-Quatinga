// Cardapio Quatinga - menuText.js
// ADM: cardapio digitado (principal, opcao e guarnicao de cada dia) da semana atual ou da
// proxima. "Preencher com IA" manda a foto ao Worker (Workers AI / Gemini), que salva em menuText /
// nextMenuText se a semana estiver vazia; com texto, a leitura vira rascunho para o ADM escolher. Aba Dev: chave do Gemini (guardada pelo Worker).

(function (global) {
  const fb = global.fb;
  const esc = global.escapeHtml;
  const weekDays = global.weekDays;
  const getDayId = global.getDayId;
  const S = function () { return global.__state; };
  const $ = function (id) { return document.getElementById(id); };
  const FIELDS = [['principal', 'Prato principal'], ['opcao', 'Opção'], ['guarnicao', 'Guarnição']];
  let target = 'current';

  // Leitura em andamento, registro e edicoes nao salvas, por semana. Ficam fora da tela:
  // fechar a janela, trocar de aba ou o banco atualizar nao perde nada
  const jobs = { current: null, next: null };
  const typed = { current: null, next: null };

  function keyOf(week) { return week === 'next' ? 'nextMenuText' : 'menuText'; }

  // Foto que a IA vai ler: a da semana escolhida (na próxima, a recém-recortada vale mais)
  function targetImage(week) {
    const st = S();
    if (week === 'next') return st.finalImageBase64 || st.currentMenuData.nextMenuImageBase64 || '';
    return st.currentMenuData.menuImageBase64 || '';
  }

  // Identifica a foto: um rascunho da IA so vale para a foto que ela leu
  function photoSig(dataUrl) { return dataUrl.length + ':' + dataUrl.slice(-32); }

  function hasDish(text) {
    return Object.values(text || {}).some(day => Object.values(day || {}).some(v => String(v || '').trim()));
  }

  // Leitura que ficou esperando o ADM porque a semana ja tinha texto
  function draftFor(week) {
    const draft = (S().currentMenuData.aiDraft || {})[week];
    return draft && draft.days && draft.sig === photoSig(targetImage(week)) ? draft : null;
  }

  // A IA leu esta foto agora há pouco? Se não, os pratos digitados são de antes da troca
  const readPhoto = { current: '', next: '' };
  global.menuTextIsFromOtherPhoto = (photo) => hasDish(S().currentMenuData.nextMenuText) && readPhoto.next !== photoSig(photo);

  function dishList(days) {
    return weekDays.map(day => {
      const v = days[getDayId(day)] || {};
      return `<li><b>${esc(day.replace('-feira', ''))}:</b> ${esc([v.principal, v.opcao, v.guarnicao].filter(Boolean).join(' · ') || '—')}</li>`;
    }).join('');
  }

  function renderLog() {
    const box = $('menutext-log');
    const job = jobs[target];
    box.classList.toggle('hidden', !job);
    if (!job) { box.innerHTML = ''; return; }
    const lines = job.log.map(l => `<li class="${l.kind}">${esc(l.text)}</li>`);
    if (job.running) lines.push(`<li class="wait">Esperando a resposta da IA… ${Math.round((Date.now() - job.t0) / 1000)} s</li>`);
    box.innerHTML = lines.join('');
  }

  function renderDraft() {
    const box = $('menutext-draft');
    const draft = jobs[target] && jobs[target].running ? null : draftFor(target);
    box.classList.toggle('hidden', !draft);
    box.innerHTML = draft ? `<p><b>A IA leu a foto, mas já existe texto.</b> Qual fica?</p><ul>${dishList(draft.days)}</ul>
      <div><button type="button" class="btn-primary" data-draft="use">Usar o da IA</button><button type="button" class="btn-secondary" data-draft="drop">Manter o meu</button></div>` : '';
  }

  function renderEditor() {
    const st = S();
    const data = typed[target] || st.currentMenuData[keyOf(target)] || {};
    const holidays = (target === 'next' ? st.currentMenuData.nextHolidays : st.currentMenuData.holidays) || [];
    const reading = !!(jobs[target] && jobs[target].running);
    $('menutext-grid').innerHTML = weekDays.map(day => {
      const id = getDayId(day);
      const v = data[id] || {};
      const holiday = holidays.includes(id);
      return `<fieldset class="mt-day${holiday ? ' holiday' : ''}" data-day="${id}">
        <legend>${esc(day.replace('-feira', ''))}${holiday ? ' <span>feriado</span>' : ''}</legend>
        ${FIELDS.map(([f, label]) => `<label><span>${label}</span><input type="text" maxlength="120" data-field="${f}" value="${esc(v[f] || '')}" placeholder="${holiday ? 'Sem almoço' : '—'}"${reading ? ' disabled' : ''}></label>`).join('')}
      </fieldset>`;
    }).join('');
    document.querySelectorAll('#menutext-tabs button').forEach(b => b.classList.toggle('active', b.dataset.target === target));
    const has = !!targetImage(target);
    $('menutext-ai').disabled = !has || reading;
    $('menutext-save').disabled = reading;
    $('menutext-clear').disabled = reading;
    $('menutext-status').textContent = reading ? 'A IA está lendo. Pode sair desta tela: ela salva sozinha e avisa.'
      : typed[target] ? 'Há mudanças não salvas.'
      : has ? (hasDish(st.currentMenuData[keyOf(target)]) ? 'Texto salvo. Os funcionários veem os nomes dos pratos.' : 'Ainda sem texto: os funcionários veem só a foto.')
      : (target === 'next' ? 'Escolha e recorte a foto da próxima semana primeiro.' : 'Não há cardápio ativo.');
    renderLog();
    renderDraft();
  }

  function readEditor() {
    const out = {};
    let any = false;
    document.querySelectorAll('#menutext-grid .mt-day').forEach(fs => {
      const day = {};
      fs.querySelectorAll('input[data-field]').forEach(inp => {
        day[inp.dataset.field] = inp.value.trim();
        if (day[inp.dataset.field]) any = true;
      });
      out[fs.dataset.day] = day;
    });
    return any ? out : {};
  }

  // Reduz a foto (lado maior 1024 px, JPEG 0.72) antes de mandar: menos dados, IA mais rápida
  async function compressForAi(dataUrl) {
    try {
      const img = new Image();
      img.src = dataUrl;
      await img.decode();
      const k = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const out = c.toDataURL('image/jpeg', 0.72);
      return out.length < dataUrl.length ? out : dataUrl;
    } catch (e) {
      return dataUrl;
    }
  }

  function providerLabel(r) {
    const name = r.provider === 'gemini' ? 'Gemini' : 'Cloudflare';
    return `${name}${r.model ? ' · ' + r.model : ''}${r.ms ? ' · ' + Math.round(r.ms / 1000) + ' s' : ''}`;
  }

  // Mesma regra do Worker, usada quando ele nao conseguiu salvar (ou no modo teste)
  async function saveFromApp(week, days, sig) {
    const ref = global.getMenuDocRef();
    return fb.runTransaction(global.db, async (tx) => {
      const snap = await tx.get(ref);
      const data = (snap.exists && snap.data()) || {};
      const keep = hasDish(data[keyOf(week)]);
      tx.set(ref, keep ? { aiDraft: { [week]: { days, sig } } } : { [keyOf(week)]: days, aiDraft: { [week]: null } }, { merge: true });
      return keep ? 'draft' : 'text';
    });
  }

  function applyLocal(week, saved, days, sig) {
    const data = S().currentMenuData;
    const drafts = { ...(data.aiDraft || {}) };
    if (saved === 'text') { data[keyOf(week)] = days; delete drafts[week]; }
    else drafts[week] = { days, sig };
    data.aiDraft = drafts;
  }

  function refresh() {
    if ($('menutext-grid')) renderEditor();
    if (global.renderAdminHome) global.renderAdminHome();
  }

  async function fillWithAi(confirmed) {
    const week = target;
    const original = targetImage(week);
    if (!original || (jobs[week] && jobs[week].running)) return;
    if (confirmed !== true && typed[week] && hasDish(typed[week])) {
      showCustomConfirm('Há pratos digitados e não salvos. A leitura da IA vai descartar esse texto. Continuar?', () => { target = week; fillWithAi(true); });
      return;
    }
    const job = jobs[week] = { running: true, t0: Date.now(), log: [] };
    const log = (text, kind = 'ok') => { job.log.push({ text, kind }); if (target === week) renderLog(); };
    const label = week === 'next' ? 'próxima semana' : 'semana atual';
    typed[week] = null;
    refresh();
    const tick = setInterval(() => { if (target === week) renderLog(); }, 1000);
    try {
      const img = await compressForAi(original);
      const sig = photoSig(original);
      log(`Foto preparada (${Math.round(img.length * 0.75 / 1024)} KB)`);
      log('Foto enviada para a IA');
      const r = await global.callNotifyEndpoint({ type: 'menu_ai', image: img, week, photoSig: sig });
      (r.errors || []).forEach(e => log('Falhou: ' + e, 'bad'));
      if (r.error || !r.days) throw new Error(r.error || 'sem resposta');
      const days = Object.values(r.days).filter(d => d.principal || d.opcao).length;
      log(`${providerLabel(r)} leu a foto: ${days} dia(s) com prato`);
      let saved = r.saved;
      if (!saved) {
        try { saved = await saveFromApp(week, r.days, sig); }
        catch (e) {
          console.error('[menuText] salvar falhou:', e.message);
          typed[week] = r.days;
          log('Não consegui salvar. O texto está abaixo: toque em Salvar.', 'bad');
          showToast(`IA leu a ${label}, mas não salvou. Toque em Salvar.`, 'error', 8000);
          return;
        }
      }
      if (saved === 'stale') {
        log('A semana virou durante a leitura: nada foi salvo. Leia de novo.', 'bad');
        showToast('A semana virou durante a leitura. Nada foi salvo.', 'error', 8000);
        return;
      }
      applyLocal(week, saved, r.days, sig);
      if (saved === 'text') {
        readPhoto[week] = sig;
        log('Salvo. Os funcionários já veem os pratos: confira.');
        if (week === 'next' && S().finalImageBase64) log('Falta salvar a foto da próxima semana.', 'bad');
        showToast(`IA leu e salvou a ${label}. Confira os pratos.`, 'success', 7000);
      } else {
        log('Já havia texto: escolha abaixo qual fica.');
        showToast(`IA leu a ${label}. Já havia texto: escolha qual fica.`, 'info', 8000);
      }
    } catch (err) {
      console.error('[menuText] IA falhou:', err.message);
      const lost = err.name === 'AbortError' || /fetch|network/i.test(err.message);
      log(lost ? 'A conexão caiu ou demorou demais. Se o servidor terminar, o texto aparece sozinho; senão, toque em Ler com IA de novo.'
        : 'A IA não conseguiu ler: ' + err.message + '. Tente de novo ou digite à mão.', 'bad');
      showToast('A IA não conseguiu ler a foto.', 'error', 6000);
    } finally {
      clearInterval(tick);
      job.running = false;
      refresh();
    }
  }

  async function saveValue(week, value, message) {
    const data = { [keyOf(week)]: value, aiDraft: { [week]: null } };
    await fb.setDoc(global.getMenuDocRef(), data, { merge: true });
    const menu = S().currentMenuData;
    menu[keyOf(week)] = value;
    menu.aiDraft = { ...(menu.aiDraft || {}), [week]: null };
    typed[week] = null;
    showToast(message, 'success');
    refresh();
  }

  async function saveText() {
    const btn = $('menutext-save');
    btn.disabled = true;
    try {
      const value = readEditor();
      await saveValue(target, value, Object.keys(value).length ? 'Cardápio digitado salvo.' : 'Texto apagado: os funcionários veem só a foto.');
    } catch (err) {
      showToast('Não foi possível salvar o texto.', 'error');
    } finally {
      btn.disabled = false;
    }
  }

  async function onDraft(e) {
    const b = e.target.closest('button[data-draft]');
    const draft = b && draftFor(target);
    if (!draft) return;
    const week = target;
    try {
      if (b.dataset.draft === 'use') await saveValue(week, draft.days, 'Texto da IA salvo.');
      else {
        await fb.setDoc(global.getMenuDocRef(), { aiDraft: { [week]: null } }, { merge: true });
        S().currentMenuData.aiDraft = { ...(S().currentMenuData.aiDraft || {}), [week]: null };
        refresh();
      }
    } catch (err) {
      showToast('Não foi possível salvar.', 'error');
    }
  }

  // ===== Aba Dev: chave do Gemini =====
  const DEFAULT_MODELS = {
    gemini: ['gemini-flash-latest', 'gemini-3.8-flash', 'gemini-flash-lite-latest', 'gemini-2.5-flash'],
    cloudflare: ['@cf/meta/llama-4-scout-17b-16e-instruct', '@cf/meta/llama-3.2-11b-vision-instruct']
  };
  let aiOrder = 'gemini_first';

  function fillSelect(sel, list, value, autoLabel) {
    sel.innerHTML = `<option value="auto">${autoLabel}</option>` + list.map(v => `<option value="${esc(v)}">${esc(v.replace('@cf/', ''))}</option>`).join('');
    sel.value = list.includes(value) ? value : 'auto';
  }

  function paintOrder() {
    document.querySelectorAll('#ai-order button').forEach(b => b.classList.toggle('active', b.dataset.order === aiOrder));
  }

  async function aiConfig(payload) {
    const box = $('ai-config-status');
    try {
      const r = await global.callNotifyEndpoint({ type: 'ai_config', ...payload });
      if (r.error) throw new Error(r.error);
      box.innerHTML = `<span class="ai-chip ${r.cloudflare && r.cloudflare.available ? 'on' : ''}">Cloudflare ${r.cloudflare && r.cloudflare.available ? 'ligada' : 'indisponível'}</span>
        <span class="ai-chip ${r.gemini.configured ? 'on' : ''}">Gemini ${r.gemini.configured ? '••••' + esc(r.gemini.end) : 'sem chave'}</span>`;
      $('ai-key-clear').classList.toggle('hidden', !r.gemini.configured);
      const models = r.models || DEFAULT_MODELS;
      const prefs = r.prefs || {};
      aiOrder = prefs.order || aiOrder;
      paintOrder();
      fillSelect($('ai-gemini-model'), models.gemini, prefs.geminiModel, 'Automático (recomendado)');
      fillSelect($('ai-cf-model'), models.cloudflare, prefs.cfModel, 'Automático');
      return true;
    } catch (err) {
      box.textContent = 'Erro: ' + err.message;
      showToast(err.message, 'error', 7000);
      return false;
    }
  }

  async function savePrefs() {
    const ok = await aiConfig({ action: 'prefs', order: aiOrder, geminiModel: $('ai-gemini-model').value, cfModel: $('ai-cf-model').value });
    if (ok) showToast('Escolhas da IA salvas.', 'success');
  }

  // Testa a leitura com a foto da semana atual, sem mexer no texto salvo
  async function testAi() {
    const src = S().currentMenuData.menuImageBase64;
    const out = $('ai-test-result');
    if (!src) { showToast('Não há cardápio ativo para testar.', 'info'); return; }
    const btn = $('ai-test');
    btn.disabled = true;
    out.classList.remove('hidden');
    const t0 = Date.now();
    const tick = setInterval(() => { out.textContent = `Testando... ${Math.round((Date.now() - t0) / 1000)} s`; }, 1000);
    try {
      const img = await compressForAi(src);
      const r = await global.callNotifyEndpoint({ type: 'menu_ai', image: img, provider: aiOrder, geminiModel: $('ai-gemini-model').value, cfModel: $('ai-cf-model').value });
      const total = Math.round((Date.now() - t0) / 1000);
      if (r.error || !r.days) {
        out.innerHTML = `<b>Falhou em ${total} s.</b><ul>${(r.errors || [r.error]).map(e => `<li>${esc(e)}</li>`).join('')}</ul>`;
      } else {
        const lines = weekDays.map(day => {
          const v = r.days[getDayId(day)] || {};
          return `<li><b>${esc(day.replace('-feira', ''))}:</b> ${esc([v.principal, v.opcao, v.guarnicao].filter(Boolean).join(' · ') || '—')}</li>`;
        }).join('');
        out.innerHTML = `<b>Leu em ${total} s</b> (${esc(providerLabel(r))})<ul>${lines}</ul>${r.errors && r.errors.length ? `<p class="ai-help">Antes falhou: ${esc(r.errors.join(' | '))}</p>` : ''}`;
      }
    } catch (err) {
      out.textContent = 'Erro: ' + err.message;
    } finally {
      clearInterval(tick);
      btn.disabled = false;
    }
  }

  function bind() {
    if (!$('menutext-grid')) return;
    $('menutext-tabs').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-target]');
      if (!b) return;
      target = b.dataset.target;
      renderEditor();
    });
    $('menutext-grid').addEventListener('input', () => {
      typed[target] = readEditor();
      $('menutext-status').textContent = 'Há mudanças não salvas.';
    });
    $('menutext-draft').addEventListener('click', onDraft);
    $('menutext-ai').addEventListener('click', fillWithAi);
    // Botão na aba de inserir a imagem: lê a foto da próxima semana e abre a revisão do texto
    $('uploadAiBtn')?.addEventListener('click', () => {
      target = 'next';
      if (global.openAdmPop) global.openAdmPop('menutext-card', 'Cardápio digitado');
      else renderEditor();
      fillWithAi();
    });
    $('menutext-save').addEventListener('click', saveText);
    $('menutext-clear').addEventListener('click', () => {
      document.querySelectorAll('#menutext-grid input').forEach(i => { i.value = ''; });
      typed[target] = readEditor();
      $('menutext-status').textContent = 'Há mudanças não salvas.';
    });
    $('ai-config-refresh')?.addEventListener('click', () => aiConfig({ action: 'get' }));
    $('ai-order')?.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-order]');
      if (b) { aiOrder = b.dataset.order; paintOrder(); }
    });
    $('ai-prefs-save')?.addEventListener('click', savePrefs);
    $('ai-test')?.addEventListener('click', testAi);
    document.querySelector('[data-admin-tab="dev"]')?.addEventListener('click', () => aiConfig({ action: 'get' }));
    $('ai-key-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = $('ai-key-input');
      if (!input.value.trim()) return;
      if (await aiConfig({ action: 'set', geminiKey: input.value.trim() })) { input.value = ''; showToast('Chave do Gemini salva.', 'success'); }
    });
    $('ai-key-clear')?.addEventListener('click', () => {
      showCustomConfirm('Apagar a chave do Gemini?', () => aiConfig({ action: 'clear' }));
    });
  }

  global.isMenuAiReading = function () { return !!(jobs.current && jobs.current.running) || !!(jobs.next && jobs.next.running); };
  global.openMenuText = function (week) {
    target = week === 'next' ? 'next' : 'current';
    if (global.openAdmPop) global.openAdmPop('menutext-card', 'Cardápio digitado');
    else renderEditor();
  };
  global.renderMenuTextEditor = function () { if ($('menutext-grid')) renderEditor(); };
  global.loadAiConfig = function () { if ($('ai-config-status')) aiConfig({ action: 'get' }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})(window);
