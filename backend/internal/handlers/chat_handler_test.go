package handlers

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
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
