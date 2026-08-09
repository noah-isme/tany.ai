package jobs

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/stretchr/testify/require"
)

func TestManagerPreventsConcurrentJobsAndTracksCompletion(t *testing.T) {
	manager := NewManager()
	t.Cleanup(manager.Close)

	started := make(chan struct{})
	release := make(chan struct{})
	job, err := manager.Submit(KindReindex, func(context.Context) (any, error) {
		close(started)
		<-release
		return map[string]int{"indexed": 2}, nil
	})
	require.NoError(t, err)
	<-started

	_, err = manager.Submit(KindExternalSync, func(context.Context) (any, error) { return nil, nil })
	require.ErrorIs(t, err, ErrActive)

	running, ok := manager.Get(job.ID)
	require.True(t, ok)
	require.Equal(t, StatusRunning, running.Status)

	close(release)
	require.Eventually(t, func() bool {
		completed, ok := manager.Get(job.ID)
		return ok && completed.Status == StatusSucceeded
	}, time.Second, time.Millisecond)

	completed, ok := manager.Get(job.ID)
	require.True(t, ok)
	require.Equal(t, map[string]int{"indexed": 2}, completed.Result)
}

func TestManagerRecordsFailure(t *testing.T) {
	manager := NewManager()
	t.Cleanup(manager.Close)

	job, err := manager.Submit(KindExternalSync, func(context.Context) (any, error) {
		return nil, errors.New("provider unavailable")
	})
	require.NoError(t, err)

	require.Eventually(t, func() bool {
		failed, ok := manager.Get(job.ID)
		return ok && failed.Status == StatusFailed
	}, time.Second, time.Millisecond)

	failed, ok := manager.Get(job.ID)
	require.True(t, ok)
	require.Equal(t, "provider unavailable", failed.Error)
}
