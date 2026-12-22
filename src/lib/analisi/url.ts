/**
 * L'indirizzo da analizzare: ripulirlo e decidere se si può contattare.
 *
 * Lo scrive un visitatore sconosciuto e poi è IL NOSTRO SERVER a chiamarlo: senza
 * questo controllo il modulo diventa un modo per leggere la rete interna e i
 * metadati della macchina (SSRF). La regola è una sola: passa soltanto ciò che è
 * chiaramente un indirizzo pubblico, nel dubbio si rifiuta.
 *
 * Il controllo sul nome non basta, perché un dominio qualsiasi può puntare a
 * 10.0.0.1: chi scarica la pagina deve passare anche da `risolviPubblico`, a ogni
 * redirect, e collegarsi a uno degli indirizzi che ne escono — non risolvere il
 * nome una seconda volta, che potrebbe rispondere diversamente.
 */
import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';

export type UrlValido =
  | { ok: true; url: URL; chiave: string; host: string }
  | {
      ok: false;
      motivo: 'vuoto' | 'formato' | 'schema' | 'porta' | 'credenziali' | 'host-locale';
    };

export class ErroreAnalisi extends Error {
  codice: string;

  constructor(codice: string) {
    super(codice);
    this.name = 'ErroreAnalisi';
    this.codice = codice;
  }
}

// Due liste separate, e non una: BlockList confronta un IPv4 anche con le regole
// IPv6 nella forma ::ffff:a.b.c.d, e mescolarle produce verdetti a sorpresa.
const ipv4Vietati = new BlockList();
for (const [rete, bit] of [
  ['0.0.0.0', 8], // «questa rete»
  ['10.0.0.0', 8], // privata
  ['100.64.0.0', 10], // CGNAT
  ['127.0.0.0', 8], // loopback
  ['169.254.0.0', 16], // link-local, compresi i metadati cloud
  ['172.16.0.0', 12], // privata
  ['192.0.0.0', 24], // assegnazioni IETF
  ['192.0.2.0', 24], // documentazione
  ['192.88.99.0', 24], // relay 6to4
  ['192.168.0.0', 16], // privata
  ['198.18.0.0', 15], // collaudo di rete
  ['198.51.100.0', 24], // documentazione
  ['203.0.113.0', 24], // documentazione
  ['224.0.0.0', 4], // multicast
  ['240.0.0.0', 4], // riservati e broadcast
] as const) {
  ipv4Vietati.addSubnet(rete, bit, 'ipv4');
}

// Per IPv6 si ragiona al contrario: è pubblico solo ciò che sta in 2000::/3. Così
// loopback, ULA, link-local, multicast, IPv4-mapped e NAT64 restano fuori senza
// doverli elencare, compresi quelli che verranno assegnati domani.
const ipv6Globali = new BlockList();
ipv6Globali.addSubnet('2000::', 3, 'ipv6');

// Le eccezioni dentro 2000::/3: tunnel che incapsulano un IPv4 qualsiasi, e
// blocchi di documentazione.
const ipv6Vietati = new BlockList();
for (const [rete, bit] of [
  ['2001::', 23], // assegnazioni IETF, Teredo compreso
  ['2001:db8::', 32], // documentazione
  ['2002::', 16], // 6to4
  ['3fff::', 20], // documentazione
] as const) {
  ipv6Vietati.addSubnet(rete, bit, 'ipv6');
}

export function ipPubblico(ip: string): boolean {
  const famiglia = isIP(ip);
  if (famiglia === 4) return !ipv4Vietati.check(ip, 'ipv4');
  // La zona (fe80::1%eth0) indica un'interfaccia locale: mai pubblica.
  if (famiglia !== 6 || ip.includes('%')) return false;
  return ipv6Globali.check(ip, 'ipv6') && !ipv6Vietati.check(ip, 'ipv6');
}

/** `url.hostname` tiene le parentesi quadre degli IPv6, `isIP` non le vuole. */
const senzaQuadre = (host: string) => host.replace(/^\[(.*)\]$/, '$1');

const senzaWww = (host: string) => host.replace(/^www\./, '');

/** Senza regex: `/\.+$/` diventa quadratica su una lunga fila di punti non finali. */
function senzaPuntiFinali(host: string) {
  let fine = host.length;
  while (host[fine - 1] === '.') fine--;
  return host.slice(0, fine);
}

/** La chiave è indicizzata nel database: oltre qualche migliaio di byte non ci entra. */
const MAX_LUNGHEZZA = 2048;

export function normalizzaUrl(input: string): UrlValido {
  // Prima di tutto il resto: il testo arriva da fuori, e il lavoro va limitato.
  if (input.length > MAX_LUNGHEZZA) return { ok: false, motivo: 'formato' };
  const testo = input.trim();
  if (testo === '') return { ok: false, motivo: 'vuoto' };

  // I due punti seguiti da una cifra sono una porta («sito.it:443»), non uno schema.
  const conSchema = /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(testo) ? testo : `https://${testo}`;
  let url: URL;
  try {
    url = new URL(conSchema);
  } catch {
    return { ok: false, motivo: 'formato' };
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return { ok: false, motivo: 'schema' };
  if (url.username || url.password) return { ok: false, motivo: 'credenziali' };
  if (!['', '80', '443'].includes(url.port)) return { ok: false, motivo: 'porta' };

  // «localhost.» e «localhost» sono la stessa macchina: il punto finale va tolto
  // prima di qualsiasi confronto.
  url.hostname = senzaPuntiFinali(url.hostname);
  url.hash = '';

  const nome = senzaQuadre(url.hostname);
  if (isIP(nome)) {
    if (!ipPubblico(nome)) return { ok: false, motivo: 'host-locale' };
  } else {
    const etichette = nome.split('.');
    if (etichette.includes('')) return { ok: false, motivo: 'formato' };
    // Un nome senza punto esiste solo nella rete in cui si trova il server.
    const ultima = etichette[etichette.length - 1];
    if (etichette.length === 1 || ['localhost', 'local', 'internal'].includes(ultima)) {
      return { ok: false, motivo: 'host-locale' };
    }
  }

  const host = senzaWww(url.hostname);
  const chiave = new URL(url);
  chiave.hostname = host;
  // Con una query la barra in fondo è un suo valore: toglierla farebbe riusare
  // il referto di un'altra pagina.
  const normalizzata = url.search ? chiave.href : chiave.href.replace(/\/$/, '');
  // Di nuovo, perché la codifica allunga: un carattere non latino ne diventa 9.
  if (url.href.length > MAX_LUNGHEZZA || normalizzata.length > MAX_LUNGHEZZA) {
    return { ok: false, motivo: 'formato' };
  }
  return { ok: true, url, host, chiave: normalizzata };
}

const risolviSistema = async (host: string) =>
  (await lookup(host, { all: true })).map((r) => r.address);

/** Gli indirizzi di `host`, solo se sono TUTTI pubblici. */
export async function risolviPubblico(
  host: string,
  risolvi: (h: string) => Promise<string[]> = risolviSistema
): Promise<string[]> {
  const nome = senzaQuadre(host);
  let indirizzi: string[];
  if (isIP(nome)) {
    indirizzi = [nome];
  } else {
    try {
      indirizzi = await risolvi(nome);
    } catch {
      throw new ErroreAnalisi('dns');
    }
  }
  if (indirizzi.length === 0) throw new ErroreAnalisi('dns');
  if (!indirizzi.every(ipPubblico)) throw new ErroreAnalisi('host-privato');
  return indirizzi;
}
