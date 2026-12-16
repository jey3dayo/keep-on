#!/usr/bin/env bash
# Cloudflare Workers メトリクス取得スクリプト
#
# 使い方:
#   ./scripts/get-workers-metrics.sh [period]
#
# 引数:
#   period: 集計期間（デフォルト: 1h）
#           - 1h: 直近1時間
#           - 6h: 直近6時間
#           - 24h: 直近24時間
#           - 7d: 直近7日
#
# 必要な環境変数:
#   CLOUDFLARE_API_TOKEN (Analytics Read 権限)
#   CLOUDFLARE_ACCOUNT_ID

set -euo pipefail

# 共通ライブラリを読み込む
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "${SCRIPT_DIR}/lib/common.sh"

# 必須環境変数の確認
check_env "CLOUDFLARE_API_TOKEN"
check_env "CLOUDFLARE_ACCOUNT_ID"

# 集計期間
PERIOD="${1-1h}"
WORKER_NAME="keep-on"
if (( $# > 1 )); then
  error "使い方: $0 [1h|6h|24h|7d]" 2
fi
case "$PERIOD" in
  1h) WINDOW=3600 ;;
  6h) WINDOW=21600 ;;
  24h) WINDOW=86400 ;;
  7d) WINDOW=604800 ;;
  *) error "期間は 1h、6h、24h、7d のいずれかを指定してください" 2 ;;
esac

echo "========================================="
echo "Cloudflare Workers メトリクス取得"
echo "========================================="
echo ""
info "Worker: ${WORKER_NAME}"
info "期間: ${PERIOD}"
echo ""

# GraphQL クエリ
QUERY=$(jq -n \
  --arg accountTag "$CLOUDFLARE_ACCOUNT_ID" \
  --arg scriptName "$WORKER_NAME" \
  --argjson window "$WINDOW" \
  --argjson until "$(date -u +%s)" \
  --arg query 'query WorkerMetrics($accountTag: string!, $scriptName: string!, $start: Time!, $end: Time!) {
      viewer {
        accounts(filter: {accountTag: $accountTag}) {
          workersInvocationsAdaptive(
            limit: 1
            filter: {scriptName: $scriptName, datetime_geq: $start, datetime_lt: $end}
          ) {
            sum {requests errors}
            quantiles {cpuTimeP50 cpuTimeP99}
          }
        }
      }
    }' '
  {
    query: $query,
    variables: {
      accountTag: $accountTag,
      scriptName: $scriptName,
      start: ($until - $window | todateiso8601),
      end: ($until | todateiso8601)
    }
  }')

# API リクエスト
RESPONSE=$(curl -fsS -X POST https://api.cloudflare.com/client/v4/graphql \
  -H "Authorization: Bearer ${CLOUDFLARE_API_TOKEN}" \
  -H "Content-Type: application/json" \
  -d "$QUERY") || error "Cloudflare API へのリクエストに失敗しました"

# エラーチェック
RESULT=$(jq -er '
  if (.errors | length) > 0 then
    error("GraphQL エラー: \(.errors[0].message)")
  else
    .data.viewer.accounts[0].workersInvocationsAdaptive
  end
  | if type != "array" or length > 1 then
      error("集計結果の形式が不正です")
    elif length == 0 then
      "指定期間のデータはありません"
    else
      .[0].sum as $sum
      | .[0].quantiles as $cpu
      | if ($sum.requests | type) != "number" or ($sum.errors | type) != "number" then
          error("リクエスト数またはエラー数を取得できませんでした")
        elif $sum.requests == 0 then
          "指定期間のリクエストは 0 件です"
        else
          "リクエスト:",
          "  総数: \($sum.requests)",
          "  エラー: \($sum.errors)",
          "  エラー率: \($sum.errors * 10000 / $sum.requests | round / 100)%",
          "",
          "CPU Time (API 生値):",
          "  P50: \($cpu.cpuTimeP50 // "未計測")",
          "  P99: \($cpu.cpuTimeP99 // "未計測")"
        end
    end' <<< "$RESPONSE") || error "メトリクスを取得できませんでした"

# 結果を整形して表示
echo "📊 メトリクス:"
echo ""
echo "$RESULT"
echo ""
info "CPU 時間は単位未換算です。平均・Duration の表示としきい値判定は行いません。"
success "メトリクス取得完了"
echo ""
echo "詳細: https://dash.cloudflare.com/ → Workers & Pages → ${WORKER_NAME} → Metrics"
