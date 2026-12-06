package todo

import service "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/service/todo"

var testUserID = [16]byte{1}

const (
	StatusNotStarted = service.StatusNotStarted
	StatusInProgress = service.StatusInProgress
	StatusCompleted  = service.StatusCompleted
)

var ErrInvalidPosition = service.ErrInvalidPosition
