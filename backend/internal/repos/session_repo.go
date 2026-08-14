package repos

import (
	"context"
	"database/sql"

	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
	"github.com/tanydotai/tanyai/backend/internal/models"
)

// SessionRepository defines data access for chat sessions.
type SessionRepository interface {
	Create(ctx context.Context, session models.ChatSession) (models.ChatSession, error)
	CreateWithID(ctx context.Context, session models.ChatSession) (models.ChatSession, error)
	Get(ctx context.Context, id uuid.UUID) (models.ChatSession, error)
	ListByIPHash(ctx context.Context, ipHash string, limit int) ([]models.ChatSession, error)
	UpdateTitle(ctx context.Context, id uuid.UUID, title string) (models.ChatSession, error)
	Delete(ctx context.Context, id uuid.UUID) error
	Touch(ctx context.Context, id uuid.UUID) error
}

func NewSessionRepository(db *sqlx.DB) SessionRepository {
	return &sessionRepository{db: db}
}

type sessionRepository struct {
	db *sqlx.DB
}

func (r *sessionRepository) Create(ctx context.Context, session models.ChatSession) (models.ChatSession, error) {
	const query = `INSERT INTO chat_sessions (title, ip_hash)
		VALUES ($1, $2)
		RETURNING id, title, ip_hash, created_at, updated_at`
	var created models.ChatSession
	if err := r.db.GetContext(ctx, &created, query, session.Title, session.IPHash); err != nil {
		return models.ChatSession{}, err
	}
	return created, nil
}

func (r *sessionRepository) CreateWithID(ctx context.Context, session models.ChatSession) (models.ChatSession, error) {
	const query = `INSERT INTO chat_sessions (id, title, ip_hash)
		VALUES ($1, $2, $3)
		RETURNING id, title, ip_hash, created_at, updated_at`
	var created models.ChatSession
	if err := r.db.GetContext(ctx, &created, query, session.ID, session.Title, session.IPHash); err != nil {
		return models.ChatSession{}, err
	}
	return created, nil
}

func (r *sessionRepository) Get(ctx context.Context, id uuid.UUID) (models.ChatSession, error) {
	const query = `SELECT id, title, ip_hash, created_at, updated_at FROM chat_sessions WHERE id = $1`
	var session models.ChatSession
	if err := r.db.GetContext(ctx, &session, query, id); err != nil {
		if err == sql.ErrNoRows {
			return models.ChatSession{}, ErrNotFound
		}
		return models.ChatSession{}, err
	}
	return session, nil
}

func (r *sessionRepository) ListByIPHash(ctx context.Context, ipHash string, limit int) ([]models.ChatSession, error) {
	if limit <= 0 {
		limit = 20
	}
	const query = `SELECT id, title, ip_hash, created_at, updated_at
		FROM chat_sessions WHERE ip_hash = $1
		ORDER BY updated_at DESC LIMIT $2`
	var sessions []models.ChatSession
	if err := r.db.SelectContext(ctx, &sessions, query, ipHash, limit); err != nil {
		return nil, err
	}
	return sessions, nil
}

func (r *sessionRepository) UpdateTitle(ctx context.Context, id uuid.UUID, title string) (models.ChatSession, error) {
	const query = `UPDATE chat_sessions SET title = $2, updated_at = NOW()
		WHERE id = $1
		RETURNING id, title, ip_hash, created_at, updated_at`
	var session models.ChatSession
	if err := r.db.GetContext(ctx, &session, query, id, title); err != nil {
		if err == sql.ErrNoRows {
			return models.ChatSession{}, ErrNotFound
		}
		return models.ChatSession{}, err
	}
	return session, nil
}

func (r *sessionRepository) Delete(ctx context.Context, id uuid.UUID) error {
	res, err := r.db.ExecContext(ctx, `DELETE FROM chat_sessions WHERE id = $1`, id)
	if err != nil {
		return err
	}
	rows, err := res.RowsAffected()
	if err != nil {
		return err
	}
	if rows == 0 {
		return ErrNotFound
	}
	return nil
}

func (r *sessionRepository) Touch(ctx context.Context, id uuid.UUID) error {
	_, err := r.db.ExecContext(ctx, `UPDATE chat_sessions SET updated_at = NOW() WHERE id = $1`, id)
	return err
}
