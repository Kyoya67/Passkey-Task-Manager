# バックエンドテスト方針

達成予定日のRepository統合テストでは、目標期間内の予定日の保存、期間外への更新拒否、指定日のカレンダーでの予定イベント取得をPostgreSQLで検証する。実DBテストを除くGoal・TodoのHandler、Service、Repositoryの6パッケージ合算カバレッジは58.6%。

REST APIのHTTP処理、業務ルール、Repositoryのsqlc呼び出しを責務ごとにテストする。sqlcが生成したコード自体の単体テストは作成せず、生成コードを利用するRepositoryの引数、戻り値、エラー伝播をFakeで検証する。

## cmd/api

`main.go`では、CORS、タスクのOrigin検証、セッション検証、認証APIのレート制限を含む依存関係の組み立てを行う。`main`を直接起動する単体テストはなく、今回の計測では0.0%。判定処理は`internal/middleware`でテストする。

## internal/auth

`webauthn.go`では、次の観点をテストしている。ローカル・本番のRP IDとOriginでの初期化、RP表示名がプロダクト名「やることボード」であること、不正な設定の拒否、discoverable credentialとユーザー検証の必須設定を確認する。

`handler.go`では、次の観点をテストしている。Fake ServiceによるHTTPステータスの変換、Origin・Content-Type・JSON・本文サイズの確認、名前入力の受け渡しと不正名の400応答、内部エラーの非公開、登録開始レスポンスのキャッシュ抑止を確認する。

`service.go`では、次の観点をテストしている。入力名の空白除去・空欄・64文字上限、WebAuthnユーザー名・表示名への反映を確認する。保存先をFakeに差し替え、実WebAuthnライブラリと合成したnone attestationを使って登録成功、異なるChallenge・Origin・RP ID、ユーザー検証なし、期限切れ、ユーザーID不一致、再送を検証する。検証失敗時は保存先を呼ばず、登録IDを消費すること、DB障害と不正なCredentialを扱うことも確認する。

`repository.go`では、次の観点をテストしている。トランザクション開始失敗、実DBへのユーザーとCredentialの保存、Credential ID重複時にユーザー作成もロールバックすることを確認する。

`challenge.go`では、次の観点をテストしている。実RedisへのSessionData保存・復元、TTLによる期限切れ、登録IDの再使用拒否、8並列での消費成功が1回だけになること、破損データとRedis障害を確認する。HTTP→Service→実ライブラリ→Redis→実DBの登録成功・再送拒否も統合テストで確認する。端末の実パスキーを使うブラウザE2Eは未実施。

`handler.go`と`service.go`では、単一のHandler・Serviceによる登録・ログイン・ログアウトをテストする。discoverable credentialでのログイン開始、ログインIDの使い捨て、ユーザーハンド照合、合成署名を使った実WebAuthn検証、失敗時のCookie非発行、Origin制限、Cookie属性を確認する。ログアウトではOrigin拒否、セッションなし・期限切れ時の204、Cookie失効属性、Redis障害時の503を確認する。テストケースも`handler_test.go`と`service_test.go`にまとめている。`store.go`は`store_test.go`でFake Redisと実RedisによるTTL、キーの消費、セッション保存・読取・失効、無効・欠損・破損セッションの拒否を確認する。`repository.go`ではCredentialの検索・更新もテストする。ログイン全体の実DB統合テストは未実施。

ログイン失敗時はHandlerが入力解析とService検証の段階を固定ラベルで記録すること、Serviceが拒否理由を機密値なしで分類すること、クライアントやログに内部エラーとセッショントークンが出ないことを確認する。

| ファイル | 関数 | カバレッジ |
|---|---|---:|
| webauthn.go | NewWebAuthn | 100.0% |
| handler.go | NewHandler | 100.0% |
|  | BeginRegistration | 95.0% |
|  | FinishRegistration | 95.7% |
|  | checkOrigin | 100.0% |
| service.go | NewService | 100.0% |
|  | BeginRegistration | 85.7% |
|  | FinishRegistration | 100.0% |
|  | WebAuthnID | 100.0% |
|  | WebAuthnName | 100.0% |
|  | WebAuthnDisplayName | 100.0% |
|  | WebAuthnCredentials | 0.0% |
| repository.go | NewRepository | 100.0% |
|  | CreateAccount | 81.2% |
| challenge.go | NewChallengeStore | 100.0% |
|  | registrationKey | 100.0% |
|  | Save | 91.7% |
|  | Consume | 100.0% |
| handler.go | BeginLogin | 88.9% |
|  | FinishLogin | 82.9% |
|  | Logout | 100.0% |
| service.go | WithLogin | 100.0% |
|  | Error | 0.0% |
|  | Unwrap | 100.0% |
|  | rejectLogin | 100.0% |
|  | loginReason | 100.0% |
|  | Logout | 100.0% |
|  | BeginLogin | 91.7% |
|  | FinishLogin | 93.0% |
|  | WebAuthnID | 100.0% |
|  | WebAuthnName | 0.0% |
|  | WebAuthnDisplayName | 0.0% |
|  | WebAuthnCredentials | 100.0% |
| store.go | NewLoginStore | 100.0% |
|  | loginKey | 100.0% |
|  | Save | 83.3% |
|  | Consume | 77.8% |
|  | NewSessionStore | 100.0% |
|  | sessionKey | 100.0% |
|  | Save | 83.3% |
|  | Load | 92.9% |
|  | Revoke | 100.0% |
| repository.go | FindCredential | 90.9% |
|  | UpdateCredential | 77.8% |
| **パッケージ合計（統合テスト込み）** |  | **90.1%** |

今回の計測ではローカルのPostgreSQLとRedisを使用した。`WebAuthnCredentials`は新規ユーザーの空Credential一覧を返すインターフェース実装で、登録経路では呼ばれない。

## internal/middleware

目標一覧・目標更新・カレンダー取得でセッションのユーザーIDがハンドラに渡ること、Originのない目標削除が403になることを検証する。

`cors_test.go`では、許可OriginへのCookie付きリクエストのCORSヘッダーを確認する。`cors.go`の`CORS`は単体テストで100.0%。

`auth_test.go`では、タスク一覧・作成・更新・削除の未ログイン拒否、正しいセッションの通過、期限切れ・不正セッションの拒否、Redis障害時の503、公開ルートとCORSプリフライトの通過を確認する。ユーザーIDをリクエストコンテキストへ渡すことも確認する。タスクの所有者条件はタスクパッケージで検証する。

`csrf_test.go`では、タスクの状態変更で許可Originを通し、別Origin・Originなし・`null`・似たドメインを403にすることを確認する。GET・OPTIONS、認証・ヘルスルートはこのミドルウェアの対象外であることも確認する。

`auth_rate_limit_test.go`では、認証APIのルート別上限、超過時の429と`Retry-After`、Redis障害時の503、ALBの`X-Forwarded-For`から最終IPを採用すること、対象外ルートの通過を確認する。ローカルRedisを使う統合テストではLuaスクリプトによる10回までの通過・11回目の拒否とTTL設定を確認する。

| ファイル | 関数 | カバレッジ |
|---|---|---:|
| auth.go | requiresSession | 100.0% |
|  | UserID | 100.0% |
|  | WithUserID | 100.0% |
|  | RequireTodoSession | 100.0% |
| cors.go | CORS | 100.0% |
| csrf.go | RequireTodoOrigin | 100.0% |
| auth_rate_limit.go | AuthRateLimit | 100.0% |
|  | authRateLimit | 83.3% |
|  | albClientIP | 100.0% |
| **パッケージ合計** |  | **93.8%** |

## internal/config

`config.go`では、次の観点をテストしている。認証設定の未指定・両方指定・片方だけ指定、Redis接続先とCSRF許可Originの必須条件、DB等の必須設定、環境変数の既定値、CORS・CSRFのOrigin一覧の分割を確認する。RP ID・Origin・Redis接続先・CSRF許可Originのいずれかがない場合は起動設定エラーとする。

| ファイル | 関数 | カバレッジ |
|---|---|---:|
| config.go | Load | 100.0% |
|  | getenvDefault | 100.0% |
|  | splitCSV | 100.0% |
| **パッケージ合計** | | **100.0%** |

## internal/router

`router.go`では、次の観点をテストしている。渡された登録・ログイン・ログアウトHandlerとタスクのHandlerが生成ルーティングへ接続され、Health APIへ到達すること、タスクルートが登録されていること、埋め込みOpenAPI定義が有効であることを確認する。RepositoryとServiceの組み立ては`cmd/api/main.go`が担当する。

| ファイル | 関数 | カバレッジ |
|---|---|---:|
| router.go | Register | 100.0% |
| **パッケージ合計** | | **100.0%** |

## internal/handler/todo

`handler_test.go`では、Fake Serviceを差し替え、認証済みユーザーIDの引き渡しと未認証リクエストの401、HTTPリクエストのバインド、必須の達成予定日がない作成リクエストの400、レスポンスJSON、ステータスコード、サービスエラーのHTTP変換、タスクのレスポンス変換をテストしている。目標IDと完了記録日は、値がある場合と未設定の場合の両方を確認する。503では操作名だけをログに残し、タイトルやDBエラー本文を漏らさないことも確認する。

| ファイル | 関数 | カバレッジ |
|---|---|---:|
| handler.go | NewHandler | 100.0% |
|  | serviceUnavailable | 100.0% |
|  | GetHealth | 100.0% |
|  | CreateTodo | 94.4% |
|  | ListTodos | 95.0% |
|  | UpdateTodo | 83.3% |
|  | ReorderTodo | 84.6% |
|  | DeleteTodo | 100.0% |
|  | RecordCompletedTodos | 70.0% |
|  | openapiDate | 100.0% |
|  | UpdateTodoCompletion | 64.3% |
|  | toTodo | 100.0% |
|  | requestStatus | 100.0% |

## internal/service/todo

`service_test.go`では、Fake Repositoryを差し替え、認証済みユーザーIDの引き渡し、タイトルと状態の入力検証、未完了タスク作成時に達成予定日が必須であること、ページネーションのデフォルト値・上限値・不正値、Repositoryエラーの伝播、`pgx.ErrNoRows`から`ErrNotFound`への変換をテストしている。

完了記録と記録日変更では、ユーザーID・タスクID・タイトル・日付の引き渡し、更新件数と戻り値、`pgx.ErrNoRows`から`ErrNotFound`への変換を確認する。

| ファイル | 関数 | カバレッジ |
|---|---|---:|
| service.go | NewService | 100.0% |
|  | normalizeStatus | 100.0% |
|  | Create | 84.6% |
|  | List | 100.0% |
|  | Update | 90.9% |
|  | Delete | 75.0% |
|  | Move | 83.3% |
|  | RecordCompleted | 100.0% |
|  | UpdateCompletion | 75.0% |

## internal/service/goal

`service_test.go`では、Fake Repositoryを差し替え、目標名・色・期間の入力検証、目標期間の前後関係、カレンダー月の解析と月末計算、RepositoryへのユーザーID・期間の受け渡し、`pgx.ErrNoRows`から`ErrNotFound`への変換を検証している。目標達成日を保存する処理は仕様から削除されているため、テスト対象にも含めない。

| ファイル | 関数 | カバレッジ |
|---|---|---:|
| service.go | NewService | 100.0% |
|  | Calendar | 100.0% |
|  | validateInput | 100.0% |
|  | Create | 66.7% |
|  | List | 0.0% |
|  | Update | 50.0% |
|  | Delete | 75.0% |

## internal/handler/goal

`handler_test.go`では、Fake Serviceを差し替え、認証済みユーザーIDとGoal作成入力の受け渡し、作成成功時の201、Calendarの内部エラー503を確認する。達成APIは仕様から削除されているため、テスト対象に含めない。

| ファイル | 関数 | カバレッジ |
|---|---|---:|
| handler.go | NewHandler | 100.0% |
|  | CreateGoal | 70.0% |
|  | GetCalendar | 42.9% |
|  | date | 100.0% |
|  | toGoal | 100.0% |

## internal/repository/goal

`repository_test.go`では、sqlcクエリFakeを差し替え、Goal CRUDとCalendarの引数変換、`pgtype.UUID`・`pgtype.Date`への変換、戻り値とDBエラーの伝播を確認する。

| ファイル | 関数 | カバレッジ |
|---|---|---:|
| repository.go | Calendar | 88.9% |
|  | NewRepository | 100.0% |
|  | owner | 100.0% |
|  | dbDate | 100.0% |
|  | Create | 100.0% |
|  | List | 100.0% |
|  | Get | 100.0% |
|  | Update | 100.0% |
|  | Delete | 100.0% |

## internal/repository/todo

`repository_test.go`では、sqlcのクエリメソッドを持つFakeを差し替え、Create、List、Update、Deleteへ渡す所有者IDを含む引数、戻り値の受け渡し、Repositoryでのエラー伝播をテストしている。`repository_integration_test.go`では、実DBでの所有者別一覧、同じ状態内でのpositionによる並べ替え、完了タスクの並べ替え、異なる状態・所有者のタスクを基準にした並べ替えの拒否、他ユーザーによる更新・削除の拒否、`user_id`を指定しないINSERTの拒否などを検証する。以下は実DBを使った統合テスト込みの計測値。

| ファイル | 関数 | カバレッジ |
|---|---|---:|
| repository.go | NewRepository | 100.0% |
|  | Move | 0.0% |
|  | Create | 100.0% |
|  | List | 100.0% |
|  | Update | 100.0% |
|  | Delete | 100.0% |
| **パッケージ合計（統合テストなし）** |  | **11.3%** |

## internal/repository/todo（統合テスト）

`repository_integration_test.go`では、`INTEGRATION_DATABASE_URL`で指定したPostgreSQLへ接続し、Fakeを使わずにCreate、List、Update、Move、Deleteを実行している。所有者ごとの分離、`user_id`なしのINSERT拒否、作成したタスクの保存、一覧取得、ステータスの保存・更新・省略時の維持、不正なステータスのDB制約、各状態内のposition並べ替え、他状態・他所有者を基準にした並べ替え拒否、更新後のタイトルと`updated_at`、削除後の更新失敗を検証する。

今回の実行環境では`INTEGRATION_DATABASE_URL`が未設定のため、`TestRepositoryIntegration`はスキップされた。統合テスト単独のカバレッジは未計測。

## カバレッジ計測結果

`GOCACHE=/tmp/passkey-todo-go-cache go test ./... -coverprofile=/tmp/passkey-todo-coverage.out`を実行し、`go tool cover -func=/tmp/passkey-todo-coverage.out`で確認した結果。PostgreSQL統合テストは接続URL未設定でスキップされた。全パッケージの数値には、直接テストしていない起動処理と生成コードも含む。

| 対象パッケージ | カバレッジ |
|---|---:|
| cmd/api | 0.0% |
| internal/handler/auth | 91.2% |
| internal/config | 100.0% |
| internal/database | 22.2% |
| internal/database/sqlc | 0.0% |
| internal/handler/todo | 93.7% |
| internal/middleware | 92.4% |
| internal/openapi | 0.0% |
| internal/repository/auth | 61.4% |
| internal/repository/todo | 11.3% |
| internal/router | 100.0% |
| internal/service/auth | 89.5% |
| internal/service/todo | 94.4% |
| **全パッケージ合計** | **48.4%** |

PostgreSQL・Redis統合テストをこの変更では実行していないため、統合テスト単独のカバレッジは未計測。

全パッケージの値には、手動起動をエントリーポイントとする`cmd/api`、DB接続、sqlc・oapi-codegenの生成コード、Router、CORSミドルウェアが含まれる。生成コードは直接編集していない。Goのパッケージ単位の計測では、テスト対象パッケージ外にある生成sqlcコードは0.0%と表示されるため、Repository統合テストの実行有無とは区別する。

## 検証コマンド

`backend`ディレクトリで次のコマンドを実行する。

- `go test ./...`
- `go test ./... -coverprofile=coverage.out`
- `go tool cover -func=coverage.out`
- `go vet ./...`

PostgreSQL・Redisの統合テストは、DBコンテナ、マイグレーション、Redisを準備し、両方の接続先を指定して実行する。

- `INTEGRATION_DATABASE_URL='postgres://todo:secret@localhost:5432/todo?sslmode=disable' REDIS_TEST_ADDR='127.0.0.1:6379' go test ./... -coverprofile=coverage.out -count=1`
