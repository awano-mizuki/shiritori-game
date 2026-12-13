const dictionaryPromise = fetch(new URL("ai_words.txt", document.baseURI))
    .then(function (response) {
        if (!response.ok) {
            throw new Error("単語リストを読み込めませんでした。");
        }
        return response.text();
    })
    .then(function (text) {
        const localWords = text.split(/\r?\n/).map(function (word) {
            return toHiragana(word.trim());
        }).filter(Boolean);
        return window.sharedWordClient.loadWords().catch(function () {
            return [];
        }).then(function (sharedWords) {
            return new Set([...localWords, ...sharedWords]);
        });
    });
const savedSettings = sessionStorage.getItem("shiritoriGame");
let gameSettings = { players: ["プレイヤー1", "プレイヤー2"], mode: "通常" };

if (savedSettings) {
    try {
        gameSettings = JSON.parse(savedSettings);
    } catch (error) {
        sessionStorage.removeItem("shiritoriGame");
    }
}

const players = Array.isArray(gameSettings.players) && gameSettings.players.length >= 2
    ? gameSettings.players
    : ["プレイヤー1", "プレイヤー2"];
const isLimitMode = gameSettings.mode === "限界";
const aiPlayerNames = new Set(Array.isArray(gameSettings.aiPlayers) ? gameSettings.aiPlayers : []);
const aiDifficulty = gameSettings.aiDifficulty || "normal";
const form = document.getElementById("word_form");
const wordInput = document.getElementById("word_input");
const submitButton = form.querySelector("button[type='submit']");
const giveUpButton = document.getElementById("give_up_button");
const retryAiButton = document.getElementById("retry_ai_button");
const turnTitle = document.getElementById("turn-title");
const turnPrompt = document.getElementById("turn_prompt");
const turnCount = document.getElementById("turn_count");
const wordLimitText = document.getElementById("word_limit");
const gameMessage = document.getElementById("game_message");
const historyList = document.getElementById("word_history");
const wordCount = document.getElementById("word_count");
const resultCard = document.getElementById("result_card");
const resultTitle = document.getElementById("result_title");
const resultMessage = document.getElementById("result_message");
const gameCard = document.querySelector(".game-card");
const inputRow = document.querySelector(".input-row");

const inputHint = document.createElement("p");
inputHint.className = "input-hint";
inputHint.setAttribute("aria-live", "polite");
inputHint.innerHTML = "<span>入力文字数</span><strong>0文字</strong>";
inputRow.after(inputHint);
const inputCount = inputHint.querySelector("strong");

const words = ["しりとり"];
const usedWords = new Set(words.map(toHiragana));
const wordHistoryEntries = [];
let currentPlayerIndex = 0;
let requiredLetter = "り";
let currentWordLimit = 0;
let turnNumber = 1;
let aiRequestPending = false;

function updateInputCount() {
    const count = Array.from(wordInput.value).length;
    inputCount.textContent = isLimitMode && currentWordLimit
        ? `${count} / ${currentWordLimit}文字`
        : `${count}文字`;
}

function showError(message) {
    gameMessage.textContent = message;
    gameMessage.classList.remove("is-success", "is-thinking");
    gameCard.classList.remove("is-error");
    requestAnimationFrame(function () {
        gameCard.classList.add("is-error");
        window.setTimeout(function () { gameCard.classList.remove("is-error"); }, 320);
    });
}

wordInput.addEventListener("input", updateInputCount);

const vowelRows = [
    "あいうえお", "かきくけこ", "さしすせそ", "たちつてと", "なにぬねの",
    "はひふへほ", "まみむめも", "や-ゆ-よ", "らりるれろ", "わ---を",
    "がぎぐげご", "ざじずぜぞ", "だぢづでど", "ばびぶべぼ", "ぱぴぷぺぽ",
    "ぁぃぅぇぉ", "ゃ-ゅ-ょ"
];
const vowelByKana = {};
const smallToLargeKana = {
    "ぁ": "あ", "ぃ": "い", "ぅ": "う", "ぇ": "え", "ぉ": "お",
    "ゃ": "や", "ゅ": "ゆ", "ょ": "よ", "ゎ": "わ", "っ": "つ"
};
for (const row of vowelRows) {
    const kana = Array.from(row);
    for (let i = 0; i < kana.length; i += 1) {
        if (kana[i] !== "-") {
            vowelByKana[kana[i]] = "あいうえお"[i];
        }
    }
}
vowelByKana["ゔ"] = "う";
vowelByKana["っ"] = "つ";

function toHiragana(text) {
    return text.replace(/[ァ-ヶ]/g, function (character) {
        return String.fromCharCode(character.charCodeAt(0) - 0x60);
    });
}

function getNextLetter(word) {
    const characters = Array.from(toHiragana(word));
    let lastCharacter = characters[characters.length - 1];

    if (lastCharacter === "ー") {
        const previousCharacter = characters[characters.length - 2];
        lastCharacter = vowelByKana[previousCharacter] || previousCharacter;
    }

    return smallToLargeKana[lastCharacter] || lastCharacter;
}

function chooseWordLimit() {
    return Math.floor(Math.random() * 6) + 3;
}

function sleep(milliseconds) {
    return new Promise(function (resolve) {
        setTimeout(resolve, milliseconds);
    });
}

function getAvailableAiWords(letter, usedWordSet, wordLimit) {
    const normalizedLetter = toHiragana(letter);
    return Array.from(dictionaryWords).filter(function (word) {
        return Array.from(word)[0] === normalizedLetter
            && !usedWordSet.has(word)
            && !word.endsWith("ん")
            && (wordLimit === null || Array.from(word).length === wordLimit);
    });
}

let dictionaryWords = new Set();

async function chooseAiWord() {
    dictionaryWords = await dictionaryPromise;
    const usedWordSet = new Set(words.map(toHiragana));
    const candidates = getAvailableAiWords(
        requiredLetter,
        usedWordSet,
        isLimitMode ? currentWordLimit : null
    );
    if (candidates.length === 0) {
        return null;
    }

    const scoredCandidates = candidates.map(function (word) {
        const nextLetter = getNextLetter(word);
        const nextUsedWords = new Set(usedWordSet);
        nextUsedWords.add(word);
        return {
            word: word,
            replies: getAvailableAiWords(nextLetter, nextUsedWords, null).length
        };
    }).sort(function (first, second) {
        return first.replies - second.replies;
    });

    let selectionPool;
    if (aiDifficulty === "expert") {
        selectionPool = scoredCandidates.filter(function (item) {
            return item.replies === scoredCandidates[0].replies;
        });
    } else if (aiDifficulty === "easy") {
        selectionPool = candidates.map(function (word) {
            return { word: word, replies: 0 };
        });
    } else if (aiDifficulty === "hard") {
        const cutoffIndex = Math.floor((scoredCandidates.length - 1) * 0.25);
        const cutoff = scoredCandidates[cutoffIndex].replies;
        selectionPool = scoredCandidates.filter(function (item) {
            return item.replies <= cutoff;
        });
    } else {
        const cutoffIndex = Math.floor((scoredCandidates.length - 1) * 0.5);
        const cutoff = scoredCandidates[cutoffIndex].replies;
        selectionPool = scoredCandidates.filter(function (item) {
            return item.replies <= cutoff;
        });
    }
    return selectionPool[Math.floor(Math.random() * selectionPool.length)].word;
}

function updateTurn() {
    const playerName = document.createElement("span");
    playerName.className = "player-turn-name";
    playerName.textContent = players[currentPlayerIndex];
    turnTitle.replaceChildren(playerName, document.createTextNode("さんの番"));
    const letterChip = document.createElement("span");
    letterChip.className = "letter-chip";
    letterChip.textContent = requiredLetter;
    turnPrompt.replaceChildren(
        document.createTextNode("「"), letterChip,
        document.createTextNode("」から始まる言葉を入力してください。")
    );
    turnCount.textContent = `${turnNumber}ターン目`;
    gameMessage.textContent = "";
    gameMessage.classList.remove("is-success", "is-thinking");
    document.body.classList.toggle("is-ai-turn", aiPlayerNames.has(players[currentPlayerIndex]));

    if (isLimitMode) {
        currentWordLimit = chooseWordLimit();
        wordLimitText.textContent = `文字数制限: ${currentWordLimit}文字`;
        wordLimitText.hidden = false;
    } else {
        wordLimitText.hidden = true;
    }

    wordInput.value = "";
    updateInputCount();
    retryAiButton.hidden = true;

    if (aiPlayerNames.has(players[currentPlayerIndex])) {
        form.hidden = true;
        giveUpButton.disabled = true;
        gameMessage.textContent = "ローカルAIが考えています…";
        requestAiTurn();
    } else {
        form.hidden = false;
        giveUpButton.disabled = false;
        wordInput.focus();
    }
}

function addWordToHistory(word, playerName) {
    wordHistoryEntries.unshift({ word: word, playerName: playerName });

    historyList.replaceChildren();
    for (let i = 0; i < wordHistoryEntries.length; i += 1) {
        const item = document.createElement("li");
        if (i === 0) item.classList.add("is-latest");
        const wordText = document.createElement("strong");
        const playerText = document.createElement("span");

        wordText.textContent = wordHistoryEntries[i].word;
        playerText.textContent = wordHistoryEntries[i].playerName;
        item.append(wordText, playerText);
        historyList.append(item);
    }
    wordCount.textContent = `${wordHistoryEntries.length}語`;
}

function endGame(loserIndex, finalWord, gaveUp) {
    const winnerIndex = (loserIndex - 1 + players.length) % players.length;
    form.hidden = true;
    giveUpButton.hidden = true;
    retryAiButton.hidden = true;
    gameMessage.textContent = "";
    resultTitle.textContent = gaveUp ? "ギブアップ！" : "「ん」がついた！";
    resultMessage.textContent = gaveUp
        ? `${players[loserIndex]}さんがギブアップしました。${players[winnerIndex]}さんの勝ちです！`
        : `${players[loserIndex]}さんの負け。${players[winnerIndex]}さんの勝ちです！`;
    resultCard.hidden = false;

    if (finalWord) {
        turnPrompt.textContent = `最後の言葉は「${finalWord}」でした。`;
    }
}

function registerWord(word, playerIndex) {
    const normalizedWord = toHiragana(word);
    words.push(word);
    usedWords.add(normalizedWord);
    addWordToHistory(word, players[playerIndex]);

    if (Array.from(normalizedWord).at(-1) === "ん") {
        endGame(playerIndex, word, false);
        return;
    }

    requiredLetter = getNextLetter(word);
    currentPlayerIndex = (currentPlayerIndex + 1) % players.length;
    turnNumber += 1;
    updateTurn();
}

async function requestAiTurn() {
    if (aiRequestPending) {
        return;
    }

    aiRequestPending = true;
    retryAiButton.hidden = true;
    try {
        const aiWord = await chooseAiWord();
        if (!aiWord) {
            aiRequestPending = false;
            giveUpButton.disabled = false;
            endGame(currentPlayerIndex, null, true);
            return;
        }

        gameMessage.textContent = `ローカルAI: ${aiWord}`;
        gameMessage.classList.add("is-thinking");
        await sleep(600);
        aiRequestPending = false;
        giveUpButton.disabled = false;
        registerWord(aiWord, currentPlayerIndex);
    } catch (error) {
        aiRequestPending = false;
        giveUpButton.disabled = false;
        showError("単語リストを読み込めません。ページを再読み込みしてください。");
        retryAiButton.hidden = false;
    }
}

document.getElementById("mode_badge").textContent = isLimitMode ? "限界モード" : "通常モード";
addWordToHistory("しりとり", "スタート");
updateTurn();

giveUpButton.addEventListener("click", function () {
    endGame(currentPlayerIndex, null, true);
});

form.addEventListener("submit", async function (event) {
    event.preventDefault();
    const word = wordInput.value.trim();

    if (word === "") {
        showError("言葉を入力してください。");
        wordInput.focus();
        return;
    }

    if (isLimitMode && Array.from(word).length !== currentWordLimit) {
        showError(`それは文字数が違います。${currentWordLimit}文字で入力してください。`);
        wordInput.focus();
        wordInput.select();
        return;
    }

    const normalizedWord = toHiragana(word);
    if (Array.from(normalizedWord)[0] !== requiredLetter) {
        showError(`「${requiredLetter}」から始まっていません。もう一度入力してください。`);
        wordInput.focus();
        wordInput.select();
        return;
    }

    if (usedWords.has(normalizedWord)) {
        showError("その言葉はもう使われています。別の言葉にしてください。");
        wordInput.focus();
        wordInput.select();
        return;
    }

    wordInput.disabled = true;
    submitButton.disabled = true;
    giveUpButton.disabled = true;
    gameMessage.textContent = "単語リストで確認しています…";
    gameMessage.classList.remove("is-success");
    gameMessage.classList.add("is-thinking");

    let exists;
    try {
        dictionaryWords = await dictionaryPromise;
        exists = dictionaryWords.has(normalizedWord);
    } catch (error) {
        showError("単語リストを読み込めません。ページを再読み込みしてください。");
        wordInput.disabled = false;
        submitButton.disabled = false;
        giveUpButton.disabled = false;
        wordInput.focus();
        return;
    }

    wordInput.disabled = false;
    submitButton.disabled = false;
    giveUpButton.disabled = false;
    gameMessage.classList.remove("is-thinking");

    if (!exists) {
        showError("その言葉は辞書に見つかりませんでした。別の言葉を入力してください。");
        wordInput.focus();
        wordInput.select();
        return;
    }

    registerWord(word, currentPlayerIndex);
});

retryAiButton.addEventListener("click", requestAiTurn);

