/*
 * LOGICA: funzioni pure, senza pagina né rete (provate in prove/logica.js).
 */
(function (globale) {
    'use strict';

    const semplifica = (testo) => String(testo).toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

    /*
     * Identificativo di un prodotto, ricavato dal nome: "Caffè" e "caffe" sono la stessa voce.
     * Così se i due telefoni aggiungono "latte" nello stesso momento la voce resta una sola.
     */
    function chiave(nome) {
        const pulita = semplifica(nome).replace(/ /g, '-').slice(0, 80);
        // Nomi fatti solo di simboli o emoji: si usano i codici dei caratteri
        return pulita || 'x-' + Array.from(String(nome).trim()).slice(0, 10).map(c => c.codePointAt(0).toString(16)).join('-');
    }

    const maiuscola = (t) => t.charAt(0).toUpperCase() + t.slice(1);

    const NUMERO = '\\d+(?:[.,]\\d+)?';
    const UNITA = 'kg|g|gr|hg|etti|etto|l|lt|ml|cl|litri|litro|grammi|chili|chilo|pz|pezzi|confezioni|confezione|conf|pacchi|pacco|bottiglie|bottiglia|scatole|scatola';
    const PRIMA = new RegExp(`^(${NUMERO}(?:\\s*(?:${UNITA})(?=\\s))?)\\s+(?:di\\s+)?(\\S.*)$`, 'i'); // "2 latte", "500 g di farina"
    const DOPO = new RegExp(`^(.*\\S)\\s+(?:x\\s*(${NUMERO})|(${NUMERO}\\s*(?:${UNITA})))$`, 'i');    // "latte x2", "farina 500 g"

    function separaQuantita(testo) {
        let m = testo.match(PRIMA);
        if (m) return { quantita: m[1], nome: m[2] };
        m = testo.match(DOPO);
        if (m) return { quantita: m[2] || m[3], nome: m[1] };
        return { quantita: '', nome: testo };
    }

    // "2 latte, pane, 1,5 kg patate" → tre prodotti (la virgola dei decimali non separa)
    function leggiProdotti(testo) {
        return String(testo).split(/\n|;|,(?!\d)|(?<!\d),/)
            .map(p => p.replace(/\s+/g, ' ').trim()).filter(Boolean)
            .map(p => {
                const { nome, quantita } = separaQuantita(p);
                return { nome: maiuscola(nome).slice(0, 60), quantita: quantita.slice(0, 20) };
            });
    }

    // Singolare e plurale: stessa parola a parte l'ultima vocale
    function stessaParola(a, b) {
        if (a === b) return true;
        return a.length >= 4 && a.length === b.length && /[aeiou]$/.test(a) && /[aeiou]$/.test(b)
            && a.slice(0, -1) === b.slice(0, -1);
    }

    /*
     * Reparto di un prodotto. In italiano conta la prima parola ("succo di mela" è una bevanda):
     * vince la corrispondenza che comincia prima, poi quella con più parole, poi quella esatta.
     */
    function indovinaReparto(nome, reparti) {
        const parole = semplifica(nome).split(' ');
        if (parole.some(p => /^surgelat[aoie]$/.test(p))) return 'surgelati';
        let migliore = null;
        for (const reparto of reparti) {
            for (const voce of reparto.parole) {
                const cercate = voce.split(' ');
                for (let i = 0; i + cercate.length <= parole.length; i++) {
                    if (!cercate.every((c, j) => stessaParola(c, parole[i + j]))) continue;
                    const esatta = cercate.every((c, j) => c === parole[i + j]) ? 1 : 0;
                    const punti = -i * 100 + cercate.length * 2 + esatta;
                    if (!migliore || punti > migliore.punti) migliore = { punti, id: reparto.id };
                }
            }
        }
        return migliore ? migliore.id : 'altro';
    }

    /*
     * Prodotti da proporre sotto il campo: senza testo quelli comprati almeno due volte,
     * mentre si scrive quelli che contengono il testo. Mai quelli già da prendere.
     */
    function suggerimenti(abituali, voci, testo, quanti) {
        const daPrendere = new Set(voci.filter(v => !v.preso).map(v => v.id));
        const cercato = semplifica(testo);
        return abituali
            .filter(a => !daPrendere.has(a.id))
            .filter(a => cercato ? (' ' + semplifica(a.nome)).includes(' ' + cercato) : a.volte >= 2)
            .sort((a, b) => b.volte - a.volte || a.nome.localeCompare(b.nome, 'it'))
            .slice(0, quanti);
    }

    const api = { chiave, leggiProdotti, indovinaReparto, suggerimenti };
    if (typeof module !== 'undefined') module.exports = api;
    else globale.LISTA_LOGICA = api;
})(typeof window !== 'undefined' ? window : globalThis);
