const questions = [
    {
        prompt: "A teacher puts 6 pencils in each of 4 cups. How many pencils are in the cups altogether?",
        choices: ["10", "18", "24", "28"]
    },
    {
        prompt: "A library has 345 books on a shelf. Students borrow 128 of the books. How many books are left on the shelf?",
        choices: ["207", "217", "227", "237"]
    },
    {
        prompt: "Noah cuts a ribbon into 8 equal pieces. He uses 3 pieces. What fraction of the ribbon does he use?",
        choices: ["1/8", "3/5", "5/8", "3/8"]
    },
    {
        prompt: "A class starts reading at 9:35 a.m. and stops at 10:05 a.m. How many minutes does the class spend reading?",
        choices: ["20 minutes", "25 minutes", "30 minutes", "35 minutes"]
    },
    {
        prompt: "A student draws a rectangle on a sheet of paper. He labels two of the sides 1 unit and the other two sides 2 units. What is the area of the rectangle?",
        choices: ["2 square units", "4 units", "4 square units", "6 units"]
    },
    {
        prompt: "Maya shares 42 stickers equally among 7 friends. How many stickers does each friend get?",
        choices: ["5", "6", "7", "8"]
    },
    {
        prompt: "Which number is 583 rounded to the nearest ten?",
        choices: ["500", "570", "580", "590"]
    },
    {
        prompt: "A rectangular garden is 8 feet long and 5 feet wide. How many feet of fencing are needed to go all the way around the garden?",
        choices: ["13 feet", "18 feet", "26 feet", "40 feet"]
    }
];

const answers = new Array(questions.length);
let current = 0;
const previous = document.getElementById("previous");
const next = document.getElementById("next");
const choices = document.getElementById("choices");
const summary = document.getElementById("summary");

function showQuestion(index) {
    current = index;
    const question = questions[index];
    document.getElementById("number").textContent = `Question ${index + 1}`;
    document.getElementById("prompt").textContent = question.prompt;
    previous.disabled = index === 0;
    next.disabled = index === questions.length - 1;

    choices.replaceChildren();
    question.choices.forEach((text, i) => {
        const letter = "ABCD"[i];
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = "radio";
        input.name = "answer";
        input.value = letter;
        input.checked = answers[index] === letter;
        input.onchange = () => {
            answers[index] = letter;
        };
        const badge = document.createElement("span");
        badge.textContent = letter;
        label.append(input, badge, text);
        choices.append(label);
    });
}

previous.onclick = () => showQuestion(current - 1);
next.onclick = () => showQuestion(current + 1);
document.getElementById("directions").onclick = () => {
    document.getElementById("instructions").showModal();
};
document.getElementById("review").onclick = () => {
    const list = document.getElementById("questions");
    list.replaceChildren();
    questions.forEach((question, index) => {
        const button = document.createElement("button");
        button.textContent = `Question ${index + 1} — ${answers[index] ?? "Unanswered"}`;
        button.onclick = () => {
            summary.close();
            showQuestion(index);
        };
        list.append(button);
    });
    summary.showModal();
};

showQuestion(0);
