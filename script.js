const status = document.getElementById("status");
const deviceList = document.getElementById("device-list");
const noteName = document.getElementById("note-name");
const noteNumber = document.getElementById("note-number");
const noteVelocity = document.getElementById("note-velocity");
const noteType = document.getElementById("note-type");
const patternName = document.getElementById("pattern-name");
const patternList = document.getElementById("pattern-list");
const patternDisplay = document.getElementById("pattern-display");
const patternProgress = document.getElementById("pattern-progress");
const matchResult = document.getElementById("match-result");
const stats = document.getElementById("stats");
const restartButton = document.getElementById("restart-button");
const nextPatternButton = document.getElementById("next-pattern-button");

const patterns = [
    { name: "Pattern 01", notes: ["C4", "D4", "E4", "F4", "G4", "F4", "E4", "D4"], difficulty: "Easy" },
    { name: "Pattern 02", notes: ["C4", "E4", "D4", "F4", "E4", "D4", "C4", "D4"], difficulty: "Easy" },
    { name: "Pattern 03", notes: ["C4", "G4", "F4", "E4", "D4", "C4", "D4", "E4"], difficulty: "Easy / Medium" },
    { name: "Pattern 04", notes: ["C4", "D4", "E4", "G4", "E4", "D4"], difficulty: "Medium" },
    { name: "Pattern 05", notes: ["C4", "E4", "G4", "F4", "E4", "D4", "C4"], difficulty: "Medium" }
];

let currentPatternIndex = 0;
let currentIndex = 0;
let correctCount = 0;
let totalAttempts = 0;
let patternComplete = false;

let midiInputs = [];
let midiAccessObject = null;

if (!navigator.requestMIDIAccess) {
    status.textContent = "Web MIDI API is not supported in this browser.";
} else {
    navigator.requestMIDIAccess({ sysex: false })
        .then((midiAccess) => {
            midiAccessObject = midiAccess;
            midiAccess.onstatechange = onStateChange;
            onMIDISuccess(midiAccess);
        })
        .catch(onMIDIFailure);
}

function onMIDISuccess(midiAccess) {
    console.log("MIDI access granted!");
    midiAccessObject = midiAccess;
    initializeUI();
    refreshMidiInputs();
}

function initializeUI() {
    renderPatternLibrary();
    renderPattern();
    updateStats();
    attachButtonHandlers();
}

function onStateChange(event) {
    const port = event.port;
    if (port.type !== "input") return;
    refreshMidiInputs();
}

function refreshMidiInputs() {
    if (!midiAccessObject) return;
    midiInputs = Array.from(midiAccessObject.inputs.values());
    if (midiInputs.length === 0) {
        status.textContent = "No MIDI devices found.";
        deviceList.textContent = "";
    } else {
        status.textContent = `Connected — ${midiInputs.length} MIDI device(s)`;
        deviceList.innerHTML = `<strong>Detected MIDI device(s):</strong><br>${midiInputs.map(input => input.name).join("<br>")}`;
        midiInputs.forEach((input) => {
            input.onmidimessage = handleMIDIMessage;
        });
    }
}


function handleMIDIMessage(event) {
    const data = Array.from(event.data);

    if (data.length === 0) {
        return;
    }

    const statusByte = data[0];

    // Ignore MIDI realtime messages such as clock (248) and active sensing (254).
    if (statusByte >= 0xf8) {
        return;
    }

    if (data.length < 2) {
        return;
    }

    const command = statusByte & 0xf0;
    const note = data[1];
    const velocity = data.length > 2 ? data[2] : 0;

    if (command === 0x90 && velocity > 0) {
        const playedName = midiNoteToName(note);
        updateNoteDisplay("Note On", note, velocity);
        evaluatePatternNote(playedName);
    } else if (command === 0x80 || (command === 0x90 && velocity === 0)) {
        updateNoteDisplay("Note Off", note, velocity);
    }
}

function updateNoteDisplay(type, note, velocity) {
    const noteDisplay = typeof note === "number" && Number.isFinite(note) ? midiNoteToName(note) : "-";
    const noteNumberDisplay = typeof note === "number" && Number.isFinite(note) ? note : "-";
    const velocityDisplay = typeof velocity === "number" && Number.isFinite(velocity) ? velocity : "-";

    noteName.textContent = `Note: ${noteDisplay}`;
    noteNumber.textContent = `MIDI number: ${noteNumberDisplay}`;
    noteVelocity.textContent = `Velocity: ${velocityDisplay}`;
    noteType.textContent = `Type: ${type}`;
}

function evaluatePatternNote(playedName) {
    const targetPattern = patterns[currentPatternIndex].notes;

    if (patternComplete) {
        return;
    }

    if (currentIndex >= targetPattern.length) {
        patternComplete = true;
        matchResult.textContent = "Good job! Pattern complete.";
        renderPattern();
        return;
    }

    const expectedName = targetPattern[currentIndex];
    totalAttempts += 1;

    if (playedName === expectedName) {
        correctCount += 1;
        currentIndex += 1;
        matchResult.textContent = `Correct — ${playedName}`;
    } else {
        matchResult.textContent = `Wrong. Expected ${expectedName}, played ${playedName}`;
    }

    if (currentIndex >= targetPattern.length) {
        patternComplete = true;
        matchResult.textContent = `Good job! Pattern complete. ${correctCount} / ${totalAttempts} correct.`;
    }

    renderPattern();
    updateStats();
}

function resetPattern() {
    currentIndex = 0;
    correctCount = 0;
    totalAttempts = 0;
    patternComplete = false;
    matchResult.textContent = "";
    renderPattern();
    updateStats();
}

function nextPattern() {
    currentPatternIndex = (currentPatternIndex + 1) % patterns.length;
    resetPattern();
    renderPatternLibrary();
}

function attachButtonHandlers() {
    restartButton.addEventListener("click", resetPattern);
    nextPatternButton.addEventListener("click", nextPattern);
}

function renderPatternLibrary() {
    patternList.innerHTML = patterns.map((pattern, index) => {
        const activeClass = index === currentPatternIndex ? "pattern-card active" : "pattern-card";
        return `
            <button class="${activeClass}" type="button" data-index="${index}">
                <span class="pattern-card-name">${pattern.name}</span>
                <span class="pattern-card-difficulty">${pattern.difficulty}</span>
                <code>${pattern.notes.join(" ")}</code>
            </button>
        `;
    }).join("");

    const cards = patternList.querySelectorAll(".pattern-card");
    cards.forEach((card) => {
        card.addEventListener("click", () => {
            selectPattern(Number(card.dataset.index));
        });
    });
}

function selectPattern(index) {
    if (index === currentPatternIndex) {
        resetPattern();
        return;
    }
    currentPatternIndex = index;
    resetPattern();
    renderPatternLibrary();
}

function renderPattern() {
    const targetPattern = patterns[currentPatternIndex].notes;

    patternName.textContent = `Pattern: ${patterns[currentPatternIndex].name} (${patterns[currentPatternIndex].difficulty})`;
    patternDisplay.innerHTML = targetPattern.map((note, index) => {
        const classes = ["pattern-note"];
        if (index === currentIndex && !patternComplete) {
            classes.push("current");
        }
        if (patternComplete) {
            classes.push("complete");
        }
        return `<span class="${classes.join(" ")}">${note}</span>`;
    }).join(" ");

    if (currentIndex < targetPattern.length) {
        patternProgress.textContent = `Expected note: ${targetPattern[currentIndex]}`;
    } else {
        patternProgress.textContent = "Pattern complete!";
    }
}

function updateStats() {
    stats.textContent = `Correct: ${correctCount} / ${totalAttempts}`;
}

function midiNoteToName(number) {
    if (typeof number !== "number" || !Number.isFinite(number)) {
        return "-";
    }

    const noteNames = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
    const octave = Math.floor(number / 12) - 1;
    const noteIndex = number % 12;
    const name = noteNames[noteIndex];
    return `${name}${octave}`;
}

function onMIDIFailure(error) {
    console.error("Could not access MIDI:", error);
    status.textContent = "Could not access MIDI devices.";
}