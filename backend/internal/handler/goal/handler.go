package goal

import (
	"context"
	"errors"
	"net/http"

	"github.com/jackc/pgx/v5/pgtype"
	"github.com/labstack/echo/v4"
	openapi_types "github.com/oapi-codegen/runtime/types"

	sqlc "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/database/sqlc"
	"github.com/Kyoya67/Passkey-Task-Manager/backend/internal/middleware"
	"github.com/Kyoya67/Passkey-Task-Manager/backend/internal/openapi"
	service "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/service/goal"
)

type goalService interface {
	Create(context.Context, [16]byte, string, string, pgtype.Date, pgtype.Date) (sqlc.Goal, error)
	List(context.Context, [16]byte) ([]sqlc.Goal, error)
	Update(context.Context, [16]byte, int64, string, string, pgtype.Date, pgtype.Date) (sqlc.Goal, error)
	Achieve(context.Context, [16]byte, int64, pgtype.Date) (sqlc.Goal, error)
	Delete(context.Context, [16]byte, int64) error
}

type Handler struct{ service goalService }

func NewHandler(s goalService) *Handler { return &Handler{service: s} }

func (h *Handler) CreateGoal(c echo.Context) error {
	userID, ok := middleware.UserID(c.Request().Context())
	if !ok {
		return c.NoContent(http.StatusUnauthorized)
	}
	var req openapi.CreateGoalJSONRequestBody
	if err := c.Bind(&req); err != nil {
		return c.NoContent(http.StatusBadRequest)
	}
	goal, err := h.service.Create(c.Request().Context(), userID, req.Name, req.Color, date(req.StartDate), date(req.DueDate))
	if err != nil {
		return goalError(c, err)
	}
	return c.JSON(http.StatusCreated, toGoal(goal))
}

func (h *Handler) ListGoals(c echo.Context) error {
	userID, ok := middleware.UserID(c.Request().Context())
	if !ok {
		return c.NoContent(http.StatusUnauthorized)
	}
	goals, err := h.service.List(c.Request().Context(), userID)
	if err != nil {
		return c.NoContent(http.StatusServiceUnavailable)
	}
	response := openapi.GoalListResponse{Goals: make([]openapi.Goal, 0, len(goals))}
	for _, item := range goals {
		response.Goals = append(response.Goals, toGoal(item))
	}
	return c.JSON(http.StatusOK, response)
}

func (h *Handler) UpdateGoal(c echo.Context, id openapi.GoalID) error {
	userID, ok := middleware.UserID(c.Request().Context())
	if !ok {
		return c.NoContent(http.StatusUnauthorized)
	}
	var req openapi.UpdateGoalJSONRequestBody
	if err := c.Bind(&req); err != nil {
		return c.NoContent(http.StatusBadRequest)
	}
	item, err := h.service.Update(c.Request().Context(), userID, id, req.Name, req.Color, date(req.StartDate), date(req.DueDate))
	if err != nil {
		return goalError(c, err)
	}
	return c.JSON(http.StatusOK, toGoal(item))
}

func (h *Handler) UpdateGoalAchievement(c echo.Context, id openapi.GoalID) error {
	userID, ok := middleware.UserID(c.Request().Context())
	if !ok {
		return c.NoContent(http.StatusUnauthorized)
	}
	var req openapi.UpdateGoalAchievementJSONRequestBody
	if err := c.Bind(&req); err != nil {
		return c.NoContent(http.StatusBadRequest)
	}
	item, err := h.service.Achieve(c.Request().Context(), userID, id, date(req.AchievedOn))
	if err != nil {
		return goalError(c, err)
	}
	return c.JSON(http.StatusOK, toGoal(item))
}

func (h *Handler) DeleteGoal(c echo.Context, id openapi.GoalID) error {
	userID, ok := middleware.UserID(c.Request().Context())
	if !ok {
		return c.NoContent(http.StatusUnauthorized)
	}
	if err := h.service.Delete(c.Request().Context(), userID, id); err != nil {
		return goalError(c, err)
	}
	return c.NoContent(http.StatusNoContent)
}

func date(value openapi_types.Date) pgtype.Date {
	return pgtype.Date{Time: value.Time, Valid: !value.IsZero()}
}

func toGoal(item sqlc.Goal) openapi.Goal {
	result := openapi.Goal{Id: item.ID, Name: item.Name, Color: item.Color, StartDate: openapi_types.Date{Time: item.StartDate.Time}, DueDate: openapi_types.Date{Time: item.DueDate.Time}, CreatedAt: item.CreatedAt.Time, UpdatedAt: item.UpdatedAt.Time}
	if item.AchievedOn.Valid {
		value := openapi_types.Date{Time: item.AchievedOn.Time}
		result.AchievedOn = &value
	}
	return result
}

func goalError(c echo.Context, err error) error {
	switch {
	case errors.Is(err, service.ErrInvalidName), errors.Is(err, service.ErrInvalidColor), errors.Is(err, service.ErrInvalidPeriod), errors.Is(err, service.ErrDateOutsidePeriod):
		return c.NoContent(http.StatusBadRequest)
	case errors.Is(err, service.ErrNotFound):
		return c.NoContent(http.StatusNotFound)
	default:
		return c.NoContent(http.StatusServiceUnavailable)
	}
}
