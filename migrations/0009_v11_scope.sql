CREATE TABLE IF NOT EXISTS platform_admins(user_id TEXT PRIMARY KEY REFERENCES users(id),enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN(0,1)));
CREATE TABLE IF NOT EXISTS moderation_reports(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),resource_type TEXT NOT NULL,resource_id TEXT NOT NULL,reason TEXT NOT NULL,state TEXT NOT NULL CHECK(state IN('open','resolved')),created_at INTEGER NOT NULL);
DELETE FROM role_permissions WHERE permission_id='campaign.manage' OR role_id='campaign_reviewer';
