// Render one frozen screen through the same handlers as a live game.
(() => {
    name = "Ada";
    offset = 0;
    socket = {send() {}, close() {}};
    const names = [name, "Ben", "Maya"];
    const standings = names.map((name, i) => ({name, score: 6 - 2 * i, ms: 7210 + i * 630}));

    function lobby(players) {
        receive({type: "lobby", code: "DEMO23", level: 5, names: players});
    }

    function game(elapsed, multiply = false, rematch = false) {
        const start = now() - elapsed;
        receive({type: "question", index: 6, start, deadline: start + 12000,
            display: 1700, gap: 400, count: 3, multiply, rematch});
        cancelAnimationFrame(frame);
        [3, 8, 5].forEach((value, position) => receive({type: "number", position, value}));
        receive(multiply
            ? {type: "choices", factors: [14, 6], values: [82, 84, 88, 79]}
            : {type: "choices", values: [14, 16, 18, 12]});
        render();
        cancelAnimationFrame(frame);
    }

    function review(choice, multiply = false) {
        game(8000, multiply);
        selected = choice;
        receive({type: "review", correct: 1, total: multiply ? 84 : 16, standings});
    }

    function finish(tie = false) {
        if (tie) Object.assign(standings[1], {score: standings[0].score, ms: standings[0].ms});
        receive({type: "finish", standings});
    }

    const screens = {
        "Setup": () => show("setup"),
        "Joining": () => {
            form.hidden = true;
            el("title").textContent = "Joining room DEMO23";
            el("error").textContent = "Connecting…";
        },
        "Error": () => fail("Check the code. The room may have started or closed."),
        "Host waiting": () => lobby([name]),
        "Host ready": () => lobby(names),
        "Guest lobby": () => lobby(["Ben", name, "Maya"]),
        "Ready": () => game(-1500),
        "Go": () => game(-500),
        "Number flash": () => game(2500),
        "Addition": () => game(8000),
        "Multiplication": () => game(3000, true),
        "Answer locked": () => {
            game(8000);
            el("answers").children[1].click();
        },
        "Correct": () => review(1),
        "Incorrect": () => review(0),
        "Multiplication review": () => review(1, true),
        "Time up": () => review(null),
        "Winner": () => finish(),
        "Tie": () => finish(true),
        "Rematch invite": () => {
            finish();
            receive({type: "rematch", inviter: "Ben", ready: [], count: 3});
        },
        "Rematch waiting": () => {
            finish();
            receive({type: "rematch", inviter: "Ben", ready: [name], count: 3});
        },
        "Rematch countdown": () => game(-2500, false, true),
        "Everyone left": () => {
            finish();
            receive({type: "alone"});
        },
        "Connection lost": () => {
            finish();
            endRematch("Connection lost. This room has closed.");
        }
    };

    const toolbar = document.createElement("nav");
    toolbar.innerHTML = '<label>Preview <select id="screen"></select></label><a href="zing.html">Exit</a>';
    toolbar.style.cssText = "position:fixed;inset:0 0 auto;display:flex;justify-content:center;align-items:center;gap:12px;padding:8px;background:white;border-bottom:1px solid #ddd8ee";
    document.body.style.paddingTop = "80px";
    document.body.prepend(toolbar);
    const picker = el("screen");
    picker.style.cssText = "display:inline-block;width:auto;padding:6px;font-size:15px";
    for (const label of Object.keys(screens)) picker.add(new Option(label, label));
    const screen = params.get("preview");
    picker.value = Object.hasOwn(screens, screen) ? screen : "Setup";
    picker.onchange = () => location.search = "?preview=" + encodeURIComponent(picker.value);
    screens[picker.value]();
    document.querySelector("main").inert = true;
})();
