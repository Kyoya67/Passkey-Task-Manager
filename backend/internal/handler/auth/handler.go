package auth

import (
	"context"
	"net/http"
	"strings"

	"github.com/go-webauthn/webauthn/protocol"
	"github.com/labstack/echo/v4"

	authRepository "github.com/catechlounge/kyoya67-todo/backend/internal/repository/auth"
)

type RegistrationService interface {
	BeginRegistration(context.Context, string) (string, *protocol.CredentialCreation, error)
	FinishRegistration(context.Context, string, *protocol.ParsedCredentialCreationData) (string, error)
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

func (h *Handler) setSessionCookie(c echo.Context, token string) {
	http.SetCookie(c.Response(), &http.Cookie{
		Name: "todo_session", Value: token, Path: "/",
		MaxAge: int(authRepository.SessionLifetime.Seconds()), HttpOnly: true,
		Secure: strings.HasPrefix(h.origin, "https://"), SameSite: http.SameSiteStrictMode,
	})
	c.Response().Header().Set("Cache-Control", "no-store")
}
