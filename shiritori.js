const Setting = document.getElementById("set");
const Order = document.getElementById("order");
const plusPlayer = document.getElementById("plus_player")
const confirmPlayers = document.getElementById("confirm_players");
const startGame = document.getElementById("start_game_btn");
const playerMessage = document.getElementById("player_message");
const Dice = document.getElementById("dices");
const orderMethod = document.getElementById("serect");
const diceStartButton = document.getElementById("dice-start-btn");
const diceStartLabel = document.getElementById("dice-start");
const startModal = document.getElementById("start_modal");
const modalMessage = document.getElementById("modal_message");
const aiOpponentCheckbox = document.getElementById("ai_opponent");
const aiDifficultyLine = document.getElementById("ai_difficulty_line");
const secondPlayerInput = document.getElementById("second_player");
const secondPlayerLine = document.getElementById("second_player_line");
let nextPlayerNumber = 3;
let playerNames = [];
let playerRolls = [];

function getVisiblePlayerInputs() {
    return [...document.querySelectorAll("[data-player-input]")].filter(function (input) {
        return !input.closest("p").hidden;
    });
}

function updateSecondPlayerVisibility() {
    aiDifficultyLine.hidden = !aiOpponentCheckbox.checked;
    if (aiOpponentCheckbox.checked && secondPlayerInput.value.trim() === "") {
        secondPlayerLine.hidden = true;
    } else {
        secondPlayerLine.hidden = false;
    }
}

function showStartModal(message) {
    modalMessage.textContent = message;
    startModal.showModal();
}

function sleep(milliseconds) {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function validatePlayers() {
    const playerInputs = getVisiblePlayerInputs();
    const names = playerInputs.map((input) => input.value.trim());
    const emptyIndex = names.findIndex((name) => name === "");

    if (aiOpponentCheckbox.checked && names.length === 0) {
        playerMessage.textContent = "プレイヤーの名前を1人分入力してください。";
        document.getElementById("first_player").focus();
        return false;
    }

    if (!aiOpponentCheckbox.checked && names.length < 2) {
        playerMessage.textContent = "2人以上で遊ぶか、ローカルAIを選んでください。";
        return false;
    }

    if (emptyIndex !== -1) {
        playerMessage.textContent = "全員の名前を入力してください。";
        playerInputs[emptyIndex].focus();
        return false;
    }

    const duplicateIndex = names.findIndex((name, index) => names.indexOf(name) !== index);
    if (duplicateIndex !== -1) {
        playerMessage.textContent = "同じ名前は使えません。名前を入力し直してください。";
        playerInputs[duplicateIndex].focus();
        playerInputs[duplicateIndex].select();
        return false;
    }

    if (aiOpponentCheckbox.checked && names.includes("ローカルAI")) {
        playerMessage.textContent = "プレイヤー名に「ローカルAI」は使えません。";
        return false;
    }

    playerNames = names;
    playerMessage.textContent = `${playerNames.join("さんと")}さんですね。`;
    return true;
}

plusPlayer.addEventListener("click", () => {
    if (aiOpponentCheckbox.checked && secondPlayerLine.hidden) {
        secondPlayerLine.hidden = false;
        secondPlayerInput.focus();
        return;
    }

    const playerInputs = getVisiblePlayerInputs();
    const emptyIndex = playerInputs.findIndex((input) => input.value.trim() === "");

    if (emptyIndex !== -1) {
        playerMessage.textContent = "先に今ある名前欄をすべて入力してください。";
        playerInputs[emptyIndex].focus();
        return;
    }

    const playerLine = document.createElement("p");
    const playerLabel = document.createElement("label");
    const playerInput = document.createElement("input");

    playerLabel.textContent = `${nextPlayerNumber}人目の名前:`;
    playerInput.type = "text";
    playerInput.id = `player_${nextPlayerNumber}`;
    playerInput.setAttribute("data-player-input", "");
    playerLabel.htmlFor = playerInput.id;
    playerLine.append(playerLabel, playerInput);
    plusPlayer.before(playerLine);

    nextPlayerNumber += 1;
    playerMessage.textContent = "";
    playerInput.focus();
});

aiOpponentCheckbox.addEventListener("change", updateSecondPlayerVisibility);
updateSecondPlayerVisibility();

confirmPlayers.addEventListener("click", () => {
    validatePlayers();
});

startGame.addEventListener("click", () => {
    if (!validatePlayers()) {
        return;
    }
    Setting.setAttribute("hidden", "");
    Order.removeAttribute("hidden");
});

orderMethod.addEventListener("change", () => {
    diceStartLabel.textContent = "スタート！";
    document.getElementById("dice-results").replaceChildren();
    if (orderMethod.value === "サイコロで決める！") {
        Dice.removeAttribute("hidden");
    } else {
        Dice.setAttribute("hidden", "");
    }
});

diceStartButton.addEventListener("click", async () => {
    if (!validatePlayers()) {
        return;
    }

    diceStartButton.disabled = true;
    const diceResults = document.getElementById("dice-results");
    diceResults.replaceChildren();
    const rollSummary = [];
    playerRolls = [];

    const participants = aiOpponentCheckbox.checked
        ? [...playerNames, "ローカルAI"]
        : playerNames;

    for (let i = 0; i < participants.length; i += 1) {
        const result = Math.floor(Math.random() * 6) + 1;
        const playerRoll = {
            name: participants[i],
            result: result
        };
        playerRolls.push(playerRoll);

        const playerResult = document.createElement("p");
        const die = document.createElement("span");

        playerResult.append(`${playerRoll.name}さん: `);
        die.className = "die";
        die.textContent = playerRoll.result;
        playerResult.append(die);
        diceResults.append(playerResult);
        rollSummary.push(`${playerRoll.name}さんは${playerRoll.result}`);
        if (i < participants.length - 1) {
            await sleep(1000);
        }
    }

    diceStartButton.disabled = false;
    diceStartLabel.textContent = "もう一度振る";

    playerRolls.sort(function (a, b) {
        return b.result - a.result;
    });

    diceResults.replaceChildren();
    for (let i = 0; i < playerRolls.length; i += 1) {
        const playerResult = document.createElement("p");
        const die = document.createElement("span");

        playerResult.append(`${playerRolls[i].name}さん: `);
        die.className = "die";
        die.textContent = playerRolls[i].result;
        playerResult.append(die);
        diceResults.append(playerResult);
        rollSummary[i] = `${playerRolls[i].name}さんは${playerRolls[i].result}`;
    }

    showStartModal(`${rollSummary.join("、")}でした。しりとりを始めますか？`);
    
});

document.getElementById("start_shiritori").addEventListener("click", () => {
    if (orderMethod.value === "そのままでいい") {
        showStartModal("順番はそのままで、しりとりを始めますか？");
    }
});

document.getElementById("modal_close").addEventListener("click", () => {
    startModal.close();
});

document.getElementById("modal_confirm").addEventListener("click", () => {
    if (orderMethod.value === "サイコロで決める！" && playerRolls.length === 0) {
        startModal.close();
        playerMessage.textContent = "先にサイコロを振ってください。";
        return;
    }

    const players = orderMethod.value === "サイコロで決める！"
        ? playerRolls.map(function (playerRoll) { return playerRoll.name; })
        : (aiOpponentCheckbox.checked ? [...playerNames, "ローカルAI"] : playerNames);
    const gameSettings = {
        players: players,
        mode: document.getElementById("game_mode").value,
        aiPlayers: aiOpponentCheckbox.checked ? ["ローカルAI"] : [],
        aiDifficulty: document.getElementById("ai_difficulty").value
    };

    sessionStorage.setItem("shiritoriGame", JSON.stringify(gameSettings));
    window.location.href = "game.html";
});


