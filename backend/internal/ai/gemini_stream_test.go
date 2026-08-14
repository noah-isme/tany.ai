package ai_test

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/tanydotai/tanyai/backend/internal/ai"
)

func TestGeminiStreamGenerate(t *testing.T) {
	mockServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !strings.Contains(r.URL.Path, "streamGenerateContent") {
			t.Errorf("unexpected path: %s", r.URL.Path)
		}
		if r.URL.Query().Get("alt") != "sse" {
			t.Errorf("expected alt=sse query param")
		}
		w.Header().Set("Content-Type", "text/event-stream")
		w.WriteHeader(http.StatusOK)

		events := []string{
			`data: {"candidates":[{"content":{"parts":[{"text":"Hello, "}]}}]}`,
			`data: {"candidates":[{"content":{"parts":[{"text":"world!"}]}}]}`,
			`data: {"candidates":[{"finishReason":"STOP"}],"usageMetadata":{"promptTokenCount":10,"candidatesTokenCount":5,"totalTokenCount":15}}`,
		}
		for _, e := range events {
			fmt.Fprintf(w, "%s\n\n", e)
			w.(http.Flusher).Flush()
		}
	}))
	defer mockServer.Close()

	g := ai.NewGemini("test-key", "test-model")
	g.Endpoint = mockServer.URL
	g.Client = mockServer.Client()

	ch, err := g.StreamGenerate(context.Background(), ai.Request{Prompt: "test"})
	if err != nil {
		t.Fatalf("StreamGenerate failed: %v", err)
	}

	chunks := []ai.StreamChunk{}
	for chunk := range ch {
		chunks = append(chunks, chunk)
	}

	if len(chunks) != 3 {
		t.Fatalf("expected 3 chunks, got %d", len(chunks))
	}

	if chunks[0].Text != "Hello, " {
		t.Errorf("chunk 0 text = %q", chunks[0].Text)
	}
	if chunks[1].Text != "world!" {
		t.Errorf("chunk 1 text = %q", chunks[1].Text)
	}
	if !chunks[2].Done {
		t.Errorf("expected chunk 2 to be done")
	}
	if chunks[2].Usage == nil {
		t.Fatalf("expected usage metadata on final chunk")
	}
	if chunks[2].Usage.PromptTokens != 10 {
		t.Errorf("expected prompt tokens 10, got %d", chunks[2].Usage.PromptTokens)
	}
}

func TestGeminiStreamGenerateContextCancel(t *testing.T) {
	readyCh := make(chan struct{})
	mockServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		w.WriteHeader(http.StatusOK)
		fmt.Fprintf(w, "data: {\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"Hello\"}]}}]}\n\n")
		w.(http.Flusher).Flush()
		<-readyCh // wait until client cancels context
	}))
	defer mockServer.Close()
	defer close(readyCh)

	g := ai.NewGemini("test-key", "test-model")
	g.Endpoint = mockServer.URL
	g.Client = mockServer.Client()

	ctx, cancel := context.WithCancel(context.Background())
	ch, err := g.StreamGenerate(ctx, ai.Request{Prompt: "test"})
	if err != nil {
		t.Fatalf("StreamGenerate failed: %v", err)
	}

	chunk1 := <-ch
	if chunk1.Text != "Hello" {
		t.Errorf("unexpected text: %s", chunk1.Text)
	}
	cancel() // trigger cancellation

	// drain the channel, it should close
	count := 0
	for range ch {
		count++
	}
	if count > 0 {
		t.Errorf("expected no more chunks, got %d", count)
	}
}
