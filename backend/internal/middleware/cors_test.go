package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/require"
)

func TestCORSEnforcesExactNormalizedOrigins(t *testing.T) {
	gin.SetMode(gin.TestMode)
	t.Setenv("FRONTEND_ORIGIN", "https://Example.com:443/")

	router := gin.New()
	router.Use(CORS())
	router.GET("/resource", func(c *gin.Context) { c.Status(http.StatusNoContent) })

	allowed := httptest.NewRecorder()
	allowedRequest := httptest.NewRequest(http.MethodGet, "/resource", nil)
	allowedRequest.Header.Set("Origin", "https://example.com")
	router.ServeHTTP(allowed, allowedRequest)
	require.Equal(t, "https://example.com", allowed.Header().Get("Access-Control-Allow-Origin"))

	malicious := httptest.NewRecorder()
	maliciousRequest := httptest.NewRequest(http.MethodGet, "/resource", nil)
	maliciousRequest.Header.Set("Origin", "https://example.com.evil")
	router.ServeHTTP(malicious, maliciousRequest)
	require.Empty(t, malicious.Header().Get("Access-Control-Allow-Origin"))
}

func TestNormalizeOriginRejectsPathsAndInvalidPorts(t *testing.T) {
	for _, origin := range []string{"https://example.com/path", "https://example.com:bad", "https://example.com:65536"} {
		_, ok := normalizeOrigin(origin)
		require.False(t, ok, origin)
	}
}
