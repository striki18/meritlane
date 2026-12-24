CREATE TABLE portfolios(
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  token TEXT NOT NULL UNIQUE,
  byline TEXT NOT NULL,
  published_at INTEGER NOT NULL
);
CREATE TABLE portfolio_samples(
  user_id TEXT NOT NULL REFERENCES portfolios(user_id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  version_id TEXT NOT NULL REFERENCES work_versions(id),
  title TEXT NOT NULL,
  PRIMARY KEY(user_id,position),
  UNIQUE(user_id,version_id)
);
