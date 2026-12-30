#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
export PORT="${PORT:-4137}"
address="http://127.0.0.1:$PORT"
for binary in node ffmpeg ffprobe git; do
  if ! command -v "$binary" >/dev/null; then
    echo "找不到 $binary，请先安装。详情见 README.md。"
    read -r "?按回车退出"
    exit 1
  fi
done
if ! node -e 'process.exit(Number(process.versions.node.split(".")[0])>=24 ? 0 : 1)' ; then
  echo "请先安装 Node.js 24 或更高版本。"
  exit 1
fi
if curl -fsS --max-time 2 "$address/api/health" 2>/dev/null | grep -q frame-studio; then
  open "$address"
  exit 0
fi
if [[ ! -d node_modules/express ]]; then npm ci --no-audit --no-fund; fi
if [[ ! -f dist/index.html ]]; then npm run build; fi
echo "帧序将在浏览器打开。使用中请保留此窗口，结束后可按 Control + C 停止。"
(
 for i in {1..50}; do
   if curl -fsS --max-time 1 "$address/api/health" 2>/dev/null | grep -q frame-studio; then
     open "$address"
     break
   fi
   sleep 0.25
 done
) &
exec node server/start.mjs
