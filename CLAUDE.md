# Lista della spesa — note di lavoro

- Scrivi e rispondi **in italiano** (commenti, commit, pull request). Il proprietario lavora da Claude Code sul web.
- Sito statico su GitHub Pages (ramo `main`, radice): niente build, niente CDN, percorsi relativi, script normali.
- Il repository è **pubblico**: mai password, email o UID veri. `firestore.rules` tiene i segnaposto `UID_1`/`UID_2`;
  le regole vere stanno solo nella console di Firebase.
- Il dominio è condiviso con altri siti: chiavi di localStorage e cache hanno il prefisso `lista-spesa-`.
- A ogni modifica dei file del sito: alza `VERSIONE` in `sw.js` e aggiorna `FILE` se ne aggiungi o togli.
- Testi scritti dalle persone solo con `textContent`.

| File | Cosa contiene |
|---|---|
| `config.js` | collegamento a Firebase; `null` = prova su un telefono solo |
| `deposito.js` | dove sta la lista: Firebase o locale, con le stesse funzioni |
| `logica.js`, `reparti.js` | lettura dei prodotti, riconoscimento del reparto, suggerimenti |
| `figure.js` | disegni dei reparti e sacchetto della testata (SVG fissi) |
| `app.js` | pagina, accesso, aggiornamenti |
| `vendor/` | Firebase JS SDK 13.5.1, versioni `compat` del pacchetto npm |

Dati in Firestore: `liste/casa/voci/{id}` `{ nome, quantita, reparto, preso, creato, presoIl }` e
`liste/casa/abituali/{id}` `{ nome, reparto, volte }`. Le altre liste (es. "Palestra"), con prodotti che restano sempre:
`liste/casa/elenchi/{id}` `{ nome, creato }` e `liste/casa/fisse/{elenco}_{id}`, come `voci` più `lista` (id dell'elenco).
Se aggiungi una raccolta, il proprietario deve ripubblicare le regole nella console. L'id nasce dal nome (`chiave`), così due aggiunte uguali
dai due telefoni diventano una voce sola.

## Prove

```
node prove/logica.js
node prove/pagina.js      # Playwright; senza emulatori salta la parte "due telefoni"
```

Per la parte "due telefoni" servono gli emulatori: il comando è in cima a `prove/pagina.js` e va lanciato da una
cartella con un `firebase.json` che indica le porte (auth 9099, firestore 8085). firebase-tools 13 va con Java 21.
