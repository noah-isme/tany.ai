package handlers

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/tanydotai/tanyai/backend/internal/ai"
	"github.com/tanydotai/tanyai/backend/internal/embedding"
	"github.com/tanydotai/tanyai/backend/internal/models"
	"github.com/tanydotai/tanyai/backend/internal/repos"
	"github.com/tanydotai/tanyai/backend/internal/services/kb"
	"github.com/tanydotai/tanyai/backend/internal/services/prompt"
)

type stubKnowledge struct {
	base kb.KnowledgeBase
}

func (s *stubKnowledge) Get(ctx context.Context) (kb.KnowledgeBase, string, bool, error) {
	return s.base, "\"etag\"", false, nil
}

func (s *stubKnowledge) CacheTTL() time.Duration {
	return time.Minute
}

type historyRecorder struct {
	records []models.ChatHistory
}

func (h *historyRecorder) Create(ctx context.Context, history models.ChatHistory) (models.ChatHistory, error) {
	history.ID = models.ChatHistory{}.ID
	history.CreatedAt = time.Now()
	h.records = append(h.records, history)
	return history, nil
}

func (h *historyRecorder) ListRecentByChat(ctx context.Context, chatID uuid.UUID, limit int) ([]models.ChatHistory, error) {
	return nil, nil
}

var _ repos.ChatHistoryRepository = (*historyRecorder)(nil)

type stubProvider struct {
	response string
	err      error
}

func (s *stubProvider) Generate(context.Context, ai.Request) (ai.Response, error) {
	if s.err != nil {
		return ai.Response{}, s.err
	}
	return ai.Response{Text: s.response}, nil
}

type stubPersonalizer struct {
	result embedding.PersonalizationResult
	err    error
}

func (s *stubPersonalizer) Personalize(context.Context, string) (embedding.PersonalizationResult, error) {
	if s.err != nil {
		return embedding.PersonalizationResult{}, s.err
	}
	return s.result, nil
}

func TestHandleChatStoresHistory(t *testing.T) {
	gin.SetMode(gin.TestMode)
	knowledge := &stubKnowledge{base: kb.KnowledgeBase{
		Profile:  kb.Profile{Name: "Tanya"},
		Services: []kb.Service{{Name: "Consulting"}},
		Projects: []kb.Project{{Title: "Featured", IsFeatured: true}},
	}}
	history := &historyRecorder{}
	handler := NewChatHandler(knowledge, history, "mock-model", &stubProvider{response: "Jawaban AI"}, "mock", nil, nil, nil)
	engine := gin.New()
	engine.POST("/chat", handler.HandleChat)

	req := httptest.NewRequest(http.MethodPost, "/chat", bytes.NewBufferString(`{"question":"Layanan apa saja?"}`))
	req.Header.Set("Content-Type", "application/json")
	res := httptest.NewRecorder()

	engine.ServeHTTP(res, req)

	if res.Code != http.StatusOK {
		t.Fatalf("expected status 200, got %d", res.Code)
	}

	if len(history.records) != 1 {
		t.Fatalf("expected history to be stored")
	}

	var payload ChatResponse
	if err := json.Unmarshal(res.Body.Bytes(), &payload); err != nil {
		t.Fatalf("failed to decode response: %v", err)
	}

	if payload.Answer != "Jawaban AI" {
		t.Fatalf("expected provider answer, got %q", payload.Answer)
	}
	if strings.Contains(res.Body.String(), "prompt") {
		t.Fatalf("response must not expose the internal prompt: %s", res.Body.String())
	}
	if history.records[0].Prompt != "" {
		t.Fatalf("internal prompt should not be persisted by default")
	}
	if payload.Model != "mock-model" {
		t.Fatalf("expected model to be propagated")
	}
}

func TestHandleChatFallsBackOnProviderError(t *testing.T) {
	gin.SetMode(gin.TestMode)
	knowledge := &stubKnowledge{base: kb.KnowledgeBase{
		Profile:  kb.Profile{Name: "Tanya"},
		Services: []kb.Service{{Name: "Consulting"}},
		Projects: []kb.Project{{Title: "Featured", IsFeatured: true}},
	}}
	history := &historyRecorder{}
	handler := NewChatHandler(knowledge, history, "mock-model", &stubProvider{err: errors.New("boom")}, "mock", nil, nil, nil)
	engine := gin.New()
	engine.POST("/chat", handler.HandleChat)

	req := httptest.NewRequest(http.MethodPost, "/chat", bytes.NewBufferString(`{"question":"Layanan apa saja?"}`))
	req.Header.Set("Content-Type", "application/json")
	res := httptest.NewRecorder()

	engine.ServeHTTP(res, req)

	if res.Code != http.StatusOK {
		t.Fatalf("expected status 200, got %d", res.Code)
	}

	var payload ChatResponse
	if err := json.Unmarshal(res.Body.Bytes(), &payload); err != nil {
		t.Fatalf("failed to decode response: %v", err)
	}

	if payload.Answer != "Maaf, terjadi kendala saat memproses pesan. Silakan coba lagi." {
		t.Fatalf("expected fallback answer, got %q", payload.Answer)
	}
}

func TestHandleKnowledgeBaseSetsCachingHeaders(t *testing.T) {
	gin.SetMode(gin.TestMode)
	knowledge := &stubKnowledge{base: kb.KnowledgeBase{Profile: kb.Profile{Name: "Tanya"}}}
	handler := NewChatHandler(knowledge, nil, "mock", &stubProvider{response: "ok"}, "mock", nil, nil, nil)
	engine := gin.New()
	engine.GET("/kb", handler.HandleKnowledgeBase)

	req := httptest.NewRequest(http.MethodGet, "/kb", nil)
	res := httptest.NewRecorder()
	engine.ServeHTTP(res, req)

	if res.Code != http.StatusOK {
		t.Fatalf("expected status 200, got %d", res.Code)
	}

	if etag := res.Header().Get("ETag"); etag == "" {
		t.Fatalf("expected ETag header to be set")
	}
	if cacheControl := res.Header().Get("Cache-Control"); cacheControl == "" {
		t.Fatalf("expected Cache-Control header to be set")
	}
}

func TestHandleChatAppendsPersonalization(t *testing.T) {
	gin.SetMode(gin.TestMode)
	knowledge := &stubKnowledge{base: kb.KnowledgeBase{
		Profile:  kb.Profile{Name: "Tanya"},
		Services: []kb.Service{{Name: "Consulting"}},
	}}
	history := &historyRecorder{}
	personalizer := &stubPersonalizer{result: embedding.PersonalizationResult{
		Enabled:  true,
		Weight:   0.6,
		Provider: "openai",
		Snippets: []embedding.Snippet{{Kind: "profile", Score: 0.9, Content: "Persona profesional."}},
	}}
	handler := NewChatHandler(knowledge, history, "mock-model", &stubProvider{response: "Jawaban AI"}, "mock", nil, personalizer, nil)
	engine := gin.New()
	engine.POST("/chat", handler.HandleChat)

	req := httptest.NewRequest(http.MethodPost, "/chat", bytes.NewBufferString(`{"question":"Siapa kamu?"}`))
	req.Header.Set("Content-Type", "application/json")
	res := httptest.NewRecorder()
	engine.ServeHTTP(res, req)

	if res.Code != http.StatusOK {
		t.Fatalf("expected status 200, got %d", res.Code)
	}
	var payload ChatResponse
	if err := json.Unmarshal(res.Body.Bytes(), &payload); err != nil {
		t.Fatalf("failed to decode response: %v", err)
	}
	if strings.Contains(res.Body.String(), "Instruksi personalisasi") {
		t.Fatalf("response must not expose personalization prompt content")
	}
	if history.records[0].Prompt != "" || history.records[0].PromptHash == "" {
		t.Fatalf("expected prompt content to be omitted while retaining its hash")
	}
}

func TestHandleChatRejectsOversizedUnicodeQuestion(t *testing.T) {
	gin.SetMode(gin.TestMode)
	knowledge := &stubKnowledge{base: kb.KnowledgeBase{Profile: kb.Profile{Name: "Tanya"}}}
	handler := NewChatHandler(knowledge, nil, "mock-model", &stubProvider{response: "ok"}, "mock", nil, nil, nil)
	engine := gin.New()
	engine.POST("/chat", handler.HandleChat)

	question := strings.Repeat("界", prompt.MaxQuestionRunes+1)
	req := httptest.NewRequest(http.MethodPost, "/chat", bytes.NewBufferString(`{"question":"`+question+`"}`))
	req.Header.Set("Content-Type", "application/json")
	res := httptest.NewRecorder()
	engine.ServeHTTP(res, req)

	if res.Code != http.StatusBadRequest {
		t.Fatalf("expected oversized question to be rejected, got %d", res.Code)
	}
}

type streamStubProvider struct {
	chunks []ai.StreamChunk
}

func (s *streamStubProvider) Generate(context.Context, ai.Request) (ai.Response, error) {
	return ai.Response{}, errors.New("unexpected non-stream call")
}

func (s *streamStubProvider) StreamGenerate(context.Context, ai.Request) (<-chan ai.StreamChunk, error) {
	ch := make(chan ai.StreamChunk, len(s.chunks))
	for _, c := range s.chunks {
		ch <- c
	}
	close(ch)
	return ch, nil
}

type sseEvent struct {
	Text string `json:"text"`
	Done bool   `json:"done"`
}

func runChatStream(t *testing.T, chunks []ai.StreamChunk) ([]sseEvent, *historyRecorder) {
	t.Helper()
	gin.SetMode(gin.TestMode)
	knowledge := &stubKnowledge{base: kb.KnowledgeBase{Profile: kb.Profile{Name: "Tanya"}}}
	history := &historyRecorder{}
	handler := NewChatHandler(knowledge, history, "mock-model", &streamStubProvider{chunks: chunks}, "mock", nil, nil, nil)
	engine := gin.New()
	engine.POST("/chat/stream", handler.HandleChatStream)

	req := httptest.NewRequest(http.MethodPost, "/chat/stream", bytes.NewBufferString(`{"question":"Halo"}`))
	req.Header.Set("Content-Type", "application/json")
	res := httptest.NewRecorder()
	engine.ServeHTTP(res, req)
	if res.Code != http.StatusOK {
		t.Fatalf("expected status 200, got %d", res.Code)
	}

	var events []sseEvent
	for _, line := range strings.Split(res.Body.String(), "\n") {
		if !strings.HasPrefix(line, "data: ") {
			continue
		}
		var ev sseEvent
		if err := json.Unmarshal([]byte(strings.TrimPrefix(line, "data: ")), &ev); err != nil {
			t.Fatalf("bad sse payload %q: %v", line, err)
		}
		events = append(events, ev)
	}
	if len(history.records) != 1 {
		t.Fatalf("expected 1 history record, got %d", len(history.records))
	}
	return events, history
}

const streamApology = "Maaf, terjadi kendala saat memproses pesan. Silakan coba lagi."

func TestHandleChatStreamStoresFullAnswer(t *testing.T) {
	events, history := runChatStream(t, []ai.StreamChunk{
		{Text: "Halo "},
		{Text: "dunia"},
		{Done: true, FinishReason: "STOP"},
	})
	if got := history.records[0].ResponseText; got != "Halo dunia" {
		t.Fatalf("expected full answer, got %q", got)
	}
	if last := events[len(events)-1]; !last.Done {
		t.Fatalf("expected last event to be done, got %+v", last)
	}
}

func TestHandleChatStreamErrorStoresOnlyApology(t *testing.T) {
	events, history := runChatStream(t, []ai.StreamChunk{
		{Text: "Jawaban sebagian"},
		{Err: ai.ErrStreamIncomplete},
	})
	if got := history.records[0].ResponseText; got != streamApology {
		t.Fatalf("expected only apology stored, got %q", got)
	}
	if len(events) < 3 {
		t.Fatalf("expected partial, apology and done events, got %+v", events)
	}
	if !events[len(events)-1].Done {
		t.Fatalf("expected last event to be done")
	}
	apologyEvent := events[len(events)-2]
	if apologyEvent.Done || apologyEvent.Text != "\n\n"+streamApology {
		t.Fatalf("expected paragraph-prefixed apology, got %+v", apologyEvent)
	}
	if events[0].Text != "Jawaban sebagian" {
		t.Fatalf("expected partial text first, got %+v", events[0])
	}
}

func TestHandleChatStreamErrorWithoutTextHasPlainApology(t *testing.T) {
	events, history := runChatStream(t, []ai.StreamChunk{{Err: errors.New("boom")}})
	if history.records[0].ResponseText != streamApology {
		t.Fatalf("expected apology stored")
	}
	if events[0].Text != streamApology {
		t.Fatalf("expected unprefixed apology, got %q", events[0].Text)
	}
}

func TestHandleChatStreamMaxTokensKeepsAnswerAndWarns(t *testing.T) {
	var buf bytes.Buffer
	prev := slog.Default()
	slog.SetDefault(slog.New(slog.NewTextHandler(&buf, nil)))
	t.Cleanup(func() { slog.SetDefault(prev) })

	_, history := runChatStream(t, []ai.StreamChunk{
		{Text: "Terpotong"},
		{Done: true, FinishReason: "MAX_TOKENS"},
	})
	if got := history.records[0].ResponseText; got != "Terpotong" {
		t.Fatalf("expected text kept, got %q", got)
	}
	if !strings.Contains(buf.String(), "chat_stream_finish_reason") || !strings.Contains(buf.String(), "MAX_TOKENS") {
		t.Fatalf("expected finish reason warning, got %q", buf.String())
	}
}
