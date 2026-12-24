/**
 * I testi che «Scrivi il nome» mette nel modulo contatti.
 *
 * Sono gli stessi che l'antispam riconosce: se la pagina e l'antispam dicessero
 * cose diverse, due clienti che mandano il testo senza nome così com'è
 * finirebbero fra gli spam in silenzio.
 *
 *   npm run nome
 */
import assert from 'node:assert/strict';
import { ATTIVITA, MODELLI, messaggioSenzaNome } from '../src/lib/nome.ts';

let errori = 0;
function caso(nome, prova) {
  try {
    prova();
    console.log(`ok   ${nome}`);
  } catch (err) {
    errori++;
    console.error(`::error::${nome}: ${err.message}`);
  }
}

caso('le cinque attività approvate, nelle due lingue', () => {
  assert.deepEqual(
    ATTIVITA.map((a) => [a.it, a.en, a.esempio]),
    [
      ['Ristorante', 'Restaurant', 'Trattoria da Anna'],
      ['Negozio', 'Shop', 'Bottega Lilla'],
      ['Studio', 'Practice', 'Studio Ferri'],
      ['Artigiano', 'Tradesperson', 'Falegnameria Rossi'],
      ['Gestionale', 'Business software', 'Officina Conti'],
    ]
  );
});

caso('il testo per un sito', () => {
  assert.equal(MODELLI.ristorante.it.messaggio, 'Ciao, vorrei un sito per {nome} (ristorante).');
  assert.equal(MODELLI.ristorante.en.messaggio, "Hi, I'd like a website for {nome} (restaurant).");
  assert.equal(MODELLI.negozio.it.oggetto, 'Un sito per {nome}');
  assert.equal(MODELLI.negozio.en.oggetto, 'A website for {nome}');
});

caso('il testo per un gestionale', () => {
  assert.equal(MODELLI.gestionale.it.messaggio, 'Ciao, vorrei un gestionale per {nome}.');
  assert.equal(MODELLI.gestionale.en.messaggio, "Hi, I'd like business software for {nome}.");
  assert.equal(MODELLI.gestionale.it.oggetto, 'Un gestionale per {nome}');
  assert.equal(MODELLI.gestionale.en.oggetto, 'Software for {nome}');
});

caso('senza nome', () => {
  assert.equal(MODELLI.studio.it.messaggioVuoto, 'Ciao, vorrei un sito per la mia attività (studio).');
  assert.equal(MODELLI.studio.en.messaggioVuoto, "Hi, I'd like a website for my business (practice).");
  assert.equal(MODELLI.gestionale.it.messaggioVuoto, 'Ciao, vorrei un gestionale per la mia attività.');
});

caso('nessun testo senza nome lascia un segnaposto', () => {
  for (const m of Object.values(MODELLI))
    for (const t of [m.it, m.en]) assert.doesNotMatch(t.messaggioVuoto + t.oggettoVuoto, /[{}]/);
});

caso("l'antispam riconosce i dieci testi senza nome, e solo quelli", () => {
  const testi = Object.values(MODELLI).flatMap((m) => [m.it.messaggioVuoto, m.en.messaggioVuoto]);
  assert.equal(new Set(testi).size, 10);
  for (const t of testi) {
    assert.ok(messaggioSenzaNome(` ${t}\n`), t);
    assert.ok(!messaggioSenzaNome(`${t} Ora`), t);
  }
  assert.ok(!messaggioSenzaNome(''));
  assert.ok(!messaggioSenzaNome('Ciao, vorrei un sito per Rossi (negozio).'));
});

process.exit(errori > 0 ? 1 : 0);
