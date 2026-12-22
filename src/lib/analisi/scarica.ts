/**
 * La lettura della pagina del visitatore, dal nostro server.
 *
 * Ogni passo — il primo indirizzo, ogni redirect, la prova in http — passa dalla
 * stessa guardia, e la connessione va all'IP che la guardia ha controllato: il
 * nome non si risolve una seconda volta (DNS rebinding). Non si mandano cookie né
 * credenziali.
 *
 * Il tempo è uno solo per tutto (DNS, connessioni, redirect, corpo, prova in
 * http): un sito che risponde a gocce non deve tenere occupato il server.
 */
import http from 'node:http';
import https from 'node:https';
import { isIP, type LookupFunction } from 'node:net';
import type { Readable, Transform } from 'node:stream';
import type { TLSSocket } from 'node:tls';
import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib';
import { ErroreAnalisi, normalizzaUrl, risolviPubblico } from './url.ts';

export interface PaginaScaricata {
  urlFinale: string;
  stato: number;
  https: boolean;
  certificatoValido: boolean | null;
  httpVersoHttps: boolean | null;
  intestazioni: Record<string, string>;
  html: string;
  troncata: boolean;
}

interface Opzioni {
  risolvi?: (h: string) => Promise<string[]>;
  /**
   * SOLO per il banco di prova: lascia passare 127.0.0.1, su qualsiasi porta.
   * Il codice dell'applicazione non deve impostarlo mai, perché apre ai
   * visitatori i servizi interni del server.
   */
  consentiLoopback?: boolean;
  timeoutMs?: number;
  maxByte?: number;
}

const AGENTE = 'DextLab-Analisi/1.0 (+https://dextlab.it/analisi)';
const MAX_REDIRECT = 3;
const REDIRECT = [301, 302, 303, 307, 308];

// Chiediamo «identity», ma c'è chi comprime lo stesso. Una Map, perché la chiave
// la sceglie il server remoto: in un oggetto «constructor» troverebbe qualcosa.
const DECOMPRESSORI = new Map<string, () => Transform>([
  ['gzip', createGunzip],
  ['x-gzip', createGunzip],
  ['deflate', createInflate],
  ['br', createBrotliDecompress],
]);

/** Lo stesso indirizzo in http sulla porta 80. */
export function urlRipiego(url: URL): URL {
  const nuovo = new URL(url);
  // Cambiando schema, una porta 80 scritta per esteso sparisce da sola. Le porte
  // diverse da 80 e 443 le ammette solo il banco di prova, e lì restano.
  nuovo.protocol = 'http:';
  if (nuovo.port === '443') nuovo.port = '';
  return nuovo;
}

/** L'indirizzo ripulito e gli IP a cui è lecito collegarsi. */
async function controlla(url: URL, { risolvi, consentiLoopback }: Opzioni) {
  if (consentiLoopback && /^https?:$/.test(url.protocol) && !url.username && !url.password) {
    const indirizzi =
      url.hostname === '127.0.0.1'
        ? [url.hostname]
        : isIP(url.hostname)
          ? []
          : ((await risolvi?.(url.hostname)) ?? []);
    if (indirizzi.length > 0 && indirizzi.every((ip) => ip === '127.0.0.1')) {
      return { url, indirizzi };
    }
  }
  const esito = normalizzaUrl(url.href);
  if (!esito.ok) {
    throw new ErroreAnalisi(esito.motivo === 'host-locale' ? 'host-privato' : 'irraggiungibile');
  }
  return { url: esito.url, indirizzi: await risolviPubblico(esito.url.hostname, risolvi) };
}

/** Il `lookup` che risponde solo con gli indirizzi già controllati. */
function fissa(indirizzi: string[]): LookupFunction {
  const voci = indirizzi.map((address) => ({ address, family: isIP(address) }));
  return (_host, opzioni, fatto) => {
    if (opzioni.all) fatto(null, voci);
    else fatto(null, voci[0].address, voci[0].family);
  };
}

interface Richiesta {
  segnale: AbortSignal;
  verifica: boolean;
  /** Entro quanto va chiusa la stretta di mano TLS. */
  attesaStretta?: number;
  stretta?: () => void;
  /** Senza, il corpo non si legge. */
  maxByte?: number;
}

interface Risposta {
  stato: number;
  intestazioni: Record<string, string>;
  corpo: Buffer;
  troncata: boolean;
}

function chiedi(url: URL, indirizzi: string[], opz: Richiesta): Promise<Risposta> {
  return new Promise((risolto, fallito) => {
    if (opz.segnale.aborted) return fallito(new ErroreAnalisi('timeout'));
    const richiesta = (url.protocol === 'https:' ? https : http).request(url, {
      // Niente riuso: una sessione TLS ripresa salterebbe il controllo del certificato.
      agent: false,
      lookup: fissa(indirizzi),
      rejectUnauthorized: opz.verifica,
      headers: {
        'user-agent': AGENTE,
        accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        'accept-encoding': 'identity',
      },
    });
    let presa: TLSSocket | undefined;
    let flusso: Readable | undefined;
    let orologio: NodeJS.Timeout | undefined;

    const chiudi = () => {
      clearTimeout(orologio);
      opz.segnale.removeEventListener('abort', scaduto);
      flusso?.destroy();
      richiesta.destroy();
    };
    const errore = (e: Error) => {
      fallito(e);
      chiudi();
    };
    const scaduto = () => errore(new ErroreAnalisi('timeout'));

    opz.segnale.addEventListener('abort', scaduto);
    if (opz.attesaStretta !== undefined) orologio = setTimeout(scaduto, opz.attesaStretta);
    richiesta.on('socket', (s) => {
      presa = s as TLSSocket;
      presa.once('secureConnect', () => {
        clearTimeout(orologio);
        opz.stretta?.();
      });
    });
    // Node valorizza `authorizationError` quando la verifica fallisce, qualunque
    // sia il motivo: elencare i codici ne lascerebbe fuori, e quei siti
    // risulterebbero «senza HTTPS».
    richiesta.on('error', (e) =>
      errore(opz.verifica && presa?.authorizationError ? new ErroreAnalisi('certificato') : e)
    );
    const leggi = (res: http.IncomingMessage) => {
      const stato = res.statusCode ?? 0;
      const intestazioni = Object.fromEntries(
        Object.entries(res.headers).map(([k, v]) => [k, Array.isArray(v) ? v.join(', ') : (v ?? '')])
      );
      const max = opz.maxByte ?? 0;
      // Un buffer solo, che raddoppia: tenere ogni pezzo costa centinaia di MB
      // se il server li manda da un byte.
      let tampone = Buffer.alloc(Math.min(65_536, max));
      let letti = 0;
      const consegna = (troncata: boolean) => {
        const corpo = Buffer.from(tampone.subarray(0, letti));
        risolto({ stato, intestazioni, corpo, troncata });
        chiudi();
      };

      if (opz.maxByte === undefined || (REDIRECT.includes(stato) && intestazioni.location)) {
        return consegna(false);
      }

      // Il tetto vale sui byte decompressi, altrimenti pochi KB riempiono la memoria.
      const apri = DECOMPRESSORI.get(intestazioni['content-encoding']?.trim().toLowerCase());
      flusso = apri ? res.pipe(apri()) : res;
      // `pipe` non propaga gli errori della sorgente.
      res.on('error', errore);
      if (flusso !== res) flusso.on('error', errore);
      flusso.on('data', (pezzo: Buffer) => {
        const presi = Math.min(pezzo.length, max - letti);
        if (letti + presi > tampone.length) {
          const grande = Buffer.alloc(Math.min(max, Math.max(tampone.length * 2, letti + presi)));
          tampone.copy(grande, 0, 0, letti);
          tampone = grande;
        }
        pezzo.copy(tampone, letti, 0, presi);
        letti += presi;
        if (presi < pezzo.length) consegna(true);
      });
      flusso.on('end', () => consegna(false));
    };
    // Qui dentro arriva ciò che scrive il server remoto: un'eccezione lanciata in
    // un gestore di eventi abbatterebbe il processo.
    richiesta.on('response', (res) => {
      try {
        leggi(res);
      } catch (e) {
        errore(e as Error);
      }
    });
    richiesta.end();
  });
}

/** UTF-8, salvo che l'intestazione o il `<meta>` dicano altro. */
function decodifica(corpo: Buffer, tipo = '') {
  const charset =
    /charset\s*=\s*["']?([\w-]+)/i.exec(tipo)?.[1] ??
    /<meta[^>]+charset\s*=\s*["']?([\w-]+)/i.exec(corpo.toString('latin1', 0, 4096))?.[1];
  let lettore: TextDecoder;
  try {
    lettore = new TextDecoder(charset ?? 'utf-8');
  } catch {
    lettore = new TextDecoder();
  }
  return lettore.decode(corpo);
}

/** Scarica la pagina seguendo i redirect a mano, rivalidando ogni passo. */
async function segui(
  partenza: URL,
  opz: Opzioni,
  segnale: AbortSignal,
  entro: <T>(p: Promise<T>) => Promise<T>,
  maxByte: number,
  scadenza: number
): Promise<Omit<PaginaScaricata, 'httpVersoHttps'>> {
  let prossimo = partenza;
  let salti = 0;
  let certificatoRotto = false;
  /** Gli IP già controllati dello stesso host, per non rifare il DNS. */
  let noto: Awaited<ReturnType<typeof controlla>> | undefined;
  /** HTTPS non ha risposto in tempo, e niente prova che manchi. */
  let muto = false;

  for (;;) {
    const { url, indirizzi } = noto ?? (await entro(controlla(prossimo, opz)));
    noto = undefined;
    // Un indirizzo scritto senza schema diventa https: se il primo tentativo non
    // arriva nemmeno a parlare TLS si prova in http, perché il referto deve dire
    // «manca HTTPS» e non «sito irraggiungibile». Ogni tentativo ha metà del tempo
    // rimasto quando parte: un DNS lento non deve mangiarselo.
    const primo = salti === 0 && url.protocol === 'https:';
    let stretta = false;
    const prova = (verifica: boolean) =>
      chiedi(url, indirizzi, {
        segnale,
        verifica,
        maxByte,
        attesaStretta: primo ? Math.max(0, scadenza - Date.now()) / 2 : undefined,
        stretta: () => (stretta = true),
      });

    let risposta: Risposta;
    try {
      try {
        risposta = await prova(true);
      } catch (e) {
        if (!(e instanceof ErroreAnalisi && e.codice === 'certificato')) throw e;
        // Il certificato si segnala nel referto; la pagina si legge lo stesso.
        certificatoRotto = true;
        risposta = await prova(false);
      }
    } catch (e) {
      // A stretta di mano riuscita HTTPS c'è: un errore dopo è un errore e basta.
      if (!primo || stretta || segnale.aborted) {
        // Il ripiego dopo un silenzio non ha portato a niente: resta un timeout.
        throw muto && !(e instanceof ErroreAnalisi) ? new ErroreAnalisi('timeout') : e;
      }
      muto =
        (e instanceof ErroreAnalisi && e.codice === 'timeout') ||
        (e as NodeJS.ErrnoException).code === 'ETIMEDOUT';
      noto = { url: urlRipiego(url), indirizzi };
      certificatoRotto = false;
      continue;
    }

    const { stato, intestazioni, corpo, troncata } = risposta;
    if (REDIRECT.includes(stato) && intestazioni.location) {
      if (++salti > MAX_REDIRECT) throw new ErroreAnalisi('troppi-redirect');
      prossimo = new URL(intestazioni.location, url);
      continue;
    }

    const sicuro = url.protocol === 'https:';
    // Dopo un silenzio si dice «manca HTTPS» solo se in http la pagina c'è davvero.
    if (muto && !sicuro && (stato < 200 || stato > 299)) throw new ErroreAnalisi('timeout');
    return {
      urlFinale: url.href,
      stato,
      https: sicuro,
      certificatoValido: certificatoRotto ? false : sicuro ? true : null,
      intestazioni,
      html: decodifica(corpo, intestazioni['content-type']),
      troncata,
    };
  }
}

/** `http://<host>/` rimanda a https? `null` se non si riesce a saperlo. */
async function provaHttp(partenza: URL, opz: Opzioni, segnale: AbortSignal) {
  try {
    const radice = urlRipiego(partenza);
    radice.pathname = '/';
    radice.search = '';
    const { url, indirizzi } = await controlla(radice, opz);
    const { stato, intestazioni } = await chiedi(url, indirizzi, { segnale, verifica: true });
    // 303 no: è la risposta a un modulo inviato, non uno spostamento su https.
    if (![301, 302, 307, 308].includes(stato) || !intestazioni.location) return false;
    return new URL(intestazioni.location, url).protocol === 'https:';
  } catch {
    return null;
  }
}

export async function scaricaPagina(url: URL, opz: Opzioni = {}): Promise<PaginaScaricata> {
  const { timeoutMs = 10_000, maxByte = 2_000_000 } = opz;
  const fine = new AbortController();
  const orologio = setTimeout(() => fine.abort(), timeoutMs);
  const termine = Date.now() + timeoutMs;
  const scadenza = new Promise<never>((_, fallito) => {
    fine.signal.addEventListener('abort', () => fallito(new ErroreAnalisi('timeout')));
  });
  scadenza.catch(() => {});
  /** Per ciò che non si può annullare, come il DNS. */
  const entro = <T>(p: Promise<T>) => Promise.race([p, scadenza]);

  try {
    // In parallelo e con metà del tempo: è un di più, non deve far aspettare.
    const prova = entro(
      provaHttp(url, opz, AbortSignal.any([fine.signal, AbortSignal.timeout(timeoutMs / 2)]))
    ).catch(() => null);
    const pagina = await segui(url, opz, fine.signal, entro, maxByte, termine);
    return { ...pagina, httpVersoHttps: await prova };
  } catch (e) {
    if (fine.signal.aborted) throw new ErroreAnalisi('timeout');
    if (e instanceof ErroreAnalisi && e.codice !== 'dns') throw e;
    throw new ErroreAnalisi('irraggiungibile');
  } finally {
    clearTimeout(orologio);
    fine.abort();
  }
}
