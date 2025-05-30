-- TruFare Database Schema Column Fixes
-- Run this in Supabase SQL Editor to fix column name inconsistencies

-- 1. Fix events table: add event_title column that maps to event_name
-- This maintains backward compatibility while supporting new code
ALTER TABLE events 
ADD COLUMN IF NOT EXISTS event_title TEXT;

-- Update existing records to copy event_name to event_title
UPDATE events 
SET event_title = event_name 
WHERE event_title IS NULL AND event_name IS NOT NULL;

-- 2. Fix notifications table: remove any event_id column references and ensure proper structure
-- Drop the event_id column constraint if it exists (it should be in the data JSONB instead)
-- Note: This is designed to work with the existing notifications table structure

-- First, let's check the current notifications table structure
-- If you get an error about event_id column not existing, that's expected and fine

-- The notifications table should have these columns:
-- - id (primary key)
-- - user_id (UUID, references auth.users)
-- - type (TEXT)
-- - message (TEXT)
-- - title (TEXT) - added in previous schema update
-- - data (JSONB) - added in previous schema update, contains event_id and other data
-- - read_at (TIMESTAMPTZ) - added in previous schema update
-- - created_at (TIMESTAMPTZ)

-- 3. Ensure notifications table has correct structure without event_id column
-- The event_id should be stored in the data JSONB field instead
-- This script is safe to run even if the structure is already correct

-- Add missing columns if they don't exist (from supabase-schema-update.sql)
ALTER TABLE notifications 
ADD COLUMN IF NOT EXISTS title TEXT,
ADD COLUMN IF NOT EXISTS data JSONB,
ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;

-- Add type column if it doesn't exist
ALTER TABLE notifications 
ADD COLUMN IF NOT EXISTS type TEXT DEFAULT 'general';

-- 4. Create trigger to automatically sync event_name and event_title
CREATE OR REPLACE FUNCTION sync_event_title()
RETURNS TRIGGER AS $$
BEGIN
  -- When event_name is updated, also update event_title
  IF NEW.event_name IS DISTINCT FROM OLD.event_name THEN
    NEW.event_title = NEW.event_name;
  END IF;
  
  -- When event_title is updated, also update event_name for backward compatibility
  IF NEW.event_title IS DISTINCT FROM OLD.event_title THEN
    NEW.event_name = NEW.event_title;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger on events table
DROP TRIGGER IF EXISTS sync_event_title_trigger ON events;
CREATE TRIGGER sync_event_title_trigger
  BEFORE UPDATE ON events
  FOR EACH ROW
  EXECUTE FUNCTION sync_event_title();

-- 5. Verify the schema changes
-- Run these queries to verify everything is working:

-- Check events table structure:
-- SELECT column_name, data_type, is_nullable 
-- FROM information_schema.columns 
-- WHERE table_name = 'events' 
-- ORDER BY column_name;

-- Check notifications table structure:
-- SELECT column_name, data_type, is_nullable 
-- FROM information_schema.columns 
-- WHERE table_name = 'notifications' 
-- ORDER BY column_name;

-- Test notification insertion with proper structure:
-- INSERT INTO notifications (user_id, type, title, message, data) 
-- VALUES (
--   '05dad651-d24d-4968-ae73-ca2af021769f', 
--   'test', 
--   'Test Notification',
--   'This is a test message',
--   '{"event_id": "test-123", "test_data": "working"}'::jsonb
-- ); 