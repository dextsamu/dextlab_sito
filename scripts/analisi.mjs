/**
 * Banco di prova dell'analisi del sito.
 *
 * Qui si prova la parte che un controllo sul server non vede: l'indirizzo lo
 * scrive un visitatore sconosciuto e poi è il nostro server a contattarlo. Un
 * caso che smette di essere rifiutato non rompe niente di visibile — apre solo
 * la rete interna a chiunque — quindi i casi «da rifiutare» sono quelli che
 * contano.
 *
 * Una sezione per ogni pezzo dell'analisi: `sezione(nome, casi)`, e i casi
 * possono essere asincroni.
 *
 *   npm run analisi               elenca i verdetti
 *   npm run analisi -- --verifica esce con 1 se un caso non è quello atteso
 */
import assert from 'node:assert/strict';
import { ErroreAnalisi, ipPubblico, normalizzaUrl, risolviPubblico } from '../src/lib/analisi/url.ts';

let casi = 0;
let errori = 0;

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

async function sezione(nome, prove) {
  console.log(`\n${nome}`);
  await prove();
}

await sezione('URL', async () => {
  const valido = (input) => {
    const r = normalizzaUrl(input);
    assert.equal(r.ok, true, `rifiutato: ${r.motivo}`);
    return r;
  };

  await caso('senza schema diventa https', () => {
    const r = valido('miosito.it');
    assert.equal(r.url.href, 'https://miosito.it/');
    assert.equal(r.host, 'miosito.it');
  });
  await caso('spazi, maiuscole, www e barra finale spariscono dalla chiave', () => {
    const r = valido('  WWW.Sito.IT/ ');
    assert.equal(r.chiave, 'https://sito.it');
    assert.equal(r.host, 'sito.it');
    assert.equal(r.url.href, 'https://www.sito.it/');
  });
  await caso("l'ancora si toglie, percorso e query restano", () => {
    const r = valido('https://sito.it/menu/?lingua=it#orari');
    assert.equal(r.url.href, 'https://sito.it/menu/?lingua=it');
  });
  await caso('la barra in fondo a una query resta nella chiave', () => {
    assert.equal(valido('https://sito.it/?q=a/').chiave, 'https://sito.it/?q=a/');
    assert.equal(valido('https://sito.it/?q=a').chiave, 'https://sito.it/?q=a');
  });
  await caso('un input enorme si rifiuta subito', () => {
    const inizio = performance.now();
    const lungo = 'a' + '.'.repeat(80000) + 'b.it';
    assert.deepEqual(normalizzaUrl(lungo), { ok: false, motivo: 'formato' });
    assert.ok(performance.now() - inizio < 500, 'troppo lento');
  });
  await caso('2048 caratteri passano, 2049 no', () => {
    const base = 'https://sito.it/';
    valido(base + 'a'.repeat(2048 - base.length));
    assert.deepEqual(normalizzaUrl(base + 'a'.repeat(2049 - base.length)), {
      ok: false,
      motivo: 'formato',
    });
  });
  await caso('il punto finale del dominio si toglie', () => {
    assert.equal(valido('https://sito.it./').chiave, 'https://sito.it');
  });
  await caso('un dominio con accento passa in punycode', () => {
    assert.match(valido('pizzeria-è.it').host, /^xn--/);
  });
  await caso('porte 80 e 443 scritte per esteso', () => {
    valido('http://sito.it:80');
    valido('sito.it:443');
    valido('https://sito.it:80');
  });
  await caso('un IP pubblico letterale passa', () => {
    valido('http://93.184.216.34');
    valido('http://[2a00:1450:4001::1]/');
  });

  const rifiutati = {
    vuoto: ['', '   '],
    formato: ['http://', 'sito .it', 'http://999.999.999.999', 'https://sito..it'],
    schema: ['ftp://sito.it', 'javascript:alert(1)', 'mailto:a@sito.it', 'file:///etc/passwd'],
    porta: ['https://sito.it:8443', 'sito.it:22'],
    credenziali: ['http://u:p@sito.it', 'http://u@sito.it', 'http://sito.it@127.0.0.1'],
    'host-locale': [
      'http://localhost',
      'http://localhost.',
      'http://LOCALHOST..',
      'http://app.localhost',
      'http://stampante.local',
      'http://db.internal.',
      'http://intranet',
      'http://[::1]',
      'http://[::ffff:127.0.0.1]',
      'http://[::ffff:7f00:1]',
      'http://2130706433',
      'http://0x7f.1',
      'http://0177.0.0.1',
      'http://127.0.0.1.',
      'http://１２７.０.０.１',
      'http://10.0.0.5',
      'http://169.254.169.254/latest/meta-data/',
    ],
  };
  for (const [motivo, ingressi] of Object.entries(rifiutati)) {
    for (const input of ingressi) {
      await caso(`rifiutato per ${motivo}: ${JSON.stringify(input)}`, () => {
        assert.deepEqual(normalizzaUrl(input), { ok: false, motivo });
      });
    }
  }

  const privati = [
    '0.0.0.0', '10.1.2.3', '100.64.0.1', '100.127.255.254', '127.0.0.1', '169.254.169.254',
    '172.16.0.1', '172.31.255.255', '192.0.0.8', '192.0.2.1', '192.88.99.1', '192.168.1.1',
    '198.18.0.1', '198.19.255.255', '198.51.100.7', '203.0.113.9', '224.0.0.1', '240.0.0.1',
    '255.255.255.255', '::', '::1', 'fc00::1', 'fd12:3456::1', 'fe80::1', 'fe80::1%eth0',
    'ff02::1', '2001:db8::1', '2001::1', '2002:7f00:1::', '3fff::1', '64:ff9b::7f00:1',
    '64:ff9b:1::a00:1', '::ffff:192.168.0.1', '::ffff:c0a8:1', '::ffff:93.184.216.34',
    '0:0:0:0:0:ffff:7f00:1', '::127.0.0.1', '100::1', 'non-un-ip', '',
  ];
  await caso('indirizzi non pubblici rifiutati', () => {
    assert.deepEqual(privati.filter((ip) => ipPubblico(ip)), []);
  });
  const pubblici = [
    '93.184.216.34', '8.8.8.8', '100.63.255.255', '100.128.0.1', '172.15.0.1', '172.32.0.1',
    '198.20.0.1', '223.255.255.255', '2a00:1450:4001::1', '2606:4700:4700::1111',
  ];
  await caso('indirizzi pubblici accettati', () => {
    assert.deepEqual(pubblici.filter((ip) => !ipPubblico(ip)), []);
  });

  const lancia = (codice) => (e) => e instanceof ErroreAnalisi && e.codice === codice;

  await caso('un nome che punta alla rete interna è rifiutato', async () => {
    await assert.rejects(risolviPubblico('x.test', async () => ['10.0.0.1']), lancia('host-privato'));
  });
  await caso('basta un indirizzo privato fra quelli pubblici', async () => {
    await assert.rejects(
      risolviPubblico('x.test', async () => ['93.184.216.34', '::1']),
      lancia('host-privato')
    );
  });
  await caso('gli indirizzi pubblici tornano al chiamante', async () => {
    assert.deepEqual(await risolviPubblico('x.test', async () => ['93.184.216.34']), ['93.184.216.34']);
  });
  await caso('un nome che non si risolve', async () => {
    const giu = async () => {
      throw new Error('ENOTFOUND');
    };
    await assert.rejects(risolviPubblico('x.test', giu), lancia('dns'));
    await assert.rejects(risolviPubblico('x.test', async () => []), lancia('dns'));
  });
  await caso('un IP letterale si controlla senza interrogare il DNS', async () => {
    const vietato = async () => assert.fail('DNS interrogato');
    await assert.rejects(risolviPubblico('[::1]', vietato), lancia('host-privato'));
    assert.deepEqual(await risolviPubblico('[2a00:1450:4001::1]', vietato), ['2a00:1450:4001::1']);
  });
  await caso('il risolutore di sistema rifiuta localhost', async () => {
    await assert.rejects(risolviPubblico('localhost'), lancia('host-privato'));
  });
});

console.log(`\n[analisi] ${casi} casi, ${errori === 0 ? 'tutti come atteso' : 'CON ERRORI'}.`);
process.exit(process.argv.includes('--verifica') ? errori : 0);
