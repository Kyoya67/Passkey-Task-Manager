package auth

import service "github.com/catechlounge/kyoya67-todo/backend/internal/service/auth"

type Registration = service.Registration

var ErrInvalidLogin = service.ErrInvalidLogin
var ErrInvalidRegistration = service.ErrInvalidRegistration

const sessionLifetime = SessionLifetime
