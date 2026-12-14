const DISPLAY_MS = 2000;
const GAP_MS = 400;
const MAX_TRIES = 3;
const LEVELS = {
    1: { count: 3, min: 1, max: 10 },
    2: { count: 4, min: 1, max: 9 },
    3: { count: 4, min: 0, max: 25 },
    4: { count: 4, min: -10, max: 20, requirePositiveSum: true }
};

const levelSelect = document.getElementById("level-select");
const levelDisplay = document.getElementById("level-display");
const statusDiv = document.getElementById("status");
const numberDisplay = document.getElementById("number-display");
const triesLeftDiv = document.getElementById("tries-left");
const feedbackDiv = document.getElementById("feedback");
const inputSection = document.getElementById("input-section");
const answerInput = document.getElementById("answer-input");
const submitBtn = document.getElementById("submit-btn");
const startBtn = document.getElementById("start-btn");
const againBtn = document.getElementById("again-btn");
const sidebar = document.getElementById("sidebar");
const openSidebarBtn = document.getElementById("open-sidebar");
const closeSidebarBtn = document.getElementById("close-sidebar");

let numbers = [];
let triesLeft = MAX_TRIES;
let roundActive = false;
let showingNumbers = false;

function selectLevel() {
    const level = levelSelect.value;
    numbers = [];
    roundActive = false;
    showingNumbers = false;
    resetRoundView();
    levelDisplay.textContent = `Level ${level}`;
    statusDiv.textContent = `Watch ${LEVELS[level].count} numbers, then add them.`;
}

function wait(ms) {
    return new Promise((resolve) => {
        setTimeout(resolve, ms);
    });
}

function expectedSum() {
    return numbers.reduce((total, value) => total + value, 0);
}

function resetRoundView() {
    feedbackDiv.textContent = "";
    feedbackDiv.style.color = "#2d3436";
    numberDisplay.textContent = "";
    triesLeftDiv.textContent = "";
    answerInput.value = "";
    inputSection.classList.add("hidden");
    againBtn.classList.add("hidden");
    startBtn.classList.remove("hidden");
    startBtn.disabled = false;
}

async function showNumbers(roundNumbers) {
    showingNumbers = true;
    startBtn.classList.add("hidden");
    inputSection.classList.add("hidden");
    againBtn.classList.add("hidden");
    feedbackDiv.textContent = "";

    for (let index = 0; index < roundNumbers.length; index++) {
        if (roundNumbers !== numbers) return;
        statusDiv.textContent = `Number ${index + 1} of ${roundNumbers.length}`;
        numberDisplay.textContent = String(roundNumbers[index]);
        await wait(DISPLAY_MS);
        if (roundNumbers !== numbers) return;
        numberDisplay.textContent = "";
        if (index < roundNumbers.length - 1) {
            await wait(GAP_MS);
        }
    }

    showingNumbers = false;
    statusDiv.textContent = `What is the sum of the ${roundNumbers.length} numbers?`;
    triesLeft = MAX_TRIES;
    triesLeftDiv.textContent = `Tries left: ${triesLeft}`;
    inputSection.classList.remove("hidden");
    answerInput.disabled = false;
    submitBtn.disabled = false;
    answerInput.focus();
}

function startRound() {
    if (showingNumbers) {
        return;
    }

    const { count, min, max, requirePositiveSum } = LEVELS[levelSelect.value];
    do {
        numbers = Array.from({ length: count }, () => min + Math.floor(Math.random() * (max - min + 1)));
    } while (requirePositiveSum && expectedSum() <= 0);
    roundActive = true;
    triesLeft = MAX_TRIES;
    resetRoundView();
    showNumbers(numbers);
}

function finishRound(message, color) {
    roundActive = false;
    feedbackDiv.textContent = message;
    feedbackDiv.style.color = color;
    answerInput.disabled = true;
    submitBtn.disabled = true;
    againBtn.classList.remove("hidden");
}

function checkAnswer() {
    if (!roundActive || showingNumbers) {
        return;
    }

    const raw = answerInput.value.trim();
    const userAnswer = Number(raw);
    if (raw === "" || !Number.isFinite(userAnswer)) {
        feedbackDiv.textContent = "Please enter a number.";
        feedbackDiv.style.color = "#e17055";
        return;
    }

    if (userAnswer === expectedSum()) {
        finishRound("Correct!", "#00b894");
        return;
    }

    triesLeft -= 1;
    triesLeftDiv.textContent = `Tries left: ${triesLeft}`;

    if (triesLeft === 0) {
        finishRound(
            `Not correct. The numbers were ${numbers.join(" + ")} = ${expectedSum()}.`,
            "#d63031"
        );
        return;
    }

    feedbackDiv.textContent = "Not correct. Try again.";
    feedbackDiv.style.color = "#e17055";
    answerInput.value = "";
    answerInput.focus();
}

startBtn.onclick = startRound;
againBtn.onclick = startRound;
submitBtn.onclick = checkAnswer;
answerInput.onkeydown = (event) => {
    if (event.key === "Enter") {
        checkAnswer();
    }
};

openSidebarBtn.onclick = () => {
    sidebar.classList.add("open");
    sidebar.classList.remove("closed");
};

closeSidebarBtn.onclick = () => {
    sidebar.classList.remove("open");
    sidebar.classList.add("closed");
};

levelSelect.onchange = selectLevel;
selectLevel();
