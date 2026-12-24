# Homepage wow effects: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (native). One fresh reviewer on the whole branch at the end.

**Goal:** a hero where the visitor types a business name and watches a site being built, and a Lavori section whose screenshots are assembled from particles.

**Architecture:** the five sample sites are one Astro component. The server renders the first one painted and puts the others in `<template>`; `public/js/nome.js` clones them into a blueprint layer and a painted layer. The prefilled texts live only in `src/lib/nome.ts`: the page serialises them for the browser, the antispam imports them. `public/js/punti.js` (WebGL) is loaded by `main.js` only when the Lavori section is near, and draws on one canvas over `.work-stage`.

**Tech stack:** Astro 7 SSR, plain JS in `public/js`, `public/css/style.css`, no new dependency.

**Spec:** `docs/superpowers/specs/2026-12-24-effetti-wow-design.md`. Working mockups (git-ignored): `.impeccable/mockup-wow/`.

## Global constraints

- Copy is the approved table in the spec, IT and EN, verbatim.
- The typed name: max 28 characters, inserted only with `textContent` or `value`; never in a URL.
- Fonts served from `/fonts`; no request to Google.
- PageSpeed mobile stays 100; below 95 do not publish.
- No motion under `prefers-reduced-motion`. No auto-rotation in Lavori. Hero demo: one round, with a stop button.
- Never overwrite text the visitor wrote, nor the text that comes from the analysis report.

## Review focus

1. A name with HTML (`<img src=x onerror=…>`) or `$&` shows as typed, in the preview and in the form.
2. Two people sending the no-name message unchanged are not marked as spam; the same message plus one sentence, repeated, still scores.
3. A contact from the hero does not report a configurator project nobody chose; one who then touches the configurator does.
4. Language switched after the prefill: untouched text follows the language, edited text stays.
5. WebGL missing, context lost, a job without a screenshot: the static screenshot is visible, never an empty frame.

---

### Task 1: texts and antispam

**Files:** create `src/lib/nome.ts`, `scripts/nome.mjs`; modify `src/lib/spam.ts` (`testoNostro`), `scripts/spam.mjs`, `package.json` (`"nome"` script), `.github/workflows/ci.yml`.

**Produces:**
- `ATTIVITA: { chiave: 'ristorante'|'negozio'|'studio'|'artigiano'|'gestionale'; it: string; en: string; esempio: string }[]`
- `MODELLI: Record<Chiave, Record<'it'|'en', { oggetto; messaggio; oggettoVuoto; messaggioVuoto }>>`, `{nome}` as placeholder
- `messaggioSenzaNome(testo: string): boolean`

- [ ] Tests in `scripts/nome.mjs`: ristorante IT `Ciao, vorrei un sito per {nome} (ristorante).`; gestionale IT `Ciao, vorrei un gestionale per {nome}.`; EN equivalents; ten no-name texts recognised by `messaggioSenzaNome`, the same plus one word not.
- [ ] Cases in `scripts/spam.mjs`: no-name text, repeated, expired visit token → genuine; same text plus "Offriamo pacchetti.", repeated, expired token → spam.
- [ ] Run both, see them fail; implement; run `npm run nome` and `npm run spam`, both pass. Commit.

### Task 2: hero, server side

**Files:** create `src/components/HeroNome.astro` (form, stage, templates), `src/components/SitoEsempio.astro` (prop `tipo`), fonts `public/fonts/{young-serif,syne,newsreader,big-shoulders-display}-latin.woff2` with their licences in `public/fonts/licenze/`; modify `Hero.astro`, `Landing.astro`, `style.css`, `i18n.js`; delete `HeroSistema.astro`, `HeroTech.astro` with their CSS, JS and dictionary entries used nowhere else.

**Produces:** `#nomeModulo`, `#nomeCampo`, `[data-attivita=<chiave>]`, `#nomeVai` (`href="#contatti"`), `#cantiere` with two `[data-schermo]`, `template[data-sito=<chiave>]`, `[data-n]` on every place that shows the name, `data-en` on every sample text, `data-modelli` JSON on `#nomeModulo`.

- [ ] `i18n.js` `collect()` skips `[data-testi-propri]` (the stage), like `#chatMsgs`.
- [ ] CI: hero links are `#contatti` and `#portfolio`; the four fonts exist; the hero HTML has the painted sample site without JavaScript.
- [ ] `npm run check`, `npm run css`, `npm run build` pass. Commit.

### Task 3: hero, browser side

**Files:** create `public/js/nome.js`; modify `Landing.astro`, `public/js/main.js` (configurator).

- [ ] `nome.js`: name, address, blueprint and paint, one demo round, stop button, language, prefill. Fields it filled carry `data-nome-prefill="1"` until the visitor edits them.
- [ ] `main.js`: with `cfgTipoCampo.dataset.vuoto` set, `compute()` leaves the field empty until `toccato`; the configurator CTA removes the mark, and does not replace a `data-nome-prefill` message.
- [ ] Browser check of Review focus 1, 3, 4. Commit.

### Task 4: particles in Lavori

**Files:** create `public/js/punti.js`; modify `Portfolio.astro` (`data-punti`, `data-logo`, `data-figura`), `main.js` (event `lavoro` with `{ da, a }` from `activate`, lazy load, tilt removed), `style.css`.

- [ ] Loads at 800 px from the section or on hover/focus of a `#portfolio` link; not with Save-Data or reduced motion. 25,000 points, 10,000 under 880 px. Draws nothing when settled, hidden or off screen. Mean frame above 40 ms in the first flight → static images from then on.
- [ ] Browser check of Review focus 5 and of the links under the canvas. Commit.

### Task 5: gates

- [ ] check, build, css, spam, analisi, nome, `node --check` on every `public/js` file; CI steps on the hero and Lavori run locally against Postgres.
- [ ] Desktop and phone, IT and EN, reduced motion, no JavaScript. Fresh reviewer on the branch diff; fix; push only with Samuele's OK.
