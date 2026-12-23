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
import { readFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import { brotliCompressSync, deflateSync, gzipSync } from 'node:zlib';
import { idValido, nuovoId } from '../src/lib/analisi/archivio.ts';
import { eseguiAnalisi, MAX_INSIEME, occupaPosto } from '../src/lib/analisi/esegui.ts';
import { chiamaPsi, estraiPsi } from '../src/lib/analisi/psi.ts';
import { scaricaPagina, urlRipiego } from '../src/lib/analisi/scarica.ts';
import { PAROLA_SEMAFORO, TESTI, TITOLI_AREA } from '../src/lib/analisi/testi.ts';
import { bannerPresente, linkPrivacy, trovaTraccianti } from '../src/lib/analisi/traccianti.ts';
import { ErroreAnalisi, ipPubblico, normalizzaUrl, risolviPubblico } from '../src/lib/analisi/url.ts';
import {
  htmlLeggibile,
  valutaGoogle,
  valutaPrivacy,
  valutaSicurezza,
  valutaTelefono,
  valutaVelocita,
} from '../src/lib/analisi/verifiche.ts';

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
  await caso('il limite vale anche dopo la codifica, che allunga fino a 9 volte', () => {
    // 900 caratteri non latini diventano 8100: la chiave non entrerebbe nell'indice.
    for (const input of [
      `https://sito.it/${'中'.repeat(900)}`,
      `https://sito.it/?q=${'中'.repeat(900)}`,
      `sito.it/${'a'.repeat(2040)}`,
    ]) {
      assert.deepEqual(normalizzaUrl(input), { ok: false, motivo: 'formato' });
    }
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

await sezione('SCARICA', async () => {
  const aperti = [];

  /** Un server su 127.0.0.1, da chiudere alla fine con tutte le sue prese. */
  async function ascolta(server) {
    const prese = new Set();
    server.on('connection', (s) => {
      prese.add(s);
      s.on('error', () => {});
      s.on('close', () => prese.delete(s));
    });
    await new Promise((pronto) => server.listen(0, '127.0.0.1', pronto));
    aperti.push(() => {
      for (const s of prese) s.destroy();
      server.close();
    });
    return server.address().port;
  }
  /** Un sito di prova che annota ciò che riceve. */
  async function sito(gestore, certificato) {
    const richieste = [];
    const annota = (req, res) => {
      richieste.push({ url: req.url, intestazioni: req.headers, sni: req.socket.servername });
      gestore(req, res);
    };
    const porta = await ascolta(
      certificato ? https.createServer(certificato, annota) : http.createServer(annota)
    );
    const url = new URL(`${certificato ? 'https' : 'http'}://127.0.0.1:${porta}/`);
    return { porta, richieste, url };
  }
  /**
   * Una porta sola che parla TLS o in chiaro, come un sito vero su 443 e 80.
   * `perTls` e `perHttp` sono porte: `null` tace, `0` chiude subito.
   */
  const bivio = (perTls, perHttp) =>
    ascolta(
      net.createServer((presa) => {
        presa.once('data', (dati) => {
          const porta = dati[0] === 0x16 ? perTls : perHttp; // 0x16 apre un saluto TLS
          if (porta === null) return;
          if (porta === 0) return presa.destroy();
          const dietro = net.connect(porta, '127.0.0.1');
          dietro.on('error', () => presa.destroy());
          presa.on('close', () => dietro.destroy());
          dietro.write(dati);
          presa.pipe(dietro).pipe(presa);
        });
      })
    );
  const lento = (ms) => async () => {
    await new Promise((pronto) => setTimeout(pronto, ms));
    return ['127.0.0.1'];
  };
  const pagina = (testo, intestazioni = {}) => (_req, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', ...intestazioni });
    res.end(testo);
  };
  const rinvia = (dove, stato = 301) => (_req, res) => {
    res.writeHead(stato, { location: dove });
    res.end();
  };
  const scarica = (url, opz = {}) => scaricaPagina(new URL(url), { consentiLoopback: true, ...opz });
  const lancia = (codice) => (e) => {
    assert.ok(e instanceof ErroreAnalisi, `non è un ErroreAnalisi: ${e.stack}`);
    assert.equal(e.codice, codice);
    return true;
  };
  /** Gli indirizzi verso cui si apre una connessione mentre gira `prova`. */
  async function connessioni(prova) {
    const originale = net.Socket.prototype.connect;
    const verso = [];
    net.Socket.prototype.connect = function (...args) {
      const primo = Array.isArray(args[0]) ? args[0][0] : args[0];
      verso.push(primo?.host);
      return originale.apply(this, args);
    };
    try {
      await prova();
    } finally {
      net.Socket.prototype.connect = originale;
    }
    return verso;
  }
  const durata = async (prova) => {
    const inizio = performance.now();
    await prova();
    return performance.now() - inizio;
  };

  const fixture = (nome) => readFileSync(new URL(`./fixtures/analisi/${nome}`, import.meta.url));
  const tls = { key: fixture('SOLO-TEST-chiave.pem'), cert: fixture('SOLO-TEST-certificato.pem') };

  await caso('200 con HTML, intestazioni minuscole, nessun cookie, User-Agent nostro', async () => {
    const s = await sito(pagina('<h1>ciao</h1>', { 'X-Prova': 'Si' }));
    const r = await scarica(s.url);
    assert.equal(r.stato, 200);
    assert.equal(r.html, '<h1>ciao</h1>');
    assert.equal(r.urlFinale, s.url.href);
    assert.equal(r.troncata, false);
    assert.equal(r.https, false);
    assert.equal(r.certificatoValido, null);
    assert.equal(r.intestazioni['x-prova'], 'Si');
    for (const { intestazioni } of s.richieste) {
      assert.equal(intestazioni.cookie, undefined);
      assert.equal(intestazioni.authorization, undefined);
      assert.equal(intestazioni['user-agent'], 'DextLab-Analisi/1.0 (+https://dextlab.it/analisi)');
    }
  });
  await caso('tre redirect relativi si seguono, senza rimandare i cookie', async () => {
    const s = await sito((req, res) => {
      if (req.url === '/') return pagina('radice')(req, res);
      const n = Number(req.url.slice(2));
      if (n === 3) return pagina('fine')(req, res);
      res.writeHead(302, { location: `p${n + 1}`, 'set-cookie': 'a=1' });
      res.end();
    });
    const r = await scarica(new URL('p0', s.url));
    assert.equal(r.html, 'fine');
    assert.equal(r.urlFinale, new URL('p3', s.url).href);
    assert.ok(s.richieste.every((q) => q.intestazioni.cookie === undefined));
  });
  await caso('il quarto redirect è di troppo', async () => {
    const s = await sito((req, res) => rinvia(`/p${Number(req.url.slice(2)) + 1}`)(req, res));
    await assert.rejects(scarica(s.url), lancia('troppi-redirect'));
  });
  await caso('redirect ai metadati cloud: rifiutato senza contattarli', async () => {
    const s = await sito(rinvia('http://169.254.169.254/latest/meta-data/'));
    const verso = await connessioni(() => assert.rejects(scarica(s.url), lancia('host-privato')));
    assert.ok(verso.length > 0, 'la spia non ha visto connessioni');
    assert.deepEqual(verso.filter((h) => h !== '127.0.0.1'), []);
  });
  await caso('redirect verso localhost o un altro IP interno', async () => {
    for (const dove of ['http://localhost/', 'http://10.0.0.1/', 'http://127.0.0.2/', 'http://[::1]/']) {
      const s = await sito(rinvia(dove));
      await assert.rejects(scarica(s.url), lancia('host-privato'), dove);
    }
  });
  await caso('redirect verso uno schema o una porta vietati', async () => {
    for (const dove of ['ftp://sito.it/', 'https://sito.it:8443/', 'http://u:p@sito.it/', 'http://']) {
      const s = await sito(rinvia(dove));
      await assert.rejects(scarica(s.url), lancia('irraggiungibile'), dove);
    }
  });
  await caso('senza consentiLoopback 127.0.0.1 non si contatta', async () => {
    const s = await sito(pagina('segreto'));
    const verso = await connessioni(async () => {
      await assert.rejects(scaricaPagina(new URL('http://127.0.0.1/')), lancia('host-privato'));
      await assert.rejects(scaricaPagina(s.url), lancia('irraggiungibile'));
    });
    assert.deepEqual(verso, []);
    assert.equal(s.richieste.length, 0);
  });
  await caso('un nome che risolve a un IP privato: nessuna connessione', async () => {
    for (const ip of ['10.0.0.1', '127.0.0.1', '169.254.169.254']) {
      const verso = await connessioni(() =>
        assert.rejects(
          scaricaPagina(new URL('https://interno.test/'), { risolvi: async () => [ip] }),
          lancia('host-privato')
        )
      );
      assert.deepEqual(verso, [], ip);
    }
  });
  await caso('un nome che non si risolve è irraggiungibile', async () => {
    const giu = async () => {
      throw new Error('ENOTFOUND');
    };
    await assert.rejects(scarica('http://manca.test/', { risolvi: giu }), lancia('irraggiungibile'));
  });
  await caso('3 MB di pagina si tagliano a 2 MB', async () => {
    const s = await sito(pagina('a'.repeat(3_000_000)));
    const r = await scarica(s.url);
    assert.equal(r.troncata, true);
    assert.equal(r.html.length, 2_000_000);
  });
  await caso('gzip, deflate e br si leggono anche se non richiesti', async () => {
    const forme = { gzip: gzipSync, deflate: deflateSync, br: brotliCompressSync };
    for (const [nome, comprimi] of Object.entries(forme)) {
      const s = await sito(pagina(comprimi('compresso'), { 'content-encoding': nome }));
      assert.equal((await scarica(s.url)).html, 'compresso', nome);
      assert.equal(s.richieste[0].intestazioni['accept-encoding'], 'identity');
    }
  });
  await caso('una bomba gzip si ferma al tetto', async () => {
    const bomba = gzipSync(Buffer.alloc(50_000_000, 'a'));
    const s = await sito(pagina(bomba, { 'content-encoding': 'gzip' }));
    const r = await scarica(s.url);
    assert.equal(r.troncata, true);
    assert.equal(r.html.length, 2_000_000);
  });
  await caso('il charset viene dall’intestazione o dal meta', async () => {
    const latino = (t) => Buffer.from(t, 'latin1');
    const a = await sito(pagina(latino('città'), { 'content-type': 'text/html; charset=ISO-8859-1' }));
    assert.equal((await scarica(a.url)).html, 'città');
    const meta = '<meta charset="windows-1252">però';
    const b = await sito(pagina(latino(meta), { 'content-type': 'text/html' }));
    assert.equal((await scarica(b.url)).html, meta);
    const c = await sito(pagina('così', { 'content-type': 'text/html; charset=inventato' }));
    assert.equal((await scarica(c.url)).html, 'così');
  });
  await caso('un’intestazione enorme non passa', async () => {
    const s = await sito(pagina('x', { 'x-enorme': 'a'.repeat(100_000) }));
    await assert.rejects(scarica(s.url), lancia('irraggiungibile'));
  });

  await caso('risposta che non arriva: timeout', async () => {
    const s = await sito(() => {});
    const ms = await durata(() => assert.rejects(scarica(s.url, { timeoutMs: 300 }), lancia('timeout')));
    assert.ok(ms < 4000, `${ms} ms`);
  });
  await caso('un corpo a gocce non supera il tempo totale', async () => {
    const s = await sito((req, res) => {
      res.writeHead(200);
      const goccia = setInterval(() => res.write('a'), 30);
      res.on('close', () => clearInterval(goccia));
    });
    const ms = await durata(() => assert.rejects(scarica(s.url, { timeoutMs: 400 }), lancia('timeout')));
    assert.ok(ms < 4000, `${ms} ms`);
  });
  await caso('anche il DNS sta nel tempo totale', async () => {
    const muto = () => new Promise(() => {});
    await assert.rejects(
      scarica('http://lento.test/', { risolvi: muto, timeoutMs: 300 }),
      lancia('timeout')
    );
  });
  await caso('il tempo totale comprende tutti i redirect', async () => {
    const s = await sito((req, res) => {
      setTimeout(() => rinvia(`/p${Number(req.url.slice(2)) + 1}`)(req, res), 150);
    });
    await assert.rejects(scarica(s.url, { timeoutMs: 350 }), lancia('timeout'));
  });

  await caso('certificato non valido: si segnala e si legge lo stesso', async () => {
    const s = await sito(pagina('dentro'), tls);
    const r = await scarica(`https://prova.test:${s.porta}/`, { risolvi: async () => ['127.0.0.1'] });
    assert.equal(r.https, true);
    assert.equal(r.certificatoValido, false);
    assert.equal(r.html, 'dentro');
    assert.equal(r.urlFinale, `https://prova.test:${s.porta}/`);
    // La connessione va all'IP validato, ma SNI e Host restano il nome.
    assert.equal(s.richieste[0].sni, 'prova.test');
    assert.equal(s.richieste[0].intestazioni.host, `prova.test:${s.porta}`);
  });

  await caso('il ripiego va sulla porta 80, stesso host e percorso', () => {
    const ripieghi = {
      'https://sito.it/a?b=1': 'http://sito.it/a?b=1',
      'https://sito.it:80/a': 'http://sito.it/a',
      'http://sito.it:443/': 'http://sito.it/',
      'https://127.0.0.1:5000/': 'http://127.0.0.1:5000/',
    };
    for (const [da, a] of Object.entries(ripieghi)) assert.equal(urlRipiego(new URL(da)).href, a);
  });
  await caso('sito senza HTTPS: si legge in http', async () => {
    const s = await sito(pagina('solo http'));
    const r = await scarica(`https://127.0.0.1:${s.porta}/menu`);
    assert.equal(r.html, 'solo http');
    assert.equal(r.https, false);
    assert.equal(r.certificatoValido, null);
    assert.equal(r.urlFinale, `http://127.0.0.1:${s.porta}/menu`);
  });
  await caso('HTTPS muto: si ripiega a metà del tempo', async () => {
    const web = await sito(pagina('ripiego'));
    const porta = await bivio(null, web.porta);
    let r;
    const ms = await durata(async () => {
      r = await scarica(`https://127.0.0.1:${porta}/`, { timeoutMs: 2000 });
    });
    assert.equal(r.html, 'ripiego');
    assert.equal(r.https, false);
    assert.ok(ms >= 900, `${ms} ms`);
  });
  await caso('il ripiego riusa gli IP già controllati', async () => {
    const web = await sito(pagina('ripiego'));
    const porta = await bivio(null, web.porta);
    let domande = 0;
    const risolvi = async () => {
      domande++;
      return ['127.0.0.1'];
    };
    const r = await scarica(`https://prova.test:${porta}/`, { risolvi, timeoutMs: 2000 });
    assert.equal(r.https, false);
    // Una per la pagina e una per la prova di httpVersoHttps.
    assert.equal(domande, 2);
  });
  await caso('HTTPS muto e http che non serve la pagina: timeout', async () => {
    const guasto = await sito((_req, res) => {
      res.writeHead(503);
      res.end('manutenzione');
    });
    for (const perHttp of [guasto.porta, 0]) {
      const porta = await bivio(null, perHttp);
      await assert.rejects(
        scarica(`https://127.0.0.1:${porta}/`, { timeoutMs: 1500 }),
        lancia('timeout')
      );
    }
  });
  await caso('HTTPS lento a rispondere non è «senza HTTPS»', async () => {
    const s = await sito((req, res) => setTimeout(() => pagina('lento')(req, res), 1500), tls);
    const r = await scarica(s.url, { timeoutMs: 2500 });
    assert.equal(r.https, true);
    assert.equal(r.html, 'lento');
  });
  await caso('un DNS lento non diventa «senza HTTPS»', async () => {
    const s = await sito(pagina('dentro'), tls);
    const r = await scarica(`https://prova.test:${s.porta}/`, {
      risolvi: lento(2000),
      timeoutMs: 3500,
    });
    assert.equal(r.https, true);
    assert.equal(r.certificatoValido, false);
    assert.equal(r.html, 'dentro');
  });
  await caso('certificato con lo scopo sbagliato: HTTPS c’è, non è valido', async () => {
    const sicuro = await sito(pagina('sicuro'), {
      key: fixture('SOLO-TEST-scopo-errato-chiave.pem'),
      cert: fixture('SOLO-TEST-scopo-errato-certificato.pem'),
    });
    const chiaro = await sito(pagina('chiaro'));
    const porta = await bivio(sicuro.porta, chiaro.porta);
    const r = await scarica(`https://prova.test:${porta}/`, {
      risolvi: async () => ['127.0.0.1'],
    });
    assert.equal(r.https, true);
    assert.equal(r.certificatoValido, false);
    assert.equal(r.html, 'sicuro');
  });
  await caso('http che rimanda a un https rotto: irraggiungibile, senza giri', async () => {
    const s = await sito((req, res) => rinvia(`https://127.0.0.1:${s.porta}/`)(req, res));
    await assert.rejects(scarica(`https://127.0.0.1:${s.porta}/`), lancia('irraggiungibile'));
    // La pagina e la prova di httpVersoHttps, nient'altro.
    assert.ok(s.richieste.length <= 2, `${s.richieste.length} richieste`);
  });
  await caso('porta chiusa: irraggiungibile', async () => {
    const libera = net.createServer();
    await new Promise((pronto) => libera.listen(0, '127.0.0.1', pronto));
    const { port } = libera.address();
    await new Promise((chiuso) => libera.close(chiuso));
    await assert.rejects(scarica(`https://127.0.0.1:${port}/`), lancia('irraggiungibile'));
  });

  await caso('httpVersoHttps vero se la radice in http rimanda a https', async () => {
    for (const stato of [301, 302, 307, 308]) {
      const s = await sito((req, res) =>
        req.url === '/' ? rinvia('https://sito.it/', stato)(req, res) : pagina('x')(req, res)
      );
      assert.equal((await scarica(new URL('p', s.url))).httpVersoHttps, true, `${stato}`);
    }
  });
  await caso('httpVersoHttps falso se resta in http', async () => {
    const s = await sito(pagina('x'));
    assert.equal((await scarica(s.url)).httpVersoHttps, false);
    const t = await sito((req, res) =>
      req.url === '/' ? rinvia('/home')(req, res) : pagina('x')(req, res)
    );
    assert.equal((await scarica(new URL('p', t.url))).httpVersoHttps, false);
    const u = await sito((req, res) =>
      req.url === '/' ? rinvia('https://sito.it/', 303)(req, res) : pagina('x')(req, res)
    );
    assert.equal((await scarica(new URL('p', u.url))).httpVersoHttps, false, '303');
  });
  await caso('httpVersoHttps nullo se la prova non risponde, senza errore', async () => {
    const s = await sito((req, res) => {
      if (req.url !== '/') pagina('x')(req, res);
    });
    let r;
    const ms = await durata(async () => {
      r = await scarica(new URL('p', s.url), { timeoutMs: 2000 });
    });
    assert.equal(r.httpVersoHttps, null);
    assert.ok(ms < 5000, `${ms} ms`);
  });

  await caso('pezzi da un byte non moltiplicano la memoria', async () => {
    const corpo = '1\r\na\r\n'.repeat(600_000);
    const porta = await ascolta(
      net.createServer((presa) => {
        presa.once('data', () => {
          presa.write('HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n');
          presa.write(corpo);
        });
      })
    );
    const occupata = () => {
      const m = process.memoryUsage();
      return m.heapUsed + m.external;
    };
    const prima = occupata();
    let picco = prima;
    const sonda = setInterval(() => (picco = Math.max(picco, occupata())), 5);
    try {
      const r = await scarica(`http://127.0.0.1:${porta}/`, { maxByte: 500_000 });
      picco = Math.max(picco, occupata());
      assert.equal(r.html.length, 500_000);
      assert.equal(r.troncata, true);
    } finally {
      clearInterval(sonda);
    }
    const mb = Math.round((picco - prima) / 2 ** 20);
    console.log(`     memoria: +${mb} MB`);
    assert.ok(mb < 80, `+${mb} MB`);
  });
  for (const nome of ['constructor', '__proto__']) {
    await caso(`Content-Encoding «${nome}» non abbatte il processo`, async () => {
      const s = await sito(pagina('x', { 'content-encoding': nome }));
      assert.equal((await scarica(s.url)).html, 'x');
    });
  }

  for (const chiudi of aperti) chiudi();
});

await sezione('REGOLE', async () => {
  const prodotti = new Set();
  /** Confronta semaforo e codici, e ricorda i codici per il controllo dei testi. */
  const attesa = (voce, semaforo, ...codici) => {
    for (const codice of voce.codici) prodotti.add(codice);
    assert.deepEqual([voce.semaforo, ...voce.codici], [semaforo, ...codici]);
  };
  const VIEWPORT = '<meta name="viewport" content="width=device-width, initial-scale=1">';
  const COMPLETA = `<title>Trattoria</title><meta name="description" content="Cucina di casa">${VIEWPORT}`;
  const LINK = '<a href="/privacy">Privacy</a>';
  const BANNER = '<div>Usiamo i cookie <button>Accetta</button></div>';
  const GTM = 'https://www.googletagmanager.com/gtm.js?id=GTM-PROVA';
  const HIT = 'https://www.google-analytics.com/g/collect?v=2&tid=G-X';
  const psi = (dati = {}) => ({ punteggio: 0.95, lcpMs: 1200, audit: {}, richieste: [], ...dati });
  const fixture = (nome) =>
    JSON.parse(readFileSync(new URL(`fixtures/analisi/${nome}.json`, import.meta.url), 'utf8'));
  const pagina = (dati = {}) => ({
    urlFinale: 'https://trattoria-prova.example/',
    stato: 200,
    https: true,
    certificatoValido: true,
    httpVersoHttps: true,
    intestazioni: { 'strict-transport-security': 'max-age=31536000' },
    html: COMPLETA,
    troncata: false,
    ...dati,
  });

  await caso('velocità: le fasce di Google', () => {
    for (const [punteggio, semaforo, codice] of [
      [0.95, 'verde', 'velocita-buona'],
      [0.9, 'verde', 'velocita-buona'],
      [0.89, 'giallo', 'velocita-media'],
      [0.6, 'giallo', 'velocita-media'],
      [0.5, 'giallo', 'velocita-media'],
      [0.49, 'rosso', 'velocita-lenta'],
      [0.3, 'rosso', 'velocita-lenta'],
    ]) {
      attesa(valutaVelocita(psi({ punteggio })), semaforo, codice);
    }
  });
  await caso('velocità: senza PSI o senza punteggio è nd', () => {
    attesa(valutaVelocita(null), 'nd', 'velocita-non-disponibile');
    attesa(valutaVelocita(psi({ punteggio: null })), 'nd', 'velocita-non-disponibile');
  });
  await caso('velocità: punteggio e secondi stanno nei valori', () => {
    const v = valutaVelocita(psi({ punteggio: 0.57, lcpMs: 4260 }));
    assert.deepEqual(v.valori, { punteggio: '57', lcp: '4,3' });
    assert.deepEqual(valutaVelocita(psi({ lcpMs: null })).valori, { punteggio: '95' });
  });

  await caso('telefono: viewport presente, in qualsiasi grafia', () => {
    for (const meta of [
      VIEWPORT,
      "<META CONTENT='initial-scale=1; WIDTH = device-width' NAME='Viewport'>",
      '<meta content=width=device-width name=viewport />',
    ]) {
      attesa(valutaTelefono(null, meta), 'verde', 'telefono-ok');
    }
  });
  await caso('telefono: senza viewport è rosso', () => {
    attesa(valutaTelefono(null, '<title>x</title>'), 'rosso', 'telefono-senza-viewport');
    attesa(valutaTelefono(psi(), `<!-- ${VIEWPORT} -->`), 'rosso', 'telefono-senza-viewport');
  });
  await caso('telefono: larghezza fissa è rosso', () => {
    const html = '<meta name="viewport" content="width=1024, initial-scale=1">';
    attesa(valutaTelefono(null, html), 'rosso', 'telefono-larghezza-fissa');
    // L'audit passa con una larghezza qualsiasi: qui non scagiona.
    const dati = psi({ audit: { viewport: 1 } });
    attesa(valutaTelefono(dati, html), 'rosso', 'telefono-larghezza-fissa');
  });
  await caso('telefono: se altri segnali dicono che si adatta, non è rosso', () => {
    const scala = '<meta name="viewport" content="initial-scale=1">';
    attesa(valutaTelefono(null, scala), 'giallo', 'telefono-da-verificare');
    // Da Lighthouse 13 il primo audit non c'è più e resta il secondo.
    for (const id of ['viewport', 'viewport-insight']) {
      const dati = psi({ audit: { [id]: 1 } });
      attesa(valutaTelefono(dati, '<p>x</p>'), 'giallo', 'telefono-da-verificare');
    }
  });
  await caso('telefono: gli audit falliti sono gialli', () => {
    const con = (audit) => valutaTelefono(psi({ audit }), VIEWPORT);
    attesa(con({ viewport: 0 }), 'giallo', 'telefono-adattamento');
    attesa(con({ 'viewport-insight': 0 }), 'giallo', 'telefono-adattamento');
    attesa(con({ 'font-size': 0.4 }), 'giallo', 'telefono-testi-piccoli');
    attesa(con({ 'tap-targets': 0.9 }), 'giallo', 'telefono-pulsanti-vicini');
    attesa(con({ 'tap-targets': 0, 'target-size': 0 }), 'giallo', 'telefono-pulsanti-vicini');
  });
  await caso('telefono: un audit assente o nullo non è un fallimento', () => {
    const dati = psi({ audit: { 'font-size': null, 'target-size': 1 } });
    attesa(valutaTelefono(dati, VIEWPORT), 'verde', 'telefono-ok');
  });
  await caso('telefono: pagina non letta, contano solo gli audit', () => {
    const con = (audit) => valutaTelefono(psi({ audit }), '');
    attesa(valutaTelefono(null, ''), 'nd', 'telefono-non-letto');
    attesa(valutaTelefono(psi(), ' \n'), 'nd', 'telefono-non-letto');
    attesa(con({ 'target-size': 0 }), 'giallo', 'telefono-pulsanti-vicini');
    attesa(con({ viewport: 1 }), 'verde', 'telefono-ok-google');
    attesa(con({ 'viewport-insight': 1 }), 'verde', 'telefono-ok-google');
  });

  const google = (html, intestazioni = {}, dati = null) =>
    valutaGoogle(dati, pagina({ html, intestazioni }));
  await caso('google: titolo e descrizione presenti', () => {
    attesa(google(COMPLETA), 'verde', 'google-ok');
  });
  await caso('google: noindex nei meta, in qualsiasi grafia', () => {
    for (const meta of [
      '<meta name="robots" content="noindex">',
      "<META CONTENT='follow, NoIndex' NAME='ROBOTS'>",
      '<meta content=none name=robots>',
      '<meta name="robots" content="max-snippet: -1, noindex">',
      '<meta name="robots" content="noindex max-snippet:-1">',
      '<meta\n name = "googlebot"\n content = "noindex,nofollow" />',
    ]) {
      attesa(google(COMPLETA + meta), 'rosso', 'google-noindex');
    }
  });
  await caso('google: ciò che somiglia a noindex e non lo è', () => {
    for (const meta of [
      '<meta name="robots" content="index, follow, max-image-preview:large">',
      '<meta name="robots" content="index, follow, max-image-preview: none">',
      '<meta name="robots" content="index follow max-image-preview:none">',
      '<meta name="altrobot" content="noindex">',
      '<!-- <meta name="robots" content="noindex"> -->',
      `<script>var m = '<meta name="robots" content="noindex">';</script>`,
      '<p>Come togliere il noindex</p>',
    ]) {
      attesa(google(COMPLETA + meta), 'verde', 'google-ok');
    }
  });
  await caso('google: x-robots-tag, con e senza il nome del robot', () => {
    for (const valore of [
      'noindex',
      'NOINDEX, nofollow',
      'none',
      'googlebot: noindex',
      'otherbot: nofollow, googlebot: nofollow, noindex',
      'max-snippet: 20, noindex',
    ]) {
      attesa(google(COMPLETA, { 'x-robots-tag': valore }), 'rosso', 'google-noindex');
    }
    for (const valore of [
      'nofollow',
      'otherbot: noindex',
      'otherbot: nofollow, noindex',
      'googlebot: nofollow, otherbot: noindex',
      'googlebot-news: noindex',
    ]) {
      attesa(google(COMPLETA, { 'x-robots-tag': valore }), 'verde', 'google-ok');
    }
  });
  await caso('google: titolo o descrizione mancanti', () => {
    const descrizione = '<meta name="description" content="Cucina di casa">';
    for (const html of ['', '<title> </title>', '<svg><title>Logo</title></svg>']) {
      attesa(google(descrizione + html), 'giallo', 'google-senza-titolo');
    }
    for (const html of ['', '<meta name="description" content=" ">']) {
      attesa(google(`<title>x</title>${html}`), 'giallo', 'google-senza-descrizione');
    }
  });
  await caso('google: gli audit contano, se ci sono', () => {
    const con = (html, esito) =>
      google(html, {}, psi({ audit: { 'document-title': esito, 'meta-description': esito } }));
    attesa(con(COMPLETA, 0), 'giallo', 'google-senza-titolo', 'google-senza-descrizione');
    attesa(con(COMPLETA, null), 'verde', 'google-ok');
    // Li scrive il JavaScript: Google li vede, dire che mancano sarebbe falso.
    attesa(con('<p>x</p>', 1), 'verde', 'google-ok');
  });

  await caso('google: se il test di Google può indicizzarla, il noindex non conta', () => {
    const html = `${COMPLETA}<meta name="robots" content="noindex">`;
    const con = (esito) => google(html, {}, psi({ audit: { 'is-crawlable': esito } }));
    attesa(con(1), 'verde', 'google-ok');
    attesa(con(0), 'rosso', 'google-noindex');
    attesa(con(null), 'rosso', 'google-noindex');
  });
  await caso('google: se la pagina la scrive il JavaScript, titolo e descrizione sono dubbi', () => {
    const html = '<div id="root"></div>';
    attesa(google(html), 'giallo', 'google-da-verificare');
    attesa(google(`<title>x</title>${html}`), 'giallo', 'google-da-verificare');
    attesa(google(COMPLETA + html), 'verde', 'google-ok');
    const falliti = psi({ audit: { 'document-title': 0, 'meta-description': 0 } });
    attesa(
      google(html, {}, falliti),
      'giallo',
      'google-senza-titolo',
      'google-senza-descrizione'
    );
  });
  await caso('il controllo anti-bot che risponde 200 non è la pagina del sito', () => {
    const NOINDEX = '<meta name="robots" content="noindex,nofollow">';
    for (const html of [
      `<html><head>${NOINDEX}<script src="/_Incapsula_Resource?SWJIYLWA=1"></script></head><body><iframe id="main-iframe" src="/_Incapsula_Resource?CWUDNSAI=9&incident_id=1">Request unsuccessful. Incapsula incident ID: 1</iframe></body></html>`,
      `<html><head>${NOINDEX}<script src="/_Incapsula_Resource?SWJIYLWA=1"></script></head><body></body></html>`,
      `<html><head><title>One moment, please...</title>${NOINDEX}</head><body>Please wait while your request is being verified...</body></html>`,
      `<html><head><title>Just a moment...</title>${NOINDEX}</head><body><noscript>Enable JavaScript</noscript></body></html>`,
      `<html><head><title>sito.example</title>${NOINDEX}</head><body><script>window._cf_chl_opt = {};</script></body></html>`,
      '<html><title>You are being redirected...</title><noscript>Javascript is required.</noscript></html>',
      '<html><body><script>var s={},sucuri_cloudproxy_js="";</script></body></html>',
      `<html><head><title>Robot Challenge Screen</title>${NOINDEX}</head></html>`,
      '<html><head><script>window.gokuProps = {};</script></head><body><div id="challenge-container"></div></body></html>',
    ]) {
      const p = pagina({ html });
      assert.equal(htmlLeggibile(p), '', html);
      attesa(valutaGoogle(null, p), 'nd', 'google-non-letto');
    }
    // La protezione c'è, ma la pagina è quella vera.
    for (const aggiunta of [
      '<h1>Trattoria</h1><script src="/_Incapsula_Resource?SWJIYLWA=1"></script>',
      '<script src="/cdn-cgi/challenge-platform/scripts/jsd/main.js"></script>',
      '<p>La pagina «Just a moment...» usa window._cf_chl_opt</p>',
      '<svg><title>Just a moment...</title></svg>',
    ]) {
      const html = COMPLETA + aggiunta;
      assert.equal(htmlLeggibile(pagina({ html })), html);
    }
  });

  await caso('una pagina di errore, vuota o di passaggio non si giudica', () => {
    for (const dati of [
      { stato: 403, html: '<meta name="robots" content="noindex">Accesso negato' },
      { stato: 503 },
      { html: ' \n ' },
      // Il controllo anti-bot di alcuni hosting: risponde 202 e rimanda altrove.
      { stato: 202, html: '<meta http-equiv="refresh" content="0;/.well-known/captcha/?r=%2F">' },
    ]) {
      const p = pagina(dati);
      assert.equal(htmlLeggibile(p), '');
      attesa(valutaGoogle(psi({ audit: { 'document-title': 0 } }), p), 'nd', 'google-non-letto');
      attesa(valutaSicurezza(p), 'verde', 'sicurezza-ok');
    }
    for (const aggiunta of ['', '<meta http-equiv="refresh" content="300; url=/">']) {
      const html = COMPLETA + aggiunta;
      assert.equal(htmlLeggibile(pagina({ html })), html);
    }
  });

  await caso('un documento che non è una pagina web non si giudica', () => {
    const con = (tipo, html = COMPLETA) => pagina({ html, intestazioni: { 'content-type': tipo } });
    for (const tipo of [
      'application/pdf',
      'image/jpeg',
      'text/plain; charset=utf-8',
      'application/json',
      'application/octet-stream',
    ]) {
      const p = con(tipo, '%PDF-1.7 <</Type /Catalog>>');
      assert.equal(htmlLeggibile(p), '', tipo);
      attesa(valutaTelefono(null, htmlLeggibile(p)), 'nd', 'telefono-non-letto');
      attesa(valutaGoogle(null, p), 'nd', 'google-non-letto');
      attesa(valutaPrivacy(null, htmlLeggibile(p)), 'nd', 'privacy-non-letta');
      attesa(valutaSicurezza(p), 'verde', 'sicurezza-ok-connessione');
    }
    for (const tipo of ['text/html', ' Text/HTML;charset=utf-8', 'application/xhtml+xml', '']) {
      assert.equal(htmlLeggibile(con(tipo)), COMPLETA, tipo);
    }
  });

  await caso('sicurezza: tutto a posto', () => {
    attesa(valutaSicurezza(pagina()), 'verde', 'sicurezza-ok');
    attesa(valutaSicurezza(pagina({ httpVersoHttps: null })), 'verde', 'sicurezza-ok');
  });
  await caso('sicurezza: senza HTTPS e certificato non valido sono rossi diversi', () => {
    const http = pagina({ https: false, certificatoValido: null, httpVersoHttps: false });
    attesa(valutaSicurezza(http), 'rosso', 'sicurezza-senza-https');
    attesa(valutaSicurezza(pagina({ certificatoValido: false })), 'rosso', 'sicurezza-certificato');
  });
  await caso('sicurezza: senza HSTS o senza rimando è giallo', () => {
    for (const intestazioni of [{}, { 'strict-transport-security': 'max-age=0' }]) {
      attesa(valutaSicurezza(pagina({ intestazioni })), 'giallo', 'sicurezza-senza-hsts');
    }
    attesa(valutaSicurezza(pagina({ httpVersoHttps: false })), 'giallo', 'sicurezza-http-aperto');
  });
  await caso('sicurezza: su una pagina di errore la mancanza di HSTS non dice niente', () => {
    for (const dati of [
      { stato: 403 },
      { stato: 500 },
      { html: '<title>Just a moment...</title>' },
    ]) {
      const p = pagina({ intestazioni: {}, ...dati });
      attesa(valutaSicurezza(p), 'verde', 'sicurezza-ok-connessione');
      attesa(valutaSicurezza({ ...p, httpVersoHttps: false }), 'giallo', 'sicurezza-http-aperto');
    }
  });

  const GA = 'Google Tag Manager, Google Analytics';
  for (const [nome, semaforo, codice, tracciatori] of [
    ['privacy-meta-pixel', 'rosso', 'privacy-meta-pixel', 'Meta Pixel'],
    ['privacy-ga-senza-consenso', 'rosso', 'privacy-ga-senza-consenso', GA],
    ['privacy-ga-consent-mode', 'giallo', 'privacy-ga-consent-mode', GA],
    ['privacy-gtm-con-banner', 'giallo', 'privacy-tracciatori-da-verificare', 'Google Tag Manager'],
    ['privacy-gtm-senza-banner', 'rosso', 'privacy-tracciatori-senza-banner', 'Google Tag Manager'],
    ['privacy-pulito', 'verde', 'privacy-ok', undefined],
    ['privacy-solo-html', 'giallo', 'privacy-tracciatori-nel-codice', 'Meta Pixel'],
  ]) {
    await caso(`privacy, ${nome}: ${semaforo}`, () => {
      const { richieste, html } = fixture(nome);
      const voce = valutaPrivacy(richieste && psi({ richieste }), html);
      attesa(voce, semaforo, codice);
      assert.equal(voce.valori.tracciatori, tracciatori);
    });
  }
  const privacy = (richieste, html, ...resto) => valutaPrivacy(psi({ richieste }), html, ...resto);
  await caso('privacy: dal solo codice, mai rosso', () => {
    attesa(valutaPrivacy(null, LINK), 'verde', 'privacy-ok-solo-codice');
    const html = `<script async src="${GTM}"></script>`;
    attesa(valutaPrivacy(null, html + LINK), 'giallo', 'privacy-tracciatori-nel-codice');
  });
  await caso('privacy: nessun tracciatore ma nessun link è giallo', () => {
    attesa(privacy(['https://prova.example/'], '<p>x</p>'), 'giallo', 'privacy-link-assente');
  });
  await caso('privacy: solo Google Fonts è giallo', () => {
    attesa(privacy(['https://fonts.gstatic.com/s/a.woff2'], LINK), 'giallo', 'privacy-google-fonts');
    for (const html of [
      '<link rel=stylesheet href="//fonts.googleapis.com/css?family=Lato">',
      '<style>@import url(https://fonts.googleapis.com/css?family=Lato);</style>',
    ]) {
      attesa(valutaPrivacy(null, html + LINK), 'giallo', 'privacy-google-fonts');
    }
  });
  await caso('privacy: pagina non letta, contano solo le prove chiare', () => {
    attesa(valutaPrivacy(null, ''), 'nd', 'privacy-non-letta');
    attesa(privacy([GTM], ' '), 'nd', 'privacy-non-letta');
    const pixel = 'https://connect.facebook.net/it_IT/fbevents.js';
    attesa(privacy([pixel], ''), 'rosso', 'privacy-meta-pixel');
    attesa(privacy([HIT], ''), 'rosso', 'privacy-ga-senza-consenso');
  });
  await caso('privacy: se il banner può esserci sfuggito non è rosso', () => {
    // Con un framework il banner può stare nel suo JavaScript, anche se la pagina
    // arriva già scritta.
    for (const html of [
      '<div id="root"></div><script src="/app.js"></script>',
      '<div id="__next"><h1>Trattoria</h1></div>',
      '<div id=__nuxt><h1>Trattoria</h1></div>',
      '<div data-reactroot=""><h1>Trattoria</h1></div>',
      '<div data-server-rendered="true"><h1>Trattoria</h1></div>',
      '<my-app ng-version="17.0.0"><h1>Trattoria</h1></my-app>',
      '<astro-island uid="1"><h1>Trattoria</h1></astro-island>',
      '<h1>Trattoria</h1><script src="/_next/static/chunks/main-app.js"></script>',
    ]) {
      attesa(privacy([GTM], html + LINK), 'giallo', 'privacy-tracciatori-da-verificare');
    }
    // Arriva da Tag Manager.
    const iubenda = 'https://cdn.iubenda.com/cs/iubenda_cs.js';
    attesa(privacy([GTM, iubenda], LINK), 'giallo', 'privacy-tracciatori-da-verificare');
    // Letta a metà: banner e link stanno spesso in fondo.
    attesa(
      privacy([GTM], '<p>x</p>', true),
      'giallo',
      'privacy-tracciatori-da-verificare',
      'privacy-pagina-lunga'
    );
  });
  await caso('privacy: letta a metà e senza PSI non può essere verde', () => {
    attesa(valutaPrivacy(null, LINK, true), 'giallo', 'privacy-pagina-lunga');
    attesa(valutaPrivacy(null, '<p>x</p>', true), 'giallo', 'privacy-pagina-lunga');
    // Con PSI i servizi contattati si sanno, e il link l'abbiamo trovato.
    attesa(privacy(['https://prova.example/'], LINK, true), 'verde', 'privacy-ok');
  });
  await caso('privacy: la modalità di consenso di Google non copre gli altri servizi', () => {
    attesa(
      privacy([`${HIT}&gcs=G100`, 'https://static.hotjar.com/c/hotjar-1.js'], LINK),
      'giallo',
      'privacy-ga-consent-mode',
      'privacy-tracciatori-da-verificare'
    );
  });
  await caso('privacy: gli invii a Google Analytics', () => {
    const invio = (url) => {
      const t = trovaTraccianti([url], '');
      return [t.gaHitSenzaConsenso, t.gaConsentMode, t.gaConsensoGestito];
    };
    assert.deepEqual(invio(HIT), [true, false, false]);
    assert.deepEqual(invio(`${HIT}&gcs=G111`), [false, true, true]);
    // Basta che `gcd` ci sia, qualunque valore abbia: non è un invio senza parametri.
    for (const gcd of ['13l3l3l3l1', '13p3p3p3p5', '']) {
      assert.deepEqual(invio(`${HIT}&gcd=${gcd}`), [false, true, false], gcd);
    }
    // I parametri sono nel corpo, che qui non si vede: non è una prova.
    assert.deepEqual(invio('https://www.google-analytics.com/collect'), [false, false, false]);
    assert.deepEqual(invio('https://prova.example/g/collect?tid=G-X'), [false, false, false]);
  });
  await caso('privacy: con il solo gcd è giallo, ma senza banner resta rosso', () => {
    const hit = `${HIT}&gcd=13l3l3l3l1`;
    attesa(privacy([hit], BANNER + LINK), 'giallo', 'privacy-ga-consent-mode');
    attesa(privacy([hit], LINK), 'rosso', 'privacy-tracciatori-senza-banner');
    attesa(privacy([hit], ''), 'nd', 'privacy-non-letta');
    attesa(privacy([`${hit}&gcs=G100`], LINK), 'giallo', 'privacy-ga-consent-mode');
  });
  await caso('privacy: il Meta Pixel è solo fbevents.js o /tr', () => {
    const t = (url) => trovaTraccianti([url], '');
    assert.equal(t('https://www.facebook.com/tr/?id=1').metaPixel, true);
    assert.equal(t('https://www.facebook.com/tr?id=1').metaPixel, true);
    for (const url of [
      'https://connect.facebook.net/it_IT/sdk.js',
      'https://www.facebook.com/plugins/page.php?href=x',
      'https://www.facebook.com/trattoria',
    ]) {
      assert.equal(t(url).metaPixel, false, url);
      assert.deepEqual(t(url).altri, ['Facebook'], url);
    }
  });
  await caso('privacy: ogni servizio ha il suo nome, una volta sola', () => {
    const richieste = [
      GTM,
      HIT,
      'https://static.hotjar.com/c/hotjar-1.js',
      'https://www.clarity.ms/tag/x',
      'https://stats.g.doubleclick.net/g/collect',
      'https://snap.licdn.com/li.lms-analytics/insight.min.js',
      'https://analytics.tiktok.com/i18n/pixel/events.js',
      'https://script.hotjar.com/modules.js',
    ];
    assert.deepEqual(trovaTraccianti(richieste, '').altri, [
      'Google Tag Manager',
      'Google Analytics',
      'Hotjar',
      'Microsoft Clarity',
      'Google DoubleClick',
      'LinkedIn Insight Tag',
      'TikTok Pixel',
    ]);
  });
  const niente = (t) => !t.metaPixel && t.altri.length === 0 && !t.googleFonts;
  await caso('privacy: un indirizzo che nomina un tracciatore non è un tracciatore', () => {
    for (const url of [
      'https://prova.example/?da=hotjar.com',
      'https://prova.example/www.googletagmanager.com/gtm.js',
      'https://nonhotjar.com/x.js',
      'https://hotjar.com.prova.example/x.js',
      'data:text/plain,hotjar.com',
      'non un indirizzo',
    ]) {
      assert.ok(niente(trovaTraccianti([url], '')), url);
    }
  });
  await caso('privacy: nel codice conta solo ciò che si carica', () => {
    for (const html of [
      '<p>Seguici su Facebook: facebook.com/trattoria, o su hotjar.com</p>',
      '<a href="https://www.facebook.com/trattoria">Facebook</a>',
      `<!-- <script src="${GTM}"></script> -->`,
      `<script type="text/plain" data-cookieconsent="statistics" src="${GTM}"></script>`,
      '<script type="application/ld+json">{"sameAs":"https://www.facebook.com/tr"}</script>',
      '<script>var pagina = "https://www.facebook.com/trattoria";</script>',
      '<link rel="dns-prefetch" href="//www.googletagmanager.com">',
      '<img src="/foto.jpg?da=hotjar.com">',
    ]) {
      assert.ok(niente(trovaTraccianti([], html)), html);
    }
  });
  await caso('privacy: i modi in cui un tracciatore sta nel codice', () => {
    for (const [html, nome] of [
      [`<SCRIPT SRC='${GTM}'></SCRIPT>`, 'Google Tag Manager'],
      ['<iframe src=//www.facebook.com/plugins/page.php?x=1></iframe>', 'Facebook'],
      ['<script>a.src="https:\\/\\/static.hotjar.com\\/c\\/hotjar-"+id</script>', 'Hotjar'],
      [`<script>g.src = 'http://www' + '.google-analytics.com/ga.js';</script>`, 'Google Analytics'],
    ]) {
      const t = trovaTraccianti([], html);
      assert.deepEqual(t.altri, [nome], html);
      assert.equal(t.soloHtml, true);
    }
    const pixel = '<img src="https://www.facebook.com/tr?id=1&amp;noscript=1">';
    assert.equal(trovaTraccianti([], pixel).metaPixel, true);
  });
  await caso('privacy: nel codice ma non contattato, aspetta il consenso', () => {
    const t = trovaTraccianti(['https://prova.example/'], `<script src="${GTM}"></script>`);
    assert.ok(niente(t));
    assert.equal(t.soloHtml, false);
  });

  await caso('banner: nel codice o fra le richieste', () => {
    for (const html of [
      BANNER,
      '<script src="https://consent.cookiebot.com/uc.js"></script>',
      '<div class="cmplz-cookiebanner"></div>',
      '<script src="/js/cookiechoices.js"></script>',
      `<script>gtag('consent', 'default', {});</script>`,
      `cookie${' '.repeat(280)}rifiuta`,
      '<p>Questo sito utilizza cookie. <button>OK</button></p>',
      '<p>Questo sito fa uso di cookie. <button>Ho capito</button></p>',
      '<p>Navigando acconsenti all’uso dei cookie</p>',
      '<p>Cookie <button>Consenti tutti</button> <button>Nega</button></p>',
      '<p>Cookie <button>Nega</button></p>',
      '<p>Cookie <button>Personalizza</button> <button>Continua senza</button></p>',
      '<p>Cookie <button>Continua senza</button></p>',
      '<p>We use cookies <button>Allow all</button> <button>Decline</button></p>',
      '<p>Cookies <button>Decline</button></p>',
      '<p>Cookies <button>I agree</button></p>',
      '<script src="https://app.legalblink.it/api/scripts/lb_cs.js"></script>',
      '<script src="https://cdn.nibirumail.com/docs/scripts/nibirumail.cookie.min.js"></script>',
      '<script src="/wp-content/plugins/gdpr-tools/main.js"></script>',
    ]) {
      assert.equal(bannerPresente(html), true, html);
    }
    for (const url of [
      'https://consent.cookiebot.eu/uc.js',
      'https://cdn-cookieyes.com/client_data/x/script.js',
      'https://cdn.cookielaw.org/scripttemplates/otSDKStub.js',
      'https://app.usercentrics.eu/browser-ui/latest/loader.js',
      'https://sdk.privacy-center.org/x/loader.js',
      'https://cmp.prova.example/a.js',
      'https://prova.example/js/cookie-banner.min.js',
      'https://prova.example/js/gdpr.js',
      'https://prova.example/js/cookie_consent.js',
      'https://assets.avacy-cdn.com/config/x.js',
      'https://cdn.trustcommander.net/privacy/1/x.js',
      'https://cdn.privacy-mgmt.com/unified/wrapperMessagingWithoutDetection.js',
    ]) {
      assert.equal(bannerPresente('<p>x</p>', [url]), true, url);
    }
  });
  await caso('banner: ciò che non lo è', () => {
    for (const html of [
      '<p>Ricetta dei cookie al burro</p>',
      `cookie${' '.repeat(320)}accetta`,
      '<!-- <script src="iubenda_cs.js"></script> -->',
      '<footer><a href="/privacy-policy">Privacy policy</a> <a href="/cookie-policy.html">Cookie policy</a> <a href="/gdpr">GDPR</a> © Trattoria Prova</footer>',
    ]) {
      assert.equal(bannerPresente(html), false, html);
    }
    for (const url of [
      // Una libreria generica, che ogni negozio WooCommerce carica.
      'https://prova.example/js/js.cookie.min.js',
      'https://prova.example/?da=cookiebot.com',
      'https://www.consulenza-gdpr.example/stile.css',
    ]) {
      assert.equal(bannerPresente('<p>x</p>', [url]), false, url);
    }
  });
  await caso('commenti: dove si chiudono per un browser', () => {
    for (const html of [
      `<!-- x --!>${LINK}`,
      `<!-->${LINK}`,
      `<!--->${LINK}`,
      `<!-- x -->${LINK}`,
    ]) {
      assert.equal(linkPrivacy(html), true, html);
    }
    for (const html of [`<!--!>${LINK}`, `<!-- x ->${LINK}`, `<!-- x --!${LINK}-->`]) {
      assert.equal(linkPrivacy(html), false, html);
    }
  });
  await caso('link alla privacy: nel testo o nell’indirizzo di un link', () => {
    for (const html of [
      LINK,
      '<A HREF=/note.html><span>Informativa sulla PRIVACY</span></A>',
      '<a href="https://www.iubenda.com/privacy-policy/1">Leggi</a>',
      '<a href="https://sites.google.com/view/trattoria/privacy">Leggi</a>',
      '<a href="/trattamento.pdf">Trattamento dei dati personali</a>',
    ]) {
      assert.equal(linkPrivacy(html), true, html);
    }
    for (const html of [
      '<p>Rispettiamo la tua privacy</p><a href="/">Home</a>',
      `<!-- ${LINK} -->`,
      // La nota di reCAPTCHA: è l'informativa di Google, non del sito.
      '<a href="https://policies.google.com/privacy">Privacy Policy</a>',
    ]) {
      assert.equal(linkPrivacy(html), false, html);
    }
  });

  // L'HTML lo scrive uno sconosciuto: nessuna di queste pagine deve tenere fermo
  // il server.
  const riempi = (pezzo) => pezzo.repeat(Math.ceil(2_000_000 / pezzo.length));
  for (const pezzo of [
    ' ', '.', 'a.', '<', '<!--', '<!-->', '--!', 'ok cookie ', 'gdpr', 'allow ', '<a', '<a href=', '<a href=x>', '<a "', "<a b='", '</a',
    '<script', '<script>', '<style></style', '<title>', '<svg>', '<div id=root>', 'cookie',
    'cookie ', 'cookie-', '/cookie', "consent' ", 'google-analytics.com', 'facebook.com/',
  ]) {
    await caso(`2 MB di ${JSON.stringify(pezzo)} si leggono in fretta`, () => {
      for (const html of [riempi(pezzo), `<script>${riempi(pezzo)}</script>`]) {
        const p = pagina({ html });
        const inizio = performance.now();
        htmlLeggibile(p);
        valutaTelefono(null, html);
        valutaGoogle(null, p);
        valutaPrivacy(null, html);
        valutaPrivacy(psi({ richieste: [GTM] }), html);
        const ms = Math.round(performance.now() - inizio);
        assert.ok(ms < 1500, `${ms} ms`);
      }
    });
  }
  await caso('un attributo da 2 MB si legge in fretta', () => {
    for (const pezzo of ['width', 'width ', 'width= ', 'initial-scale ', ' ', ',', 'a:', '0', 'max-', 'max-snippet: ']) {
      const valore = riempi(pezzo);
      const inizio = performance.now();
      valutaTelefono(null, `<meta name=viewport content="${valore}">`);
      google(`<meta name=robots content="${valore}">`, { 'x-robots-tag': valore });
      htmlLeggibile(pagina({ html: `<meta http-equiv=refresh content="0${valore}">` }));
      const ms = Math.round(performance.now() - inizio);
      assert.ok(ms < 1500, `${JSON.stringify(pezzo)}: ${ms} ms`);
    }
  });

  await caso('ogni codice prodotto ha un testo, e nessun testo è di troppo', () => {
    assert.deepEqual(Object.keys(TESTI).sort(), [...prodotti].sort());
    assert.equal(Object.keys(TITOLI_AREA).length, 5);
    assert.equal(Object.keys(PAROLA_SEMAFORO).length, 4);
  });
  // Senza, chi legge in inglese troverebbe una frase italiana in mezzo al referto.
  await caso('testi: ognuno ha la sua voce inglese in i18n.js', () => {
    const dizionario = readFileSync(new URL('../public/js/i18n.js', import.meta.url), 'utf8');
    const tutti = [
      ...Object.values(TITOLI_AREA),
      ...Object.values(PAROLA_SEMAFORO),
      ...Object.values(TESTI).flatMap(({ frase, rischio }) => (rischio ? [frase, rischio] : [frase])),
    ];
    const scoperti = tutti.filter((testo) => !dizionario.includes(`'${testo}': '`));
    assert.deepEqual(scoperti, []);
  });
  await caso('testi: frasi intere, senza verdetti né cifre', () => {
    for (const [codice, { frase, rischio = '.' }] of Object.entries(TESTI)) {
      for (const testo of [frase, rischio]) {
        assert.match(testo, /\.$/, codice);
        assert.doesNotMatch(testo, /a norma|sanzion|\bmult[ae]\b|illegal|€|\d/i, codice);
      }
    }
  });
});

await sezione('PSI', async () => {
  const fixture = JSON.parse(
    readFileSync(new URL('fixtures/analisi/psi-lighthouse.json', import.meta.url), 'utf8')
  );
  const con = (audits, altro = {}) => ({
    categories: { performance: { score: 0.5 } },
    audits,
    ...altro,
  });

  await caso('estrae punteggio, LCP, richieste e audit', () => {
    const dati = estraiPsi(fixture);
    assert.equal(dati.punteggio, fixture.categories.performance.score);
    assert.equal(dati.lcpMs, fixture.audits['largest-contentful-paint'].numericValue);
    assert.deepEqual(
      dati.richieste,
      fixture.audits['network-requests'].details.items.map((i) => i.url)
    );
    assert.equal(dati.audit.viewport, 1);
    assert.equal(dati.audit['meta-description'], 0);
    assert.equal(dati.audit['target-size'], 0);
  });
  await caso('un audit assente resta assente, uno senza verdetto resta null', () => {
    assert.equal('tap-targets' in estraiPsi(fixture).audit, false);
    assert.equal(estraiPsi(fixture).audit['font-size'], null);
    const { audit } = estraiPsi(
      con({
        a: { score: 0, scoreDisplayMode: 'notApplicable' },
        b: { score: 1, scoreDisplayMode: 'manual' },
        c: { score: 0, scoreDisplayMode: 'informative' },
        d: { score: 0, scoreDisplayMode: 'error' },
        e: { score: '0' },
        f: null,
      })
    );
    assert.deepEqual(audit, { a: null, b: null, c: null, d: null, e: null, f: null });
  });
  await caso('senza un punteggio di velocità valido è null', () => {
    for (const risposta of [
      {},
      null,
      undefined,
      'testo',
      [],
      { categories: { performance: { score: null } }, audits: {} },
      { categories: { performance: { score: '0.9' } }, audits: {} },
      { categories: { performance: { score: 90 } }, audits: {} },
      con({}, { runtimeError: { code: 'NO_FCP' } }),
    ]) {
      assert.equal(estraiPsi(risposta), null, JSON.stringify(risposta));
    }
    assert.notEqual(estraiPsi(con({}, { runtimeError: { code: 'NO_ERROR' } })), null);
  });
  await caso('forme inattese non rompono niente', () => {
    for (const audits of [
      undefined,
      null,
      'x',
      { 'largest-contentful-paint': { numericValue: 'x' }, 'network-requests': null },
      { 'network-requests': { details: { items: 'x' } } },
    ]) {
      const dati = estraiPsi(con(audits));
      assert.equal(dati.lcpMs, null);
      assert.deepEqual(dati.richieste, []);
    }
  });
  await caso('richieste: solo http e https, con un tetto', () => {
    const richieste = (urls) =>
      estraiPsi(con({ 'network-requests': { details: { items: urls.map((url) => ({ url })) } } }))
        .richieste;
    assert.deepEqual(
      richieste(['data:image/png;base64,AAAA', 'blob:https://a.example/1', 7, null, 'HTTPS://a.example/']),
      ['HTTPS://a.example/']
    );
    assert.equal(richieste(Array(3000).fill('https://a.example/')).length, 2000);
    assert.equal(richieste([`https://a.example/${'x'.repeat(9000)}`])[0].length, 8192);
    // I parametri di consenso stanno in fondo a indirizzi lunghi: non vanno tagliati.
    const hit = `https://a.example/g/collect?dl=${'x'.repeat(4000)}&gcs=G100`;
    assert.equal(richieste([hit])[0], hit);
  });
  await caso('ciò che esce da estraiPsi è ciò che le regole leggono', () => {
    const psi = estraiPsi(fixture);
    const html =
      '<title>Trattoria</title><meta name="viewport" content="width=device-width">' +
      '<a href="/privacy">Privacy</a>';
    const pagina = { stato: 200, https: true, html, intestazioni: {} };
    assert.deepEqual(
      [
        valutaVelocita(psi),
        valutaTelefono(psi, html),
        valutaGoogle(psi, pagina),
        valutaSicurezza(pagina),
        valutaPrivacy(psi, html),
      ].map((v) => [v.semaforo, ...v.codici]),
      [
        ['giallo', 'velocita-media'],
        ['giallo', 'telefono-pulsanti-vicini'],
        ['giallo', 'google-senza-descrizione'],
        ['giallo', 'sicurezza-senza-hsts'],
        ['giallo', 'privacy-ga-consent-mode'],
      ]
    );
  });

  // Il finto Google è un server locale: così scadenza e corpo si provano con il
  // `fetch` vero, senza uscire in rete.
  let rispondi;
  const server = http.createServer((req, res) => rispondi(req, res));
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const chiamati = [];
  const finto = (indirizzo, opzioni) => {
    chiamati.push(new URL(indirizzo));
    return fetch(`http://127.0.0.1:${server.address().port}/`, opzioni);
  };
  const CHIAVE = 'chiave-segreta-di-prova';
  const SITO = 'https://trattoria-prova.example/menu?tavolo=7';

  /** La chiamata e ciò che ha scritto nel log. */
  async function chiama(timeoutMs = 5000, chiave = CHIAVE, scarica = finto) {
    const log = [];
    const vero = console.warn;
    console.warn = (...parti) => log.push(parti.join(' '));
    try {
      return { dati: await chiamaPsi(SITO, chiave, timeoutMs, scarica), log };
    } finally {
      console.warn = vero;
    }
  }
  /** `null`, una sola riga di log con il motivo, e niente chiave né indirizzo. */
  async function fallisce(motivo, ...argomenti) {
    const { dati, log } = await chiama(...argomenti);
    assert.equal(dati, null);
    assert.deepEqual(log, [`[psi] analisi non riuscita: ${motivo}`]);
  }

  await caso('chiede a Google la pagina da telefono con le quattro categorie', async () => {
    rispondi = (_, res) => res.end(JSON.stringify({ lighthouseResult: fixture }));
    chiamati.length = 0;
    const { dati, log } = await chiama();
    assert.deepEqual(dati, estraiPsi(fixture));
    assert.deepEqual(log, []);
    const [u] = chiamati;
    assert.equal(
      u.origin + u.pathname,
      'https://www.googleapis.com/pagespeedonline/v5/runPagespeed'
    );
    assert.equal(u.searchParams.get('url'), SITO);
    assert.equal(u.searchParams.get('strategy'), 'mobile');
    assert.equal(u.searchParams.get('key'), CHIAVE);
    assert.deepEqual(u.searchParams.getAll('category'), [
      'performance',
      'accessibility',
      'seo',
      'best-practices',
    ]);
  });
  await caso('senza chiave non chiama nessuno', async () => {
    chiamati.length = 0;
    assert.deepEqual(await chiama(5000, ''), { dati: null, log: [] });
    assert.equal(chiamati.length, 0);
  });
  await caso('quota esaurita o errore di Google: null', async () => {
    for (const stato of [429, 500]) {
      rispondi = (_, res) => res.writeHead(stato).end(`chiave ${CHIAVE}`);
      await fallisce(`http ${stato}`);
    }
  });
  await caso('risposta che non è il referto: null', async () => {
    for (const corpo of ['<html>', 'null', '{}']) {
      rispondi = (_, res) => res.end(corpo);
      await fallisce('risposta non valida');
    }
  });
  await caso('la scadenza vale anche mentre arriva il corpo', async () => {
    for (const parziale of [false, true]) {
      rispondi = (_, res) => parziale && res.writeHead(200).write('{"lighthouse');
      const inizio = performance.now();
      await fallisce('timeout', 200);
      assert.ok(performance.now() - inizio < 3000);
      server.closeAllConnections();
    }
  });
  await caso("l'errore di rete non porta la chiave nel log", async () => {
    await fallisce('rete', 5000, CHIAVE, async (indirizzo) => {
      throw new TypeError(`fetch failed: ${indirizzo}`);
    });
  });

  server.closeAllConnections();
  server.close();
});

await sezione('Archivio', async () => {
  await caso("l'id è di 22 caratteri, valido e ogni volta diverso", () => {
    assert.equal(nuovoId().length, 22);
    assert.equal(idValido(nuovoId()), true);
    assert.notEqual(nuovoId(), nuovoId());
  });
  await caso('un id di forma sbagliata non è valido', () => {
    const buono = 'A'.repeat(22);
    for (const id of ['abc', '', `${buono}A`, buono.slice(1), `${buono.slice(1)}=`, `${buono}\n`]) {
      assert.equal(idValido(id), false, JSON.stringify(id));
    }
  });
});

await sezione('Esecuzione', async () => {
  const pagina = {
    urlFinale: 'https://www.sito.example/it/',
    stato: 200,
    https: true,
    certificatoValido: true,
    httpVersoHttps: true,
    intestazioni: {},
    html: '<html><head><title>Sito</title></head><body><p>ciao</p></body></html>',
    troncata: false,
  };
  const dati = { punteggio: 0.95, lcpMs: 1200, audit: {}, richieste: [] };
  const chiesto = new URL('http://www.sito.example/');

  /** `eseguiAnalisi` senza rete: registra in che ordine chiama e con che cosa. */
  async function esegui({ usaPsi = true, chiave = 'k', psi = dati, scarica } = {}) {
    const passi = [];
    const esito = await eseguiAnalisi(
      chiesto,
      { usaPsi },
      {
        chiave: () => chiave,
        scarica:
          scarica ??
          (async (url) => {
            passi.push(['scarica', url.href]);
            return pagina;
          }),
        psi: async (url, k, timeout) => {
          passi.push(['psi', url, k, timeout]);
          return psi;
        },
      }
    );
    return { ...esito, passi };
  }

  await caso("prima la pagina, poi PSI sull'indirizzo che ha risposto davvero", async () => {
    const { referto, psiUsato, passi } = await esegui();
    assert.deepEqual(
      passi.map((p) => p.slice(0, 3)),
      [
        ['scarica', chiesto.href],
        ['psi', pagina.urlFinale, 'k'],
      ]
    );
    assert.equal(passi[1][3], 45000);
    assert.equal(psiUsato, true);
    assert.equal(referto.psi, true);
    assert.equal(referto.url, pagina.urlFinale);
    assert.equal(referto.host, 'sito.example');
    assert.equal(new Date(referto.creatoIl).toISOString(), referto.creatoIl);
    assert.deepEqual(
      referto.voci.map((v) => v.area),
      ['velocita', 'telefono', 'google', 'sicurezza', 'privacy']
    );
  });
  await caso('il tempo di PSI si accorcia se la pagina è stata lenta', async () => {
    const vero = Date.now;
    let ora = vero();
    Date.now = () => ora;
    try {
      const passi = [];
      await eseguiAnalisi(
        chiesto,
        { usaPsi: true },
        {
          chiave: () => 'k',
          scarica: async () => ((ora += 12_000), pagina),
          psi: async (...argomenti) => (passi.push(argomenti[2]), null),
        }
      );
      assert.deepEqual(passi, [38_000]);
    } finally {
      Date.now = vero;
    }
  });
  await caso('PSI senza risposta: chiamata contata, referto senza velocità', async () => {
    const { referto, psiUsato } = await esegui({ psi: null });
    assert.equal(psiUsato, true);
    assert.equal(referto.psi, false);
    assert.equal(referto.voci[0].semaforo, 'nd');
  });
  await caso('senza permesso o senza chiave PSI non si chiama', async () => {
    for (const opz of [{ usaPsi: false }, { chiave: '' }]) {
      const { referto, psiUsato, passi } = await esegui(opz);
      assert.equal(passi.length, 1);
      assert.equal(psiUsato, false);
      assert.equal(referto.psi, false);
    }
  });
  await caso("se la pagina non si legge l'errore esce e PSI non parte", async () => {
    let chiamato = false;
    await assert.rejects(
      eseguiAnalisi(
        chiesto,
        { usaPsi: true },
        {
          chiave: () => 'k',
          scarica: async () => {
            throw new ErroreAnalisi('timeout');
          },
          psi: async () => ((chiamato = true), null),
        }
      ),
      { codice: 'timeout' }
    );
    assert.equal(chiamato, false);
  });
  await caso('i posti insieme sono contati, e uno liberato due volte vale uno', () => {
    const presi = Array.from({ length: MAX_INSIEME }, () => occupaPosto());
    assert.ok(presi.every(Boolean));
    assert.equal(occupaPosto(), null);
    presi[0]();
    presi[0]();
    const nuovo = occupaPosto();
    assert.ok(nuovo);
    assert.equal(occupaPosto(), null);
    for (const libera of [nuovo, ...presi]) libera();
    const ancora = Array.from({ length: MAX_INSIEME }, () => occupaPosto());
    assert.ok(ancora.every(Boolean));
    ancora.forEach((libera) => libera());
  });
  await caso('una pagina di errore non si giudica', async () => {
    const { referto } = await esegui({ scarica: async () => ({ ...pagina, stato: 500 }) });
    const semafori = Object.fromEntries(referto.voci.map((v) => [v.area, v.semaforo]));
    assert.equal(semafori.google, 'nd');
    assert.equal(semafori.privacy, 'nd');
  });
});

console.log(`\n[analisi] ${casi} casi, ${errori === 0 ? 'tutti come atteso' : 'CON ERRORI'}.`);
process.exit(process.argv.includes('--verifica') ? errori : 0);
