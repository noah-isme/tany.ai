package handlers

import (
	"crypto/sha256"
	"encoding/hex"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/tanydotai/tanyai/backend/internal/httpapi"
	"github.com/tanydotai/tanyai/backend/internal/models"
	"github.com/tanydotai/tanyai/backend/internal/repos"
)

type SessionHandler struct {
	sessions repos.SessionRepository
	history  repos.ChatHistoryRepository
}

func NewSessionHandler(sessions repos.SessionRepository, history repos.ChatHistoryRepository) *SessionHandler {
	return &SessionHandler{
		sessions: sessions,
		history:  history,
	}
}

func (h *SessionHandler) hashIP(ip string) string {
	hasher := sha256.New()
	hasher.Write([]byte(ip))
	return hex.EncodeToString(hasher.Sum(nil))
}

func (h *SessionHandler) CreateSession(c *gin.Context) {
	var body struct {
		Title string `json:"title"`
	}
	if err := c.ShouldBindJSON(&body); err != nil && err.Error() != "EOF" {
		httpapi.RespondError(c, http.StatusBadRequest, httpapi.ErrorCodeValidation, "Invalid request body", nil)
		return
	}

	session := models.ChatSession{
		Title:  body.Title,
		IPHash: h.hashIP(c.ClientIP()),
	}
	
	created, err := h.sessions.Create(c.Request.Context(), session)
	if err != nil {
		httpapi.RespondError(c, http.StatusInternalServerError, httpapi.ErrorCodeInternal, "Failed to create session", nil)
		return
	}

	httpapi.RespondData(c, http.StatusCreated, created)
}

func (h *SessionHandler) ListSessions(c *gin.Context) {
	ipHash := h.hashIP(c.ClientIP())
	sessions, err := h.sessions.ListByIPHash(c.Request.Context(), ipHash, 20)
	if err != nil {
		httpapi.RespondError(c, http.StatusInternalServerError, httpapi.ErrorCodeInternal, "Failed to list sessions", nil)
		return
	}

	if sessions == nil {
		sessions = []models.ChatSession{}
	}

	httpapi.RespondData(c, http.StatusOK, sessions)
}

func (h *SessionHandler) GetMessages(c *gin.Context) {
	idStr := c.Param("id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httpapi.RespondError(c, http.StatusBadRequest, httpapi.ErrorCodeValidation, "Invalid session ID", nil)
		return
	}

	// Verify session exists and maybe belongs to this IP? 
	// For now just get messages by chat ID
	history, err := h.history.ListRecentByChat(c.Request.Context(), id, 50)
	if err != nil {
		httpapi.RespondError(c, http.StatusInternalServerError, httpapi.ErrorCodeInternal, "Failed to fetch messages", nil)
		return
	}

	if history == nil {
		history = []models.ChatHistory{}
	}

	// ListRecentByChat returns descending (newest first). 
	// Reverse to chronological order (oldest first).
	for i, j := 0, len(history)-1; i < j; i, j = i+1, j-1 {
		history[i], history[j] = history[j], history[i]
	}

	httpapi.RespondData(c, http.StatusOK, history)
}

func (h *SessionHandler) UpdateTitle(c *gin.Context) {
	idStr := c.Param("id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httpapi.RespondError(c, http.StatusBadRequest, httpapi.ErrorCodeValidation, "Invalid session ID", nil)
		return
	}

	var body struct {
		Title string `json:"title"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		httpapi.RespondError(c, http.StatusBadRequest, httpapi.ErrorCodeValidation, "Invalid request body", nil)
		return
	}

	session, err := h.sessions.UpdateTitle(c.Request.Context(), id, body.Title)
	if err != nil {
		if err == repos.ErrNotFound {
			httpapi.RespondError(c, http.StatusNotFound, httpapi.ErrorCodeNotFound, "Session not found", nil)
			return
		}
		httpapi.RespondError(c, http.StatusInternalServerError, httpapi.ErrorCodeInternal, "Failed to update session", nil)
		return
	}

	httpapi.RespondData(c, http.StatusOK, session)
}

func (h *SessionHandler) DeleteSession(c *gin.Context) {
	idStr := c.Param("id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httpapi.RespondError(c, http.StatusBadRequest, httpapi.ErrorCodeValidation, "Invalid session ID", nil)
		return
	}

	err = h.sessions.Delete(c.Request.Context(), id)
	if err != nil {
		if err == repos.ErrNotFound {
			httpapi.RespondError(c, http.StatusNotFound, httpapi.ErrorCodeNotFound, "Session not found", nil)
			return
		}
		httpapi.RespondError(c, http.StatusInternalServerError, httpapi.ErrorCodeInternal, "Failed to delete session", nil)
		return
	}

	httpapi.RespondData(c, http.StatusOK, gin.H{"message": "Session deleted"})
}
