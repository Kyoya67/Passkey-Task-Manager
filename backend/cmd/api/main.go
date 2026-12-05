package main

import (
	"context"
	"crypto/tls"
	"log"
	"time"

	"github.com/labstack/echo/v4"
	"github.com/redis/go-redis/v9"

	"github.com/catechlounge/kyoya67-todo/backend/internal/config"
	"github.com/catechlounge/kyoya67-todo/backend/internal/database"
	sqlc "github.com/catechlounge/kyoya67-todo/backend/internal/database/sqlc"
	authHandler "github.com/catechlounge/kyoya67-todo/backend/internal/handler/auth"
	todoHandler "github.com/catechlounge/kyoya67-todo/backend/internal/handler/todo"
	"github.com/catechlounge/kyoya67-todo/backend/internal/middleware"
	authRepository "github.com/catechlounge/kyoya67-todo/backend/internal/repository/auth"
	todoRepository "github.com/catechlounge/kyoya67-todo/backend/internal/repository/todo"
	"github.com/catechlounge/kyoya67-todo/backend/internal/router"
	authService "github.com/catechlounge/kyoya67-todo/backend/internal/service/auth"
	todoService "github.com/catechlounge/kyoya67-todo/backend/internal/service/todo"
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
			Sessions:   sessionStore,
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
	router.Register(e, todoHandlerInstance, authHandlerInstance)
	e.Logger.Fatal(e.Start(":" + cfg.AppPort))
}
