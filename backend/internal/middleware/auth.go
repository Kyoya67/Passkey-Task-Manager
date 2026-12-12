package middleware

import (
	"context"
	"errors"
	"net/http"
	"strings"

	"github.com/labstack/echo/v4"

	authRepository "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/repository/auth"
)

type sessionLoader interface {
	Load(context.Context, string) ([16]byte, error)
}

type userIDContextKey struct{}

func requiresSession(path string) bool {
	return path == "/todos" || strings.HasPrefix(path, "/todos/") ||
		path == "/goals" || strings.HasPrefix(path, "/goals/") || path == "/calendar"
}

func UserID(ctx context.Context) ([16]byte, bool) {
	id, ok := ctx.Value(userIDContextKey{}).([16]byte)
	return id, ok
}

func WithUserID(ctx context.Context, id [16]byte) context.Context {
	return context.WithValue(ctx, userIDContextKey{}, id)
}

func RequireTodoSession(sessions sessionLoader) echo.MiddlewareFunc {
	return func(next echo.HandlerFunc) echo.HandlerFunc {
		return func(c echo.Context) error {
			path := c.Request().URL.Path
			if c.Request().Method == http.MethodOptions || !requiresSession(path) {
				return next(c)
			}
			cookie, err := c.Cookie("todo_session")
			if err != nil || cookie.Value == "" {
				return c.NoContent(http.StatusUnauthorized)
			}
			id, err := sessions.Load(c.Request().Context(), cookie.Value)
			if errors.Is(err, authRepository.ErrSessionNotFound) {
				return c.NoContent(http.StatusUnauthorized)
			}
			if err != nil {
				c.Logger().Error("todo authentication failed: stage=session_store")
				return c.NoContent(http.StatusServiceUnavailable)
			}
			c.SetRequest(c.Request().WithContext(WithUserID(c.Request().Context(), id)))
			return next(c)
		}
	}
}
