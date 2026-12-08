
// =====================================
// OVERLAP - COMPLETE GAME ENGINE
// =====================================

// 1. SUPABASE CONNECTION

const SUPABASE_URL = "https://supabase.com/dashboard/project/uwdnvkqqkazfuvreeaxr/settings/api-keys";
const SUPABASE_KEY = "sb_publishable_Rnxr5HWBDpYgRk_nEGSK2g_y7frqexZ";

const db = SUPABASE_URL.startsWith("https://") &&
           SUPABASE_KEY.length > 0
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
    : null;

let overlapChallengeDate = "";

// 2. DAILY PUZZLE COLLECTION

const puzzles = [
    {
        clue1: "TOOTH", clue2: "HAIR", answer: "BRUSH",
        hints: ["Something used for grooming.", "It has bristles."]
    },
    {
        clue1: "BASKET", clue2: "FOOT", answer: "BALL",
        hints: ["A popular sports object.", "Used in basketball and football."]
    },
    {
        clue1: "FIRE", clue2: "WATER", answer: "TRUCK",
        hints: ["A type of vehicle.", "Emergency services use one."]
    },
    {
        clue1: "MAIL", clue2: "LETTER", answer: "BOX",
        hints: ["A container.", "You might find one outside a house."]
    },
    {
        clue1: "COFFEE", clue2: "TEA", answer: "CUP",
        hints: ["Something you drink from.", "It can have a handle."]
    },
    {
        clue1: "BIRTHDAY", clue2: "WEDDING", answer: "CAKE",
        hints: ["Usually served at celebrations.", "Often has frosting."]
    },
    {
        clue1: "SUN", clue2: "FLOWER", answer: "POWER",
        hints: ["Something that can be generated.", "A phrase associated with energy."]
    },
    {
        clue1: "SAND", clue2: "SNOW", answer: "CASTLE",
        hints: ["Something you can build.", "It can have towers."]
    },
    {
        clue1: "BOOK", clue2: "PHONE", answer: "CASE",
        hints: ["Something that holds or protects an object.", "A phone accessory."]
    },
    {
        clue1: "BREAD", clue2: "PEANUT", answer: "BUTTER",
        hints: ["A food product.", "Often spread on toast."]
    },
    {
        clue1: "SCHOOL", clue2: "CLASS", answer: "ROOM",
        hints: ["A place.", "Students spend time there."]
    },
    {
        clue1: "STAR", clue2: "SEA", answer: "FISH",
        hints: ["An animal.", "It can live underwater."]
    }
];

const START_DATE = "2026-12-07";
const MAX_GUESSES = 6;

const $ = id => document.getElementById(id);


// 3. DATE SYSTEM

function todayUTC() {
    return new Date().toISOString().slice(0, 10);
}

function daysBetween(first, second) {
    return Math.round(
        (Date.parse(second + "T00:00:00Z") -
         Date.parse(first + "T00:00:00Z")) / 86400000
    );
}

function getPuzzleForDate(date) {
    const day = daysBetween(START_DATE, date);

    if (day < 0) return null;

    return {
        puzzle: puzzles[day % puzzles.length],
        number: day + 1
    };
}

let selectedDate = todayUTC();
let archiveMode = false;
let dailyInfo = getPuzzleForDate(selectedDate);
let puzzle = dailyInfo?.puzzle;
let puzzleNumber = dailyInfo?.number;


// 4. SAVE AND LOAD DATA

function load(key, fallback) {
    try {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : fallback;
    } catch {
        return fallback;
    }
}

function save(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}

let stats = load("overlapStats", {
    played: 0,
    wins: 0,
    totalGuesses: 0,
    streak: 0,
    lastWinDate: null,
    lastCompletedDate: null
});

function emptyGame(date) {
    return {
        date,
        guesses: [],
        guessesUsed: 0,
        hintLevel: 0,
        finished: false,
        won: false
    };
}

let game = load("overlapGame_" + selectedDate,
                emptyGame(selectedDate));

function saveGame() {
    save("overlapGame_" + selectedDate, game);
    save("overlapStats", stats);
}


// 5. LOAD A PUZZLE

function loadPuzzle(date) {overlapChallengeDate = date;
    const info = getPuzzleForDate(date);

    if (!info) return;

    selectedDate = date;
    archiveMode = date !== todayUTC();

    puzzle = info.puzzle;
    puzzleNumber = info.number;

    game = load("overlapGame_" + date, emptyGame(date));

    $("clue1").textContent = puzzle.clue1;
    $("clue2").textContent = puzzle.clue2;

    $("puzzleNumber").textContent =
        (archiveMode ? "ARCHIVE" : "DAILY PUZZLE") +
        " #" + puzzleNumber;

    $("gameTitle").textContent =
        archiveMode ? "Previous puzzle." : "Find the connection.";

    $("scoreBtn").classList.toggle("hidden", archiveMode);

    $("message").textContent = "";

    closePanels();
    updateDisplay();
}


// 6. ANIMATED GUESS TILES

function renderHistory() {
    $("history").innerHTML = "";

    game.guesses.forEach((guess, index) => {
        const row = document.createElement("div");
        row.className = "history-item";

        [...guess].forEach((letter, i) => {
            const tile = document.createElement("div");

            tile.className = "tile " +
                (guess === puzzle.answer ? "correct" : "wrong");

            tile.style.setProperty("--i", i);
            tile.textContent = letter;

            row.appendChild(tile);
        });

        $("history").appendChild(row);
    });
}


// 7. GAME DISPLAY

function updateDisplay() {
    renderHistory();

    const remaining = MAX_GUESSES - game.guessesUsed;

    $("attempts").textContent =
        remaining + " guesses remaining";

    $("guess").disabled = game.finished;
    $("submitBtn").disabled = game.finished;

    $("hintBtn").disabled =
        game.finished ||
        game.hintLevel >= 2 ||
        (game.hintLevel === 0 && game.guessesUsed < 2) ||
        (game.hintLevel === 1 && game.guessesUsed < 4);

    $("hintBtn").textContent =
        game.hintLevel === 0
            ? "REVEAL HINT"
            : "REVEAL NEXT HINT";

    $("hintText").textContent =
        game.hintLevel > 0
            ? puzzle.hints[game.hintLevel - 1]
            : "";

    if (game.finished) {
        showResult();
    } else {
        $("result").classList.add("hidden");
    }
}


// 8. GUESS SYSTEM

function submitGuess() {
    if (game.finished) return;

    const guess = $("guess").value.trim().toUpperCase();

    if (!guess) {
        $("message").textContent = "Enter a guess!";
        return;
    }

    if (game.guesses.includes(guess)) {
        $("message").textContent = "Already guessed!";
        return;
    }

    game.guesses.push(guess);
    game.guessesUsed++;

    $("guess").value = "";

    if (guess === puzzle.answer) {
        game.finished = true;
        game.won = true;

        $("message").textContent = "YOU GOT IT!";
        finishGame();
    } else if (game.guessesUsed >= MAX_GUESSES) {
        game.finished = true;
        game.won = false;

        $("message").textContent = "NO MORE GUESSES!";
        finishGame();
    } else {
        $("message").textContent = "Not quite. Try again!";
    }

    saveGame();
    updateDisplay();
}

$("submitBtn").addEventListener("click", submitGuess);

$("guess").addEventListener("keydown", event => {
    if (event.key === "Enter") submitGuess();
});


// 9. HINT SYSTEM

$("hintBtn").addEventListener("click", () => {
    if (game.finished || game.hintLevel >= 2) return;

    if (game.hintLevel === 0 && game.guessesUsed >= 2) {
        game.hintLevel = 1;
    } else if (game.hintLevel === 1 && game.guessesUsed >= 4) {
        game.hintLevel = 2;
    } else {
        return;
    }

    saveGame();
    updateDisplay();
});


// 10. STREAKS AND STATISTICS

function finishGame() {
    if (archiveMode) return;

    if (stats.lastCompletedDate === selectedDate) return;

    stats.played++;
    stats.lastCompletedDate = selectedDate;

    if (game.won) {
        stats.wins++;
        stats.totalGuesses += game.guessesUsed;

        const yesterday = new Date(
            Date.parse(selectedDate + "T00:00:00Z") - 86400000
        ).toISOString().slice(0, 10);

        stats.streak =
            stats.lastWinDate === yesterday
                ? stats.streak + 1
                : 1;

        stats.lastWinDate = selectedDate;
    } else {
        stats.streak = 0;
    }

    save("overlapStats", stats);
    updateStats();
}

function updateStats() {
    $("played").textContent = stats.played;

    $("winPercent").textContent =
        stats.played
            ? Math.round(stats.wins / stats.played * 100) + "%"
            : "0%";

    $("streak").textContent = stats.streak;

    $("average").textContent =
        stats.wins
            ? (stats.totalGuesses / stats.wins).toFixed(1)
            : "0";
}

function showResult() {
    $("result").classList.remove("hidden");

    $("resultTitle").textContent =
        game.won ? "PUZZLE SOLVED!" : "GAME OVER";

    $("resultText").textContent =
        game.won
            ? "Solved in " + game.guessesUsed + " guesses!"
            : "The answer was " + puzzle.answer + ".";

    $("scoreBtn").classList.toggle(
        "hidden", archiveMode || !game.won
    );
}


// 11. SHARE RESULTS

$("shareBtn").addEventListener("click", async () => {
    const squares = game.guesses.map(guess =>
        guess === puzzle.answer ? "🟩" : "⬛"
    ).join("");

    const text =
        "OVERLAP. #" + puzzleNumber + "\n" +
        (game.won ? "Solved in " + game.guessesUsed + "/6" : "Failed") +
        "\n" + squares;

    try {
        await navigator.clipboard.writeText(text);
        $("shareBtn").textContent = "COPIED!";
    } catch {
        $("shareBtn").textContent = "COPY UNAVAILABLE";
    }
});


// 12. PUZZLE ARCHIVE

function openArchive() {
    const list = $("archiveList");
    list.innerHTML = "";

    for (let i = 0; i < 7; i++) {
        const date = new Date(
            Date.parse(todayUTC() + "T00:00:00Z") -
            i * 86400000
        ).toISOString().slice(0, 10);

        const info = getPuzzleForDate(date);
        if (!info) continue;

        const row = document.createElement("div");
        row.className = "archive-item";

        const label = document.createElement("span");
        label.textContent =
            (i === 0 ? "TODAY" : date) +
            " — PUZZLE #" + info.number;

        const button = document.createElement("button");
        button.textContent = i === 0 ? "PLAY" : "REPLAY";

        button.addEventListener("click", () => {
            loadPuzzle(date);
        });

        row.append(label, button);
        list.appendChild(row);
    }

    showPanel("archivePanel");
}


// 13. GLOBAL LEADERBOARD

async function loadLeaderboard() {
    $("leaderboardDate").textContent =
        "Daily puzzle #" + puzzleNumber;

    if (!db) {
        $("leaderboardList").textContent =
            "Connect Supabase to enable the global leaderboard.";
        return;
    }

    $("leaderboardList").textContent = "Loading scores...";

    const { data, error } = await db
        .from("leaderboard")
        .select("player_name, guesses, created_at")
        .eq("puzzle_date", selectedDate)
        .order("guesses", { ascending: true })
        .order("created_at", { ascending: true })
        .limit(20);

    if (error) {
        $("leaderboardList").textContent =
            "Couldn't load scores. Check your Supabase setup.";
        return;
    }

    const list = $("leaderboardList");
    list.innerHTML = "";

    if (!data.length) {
        list.textContent = "No scores yet. Be the first!";
        return;
    }

    data.forEach((player, index) => {
        const row = document.createElement("div");
        row.className = "leader-item";

        const name = document.createElement("span");
        name.textContent =
            (index + 1) + ". " + player.player_name;

        const score = document.createElement("strong");
        score.textContent = player.guesses + "/6";

        row.append(name, score);
        list.appendChild(row);
    });
}

async function submitScore() {
    if (!db) {
        alert("Connect Supabase first!");
        return;
    }

    if (!game.won || archiveMode) return;

    const name = prompt("Choose a leaderboard name (2-16 characters):");

    if (!name) return;

    const playerName = name.trim();

    if (playerName.length < 2 || playerName.length > 16) {
        alert("Your name must be 2-16 characters.");
        return;
    }

    $("scoreBtn").disabled = true;
    $("scoreBtn").textContent = "SUBMITTING...";

    const { error } = await db
        .from("leaderboard")
        .insert({
            player_name: playerName,
            puzzle_date: selectedDate,
            guesses: game.guessesUsed
        });

    $("scoreBtn").disabled = false;
    $("scoreBtn").textContent = "SUBMIT LEADERBOARD SCORE";

    if (error) {
        alert("Couldn't submit your score. Please try again.");
        return;
    }

    alert("Score submitted!");
    loadLeaderboard();
}

$("scoreBtn").addEventListener("click", submitScore);
$("refreshBoard").addEventListener("click", loadLeaderboard);


// 14. PANELS AND NAVIGATION

function closePanels() {
    document.querySelectorAll(".panel").forEach(panel => {
        panel.classList.add("hidden");
    });
}

function showPanel(id) {
    closePanels();
    $(id).classList.remove("hidden");
}

$("statsBtn").addEventListener("click", () => {
    updateStats();
    showPanel("statsPanel");
});

$("archiveBtn").addEventListener("click", openArchive);

$("leaderboardBtn").addEventListener("click", () => {
    loadLeaderboard();
    showPanel("leaderboardPanel");
});

$("helpBtn").addEventListener("click", () => {
    showPanel("helpPanel");
});

document.querySelectorAll(".closeBtn").forEach(button => {
    button.addEventListener("click", closePanels);
});


// 15. START THE GAME

// SOCIAL CHALLENGE SYSTEM

const challengeParams = new URLSearchParams(window.location.search);
const challengeDate = challengeParams.get("challenge");

function isValidChallengeDate(date) {
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return false;
    }

    const parsed = new Date(date + "T00:00:00Z");

    return !Number.isNaN(parsed.getTime()) &&
        parsed.toISOString().slice(0, 10) === date;
}

// Load the challenged puzzle or today's puzzle
const startingDate = isValidChallengeDate(challengeDate)
    ? challengeDate
    : todayUTC();

loadPuzzle(startingDate);
updateStats();

// Show challenge banner
const challengeBanner = document.getElementById("challengeBanner");

if (isValidChallengeDate(challengeDate)) {
    challengeBanner.classList.remove("hidden");

    challengeBanner.innerHTML = `
        <strong>FRIEND CHALLENGE</strong><br>
        You're playing a friend's OVERLAP puzzle.
        Can you beat their score?
    `;
}

// Challenge button
const challengeBtn = document.getElementById("challengeBtn");

challengeBtn.addEventListener("click", async () => {
    const date = overlapChallengeDate || todayUTC();

    const challengeURL =
        window.location.origin +
        window.location.pathname +
        "?challenge=" + encodeURIComponent(date);

    const shareMessage =
        "I challenge you to today's OVERLAP! Can you solve the same puzzle? " +
        challengeURL;

    try {
        await navigator.clipboard.writeText(shareMessage);

        challengeBtn.textContent = "✓ Challenge Link Copied!";

        setTimeout(() => {
            challengeBtn.innerHTML = "<span>↗</span> Challenge a Friend";
        }, 2200);

    } catch (error) {
        window.prompt("Copy your challenge link:", shareMessage);
    }
});
