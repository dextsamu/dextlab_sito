// @ts-check
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { transform } from 'esbuild';

// CSS e JS di public/ arrivano in dist/client così come sono scritti, con i
// commenti lunghi che spiegano le scelte. Dopo la build si comprimono lì: i
// sorgenti restano leggibili (e i controlli in CI leggono quelli), il browser
// scarica la versione minima. versioned() calcola l'impronta sul file di
// dist/client, quindi l'URL cambia anche per questo passaggio.
// Solo minificazione, nessuna trasformazione di sintassi: senza target esbuild
// non riscrive il CSS moderno (@property, ::details-content) né il JS, e senza
// format non tocca i nomi globali che i18n.js e main.js condividono.
/** @type {import('astro').AstroIntegration} */
const minificaAsset = {
  name: 'minifica-asset',
  hooks: {
    'astro:build:done': async ({ dir, logger }) => {
      for (const loader of /** @type {const} */ (['css', 'js'])) {
        const base = new URL(`${loader}/`, dir);
        for (const nome of await readdir(base)) {
          if (!nome.endsWith(`.${loader}`)) continue;
          const file = new URL(nome, base);
          const prima = await readFile(file, 'utf8');
          const { code } = await transform(prima, { loader, minify: true, legalComments: 'none' });
          await writeFile(file, code);
          logger.info(`${loader}/${nome}: ${prima.length} → ${code.length} byte`);
        }
      }
    },
  },
};

// SSR obbligatorio: gate manutenzione, admin e contenuti modificabili dal
// pannello senza rebuild. Le pagine legali restano prerender (vedi prerender
// nei rispettivi file).
export default defineConfig({
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  integrations: [minificaAsset],

  security: {
    // Il controllo di origine integrato è disattivato e sostituito da quello in
    // src/middleware.ts, perché dietro un reverse proxy che termina il TLS non
    // può funzionare: confronta l'header Origin con url.origin, e l'adapter Node
    // costruisce quell'URL da req.socket.encrypted, ignorando X-Forwarded-Proto.
    // Il risultato è "https://sito" contro "http://sito" e ogni invio di form
    // viene respinto con 403, anche quando è perfettamente legittimo.
    // Il nostro controllo confronta gli host, che è ciò che conta per il CSRF,
    // ed è indifferente allo schema visto dal processo.
    checkOrigin: false,
  },
  site: process.env.SITE_URL || 'https://dextlab.it',
  server: { port: Number(process.env.PORT) || 4321, host: true },
  devToolbar: { enabled: false },
  build: { inlineStylesheets: 'never' },
});
