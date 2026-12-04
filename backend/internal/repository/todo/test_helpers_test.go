package todo

import service "github.com/catechlounge/kyoya67-todo/backend/internal/service/todo"

var testUserID = [16]byte{1}

const (
	StatusNotStarted = service.StatusNotStarted
	StatusInProgress = service.StatusInProgress
	StatusCompleted  = service.StatusCompleted
	PriorityHigh     = service.PriorityHigh
	PriorityMedium   = service.PriorityMedium
	PriorityLow      = service.PriorityLow
)

var ErrInvalidPosition = service.ErrInvalidPosition
