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
| [DESIGN.md](DESIGN.md) | 開発方針、構成、技術選定、設計判断 |
| [AGENTS.md](AGENTS.md) | 開発時の実装・ドキュメントのルール |
| [backend/TESTING.md](backend/TESTING.md) | 単体テスト、統合テスト、カバレッジ、検証方法 |
| [api/openapi/openapi.yaml](api/openapi/openapi.yaml) | REST API仕様の正となるOpenAPI定義、コード生成元 |

# 技術スタックと運用環境

フロントエンドはReact・TypeScript・Vite、バックエンドはGo・Echo・PostgreSQLで構成しています。現在はAWS Amplifyでフロントエンドを配信し、Amazon Lightsail上でDocker Composeを使ってバックエンドを運用しています。ECS Fargateから移行した経緯や設計判断は[DESIGN.md](DESIGN.md)にまとめています。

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
docker compose -f compose.local.yaml config --quiet
docker compose -f compose.local.yaml up -d --build
docker compose -f compose.local.yaml ps
`````

`backend`、`db`、`redis`、`swagger-ui`が起動し、`db`と`redis`サービスが`healthy`になっていることを確認する。Swagger UIは[http://localhost:8081](http://localhost:8081)で利用できる。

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
