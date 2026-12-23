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
/** Da Lighthouse 13 il secondo ha preso il posto del primo. */
const viewportSuperato = (psi: DatiPsi | null) =>
  superato(psi, 'viewport') || superato(psi, 'viewport-insight');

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

/** I titoli, per intero, delle pagine «aspetta, controllo che tu non sia un robot». */
const TITOLO_CONTROLLO =
  /^(?:just a moment|one moment,? please|you are being redirected|robot challenge screen|attention required! \| cloudflare|bot verification|ddos-guard|checking your browser.{0,60}|making sure you(?:'|&#39;|’)re not a bot)[.!…]*$/i;
/** Variabili che esistono solo negli script di quelle pagine. */
const SCRIPT_CONTROLLO = /_cf_chl_opt|sucuri_cloudproxy_js|\bgokuProps\b/;
/** Le pagine di passaggio sono piccole: oltre, è una pagina vera. */
const MAX_PASSAGGIO = 100_000;
const INCAPSULA = '/_Incapsula_Resource';

/**
 * Il controllo anti-bot di chi protegge il sito, che spesso risponde 200. Gli
 * stessi servizi mettono uno script anche nelle pagine vere: quello non basta.
 */
function controlloAntiBot(html: string): boolean {
  if (TITOLO_CONTROLLO.test(titolo(html))) return true;
  let incapsula = false;
  let contenuto = false;
  for (const { tipo, nome, attributi, testo } of leggiHtml(html)) {
    if (tipo === 'testo') contenuto ||= testo.trim() !== '';
    if (tipo !== 'apre') continue;
    if (nome === 'title') contenuto ||= testo.trim() !== '';
    if (nome === 'script' && SCRIPT_CONTROLLO.test(testo)) return true;
    if (attributi.get('src')?.startsWith(INCAPSULA)) {
      if (nome === 'iframe') return true;
      incapsula = true;
    }
  }
  // La variante di Incapsula senza riquadro: il suo script e nient'altro.
  return incapsula && !contenuto;
}

/**
 * L'HTML, oppure '' se non è la pagina del sito: un errore, il vuoto, un PDF o
 * un'immagine, un controllo anti-bot, un rimando. Giudicare quelli vorrebbe dire
 * inventare difetti.
 */
export function htmlLeggibile({ stato, html, intestazioni }: PaginaScaricata): string {
  if (stato >= 400 || html.trim() === '') return '';
  // Se il tipo non è dichiarato il browser prova a indovinarlo: si legge lo stesso.
  const tipo = intestazioni['content-type']?.trim();
  if (tipo && !/^(?:text\/html|application\/xhtml\+xml)\b/i.test(tipo)) return '';
  if (html.length > MAX_PASSAGGIO) return html;
  return rimandaSubito(html) || controlloAntiBot(html) ? '' : html;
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
          ? viewportSuperato(psi)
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

  if (!letta && gialli.length === 0 && !viewportSuperato(psi)) {
    return nonValutata('telefono', 'telefono-non-letto');
  }
  return componi('telefono', { rossi, gialli }, letta ? 'telefono-ok' : 'telefono-ok-google');
}

/** Le direttive con un valore: il «none» di «max-image-preview: none» non è un divieto. */
const CON_VALORE = /max-(?:snippet|image-preview|video-preview)\s*:\s*[^\s,;]*/g;

/**
 * `noindex` in un `<meta>` o nell'intestazione, se vale per Google. Nell'intestazione
 * le direttive possono seguire il nome di un robot, e valgono solo per quello.
 */
function vietaIndice(valore: string): boolean {
  let perGoogle = true;
  for (const voce of valore.toLowerCase().replace(CON_VALORE, ' ').split(/[,;]/)) {
    const duePunti = voce.indexOf(':');
    const robot = voce.slice(0, Math.max(0, duePunti)).trim();
    if (robot === 'unavailable_after') continue;
    if (robot !== '') perGoogle = robot === 'googlebot';
    if (perGoogle && /(?:^|\s)(?:noindex|none)(?=$|\s)/.test(voce.slice(duePunti + 1))) return true;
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
    // Se il test di Google può indicizzarla, il divieto non riguarda Google.
    !superato(psi, 'is-crawlable') &&
    (meta.some(([nome, v]) => (nome === 'robots' || nome === 'googlebot') && vietaIndice(v)) ||
      vietaIndice(pagina.intestazioni['x-robots-tag'] ?? ''));

  const gialli: string[] = [];
  let inDubbio = false;
  // L'audit guarda la pagina dopo il JavaScript, come Google: se c'è decide lui.
  const controlla = (id: string, nelCodice: boolean, codice: string) => {
    if (fallito(psi, id)) gialli.push(codice);
    else if (nelCodice || superato(psi, id)) return;
    else if (disegnataDalBrowser(html)) inDubbio = true;
    else gialli.push(codice);
  };
  controlla('document-title', titolo(html) !== '', 'google-senza-titolo');
  const descritta = meta.some(([nome, v]) => nome === 'description' && v.trim() !== '');
  controlla('meta-description', descritta, 'google-senza-descrizione');
  if (inDubbio) gialli.push('google-da-verificare');
  return componi('google', { rossi: vietata ? ['google-noindex'] : [], gialli }, 'google-ok');
}

export function valutaSicurezza(pagina: PaginaScaricata): Voce {
  const rossi: string[] = [];
  const gialli: string[] = [];
  let verde = 'sicurezza-ok';
  if (!pagina.https) rossi.push('sicurezza-senza-https');
  if (pagina.certificatoValido === false) rossi.push('sicurezza-certificato');
  // Senza HTTPS le altre due non aggiungono niente: ne sono la conseguenza.
  if (pagina.https) {
    if (pagina.httpVersoHttps === false) gialli.push('sicurezza-http-aperto');
    const hsts = pagina.intestazioni['strict-transport-security'];
    // `max-age=0` è il modo di spegnerlo.
    if (!hsts || /max-age\s*=\s*"?0+(?!\d)/i.test(hsts)) {
      // Una pagina di errore o un controllo anti-bot spesso non la mandano, anche se
      // le pagine vere sì.
      if (htmlLeggibile(pagina) === '') verde = 'sicurezza-ok-connessione';
      else gialli.push('sicurezza-senza-hsts');
    }
  }
  return componi('sicurezza', { rossi, gialli }, verde);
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
    const link = linkPrivacy(html);
    // Senza PSI i servizi esterni si cercano nel codice, e ne manca un pezzo.
    if (troncata && (!link || t.soloHtml)) gialli.push('privacy-pagina-lunga');
    else if (!link) gialli.push('privacy-link-assente');
  }

  return componi(
    'privacy',
    { rossi, gialli },
    t.soloHtml ? 'privacy-ok-solo-codice' : 'privacy-ok',
    nomi.length > 0 ? { tracciatori: nomi.join(', ') } : {}
  );
}
