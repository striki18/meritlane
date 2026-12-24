-- Preserve request-time settings rather than inferring history from today's limits.
CREATE TABLE ai_usage_context(
 usage_id TEXT PRIMARY KEY REFERENCES ai_usage(id) ON DELETE CASCADE,
 provider TEXT NOT NULL, model TEXT NOT NULL, reported_model TEXT, retries INTEGER NOT NULL,
 requests_day INTEGER NOT NULL, tokens_day INTEGER NOT NULL
);
-- The current gateway dispatches once with no automatic retry.
CREATE TRIGGER capture_ai_context AFTER INSERT ON ai_usage BEGIN
 INSERT INTO ai_usage_context
 SELECT NEW.id,provider,model,NULL,0,requests_day,tokens_day
 FROM ai_configurations WHERE id=NEW.configuration_id;
END;
CREATE INDEX ai_usage_meter ON ai_usage(started_at DESC,id DESC);
CREATE TABLE rubric_reviews(
 rubric_id TEXT PRIMARY KEY REFERENCES rubric_versions(id),
 evidence TEXT NOT NULL, recorded_at INTEGER NOT NULL
);
