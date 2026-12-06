package todo

import service "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/service/todo"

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
