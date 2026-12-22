-- Existing records remain immutable; do not retroactively classify historical attempts.
CREATE TABLE assessment_attempt_policies(attempt_id TEXT PRIMARY KEY REFERENCES attempts(id),user_id TEXT NOT NULL REFERENCES users(id),kind TEXT NOT NULL CHECK(kind IN('practice','official','employer','daily')),scope_key TEXT NOT NULL,created_at INTEGER NOT NULL);
CREATE UNIQUE INDEX one_requisition_attempt ON assessment_attempt_policies(user_id,scope_key) WHERE kind='employer';
CREATE UNIQUE INDEX one_daily_attempt ON assessment_attempt_policies(user_id,scope_key) WHERE kind='daily';
CREATE TRIGGER official_cooldown BEFORE INSERT ON assessment_attempt_policies WHEN NEW.kind='official' AND EXISTS(
 SELECT 1 FROM assessment_attempt_policies p JOIN attempts a ON a.id=p.attempt_id LEFT JOIN submissions s ON s.attempt_id=a.id
 WHERE p.kind='official' AND p.scope_key=NEW.scope_key AND p.user_id=NEW.user_id AND ((a.state='active' AND a.deadline>NEW.created_at) OR (s.submitted_at IS NOT NULL AND NEW.created_at-s.submitted_at<5184000000))
) BEGIN SELECT RAISE(ABORT,'Official assessment cooldown or active attempt'); END;
CREATE TABLE assessment_requisitions(assessment_id TEXT PRIMARY KEY REFERENCES company_assessments(id),requisition_id TEXT NOT NULL REFERENCES requisitions(id));
CREATE TABLE attempt_drafts(attempt_id TEXT PRIMARY KEY REFERENCES attempts(id),answers TEXT NOT NULL,updated_at INTEGER NOT NULL);
CREATE TABLE call_retry_links(call_id TEXT PRIMARY KEY REFERENCES call_sessions(id),initial_call_id TEXT NOT NULL REFERENCES call_sessions(id),ordinal INTEGER NOT NULL CHECK(ordinal BETWEEN 1 AND 3),UNIQUE(initial_call_id,ordinal));
CREATE TABLE call_scores(call_id TEXT PRIMARY KEY REFERENCES call_sessions(id),score REAL NOT NULL CHECK(score BETWEEN 0 AND 10),feedback TEXT NOT NULL,provenance TEXT NOT NULL,created_at INTEGER NOT NULL);
CREATE TRIGGER call_scores_no_update BEFORE UPDATE ON call_scores BEGIN SELECT RAISE(ABORT,'immutable call score'); END;
CREATE TRIGGER call_scores_no_delete BEFORE DELETE ON call_scores BEGIN SELECT RAISE(ABORT,'immutable call score'); END;
