# RecallRocket: MemoryMint Marathon

A full-stack spaced-repetition flashcard web application powered by the **SuperMemo-2 (SM-2)** scheduling algorithm, built with Vanilla JavaScript (ES6+), HTML5, CSS3, and a Node.js + Express REST API.

## Key Features Implemented

### Core Features (Must-Have)
- **SM-2 Spaced Repetition Engine (`public/sm2.js`)**: Calculates optimal next-review intervals (`1`, `6`, `round(interval * EF)` days) based on recall grades `0–5`, with Ease Factor (`EF`) floor enforced at `1.30`.
- **Interactive 3D Flashcard Flip UI**: Hardware-accelerated CSS 3D flip (`transform-style: preserve-3d`, `backface-visibility: hidden`) with keyboard shortcuts (`Space` to flip, `0–5` to rate, `S` to pronounce).
- **Daily Due Review Queue**: Filters cards dynamically where `nextReviewDate <= todayUTC` (`YYYY-MM-DD`).
- **Deck Creation & Card Management**: Full CRUD for custom decks and flashcards with rich-text Markdown toolbar (`**bold**`, `*italic*`, `` `code` ``, `- lists`) and live rendered preview.
- **Daily Study Streak Counter**: Normalizes all study timestamps to ISO UTC `YYYY-MM-DD` to prevent timezone/midnight drift, tracks consecutive active days, and awards animated Streak Flame Badges (`1d`, `3d`, `7d`, `14d`, `30d`).
- **Cohort Study Leaderboard**: Ranks students by Memory Retention Points, Streak Length, and Cards Reviewed with live rank-jump indicators.

### Stretch Features (Good-to-Have)
- **Anki / CSV Import & Export**: RFC-4180 compliant CSV parser/exporter, Anki tab-separated (`.txt` / `.tsv`) import/export, and JSON backup.
- **Memory Retention Decay Curve**: Visualizes the Ebbinghaus forgetting curve (`70%` lost in 48h) vs SM-2 spaced checkpoints using Chart.js (with offline Canvas 2D fallback).
- **Audio Pronunciation Playback**: Web Speech API (`window.speechSynthesis`) buttons on both question and answer faces.
- **AI Flashcard Generator**: Generates 5 Q&A flashcard pairs from any pasted lecture paragraph (supports optional Gemini API key or built-in offline Smart NLP Extractor).

### Pre-Seeded Sample Data
- **40 Computer Science interview flashcards** across 4 decks (`Algorithms`, `Data Structures`, `Operating Systems & Networks`, `DBMS & System Design`).
- Ready for the demo walkthrough: `Algorithms` starts with **5 cards due today**, Card 1 is *"What is the time complexity of QuickSort?"* (`reps: 1`, `interval: 1` -> rating `5 - Perfect` calculates `6 days`), and completing the session unlocks the **7-day streak badge** and jumps the student to **#2** on the leaderboard.

## How to Run

### Option 1: Node.js + Express Backend (Recommended)
```bash
npm install
npm start
```
Then open `http://localhost:3000`.

### Option 2: Static / Offline Mode
Open `public/index.html` directly in any modern browser — the app automatically detects when the Express backend is offline and persists state in `localStorage`.
