package todo

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	sqlc "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/database/sqlc"
	service "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/service/todo"
)

type Repository struct {
	queries todoQueries
	db      transactionStarter
}

type transactionStarter interface {
	Begin(context.Context) (pgx.Tx, error)
}

type todoQueries interface {
	CreateTodo(context.Context, sqlc.CreateTodoParams) (sqlc.Todo, error)
	ListTodos(context.Context, sqlc.ListTodosParams) ([]sqlc.Todo, error)
	UpdateTodo(context.Context, sqlc.UpdateTodoParams) (sqlc.Todo, error)
	DeleteTodo(context.Context, sqlc.DeleteTodoParams) (int64, error)
	UpdateTodoCompletion(context.Context, sqlc.UpdateTodoCompletionParams) (sqlc.Todo, error)
}

func NewRepository(queries todoQueries, db transactionStarter) *Repository {
	return &Repository{
		queries: queries,
		db:      db,
	}
}

func (r *Repository) Move(ctx context.Context, userID [16]byte, id int64, beforeID *int64) error {
	if r.db == nil {
		return errors.New("todo transaction database is not configured")
	}
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	owner := pgtype.UUID{Bytes: userID, Valid: true}
	var locked [16]byte
	if err := tx.QueryRow(ctx, "SELECT id FROM users WHERE id = $1 FOR UPDATE", owner).Scan(&locked); err != nil {
		return err
	}
	var status string
	if err := tx.QueryRow(ctx, "SELECT status FROM todos WHERE id = $1 AND user_id = $2", id, owner).Scan(&status); err != nil {
		return err
	}
	rows, err := tx.Query(ctx, "SELECT id FROM todos WHERE user_id = $1 AND status = $2 ORDER BY position, id", owner, status)
	if err != nil {
		return err
	}
	var ids []int64
	for rows.Next() {
		var itemID int64
		if err := rows.Scan(&itemID); err != nil {
			rows.Close()
			return err
		}
		if itemID != id {
			ids = append(ids, itemID)
		}
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return err
	}
	index := len(ids)
	if beforeID != nil {
		if *beforeID == id {
			return tx.Commit(ctx)
		}
		index = -1
		for i, itemID := range ids {
			if itemID == *beforeID {
				index = i
				break
			}
		}
		if index < 0 {
			return service.ErrInvalidPosition
		}
	}
	ids = append(ids, 0)
	copy(ids[index+1:], ids[index:])
	ids[index] = id
	_, err = tx.Exec(ctx, `UPDATE todos AS todo SET position = ordered.position
		FROM unnest($1::bigint[]) WITH ORDINALITY AS ordered(id, position)
		WHERE todo.id = ordered.id AND todo.user_id = $2 AND todo.status = $3`, ids, owner, status)
	if err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (r *Repository) Create(
	ctx context.Context,
	userID [16]byte,
	title, status string,
	goalID int64,
	planned ...time.Time,
) (sqlc.Todo, error) {
	return r.queries.CreateTodo(ctx, sqlc.CreateTodoParams{Title: title, OwnerID: pgtype.UUID{Bytes: userID, Valid: true}, Status: status, GoalID: goalID, PlannedOn: plannedDate(planned)})
}

func plannedDate(d []time.Time) pgtype.Date {
	if len(d) == 0 {
		return pgtype.Date{}
	}
	return pgtype.Date{Time: d[0], Valid: true}
}

func (r *Repository) List(ctx context.Context, userID [16]byte, title string, limit, offset int32) ([]sqlc.Todo, error) {
	return r.queries.ListTodos(ctx, sqlc.ListTodosParams{
		OwnerID:    pgtype.UUID{Bytes: userID, Valid: true},
		Title:      title,
		PageLimit:  limit,
		PageOffset: offset,
	})
}

func (r *Repository) Update(ctx context.Context, userID [16]byte, id int64, title, status string, planned ...time.Time) (sqlc.Todo, error) {
	return r.queries.UpdateTodo(ctx, sqlc.UpdateTodoParams{TodoID: id, OwnerID: pgtype.UUID{Bytes: userID, Valid: true}, Title: title, Status: status, PlannedOn: plannedDate(planned)})
}

func (r *Repository) Delete(ctx context.Context, userID [16]byte, id int64) error {
	_, err := r.queries.DeleteTodo(ctx, sqlc.DeleteTodoParams{TodoID: id, OwnerID: pgtype.UUID{Bytes: userID, Valid: true}})
	return err
}

func (r *Repository) RecordCompleted(ctx context.Context, userID [16]byte, recordedOn time.Time) (int64, error) {
	if r.db == nil {
		return 0, errors.New("todo transaction database is not configured")
	}
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	owner := pgtype.UUID{Bytes: userID, Valid: true}
	var invalid bool
	invalid, err = sqlc.New(tx).HasOutOfPeriodCompletedTodos(ctx, sqlc.HasOutOfPeriodCompletedTodosParams{
		OwnerID:     owner,
		CompletedOn: pgtype.Date{Time: recordedOn, Valid: true},
	})
	if err != nil {
		return 0, err
	}
	if invalid {
		return 0, service.ErrDateOutsidePeriod
	}
	result, err := sqlc.New(tx).RecordCompletedTodosInPeriod(ctx, sqlc.RecordCompletedTodosInPeriodParams{
		OwnerID:     owner,
		CompletedOn: pgtype.Date{Time: recordedOn, Valid: true},
	})
	if err != nil {
		return 0, err
	}
	if err := tx.Commit(ctx); err != nil {
		return 0, err
	}
	return result, nil
}

func (r *Repository) UpdateCompletion(ctx context.Context, userID [16]byte, id int64, title string, completedOn time.Time) (sqlc.Todo, error) {
	return r.queries.UpdateTodoCompletion(ctx, sqlc.UpdateTodoCompletionParams{
		OwnerID: pgtype.UUID{Bytes: userID, Valid: true}, TodoID: id, Title: title,
		CompletedOn: pgtype.Date{Time: completedOn, Valid: true},
	})
}
