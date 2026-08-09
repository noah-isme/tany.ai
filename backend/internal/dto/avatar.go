package dto

import (
	"errors"
	"net/url"
	"strings"
)

// ErrAvatarURLNotAllowed indicates that an avatar URL is not served by a
// configured storage or CDN host.
var ErrAvatarURLNotAllowed = errors.New("avatar URL host is not approved")

// ValidateAvatarURL restricts avatars to HTTPS URLs on an explicit allowlist.
// The allowlist contains hostnames, never arbitrary URL prefixes or suffixes.
func ValidateAvatarURL(raw string, allowedHosts []string) error {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return nil
	}

	parsed, err := url.Parse(raw)
	if err != nil || parsed.Scheme != "https" || parsed.Hostname() == "" || parsed.User != nil {
		return ErrAvatarURLNotAllowed
	}
	if port := parsed.Port(); port != "" && port != "443" {
		return ErrAvatarURLNotAllowed
	}

	host := normalizeAvatarHost(parsed.Hostname())
	for _, allowed := range allowedHosts {
		if host == normalizeAvatarHost(allowed) {
			return nil
		}
	}
	return ErrAvatarURLNotAllowed
}

func normalizeAvatarHost(value string) string {
	value = strings.TrimSpace(strings.ToLower(value))
	if strings.Contains(value, "://") {
		if parsed, err := url.Parse(value); err == nil {
			value = parsed.Hostname()
		}
	}
	return strings.TrimSuffix(value, ".")
}
