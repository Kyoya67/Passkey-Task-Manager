package router

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/go-webauthn/webauthn/protocol"
	"github.com/labstack/echo/v4"

	auth "github.com/catechlounge/kyoya67-todo/backend/internal/handler/auth"
	todo "github.com/catechlounge/kyoya67-todo/backend/internal/handler/todo"
	"github.com/catechlounge/kyoya67-todo/backend/internal/openapi"
)

type registrationService struct{}

func (registrationService) BeginRegistration(context.Context, string) (string, *protocol.CredentialCreation, error) {
	return "token", &protocol.CredentialCreation{}, nil
}
func (registrationService) FinishRegistration(context.Context, string, *protocol.ParsedCredentialCreationData) (string, error) {
	return "session-token", nil
}

func TestRegister(t *testing.T) {
	e := echo.New()
	Register(e, todo.NewHandler(nil), auth.NewHandler(registrationService{}, nil, "http://localhost:3000"))
	for _, tc := range []struct {
		method, path string
		status       int
	}{
		{http.MethodGet, "/health", http.StatusOK},
		{http.MethodPost, "/auth/registration/begin", http.StatusOK},
		{http.MethodPost, "/auth/registration/finish", http.StatusUnsupportedMediaType},
	} {
		body := ""
		if tc.path == "/auth/registration/begin" {
			body = `{"name":"Router Test"}`
		}
		req := httptest.NewRequest(tc.method, tc.path, strings.NewReader(body))
		req.Header.Set("Origin", "http://localhost:3000")
		if tc.path == "/auth/registration/begin" {
			req.Header.Set("Content-Type", "application/json")
		}
		res := httptest.NewRecorder()
		e.ServeHTTP(res, req)
		if res.Code != tc.status {
			t.Fatalf("%s: status %d, want %d", tc.path, res.Code, tc.status)
		}
	}
	spec, err := openapi.GetSpec()
	if err != nil {
		t.Fatal(err)
	}
	if err := spec.Validate(context.Background()); err != nil {
		t.Fatalf("invalid OpenAPI: %v", err)
	}
	loginFound, logoutFound, todoFound := false, false, false
	for _, route := range e.Routes() {
		if route.Path == "/auth/login/begin" && route.Method == http.MethodPost {
			loginFound = true
		}
		if route.Path == "/auth/logout" && route.Method == http.MethodPost {
			logoutFound = true
		}
		if route.Path == "/todos" && route.Method == http.MethodGet {
			todoFound = true
		}
	}
	if !loginFound || !logoutFound || !todoFound {
		t.Fatalf("missing routes: login=%t logout=%t todo=%t", loginFound, logoutFound, todoFound)
	}
}
