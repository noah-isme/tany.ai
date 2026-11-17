package handlers

import (
	"bytes"
	"context"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/tanydotai/tanyai/backend/internal/models"
	"github.com/tanydotai/tanyai/backend/internal/repos"
	"github.com/tanydotai/tanyai/backend/internal/services/kb"
)

// memorySessions is an in-memory repos.SessionRepository for handler tests.
type memorySessions struct {
	mu       sync.Mutex
	sessions map[uuid.UUID]models.ChatSession
}

func newMemorySessions() *memorySessions {
	return &memorySessions{sessions: map[uuid.UUID]models.ChatSession{}}
}

func (m *memorySessions) Create(ctx context.Context, s models.ChatSession) (models.ChatSession, error) {
	s.ID = uuid.New()
	return m.CreateWithID(ctx, s)
}

func (m *memorySessions) CreateWithID(_ context.Context, s models.ChatSession) (models.ChatSession, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	now := time.Now()
	s.CreatedAt, s.UpdatedAt = now, now
	m.sessions[s.ID] = s
	return s, nil
}

func (m *memorySessions) Get(_ context.Context, id uuid.UUID) (models.ChatSession, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	s, ok := m.sessions[id]
	if !ok {
		return models.ChatSession{}, repos.ErrNotFound
	}
	return s, nil
}

func (m *memorySessions) ListByIPHash(_ context.Context, ipHash string, _ int) ([]models.ChatSession, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var out []models.ChatSession
	for _, s := range m.sessions {
		if s.IPHash == ipHash {
			out = append(out, s)
		}
	}
	return out, nil
}

func (m *memorySessions) UpdateTitle(context.Context, uuid.UUID, string) (models.ChatSession, error) {
	return models.ChatSession{}, nil
}

func (m *memorySessions) Delete(context.Context, uuid.UUID) error { return nil }

func (m *memorySessions) Touch(context.Context, uuid.UUID) error { return nil }

func (m *memorySessions) all() []models.ChatSession {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := make([]models.ChatSession, 0, len(m.sessions))
	for _, s := range m.sessions {
		out = append(out, s)
	}
	return out
}

var _ repos.SessionRepository = (*memorySessions)(nil)

// Every way of creating a session (/chat, /chat/stream, POST /chats) must store
// no IP-derived value, and GET /chats must not list anything, not even to the
// same IP: behind the edge proxy every visitor shares one client IP, so
// IP-based listing would leak other visitors' chats.
func TestSessionsStoreNoIPAndAreNotListed(t *testing.T) {
	gin.SetMode(gin.TestMode)
	const clientIP = "203.0.113.7"
	rawIPHex := hex.EncodeToString([]byte(clientIP))

	cases := []struct {
		path   string
		body   string
		status int
	}{
		{path: "/chat", body: `{"question":"Halo?"}`, status: http.StatusOK},
		{path: "/chat/stream", body: `{"question":"Halo?"}`, status: http.StatusOK},
		{path: "/chats", body: `{"title":"Manual"}`, status: http.StatusCreated},
	}
	for _, tc := range cases {
		t.Run(tc.path, func(t *testing.T) {
			sessions := newMemorySessions()
			knowledge := &stubKnowledge{base: kb.KnowledgeBase{Profile: kb.Profile{Name: "Tanya"}}}
			chat := NewChatHandler(knowledge, &historyRecorder{}, "mock-model", &stubProvider{response: "ok"}, "mock", nil, nil, sessions)
			sessionHandler := NewSessionHandler(sessions, &historyRecorder{})

			engine := gin.New()
			engine.POST("/chat", chat.HandleChat)
			engine.POST("/chat/stream", chat.HandleChatStream)
			engine.POST("/chats", sessionHandler.CreateSession)
			engine.GET("/chats", sessionHandler.ListSessions)

			req := httptest.NewRequest(http.MethodPost, tc.path, bytes.NewBufferString(tc.body))
			req.Header.Set("Content-Type", "application/json")
			req.RemoteAddr = clientIP + ":5555"
			res := httptest.NewRecorder()
			engine.ServeHTTP(res, req)
			if res.Code != tc.status {
				t.Fatalf("status = %d, want %d, body = %s", res.Code, tc.status, res.Body.String())
			}

			stored := sessions.all()
			if len(stored) != 1 {
				t.Fatalf("expected 1 session, got %d", len(stored))
			}
			if got := stored[0].IPHash; got != "" {
				t.Fatalf("ip_hash must be empty, got %q", got)
			}
			if strings.Contains(res.Body.String(), rawIPHex) || strings.Contains(res.Body.String(), clientIP) {
				t.Fatalf("response leaks the client IP: %s", res.Body.String())
			}

			listReq := httptest.NewRequest(http.MethodGet, "/chats", nil)
			listReq.RemoteAddr = clientIP + ":6666"
			listRes := httptest.NewRecorder()
			engine.ServeHTTP(listRes, listReq)
			if listRes.Code != http.StatusOK {
				t.Fatalf("list status = %d", listRes.Code)
			}
			var body struct {
				Data []models.ChatSession `json:"data"`
			}
			if err := json.Unmarshal(listRes.Body.Bytes(), &body); err != nil {
				t.Fatalf("decode list: %v", err)
			}
			if body.Data == nil || len(body.Data) != 0 {
				t.Fatalf("GET /chats must return an empty array until sessions have an owner, got: %s", listRes.Body.String())
			}
		})
	}
}
