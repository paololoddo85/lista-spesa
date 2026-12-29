/*
 * DEPOSITO: dove sta la lista. Due versioni con le stesse funzioni:
 *   - Firebase, quando config.js è compilato: lista condivisa e sincronizzata;
 *   - locale, finché config.js è vuoto: lista solo su questo telefono, per provare l'app.
 *
 *   ascolta({ alleVoci(voci), agliAbituali(prodotti), agliElenchi(liste), alleFisse(voci),
 *             alloStato({ inAttesa }), allErrore(codice) }) → smetti()
 * Codice 'liste-chiuse': le regole pubblicate non comprendono ancora le altre liste; la spesa funziona lo stesso.
 *   scrivi([{ raccolta, id, azione: 'metti' | 'cambia' | 'togli', dati }])   tutte insieme o nessuna
 *
 * Solo Firebase: alCambioUtente(f), entra(email, password), recupera(email), esci().
 */
(function () {
    'use strict';

    const RACCOLTE = ['voci', 'abituali', 'elenchi', 'fisse'];

    function depositoLocale() {
        // Il dominio è condiviso con gli altri siti dello stesso account: serve un prefisso
        const nome = (raccolta) => `lista-spesa-${raccolta}`;
        const leggi = (raccolta) => {
            try { return JSON.parse(localStorage.getItem(nome(raccolta))) || {}; } catch (e) { return {}; }
        };
        let ascoltatori = null;
        function avvisa() {
            if (!ascoltatori) return;
            const elenco = (r) => Object.entries(leggi(r)).map(([id, dati]) => ({ ...dati, id }));
            ascoltatori.agliAbituali(elenco('abituali'));
            ascoltatori.agliElenchi(elenco('elenchi'));
            ascoltatori.alleFisse(elenco('fisse'));
            ascoltatori.alleVoci(elenco('voci'));
        }
        window.addEventListener('storage', avvisa);
        return {
            condiviso: false,
            ascolta(a) { ascoltatori = a; avvisa(); return () => { ascoltatori = null; }; },
            scrivi(modifiche) {
                const tutto = Object.fromEntries(RACCOLTE.map(r => [r, leggi(r)]));
                for (const { raccolta, id, azione, dati } of modifiche) {
                    const r = tutto[raccolta];
                    if (azione === 'togli') delete r[id];
                    else if (azione === 'metti') r[id] = dati;
                    else if (r[id]) Object.assign(r[id], dati);
                }
                try {
                    RACCOLTE.forEach(r => localStorage.setItem(nome(r), JSON.stringify(tutto[r])));
                } catch (e) {
                    ascoltatori.allErrore('memoria');
                }
                avvisa();
            }
        };
    }

    function depositoFirebase(config) {
        const { emulatori, ...firebaseConfig } = config;
        firebase.initializeApp(firebaseConfig);
        const auth = firebase.auth();
        const db = firebase.firestore();
        if (emulatori) { // solo per le prove automatiche
            auth.useEmulator(`http://${emulatori.auth}`, { disableWarnings: true });
            const [host, porta] = emulatori.firestore.split(':');
            db.useEmulator(host, Number(porta));
        }
        // Tiene la lista e le modifiche in sospeso sul telefono: funziona anche senza rete.
        // In navigazione privata può non riuscire: l'app va lo stesso, ma solo con la rete.
        db.enablePersistence({ synchronizeTabs: true }).catch(e => console.warn('Memoria offline non disponibile:', e.code));

        const raccolta = (nome) => db.collection('liste').doc('casa').collection(nome);
        let segnalaErrore = () => {};
        const ricorda = {
            vista() { try { return localStorage.getItem('lista-spesa-vista') === '1'; } catch (e) { return false; } },
            segna() { try { localStorage.setItem('lista-spesa-vista', '1'); } catch (e) { /* solo un promemoria */ } }
        };

        return {
            condiviso: true,
            alCambioUtente: (f) => auth.onAuthStateChanged(f),
            entra: (email, password) => auth.signInWithEmailAndPassword(email, password),
            recupera: (email) => { auth.languageCode = 'it'; return auth.sendPasswordResetEmail(email); },
            esci: () => auth.signOut(),
            ascolta({ alleVoci, agliAbituali, agliElenchi, alleFisse, alloStato, allErrore }) {
                segnalaErrore = allErrore;
                const elenco = (foto) => foto.docs.map(d => ({ ...d.data(), id: d.id }));
                const errore = (e) => allErrore(e.code);
                const sospese = new Set(); // raccolte non ancora allineate con il server
                const segna = (nome, si) => {
                    if (si) sospese.add(nome); else sospese.delete(nome);
                    alloStato({ inAttesa: sospese.size > 0 });
                };
                const erroreListe = (e) => {
                    segna('fisse', false);
                    allErrore(e.code === 'permission-denied' ? 'liste-chiuse' : e.code);
                };
                const smetti = [
                    raccolta('voci').onSnapshot({ includeMetadataChanges: true }, (foto) => {
                        segna('voci', foto.metadata.fromCache || foto.metadata.hasPendingWrites);
                        // Senza rete, un telefono che non ha mai visto la lista non sa se è vuota davvero: si aspetta
                        if (!foto.metadata.fromCache || !foto.empty) ricorda.segna();
                        else if (!ricorda.vista()) return;
                        alleVoci(elenco(foto));
                    }, errore),
                    raccolta('abituali').onSnapshot((foto) => agliAbituali(elenco(foto)), errore),
                    raccolta('elenchi').onSnapshot((foto) => agliElenchi(elenco(foto)), erroreListe),
                    raccolta('fisse').onSnapshot({ includeMetadataChanges: true }, (foto) => {
                        segna('fisse', foto.metadata.fromCache || foto.metadata.hasPendingWrites);
                        alleFisse(elenco(foto));
                    }, erroreListe)
                ];
                return () => { segnalaErrore = () => {}; smetti.forEach(f => f()); };
            },
            scrivi(modifiche) {
                const gruppo = db.batch();
                for (const { raccolta: r, id, azione, dati } of modifiche) {
                    const doc = raccolta(r).doc(id);
                    if (azione === 'togli') gruppo.delete(doc);
                    else if (azione === 'metti') gruppo.set(doc, dati);
                    else gruppo.update(doc, dati);
                }
                // Non si aspetta la risposta: senza rete arriverebbe solo al ritorno della connessione.
                // 'not-found' = l'altro telefono ha tolto la voce nel frattempo: va bene così.
                const soloListe = modifiche.every(m => m.raccolta === 'elenchi' || m.raccolta === 'fisse');
                gruppo.commit().catch(e => {
                    if (e.code === 'permission-denied' && soloListe) segnalaErrore('liste-chiuse');
                    else if (e.code !== 'not-found') segnalaErrore(e.code);
                });
            }
        };
    }

    window.LISTA_DEPOSITO = window.LISTA_CONFIG ? depositoFirebase(window.LISTA_CONFIG) : depositoLocale();
})();
