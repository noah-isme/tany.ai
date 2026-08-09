package requestid

import (
	"context"
	"strings"

	"github.com/google/uuid"
)

type contextKey struct{}

// New returns a request identifier suitable for logs and response headers.
func New() string {
	return uuid.NewString()
}

// FromContext returns the request identifier stored in ctx, if any.
func FromContext(ctx context.Context) string {
	if ctx == nil {
		return ""
	}
	value, _ := ctx.Value(contextKey{}).(string)
	return strings.TrimSpace(value)
}

// WithContext associates id with ctx.
func WithContext(ctx context.Context, id string) context.Context {
	return context.WithValue(ctx, contextKey{}, strings.TrimSpace(id))
}
