const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

function harness(overrides = {}) {
    const nodes = new Map();
    const makeNode = () => ({
        disabled: false, hidden: false, textContent: "", value: "", dataset: {}, attributes: {}, handlers: {}, children: [],
        addEventListener(name, fn) { this.handlers[name] = fn; }, setAttribute(name, value) { this.attributes[name] = value; },
        appendChild(child) { this.children.push(child); }, replaceChildren() { this.children = []; },
        classList: {toggle() {}, add() {}, remove() {}}, pause() {}, play: async function () { this.playCount = (this.playCount || 0) + 1; },
        scrollTop: 0, currentTime: 0
    });
    const document = {
        addEventListener(_name, callback) { this.ready = callback; },
        getElementById(id) { if (!nodes.has(id)) nodes.set(id, makeNode()); return nodes.get(id); },
        querySelectorAll() { return ["message", "conversation"].map(mode => { const node = makeNode(); node.dataset.mode = mode; return node; }); },
        createElement() { return makeNode(); }
    };
    const window = {
        apiService: {isApiMode: true, getAIVoiceStatus: async () => ({available: true, whisper: {available: true}, ffmpeg: {available: true}, ollama: {available: true}, piper: {available: true}}), sendAIVoiceMessage: async () => ({transcription: "Hi", assistantResponse: "Hello", audioBase64: null})},
        authService: {getCurrentUser: () => ({role: "ASTRONAUT"})}, addEventListener() {},
        aiCompanion: {renderPending: () => ({remove() {}}), renderMessage: (...args) => ({appendChild() {}, args}), scrollChat() {}, loadIntelligence: async () => {}}
    };
    Object.assign(window.apiService, overrides.api || {});
    const MediaRecorder = class { static isTypeSupported() { return true; } constructor(stream) { this.stream = stream; this.mimeType = "audio/webm"; this.listeners = {}; } addEventListener(name, fn) { this.listeners[name] = fn; } start() {} stop() { this.listeners.stop?.(); } };
    window.MediaRecorder = MediaRecorder;
    const navigator = overrides.navigator || {mediaDevices: {getUserMedia: async () => ({getTracks: () => [{stop() {}}]})}};
    const context = {window, document, navigator, MediaRecorder, Blob, URL: {createObjectURL: () => "blob:voice", revokeObjectURL() {}}, atob: value => Buffer.from(value, "base64").toString("binary"), setInterval: () => 1, clearInterval() {}, Date, console, Buffer};
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../js/voice-assistant.js"), "utf8"), context);
    window.voiceAssistant = undefined;
    document.ready();
    return {window, document, nodes, instance: window.voiceAssistant};
}

test("turn-based mode clearly describes Live Conversation", () => {
    const {instance, document} = harness();
    instance.available = true;
    instance.selectMode("conversation");
    assert.match(document.getElementById("voiceModeNote").textContent, /not continuous real-time audio/);
    assert.equal(instance.mode, "conversation");
});

test("recording cancellation releases the microphone and discards audio", async () => {
    const {instance, document} = harness();
    instance.available = true;
    await instance.start();
    assert.equal(instance.recording, true);
    instance.cancel();
    assert.equal(instance.recording, false);
    assert.equal(instance.blob, null);
    assert.equal(document.getElementById("voiceState").textContent, "Ready");
});

test("microphone permission errors are explained", async () => {
    const {instance, document} = harness({navigator: {mediaDevices: {getUserMedia: async () => { const error = new Error(); error.name = "NotAllowedError"; throw error; }}}});
    instance.available = true;
    await instance.start();
    assert.match(document.getElementById("voiceError").textContent, /permission was denied/);
    assert.equal(document.getElementById("voiceState").textContent, "Error");
});

test("voice request appends transcription and response and returns to ready", async () => {
    const {instance, window, document} = harness();
    const messages = [];
    window.aiCompanion.renderMessage = (...args) => { messages.push(args); return {appendChild() {}}; };
    instance.available = true;
    instance.blob = new Blob(["audio"]);
    await instance.submit();
    assert.deepEqual(messages.map(message => message[1]), ["Hi", "Hello"]);
    assert.equal(document.getElementById("voiceState").textContent, "Ready");
});

test("generated assistant audio is attached to the native browser player", async () => {
    const {instance, document} = harness({api: {sendAIVoiceMessage: async () => ({transcription: "Hi", assistantResponse: "Hello", audioBase64: Buffer.from("wav-data").toString("base64"), audioContentType: "audio/wav"})}});
    instance.available = true;
    instance.blob = new Blob(["audio"]);
    await instance.submit();
    const player = document.getElementById("voicePlayback");
    assert.equal(player.hidden, false);
    assert.match(player.src, /^blob:/);
    assert.equal(player.playCount, 1);
});

test("backend errors are shown and processing ends", async () => {
    const {instance, document} = harness({api: {sendAIVoiceMessage: async () => { throw new Error("Transcription failed."); }}});
    instance.available = true;
    instance.blob = new Blob(["audio"]);
    await instance.submit();
    assert.equal(document.getElementById("voiceError").textContent, "Transcription failed.");
    assert.equal(instance.processing, false);
});

test("processing prevents duplicate voice requests", async () => {
    let requests = 0;
    let release;
    const {instance} = harness({api: {sendAIVoiceMessage: () => { requests++; return new Promise(resolve => { release = resolve; }); }}});
    instance.available = true;
    instance.blob = new Blob(["audio"]);
    const first = instance.submit();
    await instance.submit();
    assert.equal(requests, 1);
    release({transcription: "One", assistantResponse: "Two"});
    await first;
});
