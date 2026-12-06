package router

import (
	"github.com/labstack/echo/v4"

	authHandler "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/handler/auth"
	todoHandler "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/handler/todo"
	"github.com/Kyoya67/Passkey-Task-Manager/backend/internal/openapi"
)

type handlers struct {
	*todoRoutes
	*authRoutes
}

type todoRoutes struct{ *todoHandler.Handler }
type authRoutes struct{ *authHandler.Handler }

var _ openapi.ServerInterface = (*handlers)(nil)

func Register(e *echo.Echo, todoHandler *todoHandler.Handler, authHandler *authHandler.Handler) {
	openapi.RegisterHandlers(e, &handlers{
		todoRoutes: &todoRoutes{Handler: todoHandler},
		authRoutes: &authRoutes{Handler: authHandler},
	})
}
