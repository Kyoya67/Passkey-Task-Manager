# はじめに
記事の前半では、このアプリの開発に至った背景や特徴、基本的な使い方について紹介します。後半では、技術構成に加え、パスキー認証基盤の自作、AWS Lightsailへの自動デプロイ、sqlcを用いたデータベース操作など、実装でこだわった点や苦戦した点について振り返ります。

https://passkey-task-manager.kyo8.dev/
https://github.com/Kyoya67/Passkey-Task-Manager

# どんなアプリなのか
**やることボード**は学習記録とスケジュールを一つのビューで管理できることが特徴的なタスク管理アプリです。

## 目標とタスクの関係

**やることボード**では、「目標」と「タスク」の2つの単位でやるべきことを管理します。

まず、達成したい目標を設定し、その目標を達成するために必要な作業をタスクとして登録します。すべてのタスクは必ずいずれかの目標に紐づきます。

例えば、「AWS SAAに合格する」という目標に対して、「IAMの学習」「VPCの学習」「模擬試験を解く」といったタスクを登録するイメージです。

目標には開始日と期限を設定できるため、いつまでに何を達成したいのか、そのためにどのようなタスクが残っているのかを把握できます。タスクは目標期間内で設定します。
![](https://static.zenn.studio/user-upload/e6021ec63a3b-20261215.png)

## なぜ作ろうと思ったのか

退職後は技術書や資格取得など、複数の目標を並行して進めていましたが、それぞれの目標に対して、いつ何に取り組んだのかを管理するのが難しいと感じていました。

そこで、カンバンで日々のタスクを管理しつつ、カレンダーで目標の期間や完了したタスクを柔軟に変更し、振り返ることができるアプリがあれば便利なのではないかと思い、開発を始めました。

## 既存のタスク管理アプリとの違い

タスク管理ツールには、NotionやJira、Linearなど、既に類似サービスが数多く存在します。しかし、これらのアプリではカレンダーやタイムラインは主にスケジュール管理に利用され、実際のタスクの完了日を振り返るには、別のビューを参照したり、カスタマイズしたりする必要があります。

そこで、やることボードでは、目標の期間、タスクの予定、実際に完了したタスクの記録を一つのカレンダー上に表示できるようにしました。**これからやるべきことと、これまでやってきたことを一画面で把握できる点が、このアプリの特徴です。**

## 使い方
**1. パスキーを登録しログインします**
   ![](https://static.zenn.studio/user-upload/a13bfc2437d7-20261215.png)
   ログインが完了したら以下のページに移ります
   ![](https://static.zenn.studio/user-upload/9d597dc83e79-20261216.png)
**2. 目標を作ります**
   『+目標を作成』ボタンを押します![](https://static.zenn.studio/user-upload/061dcbfd1aa2-20261215.png)
   目標名と色、そして期限を設定します。（これらの要素は後から編集できます）
   ![](https://static.zenn.studio/user-upload/1b4e97401fc4-20261215.png =300x)
**3. タスクを作る**
    先ほど作った目標をクリックします
    ![](https://static.zenn.studio/user-upload/32a91e843535-20261215.png)
    下の方に『タスクを追加』というセクションがあるので、ここにタスク名を記入し『タスクを作成』ボタンを押します
    ![](https://static.zenn.studio/user-upload/1379261abf1f-20261215.png =300x)
**4. カンバンでタスクを管理**
    作成したタスクを『未着手』『進行中』『完了』に振り分ける
    ![](https://static.zenn.studio/user-upload/d0509ed0e719-20261215.png)
**5. カレンダーに達成した課題を記録する**
    『完了』セクションの『まとめて記録』ボタンを押す
    ![](https://static.zenn.studio/user-upload/d6b87a9bb68b-20261215.png)
    カレンダーにその日やったタスクが ✅ で記録される
    ![](https://static.zenn.studio/user-upload/e40ae56cbb89-20261215.png)

# AWS構成
当初はこれまで学んできたAWSサービスをふんだんに使おうと思い、ECS Fargateを中心としたインフラ構成にしていましたが、運用コストの観点からLightsailへ移行しました。このセクションでは両方の構成の説明をします。

## ECS版
外部からのリクエストはApplication Load Balancer（ALB）で受け付け、ECS Fargateで稼働するコンテナへ振り分ける構成にしていました。HTTPS通信にはAWS Certificate Manager（ACM）で管理する証明書を利用していました。

パスキー認証で使うチャレンジの発行やログインのセッション管理は一時的に使うものなので、ElastiCache for Redisを利用する設計にしました。一方、パスキーのCredentialやユーザー、目標、タスクなど、長期的に保存するデータはRDS for PostgreSQLで管理していました。
![](https://static.zenn.studio/user-upload/70aac8847214-20261216.png)

学習のアウトプットという観点では良かったのですが、個人開発のサービスとして継続的に運用することを考えると、インフラの維持費が課題になりました...（CostExplorerを開くのが怖くて目を逸らし続けました）
![](https://static.zenn.studio/user-upload/3b732c90e508-20261215.png =300x)

まだユーザーもほとんどいないサービスに対して、ここまでのインフラ構成が本当に必要なのかと考え、構成を見直すことにしました。

## Lightsail版
Lightsailの中でDocker Composeを使用して各コンテナを管理しています。Lightsailは最も安いプランを選択し、運用コストを抑えています。

アプリケーションを構成するバックエンド、データベース、キャッシュ、リバースプロキシなどをそれぞれコンテナとして起動し、Docker Composeでまとめて管理する構成にしました。
![](https://static.zenn.studio/user-upload/9516f9822611-20261216.png)

マネージドサービスの利用を減らしたことで運用コストを抑えられた一方、サーバーの管理やセキュリティ対策、デプロイの仕組みなど、自分で考えなければならないことが増えました。

特にLightsailへのCDパイプラインの構築にはかなり苦戦しました。このあたりについては後述します。

## ECS版とLightsail版の違い
| 役割 | Lightsail版 | ECS版 |
|---|---|---|
| バックエンド・Migration | ECRのコンテナ | ECRのコンテナ |
| HTTPS受付・TLS終端 | Nginx | ALB |
| 証明書管理 | Certbot | ACM |
| PostgreSQL | Docker Hubのコンテナ | Amazon RDS |
| Redis | Docker Hubのコンテナ | Amazon ElastiCache |

# LightsailへのCDパイプライン構築に苦戦した話

ECSからLightsailへの移行で最も苦戦したのがCDパイプラインの構築です。特定の箇所で詰まったというわけではなく、やることが多く整理するのに苦戦しました。

このセクションではまず、ECS版とLightsail版でのCDパイプラインの流れの違いについて軽く触れた後に、Lightsail版の各ステップでどんなことをしているかを詳細に説明していきます。

## ECS版
```mermaid
sequenceDiagram
    autonumber
    participant GH as GitHub Actions
    participant ECR as Amazon ECR
    participant ECS as ECS / Fargate
    participant SSM as SSM Parameter Store

    GH->>GH: ファイルの差分を確認

    opt バックエンド・マイグレーションに差分あり
        GH->>ECR: Dockerイメージをビルド・Push
    end

    opt マイグレーションに差分あり
        GH->>ECS: マイグレーションタスクを実行
        ECS->>SSM: 環境変数を取得
    end

    opt バックエンドに差分あり
        GH->>ECS: タスク定義を更新・デプロイ
        ECS->>SSM: 環境変数を取得
    end
```

## Lightsail版
```mermaid
sequenceDiagram
    autonumber
    participant GH as GitHub Actions
    participant ECR as Amazon ECR
    participant TS as Tailscale
    participant LS as Lightsail
    participant SSM as SSM Parameter Store

    GH->>GH: ファイルの差分を確認

    opt バックエンドに差分あり
        GH->>ECR: バックエンドイメージをビルド・Push
    end

    opt マイグレーションに差分あり
        GH->>ECR: マイグレーションイメージをビルド・Push
    end

    GH->>TS: プライベートネットワークに接続
    GH->>GH: SSH接続の準備

    opt Compose・Nginx設定に差分あり
        GH->>LS: SSHでディレクトリ作成・既存設定をバックアップ
        GH->>LS: SCPで設定ファイルを転送
    end

    opt バックエンド・マイグレーションに差分あり
        GH->>ECR: ECRログインパスワードを取得
        GH->>LS: SSH経由で認証情報を渡す
        LS->>ECR: Docker Login
    end

    GH->>GH: デプロイスクリプトを生成（Prepare）
    GH->>LS: SCPでデプロイスクリプトを転送

    GH->>SSM: 環境変数を取得
    SSM-->>GH: JSON形式で返却

    GH->>GH: jqでパラメータをJSONに加工
    GH->>LS: SSH経由でJSONを渡してスクリプト実行

    opt バックエンドに差分あり
        LS->>ECR: バックエンドイメージをPull
        ECR-->>LS: イメージを返却
    end

    opt マイグレーションに差分あり
        LS->>ECR: マイグレーションイメージをPull
        ECR-->>LS: イメージを返却
        LS->>LS: DBマイグレーション実行
    end

    alt Compose設定に差分あり
        LS->>LS: Docker Composeでコンテナ全体を更新
    else Compose設定に差分なし
        LS->>LS: バックエンドコンテナを更新
    end
```
ECS版もLightsail版も、まず①でファイルの差分を確認し、変更があったDockerイメージをビルドしてECRにpushします。ECS版の図ではこのビルドとpushを②にまとめていますが、Lightsail版の図ではバックエンド用を②、マイグレーション用を③に分けています。

大きな違いは、ECS版ではAWSのマネージドなデプロイ機能を利用できるのに対し、Lightsail版ではGitHub ActionsがSSH経由でLightsailに接続し、コンテナの更新処理を自分で実装する必要があることです。

ここからは、Lightsail版の④以降を順に説明します。各節の図では、説明する範囲を薄緑色で示し、その前後の処理も1つずつ載せています。差分の有無によっては、一部の処理をスキップします。

### ④ Tailscaleを利用したプライベートネットワークの構築
![](https://static.zenn.studio/user-upload/2ca3b58162cf-20261216.png)


#### なぜTailscaleを使ったのか
GitHub ActionsからLightsailにSSH接続する方法を考えましたが、セキュリティ上の観点から22番ポートをインターネットに公開したくありませんでした。そこで、AWS Systems Managerの利用を検討しましたが、運用コストを抑えるという今回の目的を踏まえ、最終的にTailscaleを採用しました。

#### GitHub ActionsとTailscaleのOIDC連携の仕組み
```mermaid
sequenceDiagram
    autonumber
    actor Admin as 開発者
    participant TS as Tailscale
    participant GH as GitHub Actions
    participant IDP as GitHub OIDC Provider

    Note over Admin,IDP: 事前設定
    Admin->>TS: GitHubを信頼するように設定
    TS-->>Admin: Client ID・Audienceを発行
    Admin->>GH: Client ID・Audienceを設定

    Note over Admin,IDP: CD実行時
    GH->>IDP: Audienceを指定してIDトークンを要求
    IDP-->>GH: 署名付きIDトークン（JWT）
    GH->>TS: Client ID・IDトークンを送信
    TS->>IDP: 署名検証用の公開鍵を取得
    TS->>TS: 署名・発行元・Audienceなどを検証
    TS-->>GH: 認証成功・短期アクセストークン発行
    GH->>TS: ネットワークへの参加を要求
    TS-->>GH: ネットワークへの参加を許可
```

https://github.com/Kyoya67/Passkey-Task-Manager/blob/afbf65b928cc4818bd30d6481085afcd90f7bcc4/.github/workflows/cd-lightsail.yml#L147-L154

`tailscale/github-action@v4` を利用して、GitHub Actionsの実行環境をTailscaleのプライベートネットワークに接続しています。
`oauth-client-id` と `audience` にはTailscaleのOIDC認証に必要な情報を指定し、GitHub ActionsのOIDCトークンを利用して認証します。
最後に `ping` でLightsailへの疎通確認を行います。

ちなみに、この処理はバックエンド・マイグレーション・Docker Compose設定のいずれかに変更があった場合のみ実行するようにしています。

### ⑤ SSH接続設定について
![](https://static.zenn.studio/user-upload/20a0fbb09398-20261216.png)

SSHの公開鍵認証を利用した接続では、サーバー認証とユーザー認証の2段階の認証が行われます。それぞれの認証で使用する鍵の種類と保存場所、認証の流れをシーケンス図で説明した後に、CDパイプラインのコードを解説します。


#### サーバー認証
LightsailのUbuntuでは、OpenSSHサーバーの初期セットアップ時にホスト鍵ペアが自動生成されているため、新たに鍵ペアを生成する必要はありません。

Lightsailにログインし、`/etc/ssh/ssh_host_ed25519_key.pub` からホスト公開鍵を確認します。このホスト公開鍵と接続先のホスト名（またはIPアドレス）を `known_hosts` の形式に整え、GitHub Secretsの `LIGHTSAIL_SSH_KNOWN_HOSTS` に登録しました。

これにより、GitHub ActionsからSSH接続する際に、接続先が事前に信頼したLightsailであることを検証できるようになります。

| 保存場所 | ファイル / 環境変数 | 鍵の種類 | 用途 |
|---|---|---|---|
| Lightsail | `/etc/ssh/ssh_host_ed25519_key` | ホスト秘密鍵 | 鍵交換データへの署名 |
| Lightsail | `/etc/ssh/ssh_host_ed25519_key.pub` | ホスト公開鍵 | クライアントに提示する公開鍵 |
| GitHub Actions |環境変数 :`SSH_KNOWN_HOSTS`<br> `~/.ssh/known_hosts` | ホスト公開鍵を含む接続先情報 | 提示されたホスト公開鍵との照合 |
```mermaid
sequenceDiagram
    autonumber
    participant GH as GitHub Actions（SSHクライアント）
    participant LS as Lightsail（SSHサーバー）

    Note over GH: known_hostsにホスト公開鍵を登録済み
    Note over LS: ホスト秘密鍵・公開鍵を保持

    GH->>LS: SSH接続・鍵交換開始
    LS->>LS: ホスト秘密鍵で鍵交換データに署名
    LS-->>GH: ホスト公開鍵・署名・鍵交換情報を送信
    GH->>GH: known_hostsと提示されたホスト公開鍵を照合
    GH->>GH: ホスト公開鍵で署名を検証

    Note over GH,LS: サーバー認証成功
    Note over GH,LS: 鍵交換完了後、ユーザー認証へ進む
```
#### ユーザー認証
GitHub ActionsからLightsailへSSH接続するためのCD専用のSSH鍵ペアを `ssh-keygen` コマンドで生成します。

生成した公開鍵をLightsailのログイン対象ユーザーの `~/.ssh/authorized_keys` に登録しました。このファイルには、SSHログインを許可する公開鍵が保存されています。一方、生成した秘密鍵はGitHub Secretsの `LIGHTSAIL_SSH_PRIVATE_KEY` に登録しました。

これにより、GitHub Actionsが秘密鍵を使って生成した署名を、Lightsail側で事前に登録した公開鍵を使って検証し、正当なSSHクライアントであることを確認できるようになります。
| 保存場所 | ファイル | 鍵の種類 | 用途 |
| --- | --- | --- | --- |
| GitHub Actions | 環境変数 :`SSH_PRIVATE_KEY`<br>`~/.ssh/lightsail_cd` | ユーザー秘密鍵 | SSH認証データへの署名 |
| Lightsail | `~/.ssh/authorized_keys` | ユーザー公開鍵 | ログイン許可の確認・署名の検証 |

```mermaid
sequenceDiagram
    autonumber
    participant GH as GitHub Actions（SSHクライアント）
    participant LS as Lightsail（SSHサーバー）

    Note over GH: ユーザー秘密鍵を保持
    Note over LS: authorized_keysにユーザー公開鍵を登録済み

    GH->>LS: ユーザー名・公開鍵を提示
    LS->>LS: authorized_keysに公開鍵があるか確認
    LS-->>GH: 公開鍵の受理を通知
    GH->>GH: SSH認証データにユーザー秘密鍵で署名
    GH->>LS: 公開鍵・署名付き認証要求を送信
    LS->>LS: ユーザー公開鍵で署名を検証
    LS-->>GH: ユーザー認証成功

    Note over GH,LS: SSHによるリモート操作が可能になる
```

まず、SSH接続に必要な秘密鍵とホスト公開鍵をGitHub Actionsの実行環境に配置します。
https://github.com/Kyoya67/Passkey-Task-Manager/blob/afbf65b928cc4818bd30d6481085afcd90f7bcc4/.github/workflows/cd-lightsail.yml#L156-L167
GitHub Secretsから取得した秘密鍵とホスト公開鍵を含む接続先情報を、それぞれ ~/.ssh/lightsail_cd と ~/.ssh/known_hosts に書き込み、アクセス権限を設定しています。

このステップではSSH接続の準備のみを行い、実際の接続は後続のデプロイ処理で行います。後続の処理では、Lightsail上でのコマンド実行に ssh、Docker Composeの設定ファイルやデプロイスクリプトの転送に scp を使用しています。ssh や scp を実行するたびに、先ほどのシーケンス図で説明したサーバー認証とユーザー認証が行われます。

### ⑥・⑦ Docker Compose・Nginxの設定ファイルの転送
![](https://static.zenn.studio/user-upload/423d14a606a0-20261216.png)

Docker ComposeやNginxの設定に差分がある場合は、⑤で準備したSSH接続を使ってLightsailに転送先のディレクトリを作成します。既存のcompose.yamlがあれば、上書きする前にcompose.previous.yamlとして保存します（⑥）。

続いて、SCPでDocker Composeの設定ファイルとNginxの設定ファイル、起動・証明書更新用のスクリプトを転送します（⑦）。コンテナの更新は後のステップで行います。

https://github.com/Kyoya67/Passkey-Task-Manager/blob/afbf65b928cc4818bd30d6481085afcd90f7bcc4/.github/workflows/cd-lightsail.yml#L169-L181

### ⑧〜⑩ LightsailからECRにログイン
![](https://static.zenn.studio/user-upload/4afb8eea4f09-20261216.png)

②・③ではGitHub ActionsのランナーからECRにイメージをpushしました。ランナーのログイン状態はLightsailには引き継がれないため、イメージをpullするLightsail側でもECRへのログインが必要です。

![](https://static.zenn.studio/user-upload/d86f305110f2-20261216.png)

まず、ランナーで `aws ecr get-login-password` を実行し、ECRから一時パスワードを取得します（⑧）。この出力をパイプで `ssh` に渡すと、Lightsail上で実行する `docker login` の標準入力に届きます（⑨）。

`docker login` では、ユーザー名にECRで共通の `AWS` を指定し、`--password-stdin` で標準入力から一時パスワードを読み取って認証します（⑩）。これで、LightsailにAWSのアクセスキーを配置せずにイメージをpullできます。

https://github.com/Kyoya67/Passkey-Task-Manager/blob/afbf65b928cc4818bd30d6481085afcd90f7bcc4/.github/workflows/cd-lightsail.yml#L183-L192

### ⑪・⑫ デプロイ用のPythonスクリプトを生成して転送
![](https://static.zenn.studio/user-upload/8ad62331e6a1-20261216.png)

GitHub Actionsのランナー上で、イメージのpull、DBマイグレーション、コンテナの更新を行うPythonスクリプトを生成します（⑪）。続いてSCPでLightsailに転送します（⑫）。この時点ではまだスクリプトを実行しないので、転送に失敗した場合は機密情報を取得せずに処理を終了できます。

https://github.com/Kyoya67/Passkey-Task-Manager/blob/develop/.github/workflows/cd-lightsail.yml#L194-L278

### ⑬・⑭ SSM Parameter Storeから環境変数を取得
![](https://static.zenn.studio/user-upload/77120c92b15a-20261216.png)

転送が成功したら、ランナーで `aws ssm get-parameters-by-path` を実行し、指定したパス配下のパラメータをまとめて取得します（⑬）。`--with-decryption` を指定しているため、SecureStringの値も復号され、名前と値を含む一覧がJSON形式で返ってきます（⑭）。

https://github.com/Kyoya67/Passkey-Task-Manager/blob/develop/.github/workflows/cd-lightsail.yml#L280-L283

### ⑮・⑯ JSONを加工してLightsail上のスクリプトに渡す
![](https://static.zenn.studio/user-upload/2ebba011828b-20261216.png)

AWS CLIの標準出力をパイプで `jq` に渡します。パラメータ名から共通のパスを取り除いて環境変数名と値の組に変換し、イメージ名や①で確認した差分の有無と合わせてひとつのJSONにまとめます（⑮）。

⑧〜⑩でECRのパスワードを渡したときと同じように、`jq` の標準出力をパイプで `ssh` に渡します。今度はLightsail上で起動したPythonスクリプトが、`json.load(sys.stdin)` で標準入力からJSONを読み取ります（⑯）。

https://github.com/Kyoya67/Passkey-Task-Manager/blob/develop/.github/workflows/cd-lightsail.yml#L284-L300
