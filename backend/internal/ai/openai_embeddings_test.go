package ai

import (
	"context"
	"io"
	"net/http"
	"strings"
	"testing"

	"github.com/stretchr/testify/require"
)

type roundTripFunc func(*http.Request) (*http.Response, error)

func (fn roundTripFunc) RoundTrip(req *http.Request) (*http.Response, error) {
	return fn(req)
}

func TestOpenAIEmbeddingSendsExplicitDimensionAndHeaderKey(t *testing.T) {
	client := &http.Client{
		Transport: roundTripFunc(func(req *http.Request) (*http.Response, error) {
			body, err := io.ReadAll(req.Body)
			require.NoError(t, err)
			require.Equal(t, "/v1/embeddings", req.URL.Path)
			require.Equal(t, "Bearer secret", req.Header.Get("Authorization"))
			require.Empty(t, req.URL.Query().Get("api_key"))
			require.JSONEq(t, `{"input":"hello","model":"text-embedding-3-large","dimensions":1536}`, string(body))
			return &http.Response{
				StatusCode: http.StatusOK,
				Body:       io.NopCloser(strings.NewReader(`{"data":[{"embedding":[0.1,0.2]}]}`)),
				Header:     make(http.Header),
			}, nil
		}),
	}

	provider := NewOpenAIEmbedding("secret", "text-embedding-3-large", 1536)
	provider.Endpoint = "https://api.openai.com/v1"
	provider.Client = client

	vector, err := provider.Embed(context.Background(), "hello")
	require.NoError(t, err)
	require.Len(t, vector, 2)
}

func TestOpenAIEmbeddingDefaultsDimension(t *testing.T) {
	provider := NewOpenAIEmbedding("secret", "text-embedding-3-large")
	require.Equal(t, 1536, provider.Dimension)
}
