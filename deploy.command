#!/bin/bash
# 스노우타운 실서버 배포 + GitHub 푸시
set -e
cd "$(dirname "$0")"
npx wrangler whoami >/dev/null 2>&1 || npx wrangler login
npx wrangler deploy
git add -u
git add deploy.sh deploy.command
git commit -m "feat: 문의 메일 복사, 입구 정리, 버튼 문구 정리, 원거리 플레이어 점 표시, BGM 사전 렌더링·자동 해상도 최적화

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Y5uSL8y798eYhoRkrtHLdr" || true
git push origin main
echo "✅ 배포·푸시 완료: https://select.uxo.kr/snowtown/"; read -p "엔터를 누르면 창이 닫혀요"
