/**
 * Banco di prova dell'archivio delle analisi, contro un PostgreSQL vero.
 *
 * Controlla le due regole che un errore renderebbe invisibili: la pulizia tiene i
 * dati per il tempo promesso nell'informativa, e l'email e il consenso di una
 * persona non vengono mai sovrascritti da un'altra che riusa lo stesso referto.
 *
 * Scrive nel database e chiama la pulizia vera, quindi parte solo con il
 * permesso esplicito. Tocca e cancella le sole righe che ha creato (più quelle
 * già scadute, che la pulizia toglie comunque).
 *
 *   node --experimental-strip-types scripts/analisi-archivio.mjs --database-di-prova
 */
import assert from 'node:assert/strict';
import {
  cercaRecente,
  chiamatePsiOggi,
  leggiAnalisi,
  nuovoId,
  pulisciScadute,
  registraEmail,
  salvaReferto,
  segnaInviato,
} from '../src/lib/analisi/archivio.ts';
import { getPool, query } from '../src/lib/db.ts';

if (!process.argv.includes('--database-di-prova') || process.env.NODE_ENV === 'production') {
  console.error('Scrive nel database: solo su uno di prova, con --database-di-prova.');
  process.exit(1);
}

/** Il marchio delle righe di questo giro: i cloni lo ereditano. */
const MARCHIO = `prova-archivio:${nuovoId()}`;
let errori = 0;
let casi = 0;

async function caso(nome, prova) {
  casi++;
  try {
    await prova();
    console.log(`ok   ${nome}`);
  } catch (e) {
    errori = 1;
    console.log(`NO   ${nome}`);
    console.error(`::error::«${nome}»: ${e.message.replace(/\s+/g, ' ')}`);
  }
}

const referto = {
  url: 'https://sito.example/',
  host: 'sito.example',
  voci: [{ area: 'privacy', semaforo: 'verde', codici: ['privacy-ok'], valori: {} }],
  psi: true,
  creatoIl: new Date().toISOString(),
};

let n = 0;
const nuova = (psiUsato = false) => salvaReferto(`${MARCHIO}:${++n}`, referto, psiUsato);
const riga = async (id) => (await query('SELECT * FROM site_analyses WHERE id = $1', [id]))[0];
const invecchia = (id, eta, ricontatto) =>
  query(
    `UPDATE site_analyses
        SET created_at = now() - $2::interval,
            consenso_ricontatto_at = CASE WHEN $3::boolean THEN now() END
      WHERE id = $1`,
    [id, eta, ricontatto]
  );

try {
  await caso('la pulizia tiene 90 giorni, 24 mesi con il consenso al ricontatto', async () => {
    const [vecchia, consentita, scaduta] = [await nuova(), await nuova(), await nuova()];
    await invecchia(vecchia, '100 days', false);
    await invecchia(consentita, '100 days', true);
    await invecchia(scaduta, '25 months', true);
    assert.ok((await pulisciScadute()) >= 2);
    const restano = await query('SELECT id FROM site_analyses WHERE id = ANY($1)', [
      [vecchia, consentita, scaduta],
    ]);
    assert.deepEqual(restano, [{ id: consentita }]);
  });

  await caso('il referto salvato si rilegge, uno inesistente è null', async () => {
    const id = await nuova();
    assert.deepEqual(await leggiAnalisi(id), {
      referto,
      email: null,
      ricontatto: false,
      inviatoIl: null,
    });
    await segnaInviato(id);
    assert.ok(Date.parse((await leggiAnalisi(id)).inviatoIl));
    assert.equal(await leggiAnalisi(nuovoId()), null);
    assert.equal(await leggiAnalisi('abc'), null);
  });

  await caso("l'analisi si riusa solo per 24 ore", async () => {
    const id = await nuova();
    const chiave = `${MARCHIO}:${n}`;
    assert.equal(await cercaRecente(chiave), id);
    await invecchia(id, '25 hours', false);
    assert.equal(await cercaRecente(chiave), null);
  });

  await caso('le chiamate PSI di oggi contano solo chi ha chiamato oggi', async () => {
    const prima = await chiamatePsiOggi();
    const oggi = await nuova(true);
    await nuova(false);
    const ieri = await nuova(true);
    await invecchia(ieri, '48 hours', false);
    assert.equal(await chiamatePsiOggi(), prima + 1);
    // Il clone non è una seconda chiamata.
    await registraEmail(oggi, 'a@esempio.it', false);
    await registraEmail(oggi, 'b@esempio.it', false);
    assert.equal(await chiamatePsiOggi(), prima + 1);
  });

  await caso('la prima email si scrive; la stessa aggiunge il consenso e non lo toglie', async () => {
    const id = await nuova();
    assert.equal(await registraEmail(id, 'anna@esempio.it', false), id);
    const prima = await riga(id);
    assert.equal(prima.email, 'anna@esempio.it');
    assert.ok(prima.consenso_invio_at);
    assert.equal(prima.consenso_ricontatto_at, null);

    assert.equal(await registraEmail(id, 'Anna@Esempio.it', true), id);
    const dopo = await riga(id);
    assert.ok(dopo.consenso_ricontatto_at);
    assert.deepEqual(dopo.consenso_invio_at, prima.consenso_invio_at);

    assert.equal(await registraEmail(id, 'anna@esempio.it', false), id);
    assert.deepEqual((await riga(id)).consenso_ricontatto_at, dopo.consenso_ricontatto_at);
    assert.equal((await leggiAnalisi(id)).ricontatto, true);
  });

  await caso("un'email diversa finisce in una copia, l'originale non cambia", async () => {
    const id = await nuova(true);
    await invecchia(id, '3 hours', false);
    await registraEmail(id, 'anna@esempio.it', true);
    await segnaInviato(id);
    const originale = await riga(id);

    const copia = await registraEmail(id, 'bruno@esempio.it', false);
    assert.ok(copia && copia !== id);
    assert.deepEqual(await riga(id), originale);
    const clone = await riga(copia);
    for (const campo of ['chiave', 'host', 'referto', 'created_at']) {
      assert.deepEqual(clone[campo], originale[campo], campo);
    }
    assert.equal(clone.email, 'bruno@esempio.it');
    assert.equal(clone.psi_usato, false);
    assert.ok(clone.consenso_invio_at);
    assert.equal(clone.consenso_ricontatto_at, null);
    assert.equal(clone.inviato_at, null);
  });

  await caso('due email insieme: nessuna cancella l’altra', async () => {
    for (let giro = 0; giro < 5; giro++) {
      const id = await nuova();
      const email = ['anna@esempio.it', 'bruno@esempio.it'];
      const ids = await Promise.all(email.map((e) => registraEmail(id, e, false)));
      assert.notEqual(ids[0], ids[1]);
      assert.ok(ids.includes(id));
      for (const [i, e] of email.entries()) assert.equal((await riga(ids[i])).email, e);
    }
  });

  await caso('un id sconosciuto o di forma sbagliata non registra niente', async () => {
    assert.equal(await registraEmail(nuovoId(), 'anna@esempio.it', true), null);
    assert.equal(await registraEmail('abc', 'anna@esempio.it', true), null);
  });
} finally {
  await query('DELETE FROM site_analyses WHERE starts_with(chiave, $1)', [MARCHIO]);
  await getPool().end();
}

console.log(`\n[analisi-archivio] ${casi} casi, ${errori === 0 ? 'tutti come atteso' : 'CON ERRORI'}.`);
process.exit(errori);
