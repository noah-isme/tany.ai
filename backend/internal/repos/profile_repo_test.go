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

func TestProfileRepositoryGet(t *testing.T) {
	db, mock, err := sqlmock.New()
	if err != nil {
		t.Fatalf("failed to create sqlmock: %v", err)
	}
	defer db.Close()

	repo := NewProfileRepository(sqlx.NewDb(db, "sqlmock"))

	id := uuid.New()
	updatedAt := time.Now()

	rows := sqlmock.NewRows([]string{"id", "name", "title", "bio", "email", "phone", "location", "avatar_url", "updated_at"}).
		AddRow(id, "John Doe", "Dev", "Bio", "john@example.com", "123", "NYC", "url", updatedAt)

	mock.ExpectQuery(regexp.QuoteMeta(`SELECT id, name, title, bio, email, phone, location, avatar_url, updated_at FROM profile LIMIT 1`)).
		WillReturnRows(rows)

	profile, err := repo.Get(context.Background())
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	if profile.ID != id {
		t.Errorf("expected ID %v, got %v", id, profile.ID)
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatalf("unmet expectations: %v", err)
	}
}

func TestProfileRepositoryGetNotFound(t *testing.T) {
	db, mock, err := sqlmock.New()
	if err != nil {
		t.Fatalf("failed to create sqlmock: %v", err)
	}
	defer db.Close()

	repo := NewProfileRepository(sqlx.NewDb(db, "sqlmock"))

	mock.ExpectQuery(regexp.QuoteMeta(`SELECT id, name, title, bio, email, phone, location, avatar_url, updated_at FROM profile LIMIT 1`)).
		WillReturnError(sql.ErrNoRows)

	_, err = repo.Get(context.Background())
	if err != ErrNotFound {
		t.Fatalf("expected ErrNotFound, got %v", err)
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatalf("unmet expectations: %v", err)
	}
}

func TestProfileRepositoryUpsertInsert(t *testing.T) {
	db, mock, err := sqlmock.New()
	if err != nil {
		t.Fatalf("failed to create sqlmock: %v", err)
	}
	defer db.Close()

	repo := NewProfileRepository(sqlx.NewDb(db, "sqlmock"))

	profile := models.Profile{
		Name:      "John Doe",
		Title:     "Dev",
		Bio:       "Bio",
		Email:     "john@example.com",
		Phone:     "123",
		Location:  "NYC",
		AvatarURL: "url",
	}

	// GET returning no rows (ErrNoRows)
	mock.ExpectQuery(regexp.QuoteMeta(`SELECT id, name, title, bio, email, phone, location, avatar_url, updated_at FROM profile LIMIT 1`)).
		WillReturnError(sql.ErrNoRows)

	id := uuid.New()
	updatedAt := time.Now()

	rows := sqlmock.NewRows([]string{"id", "name", "title", "bio", "email", "phone", "location", "avatar_url", "updated_at"}).
		AddRow(id, profile.Name, profile.Title, profile.Bio, profile.Email, profile.Phone, profile.Location, profile.AvatarURL, updatedAt)

	mock.ExpectQuery(regexp.QuoteMeta(`INSERT INTO profile (name, title, bio, email, phone, location, avatar_url)
VALUES ($1, $2, $3, $4, $5, $6, $7)
RETURNING id, name, title, bio, email, phone, location, avatar_url, updated_at`)).
		WithArgs(profile.Name, profile.Title, profile.Bio, profile.Email, profile.Phone, profile.Location, profile.AvatarURL).
		WillReturnRows(rows)

	res, err := repo.Upsert(context.Background(), profile)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	if res.ID != id {
		t.Errorf("expected ID %v, got %v", id, res.ID)
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatalf("unmet expectations: %v", err)
	}
}
