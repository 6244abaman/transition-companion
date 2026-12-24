-- Guidance uses the immutable bilingual revision itself. No placeholder official
-- URL, additional personal data table or second editable copy of the sources.
BEGIN;
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_constraint WHERE conname = 'guidance_scope'
                 AND conrelid = 'knowledge_revisions'::regclass) THEN
    ALTER TABLE knowledge_revisions ADD CONSTRAINT guidance_scope CHECK (
      NOT (content ? 'guidance') OR COALESCE((
        NOT (content ? 'source')
        AND content->>'domain' IN ('employment','education','general')
        AND content->'guidance'->'authorized' = 'true'::jsonb
        AND jsonb_array_length(content->'guidance'->'sources') BETWEEN 1 AND 8
      ), false)
    );
  END IF;
END $$;

CREATE OR REPLACE VIEW published_guidance AS
SELECT r.topic_id || '-' || lang AS id, r.content->>'domain' AS domain,
       lang AS language, r.content->'title'->>lang AS title,
       (r.content->'body'->>lang) || E'\n\n' || (r.content->'scope'->>lang) AS body,
       r.version, r.reviewed_at, r.expires_at,
       e.support - COALESCE(ceil(e.challenge / 10.0)::int, 0) AS priority,
       (e.challenge IS NOT NULL) AS qualified
FROM knowledge_revisions r
CROSS JOIN (VALUES ('he'), ('en')) AS languages(lang)
CROSS JOIN LATERAL (
  SELECT max((s->>'weight')::int) FILTER (
           WHERE s->>'stance' = 'supports' AND s->>'kind' <> 'soldier_feedback') AS support,
         max((s->>'weight')::int) FILTER (WHERE s->>'stance' = 'challenges') AS challenge
  FROM jsonb_array_elements(r.content->'guidance'->'sources') s
) e
WHERE r.status = 'approved' AND r.reviewed_by <> ALL(r.contributors)
  AND r.content->>'domain' IN ('employment','education','general')
  AND NOT (r.content ? 'source')
  AND r.content->'guidance'->'authorized' = 'true'::jsonb
  AND r.attestation @> '{"sourceRead":true,"hebrewChecked":true,"englishChecked":true,"scopeChecked":true,"evidenceChecked":true}'
  AND e.support BETWEEN 60 AND 90
  AND (e.challenge IS NULL OR length(trim(r.content->'guidance'->>'resolution')) >= 15);
COMMIT;
