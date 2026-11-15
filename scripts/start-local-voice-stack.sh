#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT/.env"
LOG_DIR="${HOME}/Library/Logs/astrohealth"
OWNED_PIDS=()

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE. Copy .env.example to .env and set local credentials first." >&2
  exit 1
fi
# .env is a shell-compatible, local-only file. Export it to Spring and child services.
set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

mkdir -p "$LOG_DIR"

cleanup() {
  local pid
  for pid in "${OWNED_PIDS[@]}"; do kill "$pid" 2>/dev/null || true; done
  for pid in "${OWNED_PIDS[@]}"; do wait "$pid" 2>/dev/null || true; done
}
trap cleanup EXIT INT TERM

need() {
  command -v "$1" >/dev/null 2>&1 || { echo "Required command not found: $1" >&2; exit 1; }
}

need curl
need mvn
need python3
need ollama
need pg_isready

if ! pg_isready -h 127.0.0.1 -p 5432 >/dev/null 2>&1; then
  echo "PostgreSQL is not running. Start your installed Homebrew PostgreSQL service, then retry." >&2
  exit 1
fi

if [[ -z "${WHISPER_MODEL_PATH:-}" || ! -r "$WHISPER_MODEL_PATH" ]]; then
  echo "Whisper model missing. Set WHISPER_MODEL_PATH in .env to ggml-base.bin." >&2
  exit 1
fi
WHISPER_CPP_BIN="${WHISPER_CPP_BIN:-whisper-cli}"
FFMPEG_BIN="${FFMPEG_BIN:-ffmpeg}"
"$WHISPER_CPP_BIN" --help >/dev/null 2>&1 || { echo "Cannot run WHISPER_CPP_BIN=$WHISPER_CPP_BIN" >&2; exit 1; }
"$FFMPEG_BIN" -version >/dev/null 2>&1 || { echo "Cannot run FFMPEG_BIN=$FFMPEG_BIN" >&2; exit 1; }

OLLAMA_BASE_URL="${OLLAMA_BASE_URL:-http://127.0.0.1:11434}"
OLLAMA_MODEL="${OLLAMA_MODEL:-qwen3.5:4b}"
if ! curl -fsS "$OLLAMA_BASE_URL/api/tags" >/dev/null 2>&1; then
  OLLAMA_HOST=127.0.0.1:11434 ollama serve >"$LOG_DIR/ollama.log" 2>&1 &
  OWNED_PIDS+=("$!")
  for _ in {1..30}; do curl -fsS "$OLLAMA_BASE_URL/api/tags" >/dev/null 2>&1 && break; sleep 1; done
fi
curl -fsS "$OLLAMA_BASE_URL/api/tags" >/dev/null || { echo "Ollama did not become ready; see $LOG_DIR/ollama.log" >&2; exit 1; }
if ! ollama list | awk 'NR > 1 {print $1}' | grep -Fxq "$OLLAMA_MODEL"; then
  echo "Downloading configured Ollama model $OLLAMA_MODEL (first run can take several minutes)…"
  ollama pull "$OLLAMA_MODEL"
fi

PIPER_PYTHON="${PIPER_PYTHON:-python3}"
PIPER_DATA_DIR="${PIPER_DATA_DIR:-$HOME/.local/share/astrohealth/piper}"
PIPER_VOICE="${PIPER_VOICE:-ro_RO-mihai-medium}"
PIPER_BASE_URL="${PIPER_BASE_URL:-http://127.0.0.1:5000}"
mkdir -p "$PIPER_DATA_DIR"
if ! curl -fsS "$PIPER_BASE_URL/info" >/dev/null 2>&1; then
  "$PIPER_PYTHON" -m piper.http_server --host 127.0.0.1 --port 5000 -m "$PIPER_VOICE" --data-dir "$PIPER_DATA_DIR" >"$LOG_DIR/piper.log" 2>&1 &
  OWNED_PIDS+=("$!")
  for _ in {1..45}; do curl -fsS "$PIPER_BASE_URL/info" >/dev/null 2>&1 && break; sleep 1; done
fi
curl -fsS "$PIPER_BASE_URL/info" >/dev/null || { echo "Piper did not become ready; see $LOG_DIR/piper.log" >&2; exit 1; }

FRONTEND_PORT="${FRONTEND_PORT:-5500}"
python3 -m http.server "$FRONTEND_PORT" --bind 127.0.0.1 --directory "$ROOT/frontend" >"$LOG_DIR/frontend.log" 2>&1 &
OWNED_PIDS+=("$!")
(cd "$ROOT/backend" && mvn spring-boot:run) >"$LOG_DIR/backend.log" 2>&1 &
OWNED_PIDS+=("$!")

echo "ASTROHealth voice stack is starting. Logs: $LOG_DIR"
echo "Frontend: http://localhost:$FRONTEND_PORT/login.html"
echo "API health: http://localhost:8080/actuator/health"
echo "Voice status: http://localhost:8080/api/v1/astronauts/me/ai/voice/status (requires astronaut token)"
echo "Sign in as an astronaut, open AI Chat, then use Voice Message or Live Conversation. Ctrl-C stops processes started by this script."

wait
