package handlers

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/require"
)

type healthPingerFunc func(context.Context) error

func (f healthPingerFunc) PingContext(ctx context.Context) error {
	return f(ctx)
}

func TestHandleLivenessSucceedsWithoutCheckingDatabase(t *testing.T) {
	gin.SetMode(gin.TestMode)

	pingCalled := false
	handler := NewHealthHandler(healthPingerFunc(func(context.Context) error {
		pingCalled = true
		return errors.New("database is unavailable")
	}))
	router := gin.New()
	router.GET("/livez", handler.HandleLiveness)

	recorder := httptest.NewRecorder()
	request := httptest.NewRequest(http.MethodGet, "/livez", nil)
	router.ServeHTTP(recorder, request)

	require.Equal(t, http.StatusOK, recorder.Code)
	require.JSONEq(t, `{"status":"ok"}`, recorder.Body.String())
	require.False(t, pingCalled)
}

func TestHandleReadinessSucceedsWhenDatabasePingSucceeds(t *testing.T) {
	gin.SetMode(gin.TestMode)

	var pingContext context.Context
	handler := NewHealthHandler(healthPingerFunc(func(ctx context.Context) error {
		pingContext = ctx
		return nil
	}))
	router := gin.New()
	router.GET("/readyz", handler.HandleReadiness)

	recorder := httptest.NewRecorder()
	request := httptest.NewRequest(http.MethodGet, "/readyz", nil)
	router.ServeHTTP(recorder, request)

	require.Equal(t, http.StatusOK, recorder.Code)
	require.JSONEq(t, `{"status":"ok","database":{"status":"ok"}}`, recorder.Body.String())
	deadline, ok := pingContext.Deadline()
	require.True(t, ok, "readiness database ping must have a deadline")
	require.WithinDuration(t, time.Now().Add(databasePingTimeout), deadline, 100*time.Millisecond)
}

func TestHandleReadinessReturnsUnavailableWithoutDatabaseErrorDetails(t *testing.T) {
	gin.SetMode(gin.TestMode)

	const rawDatabaseError = "dial tcp 10.0.0.4:5432: password=do-not-expose"
	handler := NewHealthHandler(healthPingerFunc(func(context.Context) error {
		return errors.New(rawDatabaseError)
	}))
	router := gin.New()
	router.GET("/readyz", handler.HandleReadiness)

	recorder := httptest.NewRecorder()
	request := httptest.NewRequest(http.MethodGet, "/readyz", nil)
	router.ServeHTTP(recorder, request)

	require.Equal(t, http.StatusServiceUnavailable, recorder.Code)
	require.JSONEq(t, `{"status":"error","database":{"status":"error"}}`, recorder.Body.String())
	require.NotContains(t, recorder.Body.String(), rawDatabaseError)
}
