const el = id => document.getElementById(id);
const form = document.querySelector("form");
let socket, name, offset, question, selected, frame, finished;
const now = () => performance.now() + offset;
const send = data => socket.send(JSON.stringify(data));

const levelSelect = el("level");
function describeLevel() {
    el("level-description").textContent = levelSelect.selectedOptions[0].dataset.description;
}
levelSelect.addEventListener("change", describeLevel);
describeLevel();

function showInvite(code) {
    const link = new URL(location.href);
    link.search = link.hash = "";
    link.searchParams.set("room", code);
    if (el("invite-url").value === link.href) return;
    el("invite-url").value = link.href;
    el("invite-url").hidden = true;
    el("invite-status").textContent = "";
    el("share").hidden = !navigator.share;
    el("scan").hidden = true;
    if (typeof qrcode === "function") {
        const qr = qrcode(0, "M");
        qr.addData(link.href);
        qr.make();
        el("qr").src = qr.createDataURL(6);
        el("scan").hidden = false;
    }
}

el("copy").onclick = async () => {
    const field = el("invite-url");
    try {
        await navigator.clipboard.writeText(field.value);
        el("invite-status").textContent = "Link copied!";
    } catch {
        field.hidden = false;
        field.select();
        el("invite-status").textContent = "Copy the selected link to share it.";
    }
};

el("share").onclick = async () => {
    try {
        await navigator.share({
            title: "Zing · What I Learn",
            text: "Tap to join my Zing game! Room " + el("room").textContent,
            url: el("invite-url").value
        });
    } catch (error) {
        if (error.name !== "AbortError") el("invite-status").textContent = "Try Copy link instead.";
    }
};

function show(id) {
    cancelAnimationFrame(frame);
    for (const panel of document.querySelectorAll("section")) panel.hidden = panel.id !== id;
    el("leave").hidden = id === "setup" || id === "results";
}

function list(id, rows) {
    el(id).replaceChildren(...rows.map(text => {
        const item = document.createElement("li");
        item.textContent = text;
        return item;
    }));
}

// Keep each player's color as the rankings change.
const colors = ["#7944ed", "#079c91", "#ee5276", "#2774e8", "#ed8510", "#ae3aac"];
const playerColors = new Map();

function showScores(standings, winners) {
    el("scores").replaceChildren(...standings.map((player, index) => {
        const row = el("score-row").content.firstElementChild.cloneNode(true);
        const leader = index < winners.length;
        row.classList.toggle("leader", leader);
        row.querySelector(".player").textContent = player.name + (player.name === name ? " (you)" : "");
        const badge = row.querySelector(".badge");
        badge.hidden = !leader;
        badge.textContent = winners.length > 1 ? "🏆 Tied" : finished ? "🏆 Winner" : "🏆 Leading";
        row.querySelector(".time").textContent = (player.ms / 1000).toFixed(3) + "s";
        const fill = row.querySelector(".score-fill");
        fill.style.width = (100 * player.score / 7) + "%";
        fill.style.backgroundColor = playerColors.get(player.name) || colors[index % colors.length];
        row.querySelector(".points").textContent = player.score + " correct";
        return row;
    }));
}

function fail(reason) {
    show("setup");
    form.hidden = false;
    el("title").textContent = "Race to the answer";
    el("error").textContent = reason;
    for (const button of form.querySelectorAll("button")) button.disabled = false;
    if (socket) {
        socket.onclose = null;
        socket.close();
    }
}

form.onkeydown = event => {
    if (event.key === "Enter" && (event.target === el("code") ||
        (event.target === el("name") && el("code").value.trim()))) {
        event.preventDefault();
        form.requestSubmit(el("join"));
    }
};

form.onsubmit = event => {
    event.preventDefault();
    name = el("name").value.trim();
    const type = event.submitter.value;
    const code = el("code").value.trim().toUpperCase();
    if (!name) return fail("Enter your name.");
    if (type === "join" && !/^[A-Z0-9]{6}$/.test(code)) return fail("Enter a six-character room code.");
    const configured = document.querySelector('meta[name="zing-server"]').content.trim();
    if (!configured && location.hostname.endsWith(".github.io")) {
        return fail("Multiplayer hasn’t been set up on this site yet. You can still play solo in Fast Math.");
    }
    if (!configured && !location.host) return fail("Open Zing from the game server to play online.");
    const unavailable = "Couldn’t connect to the game server. It may be starting up. Try again in a minute.";
    const endpoint = location.protocol === "http:" && location.host
        ? "ws://" + location.host + "/zing"
        : configured || "wss://" + location.host + "/zing";
    if (configured && !configured.startsWith("wss://")) {
        return fail("The multiplayer server address must start with wss://.");
    }
    for (const button of form.querySelectorAll("button")) button.disabled = true;
    el("error").textContent = "Connecting…";
    try {
        socket = new WebSocket(endpoint);
    } catch {
        return fail("Invalid multiplayer server address. Check the zing-server setting.");
    }
    socket.onclose = () => {
        if (finished) endRematch("Connection lost. This room has closed.");
        else fail(unavailable);
    };

    // Estimate the server clock from the least delayed of five round trips.
    let sent, samples = 0, best = Infinity;
    function ping() {
        sent = performance.now();
        send({type: "ping"});
    }
    socket.onopen = ping;
    socket.onmessage = event => {
        const data = JSON.parse(event.data);
        if (data.type !== "pong") return receive(data);
        const elapsed = performance.now() - sent;
        if (elapsed < best) {
            best = elapsed;
            offset = data.time - sent - elapsed / 2;
        }
        if (++samples < 5) ping();
        else send({type, name, code, level: Number(el("level").value)});
    };
};

el("start").onclick = () => send({type: "start"});

el("again").onclick = () => send({type: "invite"});
el("accept").onclick = () => send({type: "ready"});

function endRematch(message) {
    el("again").hidden = el("accept").hidden = true;
    el("rematch-status").textContent = message;
    el("decline").textContent = "New game";
    socket.onclose = null;
    socket.close();
}

function receive(data) {
    switch (data.type) {
        case "aborted":
        case "error":
            return fail(data.reason);
        case "lobby": {
            show("lobby");
            const host = data.names[0] === name;
            playerColors.clear();
            data.names.forEach((player, i) => playerColors.set(player, colors[i % colors.length]));
            el("room").textContent = data.code;
            el("invite").hidden = !host;
            if (host) showInvite(data.code);
            const level = levelSelect.querySelector(`option[value="${data.level}"]`);
            el("room-level").textContent = level.textContent;
            el("room-description").textContent = level.dataset.description;
            el("players").textContent = "Players (" + data.names.length + ")";
            list("roster", data.names.map((n, i) => n + (i ? "" : " · Host") + (n === name ? " (you)" : "")));
            el("start").hidden = !host;
            el("start").disabled = data.names.length < 2;
            el("waiting").textContent = !host ? "Waiting for the host to start…" :
                data.names.length < 2 ? "Waiting for another player…" : "Start when everyone is here.";
            break;
        }
        case "question":
            finished = false;
            show("game");
            question = {...data, numbers: []};
            selected = null;
            el("progress").textContent = "Question " + data.index + " / 7";
            el("locked").textContent = "";
            el("answers").replaceChildren();
            render();
            break;
        case "number":
            question.numbers[data.position] = data.value;
            break;
        case "choices":
            question.factors = data.factors;
            data.values.forEach((value, index) => {
                const button = document.createElement("button");
                button.textContent = value;
                button.onclick = () => {
                    if (selected !== null || now() >= question.deadline) return;
                    selected = index;
                    send({type: "answer", index: question.index, choice: index});
                    button.classList.add("selected");
                    for (const other of el("answers").children) other.disabled = true;
                    el("locked").textContent = "Answer locked. Waiting for the other players…";
                };
                el("answers").append(button);
            });
            break;
        case "review":
        case "finish": {
            show("results");
            finished = data.type === "finish";
            const first = data.standings[0];
            const winners = data.standings.filter(p => p.score === first.score && p.ms === first.ms);
            const title = winners.length > 1 ? "It’s a tie!" : first.name + " wins!";
            el("outcome").textContent = finished ? title :
                selected === null ? "Time’s up!" : selected === data.correct ? "Correct!" : "Incorrect";
            el("summary").textContent = finished ? "Final standings · 7 questions" :
                question.multiply ? question.factors.join(" × ") + " = " + data.total : "The sum was " + data.total;
            showScores(data.standings, winners);
            el("rematch").hidden = !finished;
            if (finished) {
                el("again").hidden = false;
                el("accept").hidden = true;
                el("rematch-status").textContent = "";
            }
            break;
        }
        case "alone":
            return endRematch("Everyone else has left.");
        case "rematch": {
            const ready = data.ready.includes(name);
            el("again").hidden = true;
            el("accept").hidden = ready;
            el("accept").textContent = data.inviter && data.inviter !== name
                ? data.inviter + " wants a rematch - Lets go" : "Lets go";
            const status = el("rematch-status");
            const count = data.ready.length + " of " + data.count + " ready.";
            if (ready) {
                const progress = document.createElement("strong");
                progress.textContent = count;
                status.replaceChildren("Waiting for others… ", progress);
            } else {
                status.textContent = "Play another match? " + count;
            }
            break;
        }
    }
}

// Derive every frame from the shared timeline so delayed callbacks never shift later numbers.
function render() {
    const {start, deadline, display, gap, count, numbers, multiply} = question;
    const elapsed = now() - start;
    const remaining = Math.min(deadline - start, Math.max(0, deadline - start - elapsed));
    const position = Math.floor(elapsed / (display + gap));
    const answerDelay = multiply ? 0 : count * (display + gap) - gap;
    const choosing = elapsed >= answerDelay && remaining > 0;
    el("clock").textContent = Math.ceil(remaining / 1000) + "s";
    el("bar").style.width = 100 * remaining / (deadline - start) + "%";
    el("answers").hidden = !choosing;
    el("number").hidden = choosing;
    el("number").classList.toggle("countdown", elapsed < 0);
    let prompt, value = "";
    if (!remaining) {
        prompt = "Time’s up!";
        el("locked").textContent = "";
    } else if (elapsed < 0) {
        if (question.rematch) {
            prompt = "rematch begins in";
            value = Math.ceil(-elapsed / 1000);
        } else {
            prompt = multiply ? "Multiply the numbers" : "Add the numbers that follow";
            value = elapsed < -1000 ? "Ready" : "Go!";
        }
    } else if (choosing) {
        prompt = multiply ? (question.factors ? question.factors.join(" × ") + " = ?" : "…") : "What’s the sum?";
    } else {
        prompt = "Number " + (position + 1) + " of " + count;
        if (elapsed % (display + gap) < display) value = numbers[position] ?? "";
    }
    if (el("prompt").textContent !== prompt) el("prompt").textContent = prompt;
    if (el("number").textContent !== String(value)) el("number").textContent = value;
    if (remaining) frame = requestAnimationFrame(render);
}


// Join only after all form and socket handlers are ready.
const params = new URLSearchParams(location.search);
const invitedRoom = params.get("room");
if (params.has("preview")) {
    form.onsubmit = event => event.preventDefault();
    const script = document.createElement("script");
    script.src = "zing-preview.js";
    document.body.append(script);
} else if (/^[a-z0-9]{6}$/i.test(invitedRoom || "")) {
    el("code").value = invitedRoom.toUpperCase();
    el("name").value = "Guest " + (10000 + Math.floor(Math.random() * 90000));
    el("title").textContent = "Joining room " + el("code").value;
    form.hidden = true;
    form.requestSubmit(el("join"));
}
