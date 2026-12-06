package auth

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"testing"

	repository "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/repository/auth"
	service "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/service/auth"
	"github.com/fxamacker/cbor/v2"
	"github.com/go-webauthn/webauthn/protocol"
)

var ErrInvalidRegistration = service.ErrInvalidRegistration
var ErrInvalidLogin = service.ErrInvalidLogin
var ErrSessionNotFound = repository.ErrSessionNotFound
var NewWebAuthn = service.NewWebAuthn
var NewService = service.NewService
var NewRepository = repository.NewRepository
var NewSessionStore = repository.NewSessionStore
var NewRegistrationChallengeStore = repository.NewRegistrationChallengeStore
var registrationKey = repository.RegistrationKey

type RegistrationDependencies = service.RegistrationDependencies
type LoginDependencies = service.LoginDependencies

func registrationResponse(t *testing.T, challenge, origin, rpID string, flags byte) protocol.CredentialCreationResponse {
	t.Helper()
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	cose, err := cbor.Marshal(map[int]any{1: 2, 3: -7, -1: 1, -2: key.X.FillBytes(make([]byte, 32)), -3: key.Y.FillBytes(make([]byte, 32))})
	if err != nil {
		t.Fatal(err)
	}
	rpHash := sha256.Sum256([]byte(rpID))
	data := append([]byte{}, rpHash[:]...)
	data = append(data, flags, 0, 0, 0, 0)
	data = append(data, make([]byte, 16)...)
	credentialID := make([]byte, 32)
	if _, err := rand.Read(credentialID); err != nil {
		t.Fatal(err)
	}
	data = append(data, 0, byte(len(credentialID)))
	data = append(data, credentialID...)
	data = append(data, cose...)
	attestation, err := cbor.Marshal(map[string]any{"fmt": "none", "authData": data, "attStmt": map[string]any{}})
	if err != nil {
		t.Fatal(err)
	}
	client, err := json.Marshal(map[string]any{"type": "webauthn.create", "challenge": challenge, "origin": origin})
	if err != nil {
		t.Fatal(err)
	}
	var response protocol.CredentialCreationResponse
	response.ID = base64.RawURLEncoding.EncodeToString(credentialID)
	response.RawID = credentialID
	response.Type = "public-key"
	response.AttestationResponse.ClientDataJSON = client
	response.AttestationResponse.AttestationObject = attestation
	return response
}
