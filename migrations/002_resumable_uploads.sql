-- Migration: Resumable Uploads
-- Adds signature for deduplication and last_chunk_idx for resume tracking

-- Add signature column to files table for deduplication
ALTER TABLE files ADD COLUMN IF NOT EXISTS signature TEXT;

-- Add unique index on signature for fast lookups and deduplication
CREATE UNIQUE INDEX IF NOT EXISTS idx_files_signature ON files(signature);

-- Add last_chunk_idx to track upload progress for resume
ALTER TABLE files ADD COLUMN IF NOT EXISTS last_chunk_idx INTEGER DEFAULT -1;

-- Update existing files to have proper defaults
UPDATE files SET last_chunk_idx = -1 WHERE last_chunk_idx IS NULL;
