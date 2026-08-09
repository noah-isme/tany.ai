package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	appauth "github.com/tanydotai/tanyai/backend/internal/auth"
)

func TestRateLimitDoesNotTrustForwardedIPWithoutTrustedProxy(t *testing.T) {
	gin.SetMode(gin.TestMode)
	engine := gin.New()
	if err := engine.SetTrustedProxies(nil); err != nil {
		t.Fatalf("disable trusted proxies: %v", err)
	}
	limiter := appauth.NewRateLimiter(60, 1, time.Minute)
	engine.GET("/limited", RateLimitByIP(limiter), func(c *gin.Context) {
		c.Status(http.StatusNoContent)
	})

	first := httptest.NewRequest(http.MethodGet, "/limited", nil)
	first.RemoteAddr = "203.0.113.10:1234"
	first.Header.Set("X-Forwarded-For", "198.51.100.20")
	firstResponse := httptest.NewRecorder()
	engine.ServeHTTP(firstResponse, first)
	if firstResponse.Code != http.StatusNoContent {
		t.Fatalf("expected first request to pass, got %d", firstResponse.Code)
	}

	second := httptest.NewRequest(http.MethodGet, "/limited", nil)
	second.RemoteAddr = "203.0.113.10:1234"
	second.Header.Set("X-Forwarded-For", "198.51.100.21")
	secondResponse := httptest.NewRecorder()
	engine.ServeHTTP(secondResponse, second)
	if secondResponse.Code != http.StatusTooManyRequests {
		t.Fatalf("forwarded IP spoofing must not bypass the limiter, got %d", secondResponse.Code)
	}
}
