#!/bin/bash
set -euo pipefail

if [[ $# != 2 || -z "$1" || -z "$2" ]]; then
  echo '用法：bash mac/build.sh <输出目录> <临时工作目录>' >&2
  exit 2
fi

mac="$(cd "$(dirname "$0")" && pwd -P)"
root="$(cd "$mac/.." && pwd -P)"
for item in index.html game.js game.css engine.js assets; do
  if [[ ! -e "$root/$item" ]]; then
    echo "游戏文件缺失：$item" >&2
    exit 1
  fi
done
mkdir -p -- "$1" "$2"
out="$(cd "$1" && pwd -P)"
work="$(cd "$2" && pwd -P)"
dest="$out/咩咩牧场.app"
if [[ -e "$dest" || -L "$dest" ]]; then
  echo "目标已存在，不会覆盖：$dest" >&2
  exit 1
fi

scratch="$(/usr/bin/mktemp -d "$work/flock-build.XXXXXXXX")"
trap 'rm -rf -- "$scratch"' EXIT
export TMPDIR="$scratch/tmp/" HOME="$scratch/home" XDG_CACHE_HOME="$scratch/cache"
export CFFIXED_USER_HOME="$HOME" XCRUN_NO_CACHE=1
export CLANG_MODULE_CACHE_PATH="$scratch/modules" SWIFT_MODULECACHE_PATH="$scratch/modules"
mkdir -p "$HOME" "$TMPDIR" "$XDG_CACHE_HOME" "$CLANG_MODULE_CACHE_PATH"

bundle="$scratch/咩咩牧场.app"
contents="$bundle/Contents"
resources="$contents/Resources"
web="$resources/web"
mkdir -p "$web" "$contents/MacOS"
/bin/cp -X "$root"/{index.html,game.js,game.css,engine.js} "$web/"
mkdir "$web/assets"
/bin/cp -X "$root"/assets/{icons.js,ornaments.js,meadow.png,portrait.png} "$web/assets/"
icon=''
if [[ -f "$mac/AppIcon.icns" ]]; then
  /bin/cp -X "$mac/AppIcon.icns" "$resources/"
  icon='<key>CFBundleIconFile</key><string>AppIcon.icns</string>'
fi
cat >"$contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0">
<dict>
  <key>CFBundleIdentifier</key><string>local.pasture.flock</string>
  <key>CFBundleExecutable</key><string>Pasture</string>
  <key>CFBundleName</key><string>咩咩牧场</string>
  <key>CFBundleDisplayName</key><string>咩咩牧场</string>
  <key>CFBundleDevelopmentRegion</key><string>zh-Hans</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleInfoDictionaryVersion</key><string>6.0</string>
  <key>CFBundleShortVersionString</key><string>1.0</string>
  <key>CFBundleVersion</key><string>1</string>
  <key>LSMinimumSystemVersion</key><string>13.0</string>
  <key>LSApplicationCategoryType</key><string>public.app-category.puzzle-games</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSSupportsAutomaticGraphicsSwitching</key><true/>
  $icon
</dict>
</plist>
PLIST

/usr/bin/plutil -lint "$contents/Info.plist" >/dev/null
/usr/bin/xcrun --sdk macosx swiftc -O -parse-as-library -swift-version 5 \
  -target "$(/usr/bin/uname -m)-apple-macosx13.0" \
  -module-cache-path "$SWIFT_MODULECACHE_PATH" -Xcc "-fmodules-cache-path=$CLANG_MODULE_CACHE_PATH" \
  -framework AppKit -framework WebKit "$mac/App.swift" -o "$contents/MacOS/Pasture"
/usr/bin/codesign --force --sign - --timestamp=none "$bundle"
/usr/bin/codesign --verify --strict "$bundle"

# Reserve the destination atomically even if a second build finished first.
mkdir "$dest"
/usr/bin/ditto --noextattr --noqtn "$bundle" "$dest"
/usr/bin/codesign --verify --strict "$dest"
printf '%s\n' "$dest"
