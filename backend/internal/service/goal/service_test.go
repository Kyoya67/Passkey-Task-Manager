package goal

import (
	"context"
	"errors"
	"testing"
	"time"

	sqlc "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/database/sqlc"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
)

var goalTestUser = [16]byte{1}

type fakeRepository struct {
	createFn   func(context.Context, [16]byte, string, string, time.Time, time.Time) (sqlc.Goal, error)
	getFn      func(context.Context, [16]byte, int64) (sqlc.Goal, error)
	updateFn   func(context.Context, [16]byte, int64, string, string, time.Time, time.Time) (sqlc.Goal, error)
	deleteFn   func(context.Context, [16]byte, int64) error
	calendarFn func(context.Context, [16]byte, time.Time, time.Time) ([]sqlc.ListCalendarGoalsRow, []sqlc.ListCalendarTodoEventsRow, error)
}

func (f *fakeRepository) Create(ctx context.Context, id [16]byte, name, color string, start, due time.Time) (sqlc.Goal, error) {
	return f.createFn(ctx, id, name, color, start, due)
}
func (f *fakeRepository) List(context.Context, [16]byte) ([]sqlc.Goal, error) { return nil, nil }
func (f *fakeRepository) Get(ctx context.Context, id [16]byte, goalID int64) (sqlc.Goal, error) {
	return f.getFn(ctx, id, goalID)
}
func (f *fakeRepository) Update(ctx context.Context, id [16]byte, goalID int64, name, color string, start, due time.Time) (sqlc.Goal, error) {
	return f.updateFn(ctx, id, goalID, name, color, start, due)
}
func (f *fakeRepository) Delete(ctx context.Context, id [16]byte, goalID int64) error {
	if f.deleteFn != nil {
		return f.deleteFn(ctx, id, goalID)
	}
	return nil
}
func (f *fakeRepository) Calendar(ctx context.Context, id [16]byte, start, end time.Time) ([]sqlc.ListCalendarGoalsRow, []sqlc.ListCalendarTodoEventsRow, error) {
	return f.calendarFn(ctx, id, start, end)
}

func TestServiceCreateValidation(t *testing.T) {
	valid := func(context.Context, [16]byte, string, string, time.Time, time.Time) (sqlc.Goal, error) {
		t.Fatal("repository should not be called")
		return sqlc.Goal{}, nil
	}
	for name, input := range map[string]struct {
		name, color string
		start, due  time.Time
		want        error
	}{
		"blank name":      {" ", "blue", time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC), time.Date(2026, 1, 2, 0, 0, 0, 0, time.UTC), ErrInvalidName},
		"blank color":     {"goal", " ", time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC), time.Date(2026, 1, 2, 0, 0, 0, 0, time.UTC), ErrInvalidColor},
		"reversed period": {"goal", "blue", time.Date(2026, 1, 2, 0, 0, 0, 0, time.UTC), time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC), ErrInvalidPeriod},
	} {
		t.Run(name, func(t *testing.T) {
			_, err := NewService(&fakeRepository{createFn: valid}).Create(context.Background(), goalTestUser, input.name, input.color, input.start, input.due)
			if !errors.Is(err, input.want) {
				t.Fatalf("err=%v, want %v", err, input.want)
			}
		})
	}
}

func TestServiceCalendar(t *testing.T) {
	var gotStart, gotEnd time.Time
	s := NewService(&fakeRepository{calendarFn: func(_ context.Context, id [16]byte, start, end time.Time) ([]sqlc.ListCalendarGoalsRow, []sqlc.ListCalendarTodoEventsRow, error) {
		if id != goalTestUser {
			t.Fatalf("user=%v", id)
		}
		gotStart, gotEnd = start, end
		return []sqlc.ListCalendarGoalsRow{{ID: 1}}, []sqlc.ListCalendarTodoEventsRow{{GoalID: pgtype.Int8{Int64: 1, Valid: true}}}, nil
	}})
	goals, todos, err := s.Calendar(context.Background(), goalTestUser, "2026-02")
	if err != nil || len(goals) != 1 || len(todos) != 1 {
		t.Fatalf("goals=%v todos=%v err=%v", goals, todos, err)
	}
	if gotStart.Format("2006-01-02") != "2026-02-01" || gotEnd.Format("2006-01-02") != "2026-02-28" {
		t.Fatalf("period=%s..%s", gotStart, gotEnd)
	}
	_, _, err = s.Calendar(context.Background(), goalTestUser, "invalid")
	if !errors.Is(err, ErrInvalidPeriod) {
		t.Fatalf("err=%v", err)
	}
}

func TestServiceUpdateAndDeleteErrors(t *testing.T) {
	s := NewService(&fakeRepository{
		getFn:    func(context.Context, [16]byte, int64) (sqlc.Goal, error) { return sqlc.Goal{}, pgx.ErrNoRows },
		deleteFn: func(context.Context, [16]byte, int64) error { return pgx.ErrNoRows },
	})
	date := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	if _, err := s.Update(context.Background(), goalTestUser, 1, "goal", "blue", date, date); !errors.Is(err, ErrNotFound) {
		t.Fatalf("update=%v", err)
	}
	if err := s.Delete(context.Background(), goalTestUser, 1); !errors.Is(err, ErrNotFound) {
		t.Fatalf("delete=%v", err)
	}
}
