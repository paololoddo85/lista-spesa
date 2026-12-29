/*
 * PAGINA: disegna la lista e trasforma i tocchi in modifiche per il deposito (deposito.js).
 * I testi scritti dalle persone entrano nella pagina solo con textContent, mai come HTML.
 */
(function () {
    'use strict';

    const { chiave, leggiProdotti, indovinaReparto, suggerimenti } = window.LISTA_LOGICA;
    const REPARTI = window.LISTA_REPARTI;
    const { figura, riempiSacchetto } = window.LISTA_FIGURE;
    const deposito = window.LISTA_DEPOSITO;
    const $ = (id) => document.getElementById(id);
    const mostra = (id, si) => { $(id).hidden = !si; };

    let voci = [];
    let abituali = [];
    let inAttesa = false;
    let smetti = null;      // smette di ascoltare la lista (all'uscita)
    let nelSacchetto = null; // id già presi all'ultimo disegno: solo i nuovi cadono nel sacchetto
    let inModifica = null;  // id della voce aperta nella finestra

    const crea = (tag, classe, testo) => {
        const el = document.createElement(tag);
        if (classe) el.className = classe;
        if (testo !== undefined) el.textContent = testo;
        return el;
    };
    const metti = (raccolta, { id, ...dati }) => ({ raccolta, id, azione: 'metti', dati });
    const cambia = (raccolta, id, dati) => ({ raccolta, id, azione: 'cambia', dati });
    const togli = (raccolta, id) => ({ raccolta, id, azione: 'togli' });
    const trovaVoce = (id) => voci.find(v => v.id === id);
    const trovaAbituale = (id) => abituali.find(a => a.id === id);

    // ---------- Avviso in basso, con un'azione facoltativa ("Annulla") ----------
    let timerAvviso;
    function avvisa(testo, azione) {
        const [scritta, pulsante] = $('avviso').children;
        scritta.textContent = testo;
        pulsante.textContent = azione ? azione.nome : 'Chiudi';
        pulsante.onclick = () => { mostra('avviso', false); if (azione) azione.fai(); };
        mostra('avviso', true);
        clearTimeout(timerAvviso);
        timerAvviso = setTimeout(() => mostra('avviso', false), azione ? 8000 : 4000);
    }

    // ---------- Disegno ----------
    function disegnaVoce(voce) {
        const riga = crea('li', 'voce');
        const etichetta = crea('label');
        const casella = crea('input');
        casella.type = 'checkbox';
        casella.checked = !!voce.preso;
        casella.addEventListener('change', () => {
            deposito.scrivi([cambia('voci', voce.id, { preso: casella.checked, presoIl: Date.now() })]);
        });
        etichetta.append(casella, crea('span', 'nome', voce.nome));
        if (voce.quantita) etichetta.append(crea('span', 'quantita', voce.quantita));
        const matita = crea('button');
        matita.type = 'button';
        matita.setAttribute('aria-label', `Modifica ${voce.nome}`);
        matita.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-4.5L16.5 4 20 7.5 8.5 19z"/></svg>';
        matita.addEventListener('click', () => apriModifica(voce.id));
        riga.append(etichetta, matita);
        return riga;
    }

    function disegna() {
        const daPrendere = voci.filter(v => !v.preso).sort((a, b) => a.creato - b.creato);
        const presi = voci.filter(v => v.preso).sort((a, b) => b.presoIl - a.presoIl);
        const noti = new Set(REPARTI.map(r => r.id));

        $('corsie').replaceChildren(...REPARTI.flatMap(reparto => {
            const qui = daPrendere.filter(v => (noti.has(v.reparto) ? v.reparto : 'altro') === reparto.id);
            if (!qui.length) return [];
            const corsia = crea('section', 'corsia');
            corsia.dataset.reparto = reparto.id;
            const elenco = crea('ul');
            elenco.append(...qui.map(disegnaVoce));
            const cartello = crea('h2', '', reparto.nome);
            cartello.append(figura(reparto.id));
            corsia.append(cartello, elenco);
            return [corsia];
        }));
        $('voci-prese').replaceChildren(...presi.map(disegnaVoce));
        mostra('presi', presi.length > 0);
        mostra('vuota', daPrendere.length === 0);
        $('titolo-vuota').textContent = presi.length ? 'Preso tutto!' : 'Non manca niente';
        disegnaSacchetto(presi);
        disegnaSuggeriti();
        disegnaStato();
    }

    function disegnaSacchetto(presi) {
        const nuovi = new Set(nelSacchetto ? presi.map(v => v.id).filter(id => !nelSacchetto.has(id)) : []);
        const cambiato = !nelSacchetto || nuovi.size > 0 || nelSacchetto.size !== presi.length;
        nelSacchetto = new Set(presi.map(v => v.id));
        if (cambiato) riempiSacchetto($('sacchetto'), presi, nuovi); // altrimenti si interromperebbe la caduta
    }

    function disegnaSuggeriti() {
        $('suggeriti').replaceChildren(...suggerimenti(abituali, voci, $('nuovo').value, 12).map(a => {
            const b = crea('button');
            b.type = 'button';
            b.append(figura(a.reparto), crea('span', '', a.nome));
            b.addEventListener('click', () => {
                $('nuovo').value = '';
                aggiungi([{ nome: a.nome, quantita: '' }]);
                disegnaSuggeriti();
            });
            return b;
        }));
    }

    function disegnaStato() {
        const n = voci.filter(v => !v.preso).length;
        const quanti = n === 0 ? 'Niente da prendere' : n === 1 ? '1 prodotto da prendere' : `${n} prodotti da prendere`;
        let nota = '';
        if (!deposito.condiviso) nota = 'Prova: la lista resta su questo telefono';
        else if (navigator.onLine === false) nota = 'Senza rete: le modifiche partono appena torna';
        else if (inAttesa) nota = 'Sincronizzo…';
        $('stato').textContent = nota ? `${quanti}. ${nota}` : quanti;
    }

    // ---------- Azioni ----------
    function aggiungi(prodotti) {
        const modifiche = new Map(); // una sola modifica per documento, anche con "latte, latte"
        const giaInLista = [];
        prodotti.forEach((p, i) => {
            const id = chiave(p.nome);
            const esistente = trovaVoce(id);
            const abituale = trovaAbituale(id);
            if (esistente && !esistente.preso) {
                if (p.quantita && p.quantita !== esistente.quantita) modifiche.set(`voci/${id}`, cambia('voci', id, { quantita: p.quantita }));
                else giaInLista.push(esistente.nome);
                return;
            }
            const nome = abituale ? abituale.nome : p.nome;
            const reparto = abituale ? abituale.reparto : indovinaReparto(p.nome, REPARTI);
            const adesso = Date.now();
            modifiche.set(`voci/${id}`, metti('voci', { id, nome, quantita: p.quantita, reparto, preso: false, creato: adesso + i, presoIl: 0 }));
            modifiche.set(`abituali/${id}`, metti('abituali', { id, nome, reparto, volte: (abituale ? abituale.volte : 0) + 1 }));
        });
        if (modifiche.size) deposito.scrivi([...modifiche.values()]);
        if (giaInLista.length) avvisa(`Già in lista: ${giaInLista.join(', ')}`);
    }

    $('aggiungi').addEventListener('submit', (e) => {
        e.preventDefault();
        const prodotti = leggiProdotti($('nuovo').value);
        $('nuovo').value = '';
        $('nuovo').focus();
        if (prodotti.length) aggiungi(prodotti);
        disegnaSuggeriti();
    });
    $('nuovo').addEventListener('input', disegnaSuggeriti);

    function togliVoci(quali, testo) {
        deposito.scrivi(quali.map(v => togli('voci', v.id)));
        avvisa(testo, {
            nome: 'Annulla',
            // Non si tocca quello che nel frattempo è stato rimesso in lista
            fai: () => {
                const daRimettere = quali.filter(v => !trovaVoce(v.id));
                if (daRimettere.length) deposito.scrivi(daRimettere.map(v => metti('voci', v)));
            }
        });
    }

    $('svuota').addEventListener('click', () => {
        const presi = voci.filter(v => v.preso);
        if (presi.length) togliVoci(presi, presi.length === 1 ? 'Tolto 1 prodotto preso' : `Tolti ${presi.length} prodotti presi`);
    });

    // ---------- Finestra di modifica ----------
    $('m-reparto').append(...REPARTI.map(r => new Option(r.nome, r.id)));

    function apriModifica(id) {
        const voce = trovaVoce(id);
        if (!voce) return;
        inModifica = id;
        $('m-nome').value = voce.nome;
        $('m-quantita').value = voce.quantita || '';
        $('m-reparto').value = voce.reparto;
        $('errore-modifica').textContent = '';
        $('modifica').showModal();
    }

    $('modifica').querySelector('form').addEventListener('submit', (e) => {
        e.preventDefault();
        const voce = trovaVoce(inModifica);
        const nome = $('m-nome').value.trim();
        if (!nome) { $('errore-modifica').textContent = 'Scrivi il nome del prodotto.'; return; }
        if (!voce) { // l'ha tolta l'altro telefono mentre la finestra era aperta
            $('modifica').close();
            avvisa('Questo prodotto è appena stato tolto dalla lista');
            return;
        }
        const id = chiave(nome);
        if (id !== voce.id && trovaVoce(id)) { $('errore-modifica').textContent = `${nome} è già in lista.`; return; }
        const nuova = { ...voce, id, nome, quantita: $('m-quantita').value.trim(), reparto: $('m-reparto').value };
        const vecchioAbituale = trovaAbituale(voce.id);
        const volte = (trovaAbituale(id) || { volte: 1 }).volte;
        const modifiche = [metti('voci', nuova), metti('abituali', { id, nome, reparto: nuova.reparto, volte })];
        if (id !== voce.id) {
            modifiche.push(togli('voci', voce.id));
            // Un nome usato una volta sola e subito corretto era un errore di battitura: non va riproposto
            if (vecchioAbituale && vecchioAbituale.volte <= 1) modifiche.push(togli('abituali', voce.id));
        }
        deposito.scrivi(modifiche);
        $('modifica').close();
    });
    $('m-annulla').addEventListener('click', () => $('modifica').close());
    $('m-togli').addEventListener('click', () => {
        const voce = trovaVoce(inModifica);
        $('modifica').close();
        if (voce) togliVoci([voce], `Tolto: ${voce.nome}`);
    });

    // ---------- Avvio e accesso ----------
    $('figure-vuota').append(...['pane', 'frutta', 'frigo'].map(figura));
    riempiSacchetto($('sacchetto'), [], new Set());

    function schermata(quale) {
        ['attesa', 'accesso', 'blocco', 'lista'].forEach(id => mostra(id, id === quale));
        if (quale === 'lista') return;
        $('stato').textContent = quale === 'accesso' ? 'Una sola lista, su tutti e due i telefoni' : '';
        nelSacchetto = null;
        const esempi = quale === 'accesso' ? ['pane', 'frutta', 'bevande', 'frigo', 'carne'] : [];
        riempiSacchetto($('sacchetto'), esempi.map(r => ({ id: r, reparto: r })), new Set());
    }

    function ascolta() {
        smetti = deposito.ascolta({
            alleVoci(nuove) { voci = nuove; schermata('lista'); disegna(); },
            agliAbituali(nuovi) { abituali = nuovi; disegnaSuggeriti(); },
            alloStato(s) {
                inAttesa = s.inAttesa;
                if (!$('lista').hidden) disegnaStato();
                else if (navigator.onLine === false) $('attesa').textContent = 'Serve la connessione per aprire la lista la prima volta.';
            },
            allErrore(codice) {
                console.error('Lista:', codice);
                if (codice === 'permission-denied') {
                    $('blocco').textContent = 'Questo account non può aprire la lista. Controlla che il suo UID sia nelle regole di Firestore, poi esci e rientra.';
                    schermata('blocco');
                } else if (codice === 'memoria') avvisa('Memoria del telefono piena: modifica non salvata');
                else avvisa('Modifica non riuscita. Riprova tra poco');
            }
        });
    }

    const ERRORI_ACCESSO = {
        'auth/network-request-failed': 'Serve la connessione per entrare.',
        'auth/too-many-requests': 'Troppi tentativi. Aspetta qualche minuto e riprova.',
        'auth/invalid-email': 'Controlla l’indirizzo email.',
        'auth/user-disabled': 'Questo account è disattivato.'
    };

    function preparaAccesso() {
        deposito.alCambioUtente((utente) => {
            if (smetti) { smetti(); smetti = null; }
            voci = [];
            abituali = [];
            mostra('esci', !!utente);
            if ($('modifica').open) $('modifica').close();
            mostra('avviso', false); // un "Annulla" rimasto aperto non vale più
            if (utente) {
                $('attesa').textContent = 'Apro la lista…';
                schermata('attesa');
                ascolta();
            } else schermata('accesso');
        });
        $('accesso').addEventListener('submit', async (e) => {
            e.preventDefault();
            const pulsante = $('accesso').querySelector('[type=submit]');
            $('errore-accesso').textContent = '';
            pulsante.disabled = true;
            try {
                await deposito.entra($('email').value.trim(), $('password').value);
                $('password').value = '';
            } catch (err) {
                $('errore-accesso').textContent = ERRORI_ACCESSO[err.code] || 'Email o password non corretti.';
            }
            pulsante.disabled = false;
        });
        $('recupera').addEventListener('click', async () => {
            const email = $('email').value.trim();
            if (!email) { $('errore-accesso').textContent = 'Scrivi prima la tua email qui sopra.'; return; }
            $('errore-accesso').textContent = '';
            try {
                await deposito.recupera(email);
                avvisa('Se l’account esiste, arriva un’email per scegliere una password nuova');
            } catch (err) {
                $('errore-accesso').textContent = ERRORI_ACCESSO[err.code] || 'Email non inviata. Riprova tra poco.';
            }
        });
        $('esci').addEventListener('click', () => deposito.esci());
    }

    ['online', 'offline'].forEach(ev => window.addEventListener(ev, () => { if (!$('lista').hidden) disegnaStato(); }));

    if (deposito.condiviso) preparaAccesso();
    else ascolta();

    // ---------- App installabile e aggiornamenti ----------
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
        let chiesto = false;
        navigator.serviceWorker.addEventListener('controllerchange', () => { if (chiesto) location.reload(); });
        navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
            const proponi = () => {
                if (!reg.waiting || !navigator.serviceWorker.controller) return;
                $('aggiorna').onclick = () => { chiesto = true; reg.waiting.postMessage('aggiorna'); };
                mostra('aggiorna', true);
            };
            proponi();
            reg.addEventListener('updatefound', () => reg.installing.addEventListener('statechange', proponi));
            document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
        }).catch(() => {}); // senza service worker l'app funziona lo stesso, solo online
    }
})();
