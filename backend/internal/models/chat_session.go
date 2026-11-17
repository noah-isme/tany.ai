package models

import (
	"time"

	"github.com/google/uuid"
)

// ChatSession groups related chat messages into a conversation.
type ChatSession struct {
	ID    uuid.UUID `db:"id" json:"id"`
	Title string    `db:"title" json:"title"`
	// IPHash is intentionally left empty. Behind the edge proxy every visitor
	// shares one client IP (server.go: SetTrustedProxies(nil)), so it cannot
	// identify an owner, and a hash of an IP is still brute-forceable personal
	// data. Replace it with a real per-visitor owner before re-enabling listing.
	IPHash    string    `db:"ip_hash" json:"-"`
	CreatedAt time.Time `db:"created_at" json:"createdAt"`
	UpdatedAt time.Time `db:"updated_at" json:"updatedAt"`
}
