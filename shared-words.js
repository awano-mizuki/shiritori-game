// Set this to the Project ID shown in Firebase project settings.
const FIRESTORE_PROJECT_ID = "shiritori-game-e90cd";
const FIRESTORE_COLLECTION_URL = FIRESTORE_PROJECT_ID === "YOUR_FIREBASE_PROJECT_ID"
    ? null
    : `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/(default)/documents/sharedWords`;

function normalizeSharedWord(word) {
    return word.replace(/[ァ-ヶ]/g, function (character) {
        return String.fromCharCode(character.charCodeAt(0) - 0x60);
    }).trim();
}

async function loadSharedWords() {
    if (!FIRESTORE_COLLECTION_URL) {
        return [];
    }

    const words = [];
    let pageToken = "";
    do {
        const pageUrl = new URL(FIRESTORE_COLLECTION_URL);
        pageUrl.searchParams.set("pageSize", "1000");
        if (pageToken) {
            pageUrl.searchParams.set("pageToken", pageToken);
        }
        const response = await fetch(pageUrl);
        if (!response.ok) {
            throw new Error("共有単語を読み込めませんでした。");
        }
        const data = await response.json();
        for (const document of data.documents || []) {
            const word = document.fields?.word?.stringValue;
            if (typeof word === "string") {
                words.push(word);
            }
        }
        pageToken = data.nextPageToken || "";
    } while (pageToken);
    return words;
}

async function addSharedWord(inputWord) {
    if (!FIRESTORE_COLLECTION_URL) {
        throw new Error("共有機能の設定がまだ終わっていません。");
    }
    const word = normalizeSharedWord(inputWord);
    if (!/^[ぁ-ゖー]{1,30}$/.test(word)) {
        throw new Error("ひらがなで1〜30文字の言葉を入力してください。");
    }

    const response = await fetch(
        `${FIRESTORE_COLLECTION_URL}?documentId=${encodeURIComponent(word)}`,
        {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ fields: { word: { stringValue: word } } })
        }
    );
    if (response.status === 409) {
        throw new Error("その言葉はすでに共有リストにあります。");
    }
    if (!response.ok) {
        throw new Error("追加できませんでした。Firebaseの設定を確認してください。");
    }
    return word;
}

window.sharedWordClient = {
    loadWords: loadSharedWords,
    addWord: addSharedWord
};

const addWordForm = document.getElementById("shared_word_form");
if (addWordForm) {
    const addWordModal = document.getElementById("shared_word_modal");
    const openModalButton = document.getElementById("open_shared_word_modal");
    const closeModalButton = document.getElementById("close_shared_word_modal");
    const wordInput = document.getElementById("shared_word_input");
    const status = document.getElementById("shared_word_status");
    const submitButton = addWordForm.querySelector("button[type='submit']");
    const wordInfoSheet = document.getElementById("word_info_sheet");
    const wordInfoTitle = document.getElementById("word_info_title");
    const wordInfoKicker = document.getElementById("word_info_kicker");
    const wordRulesPanel = document.getElementById("word_rules_panel");
    const wordListPanel = document.getElementById("word_list_panel");
    const wordListSearch = document.getElementById("word_list_search");
    const wordListStatus = document.getElementById("word_list_status");
    const wordListResults = document.getElementById("word_list_results");
    const loadMoreWordsButton = document.getElementById("load_more_words");
    let wordCatalogPromise = null;
    let wordCatalog = [];
    let filteredWordCatalog = [];
    let shownWordCount = 0;
    const wordsPerPage = 100;

    async function loadWordCatalog() {
        if (!wordCatalogPromise) {
            wordCatalogPromise = (async function () {
                const localResponse = await fetch(new URL("ai_words.txt", document.baseURI));
                if (!localResponse.ok) {
                    throw new Error("同梱の単語リストを読み込めませんでした。");
                }
                const localText = await localResponse.text();
                const localWords = localText.split(/\r?\n/)
                    .map(function (word) { return normalizeSharedWord(word); })
                    .filter(Boolean);

                let sharedWords = [];
                let sharedUnavailable = false;
                try {
                    sharedWords = await loadSharedWords();
                } catch (error) {
                    sharedUnavailable = true;
                }

                const words = Array.from(new Set([...localWords, ...sharedWords]))
                    .sort(function (first, second) { return first.localeCompare(second, "ja"); });
                return { words: words, sharedUnavailable: sharedUnavailable };
            })();
        }
        return wordCatalogPromise;
    }

    function renderWordList(reset) {
        const query = normalizeSharedWord(wordListSearch.value);
        if (reset) {
            filteredWordCatalog = query
                ? wordCatalog.filter(function (word) { return word.includes(query); })
                : wordCatalog;
            shownWordCount = 0;
            wordListResults.replaceChildren();
        }

        const nextWords = filteredWordCatalog.slice(shownWordCount, shownWordCount + wordsPerPage);
        const fragment = document.createDocumentFragment();
        for (const word of nextWords) {
            const item = document.createElement("li");
            item.textContent = word;
            fragment.append(item);
        }
        wordListResults.append(fragment);
        shownWordCount += nextWords.length;
        loadMoreWordsButton.hidden = shownWordCount >= filteredWordCatalog.length;
    }

    async function openWordList() {
        wordListStatus.textContent = "単語一覧を読み込んでいます…";
        wordListResults.replaceChildren();
        loadMoreWordsButton.hidden = true;
        try {
            const result = await loadWordCatalog();
            wordCatalog = result.words;
            wordListSearch.value = "";
            renderWordList(true);
            wordListStatus.textContent = result.sharedUnavailable
                ? `同梱の単語 ${wordCatalog.length.toLocaleString("ja-JP")}語を表示中（共有単語は読み込めませんでした）`
                : `同梱分と共有分を合わせて ${wordCatalog.length.toLocaleString("ja-JP")}語`;
        } catch (error) {
            wordListStatus.textContent = error.message;
        }
    }

    function openInfoSheet(panel, title, kicker, trigger) {
        wordRulesPanel.hidden = panel !== "rules";
        wordListPanel.hidden = panel !== "list";
        wordInfoTitle.textContent = title;
        wordInfoKicker.textContent = kicker;
        wordInfoSheet.showModal();
        if (panel === "list") {
            openWordList();
            wordListSearch.focus();
        } else {
            document.getElementById("close_word_info_sheet").focus();
        }
        wordInfoSheet.dataset.returnFocus = trigger.id;
    }

    document.getElementById("open_word_rules").addEventListener("click", function (event) {
        openInfoSheet("rules", "追加ルール", "HOW TO CONTRIBUTE", event.currentTarget);
    });
    document.getElementById("open_word_list").addEventListener("click", function (event) {
        openInfoSheet("list", "収録単語一覧", "WORD CATALOG", event.currentTarget);
    });
    document.getElementById("close_word_info_sheet").addEventListener("click", function () {
        wordInfoSheet.close();
    });
    wordInfoSheet.addEventListener("click", function (event) {
        if (event.target === wordInfoSheet) {
            wordInfoSheet.close();
        }
    });
    wordInfoSheet.addEventListener("close", function () {
        const trigger = document.getElementById(wordInfoSheet.dataset.returnFocus);
        if (trigger) trigger.focus();
    });
    wordListSearch.addEventListener("input", function () {
        renderWordList(true);
    });
    loadMoreWordsButton.addEventListener("click", function () {
        renderWordList(false);
    });

    openModalButton.addEventListener("click", function () {
        status.textContent = "";
        addWordModal.showModal();
        wordInput.focus();
    });
    closeModalButton.addEventListener("click", function () {
        addWordModal.close();
    });
    addWordForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        submitButton.disabled = true;
        status.textContent = "追加しています…";
        try {
            const word = await window.sharedWordClient.addWord(wordInput.value);
            status.textContent = `「${word}」を共有リストに追加しました。削除はできません。`;
            wordInput.value = "";
            wordCatalogPromise = null;
            if (!wordListPanel.hidden) {
                await openWordList();
            }
        } catch (error) {
            status.textContent = error.message;
        } finally {
            submitButton.disabled = false;
        }
    });

    if (FIRESTORE_COLLECTION_URL) {
        loadSharedWords().then(function (words) {
            status.textContent = `共有リスト: ${words.length}語（追加のみ）`;
        }).catch(function () {
            status.textContent = "共有リストに接続できません。設定を確認してください。";
        });
    } else {
        status.textContent = "共有リストはFirebaseの設定後に使えます。";
    }
}
