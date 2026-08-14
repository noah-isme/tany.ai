package repos_test

import (
	"context"
	"database/sql"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
	"github.com/tanydotai/tanyai/backend/internal/models"
	"github.com/tanydotai/tanyai/backend/internal/repos"
)

func TestSessionRepositoryCreate(t *testing.T) {
	db, mock, err := sqlmock.New()
	if err != nil {
		t.Fatalf("an error '%s' was not expected when opening a stub database connection", err)
	}
	defer db.Close()
	sqlxDB := sqlx.NewDb(db, "sqlmock")
	repo := repos.NewSessionRepository(sqlxDB)

	session := models.ChatSession{
		Title:  "Test Session",
		IPHash: "somehash",
	}

	id := uuid.New()
	now := time.Now()
	rows := sqlmock.NewRows([]string{"id", "title", "ip_hash", "created_at", "updated_at"}).
		AddRow(id, session.Title, session.IPHash, now, now)

	mock.ExpectQuery("^INSERT INTO chat_sessions").
		WithArgs(session.Title, session.IPHash).
		WillReturnRows(rows)

	ctx := context.Background()
	created, err := repo.Create(ctx, session)
	if err != nil {
		t.Errorf("error was not expected while inserting session: %s", err)
	}

	if created.ID != id {
		t.Errorf("expected id %v, got %v", id, created.ID)
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Errorf("there were unfulfilled expectations: %s", err)
	}
}

func TestSessionRepositoryGet(t *testing.T) {
	db, mock, err := sqlmock.New()
	if err != nil {
		t.Fatalf("an error '%s' was not expected when opening a stub database connection", err)
	}
	defer db.Close()
	sqlxDB := sqlx.NewDb(db, "sqlmock")
	repo := repos.NewSessionRepository(sqlxDB)

	id := uuid.New()
	now := time.Now()
	rows := sqlmock.NewRows([]string{"id", "title", "ip_hash", "created_at", "updated_at"}).
		AddRow(id, "Test Session", "somehash", now, now)

	mock.ExpectQuery("^SELECT id, title, ip_hash, created_at, updated_at FROM chat_sessions WHERE id = \\$1$").
		WithArgs(id).
		WillReturnRows(rows)

	ctx := context.Background()
	session, err := repo.Get(ctx, id)
	if err != nil {
		t.Errorf("error was not expected while getting session: %s", err)
	}

	if session.ID != id {
		t.Errorf("expected id %v, got %v", id, session.ID)
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Errorf("there were unfulfilled expectations: %s", err)
	}
}

func TestSessionRepositoryGetNotFound(t *testing.T) {
	db, mock, err := sqlmock.New()
	if err != nil {
		t.Fatalf("an error '%s' was not expected when opening a stub database connection", err)
	}
	defer db.Close()
	sqlxDB := sqlx.NewDb(db, "sqlmock")
	repo := repos.NewSessionRepository(sqlxDB)

	id := uuid.New()
	mock.ExpectQuery("^SELECT id, title, ip_hash, created_at, updated_at FROM chat_sessions WHERE id = \\$1$").
		WithArgs(id).
		WillReturnError(sql.ErrNoRows)

	ctx := context.Background()
	_, err = repo.Get(ctx, id)
	if err != repos.ErrNotFound {
		t.Errorf("expected ErrNotFound, got %v", err)
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Errorf("there were unfulfilled expectations: %s", err)
	}
}

func TestSessionRepositoryDelete(t *testing.T) {
	db, mock, err := sqlmock.New()
	if err != nil {
		t.Fatalf("an error '%s' was not expected when opening a stub database connection", err)
	}
	defer db.Close()
	sqlxDB := sqlx.NewDb(db, "sqlmock")
	repo := repos.NewSessionRepository(sqlxDB)

	id := uuid.New()
	mock.ExpectExec("^DELETE FROM chat_sessions WHERE id = \\$1$").
		WithArgs(id).
		WillReturnResult(sqlmock.NewResult(1, 1))

	ctx := context.Background()
	err = repo.Delete(ctx, id)
	if err != nil {
		t.Errorf("error was not expected while deleting session: %s", err)
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Errorf("there were unfulfilled expectations: %s", err)
	}
}

func TestSessionRepositoryDeleteNotFound(t *testing.T) {
	db, mock, err := sqlmock.New()
	if err != nil {
		t.Fatalf("an error '%s' was not expected when opening a stub database connection", err)
	}
	defer db.Close()
	sqlxDB := sqlx.NewDb(db, "sqlmock")
	repo := repos.NewSessionRepository(sqlxDB)

	id := uuid.New()
	mock.ExpectExec("^DELETE FROM chat_sessions WHERE id = \\$1$").
		WithArgs(id).
		WillReturnResult(sqlmock.NewResult(0, 0))

	ctx := context.Background()
	err = repo.Delete(ctx, id)
	if err != repos.ErrNotFound {
		t.Errorf("expected ErrNotFound, got %v", err)
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Errorf("there were unfulfilled expectations: %s", err)
	}
}
