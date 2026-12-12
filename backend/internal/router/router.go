package router

import (
	"github.com/labstack/echo/v4"

	authHandler "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/handler/auth"
	goalHandler "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/handler/goal"
	todoHandler "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/handler/todo"
	"github.com/Kyoya67/Passkey-Task-Manager/backend/internal/openapi"
)

type handlers struct {
	*todoRoutes
	*authRoutes
	*goalRoutes
}

type todoRoutes struct{ *todoHandler.Handler }
type authRoutes struct{ *authHandler.Handler }
type goalRoutes struct{ *goalHandler.Handler }

var _ openapi.ServerInterface = (*handlers)(nil)

func Register(e *echo.Echo, todoHandler *todoHandler.Handler, authHandler *authHandler.Handler, goalHandlers ...*goalHandler.Handler) {
	var goalInstance *goalHandler.Handler
	if len(goalHandlers) > 0 && goalHandlers[0] != nil {
		goalInstance = goalHandlers[0]
	} else {
		goalInstance = goalHandler.NewHandler(nil)
	}
	openapi.RegisterHandlers(e, &handlers{
		todoRoutes: &todoRoutes{Handler: todoHandler},
		authRoutes: &authRoutes{Handler: authHandler},
		goalRoutes: &goalRoutes{Handler: goalInstance},
	})
}
