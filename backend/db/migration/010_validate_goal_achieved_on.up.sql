DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM goals
        WHERE achieved_on IS NOT NULL
          AND achieved_on NOT BETWEEN start_date AND due_date
    ) THEN
        RAISE EXCEPTION
            'cannot add goals_achieved_on_period_check: existing achieved_on is outside the goal period';
    END IF;
END
$$;

ALTER TABLE goals
    ADD CONSTRAINT goals_achieved_on_period_check
    CHECK (
        achieved_on IS NULL
        OR achieved_on BETWEEN start_date AND due_date
    );
