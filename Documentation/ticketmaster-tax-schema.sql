-- Add tax_amount column to events table for Ticketmaster tax transparency
-- This allows separate tracking of taxes vs service fees

ALTER TABLE events 
ADD COLUMN tax_amount INTEGER DEFAULT 0;

-- Add comment for clarity
COMMENT ON COLUMN events.tax_amount IS 'Tax amount in cents (separate from service fees)';

-- Update any existing Ticketmaster events to have tax_amount = 0 as default
UPDATE events 
SET tax_amount = 0 
WHERE source_platform = 'Ticketmaster' 
  AND tax_amount IS NULL;

-- Example of how the data will look:
-- original_price: 33900 (2 × $169.50 = $339.00)
-- total_price: 42820 ($428.20 total)
-- tax_amount: 680 ($6.80 tax)
-- Calculated fees: total_price - original_price - tax_amount = $82.40 