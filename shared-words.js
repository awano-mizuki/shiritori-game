// Set this to the Project ID shown in Firebase project settings.
const FIRESTORE_PROJECT_ID = "YOUR_FIREBASE_PROJECT_ID";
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
