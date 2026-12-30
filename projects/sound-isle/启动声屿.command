#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null || ! node -e 'const [major, minor] = process.versions.node.split(".").map(Number); if (major < 22 || (major === 22 && minor < 16)) process.exit(1)'; then
  echo "请先安装 Node.js 22.16 或更高版本，然后重新打开启动器。"
  read -r "?按回车键退出…"
  exit 1
fi
if [[ ! -f dist/index.html ]]; then
  if [[ ! -f node_modules/vite/bin/vite.js ]]; then
    npm ci --no-audit --no-fund --registry=https://registry.npmjs.org
  fi
  npm run build
fi
export PORT="${PORT:-4381}"
addr="http://127.0.0.1:$PORT"
check_studio_running() {
  curl -fsS --max-time 2 "$addr/api/status" 2>/dev/null | grep -q '"bailian"'
}
if check_studio_running; then
  open "$addr"
  exit 0
fi
(
  for i in {1..60}; do
    if check_studio_running; then open "$addr"; exit 0; fi
    sleep 0.2
  done
) &
echo "关闭此窗口将停止本次启动的服务。"
exec node server.mjs
