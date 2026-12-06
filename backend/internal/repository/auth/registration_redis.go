package auth

import (
	"context"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	service "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/service/auth"
	"github.com/redis/go-redis/v9"
)

const registrationKeyPrefix = "webauthn:registration:"

type challengeRedis interface {
	SetNX(context.Context, string, interface{}, time.Duration) *redis.BoolCmd
	GetDel(context.Context, string) *redis.StringCmd
}

type RegistrationChallengeStore struct{ client challengeRedis }

func NewRegistrationChallengeStore(client challengeRedis) *RegistrationChallengeStore {
	return &RegistrationChallengeStore{client: client}
}

func registrationKey(tokenHash [32]byte) string {
	return registrationKeyPrefix + hex.EncodeToString(tokenHash[:])
}

func RegistrationKey(tokenHash [32]byte) string { return registrationKey(tokenHash) }

func (s *RegistrationChallengeStore) Save(ctx context.Context, tokenHash [32]byte, registration service.Registration) error {
	ttl := time.Until(registration.Session.Expires)
	if ttl <= 0 {
		return service.ErrInvalidRegistration
	}
	data, err := json.Marshal(registration)
	if err != nil {
		return fmt.Errorf("encode registration: %w", err)
	}
	created, err := s.client.SetNX(ctx, registrationKey(tokenHash), data, ttl).Result()
	if err != nil {
		return fmt.Errorf("save registration: %w", err)
	}
	if !created {
		return fmt.Errorf("registration token already exists")
	}
	return nil
}

func (s *RegistrationChallengeStore) Consume(ctx context.Context, tokenHash [32]byte) (service.Registration, error) {
	data, err := s.client.GetDel(ctx, registrationKey(tokenHash)).Bytes()
	if errors.Is(err, redis.Nil) {
		return service.Registration{}, service.ErrInvalidRegistration
	}
	if err != nil {
		return service.Registration{}, fmt.Errorf("consume registration: %w", err)
	}
	var registration service.Registration
	if err := json.Unmarshal(data, &registration); err != nil {
		return service.Registration{}, fmt.Errorf("decode registration: %w", err)
	}
	return registration, nil
}
