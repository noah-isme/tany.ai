package repos

import (
	"context"
	"database/sql"
	"regexp"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
	"github.com/tanydotai/tanyai/backend/internal/models"
)

func TestUserRepositoryGetByEmail(t *testing.T) {
	db, mock, err := sqlmock.New()
	if err != nil {
		t.Fatalf("failed to create sqlmock: %v", err)
	}
	defer db.Close()

	repo := NewUserRepository(sqlx.NewDb(db, "sqlmock"))

	id := uuid.New()
	email := "test@example.com"
	name := "Test User"
	now := time.Now()

	rows := sqlmock.NewRows([]string{"id", "email", "password_hash", "name", "created_at", "updated_at"}).
		AddRow(id, email, "hash", &name, now, now)

	mock.ExpectQuery(regexp.QuoteMeta(`SELECT id, email, password_hash, name, created_at, updated_at FROM users WHERE LOWER(email) = LOWER($1)`)).
		WithArgs("test@example.com").
		WillReturnRows(rows)

	roleRows := sqlmock.NewRows([]string{"role"}).
		AddRow("admin").
		AddRow("user")

	mock.ExpectQuery(regexp.QuoteMeta(`SELECT role FROM user_roles WHERE user_id = $1 ORDER BY role`)).
		WithArgs(id).
		WillReturnRows(roleRows)

	user, roles, err := repo.GetByEmail(context.Background(), email)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	if user.ID != id {
		t.Errorf("expected ID %v, got %v", id, user.ID)
	}
	if len(roles) != 2 || roles[0] != "admin" {
		t.Errorf("expected roles [admin, user], got %v", roles)
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatalf("unmet expectations: %v", err)
	}
}

func TestUserRepositoryGetByEmailNotFound(t *testing.T) {
	db, mock, err := sqlmock.New()
	if err != nil {
		t.Fatalf("failed to create sqlmock: %v", err)
	}
	defer db.Close()

	repo := NewUserRepository(sqlx.NewDb(db, "sqlmock"))

	mock.ExpectQuery(regexp.QuoteMeta(`SELECT id, email, password_hash, name, created_at, updated_at FROM users WHERE LOWER(email) = LOWER($1)`)).
		WithArgs("test@example.com").
		WillReturnError(sql.ErrNoRows)

	_, _, err = repo.GetByEmail(context.Background(), "test@example.com")
	if err != ErrNotFound {
		t.Fatalf("expected ErrNotFound, got %v", err)
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatalf("unmet expectations: %v", err)
	}
}

func TestUserRepositoryCreateRefreshToken(t *testing.T) {
	db, mock, err := sqlmock.New()
	if err != nil {
		t.Fatalf("failed to create sqlmock: %v", err)
	}
	defer db.Close()

	repo := NewUserRepository(sqlx.NewDb(db, "sqlmock"))

	token := models.RefreshToken{
		ID:        uuid.New(),
		UserID:    uuid.New(),
		TokenHash: "hash",
		ExpiresAt: time.Now().Add(24 * time.Hour),
		Revoked:   false,
	}

	mock.ExpectExec(regexp.QuoteMeta(`INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at, revoked) VALUES ($1, $2, $3, $4, $5)`)).
		WithArgs(token.ID, token.UserID, token.TokenHash, token.ExpiresAt, token.Revoked).
		WillReturnResult(sqlmock.NewResult(1, 1))

	err = repo.CreateRefreshToken(context.Background(), token)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatalf("unmet expectations: %v", err)
	}
}

func TestUserRepositoryRevokeRefreshToken(t *testing.T) {
	db, mock, err := sqlmock.New()
	if err != nil {
		t.Fatalf("failed to create sqlmock: %v", err)
	}
	defer db.Close()

	repo := NewUserRepository(sqlx.NewDb(db, "sqlmock"))

	id := uuid.New()

	mock.ExpectExec(regexp.QuoteMeta(`UPDATE refresh_tokens SET revoked = TRUE WHERE id = $1 AND revoked = FALSE`)).
		WithArgs(id).
		WillReturnResult(sqlmock.NewResult(1, 1))

	revoked, err := repo.RevokeRefreshToken(context.Background(), id)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	if !revoked {
		t.Errorf("expected revoked true, got %v", revoked)
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatalf("unmet expectations: %v", err)
	}
}
