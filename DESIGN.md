# Design Doc

## 1. 開発方針
    
### 1.1 モノレポ構成

バックエンド、将来追加するフロントエンド、IaCを同一リポジトリで管理するモノレポ構成を採用する。

```text
プロジェクトルート/
├── backend/
├── frontend/
├── api/
├── infra/
├── compose.local.yaml
├── compose.lightsail.yaml
├── AGENTS.md
├── DESIGN.md
└── README.md
```

- `backend/`ではGo、Echo、PostgreSQLアクセス、REST APIを管理する。
- `frontend/`は静的フロントエンドを管理し、AWS Amplify Hostingで配信する。
- `api/`ではバックエンドとフロントエンドで共有するAPI仕様をopenapiで管理する。
- `infra/`ではAWS ECS Fargate、ECR、RDS、IAM、Route 53などのインフラ構成をTerraformで管理する。Amplify Hostingのアプリ・ブランチ・ドメイン関連付けはAmplify側で管理する。

### 1.2 環境変数

ローカルの共有設定はプロジェクト直下の`.env`で管理する。プロジェクトルートから`docker compose -f compose.local.yaml`を実行すると、Composeは`.env`を`${VARIABLE}`形式の値の置換に利用する。
クラウド環境の設定値はSSM Parameter Storeで管理し、ECSタスク定義から`valueFrom`で注入する。DBユーザー・パスワードはSSMの`SecureString`としても管理する。RDSの作成と既存のLightsail CDがSecrets ManagerのDBシークレットを利用するため、Secrets Managerは残し、ECS向けの設定注入だけをSSMへ統一する。この二重管理は、RDS/Lightsailとの互換性を保つ代わりに、値の同期対象を増やすトレードオフがある。

### 1.3 Docker Composeによるローカル起動

`backend/Dockerfile`はGoのバックエンドコンテナイメージを作成するマルチステージDockerfileとし、ローカル環境とAWS ECS Fargateで共通利用する。
実行環境固有の設定はDockerfileに埋め込まず、ローカルでは`compose.local.yaml`、Lightsailでは`compose.lightsail.yaml`、ECSではタスク定義から環境変数・シークレットを注入する。

ローカル用であることをファイル名から判別できるよう、`compose.yaml`を`compose.local.yaml`へ改名した。Composeの自動検出対象から外れるため、起動・停止・マイグレーション操作では`-f compose.local.yaml`の指定が必要になる。Makefileのローカルマイグレーションコマンドもこのファイルを明示する。Lightsail向けCDは引き続き`compose.lightsail.yaml`をリモートの`compose.yaml`として配置する。

---

## 2. AIの活用方針

ChatGPTを要件整理・技術選定・設計相談とIssueの作成に、OpenAI Codexを実装・テスト・調査の支援に利用する。IssueはGitHub Projectsで管理し、変更はPull Requestでレビューする。AIの提案を採用するかは開発者が判断し、変更内容と動作を検証する。

Codexの作業ルールは[AGENTS.md](AGENTS.md)に定める。

## 3. 技術選定とトレードオフ

### 3.1 バックエンド言語

GoはHTTPサーバーをシンプルに構成でき、型とテストを用いてAPIの振る舞いを検証しやすいため採用した。

### 3.2 Webフレームワーク

| 採用 | 技術 | メリット・判断理由 |
|---|---|---|
| ○ | Echo | バインド、エラーハンドリング、ロギングなどの共通処理を利用できる |
| — | Gin | バリデーションとの連携やエコシステムが充実しているが、今回はEchoのエラー処理設計を優先する |
| — | net/http | 外部依存を減らせるが、共通処理の設計・実装が必要になる |

Go標準ライブラリでもREST APIは実装可能である。
しかし、共通エラーハンドリング、リクエストのバインド、ロギング、ミドルウェアなどを自作すると、実装とテストの対象が増加する。
Echoを利用することで独自実装を減らし、業務ロジックとDBアクセスに注力する。
また、Echoのハンドラは`error`を返す構造になっており、エラー処理を共通のハンドラへ委譲できる。
ただし、Echoを採用することでフレームワーク固有の依存が生じる点はトレードオフとなる。

### 3.3 データベース

| 採用 | 技術 | 判断理由 |
|---|---|---|
| ○ | PostgreSQL | 制約、トランザクション、インデックスなどを利用でき、追加機能にも対応しやすい |
| — | MySQL | CRUDには十分だが、今回はPostgreSQLの利用経験と拡張性を優先する |

### 3.4 データアクセス方式

| **採用** | **技術** | **判断理由** |
|---|---|---|
| ○ | sqlc + pgx/v5 | CRUD中心で複雑な動的クエリが少なく、SQLの明示性、生成コードによる型安全性、PostgreSQL向け接続プールを利用できる |
| — | sqlc + database/sql | 型安全なコード生成は利用できるが、今回はPostgreSQL専用の機能とpgxの接続プールを優先する |
| — | GORM | CRUD実装は容易だが、SQLと生成される処理の対応を明示的に管理しにくいため、今回は採用しない |
| — | 生SQL + database/sql | SQLの自由度は高いが、型安全なコード生成や結果のマッピングを個別に実装する必要がある |
| — | 生SQL + pgx | PostgreSQLの機能と接続プールを利用できるが、型安全なコード生成や結果のマッピングを個別に実装する必要がある |

SQLまたはデータベーススキーマを変更した場合は、開発時とCIで`sqlc vet`を実行してSQL・スキーマの整合性を確認し、`sqlc generate`で生成コードを更新する。生成コードは直接編集せず、生成コード自体の単体テストは原則として作成しない。Repositoryについては、sqlc生成コードを介したSQL実行結果、引数、エラー処理をテスト用データベースまたはモックで検証する。

### 3.5 API仕様

| **採用** | **技術** | **判断理由** |
|---|---|---|
| ○ | OpenAPI | REST APIのエンドポイント、パラメータ、リクエスト・レスポンス、HTTPステータスを管理し、仕様と実装の対応を確認しやすくする |
| ○ | oapi-codegen（Echo server） | OpenAPIを正としてGoの型、Echo用Server Interface、ルーティング登録コードを生成し、仕様と実装の不整合をコンパイル時に検出しやすくする |
| △ | Protocol Buffers（`.proto`） | gRPCを追加する場合に、サービス、RPCメソッド、メッセージ型を定義する |
| △ | GraphQL Schema | GraphQLを追加する場合に、Query、Mutation、型、入力値を定義する |
| △ | Protocol Buffers（`.proto`） + Connect | Connectを追加で採用する場合に、RPCメソッドとメッセージ型を定義する |
| — | AsyncAPI | 現時点ではイベント駆動のメッセージングを実装しないため採用しない |

#### OpenAPI・oapi-codegenの採用経緯

APIの具体的なURL、リクエスト・レスポンス形式、入力検証、エラー仕様を仕様書として共有するため、OpenAPIを採用する。OpenAPI定義をAPI仕様の正とするSpec-first方針により、フロントエンド、Swagger UI、バックエンド実装の認識を揃え、実装と仕様のずれを減らす。

仕様書と実装の齟齬をなくすため`oapi-codegen`を利用して、`api/openapi/openapi.yaml`からGoのリクエスト・レスポンスモデル、Echo用のServer Interface、ルーティング登録コード、埋め込み仕様を生成する。生成コードは`backend/internal/openapi/`で管理し、直接編集せず、OpenAPI定義を修正して再生成する。

### 3.6 コンテナ実行環境

| 採用 | 技術 | 判断理由 |
|---|---|---|
| ○ | ECS Fargate | EchoのHTTPサーバーをコンテナとして起動でき、ローカルとAWSで同じイメージを利用できる |
| — | AWS Lambda | 低トラフィック時のコスト面では有利だが、Echoを動かすにはLambda向けの実行方式への対応が必要になる |

ローカルで利用したDockerイメージをECRにプッシュし、ECS Fargateで実行する。
AWS環境は1つのみ構築し、`main`へのマージをデプロイの基準とする。
ECS Serviceは必要時のみタスク数を1に増やし、利用しない場合は0へ減らす。
停止中はAPIへアクセスできないため、READMEに起動・停止手順を記載する。

### 3.7 IaC

| 採用 | 技術 | 判断理由 |
|---|---|---|
| ○ | Terraform | リソースを宣言的に管理し、変更履歴と再現性を確保できる |
| — | CloudFormation | AWSとの統合度は高いが、今回はTerraformの利用を優先する |
| — | 手動構築 | 初期検証は容易だが、構成の再現性や変更管理の面で不利 |

### 3.8 CI/CD

| 採用 | 技術 | 判断理由 |
|---|---|---|
| ○ | GitHub Actions + AWS OIDC | GitHub ActionsからAWSへアクセスする際にOIDCを利用し、長期アクセスキーを保存せずに一時的な認証情報でECR・ECSへのデプロイを行う |
| — | GitHub Actions + AWS長期アクセスキー | セキュリティ上のリスクが高く、長期アクセスキーの管理が必要になるため採用しない |

GitHub Actions用のOIDCプロバイダー、IAMロール、信頼ポリシー、ECR・ECS操作権限はTerraformの`infra/modules/iam/`で管理する。OIDCプロバイダーのAudienceは`sts.amazonaws.com`とし、信頼対象は対象リポジトリの`main`ブランチに限定する。 GitHubのOIDC subjectにはリポジトリ名と所有者・リポジトリのIDを指定するため、リポジトリ名を変更した場合はTerraformの信頼条件も更新する。

ECS向けのCDは`.github/workflows/cd-ecs.yml`として残し、手動実行だけに限定する。Lightsail向けのCDは`.github/workflows/cd-lightsail.yml`で管理し、`main`へのマージ後のpushで実行する。Lightsail CDはAWS OIDCでECRへイメージをPushした後、TailscaleのGitHub OIDC接続とSSHを経由してLightsailへECR認証情報を渡し、既存のDocker ComposeサービスをPull・再作成する。Lightsail側にAWS CLIは配置しない。

### 3.9 Go外部パッケージ

| **分類** | **importするパッケージ** | **用途** |
|---|---|---|
| Webフレームワーク | Echo (`github.com/labstack/echo/v4`) | HTTPサーバー、ルーティング、JSONレスポンス、ミドルウェアを提供する |
| PostgreSQLドライバ・接続プール | pgx/v5 (`github.com/jackc/pgx/v5`) | PostgreSQLとの通信、`pgxpool`による接続プール、PostgreSQL固有型を扱う |
| 環境変数ファイル読み込み | godotenv (`github.com/joho/godotenv`) | ローカル開発時にプロジェクトルートの`.env`を読み込む |

### 3.10 認証方式

| 採用 | 方式 | 判断理由・トレードオフ |
|---|---|---|
| ○ | Go APIでWebAuthn（パスキー）を実装 | 初回のユーザー登録からメールアドレス・外部アカウント・OTPを求めず、パスキーだけで始められる。一方、セッション管理や不正利用対策を自分たちで実装・検証する責任が生じる |
| — | Cognito + パスキー | Cognitoはパスキーログインに対応するが、今回検討した自己登録フローでは、パスキーを登録する前にメールの確認コードによる初回確認が必要だった。登録からパスキーだけで完結させる要件に合わない |
| — | Google認証 | 初回から使えるが、レビュアーに既存のGoogleアカウントの利用を求めるため採用しない |

決め手はログイン方法だけでなく、**新規登録の最初の一歩からパスキーだけで完結できるか**だった。レビュアーが所属組織の利用方針によってメールOTPやGoogleアカウントが使えない場合がある。そのためパスキーによる認証基盤を自作した。Cognitoの[パスキー登録手順](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-authentication-flow-methods.html)でも、ユーザーがパスキーでログインするには先にメール等の認証手段でサインインするフローが示されている。

---

## 4. システム構成とデータモデル

### 4.1 データベース設計

`````mermaid
erDiagram
    users ||--o{ goals : "所有する"
    users ||--o{ todos : "所有する"
    users ||--o{ passkey_credentials : "登録する"
    goals o|--o{ todos : "タスクを持つ"

    users {
        UUID id PK
        TIMESTAMPTZ created_at
    }

    todos {
        BIGSERIAL id PK
        UUID user_id FK "NOT NULL"
        BIGINT goal_id FK "NULL可"
        TEXT title
        TEXT status
        BIGINT position "状態ごとの表示順"
        DATE completed_on "NULL可・完了記録日"
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    goals {
        BIGSERIAL id PK
        UUID user_id FK "NOT NULL"
        TEXT name
        TEXT color
        DATE start_date "開始日"
        DATE due_date "期限"
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    passkey_credentials {
        BYTEA credential_id PK
        UUID user_id FK "NOT NULL"
        JSONB credential_data
        TIMESTAMPTZ created_at
        TIMESTAMPTZ last_used_at "NULL可"
    }
`````

`users`はユーザーのIDと作成日時を管理する。`passkey_credentials`はユーザーに紐づくパスキーの公開鍵など、検証に必要な認証情報を保存する。`goals`はユーザーが所有する目標の名前・色・開始日・期限を保持する。開始日と期限は必須で、開始日は期限以前でなければならない。`todos`は所有者ID、目標ID、タイトル、状態、同じ状態のタスク内の表示順、完了記録日、作成・更新日時を保存する。

目標を持たない既存タスクを保持するため、`todos.goal_id`はNULLを許可する。新規タスクで目標への紐付けを必須にする扱いはアプリケーション層で行う。`goals`には`UNIQUE (id, user_id)`を設け、`todos(goal_id, user_id)`から参照する複合外部キーで、異なるユーザーの目標への紐付けをDBでも拒否する。目標削除時にタスクを失わないよう、複合外部キーの削除動作は既定の制限とする。

タスクの`status`は既存の3状態を維持する。`status = 'completed'`かつ`completed_on IS NULL`は完了済み・未記録、`completed_on IS NOT NULL`は完了記録済みを表す。記録日は完了状態のタスクにだけ設定できるCHECK制約を置く。完了記録後もタスク行を保持し、完了記録済みタスクのボード除外、通常編集・削除の制限、記録日の変更は後続のアプリケーション層で実装する。目標の進捗は所属タスクの状態から集計し、目標達成を別の状態や日付として保存しない。

活動カレンダー用テーブルは追加しない。目標の期間・色は`goals`、完了記録日とタスク名は`todos`から取得できる。目標の色・期間を変更すると過去月の表示にも反映される。完了記録日は目標期間内でなければならず、期間外の記録はService層で拒否する。

マイグレーションでは既存のタスク行を削除・再作成せず、追加する`goal_id`と`completed_on`はNULLで初期化する。既存の`updated_at`は実際の完了日と保証できないため、完了記録日に流用しない。ロールバックでは新しい目標データと記録日は失われるため、downマイグレーションはスキーマを戻す用途であり、データ保持が必要な環境ではバックアップを先に取得する。

タスクの優先度は利用されていなかったため削除し、`position`を未着手・進行中・完了それぞれの列内での並べ替えに使う。マイグレーションでは、未着手・進行中は従来の優先度グループ順とグループ内順位、完了は従来の更新日時順を、状態ごとの連続した`position`へ変換する。ロールバック時は列と順位を復元するが、以前の優先度区分は復元できず、`medium`として扱われる。

### 4.2 パスキー認証

`````mermaid
sequenceDiagram
    autonumber
    actor User as 利用者
    participant Browser as ブラウザ
    participant Passkey as 端末のパスキー
    participant API as バックエンド
    participant Redis
    participant DB as PostgreSQL

    rect rgb(240, 248, 255)
        Note over User,DB: パスキー登録
        User->>Browser: 登録を選択
        Browser->>API: 登録開始
        API->>Redis: 登録チャレンジと仮のユーザーIDを保存（5分）
        API-->>Browser: 登録オプションとregistrationId
        Browser->>Passkey: navigator.credentials.create（チャレンジ）
        Passkey-->>Browser: 公開鍵を含む登録結果
        Browser->>API: 登録完了（registrationId・登録結果）
        API->>Redis: 登録チャレンジを取得・削除
        API->>API: チャレンジ・Origin・RP IDなどを検証
        API->>DB: usersとpasskey_credentialsを同一トランザクションで保存
        API-->>Browser: 登録完了（204）
    end

    rect rgb(245, 250, 240)
        Note over User,DB: パスキーログインとタスク操作
        User->>Browser: ログインを選択
        Browser->>API: ログイン開始
        API->>Redis: ログインチャレンジを保存（5分）
        API-->>Browser: 認証オプションとloginId
        Browser->>Passkey: navigator.credentials.get（チャレンジ）
        Passkey-->>Browser: 署名付き認証結果
        Browser->>API: ログイン完了（loginId・認証結果）
        API->>Redis: ログインチャレンジを取得・削除
        API->>DB: credential_idから公開鍵とユーザーIDを取得
        API->>API: チャレンジ・Origin・RP ID・署名を検証
        API->>Redis: セッショントークンのハッシュ→ユーザーIDを保存（24時間）
        API-->>Browser: todo_session Cookieを設定（204）
        Browser->>API: タスク操作（Cookieを送信）
        API->>Redis: Cookieのトークンをハッシュ化してユーザーIDを取得
        API->>DB: user_idで絞ってタスクを操作
        API-->>Browser: 操作結果
    end
`````

秘密鍵は端末のパスキー側に残り、バックエンドへ送らない。登録・ログインのチャレンジは一度使うとRedisから削除する。登録はユーザーとCredentialの保存で完了し、セッションは発行しない。登録後は利用者がログインを選び、署名検証に成功した場合だけセッションを発行する。Cookieに入れた不透明なトークンからRedis上のセッションを参照し、取得したユーザーIDでタスクへのアクセスを制限する。この分離により登録だけでログイン状態にならず、登録完了後のパスキー選択は利用者の操作で開始する。

パスキー登録時には、フロントエンドで入力した名前を登録開始APIへ送り、WebAuthnのユーザー名と表示名に設定する。RP表示名「Kyoya67 TODO」はサービス全体を示す固定値として扱う。入力名は登録オプションに含めて認証器へ渡すため、アプリのDBには保存しない。この値が各OS・パスワードマネージャー上でどう表示されるかは認証器に依存し、登録後にアプリから名前を変更する機能は持たない。

ログイン画面には認証カードと、目標作成からカレンダーでの確認までを示す4段階の使い方ガイドを置く。1〜3番の表示例は、拡大しても文字や線がぼやけないようFigmaから書き出したライト・ダーク別のSVGを使う。4番はカレンダーと認証カードを並べたログイン前画面全体を表示し、同じライト版PNGをOGP画像として公開する。実際の画面を変更したときは表示例とOGP画像も更新する必要がある。1番は目標名・色・開始日・期限の設定、2番は目標を選択した画面でのタスク追加、3番は進捗管理を示す。番号と前後のボタンでステップを切り替え、OSで視覚効果を抑える設定が有効ならスライドを省く。縦向きまたは幅900px以下では認証カードのみを表示する。パスキーログインを主ボタンにし、新規登録は折りたたむ。

### 4.3 AWS構成

AWS環境は1つとし、現在はLightsail版を利用する。Terraformの`deployment_target`で`lightsail`または`ecs`を選択し、APIのDNS参照先とECS版リソースの作成有無を切り替える。フロントエンドは両構成ともAmplifyで配信する。以下の図はリポジトリの実装・設定に基づく構成図で、AWS上のリソースの稼働状況を示すものではない。

フロントエンドの公開ドメインはプロダクト名に合わせ、`passkey-task-manager.kyo8.dev`を使用する。APIは同一ゾーンの`api.passkey-task-manager.kyo8.dev`とする。これにより、プロダクト名と公開URLの対応を明確にし、フロントエンドのOrigin、WebAuthnのRP ID、APIのDNSを同じ命名規則で管理できる。一方、ドメイン変更時はRoute 53のホストゾーン、Amplifyのカスタムドメイン、ACM証明書、CORS/CSRF設定、WebAuthn設定を同時に更新し、DNS切替まで旧URLとの互換性を維持しないトレードオフがある。

#### 4.3.1 Lightsail版（現在の運用構成）

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="asset/architecture/aws-architecture-lightsail-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="asset/architecture/aws-architecture-lightsail.png">
  <img alt="Lightsail版AWS構成図" src="asset/architecture/aws-architecture-lightsail.png">
</picture>

[ダーク版](asset/architecture/aws-architecture-lightsail-dark.png) · [HTML版](asset/architecture/aws-architecture-lightsail-built.html) · [編集用HTML](asset/architecture/aws-architecture-lightsail.html)

Route 53のAPI用AレコードはLightsailのStatic IPを参照する。ブラウザは名前解決後、Lightsail上のNginxへ直接接続する。Nginxは80・443番で待ち受け、HTTPをHTTPSへリダイレクトし、TLSを終端してComposeネットワーク内の`backend:8080`へ転送する。CertbotはHTTP-01用の共有領域を通じて証明書を取得・更新し、Nginxは証明書の更新を検知して設定を再読み込みする。初回発行まで443番は利用できないため切替時に短い停止が生じうる。DNSは名前解決に使われ、HTTPリクエストを中継するものではない。

1台のLightsail上でNginx、Certbot、Go/Echoのバックエンド、PostgreSQL、RedisをDocker Composeで動かす。バックエンドのホスト側ポート公開は`127.0.0.1:8080`に限定し、PostgreSQLとRedisはホスト側へポートを公開しない。タスク・パスキーの公開鍵などを保存するPostgreSQLは`postgres_data`で永続化し、証明書は`letsencrypt`で永続化する。Redisはチャレンジ・セッションなどの短期データを扱い、RDB・AOFによる永続化を無効にしているため、再作成時にはセッションなどが失われる。

GitHub ActionsはAWS OIDCで認証し、バックエンド・マイグレーション用イメージをECRで管理する。SSM Parameter Storeから取得した設定値をTailscale経由のSSH標準入力でLightsailへ渡し、デプロイスクリプトがComposeのプロセス環境へ注入する。Compose・Nginx/Certbot設定も必要時に転送する。Caddyからの切替時は旧コンテナを停止してポートを開放する。マイグレーション対象の変更がある場合は専用コンテナを単発実行し、成功した後にバックエンドを更新する。

この構成はALB・RDS・ElastiCacheなどの固定費を抑えられる一方、アプリケーションとDBを同一ホストで運用するため、障害の影響が集中する。ホストの更新・容量管理・バックアップは別途必要であり、Dockerボリュームの永続化だけでは外部バックアップにならない。

#### 4.3.2 ECS版（切り替え用に保持する構成）

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="asset/architecture/aws-architecture-ecs-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="asset/architecture/aws-architecture-ecs.png">
  <img alt="ECS版AWS構成図" src="asset/architecture/aws-architecture-ecs.png">
</picture>

[ダーク版](asset/architecture/aws-architecture-ecs-dark.png) · [HTML版](asset/architecture/aws-architecture-ecs-built.html) · [編集用HTML](asset/architecture/aws-architecture-ecs.html)

Route 53のAPI用AliasレコードはALBを参照する。ブラウザは名前解決後にALBへHTTPSで接続し、ALBがTLSを終端してECS Fargateのバックエンドへ転送する。ACMでAPIドメインの証明書を管理し、Route 53でDNS検証する。TerraformではWAFもALBに関連付けているが、図では省略する。タスク・認証情報はプライベートサブネットのRDSへ、チャレンジ・セッションなどの短期データはElastiCache for Redisへ保存する。コンテナイメージはECR、タスクへ注入する設定値はSSM Parameter Storeで管理し、DBマイグレーションは専用のECSタスクで実行する。

ALB、バックエンド用ECSタスク、マイグレーションタスクはパブリックサブネットに配置する。ECSタスクはNAT Gatewayを設けずにECRなどへ接続できるようパブリックIPを使う。これはコストを抑えるための選択であり、プライベート配置と同等の隔離ではない。バックエンドへの着信はセキュリティグループでALBからの8080番に限定し、RDSとRedisへの着信はECSからのみ許可する。図ではAZごとの重複、IAM・WAF・ログなどを省略している。

ECS版への切り替え時は、リソースの作成とDNS変更に加えて、DBデータの移行・マイグレーション・動作確認が必要になる。`deployment_target`の変更だけでLightsail上のデータがRDSへ移るわけではない。

従来の編集用ファイルも履歴・参考資料として保持する：[aws-architecture.drawio](aws-architecture.drawio)。

### 4.4 タスクボードの移動操作

タスクの状態変更、予定日の変更、同じ列内の並べ替えは、操作直後にフロントエンドの一覧へ反映する楽観的更新とする。APIの成功後に一覧全体を再取得する待ち時間をなくし、API失敗時は移動を元に戻してエラーを表示する。サーバー側の更新は従来どおり実行し、画面操作の応答性を優先する。サーバーと画面の整合性は更新成功時の再取得では確認しないため、別クライアントからの同時変更は次回の一覧取得まで画面に反映されない。

### 4.5 フロントエンドの配色とレイアウト

Figmaの新案に合わせ、温かみのあるライトテーマと濃紺のダークテーマを、認証画面・カレンダー・目標カード・タスクボード・ダイアログに共通適用する。目標の色は期間帯、進捗、所属タスクの識別に使う。従来の4色は表示時に新配色へ対応づけ、保存済みデータには手を加えない。カレンダーは当日の日付とセルを控えめに強調する。予定タスクには未着手・進行中の状態マークを表示し、完了チェックは目標色に関係なく共通色を使う。開閉と完了タスクの反映には短いアニメーションを用い、OSの視覚効果を抑える設定では無効にする。狭い画面ではカレンダーを横にスクロールできるようにし、目標カードとタスク列は画面幅に応じて折り返す。

---

## 5. CI/CD

### 5.1 全体方針

CIはPull Requestの作成・更新時に実行し、フロントエンドのフォーマット・テスト、Goのテスト・静的解析、sqlcのSQL検証と生成コードの差分確認、Terraformのフォーマット・検証、バックエンドコンテナイメージのビルドを行う。CIではAWSへの認証やデプロイを行わず、CDと責務を分離する。
各Issueの作業が完了したら`develop`へPull Requestを作成する。
Phaseに属するすべてのIssueが`develop`へマージされ、統合テストが成功した段階で、`main`へのPull Requestを作成する。
AWS環境は1つのみとし、`main`へのマージをAWSデプロイの基準とする。

### 5.2 CI

CIはPull Requestで実行する。最初に変更パスを判定し、関係する検証ジョブだけを実行する。ワークフロー設定自体を変更した場合は、各検証ジョブを実行する。

- フロントエンド：Node.jsの依存関係をインストールし、Prettierのフォーマットチェックと`npm test`による操作テスト
- バックエンド：`go test ./...`、`go vet ./...`
- sqlc：`sqlc vet`、`sqlc generate`を実行し、生成コードに未コミットの差分がないことを確認
- Terraform：`terraform fmt -check -recursive`、`terraform init -backend=false`、`terraform validate`
- コンテナ：バックエンドのDockerイメージをビルド

CIではAWSへのデプロイは行わず、コードとTerraform構成の静的・ビルド検証に限定する。

### 5.3 CD

`main`へのpush時に変更ファイルを判定し、次のジョブを実行する。AWS認証にはOIDCを使用する。

- `backend/`、`api/`、`infra/`またはCD設定に変更がある場合：バックエンドイメージをコミットハッシュでECRへpushし、ECSタスク定義とServiceを更新する。
- `backend/db/migration/`に変更がある場合：上記のバックエンドジョブ内でマイグレーション用イメージをECRへpushし、ECSワンショットタスクで適用する。成功後にバックエンドをデプロイする。
- Lightsail向けCDでは、`backend/db/migration/`に変更がある場合、マイグレーション用イメージをECRへpushし、バックエンド更新前にLightsailでpull・ワンショット実行する。手動実行時は`run_migration`入力で実行可否を選択する。
- フロントエンドはGitHubに接続したAmplify Hostingがmainから自動デプロイする。ビルド設定はAmplifyアプリ側で管理し、frontendで依存をインストールしてViteでビルドしたdistを公開する。

### 活動カレンダーと目標別の進捗表示

カレンダーで記録済みタスクを進行中に戻す操作は、状態の更新と完了記録日の解除を一度のUPDATEで行う。タスクは同じ目標のままボードの進行中列へ戻り、再度完了記録できる。

未着手・進行中タスクの達成予定日は todos.planned_on に必須の日付として保存する。作成時の初期値は今日とし、既存の期限なしタスクは所属目標の期限日、目標がない場合は作成日で補完する。予定と実績を区別するため、完了状態では予定日を NULL とし、記録後は completed_on を表示日に使う。所属目標の期間との整合性はService層で検証する。

カレンダーには月単位のAPIから取得した目標期間と完了記録を表示する。目標カードの進捗と期間変更の検証には、タスク一覧の目標IDと完了記録日を使う。これにより表示月以外の記録も期間変更前に確認できる。全件集計のためタスク数に応じて一覧の取得回数が増える。
