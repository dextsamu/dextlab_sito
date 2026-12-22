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

const ERRORI_CERTIFICATO = [
  'CERT_HAS_EXPIRED',
  'CERT_NOT_YET_VALID',
  'CERT_UNTRUSTED',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'SELF_SIGNED_CERT_IN_CHAIN',
  'UNABLE_TO_GET_ISSUER_CERT',
  'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'ERR_TLS_CERT_ALTNAME_INVALID',
];

// Chiediamo «identity», ma c'è chi comprime lo stesso.
const DECOMPRESSORI: Record<string, () => Transform> = {
  gzip: createGunzip,
  'x-gzip': createGunzip,
  deflate: createInflate,
  br: createBrotliDecompress,
};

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
    richiesta.on('socket', (presa) => {
      presa.once('secureConnect', () => {
        clearTimeout(orologio);
        opz.stretta?.();
      });
    });
    richiesta.on('error', errore);
    richiesta.on('response', (res) => {
      const stato = res.statusCode ?? 0;
      const intestazioni = Object.fromEntries(
        Object.entries(res.headers).map(([k, v]) => [k, Array.isArray(v) ? v.join(', ') : (v ?? '')])
      );
      const pezzi: Buffer[] = [];
      let letti = 0;
      const consegna = (troncata: boolean) => {
        risolto({ stato, intestazioni, corpo: Buffer.concat(pezzi), troncata });
        chiudi();
      };

      const max = opz.maxByte;
      if (max === undefined || (REDIRECT.includes(stato) && intestazioni.location)) {
        return consegna(false);
      }

      // Il tetto vale sui byte decompressi, altrimenti pochi KB riempiono la memoria.
      const apri = DECOMPRESSORI[intestazioni['content-encoding']?.trim().toLowerCase()];
      flusso = apri ? res.pipe(apri()) : res;
      // `pipe` non propaga gli errori della sorgente.
      res.on('error', errore);
      if (flusso !== res) flusso.on('error', errore);
      flusso.on('data', (pezzo: Buffer) => {
        if (letti + pezzo.length > max) {
          pezzi.push(pezzo.subarray(0, max - letti));
          letti = max;
          return consegna(true);
        }
        pezzi.push(pezzo);
        letti += pezzo.length;
      });
      flusso.on('end', () => consegna(false));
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
  meta: number
): Promise<Omit<PaginaScaricata, 'httpVersoHttps'>> {
  let prossimo = partenza;
  let salti = 0;
  let certificatoRotto = false;

  for (;;) {
    const { url, indirizzi } = await entro(controlla(prossimo, opz));
    // Un indirizzo scritto senza schema diventa https: se il primo tentativo non
    // arriva nemmeno a parlare TLS si prova in http, perché il referto deve dire
    // «manca HTTPS» e non «sito irraggiungibile». Gli si lascia metà del tempo.
    const primo = salti === 0 && url.protocol === 'https:';
    let stretta = false;
    const prova = (verifica: boolean) =>
      chiedi(url, indirizzi, {
        segnale,
        verifica,
        maxByte,
        attesaStretta: primo ? Math.max(0, meta - Date.now()) : undefined,
        stretta: () => (stretta = true),
      });

    let risposta: Risposta;
    try {
      try {
        risposta = await prova(true);
      } catch (e) {
        if (!ERRORI_CERTIFICATO.includes((e as NodeJS.ErrnoException).code ?? '')) throw e;
        // Il certificato si segnala nel referto; la pagina si legge lo stesso.
        certificatoRotto = true;
        risposta = await prova(false);
      }
    } catch (e) {
      // A stretta di mano riuscita HTTPS c'è: un errore dopo è un errore e basta.
      if (!primo || stretta || segnale.aborted) throw e;
      prossimo = urlRipiego(url);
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
    if (!REDIRECT.includes(stato) || !intestazioni.location) return false;
    return new URL(intestazioni.location, url).protocol === 'https:';
  } catch {
    return null;
  }
}

export async function scaricaPagina(url: URL, opz: Opzioni = {}): Promise<PaginaScaricata> {
  const { timeoutMs = 10_000, maxByte = 2_000_000 } = opz;
  const fine = new AbortController();
  const orologio = setTimeout(() => fine.abort(), timeoutMs);
  const meta = Date.now() + timeoutMs / 2;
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
    const pagina = await segui(url, opz, fine.signal, entro, maxByte, meta);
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
