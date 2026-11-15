const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/sensors.js"), "utf8");

class ElementStub {
    constructor(id) {
        this.id = id;
        this.innerHTML = "";
        this.textContent = "";
        this.dataset = {};
        this.hidden = false;
        this.value = "";
        this.nextElementSibling = null;
    }
    addEventListener() { }
    insertAdjacentElement(_position, element) { this.nextElementSibling = element; }
}

async function renderSensorPanel(response, apiError = null) {
    const elements = new Map();
    const documentListeners = {};
    const document = {
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, new ElementStub(id));
            return elements.get(id);
        },
        addEventListener(name, callback) { documentListeners[name] = callback; },
        createElement() { return new ElementStub("created"); }
    };
    const window = {
        apiService: {
            isApiMode: true,
            async getSensorMeasurements() {
                if (apiError) throw apiError;
                return response;
            }
        },
        authService: {getCurrentUser: () => ({role: "ASTRONAUT", astronautId: 44})},
        addEventListener() { }
    };
    vm.runInNewContext(source, {window, document, Intl, Date, Map, Set, Number, String, Object, Array, Promise});
    documentListeners.DOMContentLoaded();
    await new Promise(resolve => setImmediate(resolve));
    return elements;
}

test("renders Apple Health measurements and last synchronization", async () => {
    const elements = await renderSensorPanel({
        latestMeasurements: [{metricType: "HEART_RATE", value: 71, unit: "bpm",
            measuredAt: "2026-11-15T08:00:00Z", sourceDevice: "Apple Watch Series 9"}],
        history: {content: [], totalPages: 0},
        lastSynchronizedAt: "2026-11-15T08:01:00Z"
    });
    assert.equal(elements.get("sensorConnectionState").dataset.state, "connected");
    assert.match(elements.get("sensorLatestMeasurements").innerHTML, /71 bpm/);
    assert.match(elements.get("sensorLatestMeasurements").innerHTML, /Apple Watch Series 9/);
    assert.match(elements.get("sensorLastSync").textContent, /2026/);
});

test("shows a clear empty state without inventing measurements", async () => {
    const elements = await renderSensorPanel({latestMeasurements: [], history: {content: []}, lastSynchronizedAt: null});
    assert.equal(elements.get("sensorConnectionState").dataset.state, "empty");
    assert.match(elements.get("sensorConnectionState").textContent, /No sensor measurements/);
    assert.doesNotMatch(elements.get("sensorLatestMeasurements").innerHTML, /\d+ bpm/);
});

test("surfaces backend failures in the sensor panel", async () => {
    const elements = await renderSensorPanel(null, new Error("Backend unavailable"));
    assert.equal(elements.get("sensorConnectionState").dataset.state, "error");
    assert.match(elements.get("sensorConnectionState").textContent, /Backend unavailable/);
});
