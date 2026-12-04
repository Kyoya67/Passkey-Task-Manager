package auth

import (
	"context"
	"net/http"

	"github.com/go-webauthn/webauthn/protocol"
	"github.com/labstack/echo/v4"
)

type RegistrationService interface {
	BeginRegistration(context.Context, string) (string, *protocol.CredentialCreation, error)
	FinishRegistration(context.Context, string, *protocol.ParsedCredentialCreationData) error
}

type LoginService interface {
	BeginLogin(context.Context) (string, *protocol.CredentialAssertion, error)
	FinishLogin(context.Context, string, *protocol.ParsedCredentialAssertionData) (string, error)
	Logout(context.Context, string) error
}

type Handler struct {
	service      RegistrationService
	loginService LoginService
	origin       string
}

func NewHandler(service RegistrationService, loginService LoginService, origin string) *Handler {
	return &Handler{service: service, loginService: loginService, origin: origin}
}

func (h *Handler) checkOrigin(c echo.Context) error {
	if h.origin == "" || c.Request().Header.Get(echo.HeaderOrigin) != h.origin {
		return echo.NewHTTPError(http.StatusForbidden)
	}
	return nil
}
