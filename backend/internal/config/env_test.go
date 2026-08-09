package config

import (
	"testing"

	"github.com/stretchr/testify/require"
)

func TestValidateEmbeddingConfig(t *testing.T) {
	require.NoError(t, ValidateEmbeddingConfig("openai", "text-embedding-3-large", 1536))
	require.NoError(t, ValidateEmbeddingConfig("openai", "text-embedding-3-small", 1536))
	require.Error(t, ValidateEmbeddingConfig("openai", "text-embedding-3-large", 3072))
	require.Error(t, ValidateEmbeddingConfig("openai", "text-embedding-ada-002", 1536))
	require.Error(t, ValidateEmbeddingConfig("openai", "", 1536))
}
