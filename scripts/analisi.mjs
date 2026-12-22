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
import { scaricaPagina, urlRipiego } from '../src/lib/analisi/scarica.ts';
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

console.log(`\n[analisi] ${casi} casi, ${errori === 0 ? 'tutti come atteso' : 'CON ERRORI'}.`);
process.exit(process.argv.includes('--verifica') ? errori : 0);
