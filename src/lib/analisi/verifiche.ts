/**
 * I cinque semafori: da ciò che si è letto al verdetto.
 *
 * Funzioni pure, senza frasi: qui escono i codici, le frasi stanno in `testi.ts`.
 * Un rosso sbagliato è il danno peggiore che questo strumento può fare, quindi il
 * rosso vuole una prova e nel dubbio si resta sul giallo.
 */
import { leggiHtml } from './html.ts';
import type { PaginaScaricata } from './scarica.ts';
import type { Area, DatiPsi, Voce } from './tipi.ts';
import { bannerPresente, disegnataDalBrowser, linkPrivacy, trovaTraccianti } from './traccianti.ts';

/** I problemi trovati in un'area, divisi per gravità. */
interface Problemi {
  rossi: string[];
  gialli: string[];
}

function componi(
  area: Area,
  { rossi, gialli }: Problemi,
  verde: string,
  valori: Record<string, string> = {}
): Voce {
  const codici = [...rossi, ...gialli];
  if (codici.length === 0) return { area, semaforo: 'verde', codici: [verde], valori };
  return { area, semaforo: rossi.length > 0 ? 'rosso' : 'giallo', codici, valori };
}

const nonValutata = (area: Area, codice: string): Voce => ({
  area,
  semaforo: 'nd',
  codici: [codice],
  valori: {},
});

/**
 * Un audit assente o nullo non dice niente: Lighthouse ne toglie qualcuno a ogni
 * versione, e segna `null` quelli che non riguardano la pagina.
 */
const fallito = (psi: DatiPsi | null, id: string) => (psi?.audit[id] ?? 1) < 1;
const superato = (psi: DatiPsi | null, id: string) => psi?.audit[id] === 1;

/** I `<meta>` della pagina, come [nome, contenuto]. */
function leggiMeta(html: string, chiave: 'name' | 'http-equiv' = 'name'): [string, string][] {
  const trovati: [string, string][] = [];
  for (const { tipo, nome, attributi } of leggiHtml(html)) {
    const quale = attributi.get(chiave);
    if (tipo !== 'apre' || nome !== 'meta' || quale === undefined) continue;
    trovati.push([quale.trim().toLowerCase(), attributi.get('content') ?? '']);
  }
  return trovati;
}

/** Un `<meta refresh>` immediato: la pagina serve solo a mandare altrove. */
function rimandaSubito(html: string): boolean {
  return leggiMeta(html, 'http-equiv').some(([nome, contenuto]) => {
    const inizio = contenuto.trimStart().slice(0, 50);
    return nome === 'refresh' && parseFloat(inizio) <= 1 && /[;,]\s*\S/.test(inizio);
  });
}

/**
 * L'HTML, oppure '' se non è la pagina del sito: un errore, il vuoto, il controllo
 * anti-bot che rimanda altrove. Giudicare quelli vorrebbe dire inventare difetti.
 */
export function htmlLeggibile({ stato, html }: PaginaScaricata): string {
  return stato >= 400 || html.trim() === '' || rimandaSubito(html) ? '' : html;
}

export function valutaVelocita(psi: DatiPsi | null): Voce {
  // Quando una misura non riesce Lighthouse lascia il punteggio vuoto.
  if (!psi || !Number.isFinite(psi.punteggio)) {
    return nonValutata('velocita', 'velocita-non-disponibile');
  }
  // Si decide sul numero che si mostra: un «90» giallo sembrerebbe un errore.
  const punteggio = Math.round(psi.punteggio * 100);
  const valori: Record<string, string> = { punteggio: String(punteggio) };
  if (psi.lcpMs !== null) valori.lcp = (psi.lcpMs / 1000).toFixed(1).replace('.', ',');
  return componi(
    'velocita',
    {
      rossi: punteggio < 50 ? ['velocita-lenta'] : [],
      gialli: punteggio >= 50 && punteggio < 90 ? ['velocita-media'] : [],
    },
    'velocita-buona',
    valori
  );
}

/** `html` vuoto vuol dire «pagina non letta»: vedi `htmlLeggibile`. */
export function valutaTelefono(psi: DatiPsi | null, html: string): Voce {
  const letta = html.trim() !== '';
  const rossi: string[] = [];
  const gialli: string[] = [];

  if (letta) {
    const viewport = leggiMeta(html)
      .filter(([nome]) => nome === 'viewport')
      .map(([, contenuto]) => contenuto);
    const qualcuno = (regex: RegExp) => viewport.some((v) => regex.test(v));
    if (!qualcuno(/width\s*=\s*device-width/i)) {
      // `initial-scale` da solo adatta comunque la pagina, e un viewport che manca
      // nel codice ma supera l'audit ce lo mette il JavaScript.
      const siAdatta =
        viewport.length === 0
          ? superato(psi, 'viewport')
          : qualcuno(/initial-scale\s*=/i) && !qualcuno(/(?:^|[,;\s])width\s*=/i);
      if (siAdatta) gialli.push('telefono-da-verificare');
      else rossi.push(viewport.length === 0 ? 'telefono-senza-viewport' : 'telefono-larghezza-fissa');
    }
  }
  if (rossi.length === 0 && (fallito(psi, 'viewport') || fallito(psi, 'viewport-insight'))) {
    gialli.push('telefono-adattamento');
  }
  if (fallito(psi, 'font-size')) gialli.push('telefono-testi-piccoli');
  if (fallito(psi, 'tap-targets') || fallito(psi, 'target-size')) {
    gialli.push('telefono-pulsanti-vicini');
  }

  if (!letta && gialli.length === 0 && !superato(psi, 'viewport')) {
    return nonValutata('telefono', 'telefono-non-letto');
  }
  return componi('telefono', { rossi, gialli }, letta ? 'telefono-ok' : 'telefono-ok-google');
}

const vietaIndice = (direttive: string) => /(?:^|[\s,;])(?:noindex|none)(?=$|[\s,;])/i.test(direttive);

/** Le direttive che hanno un valore: «max-snippet: 20» non è il nome di un robot. */
const CON_VALORE = /^(?:max-|unavailable_after)/;

/** `noindex` nell'intestazione, se vale per Google e non solo per un altro robot. */
function intestazioneVieta(valore: string): boolean {
  let perGoogle = true;
  for (const voce of valore.toLowerCase().split(',')) {
    const duePunti = voce.indexOf(':');
    const prima = voce.slice(0, Math.max(0, duePunti)).trim();
    if (CON_VALORE.test(prima)) continue;
    // Il nome del robot vale anche per le direttive che lo seguono.
    if (prima !== '') perGoogle = prima === 'googlebot';
    if (perGoogle && vietaIndice(voce.slice(duePunti + 1))) return true;
  }
  return false;
}

/** Il primo `<title>` della pagina; quelli dopo un `<svg>` sono nomi di disegni. */
function titolo(html: string): string {
  for (const { tipo, nome, testo } of leggiHtml(html)) {
    if (tipo !== 'apre') continue;
    if (nome === 'title') return testo.trim();
    if (nome === 'svg') return '';
  }
  return '';
}

export function valutaGoogle(psi: DatiPsi | null, pagina: PaginaScaricata): Voce {
  const html = htmlLeggibile(pagina);
  if (html === '') return nonValutata('google', 'google-non-letto');

  const meta = leggiMeta(html);
  const vietata =
    meta.some(([nome, v]) => (nome === 'robots' || nome === 'googlebot') && vietaIndice(v)) ||
    intestazioneVieta(pagina.intestazioni['x-robots-tag'] ?? '');
  // L'audit guarda la pagina dopo il JavaScript, come Google: se c'è decide lui.
  const manca = (id: string, nelCodice: boolean) =>
    fallito(psi, id) || (!nelCodice && !superato(psi, id));

  const gialli: string[] = [];
  if (manca('document-title', titolo(html) !== '')) gialli.push('google-senza-titolo');
  if (manca('meta-description', meta.some(([n, v]) => n === 'description' && v.trim() !== ''))) {
    gialli.push('google-senza-descrizione');
  }
  return componi('google', { rossi: vietata ? ['google-noindex'] : [], gialli }, 'google-ok');
}

export function valutaSicurezza(pagina: PaginaScaricata): Voce {
  const rossi: string[] = [];
  const gialli: string[] = [];
  if (!pagina.https) rossi.push('sicurezza-senza-https');
  if (pagina.certificatoValido === false) rossi.push('sicurezza-certificato');
  // Senza HTTPS le altre due non aggiungono niente: ne sono la conseguenza.
  if (pagina.https) {
    if (pagina.httpVersoHttps === false) gialli.push('sicurezza-http-aperto');
    const hsts = pagina.intestazioni['strict-transport-security'];
    // `max-age=0` è il modo di spegnerlo.
    if (!hsts || /max-age\s*=\s*"?0+(?!\d)/i.test(hsts)) gialli.push('sicurezza-senza-hsts');
  }
  return componi('sicurezza', { rossi, gialli }, 'sicurezza-ok');
}

/**
 * `html` vuoto vuol dire «pagina non letta»: restano le sole prove che non
 * dipendono dalla pagina. `troncata` è quella di `PaginaScaricata`: il banner e il
 * link all'informativa stanno spesso in fondo, e lì non siamo arrivati.
 */
export function valutaPrivacy(psi: DatiPsi | null, html: string, troncata = false): Voce {
  const richieste = psi?.richieste ?? [];
  const letta = html.trim() !== '';
  const t = trovaTraccianti(richieste, html);
  const nomi = [...(t.metaPixel ? ['Meta Pixel'] : []), ...t.altri];
  const rossi: string[] = [];
  const gialli: string[] = [];

  if (t.metaPixel && !t.soloHtml) rossi.push('privacy-meta-pixel');
  if (t.gaHitSenzaConsenso) rossi.push('privacy-ga-senza-consenso');
  if (!letta && rossi.length === 0) return nonValutata('privacy', 'privacy-non-letta');

  if (letta) {
    if (
      nomi.length > 0 &&
      !t.soloHtml &&
      // Chi manda a Google lo stato del consenso lo gestisce da qualche parte.
      !t.gaConsensoGestito &&
      !troncata &&
      !bannerPresente(html, richieste) &&
      !disegnataDalBrowser(html)
    ) {
      rossi.push('privacy-tracciatori-senza-banner');
    }
    if (nomi.length > 0 && rossi.length === 0) {
      if (t.gaConsentMode) gialli.push('privacy-ga-consent-mode');
      if (t.soloHtml) gialli.push('privacy-tracciatori-nel-codice');
      // I parametri di consenso di Google non dicono niente degli altri servizi.
      else if (!t.gaConsentMode || nomi.some((nome) => !nome.startsWith('Google'))) {
        gialli.push('privacy-tracciatori-da-verificare');
      }
    }
    if (t.googleFonts) gialli.push('privacy-google-fonts');
    if (!linkPrivacy(html)) gialli.push(troncata ? 'privacy-pagina-lunga' : 'privacy-link-assente');
  }

  return componi(
    'privacy',
    { rossi, gialli },
    t.soloHtml ? 'privacy-ok-solo-codice' : 'privacy-ok',
    nomi.length > 0 ? { tracciatori: nomi.join(', ') } : {}
  );
}
