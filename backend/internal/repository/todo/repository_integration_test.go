package todo

import (
	"context"
	"crypto/rand"
	"errors"
	"os"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"

	sqlc "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/database/sqlc"
)

func TestRepositoryIntegration(t *testing.T) {
	databaseURL := os.Getenv("INTEGRATION_DATABASE_URL")
	if databaseURL == "" {
		t.Skip("INTEGRATION_DATABASE_URL is not set")
	}

	ctx := context.Background()
	pool, err := pgxpool.New(ctx, databaseURL)
	if err != nil {
		t.Fatalf("create pool: %v", err)
	}
	defer pool.Close()

	if err := pool.Ping(ctx); err != nil {
		t.Fatalf("ping database: %v", err)
	}

	repository := NewRepository(sqlc.New(pool), pool)
	var ownerA, ownerB [16]byte
	if _, err := rand.Read(ownerA[:]); err != nil {
		t.Fatal(err)
	}
	if _, err := rand.Read(ownerB[:]); err != nil {
		t.Fatal(err)
	}
	for _, owner := range [][16]byte{ownerA, ownerB} {
		if _, err := pool.Exec(ctx, "INSERT INTO users (id) VALUES ($1)", pgtype.UUID{Bytes: owner, Valid: true}); err != nil {
			t.Fatal(err)
		}
		defer func(owner [16]byte) {
			if _, err := pool.Exec(ctx, "DELETE FROM users WHERE id = $1", pgtype.UUID{Bytes: owner, Valid: true}); err != nil {
				t.Errorf("cleanup user: %v", err)
			}
		}(owner)
	}
	t.Run("planned calendar event", func(t *testing.T) {
		owner := pgtype.UUID{Bytes: ownerA, Valid: true}
		var goalID int64
		if err := pool.QueryRow(ctx, "INSERT INTO goals(user_id,name,color,start_date,due_date) VALUES ($1,'test','#ffffff','2026-12-01','2026-12-31') RETURNING id", owner).Scan(&goalID); err != nil {
			t.Fatal(err)
		}
		defer func() {
			if _, err := pool.Exec(ctx, "DELETE FROM goals WHERE id=$1", goalID); err != nil {
				t.Errorf("cleanup goal: %v", err)
			}
		}()
		day := time.Date(2026, 12, 5, 0, 0, 0, 0, time.UTC)
		task, err := repository.Create(ctx, ownerA, "plan", StatusNotStarted, goalID, day)
		if err != nil {
			t.Fatal(err)
		}
		defer func() {
			if err := repository.Delete(ctx, ownerA, task.ID); err != nil {
				t.Errorf("cleanup planned todo: %v", err)
			}
		}()
		if !task.PlannedOn.Time.Equal(day) {
			t.Fatal(task)
		}
		if _, err := repository.Update(ctx, ownerA, task.ID, "plan", StatusNotStarted, day.AddDate(0, 1, 0)); err == nil {
			t.Fatal("accepted date outside goal")
		}
		rows, err := sqlc.New(pool).ListCalendarTodoEvents(ctx, sqlc.ListCalendarTodoEventsParams{OwnerID: owner, MonthStart: task.PlannedOn, MonthEnd: task.PlannedOn})
		if err != nil || len(rows) != 1 || !rows[0].Planned || rows[0].TodoID != task.ID {
			t.Fatalf("events=%v err=%v", rows, err)
		}
	})
	title := "integration-test-" + time.Now().UTC().Format("20060102150405.000000000")

	created, err := repository.Create(ctx, ownerA, title, StatusNotStarted, 0)
	if err != nil {
		t.Fatalf("create todo: %v", err)
	}
	deleted := false
	defer func() {
		if !deleted {
			if err := repository.Delete(ctx, ownerA, created.ID); err != nil {
				t.Errorf("cleanup todo: %v", err)
			}
		}
	}()

	if created.ID == 0 || created.Title != title || !created.CreatedAt.Valid || !created.UpdatedAt.Valid {
		t.Fatalf("unexpected created todo: %+v", created)
	}
	if created.Status != StatusNotStarted {
		t.Fatalf("created status=%q", created.Status)
	}
	if created.Position < 1 {
		t.Fatalf("created position=%d", created.Position)
	}
	if !created.CreatedAt.Time.Equal(created.UpdatedAt.Time) {
		t.Fatalf("created and updated timestamps differ: created=%v updated=%v", created.CreatedAt.Time, created.UpdatedAt.Time)
	}

	list, err := repository.List(ctx, ownerA, title, 10, 0)
	if err != nil {
		t.Fatalf("list todos: %v", err)
	}
	if len(list) != 1 || list[0].ID != created.ID {
		t.Fatalf("unexpected list result: %+v", list)
	}
	if list[0].Status != StatusNotStarted {
		t.Fatalf("listed status=%q", list[0].Status)
	}
	second, err := repository.Create(ctx, ownerA, title, StatusNotStarted, 0)
	if err != nil {
		t.Fatalf("create second todo: %v", err)
	}
	defer func() { _ = repository.Delete(ctx, ownerA, second.ID) }()
	if second.Position <= created.Position {
		t.Fatalf("position order: first=%d second=%d", created.Position, second.Position)
	}
	if err := repository.Move(ctx, ownerA, second.ID, &created.ID); err != nil {
		t.Fatalf("move before first: %v", err)
	}
	ordered, err := repository.List(ctx, ownerA, title, 10, 0)
	if err != nil || len(ordered) != 2 || ordered[0].ID != second.ID || ordered[1].ID != created.ID {
		t.Fatalf("reordered todos=%+v err=%v", ordered, err)
	}
	if err := repository.Move(ctx, ownerB, second.ID, nil); !errors.Is(err, pgx.ErrNoRows) {
		t.Fatalf("other owner must not move todo: %v", err)
	}
	if err := repository.Move(ctx, ownerA, second.ID, nil); err != nil {
		t.Fatalf("move to end: %v", err)
	}
	ordered, err = repository.List(ctx, ownerA, title, 10, 0)
	if err != nil || ordered[1].ID != second.ID {
		t.Fatalf("append order=%+v err=%v", ordered, err)
	}
	if _, err := repository.Update(ctx, ownerA, second.ID, title, StatusInProgress); err != nil {
		t.Fatalf("move second todo to in progress: %v", err)
	}
	if _, err := repository.Update(ctx, ownerA, created.ID, title, StatusInProgress); err != nil {
		t.Fatalf("move first todo to in progress: %v", err)
	}
	if err := repository.Move(ctx, ownerA, created.ID, &second.ID); err != nil {
		t.Fatalf("reorder in-progress todos: %v", err)
	}
	inProgress, err := repository.List(ctx, ownerA, title, 10, 0)
	if err != nil || len(inProgress) != 2 || inProgress[0].ID != created.ID || inProgress[1].ID != second.ID {
		t.Fatalf("reordered in-progress todos=%+v err=%v", inProgress, err)
	}
	_, err = pool.Exec(ctx, "INSERT INTO todos (title, user_id, status) VALUES ($1, $2, $3)", title, pgtype.UUID{Bytes: ownerA, Valid: true}, "invalid")
	var statusErr *pgconn.PgError
	if !errors.As(err, &statusErr) || statusErr.Code != "23514" {
		t.Fatalf("invalid status must be rejected by DB CHECK: %v", err)
	}
	otherList, err := repository.List(ctx, ownerB, title, 10, 0)
	if err != nil || len(otherList) != 0 {
		t.Fatalf("other user list=%+v err=%v", otherList, err)
	}
	if _, err := repository.Update(ctx, ownerB, created.ID, "forbidden", ""); !errors.Is(err, pgx.ErrNoRows) {
		t.Fatalf("other user update: %v", err)
	}
	if err := repository.Delete(ctx, ownerB, created.ID); !errors.Is(err, pgx.ErrNoRows) {
		t.Fatalf("other user delete: %v", err)
	}
	_, err = pool.Exec(ctx, "INSERT INTO todos (title) VALUES ($1)", title)
	var pgErr *pgconn.PgError
	if !errors.As(err, &pgErr) || pgErr.Code != "23502" {
		t.Fatalf("ownerless todo must be rejected with NOT NULL violation: %v", err)
	}

	time.Sleep(2 * time.Millisecond)
	updatedTitle := title + "-updated"
	updated, err := repository.Update(ctx, ownerA, created.ID, updatedTitle, StatusCompleted)
	if err != nil {
		t.Fatalf("update todo: %v", err)
	}
	if updated.Title != updatedTitle || !updated.UpdatedAt.Valid || !updated.UpdatedAt.Time.After(created.UpdatedAt.Time) {
		t.Fatalf("unexpected updated todo: created=%+v updated=%+v", created, updated)
	}
	if updated.Status != StatusCompleted {
		t.Fatalf("updated status=%q", updated.Status)
	}
	if err := repository.Move(ctx, ownerA, second.ID, &created.ID); !errors.Is(err, ErrInvalidPosition) {
		t.Fatalf("cross-status anchor must fail: %v", err)
	}
	retained, err := repository.Update(ctx, ownerA, created.ID, updatedTitle, "")
	if err != nil || retained.Status != StatusCompleted {
		t.Fatalf("retained status=%q err=%v", retained.Status, err)
	}
	time.Sleep(2 * time.Millisecond)
	if _, err := repository.Update(ctx, ownerA, second.ID, title, StatusCompleted); err != nil {
		t.Fatalf("complete second todo: %v", err)
	}
	completed, err := repository.List(ctx, ownerA, title, 10, 0)
	if err != nil || len(completed) != 2 || completed[0].ID != created.ID || completed[1].ID != second.ID {
		t.Fatalf("completed todos=%+v err=%v", completed, err)
	}
	if err := repository.Move(ctx, ownerA, second.ID, &created.ID); err != nil {
		t.Fatalf("reorder completed todos: %v", err)
	}
	completed, err = repository.List(ctx, ownerA, title, 10, 0)
	if err != nil || completed[0].ID != second.ID || completed[1].ID != created.ID {
		t.Fatalf("reordered completed todos=%+v err=%v", completed, err)
	}
	if err := repository.Move(ctx, ownerA, created.ID, &second.ID); err != nil {
		t.Fatalf("move between two completed tasks: %v", err)
	}

	if err := repository.Delete(ctx, ownerA, created.ID); err != nil {
		t.Fatalf("delete todo: %v", err)
	}
	deleted = true
	if _, err := repository.Update(ctx, ownerA, created.ID, "deleted", ""); err == nil {
		t.Fatal("expected update after delete to fail")
	}
}
