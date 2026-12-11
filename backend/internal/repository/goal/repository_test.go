package goal

import (
	"context"
	"errors"
	"testing"
	"time"

	sqlc "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/database/sqlc"
	"github.com/jackc/pgx/v5/pgtype"
)

type fakeQueries struct {
	create        func(context.Context, sqlc.CreateGoalParams) (sqlc.Goal, error)
	list          func(context.Context, pgtype.UUID) ([]sqlc.Goal, error)
	get           func(context.Context, sqlc.GetGoalParams) (sqlc.Goal, error)
	update        func(context.Context, sqlc.UpdateGoalParams) (sqlc.Goal, error)
	delete        func(context.Context, sqlc.DeleteGoalParams) error
	calendarGoals func(context.Context, sqlc.ListCalendarGoalsParams) ([]sqlc.ListCalendarGoalsRow, error)
	calendarTodos func(context.Context, sqlc.ListCalendarTodoEventsParams) ([]sqlc.ListCalendarTodoEventsRow, error)
}

func (f *fakeQueries) CreateGoal(c context.Context, p sqlc.CreateGoalParams) (sqlc.Goal, error) {
	return f.create(c, p)
}
func (f *fakeQueries) ListGoals(c context.Context, p pgtype.UUID) ([]sqlc.Goal, error) {
	return f.list(c, p)
}
func (f *fakeQueries) GetGoal(c context.Context, p sqlc.GetGoalParams) (sqlc.Goal, error) {
	return f.get(c, p)
}
func (f *fakeQueries) UpdateGoal(c context.Context, p sqlc.UpdateGoalParams) (sqlc.Goal, error) {
	return f.update(c, p)
}
func (f *fakeQueries) DeleteGoal(c context.Context, p sqlc.DeleteGoalParams) error {
	return f.delete(c, p)
}
func (f *fakeQueries) ListCalendarGoals(c context.Context, p sqlc.ListCalendarGoalsParams) ([]sqlc.ListCalendarGoalsRow, error) {
	return f.calendarGoals(c, p)
}
func (f *fakeQueries) ListCalendarTodoEvents(c context.Context, p sqlc.ListCalendarTodoEventsParams) ([]sqlc.ListCalendarTodoEventsRow, error) {
	return f.calendarTodos(c, p)
}

func TestRepositoryMapsGoalArguments(t *testing.T) {
	id := [16]byte{1}
	ownerID := pgtype.UUID{Bytes: id, Valid: true}
	d := time.Date(2026, 1, 2, 0, 0, 0, 0, time.UTC)
	q := &fakeQueries{
		create: func(_ context.Context, p sqlc.CreateGoalParams) (sqlc.Goal, error) {
			if p.OwnerID != ownerID || p.Name != "name" || p.StartDate.Time != d {
				t.Fatalf("params=%+v", p)
			}
			return sqlc.Goal{ID: 1}, nil
		},
		list: func(_ context.Context, p pgtype.UUID) ([]sqlc.Goal, error) {
			if p != ownerID {
				t.Fatal(p)
			}
			return []sqlc.Goal{{ID: 1}}, nil
		},
		get: func(_ context.Context, p sqlc.GetGoalParams) (sqlc.Goal, error) {
			if p.OwnerID != ownerID || p.GoalID != 1 {
				t.Fatalf("params=%+v", p)
			}
			return sqlc.Goal{ID: 1}, nil
		},
		update: func(_ context.Context, p sqlc.UpdateGoalParams) (sqlc.Goal, error) {
			return sqlc.Goal{ID: p.GoalID}, nil
		},
		delete: func(_ context.Context, p sqlc.DeleteGoalParams) error {
			if p.OwnerID != ownerID {
				t.Fatal(p)
			}
			return nil
		},
		calendarGoals: func(_ context.Context, p sqlc.ListCalendarGoalsParams) ([]sqlc.ListCalendarGoalsRow, error) {
			if p.OwnerID != ownerID {
				t.Fatal(p)
			}
			return []sqlc.ListCalendarGoalsRow{{ID: 1}}, nil
		},
		calendarTodos: func(_ context.Context, p sqlc.ListCalendarTodoEventsParams) ([]sqlc.ListCalendarTodoEventsRow, error) {
			return []sqlc.ListCalendarTodoEventsRow{{}}, nil
		},
	}
	r := NewRepository(q)
	if _, err := r.Create(context.Background(), id, "name", "blue", d, d); err != nil {
		t.Fatal(err)
	}
	if _, err := r.List(context.Background(), id); err != nil {
		t.Fatal(err)
	}
	if _, err := r.Get(context.Background(), id, 1); err != nil {
		t.Fatal(err)
	}
	if _, err := r.Update(context.Background(), id, 1, "name", "blue", d, d); err != nil {
		t.Fatal(err)
	}
	if err := r.Delete(context.Background(), id, 1); err != nil {
		t.Fatal(err)
	}
	goals, todos, err := r.Calendar(context.Background(), id, d, d)
	if err != nil || len(goals) != 1 || len(todos) != 1 {
		t.Fatalf("%v %v %v", goals, todos, err)
	}
}

func TestRepositoryPropagatesCalendarError(t *testing.T) {
	want := errors.New("db")
	q := &fakeQueries{calendarGoals: func(context.Context, sqlc.ListCalendarGoalsParams) ([]sqlc.ListCalendarGoalsRow, error) {
		return nil, want
	}, calendarTodos: func(context.Context, sqlc.ListCalendarTodoEventsParams) ([]sqlc.ListCalendarTodoEventsRow, error) {
		return nil, nil
	}}
	_, _, err := NewRepository(q).Calendar(context.Background(), [16]byte{1}, time.Now(), time.Now())
	if !errors.Is(err, want) {
		t.Fatal(err)
	}
}
