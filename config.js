/*
 * COLLEGAMENTO A FIREBASE (blocco "firebaseConfig" del progetto).
 * Questi valori non sono segreti: a proteggere la lista sono l'accesso e le regole (firestore.rules).
 * Con window.LISTA_CONFIG = null l'app funziona in prova: la lista rimane solo sul telefono.
 */
window.LISTA_CONFIG = {
    apiKey: 'AIzaSyDzvla2jSCakwL-GbmB1BeEzPD-eVfAu7Y',
    authDomain: 'lista-spesa-16efe.firebaseapp.com',
    projectId: 'lista-spesa-16efe',
    storageBucket: 'lista-spesa-16efe.firebasestorage.app',
    messagingSenderId: '760434878893',
    appId: '1:760434878893:web:2cc79e9358ef9076eb5924'
};
