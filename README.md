# Lista della spesa

La lista della spesa di casa, uguale su due telefoni (iPhone e Android).
Indirizzo: https://paololoddo85.github.io/lista-spesa/

Finché `config.js` è vuoto l'app funziona **in prova**: la lista resta solo sul telefono che la usa.

## Collegarla a Firebase (una volta sola)

1. Su https://console.firebase.google.com crea un progetto (Google Analytics non serve).
2. **Firestore Database** → crea il database, località europea, **modalità produzione**.
3. **Authentication** → attiva il metodo "Email/password"; in **Users** aggiungi due utenti e copia i loro "UID utente".
4. **Firestore Database → Regole**: incolla il contenuto di `firestore.rules`, metti i due UID al posto di
   `UID_1` e `UID_2`, poi premi **Pubblica**.
5. **Authentication → Impostazioni → Azioni utente**: togli la possibilità di creare account (le regole bloccano comunque gli estranei).
6. **Impostazioni progetto → Le tue app**: aggiungi un'app web e copia i valori di `firebaseConfig` in `config.js`;
   alza `VERSIONE` in `sw.js`.

I valori di `firebaseConfig` non sono segreti. Le password sì: non vanno mai scritte qui.

## Metterla sul telefono

- **iPhone**: apri l'indirizzo in Safari → Condividi → "Aggiungi alla schermata Home". Poi entra dall'icona.
- **Android**: apri l'indirizzo in Chrome → menu ⋮ → "Aggiungi a schermata Home" o "Installa app".

## Licenze incluse

Firebase JS SDK (Apache 2.0, `vendor/`), carattere Barlow (OFL, `font/`).
