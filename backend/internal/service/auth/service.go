package auth

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"fmt"
)

type sessionStore interface {
	Save(context.Context, [32]byte, [16]byte) error
	Revoke(context.Context, string) error
}

type Service struct {
	registrationVerifier   registrationVerifier
	registrationAccounts   RegistrationAccounts
	registrationChallenges RegistrationStore
	registrationSessions   sessionStore
	loginVerifier          loginVerifier
	loginAccounts          loginAccounts
	loginChallenges        loginChallenges
	loginSessions          sessionStore
}

func NewService(registration RegistrationDependencies, login LoginDependencies) *Service {
	return &Service{
		registrationVerifier:   registration.Verifier,
		registrationAccounts:   registration.Accounts,
		registrationChallenges: registration.Challenges,
		registrationSessions:   registration.Sessions,
		loginVerifier:          login.Verifier,
		loginAccounts:          login.Accounts,
		loginChallenges:        login.Challenges,
		loginSessions:          login.Sessions,
	}
}

func createSession(ctx context.Context, sessions sessionStore, userID [16]byte) (string, error) {
	if sessions == nil {
		return "", fmt.Errorf("session store is not configured")
	}
	var token [32]byte
	if _, err := rand.Read(token[:]); err != nil {
		return "", fmt.Errorf("generate session token: %w", err)
	}
	if err := sessions.Save(ctx, sha256.Sum256(token[:]), userID); err != nil {
		return "", fmt.Errorf("save session: %w", err)
	}
	return base64.RawURLEncoding.EncodeToString(token[:]), nil
}
