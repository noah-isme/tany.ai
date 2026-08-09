package dto

import (
	"errors"
	"testing"
)

func TestValidateAvatarURLUsesExactHTTPSHostAllowlist(t *testing.T) {
	allowed := []string{"cdn.example.com"}

	if err := ValidateAvatarURL("https://cdn.example.com/avatar.png?sig=abc", allowed); err != nil {
		t.Fatalf("expected configured host to be accepted: %v", err)
	}
	for _, value := range []string{
		"http://cdn.example.com/avatar.png",
		"https://cdn.example.com.evil.test/avatar.png",
		"https://cdn.example.com@evil.test/avatar.png",
		"https://cdn.example.com:8443/avatar.png",
	} {
		if err := ValidateAvatarURL(value, allowed); !errors.Is(err, ErrAvatarURLNotAllowed) {
			t.Fatalf("expected %q to be rejected, got %v", value, err)
		}
	}
}
