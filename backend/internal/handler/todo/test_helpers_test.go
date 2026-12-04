package todo

import service "github.com/catechlounge/kyoya67-todo/backend/internal/service/todo"

const (
	StatusNotStarted = service.StatusNotStarted
	StatusInProgress = service.StatusInProgress
	StatusCompleted  = service.StatusCompleted
)

var (
	ErrInvalidTitle    = service.ErrInvalidTitle
	ErrInvalidStatus   = service.ErrInvalidStatus
	ErrInvalidPosition = service.ErrInvalidPosition
	ErrNotFound        = service.ErrNotFound
)
