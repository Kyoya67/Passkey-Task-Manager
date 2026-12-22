# Passkey Task Manager

「やることボード」は、目標をタスクに分け、日々の進み具合をカレンダーで振り返れるWebアプリです。

## 公開中のアプリ
[https://passkey-task-manager.kyo8.dev/](https://passkey-task-manager.kyo8.dev/)

初めて使うときは「新しいパスキーを登録」を選びます。次回からは端末の顔認証や指紋認証などでログインできます。

APIは運用コストを抑えるため停止している場合があります。その間はログインやタスク操作を利用できません。

## 画面紹介

### パスキー登録・ログイン

横幅の広い画面では、ログイン前に4ステップの使い方ガイドを確認できます。右上の月・太陽のアイコンでアプリの配色を切り替えられます。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="asset/screenshots/passkey-login-dark.png">
  <img src="asset/screenshots/passkey-login-light.png" alt="目標の作り方を紹介するガイドと、パスキーのログイン・新規登録画面">
</picture>

### 活動カレンダー・目標管理・タスクボード

目標を作成し、目標カードをクリックしてタスクを追加します。新しいタスクの期限は作成日です。カレンダー上で別の日にドラッグすると、期限を変更できます。

タスクボードでは、カードをドラッグして「未着手」「進行中」「完了」の間を移動したり、同じ列の中で並べ替えたりできます。「まとめて記録」を押すと、完了したタスクがボードから消え、カレンダーに完了記録が残ります。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="asset/screenshots/todo-board-dark.png">
  <img src="asset/screenshots/todo-board-light.png" alt="目標の期間とタスクを表示する活動カレンダー、目標別の進捗率、3列のタスクボード">
</picture>

## ドキュメント全体像

| ドキュメント | 内容 |
|---|---|
| [AGENTS.md](AGENTS.md) | 開発時の実装・ドキュメントのルール |
| [backend/TESTING.md](backend/TESTING.md) | 単体テスト、統合テスト、カバレッジ、検証方法 |
| [api/openapi/openapi.yaml](api/openapi/openapi.yaml) | REST API仕様の正となるOpenAPI定義、コード生成元 |

# 技術的な工夫

### Lightsailへの移行と自動デプロイの再設計

| 項目 | 内容 |
| --- | --- |
| 背景・課題 | ECS Fargateを中心とした構成では月額約4,000円かかっていました。個人で運用を続けるため、費用を抑えながら、移行先でも自動デプロイを維持する必要がありました。 |
| 技術選定 | Amazon Lightsailの最小プランを選び、CPUとメモリを消費するイメージのビルドはGitHub Actionsに任せました。SSHの22番ポートをインターネットに公開せずに接続するため、Tailscaleを採用しました。 |
| 設計・実装 | GitHub ActionsがOIDCでAWSに認証し、イメージをECRに登録します。Tailscale経由のSSHでECRの一時パスワードを渡し、Lightsail側でイメージを取得してDocker Composeでコンテナを更新します。 |
| 効果 | **自動デプロイを維持しながら、月額運用費を約4,000円から1,000円以下に削減しました。** |

#### Lightsailへのデプロイ

`````mermaid
sequenceDiagram
    participant GH as GitHub Actions
    participant AWS as AWS（IAM・ECR・SSM）
    participant TS as Tailscale
    participant LS as Lightsail
    Note over GH: mainへのマージでCD開始
    GH->>AWS: OIDCでAWSの一時認証情報を取得
    GH->>AWS: 変更対象のイメージをビルドしてECRにpush
    GH->>TS: GitHub OIDCでネットワークに参加
    TS-->>GH: Lightsailへ接続可能になる
    GH->>LS: Tailscale経由でSSH接続
    GH->>AWS: ECRの一時パスワードを取得
    GH->>LS: SSHの標準入力で渡してdocker login
    GH->>LS: デプロイスクリプトを転送
    GH->>AWS: SSM Parameter Storeから設定値を取得
    GH->>LS: 設定値をJSONで渡してスクリプトを実行
    LS->>AWS: ECRから変更対象のイメージをpull
    opt マイグレーションに変更あり
        LS->>LS: DBマイグレーションを実行
    end
    LS->>LS: Docker Composeでコンテナを更新
    LS-->>GH: 実行結果を返す
`````

移行前後の構成図とCDの処理を、[Zenn記事「『やることボード』というタスク管理アプリを作ってみた（1/2）」](https://zenn.dev/kyoya08/articles/d865cf9b808faf)で解説しています。

### パスキーだけで登録・ログインできる認証基盤の自作

| 項目 | 内容 |
| --- | --- |
| 背景・課題 | 初めて使う人の登録の手間を減らし、サーバーで管理する個人情報も最小限にしたいと考えました。 |
| 技術選定 | メールアドレスや外部アカウントを使わず、初回登録から端末の認証機能を利用できるWebAuthnを採用しました。 |
| 設計・実装 | GoのWebAuthnライブラリを使って登録・ログイン処理を実装しました。公開鍵などの認証情報はPostgreSQLに保存し、ログインセッションと認証用のチャレンジはRedisで管理します。チャレンジには有効期限を設け、検証時に取得と削除を同時に行って再利用を防ぎます。 |
| 効果 | **メール確認やパスワードの設定を省き、パスキーだけで新規登録からログインまで完結できるようにしました。** |

#### パスキー登録

`````mermaid
sequenceDiagram
    participant B as ブラウザ
    participant A as 認証器
    participant S as バックエンド
    participant R as Redis
    participant DB as PostgreSQL
    B->>S: 表示名を送って登録を開始
    S->>S: ユーザーIDと登録オプションを生成
    S->>R: 登録IDのハッシュと検証用セッションを保存（5分）
    S-->>B: 登録IDと登録オプション
    B->>A: パスキーの作成を依頼
    A-->>B: 公開鍵・Credential IDなど
    B->>S: 登録IDと登録結果を送信
    S->>R: 検証用セッションを取得して削除
    S->>S: 登録結果を検証
    S->>DB: ユーザーと認証情報を保存
    S-->>B: 登録完了
`````

#### パスキーログイン

`````mermaid
sequenceDiagram
    participant B as ブラウザ
    participant A as 認証器
    participant S as バックエンド
    participant R as Redis
    participant DB as PostgreSQL
    B->>S: ログインを開始
    S->>S: チャレンジと認証オプションを生成
    S->>R: ログインIDのハッシュと検証用セッションを保存（5分）
    S-->>B: ログインIDと認証オプション
    B->>A: パスキーを選択して署名を依頼
    A-->>B: Credential ID・署名・ユーザーハンドル
    B->>S: ログインIDと認証結果を送信
    S->>R: 検証用セッションを取得して削除
    S->>DB: Credential IDで認証情報を検索
    DB-->>S: ユーザーと公開鍵など
    S->>S: 署名・チャレンジ・オリジン・ユーザーハンドルを検証
    S->>DB: 署名カウンターなどを更新
    S->>R: セッショントークンのハッシュとユーザーIDを保存（24時間）
    S-->>B: セッションCookieを発行
`````

### sqlcによる型安全なデータアクセス

| 項目 | 内容 |
| --- | --- |
| 背景・課題 | SQLを明示的に管理しながら、DBスキーマとGoの型の不整合や、結果を構造体に詰め替える手間を減らしたいと考えました。 |
| 技術選定 | 下の比較表をもとに、Goの構造体とDBマッピングの自動生成、型安全性、コード生成時の不整合検出を決め手にsqlcを採用しました。 |
| 設計・実装 | マイグレーションとSQLクエリから、Goの型と実行メソッドを生成します。CIで `sqlc vet` と `sqlc generate` を実行し、生成コードに差分が残っていないことを確認します。 |
| 効果 | SQLとスキーマの不整合を開発時に見つけやすくなり、クエリの引数や結果をGoの型で扱えます。 |

#### ORM・生SQL・sqlcの比較

| 比較項目 | sqlc | 生SQL | ORM |
| --- | --- | --- | --- |
| SQLの記述 | SQLを直接記述 | SQLを直接記述 | 独自構文で抽象化 |
| Goの構造体 | 自動生成 | 自分で定義 | 自分で定義 |
| DBとのマッピング | 生成されたコードが処理 | `Scan`などで自分で処理 | ORMが処理 |
| 型安全性 | SQLとDBスキーマから
型付きコードを生成 | 手動で管理 | ORMの型定義に依存 |
| SQLの制御性 | 高い | 高い | ORMの仕様に依存 |
| SQLの不整合検出 | **コード生成時** | 実行時 | 実行時 |
| リフレクション | 基本的に不要 | 基本的に不要 | 利用する |
| 動的クエリ | やや苦手 | 自由に記述できる | 比較的得意 |

# 技術スタック

| 分類 | 技術 |
| --- | --- |
| バックエンド・API | Go、Echo、WebAuthn、OpenAPI、oapi-codegen、sqlc、pgx |
| フロントエンド | HTML、CSS、TypeScript／JavaScript、React、Vite |
| データストア | PostgreSQL、Redis |
| インフラ・CI/CD（共通） | Amplify Hosting、Route 53、Amazon ECR、SSM Parameter Store、Terraform、GitHub Actions |
| インフラ・CD（現在のLightsail構成） | Amazon Lightsail、Docker Compose、Nginx、Certbot、Tailscale |
| インフラ・CD（旧ECS構成） | Amazon ECS on AWS Fargate、Application Load Balancer、AWS Certificate Manager、AWS WAF、Amazon RDS for PostgreSQL、Amazon ElastiCache for Redis |

## AWSアーキテクチャ

### 移行後（現在）｜Amazon Lightsail

コスト削減のため現在はLightsailでバックエンドを運用しています。Route 53でAPIの名前解決を行い、NginxでHTTPSを終端します。Nginx、Certbot、バックエンド、PostgreSQL、Redisは同じホストでDocker Composeにより運用しています。PostgreSQLはボリュームへ永続化し、Redisはセッションなどの短期データに使います。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="asset/architecture/aws-architecture-lightsail-dark.png">
  <img alt="移行後（現在）のAWS構成図（Amazon Lightsail）" src="asset/architecture/aws-architecture-lightsail.png">
</picture>

### 移行前｜ECS Fargate

移行前は、ALBでHTTPSを終端し、ECS FargateからRDSとElastiCacheへ接続していました。この構成はTerraformに残しており、切り替える場合はDBデータの移行と動作確認が必要です。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="asset/architecture/aws-architecture-ecs-dark.png">
  <img alt="移行前のAWS構成図（ECS Fargate）" src="asset/architecture/aws-architecture-ecs.png">
</picture>

## データベース設計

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
        DATE planned_on "未着手・進行中は必須"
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

## CI/CD

`````mermaid
---
config:
  markdownAutoWrap: false
---
flowchart TD
    PR["PRを作成・更新"] --> CI["<b style='display:inline-block;margin-bottom:4px'>CI · GitHub Actions</b><br/>• 変更箇所を判定<br/>• 対象のテスト・検証を実行"]
    CI --> Merge["mainへマージ"]
    Merge --> Front["<b style='display:inline-block;margin-bottom:4px'>CD · Amplify Hosting</b><br/>• フロントエンドをビルド<br/>• ビルド成果物を公開"]
    Merge --> Changed["バックエンド・DB・構成に変更あり"]
    Changed --> Deploy["<b style='display:inline-block;margin-bottom:4px'>CD · GitHub Actions</b><br/>• イメージをビルドしてECRへpush<br/>• Tailscale経由で接続してpull<br/>• 必要に応じてDBマイグレーション<br/>• Docker Composeで更新"]

    classDef trigger fill:#60428c,stroke:#a78bda,color:#fff
    classDef execution fill:#185c54,stroke:#55bfae,color:#fff,white-space:nowrap
    class PR,Merge,Changed trigger
    style Changed white-space:nowrap
    class CI,Front,Deploy execution
`````

- **CI** は `develop` または `main` 向けのPRを作成・更新したとき。
- **Amplify CD** は `main` に変更が入ったとき。
- **Lightsail CD** は `main` にバックエンド・DBマイグレーション・デプロイ設定の変更が入ったときに実行。デプロイ失敗時の時のための手動実行も可能。

# 作成したアプリケーションの起動・動作確認手順

## 前提

- Docker Desktop（Docker Composeを含む）
- Node.jsとnpm
- Make（マイグレーション用）

## ローカル環境の起動

バックエンド、PostgreSQL、Redis、Swagger UIをローカル専用の`compose.local.yaml`で起動する。フロントエンドはViteの開発サーバーで配信する。Composeファイルは自動選択されないため、ローカルの操作では`-f compose.local.yaml`を指定する。

`````sh
cp .env.example .env
`````

### バックエンド・DB・Swagger UIの起動

プロジェクトルートで実行する。

`````sh
docker compose -f compose.local.yaml up -d --build
`````

起動後、[http://localhost:8081](http://localhost:8081) でSwagger UIを開けます。

### マイグレーション

PostgreSQLコンテナが起動している状態で、プロジェクトルートから実行する。`golang-migrate`が適用済みバージョンを管理し、未適用のSQLだけを実行する。

`````sh
make db-migrate-up
`````

開発環境で直前のマイグレーションを一つ取り消す場合は、次を実行する。

`````sh
make db-migrate-down
`````

適用途中で失敗してdirty状態になった場合は、原因を修正した上で、対象バージョンを指定して状態を修正する。

`````sh
make db-migrate-force VERSION=1
`````

マイグレーションファイルは`backend/db/migration/001_create_todos.up.sql`と`001_create_todos.down.sql`のように、同じバージョン番号のup/downを追加する。

### フロントエンドの起動

別のターミナルでプロジェクトルートから実行する。

`````sh
cd frontend
npm ci
npm run dev -- --port 3000 --strictPort
`````

ブラウザで[http://localhost:3000](http://localhost:3000)を開く。ローカルで立ち上げたフロントエンドでは`http://localhost:8080`をAPI URLとして自動設定する。

### Swagger UIから確認する

ブラウザで[http://localhost:8081](http://localhost:8081)を開く。各エンドポイントを選択して「Try it out」を押し、必要なパラメータやリクエストボディを入力して「Execute」を押す。レスポンスのステータスコードとJSONを確認する。

まず、ローカルAPIの`GET /health`でHTTP 200と`{"status":"ok"}`が返ることを確認する。

タスクや目標の操作にはログインが必要です。ローカルのフロントエンドでパスキーを登録し、目標の作成、タスクの追加、ステータス変更を確認できます。

### ローカル環境の停止

プロジェクトルートでComposeのサービスを停止する。

`````sh
docker compose -f compose.local.yaml down
`````

`docker compose -f compose.local.yaml down -v`を実行するとPostgreSQLのボリュームも削除されるため、保存データを削除する場合以外は使用しない。

## クラウドAPIをSwagger UIで確認する

クラウド上のAPIをSwagger UIから確認する場合は、ローカル環境を起動して[http://localhost:8081](http://localhost:8081)を開く。画面上部のサーバー選択欄で`AWS上のAPI`を選択すると、ローカルSwagger UIからクラウドAPIを実行できる。

クラウドAPIの稼働状況は`GET /health`で確認できます。タスクの操作は[公開中のアプリ](https://passkey-task-manager.kyo8.dev/)にログインして確認してください。
