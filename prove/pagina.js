/*
 * Prove nel browser (Playwright): node prove/pagina.js
 * Con gli emulatori di Firebase accesi prova anche accesso, regole e sincronizzazione tra due telefoni:
 *   npx firebase-tools@13 emulators:exec --project demo-lista --only auth,firestore "node prove/pagina.js"
 */
const { chromium } = require('playwright');
const assert = require('assert');
const http = require('http');
const fs = require('fs');
const path = require('path');

const RADICE = path.join(__dirname, '..');
const FOTO = path.join(__dirname, 'screenshot');
const TIPI = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const AUTH = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const STORE = process.env.FIRESTORE_EMULATOR_HOST;
let sw = fs.readFileSync(path.join(RADICE, 'sw.js'), 'utf8');

const server = http.createServer((req, res) => {
    let nome = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/lista-spesa\//, '') || 'index.html';
    const file = path.join(RADICE, nome);
    if (!file.startsWith(RADICE) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TIPI[nome.split('.').pop()] || 'text/plain', 'cache-control': 'no-store' });
    res.end(nome === 'sw.js' ? sw : fs.readFileSync(file));
});

const VUOTO = 'window.LISTA_CONFIG = null;';
const COLLEGATO = `window.LISTA_CONFIG = ${JSON.stringify({ apiKey: 'finta', projectId: 'demo-lista', appId: 'x', emulatori: { auth: AUTH, firestore: STORE } })};`;
const aspetta = (p, sel, testo) => p.locator(sel, { hasText: testo }).first().waitFor({ timeout: 15000 });
const scompare = (p, sel, testo) => p.locator(sel, { hasText: testo }).first().waitFor({ state: 'detached', timeout: 15000 });
const aggiungi = async (p, t) => { await p.fill('#nuovo', t); await p.press('#nuovo', 'Enter'); };
const foto = (p, nome) => p.screenshot({ path: path.join(FOTO, `${nome}.png`), fullPage: true });

(async () => {
    fs.mkdirSync(FOTO, { recursive: true });
    await new Promise(r => server.listen(0, r));
    const url = `http://localhost:${server.address().port}/lista-spesa/`;
    const browser = await chromium.launch();
    const errori = [];

    async function telefono(config, opzioni = {}) {
        const c = await browser.newContext({ viewport: { width: 360, height: 780 }, serviceWorkers: 'block', ...opzioni });
        await c.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: config }));
        const p = await c.newPage();
        p.on('pageerror', e => errori.push(e.message));
        await p.goto(url);
        return p;
    }

    // ---------- Prova su un telefono solo ----------
    {
        const p = await telefono(VUOTO);
        await aspetta(p, '#vuota', 'Non manca niente');
        await aggiungi(p, '2 latte, mele, 1,5 kg patate, <img src=x onerror=alert(1)>, pasta sfoglia, detersivo');
        assert.strictEqual(await p.locator('#corsie .voce').count(), 6);
        assert.strictEqual(await p.locator('#corsie img').count(), 0);
        await aspetta(p, '[data-reparto=frutta] .quantita', '1,5 kg');
        await aggiungi(p, 'LATTE');
        await aspetta(p, '#avviso', 'Già in lista: Latte');

        await p.click('.voce label:has-text("Mele")');
        await aspetta(p, '#presi .voce', 'Mele');
        await foto(p, 'lista');
        await p.click('#svuota');
        await scompare(p, '.voce', 'Mele');
        await p.click('#avviso button');
        await aspetta(p, '#presi .voce', 'Mele');
        await aggiungi(p, 'mele'); // da "già presi" torna in lista
        await aspetta(p, '#corsie .voce', 'Mele');

        await p.click('[aria-label="Modifica Latte"]');
        await foto(p, 'modifica');
        await p.fill('#m-nome', 'Mele');
        await p.click('#modifica [type=submit]');
        await aspetta(p, '#errore-modifica', 'già in lista');
        await p.fill('#m-nome', 'Latte intero');
        await p.selectOption('#m-reparto', 'altro');
        await p.click('#modifica [type=submit]');
        await aspetta(p, '[data-reparto=altro] .voce', 'Latte intero');

        // Mele comprate due volte: tolte dalla lista, si ripropongono
        await p.click('[aria-label="Modifica Mele"]');
        await p.click('#m-togli');
        await p.click('#suggeriti button:has-text("Mele")');
        await aspetta(p, '#corsie .voce', 'Mele');
        await p.reload();
        await aspetta(p, '[data-reparto=altro] .voce', 'Latte intero');

        // Lista fissa: i prodotti restano, si spuntano e si ricomincia
        const crea = async (nome) => { await p.click('.nuova-lista'); await p.fill('#l-nome', nome); await p.click('#l-salva'); };
        await crea('spesa');
        await aspetta(p, '#errore-lista', 'c’è già');
        await p.fill('#l-nome', 'Palestra');
        await foto(p, 'nuova-lista');
        await p.click('#l-salva');
        await aspetta(p, 'h1', 'Palestra');
        await aspetta(p, '#vuota', 'Lista ancora vuota');
        await aggiungi(p, '2 banane, barrette, mele');
        assert.strictEqual(await p.locator('#corsie .voce').count(), 3);
        await p.click('.voce label:has-text("Banane")');
        await p.click('.voce label:has-text("Barrette")');
        await foto(p, 'palestra');
        await p.click('#svuota');
        await p.locator('#presi').waitFor({ state: 'hidden' });
        assert.strictEqual(await p.locator('#corsie .voce').count(), 3);
        await p.click('#avviso button'); // annulla
        assert.strictEqual(await p.locator('#presi .voce').count(), 2);
        await aggiungi(p, 'banane'); // torna da prendere e tiene la quantità
        await aspetta(p, '#corsie .quantita', '2');
        await p.click('[aria-label="Modifica Mele"]');
        await p.fill('#m-nome', 'Integratori');
        await p.click('#modifica [type=submit]');
        await aspetta(p, '#corsie .voce', 'Integratori');
        await p.click('#liste button:has-text("Spesa")');
        await aspetta(p, '#corsie .voce', 'Mele'); // la spesa non è cambiata
        assert.strictEqual(await p.locator('.voce', { hasText: 'Integratori' }).count(), 0);
        await p.reload();
        await p.click('#liste button:has-text("Palestra")');
        await aspetta(p, '#corsie .voce', 'Integratori');
        await p.click('#gestisci');
        await p.fill('#l-nome', 'Sport');
        await p.click('#l-salva');
        await aspetta(p, 'h1', 'Sport');
        await crea('Palestra'); // il vecchio nome è libero e la lista nuova parte vuota
        await aspetta(p, '#vuota', 'Lista ancora vuota');
        await p.click('#liste button:has-text("Sport")');
        await p.click('#gestisci');
        await p.click('#l-elimina');
        await aspetta(p, 'h1', 'Lista della spesa');
        assert.strictEqual(await p.locator('#liste button:has-text("Sport")').count(), 0);
        await p.click('#avviso button');
        await aspetta(p, 'h1', 'Sport');
        assert.strictEqual(await p.locator('.voce').count(), 3);
        for (const width of [320, 360]) {
            await p.setViewportSize({ width, height: 700 });
            assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `scorrimento orizzontale a ${width}px`);
        }
        await p.context().close();
        console.log('✔ un telefono solo');
    }

    // ---------- App senza rete e aggiornamento ----------
    {
        const presenti = fs.readdirSync(RADICE, { recursive: true }).map(f => f.replace(/\\/g, '/'))
            .filter(f => /\.(html|css|js|png|woff2|webmanifest)$/.test(f) && !/^(prove|node_modules|\.git)\//.test(f) && f !== 'sw.js');
        for (const f of presenti) assert.ok(sw.includes(`'${f}'`), `manca in sw.js: ${f}`);

        const c = await browser.newContext({ viewport: { width: 360, height: 780 } });
        const p = await c.newPage();
        await p.goto(url);
        await p.evaluate(() => navigator.serviceWorker.ready);
        await p.reload();
        await c.setOffline(true);
        await p.reload();
        await p.locator('h1').waitFor();
        assert.ok(await p.evaluate(() => document.fonts.ready.then(() => document.fonts.check('700 20px "Barlow Semi Condensed"'))));
        await c.setOffline(false);
        sw = sw.replace(/VERSIONE = '\d+'/, "VERSIONE = 'nuova'");
        await p.reload();
        await p.click('#aggiorna');
        await p.waitForFunction(async () => { const n = await caches.keys(); return n.length === 1 && n[0] === 'lista-spesa-vnuova'; });
        await c.close();
        console.log('✔ senza rete e aggiornamento');
    }

    // ---------- Due telefoni, con gli emulatori ----------
    if (!AUTH || !STORE) console.log('– due telefoni: saltata (emulatori spenti)');
    else {
        const uid = {};
        for (const chi of ['uno', 'due', 'estraneo']) {
            const r = await fetch(`http://${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=finta`, {
                method: 'POST', headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ email: `${chi}@example.com`, password: 'prova123' })
            });
            uid[chi] = (await r.json()).localId;
            assert.ok(uid[chi]);
        }
        const regole = fs.readFileSync(path.join(RADICE, 'firestore.rules'), 'utf8').replace(/in \[.*?\]/, `in ['${uid.uno}', '${uid.due}']`);
        const pubblica = async (testo) => {
            const esito = await fetch(`http://${STORE}/emulator/v1/projects/demo-lista:securityRules`, {
                method: 'PUT', body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: testo }] } })
            });
            assert.ok(esito.ok, await esito.text());
        };
        await pubblica(regole);

        const entra = async (p, chi, password = 'prova123') => {
            await p.fill('#email', `${chi}@example.com`);
            await p.fill('#password', password);
            await p.click('#accesso [type=submit]');
        };
        const a = await telefono(COLLEGATO);
        const b = await telefono(COLLEGATO);
        await a.locator('#accesso').waitFor();
        await foto(a, 'accesso');
        await entra(a, 'uno', 'sbagliata');
        await aspetta(a, '#errore-accesso', 'non corretti');
        await entra(a, 'uno');
        await entra(b, 'due');
        await aspetta(a, '#vuota', 'Non manca niente');
        await aspetta(b, '#vuota', 'Non manca niente');

        await aggiungi(a, 'latte, pane');
        await aspetta(b, '#corsie .voce', 'Pane');
        await b.click('.voce label:has-text("Latte")');
        await aspetta(a, '#presi .voce', 'Latte');

        // Senza rete: b spunta e aggiunge, a intanto aggiunge; al ritorno si uniscono
        await b.context().setOffline(true);
        await aspetta(b, '#stato', 'Senza rete');
        await b.click('.voce label:has-text("Pane")');
        await aggiungi(b, 'uova');
        await aspetta(b, '#presi .voce', 'Pane');
        await aggiungi(a, 'uova, riso');
        await a.waitForTimeout(1000);
        assert.strictEqual(await a.locator('#presi .voce', { hasText: 'Pane' }).count(), 0);
        await b.context().setOffline(false);
        await aspetta(a, '#presi .voce', 'Pane');
        await aspetta(b, '#corsie .voce', 'Riso');
        assert.strictEqual(await a.locator('.voce', { hasText: 'Uova' }).count(), 1);

        // Svuotare senza rete deve vedersi subito, anche quando non resta niente
        await a.click('.voce label:has-text("Uova")');
        await a.click('.voce label:has-text("Riso")');
        await b.locator('#presi .voce').nth(3).waitFor();
        await b.context().setOffline(true);
        await b.click('#svuota');
        await b.locator('#presi').waitFor({ state: 'hidden' });
        await b.context().setOffline(false);
        await a.locator('#presi').waitFor({ state: 'hidden', timeout: 15000 });
        await a.reload();
        await aspetta(a, '#vuota', 'Non manca niente'); // l'accesso resta valido

        // Altre liste, su tutti e due i telefoni
        await a.click('.nuova-lista');
        await a.fill('#l-nome', 'Palestra');
        await a.click('#l-salva');
        await aspetta(a, 'h1', 'Palestra');
        await aggiungi(a, 'banane, barrette');
        await b.click('#liste button:has-text("Palestra")');
        await b.click('.voce label:has-text("Banane")');
        await aspetta(a, '#presi .voce', 'Banane');
        await a.click('#svuota');
        await b.locator('#presi').waitFor({ state: 'hidden' });
        assert.strictEqual(await b.locator('#corsie .voce').count(), 2);
        await a.click('#gestisci');
        await a.click('#l-elimina');
        await aspetta(b, '#avviso', 'appena stata eliminata');
        await aspetta(b, 'h1', 'Lista della spesa');

        // Regole pubblicate prima delle altre liste: la spesa va lo stesso
        await pubblica(regole.replace(/match \/liste\/casa\/(elenchi|fisse)[^}]*\} \{[^}]*\}/g, ''));
        const v = await telefono(COLLEGATO);
        await entra(v, 'uno');
        await aspetta(v, '#vuota', 'Non manca niente');
        await v.waitForTimeout(1500);
        await v.click('.nuova-lista');
        await aspetta(v, '#avviso', 'regole di Firestore');
        await aggiungi(v, 'sale');
        await aspetta(a, '#corsie .voce', 'Sale');
        await pubblica(regole);

        const x = await telefono(COLLEGATO);
        await entra(x, 'estraneo');
        await aspetta(x, '#blocco', 'non può aprire la lista');
        await x.click('#esci');
        await x.locator('#accesso').waitFor();
        console.log('✔ due telefoni');
    }

    assert.deepStrictEqual(errori, []);
    await browser.close();
    server.close();
    console.log('Tutto a posto');
})().catch(e => { console.error('✘', e); process.exit(1); });
