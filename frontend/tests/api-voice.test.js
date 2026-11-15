const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

function api(fetchImpl) {
    const localStorage = {getItem: () => null, setItem() {}};
    const document = {querySelectorAll: () => [], addEventListener() {}};
    const window = {ASTRA_API_ORIGIN: "http://localhost:8080", authService: {getSession: () => ({accessToken: "test-token"})}};
    const context = {window, document, localStorage, fetch: fetchImpl, CustomEvent: class {}, FormData, Error};
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../js/api.js"), "utf8"), context);
    return window.apiService;
}

test("voice upload posts authenticated multipart audio without a JSON content type", async () => {
    let observed;
    const service = api(async (url, options) => { observed = {url, options}; return {ok: true, json: async () => ({transcription: "hello"})}; });
    const result = await service.sendAIVoiceMessage(new Blob(["audio"], {type: "audio/webm"}));
    assert.match(observed.url, /\/astronauts\/me\/ai\/assistant\/voice$/);
    assert.equal(observed.options.headers.Authorization, "Bearer test-token");
    assert.equal(observed.options.headers.Accept, "application/json");
    assert.equal(observed.options.headers["Content-Type"], undefined);
    assert.equal(observed.options.body.get("audio").name, "voice-message.webm");
    assert.equal(result.transcription, "hello");
});

test("voice API errors surface the backend message", async () => {
    const service = api(async () => ({ok: false, status: 503, json: async () => ({detail: "Speech recognition is unavailable."})}));
    await assert.rejects(service.sendAIVoiceMessage(new Blob(["audio"])), /Speech recognition is unavailable/);
});
