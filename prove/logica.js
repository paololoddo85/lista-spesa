// Prove della logica: node prove/logica.js
const assert = require('assert');
global.window = {};
require('../reparti.js');
const REPARTI = window.LISTA_REPARTI;
delete global.window;
const { chiave, leggiProdotti, indovinaReparto, suggerimenti } = require('../logica.js');

assert.strictEqual(chiave('Caffè '), chiave('caffe'));
assert.ok(chiave('🍕'));
assert.ok(!chiave('a/b').includes('/'));

const leggi = (t) => leggiProdotti(t).map(p => `${p.quantita}|${p.nome}`);
assert.deepStrictEqual(leggi('2 latte, pane, 1,5 kg patate'), ['2|Latte', '|Pane', '1,5 kg|Patate']);
assert.deepStrictEqual(leggi('latte x2,uova'), ['2|Latte', '|Uova']);
assert.deepStrictEqual(leggi('500 g di farina\nfarina 500g'), ['500 g|Farina', '500g|Farina']);
assert.deepStrictEqual(leggi('2 limoni'), ['2|Limoni']); // la "l" di limoni non è un litro
assert.deepStrictEqual(leggi(' , ;'), []);

const attesi = {
    'Mele': 'frutta', 'Succo di mela': 'bevande', 'Latte di mandorla': 'frigo', 'Pesce spada': 'carne', 'Pesche': 'frutta',
    'Pasta': 'dispensa', 'Pasta sfoglia': 'frigo', 'Burro di arachidi': 'colazione', 'Carta igienica': 'casa', 'Crema per le mani': 'igiene',
    'Spinaci surgelati': 'surgelati', 'Cibo per gatti': 'animali', 'Caffè': 'colazione', 'Uova': 'frigo', 'Zucchine': 'frutta', 'Olio di semi': 'dispensa',
    'Cicles': 'colazione', 'Barrette proteiche': 'colazione', 'Barretta ai cereali': 'colazione', 'Bevanda energizzante': 'bevande',
    'Regalo per Anna': 'altro'
};
for (const [nome, reparto] of Object.entries(attesi)) assert.strictEqual(indovinaReparto(nome, REPARTI), reparto, nome);

const abituali = [{ id: 'latte', nome: 'Latte', volte: 5 }, { id: 'pane', nome: 'Pane', volte: 9 }, { id: 'lamette', nome: 'Lamette', volte: 1 }];
const nomi = (voci, t) => suggerimenti(abituali, voci, t, 12).map(a => a.nome).join();
assert.strictEqual(nomi([], ''), 'Pane,Latte');
assert.strictEqual(nomi([{ id: 'pane', preso: false }], ''), 'Latte');
assert.strictEqual(nomi([{ id: 'pane', preso: true }], ''), 'Pane,Latte');
assert.strictEqual(nomi([], 'la'), 'Latte,Lamette');
console.log('✔ logica');
