-- The removed achieved_on values cannot be restored after this migration.
ALTER TABLE goals
    ADD COLUMN achieved_on DATE;
