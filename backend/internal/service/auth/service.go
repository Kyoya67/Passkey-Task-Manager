package auth

type Service struct {
	registrationVerifier   registrationVerifier
	registrationAccounts   RegistrationAccounts
	registrationChallenges RegistrationStore
	loginVerifier          loginVerifier
	loginAccounts          loginAccounts
	loginChallenges        loginChallenges
	loginSessions          loginSessions
}

func NewService(registration RegistrationDependencies, login LoginDependencies) *Service {
	return &Service{
		registrationVerifier:   registration.Verifier,
		registrationAccounts:   registration.Accounts,
		registrationChallenges: registration.Challenges,
		loginVerifier:          login.Verifier,
		loginAccounts:          login.Accounts,
		loginChallenges:        login.Challenges,
		loginSessions:          login.Sessions,
	}
}
