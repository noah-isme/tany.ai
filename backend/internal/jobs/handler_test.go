package jobs

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/require"
)

func TestHandlerReturnsJobStatus(t *testing.T) {
	gin.SetMode(gin.TestMode)
	manager := NewManager()
	t.Cleanup(manager.Close)

	job, err := manager.Submit(KindReindex, func(context.Context) (any, error) { return nil, nil })
	require.NoError(t, err)

	router := gin.New()
	router.GET("/jobs/:id", NewHandler(manager).Get)
	recorder := httptest.NewRecorder()
	request := httptest.NewRequest(http.MethodGet, "/jobs/"+job.ID.String(), nil)
	router.ServeHTTP(recorder, request)

	require.Equal(t, http.StatusOK, recorder.Code)
	require.Contains(t, recorder.Body.String(), job.ID.String())
}
