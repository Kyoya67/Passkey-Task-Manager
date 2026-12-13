package todo

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgtype"
	"github.com/labstack/echo/v4"

	sqlc "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/database/sqlc"
	"github.com/Kyoya67/Passkey-Task-Manager/backend/internal/middleware"
	"github.com/Kyoya67/Passkey-Task-Manager/backend/internal/openapi"
)

var testUserID = [16]byte{1}

type fakeService struct {
	createFn           func(context.Context, [16]byte, string, string, int64) (sqlc.Todo, error)
	listFn             func(context.Context, [16]byte, string, int32, int32) ([]sqlc.Todo, error)
	updateFn           func(context.Context, [16]byte, int64, string, string) (sqlc.Todo, error)
	deleteFn           func(context.Context, [16]byte, int64) error
	moveFn             func(context.Context, [16]byte, int64, *int64) error
	recordCompletedFn  func(context.Context, [16]byte, time.Time) (int64, error)
	updateCompletionFn func(context.Context, [16]byte, int64, string, time.Time) (sqlc.Todo, error)
}

func (f *fakeService) Create(ctx context.Context, userID [16]byte, title, status string, goalID int64, planned ...time.Time) (sqlc.Todo, error) {
	return f.createFn(ctx, userID, title, status, goalID)
}

func (f *fakeService) List(ctx context.Context, userID [16]byte, title string, limit, offset int32) ([]sqlc.Todo, error) {
	return f.listFn(ctx, userID, title, limit, offset)
}

func (f *fakeService) Update(ctx context.Context, userID [16]byte, id int64, title, status string, planned ...time.Time) (sqlc.Todo, error) {
	return f.updateFn(ctx, userID, id, title, status)
}

func (f *fakeService) Delete(ctx context.Context, userID [16]byte, id int64) error {
	return f.deleteFn(ctx, userID, id)
}

func (f *fakeService) Move(ctx context.Context, userID [16]byte, id int64, beforeID *int64) error {
	if f.moveFn == nil {
		return nil
	}
	return f.moveFn(ctx, userID, id, beforeID)
}

func (f *fakeService) RecordCompleted(ctx context.Context, userID [16]byte, date time.Time) (int64, error) {
	if f.recordCompletedFn == nil {
		return 0, nil
	}
	return f.recordCompletedFn(ctx, userID, date)
}
func (f *fakeService) UpdateCompletion(ctx context.Context, userID [16]byte, id int64, title string, date time.Time) (sqlc.Todo, error) {
	if f.updateCompletionFn == nil {
		return sqlc.Todo{}, nil
	}
	return f.updateCompletionFn(ctx, userID, id, title, date)
}

func newHandlerContext(method, target, body string) (echo.Context, *httptest.ResponseRecorder) {
	e := echo.New()
	request := httptest.NewRequest(method, target, strings.NewReader(body))
	request = request.WithContext(middleware.WithUserID(request.Context(), testUserID))
	request.Header.Set(echo.HeaderContentType, echo.MIMEApplicationJSON)
	response := httptest.NewRecorder()
	return e.NewContext(request, response), response
}

func TestHandlerGetHealth(t *testing.T) {
	handler := NewHandler(&fakeService{})
	ctx, response := newHandlerContext(http.MethodGet, "/health", "")

	if err := handler.GetHealth(ctx); err != nil {
		t.Fatal(err)
	}
	if response.Code != http.StatusOK || response.Body.String() != `{"status":"ok"}
` {
		t.Fatalf("status=%d body=%q", response.Code, response.Body.String())
	}
}

func TestHandlerCompletionEndpoints(t *testing.T) {
	h := NewHandler(&fakeService{
		recordCompletedFn: func(_ context.Context, id [16]byte, d time.Time) (int64, error) {
			if id != testUserID || d.IsZero() {
				t.Fatal("record arguments")
			}
			return 2, nil
		},
		updateCompletionFn: func(_ context.Context, id [16]byte, todoID int64, title string, d time.Time) (sqlc.Todo, error) {
			if id != testUserID || todoID != 3 || title != "updated" || d.IsZero() {
				t.Fatal("completion arguments")
			}
			return sqlc.Todo{ID: todoID, Title: title}, nil
		},
	})
	c, w := newHandlerContext(http.MethodPost, "/todos/complete", "")
	if err := h.RecordCompletedTodos(c); err != nil || w.Code != http.StatusOK {
		t.Fatalf("record err=%v status=%d", err, w.Code)
	}
	c, w = newHandlerContext(http.MethodPut, "/todos/3/completion", `{"title":"updated","completedOn":"2026-12-11"}`)
	if err := h.UpdateTodoCompletion(c, 3); err != nil || w.Code != http.StatusOK {
		t.Fatalf("update err=%v status=%d", err, w.Code)
	}
}

func TestHandlerRejectsMissingAuthenticatedUser(t *testing.T) {
	handler := NewHandler(&fakeService{})
	for _, tc := range []struct {
		method, target, body string
		call                 func(echo.Context) error
	}{
		{http.MethodPost, "/todos", `{"title":"todo"}`, handler.CreateTodo},
		{http.MethodGet, "/todos", "", func(c echo.Context) error { return handler.ListTodos(c, openapi.ListTodosParams{}) }},
		{http.MethodPut, "/todos/1", `{"title":"todo"}`, func(c echo.Context) error { return handler.UpdateTodo(c, 1) }},
		{http.MethodDelete, "/todos/1", "", func(c echo.Context) error { return handler.DeleteTodo(c, 1) }},
	} {
		ctx, response := newHandlerContext(tc.method, tc.target, tc.body)
		ctx.SetRequest(ctx.Request().WithContext(context.Background()))
		if err := tc.call(ctx); err != nil {
			t.Fatal(err)
		}
		if response.Code != http.StatusUnauthorized {
			t.Fatalf("%s: status=%d", tc.method, response.Code)
		}
	}
}

func TestHandlerCreate(t *testing.T) {
	t.Run("requires planned date", func(t *testing.T) {
		handler := NewHandler(&fakeService{})
		ctx, response := newHandlerContext(http.MethodPost, "/todos", `{"title":"todo","goalId":1}`)
		if err := handler.CreateTodo(ctx); err != nil || response.Code != http.StatusBadRequest {
			t.Fatalf("err=%v code=%d", err, response.Code)
		}
	})
	t.Run("passes status", func(t *testing.T) {
		handler := NewHandler(&fakeService{createFn: func(_ context.Context, _ [16]byte, _, status string, _ int64) (sqlc.Todo, error) {
			if status != StatusCompleted {
				t.Fatalf("status=%q", status)
			}
			return sqlc.Todo{Status: status}, nil
		}})
		ctx, response := newHandlerContext(http.MethodPost, "/todos", `{"title":"todo","status":"completed","goalId":1,"plannedOn":"2026-12-13"}`)
		if err := handler.CreateTodo(ctx); err != nil || response.Code != http.StatusNoContent {
			t.Fatalf("err=%v code=%d", err, response.Code)
		}
		if response.Body.Len() != 0 {
			t.Fatalf("body=%q", response.Body.String())
		}
	})
	t.Run("rejects empty status", func(t *testing.T) {
		handler := NewHandler(&fakeService{})
		ctx, response := newHandlerContext(http.MethodPost, "/todos", `{"title":"todo","status":"","goalId":1}`)
		if err := handler.CreateTodo(ctx); err != nil || response.Code != http.StatusBadRequest {
			t.Fatalf("err=%v code=%d", err, response.Code)
		}
	})
	t.Run("returns bad request for invalid JSON", func(t *testing.T) {
		handler := NewHandler(&fakeService{createFn: func(context.Context, [16]byte, string, string, int64) (sqlc.Todo, error) { return sqlc.Todo{}, nil }})
		ctx, response := newHandlerContext(http.MethodPost, "/todos", "{")
		if err := handler.CreateTodo(ctx); err != nil {
			t.Fatal(err)
		}
		if response.Code != http.StatusBadRequest {
			t.Fatalf("status=%d", response.Code)
		}
	})

	for _, test := range []struct {
		name string
		err  error
		want int
	}{
		{name: "invalid title", err: ErrInvalidTitle, want: http.StatusBadRequest},
		{name: "invalid status", err: ErrInvalidStatus, want: http.StatusBadRequest},
		{name: "service error", err: errors.New("failed"), want: http.StatusServiceUnavailable},
		{name: "success", err: nil, want: http.StatusNoContent},
	} {
		t.Run(test.name, func(t *testing.T) {
			handler := NewHandler(&fakeService{createFn: func(_ context.Context, userID [16]byte, title, status string, _ int64) (sqlc.Todo, error) {
				if userID != testUserID || title != "todo" {
					t.Fatalf("user=%v title=%q", userID, title)
				}
				return sqlc.Todo{Title: title, Status: StatusNotStarted}, test.err
			}})
			ctx, response := newHandlerContext(http.MethodPost, "/todos", `{"title":"todo","goalId":1,"plannedOn":"2026-12-13"}`)
			if err := handler.CreateTodo(ctx); err != nil {
				t.Fatal(err)
			}
			if response.Code != test.want {
				t.Fatalf("status=%d want=%d", response.Code, test.want)
			}
		})
	}
}

func TestHandlerList(t *testing.T) {
	now := time.Date(2026, 10, 12, 0, 0, 0, 0, time.UTC)
	handler := NewHandler(&fakeService{listFn: func(_ context.Context, userID [16]byte, title string, limit, offset int32) ([]sqlc.Todo, error) {
		if userID != testUserID || title != "search" || limit != 10 || offset != 2 {
			t.Fatalf("user=%v title=%q limit=%d offset=%d", userID, title, limit, offset)
		}
		return []sqlc.Todo{{ID: 1, Title: "todo", Status: StatusInProgress, Position: 3, CreatedAt: pgtype.Timestamptz{Time: now, Valid: true}, UpdatedAt: pgtype.Timestamptz{Time: now, Valid: true}}}, nil
	}})
	title, limit, offset := "search", int32(10), int32(2)
	ctx, response := newHandlerContext(http.MethodGet, "/todos", "")
	if err := handler.ListTodos(ctx, openapi.ListTodosParams{Title: &title, Limit: &limit, Offset: &offset}); err != nil {
		t.Fatal(err)
	}
	if response.Code != http.StatusOK {
		t.Fatalf("status=%d", response.Code)
	}
	var body openapi.TodoListResponse
	if err := json.Unmarshal(response.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if len(body.Todos) != 1 || body.Todos[0].Id != 1 || body.Todos[0].Title != "todo" || body.Todos[0].Status != openapi.TodoStatus(StatusInProgress) || body.Todos[0].Position != 3 || !body.Todos[0].UpdatedAt.Equal(now) {
		t.Fatalf("body=%+v", body)
	}
}

func TestHandlerUpdateAndDelete(t *testing.T) {
	t.Run("passes status", func(t *testing.T) {
		handler := NewHandler(&fakeService{updateFn: func(_ context.Context, _ [16]byte, _ int64, _, status string) (sqlc.Todo, error) {
			if status != StatusInProgress {
				t.Fatalf("status=%q", status)
			}
			return sqlc.Todo{Status: status}, nil
		}})
		ctx, response := newHandlerContext(http.MethodPut, "/todos/1", `{"title":"todo","status":"in_progress","plannedOn":"2026-12-13"}`)
		if err := handler.UpdateTodo(ctx, 1); err != nil || response.Code != http.StatusNoContent {
			t.Fatalf("err=%v code=%d", err, response.Code)
		}
		if response.Body.Len() != 0 {
			t.Fatalf("body=%q", response.Body.String())
		}
	})
	for _, test := range []struct {
		name string
		err  error
		want int
	}{
		{name: "invalid title", err: ErrInvalidTitle, want: http.StatusBadRequest},
		{name: "invalid status", err: ErrInvalidStatus, want: http.StatusBadRequest},
		{name: "not found", err: ErrNotFound, want: http.StatusNotFound},
		{name: "service error", err: errors.New("failed"), want: http.StatusServiceUnavailable},
		{name: "success", err: nil, want: http.StatusNoContent},
	} {
		t.Run("update "+test.name, func(t *testing.T) {
			handler := NewHandler(&fakeService{updateFn: func(_ context.Context, userID [16]byte, id int64, title, status string) (sqlc.Todo, error) {
				if userID != testUserID || id != 1 || title != "updated" {
					t.Fatalf("user=%v id=%d title=%q", userID, id, title)
				}
				return sqlc.Todo{ID: id, Title: title, Status: StatusNotStarted}, test.err
			}})
			ctx, response := newHandlerContext(http.MethodPut, "/todos/1", `{"title":"updated","plannedOn":"2026-12-13"}`)
			if err := handler.UpdateTodo(ctx, 1); err != nil {
				t.Fatal(err)
			}
			if response.Code != test.want {
				t.Fatalf("status=%d want=%d", response.Code, test.want)
			}
		})

		if test.name == "invalid status" {
			continue
		}
		t.Run("delete "+test.name, func(t *testing.T) {
			handler := NewHandler(&fakeService{deleteFn: func(_ context.Context, userID [16]byte, id int64) error {
				if userID != testUserID || id != 1 {
					t.Fatalf("user=%v id=%d", userID, id)
				}
				return test.err
			}})
			ctx, response := newHandlerContext(http.MethodDelete, "/todos/1", "")
			if err := handler.DeleteTodo(ctx, 1); err != nil {
				t.Fatal(err)
			}
			if response.Code != test.want && (test.name != "invalid title" || response.Code != http.StatusServiceUnavailable) && (test.name != "success" || response.Code != http.StatusNoContent) {
				t.Fatalf("status=%d want=%d", response.Code, test.want)
			}
		})
	}
}

func TestHandlerMove(t *testing.T) {
	beforeID := int64(2)
	handler := NewHandler(&fakeService{moveFn: func(_ context.Context, userID [16]byte, id int64, before *int64) error {
		if userID != testUserID || id != 1 || before == nil || *before != beforeID {
			t.Fatalf("move user=%v id=%d before=%v", userID, id, before)
		}
		return nil
	}})
	ctx, response := newHandlerContext(http.MethodPut, "/todos/1/position", `{"beforeId":2}`)
	if err := handler.ReorderTodo(ctx, 1); err != nil || response.Code != http.StatusNoContent || response.Body.Len() != 0 {
		t.Fatalf("err=%v status=%d body=%q", err, response.Code, response.Body.String())
	}
	for _, tc := range []struct {
		name string
		err  error
		want int
	}{
		{"invalid", ErrInvalidPosition, http.StatusBadRequest},
		{"missing", ErrNotFound, http.StatusNotFound},
		{"database", errors.New("db"), http.StatusServiceUnavailable},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h := NewHandler(&fakeService{moveFn: func(context.Context, [16]byte, int64, *int64) error { return tc.err }})
			ctx, response := newHandlerContext(http.MethodPut, "/todos/1/position", `{}`)
			if err := h.ReorderTodo(ctx, 1); err != nil || response.Code != tc.want {
				t.Fatalf("err=%v status=%d", err, response.Code)
			}
		})
	}
}

func TestHandlerServiceFailureLogging(t *testing.T) {
	privateErr := errors.New("private SQL detail")
	service := &fakeService{
		createFn: func(context.Context, [16]byte, string, string, int64) (sqlc.Todo, error) {
			return sqlc.Todo{}, privateErr
		},
		listFn: func(context.Context, [16]byte, string, int32, int32) ([]sqlc.Todo, error) {
			return nil, privateErr
		},
		updateFn: func(context.Context, [16]byte, int64, string, string) (sqlc.Todo, error) {
			return sqlc.Todo{}, privateErr
		},
		deleteFn: func(context.Context, [16]byte, int64) error { return privateErr },
	}
	handler := NewHandler(service)
	for _, tc := range []struct {
		operation, method, target, body string
		call                            func(echo.Context) error
	}{
		{"create", http.MethodPost, "/todos", `{"title":"private title","goalId":1,"plannedOn":"2026-12-13"}`, handler.CreateTodo},
		{"list", http.MethodGet, "/todos", "", func(c echo.Context) error { return handler.ListTodos(c, openapi.ListTodosParams{}) }},
		{"update", http.MethodPut, "/todos/1", `{"title":"private title","plannedOn":"2026-12-13"}`, func(c echo.Context) error { return handler.UpdateTodo(c, 1) }},
		{"delete", http.MethodDelete, "/todos/1", "", func(c echo.Context) error { return handler.DeleteTodo(c, 1) }},
	} {
		t.Run(tc.operation, func(t *testing.T) {
			ctx, response := newHandlerContext(tc.method, tc.target, tc.body)
			var logs bytes.Buffer
			ctx.Echo().Logger.SetOutput(&logs)
			if err := tc.call(ctx); err != nil {
				t.Fatal(err)
			}
			if response.Code != http.StatusServiceUnavailable || response.Body.Len() != 0 {
				t.Fatalf("status=%d body=%q", response.Code, response.Body.String())
			}
			if !strings.Contains(logs.String(), "operation="+tc.operation+" stage=service") {
				t.Fatalf("missing diagnostic label: %q", logs.String())
			}
			if strings.Contains(logs.String(), "private") {
				t.Fatalf("sensitive data leaked to logs: %q", logs.String())
			}
		})
	}
}

func TestToTodoBoardFields(t *testing.T) {
	date := time.Date(2026, 12, 10, 0, 0, 0, 0, time.UTC)
	task := sqlc.Todo{GoalID: pgtype.Int8{Int64: 42, Valid: true}, CompletedOn: pgtype.Date{Time: date, Valid: true}}
	got := toTodo(task)
	if got.GoalId == nil || *got.GoalId != 42 || got.CompletedOn == nil || !got.CompletedOn.Equal(date) {
		t.Fatalf("unexpected board fields: %+v", got)
	}
	empty := toTodo(sqlc.Todo{})
	if empty.GoalId != nil || empty.CompletedOn != nil {
		t.Fatalf("unexpected optional values: %+v", empty)
	}
}
