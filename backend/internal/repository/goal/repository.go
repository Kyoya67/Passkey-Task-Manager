package goal

import (
	"context"

	sqlc "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/database/sqlc"
	"github.com/jackc/pgx/v5/pgtype"
)

type queryer interface {
	CreateGoal(context.Context, sqlc.CreateGoalParams) (sqlc.Goal, error)
	ListGoals(context.Context, pgtype.UUID) ([]sqlc.Goal, error)
	GetGoal(context.Context, sqlc.GetGoalParams) (sqlc.Goal, error)
	UpdateGoal(context.Context, sqlc.UpdateGoalParams) (sqlc.Goal, error)
	UpdateGoalAchievement(context.Context, sqlc.UpdateGoalAchievementParams) (sqlc.Goal, error)
	DeleteGoal(context.Context, sqlc.DeleteGoalParams) error
}

type Repository struct{ queries queryer }

func NewRepository(queries queryer) *Repository { return &Repository{queries: queries} }
func owner(id [16]byte) pgtype.UUID             { return pgtype.UUID{Bytes: id, Valid: true} }
func (r *Repository) Create(ctx context.Context, id [16]byte, name, color string, start, due pgtype.Date) (sqlc.Goal, error) {
	return r.queries.CreateGoal(ctx, sqlc.CreateGoalParams{OwnerID: owner(id), Name: name, Color: color, StartDate: start, DueDate: due})
}
func (r *Repository) List(ctx context.Context, id [16]byte) ([]sqlc.Goal, error) {
	return r.queries.ListGoals(ctx, owner(id))
}
func (r *Repository) Get(ctx context.Context, id [16]byte, goalID int64) (sqlc.Goal, error) {
	return r.queries.GetGoal(ctx, sqlc.GetGoalParams{OwnerID: owner(id), GoalID: goalID})
}
func (r *Repository) Update(ctx context.Context, id [16]byte, goalID int64, name, color string, start, due pgtype.Date) (sqlc.Goal, error) {
	return r.queries.UpdateGoal(ctx, sqlc.UpdateGoalParams{OwnerID: owner(id), GoalID: goalID, Name: name, Color: color, StartDate: start, DueDate: due})
}
func (r *Repository) UpdateAchievement(ctx context.Context, id [16]byte, goalID int64, date pgtype.Date) (sqlc.Goal, error) {
	return r.queries.UpdateGoalAchievement(ctx, sqlc.UpdateGoalAchievementParams{OwnerID: owner(id), GoalID: goalID, AchievedOn: date})
}
func (r *Repository) Delete(ctx context.Context, id [16]byte, goalID int64) error {
	return r.queries.DeleteGoal(ctx, sqlc.DeleteGoalParams{OwnerID: owner(id), GoalID: goalID})
}
