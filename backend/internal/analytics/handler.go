package analytics

import (
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/tanydotai/tanyai/backend/internal/httpapi"
)

const analyticsDateLayout = "2006-01-02"

// parseAnalyticsBoundary accepts both date-only form values from the admin UI
// and RFC3339 timestamps from API clients. Date-only ranges use an inclusive
// start and an exclusive end, so selecting a day includes that entire day.
func parseAnalyticsBoundary(raw string, end bool) (time.Time, error) {
	raw = strings.TrimSpace(raw)
	if len(raw) == len(analyticsDateLayout) {
		parsed, err := time.ParseInLocation(analyticsDateLayout, raw, time.UTC)
		if err != nil {
			return time.Time{}, err
		}
		if end {
			parsed = parsed.AddDate(0, 0, 1)
		}
		return parsed, nil
	}
	return time.Parse(time.RFC3339, raw)
}

// Handler exposes admin analytics endpoints.
type Handler struct {
	service *Service
}

// NewHandler constructs a Handler.
func NewHandler(service *Service) *Handler {
	return &Handler{service: service}
}

// Summary returns aggregated analytics metrics for the selected period.
func (h *Handler) Summary(c *gin.Context) {
	filter := RangeFilter{}
	if from := c.Query("from"); from != "" {
		parsed, err := parseAnalyticsBoundary(from, false)
		if err != nil {
			httpapi.RespondError(c, http.StatusBadRequest, httpapi.ErrorCodeValidation, "invalid from timestamp", nil)
			return
		}
		filter.Start = parsed
	}
	if to := c.Query("to"); to != "" {
		parsed, err := parseAnalyticsBoundary(to, true)
		if err != nil {
			httpapi.RespondError(c, http.StatusBadRequest, httpapi.ErrorCodeValidation, "invalid to timestamp", nil)
			return
		}
		filter.End = parsed
	}
	filter.Source = c.Query("source")
	filter.Provider = c.Query("provider")

	summary, err := h.service.Summary(c.Request.Context(), filter)
	if err != nil {
		httpapi.RespondError(c, http.StatusInternalServerError, httpapi.ErrorCodeInternal, "failed to load analytics summary", nil)
		return
	}
	httpapi.RespondData(c, http.StatusOK, summary)
}

// Events returns paginated analytics events (chat and custom).
func (h *Handler) Events(c *gin.Context) {
	filter := EventFilter{}
	if from := c.Query("from"); from != "" {
		parsed, err := parseAnalyticsBoundary(from, false)
		if err != nil {
			httpapi.RespondError(c, http.StatusBadRequest, httpapi.ErrorCodeValidation, "invalid from timestamp", nil)
			return
		}
		filter.Start = parsed
	}
	if to := c.Query("to"); to != "" {
		parsed, err := parseAnalyticsBoundary(to, true)
		if err != nil {
			httpapi.RespondError(c, http.StatusBadRequest, httpapi.ErrorCodeValidation, "invalid to timestamp", nil)
			return
		}
		filter.End = parsed
	}
	filter.Source = c.Query("source")
	filter.Provider = c.Query("provider")
	filter.Type = c.Query("type")

	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "50"))
	if limit <= 0 {
		limit = 50
	}
	filter.Limit = limit
	if page <= 1 {
		filter.Offset = 0
	} else {
		filter.Offset = (page - 1) * limit
	}

	result, err := h.service.Events(c.Request.Context(), filter)
	if err != nil {
		httpapi.RespondError(c, http.StatusInternalServerError, httpapi.ErrorCodeInternal, "failed to load analytics events", nil)
		return
	}
	httpapi.RespondList(c, http.StatusOK, result.Items, page, limit, result.Total)
}

// Leads returns analytics events filtered by lead type.
func (h *Handler) Leads(c *gin.Context) {
	filter := EventFilter{Type: "lead"}
	if from := c.Query("from"); from != "" {
		parsed, err := parseAnalyticsBoundary(from, false)
		if err != nil {
			httpapi.RespondError(c, http.StatusBadRequest, httpapi.ErrorCodeValidation, "invalid from timestamp", nil)
			return
		}
		filter.Start = parsed
	}
	if to := c.Query("to"); to != "" {
		parsed, err := parseAnalyticsBoundary(to, true)
		if err != nil {
			httpapi.RespondError(c, http.StatusBadRequest, httpapi.ErrorCodeValidation, "invalid to timestamp", nil)
			return
		}
		filter.End = parsed
	}
	filter.Source = c.Query("source")
	filter.Provider = c.Query("provider")

	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "50"))
	if limit <= 0 {
		limit = 50
	}
	filter.Limit = limit
	if page <= 1 {
		filter.Offset = 0
	} else {
		filter.Offset = (page - 1) * limit
	}

	result, err := h.service.Events(c.Request.Context(), filter)
	if err != nil {
		httpapi.RespondError(c, http.StatusInternalServerError, httpapi.ErrorCodeInternal, "failed to load leads analytics", nil)
		return
	}
	httpapi.RespondList(c, http.StatusOK, result.Items, page, limit, result.Total)
}
