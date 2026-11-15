#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOG_DIR="$HOME/Library/Logs/astrohealth"
mkdir -p "$LOG_DIR"

# The .env file is shell-compatible by design. Keep all values in process memory;
# never print the file or use xtrace here.
if [[ -f "$ROOT_DIR/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT_DIR/.env"
  set +a
fi

OLLAMA_BASE_URL="${OLLAMA_BASE_URL:-http://127.0.0.1:11434}"
OLLAMA_MODEL="${OLLAMA_MODEL:-qwen3.5:4b}"
WHISPER_CPP_BIN="${WHISPER_CPP_BIN:-$HOME/Applications/whisper.cpp/build/bin/whisper-cli}"
WHISPER_MODEL_PATH="${WHISPER_MODEL_PATH:-$HOME/Applications/whisper.cpp/models/ggml-base.bin}"
WHISPER_LANGUAGE="${WHISPER_LANGUAGE:-en}"
FFMPEG_BIN="${FFMPEG_BIN:-/opt/homebrew/bin/ffmpeg}"
PIPER_BASE_URL="${PIPER_BASE_URL:-http://127.0.0.1:5001}"
PIPER_PYTHON="${PIPER_PYTHON:-$HOME/.venvs/astrohealth-voice/bin/python}"
PIPER_DATA_DIR="${PIPER_DATA_DIR:-$HOME/.local/share/astrohealth/piper}"
PIPER_VOICE="${PIPER_VOICE:-en_US-lessac-medium}"
FRONTEND_PORT="${FRONTEND_PORT:-5500}"
BACKEND_URL="http://127.0.0.1:8080"
BACKEND_HEALTH_URL="$BACKEND_URL/actuator/health"
VOICE_STATUS_URL="$BACKEND_URL/api/v1/astronauts/me/ai/voice/status"
FRONTEND_URL="http://127.0.0.1:$FRONTEND_PORT"
PIPER_PID=""
OLLAMA_PID=""
BACKEND_PID=""
FRONTEND_PID=""

fail() { printf 'Startup error: %s\n' "$1" >&2; exit 1; }
log() { printf '%s\n' "$1"; }

stop_tree() {
  local pid="$1" child
  [[ -n "$pid" ]] || return 0
  while read -r child; do
    [[ -n "$child" ]] && stop_tree "$child"
  done < <(pgrep -P "$pid" 2>/dev/null || true)
  kill -TERM "$pid" 2>/dev/null || true
  for _ in {1..20}; do kill -0 "$pid" 2>/dev/null || return 0; sleep 0.1; done
  kill -KILL "$pid" 2>/dev/null || true
}

cleanup() {
  local pid
  trap - INT TERM EXIT
  for pid in "$FRONTEND_PID" "$BACKEND_PID" "$PIPER_PID" "$OLLAMA_PID"; do stop_tree "$pid"; done
  for pid in "$FRONTEND_PID" "$BACKEND_PID" "$PIPER_PID" "$OLLAMA_PID"; do
    [[ -n "$pid" ]] && wait "$pid" 2>/dev/null || true
  done
  log "Stopped only services started by this script."
}
trap cleanup INT TERM EXIT

port_for_url() {
  python3 -c 'from urllib.parse import urlparse; import sys; u=urlparse(sys.argv[1]); print(u.port or (443 if u.scheme=="https" else 80))' "$1"
}
listener_pids() { lsof -nP -t -iTCP:"$1" -sTCP:LISTEN 2>/dev/null | sort -u; }
describe_listener() {
  local port="$1" pid command
  while read -r pid; do
    [[ -n "$pid" ]] || continue
    command="$(ps -p "$pid" -o comm= 2>/dev/null | sed 's#^.*/##')"
    printf '%s (PID %s)' "${command:-unknown process}" "$pid"
    return 0
  done < <(listener_pids "$port")
  return 1
}
http_code() { curl --silent --show-error --max-time "${2:-3}" -o "${3:-/dev/null}" -w '%{http_code}' "$1" 2>/dev/null || true; }

ollama_has_model() {
  local response
  response="$(curl --silent --fail --max-time 3 "$OLLAMA_BASE_URL/api/tags" 2>/dev/null)" || return 1
  python3 -c 'import json,sys; model=sys.argv[1]; data=json.loads(sys.stdin.read()); sys.exit(0 if any((m.get("name") or m.get("model"))==model for m in data.get("models",[])) else 1)' "$OLLAMA_MODEL" <<<"$response" 2>/dev/null
}
piper_voice_ready() {
  local response info_code
  response="$(curl --silent --fail --max-time 3 "${PIPER_BASE_URL%/}/voices" 2>/dev/null)" || return 1
  python3 -c 'import json,sys; sys.exit(0 if sys.argv[1] in json.loads(sys.stdin.read()) else 1)' "$PIPER_VOICE" <<<"$response" 2>/dev/null || return 1
  info_code="$(http_code "${PIPER_BASE_URL%/}/info" 3)"
  [[ "$info_code" == "200" ]]
}
backend_is_astrohealth() {
  local health_code status_code body_file
  body_file="$(mktemp)"
  health_code="$(http_code "$BACKEND_HEALTH_URL" 3 "$body_file")"
  status_code="$(http_code "$VOICE_STATUS_URL" 3 /dev/null)"
  [[ "$health_code" == "200" && "$status_code" == "401" ]] && grep -q '"status":"UP"' "$body_file"
  local result=$?
  rm -f "$body_file"
  return "$result"
}
frontend_is_astrohealth() {
  local body_file code
  body_file="$(mktemp)"
  code="$(http_code "$FRONTEND_URL/login.html" 3 "$body_file")"
  [[ "$code" == "200" ]] && grep -q 'ASTRA Health - Login Portal' "$body_file"
  local result=$?
  rm -f "$body_file"
  return "$result"
}
jwt_secret_valid() {
  [[ -z "${JWT_SECRET:-}" ]] && return 0
  python3 -c 'import base64,os,sys
try:
 key=base64.b64decode(os.environ["JWT_SECRET"],validate=True)
 sys.exit(0 if len(key)>=32 else 1)
except Exception:
 sys.exit(1)' 2>/dev/null
}

command -v java >/dev/null || fail "Java 21 is required."
command -v curl >/dev/null || fail "curl is required."
command -v python3 >/dev/null || fail "python3 is required."
command -v pg_isready >/dev/null || fail "PostgreSQL client tools (pg_isready) are required."
command -v psql >/dev/null || fail "PostgreSQL client tools (psql) are required."
command -v lsof >/dev/null || fail "lsof is required to safely identify occupied service ports."
command -v pgrep >/dev/null || fail "pgrep is required for safe child-process cleanup."
command -v openssl >/dev/null || fail "openssl is required to validate or generate a local JWT secret."
[[ -d "$ROOT_DIR/frontend" && -s "$ROOT_DIR/frontend/login.html" && -s "$ROOT_DIR/frontend/ai.html" ]] || fail "Expected frontend files are missing from $ROOT_DIR/frontend."
[[ -x "$WHISPER_CPP_BIN" ]] || fail "whisper.cpp executable was not found at WHISPER_CPP_BIN."
[[ -f "$WHISPER_MODEL_PATH" ]] || fail "Whisper model was not found at WHISPER_MODEL_PATH."
[[ -x "$FFMPEG_BIN" && -x "${FFMPEG_BIN%/*}/ffprobe" ]] || fail "FFmpeg and ffprobe must be executable at FFMPEG_BIN."
[[ -x "$PIPER_PYTHON" ]] || fail "Piper Python environment was not found at PIPER_PYTHON."
[[ -f "$PIPER_DATA_DIR/$PIPER_VOICE.onnx" && -f "$PIPER_DATA_DIR/$PIPER_VOICE.onnx.json" ]] || fail "Configured Piper voice files are missing from PIPER_DATA_DIR."

PIPER_HOST="$(python3 -c 'from urllib.parse import urlparse; import sys; print(urlparse(sys.argv[1]).hostname or "")' "$PIPER_BASE_URL")"
PIPER_PORT="$(port_for_url "$PIPER_BASE_URL")"
[[ "$PIPER_HOST" == "127.0.0.1" && "$PIPER_PORT" == "5001" ]] || fail "PIPER_BASE_URL must use http://127.0.0.1:5001; port 5000 belongs to macOS ControlCenter on this machine."

pg_isready -q -h 127.0.0.1 -p "${DB_PORT:-5432}" || fail "PostgreSQL is not accepting TCP connections on 127.0.0.1:${DB_PORT:-5432}."
PGPASSWORD="${DB_PASSWORD:-}" psql -X -qAt -h 127.0.0.1 -p "${DB_PORT:-5432}" -U "${DB_USERNAME:-postgres}" -d astro_health -c 'SELECT 1' >/dev/null || fail "The astro_health database is unavailable or the configured database credentials were rejected."
log "PostgreSQL is ready."

# Reuse a healthy local Ollama instance; otherwise start exactly one managed process.
OLLAMA_PORT="$(port_for_url "$OLLAMA_BASE_URL")"
if ! ollama_has_model; then
  OLLAMA_CODE="$(http_code "$OLLAMA_BASE_URL/api/tags" 2)"
  if [[ "$OLLAMA_CODE" != "000" ]]; then
    fail "Ollama responds at OLLAMA_BASE_URL but model $OLLAMA_MODEL is not available locally."
  fi
  if [[ -n "$(listener_pids "$OLLAMA_PORT")" ]]; then
    fail "Port $OLLAMA_PORT is occupied by $(describe_listener "$OLLAMA_PORT" || printf 'an unidentified process'), but Ollama API is unavailable."
  fi
  command -v ollama >/dev/null || fail "Ollama API is unavailable and the ollama executable was not found."
  log "Starting Ollama..."
  ollama serve >"$LOG_DIR/ollama.log" 2>&1 &
  OLLAMA_PID=$!
  for _ in {1..30}; do
    ollama_has_model && break
    kill -0 "$OLLAMA_PID" 2>/dev/null || fail "Ollama failed to start; see $LOG_DIR/ollama.log."
    sleep 1
  done
  ollama_has_model || fail "Ollama started but model $OLLAMA_MODEL is unavailable; see $LOG_DIR/ollama.log."
else
  log "Ollama is ready with model $OLLAMA_MODEL."
fi

# Port 5001 is validated by the actual downloaded Piper voice, never by HTTP status alone.
if ! piper_voice_ready; then
  PIPER_CODE="$(http_code "${PIPER_BASE_URL%/}/voices" 2)"
  if [[ "$PIPER_CODE" != "000" ]] || [[ -n "$(listener_pids "$PIPER_PORT")" ]]; then
    fail "Port 5001 is occupied by $(describe_listener "$PIPER_PORT" || printf 'an unidentified service'), but Piper voice $PIPER_VOICE is not available there. No process was stopped."
  fi
  log "Starting Piper on 127.0.0.1:5001..."
  "$PIPER_PYTHON" -m piper.http_server --host 127.0.0.1 --port "$PIPER_PORT" --model "$PIPER_VOICE" --data-dir "$PIPER_DATA_DIR" >"$LOG_DIR/piper.log" 2>&1 &
  PIPER_PID=$!
  for _ in {1..40}; do
    piper_voice_ready && break
    kill -0 "$PIPER_PID" 2>/dev/null || fail "Piper failed to start; see $LOG_DIR/piper.log."
    sleep 1
  done
  piper_voice_ready || fail "Piper did not expose the configured voice on port 5001; see $LOG_DIR/piper.log."
else
  log "Piper is ready with voice $PIPER_VOICE."
fi

# The frontend and backend may already be running. Reuse only a verified AstroHealth service.
if backend_is_astrohealth; then
  log "AstroHealth backend is already healthy on port 8080; reusing it."
elif [[ -n "$(listener_pids 8080)" ]]; then
  fail "Port 8080 is occupied by $(describe_listener 8080 || printf 'an unidentified service'), but it is not a healthy AstroHealth backend. No process was stopped."
else
  if ! jwt_secret_valid; then
    JWT_SECRET="$(openssl rand -base64 32)" || fail "A secure temporary JWT_SECRET could not be generated."
    export JWT_SECRET
    log "JWT_SECRET was unset or invalid; using a temporary random secret for this run. The local .env was not changed, and accounts will need to sign in again after restart."
  fi
  log "Starting AstroHealth backend..."
  (cd "$ROOT_DIR/backend" && ./mvnw spring-boot:run) >"$LOG_DIR/backend.log" 2>&1 &
  BACKEND_PID=$!
  READY=false
  for _ in {1..120}; do
    if backend_is_astrohealth; then READY=true; break; fi
    kill -0 "$BACKEND_PID" 2>/dev/null || fail "Backend exited during startup; inspect $LOG_DIR/backend.log."
    sleep 1
  done
  [[ "$READY" == true ]] || fail "Backend did not report healthy within 120 seconds; inspect $LOG_DIR/backend.log."
fi

FRONTEND_PORT_PIDS="$(listener_pids "$FRONTEND_PORT" || true)"
if frontend_is_astrohealth; then
  log "AstroHealth frontend is already healthy on port $FRONTEND_PORT; reusing it."
elif [[ -n "$FRONTEND_PORT_PIDS" ]]; then
  fail "Port $FRONTEND_PORT is occupied by $(describe_listener "$FRONTEND_PORT" || printf 'an unidentified service'), but it is not serving AstroHealth login.html. No process was stopped."
else
  log "Starting AstroHealth frontend on 127.0.0.1:$FRONTEND_PORT..."
  python3 -u -m http.server "$FRONTEND_PORT" --bind 127.0.0.1 --directory "$ROOT_DIR/frontend" >"$LOG_DIR/frontend.log" 2>&1 &
  FRONTEND_PID=$!
  READY=false
  for _ in {1..20}; do
    if frontend_is_astrohealth; then READY=true; break; fi
    kill -0 "$FRONTEND_PID" 2>/dev/null || fail "Frontend server exited. Inspect $LOG_DIR/frontend.log for the bind or Python error."
    sleep 1
  done
  if [[ "$READY" != true ]]; then
    if [[ -s "$LOG_DIR/frontend.log" ]]; then fail "Frontend did not serve login.html; inspect $LOG_DIR/frontend.log."; fi
    fail "Frontend process stayed alive but login.html did not respond on port $FRONTEND_PORT; inspect the port listener and $LOG_DIR/frontend.log."
  fi
fi

# Keep this supervisor in the foreground so Ctrl+C tears down only owned processes.
  printf 'AstroHealth voice stack is ready.\nFrontend:      %s/login.html\nBackend health: %s\nVoice status:   %s\nPiper:          %s\nOllama:         %s\nLogs:           %s\nPress Ctrl+C to stop only processes started by this script.\n' \
  "$FRONTEND_URL" "$BACKEND_HEALTH_URL" "$VOICE_STATUS_URL" "$PIPER_BASE_URL" "$OLLAMA_BASE_URL" "$LOG_DIR"
while true; do
  for name_pid in "frontend:$FRONTEND_PID" "backend:$BACKEND_PID" "piper:$PIPER_PID" "ollama:$OLLAMA_PID"; do
    name="${name_pid%%:*}"; pid="${name_pid#*:}"
    [[ -n "$pid" ]] || continue
    kill -0 "$pid" 2>/dev/null || fail "$name exited after startup; inspect $LOG_DIR/$name.log."
  done
  sleep 2
done
