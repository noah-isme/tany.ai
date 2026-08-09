package analytics

import (
	"testing"
	"time"
)

func TestParseAnalyticsBoundaryDateOnlyUsesExclusiveEnd(t *testing.T) {
	start, err := parseAnalyticsBoundary("2026-08-09", false)
	if err != nil {
		t.Fatalf("parse start: %v", err)
	}
	end, err := parseAnalyticsBoundary("2026-08-09", true)
	if err != nil {
		t.Fatalf("parse end: %v", err)
	}

	expectedStart := time.Date(2026, 8, 9, 0, 0, 0, 0, time.UTC)
	expectedEnd := expectedStart.AddDate(0, 0, 1)
	if !start.Equal(expectedStart) || !end.Equal(expectedEnd) {
		t.Fatalf("expected [%s, %s), got [%s, %s)", expectedStart, expectedEnd, start, end)
	}
}

func TestParseAnalyticsBoundaryPreservesTimestamp(t *testing.T) {
	value := "2026-08-09T12:34:56Z"
	parsed, err := parseAnalyticsBoundary(value, true)
	if err != nil {
		t.Fatalf("parse timestamp: %v", err)
	}
	if parsed.Format(time.RFC3339) != value {
		t.Fatalf("expected timestamp to be preserved, got %s", parsed.Format(time.RFC3339))
	}
}
