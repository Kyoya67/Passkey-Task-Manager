package todo

import (
	"context"
	"errors"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	sqlc "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/database/sqlc"
)

var (
	ErrInvalidTitle      = errors.New("title must not be empty")
	ErrInvalidStatus     = errors.New("invalid todo status")
	ErrInvalidPage       = errors.New("invalid pagination")
	ErrInvalidPosition   = errors.New("invalid todo position")
	ErrNotFound          = errors.New("todo not found")
	ErrInvalidGoal       = errors.New("invalid goal")
	ErrInvalidPlannedOn  = errors.New("open todo planned date is required")
	ErrDateOutsidePeriod = errors.New("todo date is outside goal period")
)

const (
	defaultTodoLimit int32 = 100
	maxTodoLimit     int32 = 1000
	StatusNotStarted       = "not_started"
	StatusInProgress       = "in_progress"
	StatusCompleted        = "completed"
)

type Repository interface {
	Create(context.Context, [16]byte, string, string, int64, ...time.Time) (sqlc.Todo, error)
	List(context.Context, [16]byte, string, int32, int32) ([]sqlc.Todo, error)
	Update(context.Context, [16]byte, int64, string, string, ...time.Time) (sqlc.Todo, error)
	Delete(context.Context, [16]byte, int64) error
	Move(context.Context, [16]byte, int64, *int64) error
	RecordCompleted(context.Context, [16]byte, time.Time) (int64, error)
	UpdateCompletion(context.Context, [16]byte, int64, string, time.Time) (sqlc.Todo, error)
}

type Service struct {
	repository Repository
}

func NewService(repository Repository) *Service {
	return &Service{repository: repository}
}

func (s *Service) RecordCompleted(ctx context.Context, userID [16]byte, recordedOn time.Time) (int64, error) {
	return s.repository.RecordCompleted(ctx, userID, recordedOn)
}

func (s *Service) UpdateCompletion(ctx context.Context, userID [16]byte, id int64, title string, completedOn time.Time) (sqlc.Todo, error) {
	if strings.TrimSpace(title) == "" {
		return sqlc.Todo{}, ErrInvalidTitle
	}
	if completedOn.IsZero() {
		return sqlc.Todo{}, ErrDateOutsidePeriod
	}
	todo, err := s.repository.UpdateCompletion(ctx, userID, id, title, completedOn)
	if errors.Is(err, pgx.ErrNoRows) {
		return sqlc.Todo{}, ErrNotFound
	}
	return todo, err
}

func normalizeStatus(status string) (string, error) {
	if status == "" {
		return StatusNotStarted, nil
	}
	switch status {
	case StatusNotStarted, StatusInProgress, StatusCompleted:
		return status, nil
	default:
		return "", ErrInvalidStatus
	}
}

func (s *Service) Create(ctx context.Context, userID [16]byte, title, status string, goalID int64, planned ...time.Time) (sqlc.Todo, error) {
	if strings.TrimSpace(title) == "" {
		return sqlc.Todo{}, ErrInvalidTitle
	}
	status, err := normalizeStatus(status)
	if err != nil {
		return sqlc.Todo{}, err
	}
	if goalID < 1 {
		return sqlc.Todo{}, ErrInvalidGoal
	}
	if len(planned) == 0 || planned[0].IsZero() {
		return sqlc.Todo{}, ErrInvalidPlannedOn
	}
	todo, err := s.repository.Create(ctx, userID, title, status, goalID, planned...)
	if errors.Is(err, pgx.ErrNoRows) {
		return sqlc.Todo{}, ErrInvalidGoal
	}
	return todo, err
}

func (s *Service) List(ctx context.Context, userID [16]byte, title string, limit, offset int32) ([]sqlc.Todo, error) {
	if limit == 0 {
		limit = defaultTodoLimit
	}
	if limit < 1 || limit > maxTodoLimit || offset < 0 {
		return nil, ErrInvalidPage
	}

	return s.repository.List(ctx, userID, title, limit, offset)
}

func (s *Service) Update(ctx context.Context, userID [16]byte, id int64, title, status string, planned ...time.Time) (sqlc.Todo, error) {
	if strings.TrimSpace(title) == "" {
		return sqlc.Todo{}, ErrInvalidTitle
	}
	if status != "" {
		if _, err := normalizeStatus(status); err != nil {
			return sqlc.Todo{}, err
		}
	}
	if status != StatusCompleted && (len(planned) == 0 || planned[0].IsZero()) {
		return sqlc.Todo{}, ErrInvalidPlannedOn
	}
	todo, err := s.repository.Update(ctx, userID, id, title, status, planned...)
	if errors.Is(err, pgx.ErrNoRows) {
		return sqlc.Todo{}, ErrNotFound
	}
	return todo, err
}

func (s *Service) Delete(ctx context.Context, userID [16]byte, id int64) error {
	err := s.repository.Delete(ctx, userID, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNotFound
	}
	return err
}

func (s *Service) Move(ctx context.Context, userID [16]byte, id int64, beforeID *int64) error {
	if id < 1 || (beforeID != nil && *beforeID < 1) {
		return ErrInvalidPosition
	}
	err := s.repository.Move(ctx, userID, id, beforeID)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNotFound
	}
	return err
}
