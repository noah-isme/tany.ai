// Package jobs provides a small in-process coordinator for long-running admin
// operations. It deliberately keeps only job metadata in memory; the work
// itself remains in the existing services and repositories.
package jobs

import (
	"context"
	"errors"
	"sync"
	"time"

	"github.com/google/uuid"
)

// Status describes the lifecycle state of a background job.
type Status string

const (
	StatusQueued    Status = "queued"
	StatusRunning   Status = "running"
	StatusSucceeded Status = "succeeded"
	StatusFailed    Status = "failed"
)

// Kind identifies the operation being run.
type Kind string

const (
	KindExternalSync Kind = "external_sync"
	KindReindex      Kind = "reindex"
)

// ErrActive indicates that another sync or reindex is already in progress.
var ErrActive = errors.New("another background job is already running")

// Job is the public status representation returned by the admin API.
type Job struct {
	ID         uuid.UUID  `json:"id"`
	Kind       Kind       `json:"type"`
	Status     Status     `json:"status"`
	CreatedAt  time.Time  `json:"createdAt"`
	StartedAt  *time.Time `json:"startedAt,omitempty"`
	FinishedAt *time.Time `json:"finishedAt,omitempty"`
	Result     any        `json:"result,omitempty"`
	Error      string     `json:"error,omitempty"`
}

// Work is the operation executed outside the HTTP request.
type Work func(context.Context) (any, error)

type record struct {
	Job
}

// Manager runs at most one long-running admin job at a time.
type Manager struct {
	mu     sync.RWMutex
	jobs   map[uuid.UUID]*record
	active uuid.UUID
	ctx    context.Context
	cancel context.CancelFunc
}

// NewManager creates a job manager with a lifecycle independent of any one
// HTTP request. Close it when the server shuts down.
func NewManager() *Manager {
	ctx, cancel := context.WithCancel(context.Background())
	return &Manager{
		jobs:   make(map[uuid.UUID]*record),
		ctx:    ctx,
		cancel: cancel,
	}
}

// Submit registers and starts a job. The returned status is safe to expose to
// the caller immediately; the job may already be running by the time it is
// serialized.
func (m *Manager) Submit(kind Kind, work Work) (Job, error) {
	if m == nil {
		return Job{}, errors.New("job manager is nil")
	}
	if work == nil {
		return Job{}, errors.New("job work is required")
	}

	now := time.Now().UTC()
	job := Job{
		ID:        uuid.New(),
		Kind:      kind,
		Status:    StatusQueued,
		CreatedAt: now,
	}

	m.mu.Lock()
	defer m.mu.Unlock()
	if m.active != uuid.Nil {
		return Job{}, ErrActive
	}
	m.jobs[job.ID] = &record{Job: job}
	m.active = job.ID
	go m.execute(job.ID, work)
	return job, nil
}

func (m *Manager) execute(id uuid.UUID, work Work) {
	m.mu.Lock()
	if current, ok := m.jobs[id]; ok {
		now := time.Now().UTC()
		current.Status = StatusRunning
		current.StartedAt = &now
	}
	m.mu.Unlock()

	result, err := work(m.ctx)

	m.mu.Lock()
	defer m.mu.Unlock()
	current, ok := m.jobs[id]
	if !ok {
		return
	}
	now := time.Now().UTC()
	current.FinishedAt = &now
	if err != nil {
		current.Status = StatusFailed
		current.Error = err.Error()
	} else {
		current.Status = StatusSucceeded
		current.Result = result
	}
	if m.active == id {
		m.active = uuid.Nil
	}
}

// Get returns a snapshot of a job's current status.
func (m *Manager) Get(id uuid.UUID) (Job, bool) {
	if m == nil {
		return Job{}, false
	}
	m.mu.RLock()
	defer m.mu.RUnlock()
	current, ok := m.jobs[id]
	if !ok {
		return Job{}, false
	}
	return current.Job, true
}

// Close cancels the manager context so active work can stop during shutdown.
func (m *Manager) Close() {
	if m != nil && m.cancel != nil {
		m.cancel()
	}
}
