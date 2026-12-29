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

    let spesa = [];         // voci della spesa: una volta prese si tolgono
    let fisse = [];         // voci di tutte le altre liste: restano, si spuntano e si ricomincia
    let elenchi = [];       // le altre liste
    let abituali = [];
    let aperta = null;      // id della lista aperta; null = la spesa
    let daAprire = null;    // lista appena creata, da aprire quando arriva dal deposito
    let listeChiuse = false; // le regole di Firestore non comprendono ancora le altre liste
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
    const voci = () => aperta ? fisse.filter(v => v.lista === aperta) : spesa;
    const raccoltaDi = (voce) => voce.lista ? 'fisse' : 'voci';
    // "_" non compare mai in una chiave: gli id delle liste non si confondono tra loro né con la spesa
    const idVoce = (nome, lista) => lista ? `${lista}_${chiave(nome)}` : chiave(nome);
    const trovaVoce = (id) => spesa.find(v => v.id === id) || fisse.find(v => v.id === id);
    const trovaElenco = (id) => elenchi.find(l => l.id === id);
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
            deposito.scrivi([cambia(raccoltaDi(voce), voce.id, { preso: casella.checked, presoIl: Date.now() })]);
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

    function disegnaListe() {
        const linguetta = (id, nome) => {
            const b = crea('button', '', nome);
            b.type = 'button';
            b.setAttribute('aria-pressed', String(id === aperta));
            b.addEventListener('click', () => apriLista(id));
            return b;
        };
        const nuova = crea('button', 'nuova-lista', '+ Nuova lista');
        nuova.type = 'button';
        nuova.addEventListener('click', () => apriFinestraLista(null));
        const ordinate = [...elenchi].sort((a, b) => a.creato - b.creato);
        const scorsa = $('liste').scrollLeft;
        $('liste').replaceChildren(linguetta(null, 'Spesa'), ...ordinate.map(l => linguetta(l.id, l.nome)), nuova);
        $('liste').scrollLeft = scorsa;
        $('titolo').textContent = aperta ? trovaElenco(aperta).nome : 'Lista della spesa';
        $('svuota').textContent = aperta ? 'Ricomincia' : 'Svuota i presi';
        mostra('gestisci', !!aperta);
    }

    function testiVuota(ciSonoPresi) {
        if (!aperta) return [ciSonoPresi ? 'Preso tutto!' : 'Non manca niente',
            'Scrivi qui sopra cosa comprare: puoi mettere più prodotti separati da virgole.'];
        return ciSonoPresi ? ['Preso tutto!', 'La prossima volta tocca “Ricomincia” e i prodotti tornano da prendere.']
            : ['Lista ancora vuota', 'Scrivi qui sopra i prodotti, separati da virgole: resteranno sempre in questa lista.'];
    }

    function disegna() {
        disegnaListe();
        const daPrendere = voci().filter(v => !v.preso).sort((a, b) => a.creato - b.creato);
        const presi = voci().filter(v => v.preso).sort((a, b) => b.presoIl - a.presoIl);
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
        [$('titolo-vuota').textContent, $('testo-vuota').textContent] = testiVuota(presi.length > 0);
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
        const testo = $('nuovo').value;
        // Nelle liste fisse si propone solo mentre si scrive, e mai quello che c'è già, preso o no
        const presenti = aperta ? voci().map(v => ({ id: chiave(v.nome), preso: false })) : spesa;
        const proposti = aperta && !testo.trim() ? [] : suggerimenti(abituali, presenti, testo, 12);
        $('suggeriti').replaceChildren(...proposti.map(a => {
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
        const n = voci().filter(v => !v.preso).length;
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
            const id = idVoce(p.nome, aperta);
            const esistente = trovaVoce(id);
            const abituale = trovaAbituale(chiave(p.nome));
            if (esistente && !esistente.preso) {
                if (p.quantita && p.quantita !== esistente.quantita) modifiche.set(`voci/${id}`, cambia(raccoltaDi(esistente), id, { quantita: p.quantita }));
                else giaInLista.push(esistente.nome);
                return;
            }
            if (esistente && aperta) { // in una lista fissa torna da prendere al suo posto, con la sua quantità
                modifiche.set(`voci/${id}`, cambia('fisse', id, { preso: false, quantita: p.quantita || esistente.quantita }));
                return;
            }
            const nome = abituale ? abituale.nome : p.nome;
            const reparto = abituale ? abituale.reparto : indovinaReparto(p.nome, REPARTI);
            const adesso = Date.now();
            const voce = { id, nome, quantita: p.quantita, reparto, preso: false, creato: adesso + i, presoIl: 0 };
            if (aperta) { // gli abituali contano solo gli acquisti della spesa
                modifiche.set(`voci/${id}`, metti('fisse', { ...voce, lista: aperta }));
                return;
            }
            modifiche.set(`voci/${id}`, metti('voci', voce));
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
        deposito.scrivi(quali.map(v => togli(raccoltaDi(v), v.id)));
        avvisa(testo, {
            nome: 'Annulla',
            // Non si tocca quello che nel frattempo è stato rimesso in lista
            fai: () => {
                const daRimettere = quali.filter(v => !trovaVoce(v.id));
                if (daRimettere.length) deposito.scrivi(daRimettere.map(v => metti(raccoltaDi(v), v)));
            }
        });
    }

    $('svuota').addEventListener('click', () => {
        const presi = voci().filter(v => v.preso);
        if (aperta) ricomincia(presi);
        else if (presi.length) togliVoci(presi, presi.length === 1 ? 'Tolto 1 prodotto preso' : `Tolti ${presi.length} prodotti presi`);
    });

    function ricomincia(presi) {
        if (!presi.length) return;
        deposito.scrivi(presi.map(v => cambia('fisse', v.id, { preso: false })));
        avvisa('Tutto di nuovo da prendere', {
            nome: 'Annulla',
            fai: () => {
                const ancora = presi.filter(v => trovaVoce(v.id));
                if (ancora.length) deposito.scrivi(ancora.map(v => cambia('fisse', v.id, { preso: true, presoIl: v.presoIl })));
            }
        });
    }

    // ---------- Altre liste ----------
    function apriLista(id) {
        aperta = id;
        nelSacchetto = null; // il sacchetto cambia contenuto senza far cadere niente
        $('nuovo').value = '';
        disegna();
        const linguetta = $('liste').querySelector('[aria-pressed=true]');
        linguetta.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }

    let listaInModifica = null; // null = se ne sta creando una nuova
    function apriFinestraLista(id) {
        if (listeChiuse) { avvisaListeChiuse(); return; }
        const elenco = id && trovaElenco(id);
        listaInModifica = id;
        $('titolo-finestra-lista').textContent = elenco ? 'Modifica lista' : 'Nuova lista';
        $('l-nome').value = elenco ? elenco.nome : '';
        $('l-salva').textContent = elenco ? 'Salva' : 'Crea lista';
        $('errore-lista').textContent = '';
        mostra('spiega-lista', !elenco);
        mostra('l-elimina', !!elenco);
        $('finestra-lista').showModal();
    }
    const avvisaListeChiuse = () => avvisa('Per usare altre liste vanno prima aggiornate le regole di Firestore');

    $('gestisci').addEventListener('click', () => apriFinestraLista(aperta));
    $('l-annulla').addEventListener('click', () => $('finestra-lista').close());
    $('finestra-lista').querySelector('form').addEventListener('submit', (e) => {
        e.preventDefault();
        const nome = $('l-nome').value.trim();
        if (!nome) { $('errore-lista').textContent = 'Scrivi il nome della lista.'; return; }
        const k = chiave(nome);
        if (k === 'spesa' || elenchi.some(l => l.id !== listaInModifica && chiave(l.nome) === k)) {
            $('errore-lista').textContent = `La lista ${nome} c’è già.`;
            return;
        }
        $('finestra-lista').close();
        if (listaInModifica) {
            deposito.scrivi([cambia('elenchi', listaInModifica, { nome })]);
            return;
        }
        let id = k; // può essere già di una lista che poi ha cambiato nome
        for (let n = 2; trovaElenco(id); n++) id = `${k}-${n}`;
        daAprire = id;
        deposito.scrivi([metti('elenchi', { id, nome, creato: Date.now() })]);
    });
    $('l-elimina').addEventListener('click', () => {
        $('finestra-lista').close();
        const elenco = trovaElenco(listaInModifica);
        if (!elenco) return;
        const contenuto = fisse.filter(v => v.lista === elenco.id);
        apriLista(null);
        deposito.scrivi([togli('elenchi', elenco.id), ...contenuto.map(v => togli('fisse', v.id))]);
        avvisa(`Eliminata la lista ${elenco.nome}`, {
            nome: 'Annulla',
            fai: () => {
                if (trovaElenco(elenco.id)) return;
                daAprire = elenco.id;
                deposito.scrivi([metti('elenchi', elenco), ...contenuto.map(v => metti('fisse', v))]);
            }
        });
    });

    function arrivanoElenchi(nuovi) {
        elenchi = nuovi;
        const visibile = !$('lista').hidden;
        if (aperta && !trovaElenco(aperta)) { // l'ha eliminata l'altro telefono
            aperta = null;
            nelSacchetto = null;
            ['modifica', 'finestra-lista'].forEach(id => { if ($(id).open) $(id).close(); });
            avvisa('Questa lista è appena stata eliminata');
        }
        if (daAprire && trovaElenco(daAprire)) {
            const id = daAprire;
            daAprire = null;
            apriLista(id);
        } else if (visibile) disegna();
    }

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
        const id = idVoce(nome, voce.lista);
        if (id !== voce.id && trovaVoce(id)) { $('errore-modifica').textContent = `${nome} è già in lista.`; return; }
        const nuova = { ...voce, id, nome, quantita: $('m-quantita').value.trim(), reparto: $('m-reparto').value };
        const vecchioAbituale = trovaAbituale(voce.id);
        const volte = (trovaAbituale(id) || { volte: 1 }).volte;
        const modifiche = [metti(raccoltaDi(voce), nuova)];
        if (!voce.lista) modifiche.push(metti('abituali', { id, nome, reparto: nuova.reparto, volte }));
        if (id !== voce.id) {
            modifiche.push(togli(raccoltaDi(voce), voce.id));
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
        $('titolo').textContent = 'Lista della spesa';
        $('stato').textContent = quale === 'accesso' ? 'Una sola lista, su tutti e due i telefoni' : '';
        nelSacchetto = null;
        const esempi = quale === 'accesso' ? ['pane', 'frutta', 'bevande', 'frigo', 'carne'] : [];
        riempiSacchetto($('sacchetto'), esempi.map(r => ({ id: r, reparto: r })), new Set());
    }

    function ascolta() {
        smetti = deposito.ascolta({
            alleVoci(nuove) { spesa = nuove; schermata('lista'); disegna(); },
            agliElenchi: arrivanoElenchi,
            alleFisse(nuove) { fisse = nuove; if (aperta && !$('lista').hidden) disegna(); },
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
                } else if (codice === 'liste-chiuse') {
                    // All'avvio non si dice niente: l'avviso serve solo a chi prova a usarle
                    listeChiuse = true;
                    if (aperta || daAprire) avvisaListeChiuse();
                    daAprire = null;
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
            spesa = [];
            fisse = [];
            elenchi = [];
            abituali = [];
            aperta = daAprire = null;
            listeChiuse = false;
            mostra('esci', !!utente);
            ['modifica', 'finestra-lista'].forEach(id => { if ($(id).open) $(id).close(); });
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
