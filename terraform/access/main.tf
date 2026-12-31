variable "account_id" {
  description = "Cloudflare account ID（環境変数 TF_VAR_account_id で渡す）"
  type        = string
}

# アプリ本体。全パスを Access（Google ログイン + owner 限定）で保護する。
resource "cloudflare_zero_trust_access_application" "keep_on" {
  account_id       = var.account_id
  name             = "keep-on"
  type             = "self_hosted"
  domain           = "keep-on.jey3dayo.net"
  session_duration = "730h"

  auto_redirect_to_identity  = false
  enable_binding_cookie      = false
  http_only_cookie_attribute = false
  options_preflight_bypass   = false

  policies = [{
    name       = "Allow owner"
    decision   = "allow"
    precedence = 1
    include = [{
      email = { email = "j138cm@gmail.com" }
    }]
  }]
}

# 既存アプリを、state がない環境でも初回 apply 時に管理下へ取り込む。
# Access application UUID は秘密情報ではないため、再現可能な import ID として管理する。
import {
  to = cloudflare_zero_trust_access_application.keep_on
  id = "accounts/4e7695e2370bc9cef6ae9f2802517dd3/d9973175-4159-4e35-87f6-fc8049126ee2"
}

# 静的アセットと PWA ファイルだけ認証不要にする（Issue #190）。
# 未認証時にこれらが Access ログインへ 302 されると、CSP がリダイレクト先
# （cloudflareaccess.com）を style-src / script-src 違反としてブロックし画面が崩れる。
# コンテンツハッシュ付きビルド成果物と PWA マニフェスト類のみで、秘密情報は含まない。
resource "cloudflare_zero_trust_access_application" "keep_on_public_assets" {
  account_id       = var.account_id
  name             = "keep-on-public-assets"
  type             = "self_hosted"
  domain           = "keep-on.jey3dayo.net/_next/static/*"
  session_duration = "24h"

  auto_redirect_to_identity  = false
  enable_binding_cookie      = false
  http_only_cookie_attribute = false
  options_preflight_bypass   = false

  destinations = [
    { type = "public", uri = "keep-on.jey3dayo.net/_next/static/*" },
    # ブラウザは manifest を無認証で取得するため bypass が無いと PWA の導入・更新が壊れる。
    # 旧 /manifest.json は廃止済み（969f7e4）なので .webmanifest だけを対象にする
    { type = "public", uri = "keep-on.jey3dayo.net/manifest.webmanifest" },
    { type = "public", uri = "keep-on.jey3dayo.net/sw.js" },
    { type = "public", uri = "keep-on.jey3dayo.net/icon-*.png" },
    { type = "public", uri = "keep-on.jey3dayo.net/apple-touch-icon.png" },
  ]

  policies = [{
    name       = "bypass-public-assets"
    decision   = "bypass"
    precedence = 1
    include = [{
      everyone = {}
    }]
  }]
}

# ヘルスチェック用の専用 URL。Sentry Uptime Bot が未認証で GET する。
# destinations は 1 アプリ 5 件まで（error 12130）で keep_on_public_assets は既に 5 件埋まっているため、
# 別アプリに分けて 1 件だけ bypass する。サーバー関数の処理経路が生きていることを確認するだけで、
# 秘密情報・環境変数は返さない。
resource "cloudflare_zero_trust_access_application" "keep_on_healthz" {
  account_id       = var.account_id
  name             = "keep-on-healthz"
  type             = "self_hosted"
  domain           = "keep-on.jey3dayo.net/api/healthz"
  session_duration = "24h"

  auto_redirect_to_identity  = false
  enable_binding_cookie      = false
  http_only_cookie_attribute = false
  options_preflight_bypass   = false

  policies = [{
    name       = "bypass-healthz"
    decision   = "bypass"
    precedence = 1
    include = [{
      everyone = {}
    }]
  }]
}

# 静的アセット bypass 用の既存アプリも同様に取り込む。
import {
  to = cloudflare_zero_trust_access_application.keep_on_public_assets
  id = "accounts/4e7695e2370bc9cef6ae9f2802517dd3/bf987fc3-074c-430d-8ca0-eeb781bd6774"
}
