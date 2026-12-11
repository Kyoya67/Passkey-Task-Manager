package goal

import (
	"context"
	"errors"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	sqlc "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/database/sqlc"
)

var (
	ErrInvalidName       = errors.New("goal name must not be empty")
	ErrInvalidColor      = errors.New("goal color must not be empty")
	ErrInvalidPeriod     = errors.New("goal start date must not be after due date")
	ErrDateOutsidePeriod = errors.New("date is outside goal period")
	ErrNotFound          = errors.New("goal not found")
)

type Repository interface {
	Create(context.Context, [16]byte, string, string, pgtype.Date, pgtype.Date) (sqlc.Goal, error)
	List(context.Context, [16]byte) ([]sqlc.Goal, error)
	Get(context.Context, [16]byte, int64) (sqlc.Goal, error)
	Update(context.Context, [16]byte, int64, string, string, pgtype.Date, pgtype.Date) (sqlc.Goal, error)
	UpdateAchievement(context.Context, [16]byte, int64, pgtype.Date) (sqlc.Goal, error)
	Delete(context.Context, [16]byte, int64) error
}

type Service struct{ repository Repository }

func NewService(repository Repository) *Service { return &Service{repository: repository} }

func validateInput(name, color string, startDate, dueDate pgtype.Date) error {
	if strings.TrimSpace(name) == "" {
		return ErrInvalidName
	}
	if strings.TrimSpace(color) == "" {
		return ErrInvalidColor
	}
	if !startDate.Valid || !dueDate.Valid || startDate.Time.After(dueDate.Time) {
		return ErrInvalidPeriod
	}
	return nil
}

func within(date pgtype.Date, goal sqlc.Goal) bool {
	return date.Valid && !date.Time.Before(goal.StartDate.Time) && !date.Time.After(goal.DueDate.Time)
}

func (s *Service) Create(ctx context.Context, userID [16]byte, name, color string, startDate, dueDate pgtype.Date) (sqlc.Goal, error) {
	if err := validateInput(name, color, startDate, dueDate); err != nil {
		return sqlc.Goal{}, err
	}
	return s.repository.Create(ctx, userID, name, color, startDate, dueDate)
}

func (s *Service) List(ctx context.Context, userID [16]byte) ([]sqlc.Goal, error) {
	return s.repository.List(ctx, userID)
}

func (s *Service) Update(ctx context.Context, userID [16]byte, id int64, name, color string, startDate, dueDate pgtype.Date) (sqlc.Goal, error) {
	if err := validateInput(name, color, startDate, dueDate); err != nil {
		return sqlc.Goal{}, err
	}
	goal, err := s.repository.Get(ctx, userID, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return sqlc.Goal{}, ErrNotFound
	}
	if err != nil {
		return sqlc.Goal{}, err
	}
	if goal.AchievedOn.Valid && (goal.AchievedOn.Time.Before(startDate.Time) || goal.AchievedOn.Time.After(dueDate.Time)) {
		return sqlc.Goal{}, ErrDateOutsidePeriod
	}
	return s.repository.Update(ctx, userID, id, name, color, startDate, dueDate)
}

func (s *Service) Achieve(ctx context.Context, userID [16]byte, id int64, achievedOn pgtype.Date) (sqlc.Goal, error) {
	goal, err := s.repository.Get(ctx, userID, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return sqlc.Goal{}, ErrNotFound
	}
	if err != nil {
		return sqlc.Goal{}, err
	}
	if !within(achievedOn, goal) {
		return sqlc.Goal{}, ErrDateOutsidePeriod
	}
	return s.repository.UpdateAchievement(ctx, userID, id, achievedOn)
}

func (s *Service) Delete(ctx context.Context, userID [16]byte, id int64) error {
	err := s.repository.Delete(ctx, userID, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNotFound
	}
	return err
}

func Date(t time.Time) pgtype.Date { return pgtype.Date{Time: t, Valid: true} }
