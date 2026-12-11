package goal

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	sqlc "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/database/sqlc"
	"github.com/Kyoya67/Passkey-Task-Manager/backend/internal/middleware"
	"github.com/Kyoya67/Passkey-Task-Manager/backend/internal/openapi"
	"github.com/labstack/echo/v4"
)

type fakeGoalService struct {
	create   func(context.Context, [16]byte, string, string, time.Time, time.Time) (sqlc.Goal, error)
	calendar func(context.Context, [16]byte, string) ([]sqlc.ListCalendarGoalsRow, []sqlc.ListCalendarTodoEventsRow, error)
}

func (f *fakeGoalService) Create(c context.Context, id [16]byte, n, col string, s, d time.Time) (sqlc.Goal, error) {
	return f.create(c, id, n, col, s, d)
}
func (*fakeGoalService) List(context.Context, [16]byte) ([]sqlc.Goal, error) { return nil, nil }
func (*fakeGoalService) Update(context.Context, [16]byte, int64, string, string, time.Time, time.Time) (sqlc.Goal, error) {
	return sqlc.Goal{}, nil
}
func (*fakeGoalService) Delete(context.Context, [16]byte, int64) error { return nil }
func (f *fakeGoalService) Calendar(c context.Context, id [16]byte, m string) ([]sqlc.ListCalendarGoalsRow, []sqlc.ListCalendarTodoEventsRow, error) {
	return f.calendar(c, id, m)
}

func goalContext(method, body string) (echo.Context, *httptest.ResponseRecorder) {
	e := echo.New()
	r := httptest.NewRequest(method, "/goals", strings.NewReader(body))
	r.Header.Set(echo.HeaderContentType, echo.MIMEApplicationJSON)
	r = r.WithContext(middleware.WithUserID(r.Context(), [16]byte{1}))
	w := httptest.NewRecorder()
	return e.NewContext(r, w), w
}

func TestHandlerCreateGoal(t *testing.T) {
	h := NewHandler(&fakeGoalService{create: func(_ context.Context, id [16]byte, n, c string, s, d time.Time) (sqlc.Goal, error) {
		if id != [16]byte{1} || n != "goal" || c != "blue" {
			t.Fatal(id, n, c)
		}
		return sqlc.Goal{ID: 1, Name: n, Color: c}, nil
	}})
	c, w := goalContext(http.MethodPost, `{"name":"goal","color":"blue","startDate":"2026-01-01","dueDate":"2026-01-02"}`)
	if err := h.CreateGoal(c); err != nil || w.Code != http.StatusCreated {
		t.Fatalf("err=%v status=%d", err, w.Code)
	}
}
func TestHandlerCalendarErrors(t *testing.T) {
	h := NewHandler(&fakeGoalService{calendar: func(context.Context, [16]byte, string) ([]sqlc.ListCalendarGoalsRow, []sqlc.ListCalendarTodoEventsRow, error) {
		return nil, nil, errors.New("db")
	}})
	c, w := goalContext(http.MethodGet, " ")
	if err := h.GetCalendar(c, openapi.GetCalendarParams{Month: "2026-01"}); err != nil || w.Code != http.StatusServiceUnavailable {
		t.Fatalf("err=%v status=%d", err, w.Code)
	}
}
