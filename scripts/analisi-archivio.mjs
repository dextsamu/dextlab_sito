/**
 * Banco di prova dell'archivio delle analisi, contro un PostgreSQL vero.
 *
 * Controlla le due regole che un errore renderebbe invisibili: la pulizia tiene i
 * dati per il tempo promesso nell'informativa (i referti e i conteggi delle
 * richieste), e l'email e il consenso di una persona non vengono mai sovrascritti
 * da un'altra che riusa lo stesso referto.
 *
 * Scrive nel database e chiama la pulizia vera, quindi parte solo con il
 * permesso esplicito. Tocca e cancella le sole righe che ha creato (più quelle
 * già scadute, che la pulizia toglie comunque).
 *
 *   node --experimental-strip-types scripts/analisi-archivio.mjs --database-di-prova
 */
import assert from 'node:assert/strict';
import {
  cancellaEmail,
  cercaRecente,
  chiamatePsiOggi,
  leggiAnalisi,
  nuovoId,
  pulisciScadute,
  registraEmail,
  salvaReferto,
  segnaInviato,
} from '../src/lib/analisi/archivio.ts';
import { puliziaGiornaliera } from '../src/lib/analisi/pulizia.ts';
import { getPool, query, rateLimit } from '../src/lib/db.ts';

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

/** Quasi tutti i casi guardano solo in quale riga è finita l'email. */
const registra = async (...dati) => (await registraEmail(...dati))?.id ?? null;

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
    const righe = [
      ['100 days', false],
      ['100 days', true],
      ['25 months', true],
      ['89 days', false],
      ['23 months', true],
    ];
    const ids = [];
    for (const [eta, ricontatto] of righe) {
      const id = await nuova();
      await invecchia(id, eta, ricontatto);
      ids.push(id);
    }
    assert.ok((await pulisciScadute()) >= 2);
    const restano = await query('SELECT id FROM site_analyses WHERE id = ANY($1)', [ids]);
    assert.deepEqual(restano.map((r) => r.id).sort(), [ids[1], ids[3], ids[4]].sort());
  });

  await caso('il giro giornaliero toglie i conteggi scaduti e tiene quelli aperti', async () => {
    const secchio = (nome) => `${MARCHIO}:${nome}`;
    // Il limite più lungo del sito: tre invii al giorno per destinatario, già esauriti.
    for (let i = 0; i < 3; i++) await rateLimit(secchio('aperto'), 3, 86_400, 'x');
    await rateLimit(secchio('scaduto'), 3, 86_400, 'x');
    await query(
      `UPDATE rate_limits SET reset_at = now() - interval '25 hours' WHERE rl_key = $1`,
      [`${secchio('scaduto')}:x`]
    );
    await puliziaGiornaliera();
    const restano = await query('SELECT rl_key FROM rate_limits WHERE starts_with(rl_key, $1)', [
      MARCHIO,
    ]);
    assert.deepEqual(restano.map((r) => r.rl_key), [`${secchio('aperto')}:x`]);
    assert.equal(await rateLimit(secchio('aperto'), 3, 86_400, 'x'), false);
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

  await caso('si riusa prima un referto senza email, poi il più recente', async () => {
    const chiave = `${MARCHIO}:riuso`;
    const libera = await salvaReferto(chiave, referto, false);
    await invecchia(libera, '2 hours', false);
    const presa = await salvaReferto(chiave, referto, false);
    await registra(presa, 'anna@esempio.it', false);
    assert.equal(await cercaRecente(chiave), libera);
    await registra(libera, 'bruno@esempio.it', false);
    assert.equal(await cercaRecente(chiave), presa);
  });

  await caso('le chiamate PSI di oggi contano solo chi ha chiamato oggi', async () => {
    const prima = await chiamatePsiOggi();
    const oggi = await nuova(true);
    await nuova(false);
    const ieri = await nuova(true);
    await invecchia(ieri, '48 hours', false);
    assert.equal(await chiamatePsiOggi(), prima + 1);
    // Il clone non è una seconda chiamata.
    await registra(oggi, 'a@esempio.it', false);
    await registra(oggi, 'b@esempio.it', false);
    assert.equal(await chiamatePsiOggi(), prima + 1);
  });

  await caso('la prima email si scrive; la stessa aggiunge il consenso e non lo toglie', async () => {
    const id = await nuova();
    assert.equal(await registra(id, 'anna@esempio.it', false), id);
    const prima = await riga(id);
    assert.equal(prima.email, 'anna@esempio.it');
    assert.ok(prima.consenso_invio_at);
    assert.equal(prima.consenso_ricontatto_at, null);

    assert.equal(await registra(id, 'Anna@Esempio.it', true), id);
    const dopo = await riga(id);
    assert.ok(dopo.consenso_ricontatto_at);
    assert.deepEqual(dopo.consenso_invio_at, prima.consenso_invio_at);

    assert.equal(await registra(id, 'anna@esempio.it', false), id);
    assert.deepEqual((await riga(id)).consenso_ricontatto_at, dopo.consenso_ricontatto_at);
    assert.equal((await leggiAnalisi(id)).ricontatto, true);
  });

  await caso("un'email diversa finisce in una copia, l'originale non cambia", async () => {
    const id = await nuova(true);
    await invecchia(id, '3 hours', false);
    await registra(id, 'anna@esempio.it', true);
    await segnaInviato(id);
    const originale = await riga(id);

    const copia = await registra(id, 'bruno@esempio.it', false);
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

  await caso('chi riprova con lo stesso id ritrova la sua copia', async () => {
    const id = await nuova();
    await registra(id, 'anna@esempio.it', false);
    const copia = await registra(id, 'bruno@esempio.it', false);
    const prima = await riga(copia);

    assert.equal(await registra(id, 'Bruno@Esempio.it', true), copia);
    const dopo = await riga(copia);
    assert.ok(dopo.consenso_ricontatto_at);
    assert.deepEqual(dopo.consenso_invio_at, prima.consenso_invio_at);
    assert.equal(await registra(id, 'bruno@esempio.it', false), copia);
    assert.deepEqual((await riga(copia)).consenso_ricontatto_at, dopo.consenso_ricontatto_at);

    // Due invii insieme dello stesso modulo: una copia sola.
    for (let giro = 0; giro < 5; giro++) {
      const email = `carla${giro}@esempio.it`;
      const [a, b] = await Promise.all([1, 2].map(() => registra(id, email, false)));
      assert.equal(a, b);
    }
    const [{ n: righe }] = await query(
      'SELECT count(*)::int AS n FROM site_analyses WHERE chiave = (SELECT chiave FROM site_analyses WHERE id = $1)',
      [id]
    );
    assert.equal(righe, 7);
  });

  await caso('due email insieme: nessuna cancella l’altra', async () => {
    for (let giro = 0; giro < 5; giro++) {
      const id = await nuova();
      const email = ['anna@esempio.it', 'bruno@esempio.it'];
      const ids = await Promise.all(email.map((e) => registra(id, e, false)));
      assert.notEqual(ids[0], ids[1]);
      assert.ok(ids.includes(id));
      for (const [i, e] of email.entries()) assert.equal((await riga(ids[i])).email, e);
    }
  });

  await caso('il consenso al ricontatto è nuovo una volta sola, anche sulla copia', async () => {
    const id = await nuova();
    const nuovo = async (email, ricontatto) =>
      (await registraEmail(id, email, ricontatto)).ricontattoNuovo;
    for (const email of ['anna@esempio.it', 'bruno@esempio.it']) {
      assert.equal(await nuovo(email, false), false);
      assert.equal(await nuovo(email, true), true);
      assert.equal(await nuovo(email, true), false);
      assert.equal(await nuovo(email, false), false);
    }
    // Chi riprova senza la casella ha comunque il consenso di prima.
    assert.equal((await registraEmail(id, 'anna@esempio.it', false)).ricontatto, true);
    assert.equal((await registraEmail(id, 'dario@esempio.it', false)).ricontatto, false);
    // Dato al primo invio: vale anche per la copia appena creata.
    assert.equal(await nuovo('carla@esempio.it', true), true);
    // Due invii insieme: nuovo per uno solo.
    const altra = await nuova();
    const insieme = await Promise.all(
      [1, 2].map(() => registraEmail(altra, 'anna@esempio.it', true))
    );
    assert.equal(insieme.filter((r) => r.ricontattoNuovo).length, 1);
  });

  await caso('cancellare l’email toglie i consensi, anche dalle copie, e lascia il resto', async () => {
    const id = await nuova();
    await registraEmail(id, 'anna@esempio.it', true);
    await segnaInviato(id);
    const diBruno = await registra(id, 'bruno@esempio.it', true);
    // Un'altra riga della stessa analisi con lo stesso indirizzo, scritto diverso.
    const gemella = nuovoId();
    await query(
      `INSERT INTO site_analyses (id, chiave, host, referto, email, consenso_invio_at, created_at)
       SELECT $2, chiave, host, referto, 'Anna@Esempio.it', now(), created_at
         FROM site_analyses WHERE id = $1`,
      [id, gemella]
    );
    const altroSito = await nuova();
    await registraEmail(altroSito, 'anna@esempio.it', true);
    const intatte = [await riga(diBruno), await riga(altroSito)];
    const prima = await riga(id);

    assert.equal(await cancellaEmail(id), 2);
    const vuota = {
      email: null,
      consenso_invio_at: null,
      consenso_ricontatto_at: null,
      inviato_at: null,
    };
    assert.deepEqual(await riga(id), { ...prima, ...vuota });
    assert.deepEqual(await riga(gemella), { ...prima, ...vuota, id: gemella });
    assert.deepEqual([await riga(diBruno), await riga(altroSito)], intatte);

    // Una seconda volta non c'è più niente da togliere, e la riga si può riusare.
    assert.equal(await cancellaEmail(id), 0);
    assert.equal(await cancellaEmail(nuovoId()), 0);
    assert.equal(await cancellaEmail("' OR true --"), 0);
    assert.equal((await registraEmail(id, 'carla@esempio.it', true)).id, id);
  });

  await caso('un id sconosciuto o di forma sbagliata non registra niente', async () => {
    assert.equal(await registra(nuovoId(), 'anna@esempio.it', true), null);
    assert.equal(await registra('abc', 'anna@esempio.it', true), null);
  });
} finally {
  await query('DELETE FROM site_analyses WHERE starts_with(chiave, $1)', [MARCHIO]);
  await query('DELETE FROM rate_limits WHERE starts_with(rl_key, $1)', [MARCHIO]);
  await getPool().end();
}

console.log(`\n[analisi-archivio] ${casi} casi, ${errori === 0 ? 'tutti come atteso' : 'CON ERRORI'}.`);
process.exit(errori);
