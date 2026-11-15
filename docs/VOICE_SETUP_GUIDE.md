# ASTRO local voice setup (macOS Apple Silicon)

This guide runs speech recognition, speech synthesis and the existing AI assistant locally on an Apple Silicon Mac with 16 GB unified memory. Voice turns use the current authenticated assistant API: browser audio → FFmpeg → whisper.cpp → existing Ollama-backed assistant/chat history → Piper → browser playback. There is no second AI, WebSocket or continuous duplex audio stream. “Live Conversation” is a convenient sequence of user-initiated turns.

The browser submits microphone recordings to the authenticated backend. The backend temporarily writes each request under `VOICE_TEMP_DIRECTORY` and removes those temporary files after the request; ordinary file deletion is not secure erasure. The recognized transcript and text response are saved through the existing assistant conversation service. Piper audio is returned to the browser and is not stored in the chat database.

## 1. Install prerequisites

Use macOS 14 or later for the current Ollama macOS app. Install Apple command line tools and Homebrew if they are not already installed:

```bash
xcode-select --install
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

Install the project and speech build dependencies:

```bash
brew update
brew install git cmake ffmpeg python@3.12 postgresql@16
brew install --cask temurin@21
brew services start postgresql@16
java -version
mvn -version
ffmpeg -version
```

Install Maven if `mvn -version` reports it is missing:

```bash
brew install maven
```

Create a local database. Homebrew PostgreSQL normally creates a role matching your macOS username. These commands create the app database; if you prefer a dedicated DB role, create it here and set its password in `.env`:

```bash
createdb astro_health
psql postgres -c "CREATE ROLE astrohealth WITH LOGIN PASSWORD 'change-this-local-password';"
psql postgres -c "GRANT ALL PRIVILEGES ON DATABASE astro_health TO astrohealth;"
```

For PostgreSQL 16 with a dedicated role, newer versions may also need schema permissions:

```bash
psql astro_health -c "GRANT ALL ON SCHEMA public TO astrohealth;"
```

Do not use the example password in a shared or production database.

## 2. Build whisper.cpp and download a multilingual model

Use `base`, rather than `base.en`, because the interface and likely speech include Romanian, Russian, and English. This is an offline multilingual model; recognition quality and speed vary by language, microphone, and utterance. whisper.cpp supports local command-line transcription and Apple Silicon acceleration paths.

```bash
mkdir -p "$HOME/Applications"
git clone https://github.com/ggml-org/whisper.cpp.git "$HOME/Applications/whisper.cpp"
cmake -S "$HOME/Applications/whisper.cpp" -B "$HOME/Applications/whisper.cpp/build" -DCMAKE_BUILD_TYPE=Release
cmake --build "$HOME/Applications/whisper.cpp/build" --config Release -j 4
cd "$HOME/Applications/whisper.cpp"
bash models/download-ggml-model.sh base
"$HOME/Applications/whisper.cpp/build/bin/whisper-cli" --help
```

The expected files are:

- Executable: `$HOME/Applications/whisper.cpp/build/bin/whisper-cli`
- Model: `$HOME/Applications/whisper.cpp/models/ggml-base.bin`

Try the repository sample (from the cloned whisper.cpp directory):

```bash
"$HOME/Applications/whisper.cpp/build/bin/whisper-cli" \
  -m "$HOME/Applications/whisper.cpp/models/ggml-base.bin" \
  -f samples/jfk.wav -l en -nt
```

For a bigger/slower model, whisper.cpp also offers `small`; with this 16 GB machine, start with `base` and only move up if recognition quality warrants the extra memory and latency. The backend normalizes browser formats to mono, 16 kHz WAV using FFmpeg before recognition.

## 3. Install Piper and its Romanian voice

Create an isolated Python environment. Piper’s current package exposes a local HTTP server, which keeps the selected voice loaded between turns:

```bash
python3.12 -m venv "$HOME/.venvs/astrohealth-voice"
"$HOME/.venvs/astrohealth-voice/bin/python" -m pip install --upgrade pip
"$HOME/.venvs/astrohealth-voice/bin/python" -m pip install 'piper-tts[http]'
mkdir -p "$HOME/.local/share/astrohealth/piper"
"$HOME/.venvs/astrohealth-voice/bin/python" -m piper.download_voices \
  --data-dir "$HOME/.local/share/astrohealth/piper" ro_RO-mihai-medium
```

This chooses the medium Romanian voice `ro_RO-mihai-medium` (listed as CC0 by the project voice-license table). Review the voice/model license when redistributing it. The matching `.onnx` and `.onnx.json` files should be in `~/.local/share/astrohealth/piper`.

Start Piper in a terminal and leave it running:

```bash
"$HOME/.venvs/astrohealth-voice/bin/python" -m piper.http_server \
  --host 127.0.0.1 --port 5000 -m ro_RO-mihai-medium \
  --data-dir "$HOME/.local/share/astrohealth/piper"
```

Confirm its info endpoint and synthesize a short test WAV:

```bash
curl -fsS http://127.0.0.1:5000/info
curl -fsS http://127.0.0.1:5000/synthesize \
  -H 'Content-Type: application/json' \
  -d '{"text":"Bună! Sunt ASTRO, asistentul tău de bord."}' \
  -o /tmp/astro-piper-test.wav
file /tmp/astro-piper-test.wav
```

Piper speaks Romanian with this voice. Whisper can recognize other languages, but the selected TTS voice is not a multilingual voice selector. The current interface offers message/live-turn modes, not a voice picker.

## 4. Install Ollama and the existing AI model

Install the Ollama macOS app from [ollama.com/download](https://ollama.com/download), or use its official installer instructions. Open the app once so its local service is running, then:

```bash
ollama --version
ollama pull qwen3.5:4b
ollama list
curl -fsS http://127.0.0.1:11434/api/tags
```

The backend default is `qwen3.5:4b`. Its published download size is roughly 3–4 GB depending on registry manifest; that is disk size, not a measured RAM figure. It is a reasonable starting point for 16 GB unified memory alongside a base Whisper model and Piper, but actual peak memory and response latency depend on OS/app load and context length. No benchmark was measured for this project. Avoid loading several large Ollama models simultaneously. The voice endpoint calls the same local assistant and configured Ollama model as text chat. If Ollama is unavailable, the existing assistant may return its fallback text; voice readiness still requires Whisper, FFmpeg, and Piper.

## 5. Configure the application

From the repository root:

```bash
cp .env.example .env
openssl rand -base64 32
```

Edit `.env` with a text editor. Put the generated random value in `JWT_SECRET`, set the database role/password you created, and confirm the paths exist. `.env` is ignored by git. **Do not paste real credentials into `.env.example` or commit `.env`.** This is a shell-compatible file loaded by the startup script; environment assignments should not contain shell syntax beyond ordinary values and `$HOME` paths.

Configuration reference:

| Variable | Used by | Purpose / default |
| --- | --- | --- |
| `DB_USERNAME`, `DB_PASSWORD` | Spring | PostgreSQL login; set locally. |
| `JWT_SECRET` | Spring | Signing key; use `openssl rand -base64 32`. |
| `ASTRA_DEMO_DATA_ENABLED` | Spring | Local demo seeding; use `true` only for development. |
| `OLLAMA_BASE_URL` | Spring/script | Ollama API, normally `http://127.0.0.1:11434`. |
| `OLLAMA_MODEL` | Spring/script | Model tag, default `qwen3.5:4b`; pull the same tag. |
| `WHISPER_CPP_BIN` | Spring | Absolute path to whisper.cpp `whisper-cli`. |
| `WHISPER_MODEL_PATH` | Spring | Absolute path to `ggml-base.bin`. Required for speech readiness. |
| `WHISPER_THREADS` | Spring | CPU threads, default 4 (capped at 8). |
| `WHISPER_TIMEOUT_SECONDS` | Spring | Transcription process timeout, default 180. |
| `FFMPEG_BIN` | Spring | FFmpeg executable, default `ffmpeg` from PATH. |
| `FFMPEG_TIMEOUT_SECONDS` | Spring | Conversion timeout, default 30. |
| `PIPER_BASE_URL` | Spring | Piper HTTP origin, default `http://127.0.0.1:5000`. |
| `PIPER_TIMEOUT_SECONDS` | Spring | Synthesis timeout, default 60. |
| `VOICE_MAX_UPLOAD_BYTES` | Spring | Max uploaded recording, default 15 MiB. |
| `VOICE_MAX_RECORDING_SECONDS` | Spring/browser/backend | Maximum recording duration, default 120 seconds. |
| `VOICE_TEMP_DIRECTORY` | Spring | Temporary input/normalized audio directory, default `${java.io.tmpdir}/astrohealth-voice`. |
| `VOICE_MULTIPART_MAX_FILE_SIZE`, `VOICE_MULTIPART_MAX_REQUEST_SIZE` | Spring | Multipart limits, defaults 16 MB / 17 MB. |
| `PIPER_PYTHON`, `PIPER_DATA_DIR`, `PIPER_VOICE` | startup script | Python venv, downloaded voice directory, and voice ID. |
| `FRONTEND_PORT` | startup script | Static frontend port, default 5500. |

Ports used locally:

| Port | Service |
| --- | --- |
| 5432 | PostgreSQL |
| 8080 | Spring API |
| 5500 | Static frontend (script default) |
| 11434 | Ollama local API |
| 5000 | Piper HTTP API |

whisper.cpp and FFmpeg are local child processes called by Spring; they do not listen on ports. The backend does not add WebSocket or SSE endpoints for voice.

## 6. Start the application

After completing the installs and editing `.env`, use the helper script:

```bash
chmod +x scripts/start-local-voice-stack.sh
./scripts/start-local-voice-stack.sh
```

The script checks PostgreSQL and local binaries, starts Ollama/Piper only if their loopback endpoints are not already up, pulls the configured Ollama model if missing, and starts Spring plus the static frontend. Logs are written to `~/Library/Logs/astrohealth/`. Press Ctrl-C to stop processes started by this script. PostgreSQL and any service that was already running are left alone.

Then:

1. Open `http://localhost:5500/login.html`.
2. Enable API mode on the login screen and sign in as an astronaut.
3. Open the AI Chat page (`ai.html` / ASTRO AI in navigation).
4. Choose **Mesaj vocal** for a one-off request or **Conversație live** for manual turn-taking.
5. Allow microphone access, record, then press the record button again to submit.
6. The recognized text and assistant response appear in chat; Piper audio plays. In live mode, start the next recording after ASTRO finishes.

The browser microphone API requires a secure context; `localhost` is treated as secure by modern browsers. Microphone access must be explicitly granted. The frontend uses the existing API origin/auth token, so do not open `ai.html` as a `file://` URL.

Manual alternative: launch Piper using the command above, ensure Ollama and PostgreSQL are running, then in separate terminals run `cd backend && mvn spring-boot:run` and `python3 -m http.server 5500 --bind 127.0.0.1 --directory frontend` from the repository root.

## 7. Verify each component

### Whisper and FFmpeg

```bash
"$HOME/Applications/whisper.cpp/build/bin/whisper-cli" --help
ffmpeg -version
```

Use the sample transcription in section 2. To inspect backend readiness after startup, log in and call the authenticated endpoint from a terminal (replace the token with your own short-lived access token; do not save it in a committed file):

```bash
curl -sS http://localhost:8080/api/v1/astronauts/me/ai/voice/status \
  -H 'Authorization: Bearer YOUR_ACCESS_TOKEN'
```

It reports Whisper, converter, Piper, Ollama, and combined readiness separately. `speechReady` is required for voice capture; Ollama readiness indicates whether the configured local model is present.

### Ollama and Piper

```bash
ollama run qwen3.5:4b 'Explain in one sentence how to open my health summary.'
curl -fsS http://127.0.0.1:5000/info
curl -fsS http://127.0.0.1:5000/synthesize \
  -H 'Content-Type: application/json' \
  -d '{"text":"Test de voce ASTRO."}' -o /tmp/astro-piper-test.wav
file /tmp/astro-piper-test.wav
```

### Backend, browser and multi-turn voice

```bash
curl -fsS http://localhost:8080/actuator/health
```

In the browser, check that the voice card says Whisper/Piper are ready; record one clear Romanian sentence; verify both the transcript and text answer are appended to the assistant chat and that the WAV response plays. Then choose Live Conversation, complete two manual turns, and press **Oprește vocea ASTRO** during playback. Recording a new turn while playback is active also stops playback first. The current stop action interrupts browser playback; it does not cancel a model request already running on the backend.

## 8. Troubleshooting

- **Voice status says `whisper-cli was not found`:** check `WHISPER_CPP_BIN` in `.env`, file permissions, and run that executable with `--help` from the same Terminal session that starts the script.
- **`Set WHISPER_MODEL_PATH`:** use the absolute path to `ggml-base.bin`; confirm it exists and is readable.
- **`ffmpeg was not found`:** set `FFMPEG_BIN` to `$(brew --prefix ffmpeg)/bin/ffmpeg` (resolve this in your terminal and copy the printed path into `.env`).
- **Piper unavailable / voice not found:** run its exact venv Python command manually; check that both model files exist under `PIPER_DATA_DIR` and that port 5000 is free.
- **Ollama unavailable or model missing:** open the Ollama app or run `ollama serve`; check `OLLAMA_BASE_URL`; run `ollama pull "$OLLAMA_MODEL"`. The model tag must exactly match the backend config.
- **Database connection error:** run `brew services list`, `pg_isready -h 127.0.0.1 -p 5432`, confirm database and role, and check `.env` credentials.
- **Microphone permission denied:** grant microphone permission to Firefox/Safari in macOS System Settings → Privacy & Security → Microphone, reload the localhost page, and allow the browser prompt.
- **Recording works but transcription is empty:** speak for a few seconds near the microphone; check that the browser actually submitted audio and that backend logs in `~/Library/Logs/astrohealth/backend.log` report no FFmpeg/Whisper errors.
- **API returns 413:** lower recording duration or align `VOICE_MAX_UPLOAD_BYTES`, Spring multipart limits, and restart the backend. Current UI/backend max duration is 120 seconds.
- **High memory or slow response:** keep one Ollama model loaded, start with `qwen3.5:4b` and Whisper `base`, close unrelated memory-heavy apps, and lower `WHISPER_THREADS` if the machine becomes unresponsive. Values here are configuration suggestions, not measured performance guarantees.
- **Logs:** inspect `backend.log`, `piper.log`, `ollama.log`, and `frontend.log` under `~/Library/Logs/astrohealth/`.

## Implementation boundaries

- Voice routes are `GET /api/v1/astronauts/me/ai/voice/status` and `POST /api/v1/astronauts/me/ai/assistant/voice` (multipart field `audio`); both use the existing astronaut authentication boundary.
- Whisper/FFmpeg/Piper process local audio. Transcript and text response use the existing assistant persistence and authorization rules.
- Live Conversation is turn-based, not always-listening. This keeps microphone use user initiated and avoids claiming real-time duplex support.
- ASTRO is not a medical diagnosis system. Existing assistant limits and doctor-authored information remain in force.
- A full end-to-end voice test requires installing the local model/binaries above; code compilation and browser UI checks alone do not prove model-backed speech works.

## Official setup references

- [whisper.cpp README and build instructions](https://github.com/ggml-org/whisper.cpp/blob/master/README.md)
- [whisper.cpp model downloads](https://github.com/ggml-org/whisper.cpp/blob/master/models/README.md)
- [Piper CLI and voice download](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/CLI.md)
- [Piper HTTP API](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/API_HTTP.md)
- [Piper voice list](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/VOICES.md) and [voice licenses](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/COMMERCIAL_USE.md)
- [Ollama for macOS](https://ollama.com/download)
- [Qwen 3.5 model in Ollama registry](https://registry.ollama.com/library/qwen3.5)
