-- 018 — L'analisi gratuita del sito: dove si conservano i referti.
--
-- Il referto si legge su una pagina permanente, /analisi/<id>, e la stessa riga
-- tiene l'email a cui mandarlo con i due consensi, ciascuno con la sua data: è la
-- prova di quando è stato dato. Quanto resta lo decide la pulizia giornaliera
-- (90 giorni, 24 mesi con il consenso al ricontatto): vedi
-- src/lib/analisi/archivio.ts.
--
-- psi_usato conta le chiamate a PageSpeed Insights, che hanno un tetto giornaliero.
--
-- Nessuna chiave esterna da leads verso site_analyses: il contatto deve
-- sopravvivere al referto quando questo scade.
--
-- Nessun BEGIN/COMMIT: il runner apre già una transazione per ogni file.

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
