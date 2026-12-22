# Analisi gratuita del sito — piano di implementazione

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** il visitatore incolla l'indirizzo del suo sito e riceve un referto immediato con cinque semafori: velocità, telefono, Google, sicurezza, privacy. Può farselo mandare via email o chiedere di sistemarlo. Ogni richiesta arriva a Samuele come contatto qualificato.

**Architecture:** l'analisi ha due fonti. La prima è una chiamata a PageSpeed Insights (mobile), da cui vengono velocità, audit SEO e le richieste di rete fatte all'apertura della pagina. La seconda è una lettura della pagina dal server, con protezione SSRF, da cui vengono HTML, intestazioni, certificato e redirect. Funzioni pure convertono questi dati in semafori. Il referto si salva in Postgres e si legge su una pagina permanente `/analisi/<id>` renderizzata dal server. La pagina `/analisi` mostra solo modulo e avanzamento, poi porta al referto. Così le traduzioni EN funzionano come nel resto del sito: `i18n.js` traduce nodi di testo statici.

**Tech Stack:** Astro 7 SSR (adapter node), TypeScript, Postgres (`pg`), `node:https`/`node:http`/`node:dns` per la lettura protetta, nodemailer (via `src/lib/mail.ts`), banchi di prova `node --experimental-strip-types scripts/*.mjs -- --verifica` (stile di `scripts/spam.mjs`), CI in `.github/workflows/ci.yml`.

**Spec:** `docs/superpowers/specs/2026-12-21-analisi-sito-design.md`

## Global Constraints

- **Nessuna nuova dipendenza npm.**
- **Nessun prezzo** e nessuna stima di costo nel referto.
- **Nel dubbio 🟡 "da verificare", mai 🔴.** Nessuna cifra di sanzione.
- **Copy:** i testi "cosa rischi" li approva Samuele prima del merge (Task 12).
- **SSRF:**
  - solo `http`/`https`, porte 80/443;
  - rifiutati IP privati, loopback, link-local, CGNAT (100.64/10), metadata, ULA/link-local IPv6 e IPv4-mapped privati, ricontrollati a ogni redirect;
  - massimo 3 redirect, timeout totale 10 s, corpo massimo 2 MB;
  - nessun cookie o credenziale; User-Agent `DextLab-Analisi/1.0 (+https://dextlab.it/analisi)`.
- **Limiti d'uso:**
  - `rateLimit('analisi', 5, 3600, ip)` per le analisi;
  - massimo 500 chiamate PSI al giorno, in totale;
  - stesso URL normalizzato entro 24 ore: si riusa l'analisi esistente;
  - `rateLimit('analisi-email', 3, 3600, ip)` per la richiesta email.
- **Consensi:**
  - invio del referto: obbligatorio, casella non spuntata;
  - ricontatto: facoltativo, casella non spuntata;
  - l'email contiene solo il riassunto dei semafori e il link: niente testo del visitatore, l'host come testo semplice (non cliccabile).
- **Conservazione:**
  - 90 giorni senza consenso al ricontatto, 24 mesi con;
  - pulizia giornaliera dentro l'app;
  - un lead collegato resta e mostra "referto scaduto".
- **Semaforo privacy:**
  - 🔴 solo con prove chiare: Meta Pixel caricato all'apertura (dati PSI); hit GA `/collect` senza parametri `gcs`/`gcd`; tracciatori caricati senza alcun banner rilevato;
  - 🟡 ogni altro tracciatore prima del consenso, compresi GA/GTM con Consent Mode, Google Fonts, rilevamento basato solo sull'HTML;
  - 🟢 nessun tracciatore noto, banner o nessun bisogno di banner, link alla privacy presente.
- **Semaforo velocità:** 🟢 punteggio PSI ≥ 0.90, 🟡 da 0.50 a 0.89, 🔴 < 0.50, `nd` senza PSI.
- **Pagine:** `/analisi/<id>` è `noindex` e non è in sitemap. L'id è casuale: 16 byte in base64url, 22 caratteri.
- **Performance:** la homepage resta a 100 su PageSpeed (mobile e desktop). `analisi.js` si carica solo sulle pagine `/analisi*`.
- **Lingue:** ogni stringa italiana nuova visibile all'utente ha la voce corrispondente in `public/js/i18n.js` (`EN`).
- **Variabile d'ambiente:** `PAGESPEED_API_KEY`, facoltativa. Senza chiave la velocità vale `nd` con la frase "analisi della velocità non disponibile al momento".

## Review Focus

1. **URL scritto male o esotico.** Casi: `miosito.it`, `WWW.Sito.IT/`, `https://sito.it:8443`, `http://user:pw@sito.it`, `http://[::1]`, `http://2130706433`, `http://0x7f.1`, un IDN (`pizzeria-è.it`). Comportamento atteso: normalizzati o rifiutati con un messaggio chiaro, mai un errore 500. Test nel Task 1.
2. **Dominio che risolve verso la rete interna, o redirect verso `10.x`/`169.254.169.254`.** Atteso: rifiutato senza contattare quell'indirizzo. Test nel Task 2.
3. **Sito irraggiungibile, lento o enorme** (timeout, certificato scaduto, 5 MB di HTML). Atteso: referto parziale con le aree non valutabili a `nd` e una frase onesta, oppure un errore leggibile ("non riesco a raggiungere il sito"), mai un'attesa oltre ~50 s. Test nel Task 2 (limiti) e nel Task 6 (risposta API).
4. **Consent Mode v2 legittimo** (GTM e GA caricati, hit con `gcs=G100`). Atteso: 🟡, mai 🔴. Test nel Task 3.
5. **Link scaduto o id inventato** (`/analisi/abc`, un id valido ma cancellato). Atteso: 404 per un formato non valido, 410 "referto scaduto" per uno cancellato; il lead collegato mostra "referto scaduto". Test nel Task 7 (CI) e nel Task 9.

---

### Task 1: Normalizzazione dell'URL e controllo IP pubblico

**Files:**
- Create: `src/lib/analisi/url.ts`
- Create: `scripts/analisi.mjs` (banco di prova, stile `scripts/spam.mjs`: tabella di casi, `--verifica` esce con 1 al primo caso sbagliato)
- Modify: `package.json` (script `"analisi": "node --experimental-strip-types ./scripts/analisi.mjs"`)
- Modify: `.github/workflows/ci.yml` (job `check`, step "Il banco dell'analisi sito passa": `npm run --silent analisi -- --verifica`)

**Interfaces:**
- Produces:
  - `type UrlValido = { ok: true; url: URL; chiave: string; host: string } | { ok: false; motivo: 'vuoto' | 'formato' | 'schema' | 'porta' | 'credenziali' | 'host-locale' }`
  - `normalizzaUrl(input: string): UrlValido`. Comportamento:
    - trim; senza schema aggiunge `https://`;
    - host minuscolo e in punycode (lo fa `new URL`);
    - toglie l'hash;
    - `chiave` = `url.href` senza `www.` iniziale e senza `/` finale, usata per la cache;
    - `host` = hostname senza `www.`.
  - `ipPubblico(ip: string): boolean`
  - `risolviPubblico(host: string, risolvi?: (h: string) => Promise<string[]>): Promise<string[]>`. Lancia `new ErroreAnalisi('host-privato' | 'dns')`.
  - `class ErroreAnalisi extends Error { codice: string }`

- [ ] **Step 1: Scrivi i casi in `scripts/analisi.mjs`**, sezione `URL`:
  - `normalizzaUrl('miosito.it')` → ok, `url.href === 'https://miosito.it/'`, `host === 'miosito.it'`.
  - `normalizzaUrl('  WWW.Sito.IT/ ')` → ok, `chiave === 'https://sito.it'`.
  - `'ftp://sito.it'` → `motivo 'schema'`; `'https://sito.it:8443'` → `'porta'`; `'http://u:p@sito.it'` → `'credenziali'`.
  - `'http://localhost'`, `'http://[::1]'`, `'http://2130706433'`, `'http://0x7f.1'`, `'http://10.0.0.5'` → `'host-locale'`; `''` → `'vuoto'`.
  - `ipPubblico`:
    - false per `127.0.0.1`, `10.1.2.3`, `172.16.0.1`, `192.168.1.1`, `169.254.169.254`, `100.64.0.1`, `0.0.0.0`, `::1`, `fc00::1`, `fe80::1`, `::ffff:192.168.0.1`;
    - true per `93.184.216.34` e `2a00:1450:4001::1`.
  - `risolviPubblico('x.test', async () => ['10.0.0.1'])` lancia `ErroreAnalisi` con `codice === 'host-privato'`.
- [ ] **Step 2:** `npm run analisi -- --verifica` → FAIL (modulo mancante).
- [ ] **Step 3:** implementa `src/lib/analisi/url.ts`. Usa `node:net` `isIP`. Gli host numerici in forma decimale o esadecimale li normalizza già `new URL`; dopo, controlla `ipPubblico` su `url.hostname` quando è un IP letterale.
- [ ] **Step 4:** `npm run analisi -- --verifica` → tutti i casi OK, exit 0.
- [ ] **Step 5:** commit `feat(analisi): validate and normalise the URL to analyse`.

### Task 2: Lettura protetta della pagina

**Files:**
- Create: `src/lib/analisi/scarica.ts`
- Modify: `scripts/analisi.mjs` (sezione `SCARICA`: server `node:http` locale su `127.0.0.1`, chiamato con `consentiLoopback: true`)

**Interfaces:**
- Consumes: `risolviPubblico`, `ipPubblico` ed `ErroreAnalisi` dal Task 1.
- Produces:
  - `interface PaginaScaricata { urlFinale: string; stato: number; https: boolean; certificatoValido: boolean | null; httpVersoHttps: boolean | null; intestazioni: Record<string, string>; html: string; troncata: boolean }`
  - `scaricaPagina(url: URL, opz?: { risolvi?: (h: string) => Promise<string[]>; consentiLoopback?: boolean; timeoutMs?: number; maxByte?: number }): Promise<PaginaScaricata>`. Default: `timeoutMs` 10000, `maxByte` 2_000_000.
  - Lancia `ErroreAnalisi('irraggiungibile' | 'timeout' | 'host-privato' | 'troppi-redirect')`.

- [ ] **Step 1: casi `SCARICA`.**
  - 200 con HTML → `stato 200`, `html` contiene il body.
  - Catena di 4 redirect → `codice 'troppi-redirect'`.
  - Redirect con `Location: http://169.254.169.254/` → `'host-privato'`, e il server di test **non** riceve richieste verso quell'indirizzo.
  - Body da 3 MB → `troncata === true` e `html.length <= 2_000_000`.
  - Risposta che non arriva entro `timeoutMs: 300` → `'timeout'`.
  - `intestazioni` hanno le chiavi in minuscolo.
  - La richiesta non manda cookie e ha `user-agent` uguale a `DextLab-Analisi/1.0 (+https://dextlab.it/analisi)`.
- [ ] **Step 2:** banco → FAIL.
- [ ] **Step 3: implementa con `node:http`/`node:https`.**
  - L'opzione `lookup` restituisce l'IP già validato. Così la connessione va esattamente all'indirizzo controllato (niente DNS rebinding).
  - I redirect si seguono a mano, rivalidando ogni `Location` con `normalizzaUrl` e `risolviPubblico`.
  - Certificato: se l'handshake https fallisce per un errore di certificato, `certificatoValido = false` e si ripete con `rejectUnauthorized: false` solo per leggere l'HTML.
  - `httpVersoHttps`: una richiesta in più a `http://<host>/`, con le stesse protezioni e senza seguire redirect. Vale `true` se risponde 301/302/307/308 verso `https:`.
- [ ] **Step 4:** banco → OK.
- [ ] **Step 5:** commit `feat(analisi): fetch the page with SSRF guards`.

### Task 3: Regole dei semafori e testi

**Files:**
- Create: `src/lib/analisi/tipi.ts`
- Create: `src/lib/analisi/traccianti.ts`
- Create: `src/lib/analisi/verifiche.ts`
- Create: `src/lib/analisi/testi.ts`
- Create: `scripts/fixtures/analisi/*.json` (richieste di rete e HTML minimi, scritti a mano)
- Modify: `scripts/analisi.mjs` (sezione `REGOLE`)

**Interfaces:**
- Consumes: `PaginaScaricata` (Task 2), `DatiPsi` (definito qui in `tipi.ts`, usato dal Task 4).
- Produces, in `tipi.ts`:
  - `type Area = 'velocita' | 'telefono' | 'google' | 'sicurezza' | 'privacy'`
  - `type Semaforo = 'verde' | 'giallo' | 'rosso' | 'nd'`
  - `interface Voce { area: Area; semaforo: Semaforo; codici: string[]; valori: Record<string, string> }`
  - `interface DatiPsi { punteggio: number; lcpMs: number | null; audit: Record<string, number | null>; richieste: string[] }`, dove `audit` è id → score.
  - `interface Referto { url: string; host: string; voci: Voce[]; psi: boolean; creatoIl: string }`
- Produces, in `traccianti.ts`:
  - `trovaTraccianti(richieste: string[], html: string): { metaPixel: boolean; gaHitSenzaConsenso: boolean; gaConsentMode: boolean; altri: string[]; googleFonts: boolean; soloHtml: boolean }`
  - `bannerPresente(html: string): boolean`
  - `linkPrivacy(html: string): boolean`
- Produces, in `verifiche.ts`:
  - `valutaVelocita(psi: DatiPsi | null): Voce`
  - `valutaTelefono(psi: DatiPsi | null, html: string): Voce`
  - `valutaGoogle(psi: DatiPsi | null, pagina: PaginaScaricata): Voce`
  - `valutaSicurezza(pagina: PaginaScaricata): Voce`
  - `valutaPrivacy(psi: DatiPsi | null, html: string): Voce`
- Produces, in `testi.ts`:
  - `TITOLI_AREA: Record<Area, string>`
  - `PAROLA_SEMAFORO: Record<Semaforo, string>`
  - `TESTI: Record<string, { frase: string; rischio?: string }>`, una voce per ogni codice usato in `verifiche.ts`.
  - Nel testo, i valori variabili restano FUORI dalla frase: la pagina li stampa in un `<strong>` a parte, perché `i18n.js` traduce frasi intere.

**Regole** (i dettagli non scritti qui sono del costruttore, nel rispetto dei Global Constraints):
- **Telefono:**
  - 🔴 senza `<meta name="viewport"` con `width=device-width`;
  - 🟡 se un audit PSI fra `viewport`, `font-size`, `tap-targets`, `target-size` ha score < 1;
  - altrimenti 🟢.
- **Google:**
  - 🔴 con `noindex` in `<meta name="robots">` o nell'intestazione `x-robots-tag`;
  - 🟡 senza `<title>` o senza `<meta name="description">` (o con audit PSI `document-title`/`meta-description` falliti);
  - altrimenti 🟢.
- **Sicurezza:**
  - 🔴 se la pagina finale non è https, o se `certificatoValido === false`;
  - 🟡 con `httpVersoHttps === false`, oppure senza `strict-transport-security`;
  - altrimenti 🟢.
- **Privacy:** si applicano esattamente le regole dei Global Constraints. Tracciatori riconosciuti: `googletagmanager.com`, `google-analytics.com`, `connect.facebook.net`, `facebook.com/tr`, `hotjar.com`, `clarity.ms`, `doubleclick.net`, `snap.licdn.com`, `analytics.tiktok.com`. Google Fonts = `fonts.googleapis.com`/`fonts.gstatic.com`.
  - Banner: nell'HTML compare uno di `iubenda`, `cookiebot`, `cookieyes`, `complianz`, `onetrust`, `usercentrics`, `klaro`, `tarteaucitron`, `cookie-law-info`, `cookie-notice`; oppure la parola `cookie` entro 300 caratteri da `accett`, `rifiut`, `consenso` o `accept`.
  - `soloHtml` vale `true` quando non ci sono `richieste` PSI. In quel caso il massimo è 🟡.

- [ ] **Step 1: casi `REGOLE`**, uno per fixture.
  - `valutaVelocita` con `punteggio` 0.95 / 0.6 / 0.3 / `null` → `verde` / `giallo` / `rosso` / `nd`.
  - Privacy:
    - richieste con `connect.facebook.net/en_US/fbevents.js` → `rosso`;
    - `google-analytics.com/g/collect?v=2&tid=G-X` senza `gcs` → `rosso`;
    - stessa hit con `&gcs=G100&gcd=13l3l3l2l1` → `giallo`;
    - solo `googletagmanager.com/gtag/js` più banner → `giallo`;
    - nessun tracciatore + link "privacy" → `verde`;
    - GTM senza banner → `rosso`;
    - `psi = null` con `fbevents.js` nell'HTML → `giallo`.
  - Google: HTML con `<meta name="robots" content="noindex">` → `rosso`.
  - Sicurezza: `certificatoValido:false` → `rosso`; https valido senza HSTS → `giallo`.
  - Telefono: HTML senza viewport → `rosso`.
  - Testi: ogni codice restituito dai casi ha una voce in `TESTI` (il test scorre tutti i codici prodotti).
- [ ] **Step 2:** banco → FAIL.
- [ ] **Step 3:** implementa i quattro file. Le frasi di `testi.ts` sono una **bozza**, segnata con un commento `// BOZZA — da approvare (Task 12)`.
- [ ] **Step 4:** banco → OK.
- [ ] **Step 5:** commit `feat(analisi): traffic-light rules and copy draft`.

### Task 4: Client PageSpeed

**Files:**
- Create: `src/lib/analisi/psi.ts`
- Modify: `src/lib/env.ts` (aggiungi `pagespeedKey(): string`, che legge `PAGESPEED_API_KEY`, default `''`)
- Modify: `deploy-docker/docker-compose.yml` (`PAGESPEED_API_KEY: ${PAGESPEED_API_KEY:-}` con un commento di una riga)
- Modify: `DEPLOY.md` (una sezione breve: come creare la chiave su Google Cloud e dove metterla)
- Modify: `scripts/analisi.mjs` (sezione `PSI`, sulla fixture `scripts/fixtures/analisi/psi-lighthouse.json`, cioè un `lighthouseResult` ridotto)

**Interfaces:**
- Consumes: `DatiPsi` (Task 3).
- Produces:
  - `estraiPsi(lighthouseResult: unknown): DatiPsi | null`, pura.
  - `chiamaPsi(url: string, chiave: string, timeoutMs = 45000): Promise<DatiPsi | null>`. Non lancia mai: restituisce `null` per errore, quota esaurita o timeout, e scrive un log di una riga senza la chiave.

- [ ] **Step 1: caso `PSI`.**
  - `estraiPsi(fixture)` → `punteggio` uguale a `categories.performance.score`; `lcpMs` uguale a `audits['largest-contentful-paint'].numericValue`; `richieste` uguale alle URL di `audits['network-requests'].details.items[].url`; `audit['viewport']` presente.
  - `estraiPsi({})` → `null`.
- [ ] **Step 2:** banco → FAIL.
- [ ] **Step 3: implementa.** Endpoint `https://www.googleapis.com/pagespeedonline/v5/runPagespeed` con `url`, `strategy=mobile`, `category=performance`, `category=seo`, `category=best-practices`, `key`. Si usa `fetch` con `AbortSignal.timeout`.
- [ ] **Step 4:** banco → OK; poi `npm run check` → 0 errori.
- [ ] **Step 5:** commit `feat(analisi): PageSpeed Insights client`.

### Task 5: Archivio, esecuzione e pulizia

**Files:**
- Create: `migrations/018_analisi_sito.sql`
- Create: `src/lib/analisi/archivio.ts`
- Create: `src/lib/analisi/esegui.ts`
- Create: `src/lib/analisi/pulizia.ts`
- Modify: `src/middleware.ts` (chiama `avviaPuliziaAnalisi()` accanto ad `avviaPromemoria()`)

**Interfaces:**
- Consumes: Task 1–4.
- Produces, in `archivio.ts`:
  - `nuovoId(): string`, 16 byte casuali in base64url (22 caratteri).
  - `idValido(id: string): boolean`, cioè `/^[A-Za-z0-9_-]{22}$/`.
  - `cercaRecente(chiave: string): Promise<string | null>`: un id creato nelle ultime 24 ore per quella chiave.
  - `salvaReferto(chiave: string, r: Referto, psiUsato: boolean): Promise<string>`
  - `leggiAnalisi(id: string): Promise<{ referto: Referto; email: string | null; ricontatto: boolean; inviatoIl: string | null } | null>`
  - `chiamatePsiOggi(): Promise<number>`: righe con `psi_usato` dal giorno corrente, fuso `Europe/Rome`.
  - `registraEmail(id: string, email: string, ricontatto: boolean): Promise<boolean>`: imposta email e timestamp dei consensi, restituisce `false` se l'id non esiste.
  - `segnaInviato(id: string): Promise<void>`
  - `pulisciScadute(): Promise<number>`
- Produces, in `esegui.ts`: `eseguiAnalisi(url: URL, opz: { usaPsi: boolean }): Promise<{ referto: Referto; psiUsato: boolean }>`.
  - Esegue `scaricaPagina` e `chiamaPsi` in parallelo.
  - Se `scaricaPagina` lancia, rilancia: senza la pagina non c'è referto.
  - Se `chiamaPsi` restituisce `null`, `psiUsato` vale `false`.
- Produces, in `pulizia.ts`: `avviaPuliziaAnalisi(): void`. Stesso schema di `avviaPromemoria`: primo giro dopo 60 s, poi ogni 24 h, timer `unref`.

Migrazione (testo esatto dello schema):

```sql
CREATE TABLE IF NOT EXISTS site_analyses (
  id                      VARCHAR(32)  PRIMARY KEY,
  chiave                  TEXT         NOT NULL,
  host                    VARCHAR(255) NOT NULL,
  referto                 JSONB        NOT NULL,
  psi_usato               BOOLEAN      NOT NULL DEFAULT false,
  email                   VARCHAR(190),
  consenso_invio_at       TIMESTAMPTZ,
  consenso_ricontatto_at  TIMESTAMPTZ,
  inviato_at              TIMESTAMPTZ,
  created_at              TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS site_analyses_chiave_idx ON site_analyses (chiave, created_at DESC);
CREATE INDEX IF NOT EXISTS site_analyses_created_idx ON site_analyses (created_at);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS analysis_id VARCHAR(32) NOT NULL DEFAULT '';
```

Nessuna chiave esterna da `leads` verso `site_analyses`: il lead deve sopravvivere all'analisi. La migrazione apre con un commento che spiega lo scopo, come la 017. Niente `BEGIN`/`COMMIT`.

La pulizia cancella le righe che soddisfano questa condizione:

```sql
(consenso_ricontatto_at IS NULL AND created_at < now() - interval '90 days')
OR (consenso_ricontatto_at IS NOT NULL AND created_at < now() - interval '24 months')
```

- [ ] **Step 1: verifica nel job CI `smoke`**, dopo `npm run migrate`. Step "La tabella delle analisi c'è e la pulizia rispetta i termini":
  - inserisce 3 righe con `esegui`: 100 giorni senza ricontatto, 100 giorni con ricontatto, 25 mesi con ricontatto;
  - esegue `DELETE` con la stessa condizione di `pulisciScadute` (copiata in uno script SQL);
  - controlla che resti solo la seconda riga.

  Aggiungi poi a `scripts/analisi.mjs` i casi `idValido(nuovoId()) === true`, `idValido('abc') === false`, `nuovoId() !== nuovoId()`.
- [ ] **Step 2:** banco → FAIL; `npm run check` → errori (file mancanti).
- [ ] **Step 3:** implementa la migrazione e i tre file. `pulisciScadute` usa la condizione sopra e scrive nel log solo il numero di righe cancellate.
- [ ] **Step 4:** banco → OK; `npm run check` e `npm run build` → 0 errori.
- [ ] **Step 5:** commit `feat(analisi): storage, runner and retention purge`.

### Task 6: API `POST /api/analisi`

**Files:**
- Create: `src/pages/api/analisi.ts`
- Modify: `.github/workflows/ci.yml` (job `smoke`, step "L'analisi rifiuta gli indirizzi interni e chiede il limite")

**Interfaces:**
- Consumes: `normalizzaUrl` (T1), `cercaRecente`, `salvaReferto`, `chiamatePsiOggi` (T5), `eseguiAnalisi` (T5), `pagespeedKey` (T4); `rateLimit`, `clientIp` da `src/lib/db.ts`; `isCrossSiteWrite`, `crossSiteResponse` da `src/lib/origin.ts`.
- Produces: `POST /api/analisi` con form field `url`. Risponde in JSON:
  - `200 { ok: true, id }`;
  - `400 { ok: false, errore: <motivo di UrlValido> | 'host-privato' }`;
  - `429 { ok: false, errore: 'limite' }`;
  - `502 { ok: false, errore: 'irraggiungibile' | 'timeout' | 'troppi-redirect' }`;
  - `503 { ok: false, errore: 'servizio' }` quando il DB non è disponibile.

Ordine dei passi:
1. controllo cross-site;
2. validazione dell'URL;
3. `cercaRecente`: se trova un id lo restituisce subito, **senza consumare il limite**;
4. `rateLimit('analisi', 5, 3600, ip)`;
5. `usaPsi = pagespeedKey() !== '' && (await chiamatePsiOggi()) < 500`;
6. `eseguiAnalisi`;
7. `salvaReferto`.

- [ ] **Step 1: step CI.**
  - POST `url=http://127.0.0.1:4321/` → 400 con `"host-locale"`.
  - POST `url=ftp://x.it` → 400 con `"schema"`.
  - POST senza `Origin` coerente → stessa risposta degli altri endpoint per le scritture cross-site.
  - 6 POST di fila con URL invalidi **non** consumano il limite (la validazione viene prima): la sesta risponde ancora 400 e non 429.
- [ ] **Step 2: verifica locale.** Avvia il server di build (configurazione `astro-build` in `.claude/launch.json`, porta 4321) e fai con curl le stesse richieste: le risposte devono essere uguali a quelle attese.
- [ ] **Step 3:** implementa l'endpoint. Gli errori vanno nel log senza l'IP in chiaro.
- [ ] **Step 4:** `npm run check` e `npm run build` → 0 errori; le richieste curl dello Step 2 rispondono come previsto.
- [ ] **Step 5:** commit `feat(analisi): analysis endpoint with limits and cache`.

### Task 7: Pagine `/analisi` e `/analisi/[id]`

**Files:**
- Create: `src/pages/analisi/index.astro`
- Create: `src/pages/analisi/[id].astro`
- Create: `src/components/Referto.astro`
- Create: `public/js/analisi.js`
- Modify: `public/css/style.css` (blocco `/* ---------- analisi ---------- */` e `@media print`)
- Modify: `public/js/i18n.js` (voci EN di tutte le stringhe nuove, comprese quelle di `testi.ts`)
- Modify: `.github/workflows/ci.yml` (job `smoke`, step "Le pagine dell'analisi rispondono")

**Interfaces:**
- Consumes: `leggiAnalisi`, `idValido` (T5); `TESTI`, `TITOLI_AREA`, `PAROLA_SEMAFORO` (T3); `BaseLayout` con `noindex`; `PageLanguage.astro` per `i18n.js`.
- Produces:
  - `/analisi?url=<indirizzo>` precompila il campo e avvia l'analisi.
  - `public/js/analisi.js` gestisce:
    - l'invio di `#analisi-form`: le fasi `[data-fase]` si accendono a tempo, l'ultima solo all'arrivo della risposta; con `ok` porta a `/analisi/<id>`, altrimenti mostra il messaggio dell'errore in `[data-analisi-errore]`;
    - l'invio di `#referto-email-form` verso `/api/analisi-email` (Task 8).
  - Il bottone "Sistemiamolo insieme" porta a `/?analisi=<id>#contatti` (Task 9).

- [ ] **Step 1: step CI.**
  - `GET /analisi` → 200, contiene `id="analisi-form"` e `name="url"`.
  - Inserisci con `esegui` una riga con id `AAAAAAAAAAAAAAAAAAAAAA` e un referto JSON completo (5 voci). `GET /analisi/AAAAAAAAAAAAAAAAAAAAAA` → 200, contiene `noindex`, 5 occorrenze di `data-area=` e `id="referto-email-form"`.
  - `GET /analisi/abc` → 404.
  - `GET /analisi/BBBBBBBBBBBBBBBBBBBBBB` (non esiste) → 410 e contiene "Referto scaduto".
  - `GET /sitemap.xml` non contiene `/analisi/`.
- [ ] **Step 2:** prova locale con una pagina temporanea, come per l'hero: rendi `Referto.astro` con un referto finto completo (tutte le aree, tutti i semafori). Controlla desktop e 375px, il passaggio EN (nessuna frase rimasta in italiano), l'anteprima di stampa (`emulateMedia print` via `javascript_tool` o screenshot), la console senza errori. Poi cancella la pagina temporanea.
- [ ] **Step 3: implementa.**
  - `Referto.astro` stampa ogni voce con `data-area`, `data-semaforo`, titolo dell'area, la frase da `TESTI[codice]` e il valore in un `<strong>` separato. Il "cosa rischi" va in un `<details>` aperto per i rossi.
  - In cima: host, data e il riassunto dei semafori.
  - In fondo: modulo email (email, casella invio `required`, casella ricontatto) e il link "Sistemiamolo insieme".
  - Le aree `nd` mostrano una frase onesta.
  - Lo stile è quello attuale: pannelli `--surface`, bordi `--border`, Space Grotesk per i titoli, i colori `--green` e `--cyan` già in uso. Per giallo e rosso aggiungi due variabili CSS nuove: `--warn` e `--bad`.
- [ ] **Step 4:** `npm run check`, `npm run build`, `npm run css`, `node --check public/js/analisi.js` → OK; verifica locale dello Step 2 completata.
- [ ] **Step 5:** commit `feat(analisi): analysis and report pages`.

### Task 8: Referto via email, notifica e admin

**Files:**
- Create: `src/pages/api/analisi-email.ts`
- Create: `src/pages/admin/analisi.astro`
- Modify: `src/lib/mail.ts` (aggiungi `sendRefertoMail`, `sendRicontattoNotice`)
- Modify: `src/lib/telegram.ts` (riusa `notifyLead`, nessuna funzione nuova)
- Modify: `src/layouts/AdminLayout.astro` (voce `{ key: 'analisi', label: 'Analisi', href: '/admin/analisi' }`, dopo `leads`)
- Modify: `.github/workflows/ci.yml` (job `smoke`, step "La richiesta del referto rispetta i consensi")

**Interfaces:**
- Consumes: `leggiAnalisi`, `registraEmail`, `segnaInviato`, `idValido` (T5); `componiEmail` e `Blocco` da `mail-template.ts`; `mailConfig`, `isMailUsable`; `rateLimit`; il campo trappola `website`, come in `contact.ts`.
- Produces:
  - `sendRefertoMail(dest: string, referto: Referto, link: string, cfg: MailConfig): Promise<boolean>`. Titolo "Il referto del tuo sito"; blocco `scheda` con le righe area → parola del semaforo; host come testo semplice; azione principale "Apri il referto" verso `link`; nessun testo fornito dal visitatore.
  - `sendRicontattoNotice(email: string, referto: Referto, link: string, cfg: MailConfig): Promise<boolean>`, inviata a `cfg.to`.
  - `POST /api/analisi-email` con i campi `id`, `email`, `invio=1` (obbligatorio), `ricontatto=1` (facoltativo), `website` (trappola). Risposte JSON:
    - `200 { ok: true }`;
    - `400 { ok: false, errore: 'id' | 'email' | 'consenso' }`;
    - `429 { ok: false, errore: 'limite' }`.
  - Con `ricontatto=1` partono `notifyLead` (Telegram) e `sendRicontattoNotice`. Senza, nessuna notifica.
  - Con la trappola compilata si risponde `200` senza inviare nulla.

- [ ] **Step 1: step CI.**
  - POST senza `invio` → 400 `"consenso"`.
  - Con email malformata → 400 `"email"`.
  - Con id `AAAAAAAAAAAAAAAAAAAAAA`, email valida e `invio=1` → 200, e in DB `email` è valorizzata, `consenso_invio_at` non nullo, `consenso_ricontatto_at` nullo.
  - Con `ricontatto=1` → `consenso_ricontatto_at` non nullo.
  - `GET /admin/analisi` senza sessione → stessa risposta delle altre pagine admin protette.
- [ ] **Step 2: implementa endpoint, mail e pagina admin.**
  - La pagina admin elenca le ultime 200 analisi: data, host (link al referto), i 5 semafori, email, "ricontattare" in evidenza solo con `consenso_ricontatto_at`.
  - Ha un filtro `?solo=ricontatto`.
- [ ] **Step 3:** `npm run check`, `npm run build` → OK. Verifica locale dei messaggi con `npm run mail`: estendi `scripts/anteprima-mail.mjs` con le due email nuove e controlla l'anteprima.
- [ ] **Step 4:** commit `feat(analisi): emailed report, notice and admin list`.

### Task 9: Collegamento con il modulo contatti e antispam

**Files:**
- Modify: `src/lib/spam.ts` (`Contesto.sitoAnalizzato?: string`; `contaLink` esclude anche quel dominio)
- Modify: `scripts/spam.mjs` (un "vero" in più: messaggio precompilato da un'analisi con URL del sito e token di visita scaduto → non spam)
- Modify: `src/pages/index.astro`, `src/components/Landing.astro`, `src/components/Contatti.astro` (prop `analisi?: { id: string; host: string }`)
- Modify: `src/pages/api/contact.ts` (legge `analisi_id`, valida con `idValido` e `leggiAnalisi`, salva `leads.analysis_id`, passa `sitoAnalizzato` a `valutaContatto`)
- Modify: `src/pages/admin/lead.astro` (se `analysis_id` non è vuoto: link "Analisi del sito" a `/analisi/<id>`, oppure "referto scaduto" se `leggiAnalisi` restituisce `null`)

**Interfaces:**
- Consumes: `idValido`, `leggiAnalisi` (T5).
- Produces:
  - `/?analisi=<id>` con id esistente precompila `#subject` con "Sistemare il sito <host>" e `#message` con "Ho analizzato <host> con il vostro strumento e vorrei sistemare i problemi trovati.", più l'input nascosto `analisi_id`.
  - Con un id assente o non valido la homepage è identica a quella di oggi.

- [ ] **Step 1: test.**
  - Il nuovo caso in `scripts/spam.mjs` → con il codice attuale risulta spam, quindi `npm run spam -- --verifica` FALLISCE.
  - Step CI nel job `smoke`: `GET /?analisi=AAAAAAAAAAAAAAAAAAAAAA` contiene `name="analisi_id"`; `GET /?analisi=zzz` non lo contiene; un POST a `/api/contact` con `analisi_id=AAAAAAAAAAAAAAAAAAAAAA` salva il lead con `analysis_id` uguale.
- [ ] **Step 2:** implementa le modifiche.
- [ ] **Step 3:** `npm run spam -- --verifica` → OK (tutti i "veri" passano, tutti i "finti" restano spam); `npm run check`, `npm run build` → OK.
- [ ] **Step 4:** commit `feat(analisi): link the contact form to an analysis`.

### Task 10: Ingresso dalla homepage e dal menu

**Files:**
- Modify: `src/components/Servizi.astro` (blocco dopo le schede: titolo "Il tuo sito ha già qualche anno?", testo "Scopri in 20 secondi cosa non va: velocità, Google, sicurezza e privacy.", form `GET /analisi` con il campo `url` e il bottone "Analizza")
- Modify: `src/components/Nav.astro` (voce "Analisi gratuita" → `/analisi`, prima di "Contattami")
- Modify: `public/js/i18n.js`, `public/css/style.css`
- Modify: `.github/workflows/ci.yml` (job `smoke`: la homepage contiene `action="/analisi"` e `href="/analisi"`)

- [ ] **Step 1: step CI** (sopra) → fallisce sul codice attuale.
- [ ] **Step 2: implementa.**
  - Il form è un normale `GET`: funziona senza JS e porta a `/analisi?url=…`, che parte da sola (Task 7).
  - Nessun JS aggiunto alla homepage.
- [ ] **Step 3:** `npm run check`, `npm run build`, `npm run css` → OK. Verifica locale a 1280 e 375px che il blocco non rompa la sezione Servizi, e che EN traduca il blocco.
- [ ] **Step 4:** commit `feat(analisi): entry points from home and menu`.

### Task 11: Informativa privacy

**Files:**
- Modify: `src/pages/privacy.astro`
- Modify: `public/js/i18n.js` (EN delle frasi nuove)

Contenuto da aggiungere:
- **Finalità:**
  - "Analisi gratuita del sito": URL analizzato. È il visitatore a chiederla.
  - "Invio del referto": email. Base: la richiesta del visitatore, con consenso all'invio.
  - "Ricontatto commerciale": email. Base: consenso facoltativo e separato, revocabile scrivendo all'indirizzo del titolare.
- **Fornitori:** Google (PageSpeed Insights) riceve solo l'URL analizzato, nessun dato del visitatore.
- **Conservazione:** 90 giorni senza consenso al ricontatto; 24 mesi con il consenso; cancellazione automatica; il link del referto smette di funzionare.

- [ ] **Step 1:** implementa nel formato delle sezioni esistenti (§ numerati).
- [ ] **Step 2:** `npm run build` → OK; `GET /privacy` in locale contiene "PageSpeed" e "90 giorni".
- [ ] **Step 3:** commit `docs(privacy): cover the site analysis tool`.

### Task 12: Approvazione dei testi, controllo finale e PR

- [ ] **Step 1:** mostra a Samuele, in una tabella, tutte le voci di `TESTI` (frase e "cosa rischi"), più le frasi delle aree `nd` e i messaggi di errore. Applica le sue correzioni. Togli i commenti `BOZZA`.
- [ ] **Step 2: gate completi.**
  - `npm run check` (0 errori);
  - `npm run build`;
  - `npm run css`;
  - `npm run analisi -- --verifica`;
  - `npm run spam -- --verifica`;
  - `node --check` su `public/js/*.js`.
- [ ] **Step 3:** code review del branch (`/code-review`, livello medio): diff > 50 righe e codice che tocca input esterni.
- [ ] **Step 4:** push, PR verso `main`, CI verde.
- [ ] **Step 5:** dopo il merge e il deploy, con la chiave `PAGESPEED_API_KEY` impostata da Samuele sul VPS:
  - analizza `https://dextlab.it` (atteso: tutto 🟢);
  - analizza un sito con Google Analytics, a scelta di Samuele;
  - PageSpeed della homepage ancora a 100.
