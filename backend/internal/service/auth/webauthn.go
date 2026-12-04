package auth

import (
	"fmt"
	"net/url"
	"strings"

	"github.com/go-webauthn/webauthn/protocol"
	"github.com/go-webauthn/webauthn/webauthn"
)

func NewWebAuthn(rpID, origin string) (*webauthn.WebAuthn, error) {
	if strings.TrimSpace(rpID) == "" || strings.TrimSpace(origin) == "" {
		return nil, fmt.Errorf("RP ID and origin are required")
	}
	if !isValidOrigin(rpID, origin) {
		return nil, fmt.Errorf("origin must be an HTTPS origin for the RP ID (HTTP is allowed only for localhost)")
	}
	return webauthn.New(&webauthn.Config{
		RPID:          rpID,
		RPDisplayName: "Kyoya67 TODO",
		RPOrigins:     []string{origin},
		AuthenticatorSelection: protocol.AuthenticatorSelection{
			ResidentKey:      protocol.ResidentKeyRequirementRequired,
			UserVerification: protocol.VerificationRequired,
		},
		Timeouts: webauthn.TimeoutsConfig{Registration: webauthn.TimeoutConfig{
			Enforce: true, Timeout: lifetime, TimeoutUVD: lifetime,
		}},
	})
}

func isValidOrigin(rpID, origin string) bool {
	parsed, err := url.Parse(origin)
	if err != nil {
		return false
	}
	if parsed.Hostname() != rpID || parsed.User != nil || parsed.Path != "" || parsed.RawQuery != "" || parsed.Fragment != "" {
		return false
	}
	return parsed.Scheme == "https" || (rpID == "localhost" && parsed.Scheme == "http")
}
