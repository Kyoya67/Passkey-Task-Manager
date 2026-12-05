package auth

import (
	"encoding/json"
	"errors"
	"io"
	"mime"
	"net/http"

	"github.com/labstack/echo/v4"

	"github.com/catechlounge/kyoya67-todo/backend/internal/openapi"
	authService "github.com/catechlounge/kyoya67-todo/backend/internal/service/auth"
)

func (h *Handler) BeginRegistration(c echo.Context) error {
	if h.service == nil {
		return c.NoContent(http.StatusServiceUnavailable)
	}
	if err := h.checkOrigin(c); err != nil {
		return err
	}
	mediaType, _, err := mime.ParseMediaType(c.Request().Header.Get(echo.HeaderContentType))
	if err != nil || mediaType != echo.MIMEApplicationJSON {
		return c.NoContent(http.StatusUnsupportedMediaType)
	}
	var request openapi.BeginRegistrationRequest
	decoder := json.NewDecoder(http.MaxBytesReader(c.Response(), c.Request().Body, 1<<10))
	if err := decoder.Decode(&request); err != nil {
		return c.NoContent(http.StatusBadRequest)
	}
	if err := decoder.Decode(new(any)); err != io.EOF {
		return c.NoContent(http.StatusBadRequest)
	}
	c.Response().Header().Set("Cache-Control", "no-store")
	token, options, err := h.service.BeginRegistration(c.Request().Context(), request.Name)
	if err != nil {
		if errors.Is(err, authService.ErrInvalidPasskeyName) {
			return c.NoContent(http.StatusBadRequest)
		}
		return c.NoContent(http.StatusServiceUnavailable)
	}
	return c.JSON(http.StatusOK, openapi.RegistrationOptions{RegistrationId: token, Options: *options})
}

func (h *Handler) FinishRegistration(c echo.Context) error {
	if err := h.checkOrigin(c); err != nil {
		return err
	}
	if h.service == nil {
		return c.NoContent(http.StatusServiceUnavailable)
	}
	mediaType, _, err := mime.ParseMediaType(c.Request().Header.Get(echo.HeaderContentType))
	if err != nil || mediaType != echo.MIMEApplicationJSON {
		return c.NoContent(http.StatusUnsupportedMediaType)
	}
	var request openapi.FinishRegistrationJSONRequestBody
	decoder := json.NewDecoder(c.Request().Body)
	if err := decoder.Decode(&request); err != nil {
		return c.NoContent(http.StatusBadRequest)
	}
	if err := decoder.Decode(new(any)); err != io.EOF {
		return c.NoContent(http.StatusBadRequest)
	}
	if request.RegistrationId == "" {
		return c.NoContent(http.StatusBadRequest)
	}
	parsed, err := request.Credential.Parse()
	if err != nil {
		return c.NoContent(http.StatusBadRequest)
	}
	token, err := h.service.FinishRegistration(c.Request().Context(), request.RegistrationId, parsed)
	if err != nil {
		if errors.Is(err, authService.ErrInvalidRegistration) {
			return c.NoContent(http.StatusBadRequest)
		}
		return c.NoContent(http.StatusServiceUnavailable)
	}
	h.setSessionCookie(c, token)
	return c.NoContent(http.StatusNoContent)
}
