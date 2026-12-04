package todo

import service "github.com/catechlounge/kyoya67-todo/backend/internal/service/todo"

const (
	StatusNotStarted = service.StatusNotStarted
	StatusInProgress = service.StatusInProgress
	StatusCompleted  = service.StatusCompleted
	PriorityHigh     = service.PriorityHigh
	PriorityMedium   = service.PriorityMedium
	PriorityLow      = service.PriorityLow
)

var (
	ErrInvalidTitle         = service.ErrInvalidTitle
	ErrInvalidStatus        = service.ErrInvalidStatus
	ErrInvalidPriorityLevel = service.ErrInvalidPriorityLevel
	ErrInvalidPosition      = service.ErrInvalidPosition
	ErrNotFound             = service.ErrNotFound
)
