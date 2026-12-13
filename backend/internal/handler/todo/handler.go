package todo

import (
	"context"
	"errors"
	"net/http"
	"time"

	"github.com/labstack/echo/v4"
	openapi_types "github.com/oapi-codegen/runtime/types"

	sqlc "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/database/sqlc"
	"github.com/Kyoya67/Passkey-Task-Manager/backend/internal/middleware"
	"github.com/Kyoya67/Passkey-Task-Manager/backend/internal/openapi"
	service "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/service/todo"
)

type todoService interface {
	Create(context.Context, [16]byte, string, string, int64, ...time.Time) (sqlc.Todo, error)
	List(context.Context, [16]byte, string, int32, int32) ([]sqlc.Todo, error)
	Update(context.Context, [16]byte, int64, string, string, ...time.Time) (sqlc.Todo, error)
	Delete(context.Context, [16]byte, int64) error
	Move(context.Context, [16]byte, int64, *int64) error
	RecordCompleted(context.Context, [16]byte, time.Time) (int64, error)
	UpdateCompletion(context.Context, [16]byte, int64, string, time.Time) (sqlc.Todo, error)
}

type Handler struct{ service todoService }

func optionalDate(d *openapi_types.Date) []time.Time {
	if d == nil {
		return nil
	}
	return []time.Time{d.Time}
}

func serviceUnavailable(c echo.Context, operation string) error {
	c.Logger().Errorf("todo request failed: operation=%s stage=service", operation)
	return c.NoContent(http.StatusServiceUnavailable)
}

func NewHandler(service todoService) *Handler {
	return &Handler{service: service}
}

func (h *Handler) GetHealth(c echo.Context) error {
	return c.JSON(http.StatusOK, map[string]string{"status": "ok"})
}

func (h *Handler) CreateTodo(c echo.Context) error {
	userID, ok := middleware.UserID(c.Request().Context())
	if !ok {
		return c.NoContent(http.StatusUnauthorized)
	}
	var request openapi.CreateTodoJSONRequestBody
	if err := c.Bind(&request); err != nil {
		return c.NoContent(http.StatusBadRequest)
	}
	if request.Status != nil && *request.Status == "" {
		return c.NoContent(http.StatusBadRequest)
	}
	if request.GoalId < 1 {
		return c.NoContent(http.StatusBadRequest)
	}
	if request.PlannedOn == nil {
		return c.NoContent(http.StatusBadRequest)
	}
	_, err := h.service.Create(c.Request().Context(), userID, request.Title, requestStatus(request.Status), request.GoalId, optionalDate(request.PlannedOn)...)
	if err != nil {
		if errors.Is(err, service.ErrInvalidTitle) || errors.Is(err, service.ErrInvalidStatus) || errors.Is(err, service.ErrInvalidGoal) || errors.Is(err, service.ErrInvalidPlannedOn) {
			return c.NoContent(http.StatusBadRequest)
		}
		return serviceUnavailable(c, "create")
	}
	return c.NoContent(http.StatusNoContent)
}

func (h *Handler) ListTodos(c echo.Context, params openapi.ListTodosParams) error {
	userID, ok := middleware.UserID(c.Request().Context())
	if !ok {
		return c.NoContent(http.StatusUnauthorized)
	}
	var title string
	if params.Title != nil {
		title = *params.Title
	}
	var limit, offset int32
	if params.Limit != nil {
		limit = *params.Limit
	}
	if params.Offset != nil {
		offset = *params.Offset
	}
	todos, err := h.service.List(c.Request().Context(), userID, title, limit, offset)
	if errors.Is(err, service.ErrInvalidPage) {
		return c.NoContent(http.StatusBadRequest)
	}
	if err != nil {
		return serviceUnavailable(c, "list")
	}
	response := openapi.TodoListResponse{Todos: make([]openapi.Todo, 0, len(todos))}
	for _, todo := range todos {
		response.Todos = append(response.Todos, toTodo(todo))
	}
	return c.JSON(http.StatusOK, response)
}

func (h *Handler) UpdateTodo(c echo.Context, id openapi.TodoID) error {
	userID, ok := middleware.UserID(c.Request().Context())
	if !ok {
		return c.NoContent(http.StatusUnauthorized)
	}
	var request openapi.UpdateTodoJSONRequestBody
	if err := c.Bind(&request); err != nil {
		return c.NoContent(http.StatusBadRequest)
	}
	if request.Status != nil && *request.Status == "" {
		return c.NoContent(http.StatusBadRequest)
	}
	if request.PlannedOn == nil && requestStatus(request.Status) != service.StatusCompleted {
		return c.NoContent(http.StatusBadRequest)
	}
	_, err := h.service.Update(c.Request().Context(), userID, id, request.Title, requestStatus(request.Status), optionalDate(request.PlannedOn)...)
	if errors.Is(err, service.ErrInvalidTitle) || errors.Is(err, service.ErrInvalidStatus) || errors.Is(err, service.ErrInvalidPlannedOn) {
		return c.NoContent(http.StatusBadRequest)
	}
	if errors.Is(err, service.ErrNotFound) {
		return c.NoContent(http.StatusNotFound)
	}
	if err != nil {
		return serviceUnavailable(c, "update")
	}
	return c.NoContent(http.StatusNoContent)
}

func (h *Handler) ReorderTodo(c echo.Context, id openapi.TodoID) error {
	userID, ok := middleware.UserID(c.Request().Context())
	if !ok {
		return c.NoContent(http.StatusUnauthorized)
	}
	var request openapi.ReorderTodoJSONRequestBody
	if err := c.Bind(&request); err != nil {
		return c.NoContent(http.StatusBadRequest)
	}
	if err := h.service.Move(c.Request().Context(), userID, id, request.BeforeId); err != nil {
		if errors.Is(err, service.ErrInvalidPosition) {
			return c.NoContent(http.StatusBadRequest)
		}
		if errors.Is(err, service.ErrNotFound) {
			return c.NoContent(http.StatusNotFound)
		}
		return serviceUnavailable(c, "move")
	}
	return c.NoContent(http.StatusNoContent)
}

func (h *Handler) DeleteTodo(c echo.Context, id openapi.TodoID) error {
	userID, ok := middleware.UserID(c.Request().Context())
	if !ok {
		return c.NoContent(http.StatusUnauthorized)
	}
	if err := h.service.Delete(c.Request().Context(), userID, id); err != nil {
		if errors.Is(err, service.ErrNotFound) {
			return c.NoContent(http.StatusNotFound)
		}
		return serviceUnavailable(c, "delete")
	}
	return c.NoContent(http.StatusNoContent)
}

// RecordCompletedTodos is wired through the generated API contract. The
// transaction-backed implementation is added with the completion service.
func (h *Handler) RecordCompletedTodos(c echo.Context) error {
	userID, ok := middleware.UserID(c.Request().Context())
	if !ok {
		return c.NoContent(http.StatusUnauthorized)
	}
	recordedOn := time.Now().UTC().Truncate(24 * time.Hour)
	count, err := h.service.RecordCompleted(c.Request().Context(), userID, recordedOn)
	if errors.Is(err, service.ErrDateOutsidePeriod) {
		return c.NoContent(http.StatusBadRequest)
	}
	if err != nil {
		return serviceUnavailable(c, "record completed todos")
	}
	return c.JSON(http.StatusOK, openapi.RecordCompletedTodosResponse{RecordedCount: int32(count), RecordedOn: openapiDate(recordedOn)})
}

func openapiDate(value time.Time) openapi_types.Date { return openapi_types.Date{Time: value} }

// UpdateTodoCompletion is wired through the generated API contract. The
// period validation and update implementation is added with the completion service.
func (h *Handler) UpdateTodoCompletion(c echo.Context, id openapi.TodoID) error {
	userID, ok := middleware.UserID(c.Request().Context())
	if !ok {
		return c.NoContent(http.StatusUnauthorized)
	}
	var req openapi.UpdateTodoCompletionJSONRequestBody
	if err := c.Bind(&req); err != nil {
		return c.NoContent(http.StatusBadRequest)
	}
	todo, err := h.service.UpdateCompletion(c.Request().Context(), userID, id, req.Title, req.CompletedOn.Time)
	if errors.Is(err, service.ErrInvalidTitle) || errors.Is(err, service.ErrDateOutsidePeriod) {
		return c.NoContent(http.StatusBadRequest)
	}
	if errors.Is(err, service.ErrNotFound) {
		return c.NoContent(http.StatusNotFound)
	}
	if err != nil {
		return serviceUnavailable(c, "update completion")
	}
	return c.JSON(http.StatusOK, toTodo(todo))
}

func toTodo(todo sqlc.Todo) openapi.Todo {
	response := openapi.Todo{Id: todo.ID, Title: todo.Title, Status: openapi.TodoStatus(todo.Status), Position: todo.Position, CreatedAt: todo.CreatedAt.Time, UpdatedAt: todo.UpdatedAt.Time}
	if todo.GoalID.Valid {
		response.GoalId = &todo.GoalID.Int64
	}
	if todo.PlannedOn.Valid {
		response.PlannedOn = &openapi_types.Date{Time: todo.PlannedOn.Time}
	}
	if todo.CompletedOn.Valid {
		response.CompletedOn = &openapi_types.Date{Time: todo.CompletedOn.Time}
	}
	return response
}

func requestStatus(status *openapi.TodoStatus) string {
	if status == nil {
		return ""
	}
	return string(*status)
}
