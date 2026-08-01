-- ChitChatter Supabase Database Schema
-- Run these SQL commands in your Supabase SQL Editor to set up the database

-- 1. Full chat message history
CREATE TABLE IF NOT EXISTS messages (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id     TEXT NOT NULL DEFAULT 'default_user',
  role        TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content     TEXT NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS messages_user_id_idx ON messages (user_id);
CREATE INDEX IF NOT EXISTS messages_created_at_idx ON messages (created_at DESC);

-- 2. Distilled long-term memory facts
CREATE TABLE IF NOT EXISTS memory_facts (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id     TEXT NOT NULL DEFAULT 'default_user',
  fact        TEXT NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS memory_facts_user_id_idx ON memory_facts (user_id);

-- 3. ElevenLabs monthly voice character usage
CREATE TABLE IF NOT EXISTS voice_usage (
  year_month  TEXT PRIMARY KEY,  -- e.g. "2026-08"
  char_count  INTEGER NOT NULL DEFAULT 0
);

-- Row Level Security (optional for single-user personal projects)
-- ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE memory_facts ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE voice_usage ENABLE ROW LEVEL SECURITY;
