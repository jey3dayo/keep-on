variable "account_id" {
  description = "Cloudflare account ID（環境変数 TF_VAR_account_id で渡す）"
  type        = string
}

locals {
  access_destination_limit = 5

  access_destinations = {
    keep_on_public_assets = [
      { type = "public", uri = "keep-on.jey3dayo.net/_next/static/*" },
      # ブラウザは manifest を無認証で取得するため bypass が無いと PWA の導入・更新が壊れる。
      { type = "public", uri = "keep-on.jey3dayo.net/manifest.*" },
      { type = "public", uri = "keep-on.jey3dayo.net/sw.js" },
      { type = "public", uri = "keep-on.jey3dayo.net/icon-*.png" },
      { type = "public", uri = "keep-on.jey3dayo.net/apple-touch-icon.png" },
    ]
    keep_on_healthz = []
  }
}

check "access_destination_limit" {
  assert {
    condition = alltrue([
      for name, destinations in local.access_destinations :
      length(destinations) <= local.access_destination_limit
    ])
    error_message = format(
      "Cloudflare Access allows at most %d destinations per application (error 12130); over limit: %s",
      local.access_destination_limit,
      join(", ", [
        for name, destinations in local.access_destinations :
        "${name} has ${length(destinations)}"
        if length(destinations) > local.access_destination_limit
      ]),
    )
  }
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

  destinations = local.access_destinations.keep_on_public_assets

  policies = [{
    name       = "bypass-public-assets"
    decision   = "bypass"
    precedence = 1
    include = [{
      everyone = {}
    }]
  }]
}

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
