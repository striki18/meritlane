-- Application database ONLY. Never apply this migration to the candidate SQL exercise binding.
CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS users (
 id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, email_verified_at INTEGER,
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN('active','suspended','deletion_pending','deleted')),
 created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS guest_identities (
 id TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, user_id TEXT REFERENCES users(id),
 created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, linked_at INTEGER, link_nonce TEXT UNIQUE, revoked_at INTEGER
);
CREATE TABLE IF NOT EXISTS identity_links (
 provider TEXT NOT NULL, subject TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES users(id), linked_at INTEGER NOT NULL,
 PRIMARY KEY(provider,subject)
);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), issued_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL, revoked_at INTEGER, rotation_nonce TEXT UNIQUE, rotation_of TEXT REFERENCES sessions(token_hash)
);
CREATE INDEX IF NOT EXISTS sessions_owner ON sessions(user_id,expires_at);
CREATE TABLE IF NOT EXISTS email_verifications (
 token_hash TEXT PRIMARY KEY, email TEXT NOT NULL COLLATE NOCASE, purpose TEXT NOT NULL CHECK(purpose IN('signup','login','verify')),
 created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, consumed_at INTEGER, claim_id TEXT UNIQUE
);
CREATE TABLE IF NOT EXISTS recovery_tokens (
 token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), created_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL, consumed_at INTEGER, claim_id TEXT UNIQUE
);
CREATE TABLE IF NOT EXISTS organizations (
 id TEXT PRIMARY KEY, legal_name TEXT NOT NULL, display_name TEXT NOT NULL, domain TEXT NOT NULL,
 country TEXT NOT NULL, business_details TEXT NOT NULL, created_by TEXT NOT NULL REFERENCES users(id),
 verification_state TEXT NOT NULL DEFAULT 'unverified' CHECK(verification_state IN('unverified','pending','verified','rejected','expired','suspended')),
 created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS organization_verifications (
 id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES organizations(id), state TEXT NOT NULL CHECK(state IN('pending','verified','rejected','expired','revoked')),
 evidence_ref TEXT, reviewer_id TEXT REFERENCES users(id), created_at INTEGER NOT NULL, expires_at INTEGER
);
CREATE TABLE IF NOT EXISTS roles (id TEXT PRIMARY KEY, label TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS permissions (id TEXT PRIMARY KEY, description TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS role_permissions (role_id TEXT NOT NULL REFERENCES roles(id), permission_id TEXT NOT NULL REFERENCES permissions(id), PRIMARY KEY(role_id,permission_id));
CREATE TABLE IF NOT EXISTS memberships (
 org_id TEXT NOT NULL REFERENCES organizations(id), user_id TEXT NOT NULL REFERENCES users(id), role_id TEXT NOT NULL REFERENCES roles(id),
 created_at INTEGER NOT NULL, revoked_at INTEGER, PRIMARY KEY(org_id,user_id)
);
CREATE INDEX IF NOT EXISTS memberships_user ON memberships(user_id,revoked_at);
CREATE TABLE IF NOT EXISTS invitations (
 id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES organizations(id), email TEXT NOT NULL COLLATE NOCASE,
 role_id TEXT NOT NULL REFERENCES roles(id), token_hash TEXT NOT NULL UNIQUE, invited_by TEXT NOT NULL REFERENCES users(id),
 created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, accepted_at INTEGER, accepted_by TEXT REFERENCES users(id), accept_nonce TEXT UNIQUE, revoked_at INTEGER
);
CREATE TABLE IF NOT EXISTS consent_records (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), purpose TEXT NOT NULL, scope TEXT NOT NULL,
 policy_version TEXT NOT NULL, accepted_at INTEGER NOT NULL, revoked_at INTEGER, recipient_org_id TEXT REFERENCES organizations(id)
);
CREATE TABLE IF NOT EXISTS audit_events (
 id TEXT PRIMARY KEY, actor_user_id TEXT REFERENCES users(id), org_id TEXT REFERENCES organizations(id),
 event_type TEXT NOT NULL, resource_type TEXT NOT NULL, resource_id TEXT NOT NULL, metadata TEXT NOT NULL CHECK(json_valid(metadata)), at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS audit_org_time ON audit_events(org_id,at);
CREATE TRIGGER IF NOT EXISTS audit_events_no_update BEFORE UPDATE ON audit_events BEGIN SELECT RAISE(ABORT,'append-only audit event'); END;
CREATE TRIGGER IF NOT EXISTS audit_events_no_delete BEFORE DELETE ON audit_events BEGIN SELECT RAISE(ABORT,'append-only audit event'); END;
CREATE TABLE IF NOT EXISTS organization_audit_events (
 id TEXT PRIMARY KEY REFERENCES audit_events(id), org_id TEXT NOT NULL REFERENCES organizations(id)
);
CREATE TABLE IF NOT EXISTS notifications (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), category TEXT NOT NULL,
 event_type TEXT NOT NULL, payload TEXT NOT NULL CHECK(json_valid(payload)), dedup_key TEXT NOT NULL UNIQUE,
 created_at INTEGER NOT NULL, read_at INTEGER
);
CREATE INDEX IF NOT EXISTS notifications_user_time ON notifications(user_id,created_at);
CREATE TABLE IF NOT EXISTS notification_preferences (
 user_id TEXT NOT NULL REFERENCES users(id), category TEXT NOT NULL, channel TEXT NOT NULL CHECK(channel IN('in_app','email','push')),
 enabled INTEGER NOT NULL CHECK(enabled IN(0,1)), PRIMARY KEY(user_id,category,channel)
);
CREATE TABLE IF NOT EXISTS outbox_events (
 id TEXT PRIMARY KEY, kind TEXT NOT NULL, dedup_key TEXT NOT NULL UNIQUE, payload TEXT NOT NULL CHECK(json_valid(payload)),
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN('pending','running','sent','failed','dead_letter')),
 attempts INTEGER NOT NULL DEFAULT 0, available_at INTEGER NOT NULL, created_at INTEGER NOT NULL, lease_until INTEGER, delivered_at INTEGER, last_error TEXT
);
CREATE INDEX IF NOT EXISTS outbox_ready ON outbox_events(state,available_at);
CREATE TABLE IF NOT EXISTS privacy_requests (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), kind TEXT NOT NULL CHECK(kind IN('export','delete')),
 status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN('requested','processing','completed','blocked')), created_at INTEGER NOT NULL, completed_at INTEGER
);
CREATE TABLE IF NOT EXISTS private_artifacts (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), object_key TEXT NOT NULL UNIQUE, digest_sha256 TEXT NOT NULL CHECK(length(digest_sha256)=64),
 media_type TEXT NOT NULL, size_bytes INTEGER NOT NULL CHECK(size_bytes>=0), created_at INTEGER NOT NULL, retention_until INTEGER, deleted_at INTEGER
);
CREATE TABLE IF NOT EXISTS artifact_access_events (
 id TEXT PRIMARY KEY, artifact_id TEXT NOT NULL REFERENCES private_artifacts(id), actor_user_id TEXT NOT NULL REFERENCES users(id),
 action TEXT NOT NULL, at INTEGER NOT NULL
);
-- Relational import staging: each v11 item has its own row/owner, content digest and source ID.
-- This is a reconciliation store, not the completed authoritative assessment/domain schema.
CREATE TABLE IF NOT EXISTS v11_import_records (
 source_workspace TEXT NOT NULL, collection TEXT NOT NULL, source_id TEXT NOT NULL, content_hash TEXT NOT NULL CHECK(length(content_hash)=64),
 payload TEXT NOT NULL CHECK(json_valid(payload)), user_id TEXT REFERENCES users(id), guest_id TEXT REFERENCES guest_identities(id),
 imported_at INTEGER NOT NULL, CHECK((user_id IS NULL)<>(guest_id IS NULL)), PRIMARY KEY(source_workspace,collection,source_id)
);
CREATE INDEX IF NOT EXISTS v11_import_user ON v11_import_records(user_id,collection);
CREATE INDEX IF NOT EXISTS v11_import_guest ON v11_import_records(guest_id,collection);
