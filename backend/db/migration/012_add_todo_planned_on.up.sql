ALTER TABLE todos
    ADD COLUMN planned_on DATE,
    ADD CONSTRAINT todos_planned_on_requires_open_status
        CHECK (planned_on IS NULL OR status <> 'completed');
