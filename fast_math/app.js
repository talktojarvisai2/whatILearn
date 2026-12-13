const DISPLAY_MS = 2000;
const GAP_MS = 400;
const MAX_TRIES = 3;
const NUMBER_COUNT = 3;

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

function randomNumber() {
    return Math.floor(Math.random() * 10) + 1;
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

async function showNumbers() {
    showingNumbers = true;
    startBtn.classList.add("hidden");
    inputSection.classList.add("hidden");
    againBtn.classList.add("hidden");
    feedbackDiv.textContent = "";

    for (let index = 0; index < numbers.length; index++) {
        statusDiv.textContent = `Number ${index + 1} of ${NUMBER_COUNT}`;
        numberDisplay.textContent = String(numbers[index]);
        await wait(DISPLAY_MS);
        numberDisplay.textContent = "";
        if (index < numbers.length - 1) {
            await wait(GAP_MS);
        }
    }

    showingNumbers = false;
    statusDiv.textContent = "What is the sum of the three numbers?";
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

    numbers = [randomNumber(), randomNumber(), randomNumber()];
    roundActive = true;
    triesLeft = MAX_TRIES;
    levelDisplay.textContent = "Level 1";
    resetRoundView();
    startBtn.classList.add("hidden");
    showNumbers();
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

resetRoundView();
statusDiv.textContent = "Watch three numbers, then add them.";
