package ai

import "context"

// Usage captures token consumption for a generation call.
type Usage struct {
	PromptTokens     int
	CompletionTokens int
	TotalTokens      int
}

// StreamChunk represents a single piece of a streaming response.
//
// A stream ends with exactly one terminal chunk: either Done is true (the
// provider reported a finish reason) or Err is set (the stream broke or ended
// without a finish reason). A closed channel without a terminal chunk means
// the request context was cancelled.
type StreamChunk struct {
	Text         string
	Done         bool
	Usage        *Usage // populated on the terminal chunk when known
	FinishReason string // provider finish reason, set on the Done chunk
	Err          error  // set when the stream failed or ended incomplete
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
