package main

import (
	"context"
	"crypto/tls"
	"log"
	"time"

	"github.com/labstack/echo/v4"
	"github.com/redis/go-redis/v9"

	"github.com/Kyoya67/Passkey-Task-Manager/backend/internal/config"
	"github.com/Kyoya67/Passkey-Task-Manager/backend/internal/database"
	sqlc "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/database/sqlc"
	authHandler "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/handler/auth"
	goalHandler "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/handler/goal"
	todoHandler "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/handler/todo"
	"github.com/Kyoya67/Passkey-Task-Manager/backend/internal/middleware"
	authRepository "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/repository/auth"
	goalRepository "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/repository/goal"
	todoRepository "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/repository/todo"
	"github.com/Kyoya67/Passkey-Task-Manager/backend/internal/router"
	authService "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/service/auth"
	goalService "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/service/goal"
	todoService "github.com/Kyoya67/Passkey-Task-Manager/backend/internal/service/todo"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("load config: %v", err)
	}

	ctx := context.Background()

	pool, err := database.NewPool(ctx, cfg)
	if err != nil {
		log.Fatalf("connect database: %v", err)
	}
	defer pool.Close()

	queries := sqlc.New(pool)
	todoRepositoryInstance := todoRepository.NewRepository(queries, pool)
	todoServiceInstance := todoService.NewService(todoRepositoryInstance)
	todoHandlerInstance := todoHandler.NewHandler(todoServiceInstance)
	goalRepositoryInstance := goalRepository.NewRepository(queries)
	goalServiceInstance := goalService.NewService(goalRepositoryInstance)
	goalHandlerInstance := goalHandler.NewHandler(goalServiceInstance)

	redisOptions := &redis.Options{Addr: cfg.RedisAddress}
	if cfg.RedisTLS {
		redisOptions.TLSConfig = &tls.Config{MinVersion: tls.VersionTLS12}
	}
	redisClient := redis.NewClient(redisOptions)
	defer func() { _ = redisClient.Close() }()
	pingCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
	err = redisClient.Ping(pingCtx).Err()
	cancel()
	if err != nil {
		log.Fatalf("connect Redis: %v", err)
	}
	verifier, err := authService.NewWebAuthn(cfg.WebAuthnRPID, cfg.WebAuthnOrigin)
	if err != nil {
		log.Fatalf("configure WebAuthn: %v", err)
	}
	authRepositoryInstance := authRepository.NewRepository(pool, queries)
	registrationChallengeStore := authRepository.NewRegistrationChallengeStore(redisClient)
	loginChallengeStore := authRepository.NewLoginChallengeStore(redisClient)
	sessionStore := authRepository.NewSessionStore(redisClient)

	authServiceInstance := authService.NewService(
		authService.RegistrationDependencies{
			Verifier:   verifier,
			Accounts:   authRepositoryInstance,
			Challenges: registrationChallengeStore,
		},
		authService.LoginDependencies{
			Verifier:   verifier,
			Accounts:   authRepositoryInstance,
			Challenges: loginChallengeStore,
			Sessions:   sessionStore,
		},
	)
	authHandlerInstance := authHandler.NewHandler(authServiceInstance, authServiceInstance, cfg.WebAuthnOrigin)

	e := echo.New()
	e.Use(middleware.CORS(cfg.CORSAllowedOrigins))
	e.Use(middleware.RequireTodoOrigin(cfg.CSRFAllowedOrigins))
	e.Use(middleware.RequireTodoSession(sessionStore))
	e.Use(middleware.AuthRateLimit(redisClient, cfg.WebAuthnRPID == "localhost"))
	router.Register(e, todoHandlerInstance, authHandlerInstance, goalHandlerInstance)
	e.Logger.Fatal(e.Start(":" + cfg.AppPort))
}
