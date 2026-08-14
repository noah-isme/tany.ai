package ai

import "context"

// Usage captures token consumption for a generation call.
type Usage struct {
	PromptTokens     int
	CompletionTokens int
	TotalTokens      int
}

// StreamChunk represents a single piece of a streaming response.
type StreamChunk struct {
	Text  string
	Done  bool
	Usage *Usage // populated on the final chunk
}

// Request captures a text generation request sent to an AI provider.
type Request struct {
	Prompt      string
	MaxTokens   int
	Temperature float32
}

// Response represents a normalized AI generation result.
type Response struct {
	Text  string
	Usage Usage
}

// Provider describes the capabilities required from any AI text generator.
type Provider interface {
	Generate(ctx context.Context, r Request) (Response, error)
}

// StreamProvider is optionally implemented by providers that support streaming.
type StreamProvider interface {
	Provider
	StreamGenerate(ctx context.Context, r Request) (<-chan StreamChunk, error)
}
