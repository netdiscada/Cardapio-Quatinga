// Cardapio Quatinga v2 - db.js
// Camada de dados Firestore. Facade que emula os helpers modulares do v1.x sobre a
// API compat (build classico) + funcoes de rotacao da semana e limpeza de pedidos.
// Carregado em 3o lugar no index.html. Escopo global via window.

(function (global) {
  const firebase = global.firebase;
  const { db } = global;

  // =====================================================================
  // FACADE — emula os helpers ES-module do v1.x sobre o build compat.
  // Assim o codigo de negocio permanece identico ao original.
  // =====================================================================
  function collection(dbRef, path) { return dbRef.collection(path); }
  function doc() {
    const first = arguments[0];
    if (arguments.length === 2) {
      // doc(db, "cardapio/semanal")  OU  doc(colRef, "id")
      // Se first tem .collection -> e um Database; senao e uma CollectionReference.
      const isDb = typeof first.collection === 'function' && typeof first.doc === 'function';
      // Ambos tem .doc; para db.doc(p) usa path; para colRef.doc(id) usa id.
      return first.doc(arguments[1]);
    }
    // doc(db, "col", "id")
    return first.collection(arguments[1]).doc(arguments[2]);
  }
  function addDoc(col, data) { return col.add(data); }
  function onSnapshot(ref, cb, errCb) { return ref.onSnapshot(cb, errCb); }
  function serverTimestamp() { return global.serverTimestamp(); }

// =====================================================================
// HELPER DE SEGURANÇA — safeToMillis (regressão: bug #001)
// Conversão defensiva de timestamp do Firestore para millis.
// Aceita:
//   - Objeto Firebase Timestamp (com .toMillis())
//   - Objeto Date nativo
//   - String ISO (converte para Date)
//   - null/undefined (retorna 0)
//   - Número (já é millis)
// Motivo: dados injetados via script podem gravar string ISO no campo
// timestamp, enquanto o SDK Firebase grava objetos Timestamp.
// Sem esse helper, .toMillis() em string lança erro e deixa a lista
// de pedidos vazia no frontend.
// =====================================================================
function safeToMillis(ts) {
  if (ts == null) return 0;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'string') {
    const d = new Date(ts);
    if (!isNaN(d.getTime())) return d.getTime();
  }
  if (typeof ts === 'number') return ts;
  return 0;
}
  function where(field, op, val) { return { __fq: 'where', field: field, op: op, val: val }; }
  function orderBy(field, direction) { return { __fq: 'orderBy', field: field, direction: direction || 'asc' }; }
  function query(colOrRef) {
    let q = colOrRef;
    for (let i = 1; i < arguments.length; i++) {
      const c = arguments[i];
      if (c.__fq === 'where') q = q.where(c.field, c.op, c.val);
      else if (c.__fq === 'orderBy') q = q.orderBy(c.field, c.direction);
    }
    return q;
  }
  // Leitura rápida: sem internet vai direto ao cache do celular; com internet espera o
  // servidor no máximo 2,5 s e então usa o cache (sozinho o Firestore esperava ~10 s).
  // Se o cache não tiver o dado, continua esperando o servidor.
  const SERVER_WAIT_MS = 2500;
  function setNetSlow(slow) {
    if (global.setConnectionSlow) global.setConnectionSlow(slow);
  }
  function getFast(ref) {
    if (!navigator.onLine) return ref.get({ source: 'cache' }).catch(() => ref.get());
    const server = ref.get();
    return new Promise((resolve, reject) => {
      let done = false;
      server.then((r) => { setNetSlow(false); if (!done) { done = true; resolve(r); } },
        (e) => { if (!done) { done = true; reject(e); } });
      setTimeout(() => {
        if (done) return;
        ref.get({ source: 'cache' }).then((r) => {
          // Consulta sem nada no cache volta vazia: nesse caso vale esperar o servidor
          if (done || (r.docs && r.empty)) return;
          done = true;
          setNetSlow(true);
          resolve(r);
        }, () => {});
      }, SERVER_WAIT_MS);
    });
  }
  function getDoc(ref) { return getFast(ref); }
  function getDocs(ref) { return getFast(ref); }

  // Cache primeiro (abertura do app): com o dado já salvo no celular a tela abre na hora,
  // sem esperar a internet. O servidor é consultado por trás e, se a resposta vier
  // diferente, onFresh(snapshot) refaz a tela. Sem nada salvo (ou consulta vazia no
  // cache, que pode ser só falta de dado) cai no getFast, que espera o servidor.
  // Servidor sem responder em 4 s liga o aviso "Offline · usando dados salvos": com sinal
  // ruim os dados continuam ligados e o navegador não percebe que está sem internet.
  const SLOW_MS = 4000;
  function snapKey(s) {
    return JSON.stringify(s.docs ? s.docs.map(d => [d.id, d.data()]) : [s.exists, s.exists ? s.data() : null]);
  }
  function getCacheFirst(ref, onFresh) {
    return ref.get({ source: 'cache' }).then((cached) => {
      if (cached.docs ? cached.empty : !cached.exists) return getFast(ref);
      const slow = setTimeout(() => setNetSlow(true), SLOW_MS);
      ref.get({ source: 'server' }).then((fresh) => {
        clearTimeout(slow);
        setNetSlow(false);
        if (onFresh && snapKey(fresh) !== snapKey(cached)) onFresh(fresh);
      }, () => { clearTimeout(slow); setNetSlow(true); });
      return cached;
    }, () => getFast(ref));
  }
  function setDoc(ref, data, opts) { return ref.set(data, opts); }
  function updateDoc(ref, data) { return ref.update(data); }
  function deleteDoc(ref) { return ref.delete(); }
  function writeBatch(d) { return d.batch(); }
  function runTransaction(d, fn) { return d.runTransaction(fn); }

  // expõe helpes para outros modulos
  global.fb = {
    collection: collection,
    doc: doc,
    addDoc: addDoc,
    onSnapshot: onSnapshot,
    getCacheFirst: getCacheFirst,
    serverTimestamp: serverTimestamp,
    where: where,
    orderBy: orderBy,
    query: query,
    getDoc: getDoc,
    getDocs: getDocs,
    setDoc: setDoc,
    updateDoc: updateDoc,
    deleteDoc: deleteDoc,
    writeBatch: writeBatch,
    runTransaction: runTransaction,
    safeToMillis: safeToMillis
  };

  // =====================================================================
  // ROTACAO DA SEMANA (port fiel do v1.x)
  // =====================================================================

  // ===== Calendario das semanas do cardapio =====
  // Sabado e domingo ja contam como a semana que comeca na segunda seguinte (a virada
  // e no sabado 00:00). O doc guarda weekMonday (semana do cardapio atual) e
  // nextWeekMonday (semana do cardapio da proxima semana), em ms.

  function mondayOf(date) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const dow = d.getDay(); // 0=dom ... 6=sab
    const shift = dow === 0 ? 1 : dow === 6 ? 2 : 1 - dow; // fim de semana -> proxima segunda
    d.setDate(d.getDate() + shift);
    return d;
  }

  function addDays(date, days) {
    const d = new Date(date.getTime());
    d.setDate(d.getDate() + days);
    return d;
  }

  // Segunda-feira da semana do proximo cardapio a ser lancado
  function getNextMenuMonday(menuData) {
    const data = menuData || {};
    if (data.nextMenuImageBase64 && data.nextWeekMonday) return new Date(data.nextWeekMonday);
    const base = mondayOf(new Date());
    if (!data.weekMonday) return addDays(base, 7);
    const afterCurrent = addDays(new Date(data.weekMonday), 7);
    // Cardapio atual atrasado (ninguem lancou o da semana): o proximo e a semana corrente
    return afterCurrent > base ? afterCurrent : base;
  }

  // Virada automatica: sabado 00:00 antes da segunda da semana nova
  function getRotationTime(nextMonday) {
    return addDays(nextMonday, -2).getTime();
  }

  global.getNextMenuMonday = getNextMenuMonday;
  global.getRotationTime = getRotationTime;
  global.__weekCalendar = { mondayOf, addDays };

  // Operações que apagam ou viram pedidos leem SEMPRE do servidor: a leitura rápida (getFast) pode
  // devolver a lista guardada no celular e deixar pedidos novos para trás
  function serverOrders() {
    return collection(db, "pedidosDaSemana").get({ source: 'server' });
  }

  // Vira cardápio e pedidos na mesma transação (ou tudo ou nada). expectedTarget: só vira se a data
  // marcada ainda for a mesma, para não virar duas vezes junto com o Worker.
  async function rotateWeek(expectedTarget) {
    const ordersSnap = await serverOrders();
    return runTransaction(db, async (tx) => {
      const snap = await tx.get(global.getMenuDocRef());
      const data = (snap.exists && snap.data()) || {};
      if (!data.nextMenuImageBase64) return false;
      if (expectedTarget && data.targetRotationDate !== expectedTarget) return false;
      const draft = (data.aiDraft || {}).next || null;
      tx.update(global.getMenuDocRef(), {
        menuImageBase64: data.nextMenuImageBase64,
        holidays: data.nextHolidays || [],
        menuText: data.nextMenuText || {},
        weekMonday: data.nextWeekMonday || null,
        nextMenuImageBase64: '',
        nextHolidays: [],
        nextMenuText: {},
        nextWeekMonday: null,
        targetRotationDate: null,
        aiDraft: draft ? { current: draft } : {}
      });
      ordersSnap.forEach(d => {
        if (d.data().isNextWeek === true) tx.update(d.ref, { isNextWeek: false });
        else tx.delete(d.ref);
      });
      return true;
    });
  }

  // autoTurnWeek: o ADM está com o app aberto e passou da hora (o Worker faria em até 15 min)
  async function autoTurnWeek(menuData) {
    try {
      if (await rotateWeek(menuData.targetRotationDate)) showToast("A semana virou automaticamente!", "success");
    } catch (error) { console.warn("Automação em pausa.", error); }
  }

  // turnWeek: virada manual
  async function turnWeek() {
    global.showCustomConfirm("Tem certeza? O cardápio e os pedidos da 'Próxima Semana' substituirão integralmente a 'Semana Atual'.", async () => {
      if (!global.auth.currentUser) return;
      const btn = document.getElementById('btn-turn-week');
      const label = btn.innerHTML;
      btn.disabled = true; btn.textContent = 'Atualizando...';
      try {
        if (await rotateWeek()) {
          showToast("Nova semana iniciada com sucesso!", "success");
          setAdminTab(false);
        } else showToast("Não há cardápio da próxima semana para iniciar.", "error");
      } catch (error) { console.error('[virada]', error); showToast("Falha ao iniciar a semana. Nada foi mudado.", "error"); }
      finally { btn.disabled = false; btn.innerHTML = label; }
    });
  }

  // clearCurrentOrders: apaga todos os pedidos da semana atual (nao-next)
  async function clearCurrentOrders() {
    global.showCustomConfirm("⚠️ Atenção: Isso vai APAGAR TODOS os pedidos cadastrados na Semana Atual. Deseja continuar?", async () => {
      if (!global.auth.currentUser) return;
      try {
        const snap = await serverOrders();
        const batch = writeBatch(db);
        snap.forEach(d => { if (!d.data().isNextWeek) batch.delete(d.ref); });
        await batch.commit();
        showToast("Pedidos apagados com sucesso.", "success");
      } catch (error) { console.error('[pedidos]', error); showToast("Não foi possível apagar. Confira a internet.", "error"); }
    });
  }

  // Apaga o cardápio da próxima semana junto com os pedidos dela
  async function deleteNextWeek() {
    const snap = await serverOrders();
    const batch = writeBatch(db);
    batch.update(global.getMenuDocRef(), { nextMenuImageBase64: '', nextHolidays: [], nextWeekMonday: null, targetRotationDate: null, recado: '', nextMenuText: {}, 'aiDraft.next': null });
    snap.forEach(d => { if (d.data().isNextWeek === true) batch.delete(d.ref); });
    await batch.commit();
  }

  global.deleteNextWeek = deleteNextWeek;
  global.autoTurnWeek = autoTurnWeek;
  global.turnWeek = turnWeek;
  global.clearCurrentOrders = clearCurrentOrders;
})(window);