#!/bin/bash
set -euo pipefail

# 只在云端远程环境运行
if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

cd "$CLAUDE_PROJECT_DIR"

# 安装 npm 依赖
npm install
