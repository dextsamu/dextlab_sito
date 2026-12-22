/**
 * Chi osserva il visitatore quando la pagina si apre, e se gli viene chiesto.
 *
 * L'errore da evitare è uno: dire «tracci senza consenso» a chi il consenso lo
 * chiede. Per questo un servizio si riconosce dall'host dell'indirizzo e non da
 * una parola trovata nella pagina, mentre per il banner basta un indizio.
 */
import { leggiHtml, senzaCommenti } from './html.ts';

const META_PIXEL = 'Meta Pixel';
const FACEBOOK = 'Facebook';
const GOOGLE_ANALYTICS = 'Google Analytics';

/** Dominio (e sottodomini) → nome da mostrare. Facebook ha regole sue, più sotto. */
const SERVIZI: [string, string][] = [
  ['googletagmanager.com', 'Google Tag Manager'],
  ['google-analytics.com', GOOGLE_ANALYTICS],
  ['analytics.google.com', GOOGLE_ANALYTICS],
  ['hotjar.com', 'Hotjar'],
  ['clarity.ms', 'Microsoft Clarity'],
  ['doubleclick.net', 'Google DoubleClick'],
  ['snap.licdn.com', 'LinkedIn Insight Tag'],
  ['analytics.tiktok.com', 'TikTok Pixel'],
];
const FONT = ['fonts.googleapis.com', 'fonts.gstatic.com'];

const sotto = (host: string, dominio: string) => host === dominio || host.endsWith(`.${dominio}`);

function riconosci(host: string, percorso: string): string | undefined {
  if (sotto(host, 'connect.facebook.net')) {
    return percorso.endsWith('/fbevents.js') ? META_PIXEL : FACEBOOK;
  }
  if (sotto(host, 'facebook.com')) return /^\/tr\/?$/.test(percorso) ? META_PIXEL : FACEBOOK;
  return SERVIZI.find(([dominio]) => sotto(host, dominio))?.[1];
}

/** Gli indirizzi relativi finiscono su un host che non è di nessuno. */
function leggiUrl(indirizzo: string): URL | null {
  try {
    return new URL(indirizzo, 'https://pagina.invalid/');
  } catch {
    return null;
  }
}

/** I `rel` che scaricano qualcosa: `preconnect` e `dns-prefetch` preparano soltanto. */
const REL_CARICA = /(?:^|\s)(?:stylesheet|preload|modulepreload|prefetch)(?=$|\s)/i;
/** Un `type` diverso da questi è un dato, o uno script fermo in attesa del consenso. */
const TIPO_ESEGUITO = /^\s*(?:$|module\b|(?:text|application)\/(?:x-)?(?:java|ecma)script)/i;
/** `host/percorso` dentro uno script o uno stile. Non fallisce mai a metà: è lineare. */
const INDIRIZZO_NEL_TESTO = /([\w.-]+)(\/[^\s"'`<>()?#]*)?/g;

/** Host e percorso di ciò che la pagina carica, per come sta scritta. */
function* caricatiDalCodice(html: string): Generator<[string, string]> {
  for (const { tipo, nome, attributi, testo } of leggiHtml(html)) {
    if (tipo !== 'apre') continue;
    if (nome === 'script' && !TIPO_ESEGUITO.test(attributi.get('type') ?? '')) continue;

    const indirizzo =
      nome === 'link'
        ? REL_CARICA.test(attributi.get('rel') ?? '') && attributi.get('href')
        : ['script', 'img', 'iframe'].includes(nome) && attributi.get('src');
    const url = indirizzo ? leggiUrl(indirizzo) : null;
    if (url) yield [url.hostname, url.pathname];

    if (nome === 'script' || nome === 'style') {
      // Negli script gli indirizzi si trovano anche come «https:\/\/…», e l'host
      // può cominciare con un punto: 'https://ssl' + '.google-analytics.com'.
      for (const [, host, percorso = '/'] of testo
        .replaceAll('\\/', '/')
        .matchAll(INDIRIZZO_NEL_TESTO)) {
        if (!host.includes('.')) continue;
        const trovato = host.toLowerCase();
        // Il link alla pagina Facebook, scritto in uno script, non carica niente.
        if (sotto(trovato, 'facebook.com') && riconosci(trovato, percorso) === FACEBOOK) continue;
        yield [trovato, percorso];
      }
    }
  }
}

export function trovaTraccianti(richieste: string[], html: string) {
  // Le richieste dicono cosa succede davvero: se ci sono, il codice non conta. Un
  // servizio scritto nella pagina e mai contattato sta aspettando il consenso.
  const soloHtml = richieste.length === 0;
  const nomi = new Set<string>();
  let googleFonts = false;
  let gaHitSenzaConsenso = false;
  let gaConsentMode = false;
  let gaConsensoGestito = false;

  const segna = (host: string, percorso: string) => {
    const nome = riconosci(host, percorso);
    if (nome) nomi.add(nome);
    if (FONT.some((dominio) => sotto(host, dominio))) googleFonts = true;
    return nome;
  };

  if (soloHtml) for (const [host, percorso] of caricatiDalCodice(html)) segna(host, percorso);
  for (const richiesta of richieste) {
    const url = leggiUrl(richiesta);
    if (!url) continue;
    const nome = segna(url.hostname, url.pathname);
    if (nome !== GOOGLE_ANALYTICS || !/\/collect\/?$/.test(url.pathname)) continue;
    const gcs = url.searchParams.has('gcs');
    // `gcs` parte solo se il sito usa la modalità di consenso; `gcd` può dire
    // anche che non è impostata, quindi da solo non prova che il consenso si gestisca.
    if (gcs) gaConsensoGestito = true;
    if (gcs || url.searchParams.has('gcd')) gaConsentMode = true;
    // Senza `tid` i parametri viaggiano nel corpo, che qui non si vede.
    else if (url.searchParams.has('tid')) gaHitSenzaConsenso = true;
  }

  const metaPixel = nomi.delete(META_PIXEL);
  // Il Pixel carica da sé altri file di Facebook: non è un secondo servizio.
  if (metaPixel) nomi.delete(FACEBOOK);
  return {
    metaPixel,
    gaHitSenzaConsenso,
    gaConsentMode,
    gaConsensoGestito,
    altri: [...nomi],
    googleFonts,
    soloHtml,
  };
}

/**
 * Le piattaforme di consenso più diffuse, e i nomi che si danno di solito a un
 * banner fatto in casa. Larga di proposito: un banner visto dove non c'è toglie un
 * avviso, uno non visto accusa chi è in regola.
 */
const PIATTAFORMA = new RegExp(
  [
    'iubenda', 'cookiebot', 'cookieyes', 'complianz', 'cmplz', 'onetrust', 'cookielaw', 'cookiepro',
    'usercentrics', 'klaro', 'tarteaucitron', 'trustarc', 'consent\\.truste', 'didomi',
    'privacy-center\\.org', 'axeptio', 'quantcast', 'consentmanager', 'termly', 'cookiefirst',
    'cookiehub', 'osano\\.com', 'borlabs', 'moove_gdpr', 'cookieinformation', 'civiccomputing',
    'fundingchoices', 'consentframework', 'acconsento\\.click', 'cookiechoices', '__tcfapi',
    'legalblink', 'nibirumail', 'avacy', 'trustcommander', 'commander1\\.com', 'sourcepoint',
    'privacy-mgmt\\.com',
    'cookie[-_]?(?:law|notice|banner|consent|bar|script|control|popup|manager|accept|alert|message)',
    'cookie[-_]?(?:modal|disclaimer|warning|settings|preferenc|overlay)',
    'consent[-_]?(?:banner|manager|policy|tracking)',
    // gtag('consent', 'default', …)
    'consent[\'"]\\s{0,9},\\s{0,9}[\'"](?:default|update)',
    // /js/cookie.js sì, js.cookie.js no: è una libreria che usano tutti.
    '/cookies?[\\w.-]*\\.(?:js|css)',
  ].join('|'),
  'i'
);
/** Nel percorso di uno script; nell'host no, può essere il nome di chi fa consulenza. */
const SCRIPT_GDPR = /gdpr/i;

/**
 * Le parole di un avviso sui cookie: quelle dei pulsanti e quelle con cui comincia.
 * Un link «Cookie policy» a piè di pagina, da solo, non ne ha nessuna.
 */
const COOKIE_O_AVVISO = new RegExp(
  [
    'cookie',
    'accett', 'rifiut', 'consen[stz]', '\\bnega\\b', '\\bok\\b', '\\bcapito\\b', 'personalizz',
    'continua(?:ndo)? senza', 'continuando', 'utilizz', 'usiamo', '\\busa\\b', 'fa uso',
    // `allow="…"` è un attributo degli iframe, per esempio della mappa.
    'accept', '\\ballow\\b(?!=)', '\\bagree\\b', 'declin', 'reject', '\\bdeny\\b', '\\bgot it\\b',
    'customi[sz]e', '\\bwe use\\b', '\\buses\\b', 'akzept', 'zustimm', 'ablehn',
  ].join('|'),
  'gi'
);
const VICINANZA = 300;

export function bannerPresente(html: string, richieste: string[] = []): boolean {
  for (const richiesta of richieste) {
    const url = leggiUrl(richiesta);
    if (!url) continue;
    if (/(?:^|\.)(?:cmp|consent)\./.test(url.hostname)) return true;
    // Senza la query, dove può esserci qualsiasi cosa.
    if (PIATTAFORMA.test(url.hostname + url.pathname) || SCRIPT_GDPR.test(url.pathname)) return true;
  }

  const testo = senzaCommenti(html);
  if (PIATTAFORMA.test(testo)) return true;
  for (const { tipo, nome, attributi } of leggiHtml(html)) {
    const src = tipo === 'apre' && nome === 'script' && attributi.get('src');
    if (src && SCRIPT_GDPR.test(leggiUrl(src)?.pathname ?? '')) return true;
  }
  // «cookie» vicino a «accetta»: basta ricordare l'ultima volta di ciascuno.
  let cookie = -Infinity;
  let scelta = -Infinity;
  for (const { 0: parola, index } of testo.matchAll(COOKIE_O_AVVISO)) {
    if (parola.toLowerCase() === 'cookie') cookie = index;
    else scelta = index;
    if (Math.abs(cookie - scelta) <= VICINANZA) return true;
  }
  return false;
}

const INFORMATIVA = /privacy|informativa|riservatezza|(?:protezione|trattamento)[-_\s](?:dei[-_\s])?dati/i;

export function linkPrivacy(html: string): boolean {
  let dentro = false;
  for (const { tipo, nome, attributi, testo } of leggiHtml(html)) {
    if (tipo === 'apre' && (nome === 'a' || nome === 'area')) {
      const href = attributi.get('href');
      // La nota di reCAPTCHA rimanda all'informativa di Google, non a quella del sito.
      const diGoogle = /^\s*(?:https?:)?\/\/(?:policies|www)\.google\./i.test(href ?? '');
      dentro = nome === 'a' && href !== undefined && !diGoogle;
      if (href === undefined || diGoogle) continue;
      const etichette = [href, attributi.get('title'), attributi.get('aria-label')];
      if (etichette.some((e) => e && INFORMATIVA.test(e))) return true;
    } else if (tipo === 'chiude' && nome === 'a') {
      dentro = false;
    } else if (tipo === 'testo' && dentro && INFORMATIVA.test(testo)) {
      return true;
    }
  }
  return false;
}

/** Gli `id` dei contenitori in cui i framework disegnano la pagina. */
const RADICI = new Set([
  'root', 'app', '__next', '__NEXT_DATA__', '__nuxt', '___gatsby', 'q-app', 'SITE_CONTAINER',
]);
const TAG_FRAMEWORK = new Set(['app-root', 'astro-island']);
const SEGNI_FRAMEWORK = [
  'data-reactroot', 'data-reactid', 'data-server-rendered', 'data-v-app', 'ng-version', 'ng-app',
];
const SCRIPT_FRAMEWORK = /\/(?:_next|_nuxt|_app\/immutable)\//;

/**
 * La pagina la disegna o la completa un framework nel browser. Vale anche se il
 * codice arriva già pieno: il banner può stare nel JavaScript del sito, e da qui
 * non si vede.
 */
export function disegnataDalBrowser(html: string): boolean {
  for (const { tipo, nome, attributi } of leggiHtml(html)) {
    if (tipo !== 'apre') continue;
    if (TAG_FRAMEWORK.has(nome) || RADICI.has(attributi.get('id') ?? '')) return true;
    if (SEGNI_FRAMEWORK.some((segno) => attributi.has(segno))) return true;
    if (nome === 'script' && SCRIPT_FRAMEWORK.test(attributi.get('src') ?? '')) return true;
  }
  return false;
}
