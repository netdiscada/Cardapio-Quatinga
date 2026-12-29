const CACHE_NAME = 'cardapio-v39';

// ===== Notificacoes do site (Firebase Cloud Messaging) =====
// Com o site fechado o FCM mostra a notificacao sozinho e, no clique, abre o link
// que o Worker mandou (?notif=acao&next=...). Sem config.js aqui: o SW nao tem window.
importScripts('vendor/firebase-app-compat.js', 'vendor/firebase-messaging-compat.js');
firebase.initializeApp({
  apiKey: 'AIzaSyDVaHDQ-gqnRHCEPopne1kzhIKAo2gIIGQ',
  authDomain: 'cardapio-8ddea.firebaseapp.com',
  projectId: 'cardapio-8ddea',
  storageBucket: 'cardapio-8ddea.appspot.com',
  messagingSenderId: '1019677985212',
  appId: '1:1019677985212:web:57c7820a62585a867dc3b9'
});
firebase.messaging();

// Clique nas notificacoes que a propria pagina mostrou (site aberto). As do FCM
// (data.FCM_MSG) ficam com o handler do Firebase.
self.addEventListener('notificationclick', (event) => {
  const data = event.notification.data || {};
  if (data.FCM_MSG || !data.action) return;
  event.notification.close();
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const client = all[0];
    if (client) {
      await client.focus();
      client.postMessage({ type: 'notification-click', action: data.action, isNextWeek: data.isNextWeek });
    } else {
      const url = new URL('./', self.registration.scope);
      url.searchParams.set('notif', data.action);
      if (data.isNextWeek) url.searchParams.set('next', data.isNextWeek);
      await self.clients.openWindow(url.href);
    }
  })());
});

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.png',
  './css/styles.css',
  './css/theme.css',
  './css/tailwind.css',
  './js/config.js',
  './js/theme.js',
  './js/devConsole.js',
  './js/firebase.js',
  './js/db.js',
  './js/prefeitura.js',
  './js/auth.js',
  './js/ui.js',
  './js/order.js',
  './js/admin.js',
  './js/menu-viewer.js',
  './js/prefeituraSemente.js',
  './js/prefeituraDados.js',
  './js/userhelp.js',
  './js/links.js',
  './js/home.js',
  './js/notificationChecker.js',
  './js/notificationTrigger.js',
  './js/pushRegistration.js',
  './js/installHelper.js',
  './js/adminNotify.js',
  './js/menuText.js',
  './js/adminHome.js',
  './js/appUpdate.js',
  './js/app.js'
];

// Bibliotecas que não mudam: guardadas na instalação, para o site abrir sem internet já na segunda visita
const VENDOR_ASSETS = [
  './vendor/firebase-app-compat.js',
  './vendor/firebase-firestore-compat.js',
  './vendor/firebase-auth-compat.js',
  './vendor/firebase-messaging-compat.js',
  './vendor/browser-image-compression.js',
  './vendor/cropper.min.css',
  './vendor/cropper.min.js',
  './vendor/jspdf.umd.min.js',
  './vendor/jspdf.plugin.autotable.min.js',
  './vendor/fonts/fonts.css',
  './vendor/fonts/Fraunces-latin.woff2',
  './vendor/fonts/PlusJakartaSans-latin.woff2'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll([...CORE_ASSETS, ...VENDOR_ASSETS].map(url => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = request.url;

  // So o dominio importa: os arquivos vendor/firebase-*.js do proprio site devem ir pro cache
  const host = new URL(url).hostname;
  if (host.includes('firebase') || host.includes('googleapis') || host.includes('gstatic')) return;
  if (request.method !== 'GET') return;
  // APIs com dados que mudam (contracheque, releases, push): nunca servir do cache,
  // senao o cache-first devolve para sempre a primeira resposta.
  // Dados do dia da prefeitura: o app guarda a última cópia sozinho (prefeituraDados.js)
  if (url.includes('/dados/')) return;
  if (url.includes('api.github.com') || url.includes('mogidascruzes.sp.gov.br') || url.includes('workers.dev')) return;

  // Compara só o caminho: o index.html chama css/theme.css?v=... e js/app.js?v=..., e com o
  // "?v=" o arquivo caía no cache-first (e numa falha de rede recebia uma resposta vazia)
  const path = new URL(url).pathname;
  const isAppAsset = CORE_ASSETS.some(asset => asset !== './' && path.endsWith(asset.replace('./', '/'))) || path.endsWith('/');

  if (isAppAsset) {
    event.respondWith(staleWhileRevalidate(request));
  } else {
    event.respondWith(cacheFirst(request));
  }
});

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE_NAME);
  // Um único registro por arquivo, sem o "?v=": o "?v=" muda a cada versão, mas o arquivo
  // guardado na instalação não tem "?v=". (ignoreSearch devolveria sempre o registro mais
  // antigo quando houvesse vários "?v=" guardados, deixando o celular preso na versão velha.)
  const keyUrl = new URL(request.url);
  keyUrl.search = '';
  const key = keyUrl.href;
  const cached = await cache.match(key);

  const fetchPromise = fetch(request).then(res => {
    if (res.ok) {
      cache.put(key, res.clone());
    }
    return res;
  }).catch(() => cached || Response.error());

  return cached || fetchPromise;
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  // vendor/ é guardado sem o "?v=" na instalação
  const keyUrl = new URL(request.url);
  if (keyUrl.pathname.includes('/vendor/')) keyUrl.search = '';
  const key = keyUrl.href;
  const cached = await cache.match(key);
  if (cached) return cached;

  try {
    const res = await fetch(request);
    if (res.ok) {
      cache.put(key, res.clone());
    }
    return res;
  } catch (e) {
    return Response.error(); // resposta vazia com 200 fazia a página achar que o arquivo carregou
  }
}
