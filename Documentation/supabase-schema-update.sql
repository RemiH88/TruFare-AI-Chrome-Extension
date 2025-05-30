-- TruFare Supabase Schema Update for Price Monitoring
-- Run this in Supabase SQL Editor to add price monitoring capabilities

-- Add price monitoring columns to events table
ALTER TABLE events 
ADD COLUMN IF NOT EXISTS last_price_check TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS event_date TIMESTAMPTZ;

-- Create price_history table for tracking price changes
CREATE TABLE IF NOT EXISTS price_history (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  event_id UUID REFERENCES events(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  original_price INTEGER NOT NULL, -- in cents
  total_price INTEGER NOT NULL,    -- in cents
  price_change_amount INTEGER,     -- in cents (difference from previous)
  price_change_percentage DECIMAL(5,2), -- percentage change
  source_platform TEXT NOT NULL,
  checked_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add RLS policies for price_history table
ALTER TABLE price_history ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only see their own price history
CREATE POLICY "Users can view own price history" ON price_history
  FOR SELECT USING (auth.uid() = user_id);

-- Policy: Users can only insert their own price history
CREATE POLICY "Users can insert own price history" ON price_history
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Policy: Users can only update their own price history
CREATE POLICY "Users can update own price history" ON price_history
  FOR UPDATE USING (auth.uid() = user_id);

-- Policy: Users can only delete their own price history
CREATE POLICY "Users can delete own price history" ON price_history
  FOR DELETE USING (auth.uid() = user_id);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_price_history_event_id ON price_history(event_id);
CREATE INDEX IF NOT EXISTS idx_price_history_user_id ON price_history(user_id);
CREATE INDEX IF NOT EXISTS idx_price_history_checked_at ON price_history(checked_at);
CREATE INDEX IF NOT EXISTS idx_events_last_price_check ON events(last_price_check);
CREATE INDEX IF NOT EXISTS idx_events_event_date ON events(event_date);

-- Update notifications table to include more notification data
ALTER TABLE notifications 
ADD COLUMN IF NOT EXISTS title TEXT,
ADD COLUMN IF NOT EXISTS data JSONB,
ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;

-- Create index for notification queries
CREATE INDEX IF NOT EXISTS idx_notifications_read_at ON notifications(read_at);
CREATE INDEX IF NOT EXISTS idx_notifications_type ON notifications(type);

-- Sample data update (optional - updates existing events with sample event dates)
-- UPDATE events 
-- SET event_date = created_at + INTERVAL '30 days'
-- WHERE event_date IS NULL;

COMMENT ON TABLE price_history IS 'Tracks price changes for monitored events';
COMMENT ON COLUMN price_history.price_change_amount IS 'Price difference in cents from previous check';
COMMENT ON COLUMN price_history.price_change_percentage IS 'Percentage change from previous price';
COMMENT ON COLUMN events.last_price_check IS 'Timestamp of last price monitoring check';
COMMENT ON COLUMN events.event_date IS 'Date and time of the actual event';
COMMENT ON COLUMN notifications.data IS 'Additional notification data (JSON)';
COMMENT ON COLUMN notifications.read_at IS 'Timestamp when notification was read by user'; 