/*
 * Salva sul telefono i file dell'app, così si apre anche senza rete.
 * La lista non passa di qui: la conserva Firebase (vedi deposito.js).
 * A ogni modifica dei file: alza VERSIONE e, se ne aggiungi o togli, aggiorna FILE.
 */
const VERSIONE = '5';
const CACHE = `lista-spesa-v${VERSIONE}`;
const FILE = [
    './',
    'index.html',
    'stile.css',
    'config.js',
    'reparti.js',
    'figure.js',
    'logica.js',
    'deposito.js',
    'app.js',
    'manifest.webmanifest',
    'vendor/firebase-app-compat.js',
    'vendor/firebase-auth-compat.js',
    'vendor/firebase-firestore-compat.js',
    'font/barlow-latin-400-normal.woff2',
    'font/barlow-latin-600-normal.woff2',
    'font/barlow-semi-condensed-latin-700-normal.woff2',
    'icone/apple-touch-icon.png',
    'icone/icona-192.png',
    'icone/icona-512.png'
];

self.addEventListener('install', (e) => {
    e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILE.map(f => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
    // Solo le proprie: lo stesso dominio ospita anche altri siti con le loro cache
    e.waitUntil(caches.keys().then(nomi => Promise.all(
        nomi.filter(n => n.startsWith('lista-spesa-') && n !== CACHE).map(n => caches.delete(n)))));
});

self.addEventListener('message', (e) => { if (e.data === 'aggiorna') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
    if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
    e.respondWith(caches.open(CACHE)
        .then(c => c.match(e.request, { ignoreSearch: true }))
        .then(r => r || fetch(e.request)));
});
