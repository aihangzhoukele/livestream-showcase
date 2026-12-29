#!/bin/zsh
cd "$(dirname "$0")" || exit 1
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
export PORT="${PORT:-37821}"
URL="http://127.0.0.1:$PORT"
is_running() { curl --max-time 2 --noproxy '*' -fsS "$URL/api/health" 2>/dev/null | grep -q '"app":"shangxi"'; }
if is_running; then open "$URL"; echo "工作台已在运行，已为你打开。"; exit 0; fi
node -e 'if (parseInt(process.versions.node)<24) process.exit(1)' || { echo "需要 Node.js 24 或更新版本"; exit 1; }
if [[ ! -d node_modules || ! -f node_modules/.shangxi-deps || "$(shasum -a 256 package-lock.json)" != "$(cat node_modules/.shangxi-deps)" ]]; then
  npm ci --no-audit --no-fund || exit 1
  shasum -a 256 package-lock.json > node_modules/.shangxi-deps
fi
npm run build || exit 1
( for i in {1..40}; do sleep 0.4; if is_running; then open "$URL"; break; fi; done ) &
echo "保留此窗口即可持续采集数据。按 Control+C 停止服务。"
exec node --disable-warning=ExperimentalWarning server/index.mjs
