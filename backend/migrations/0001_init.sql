-- MovieTown initial schema. Keep D1 minimal: only user-owned data lives here.
-- TMDB catalogue metadata is never stored in D1.

CREATE TABLE users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);

CREATE INDEX idx_users_created_at ON users (created_at);

CREATE TABLE sessions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX idx_sessions_user_id ON sessions (user_id);
CREATE INDEX idx_sessions_expires_at ON sessions (expires_at);

CREATE TABLE watchlist (
  user_id     TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  tmdb_id     INTEGER NOT NULL CHECK (tmdb_id > 0),
  media_type  TEXT NOT NULL CHECK (media_type IN ('movie', 'tv')),
  title       TEXT NOT NULL,
  poster_path TEXT,
  created_at  INTEGER NOT NULL,
  PRIMARY KEY (user_id, tmdb_id, media_type)
);

CREATE INDEX idx_watchlist_user_created ON watchlist (user_id, created_at DESC);

CREATE TABLE watch_history (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id          TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  tmdb_id          INTEGER NOT NULL CHECK (tmdb_id > 0),
  media_type       TEXT NOT NULL CHECK (media_type IN ('movie', 'tv')),
  season_number    INTEGER NOT NULL DEFAULT 0 CHECK (season_number >= 0),
  episode_number   INTEGER NOT NULL DEFAULT 0 CHECK (episode_number >= 0),
  title            TEXT NOT NULL,
  poster_path      TEXT,
  progress_seconds REAL NOT NULL DEFAULT 0 CHECK (progress_seconds >= 0),
  duration_seconds REAL NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  completed        INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
  watched_at       INTEGER NOT NULL,
  UNIQUE (user_id, tmdb_id, media_type, season_number, episode_number)
);

CREATE INDEX idx_watch_history_user_watched ON watch_history (user_id, watched_at DESC);
CREATE INDEX idx_watch_history_user_continue ON watch_history (user_id, completed, watched_at DESC);
