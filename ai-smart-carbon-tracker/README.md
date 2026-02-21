# AI Smart Carbon Tracker

A browser-based carbon footprint tracker focused on student and campus use cases.
It combines daily carbon scoring, live AQI/weather insights, gamification (XP, challenges, badges), leaderboard views, and an AI climate coach.

## Features

- Username-based signup/login (stored in browser `localStorage`)
- Carbon calculator using transport, electricity usage, and food type
- Dashboard metrics for score, risk level, XP, level, and tree offset
- Campus emissions meter
- Weekly and monthly trend charts
- Carbon history timeline
- Live AQI + weather widget (OpenWeather)
- AI Climate Coach in both dashboard and floating chat popup
- OpenAI-compatible API support (currently configured for Groq endpoint)
- Built-in fallback responses if LLM/API fails
- Challenges and badge unlock system
- Leaderboard and admin analytics section
- Responsive UI with automatic performance mode for low-end devices

## Tech Stack

- `HTML5`
- `CSS3`
- `Vanilla JavaScript (ES6)`
- `Chart.js` (via CDN)
- `OpenWeather API` (geocoding, weather, air pollution)

## Project Structure

- `index.html` - App layout and sections
- `styles.css` - Full UI styling and responsive behavior
- `script.js` - Application logic, state management, APIs, rendering

## Getting Started

1. Clone the repository.
2. Open the project folder.
3. Update API keys in `script.js` (`OPENWEATHER_API_KEY` and `LLM_CONFIG.apiKey`).
4. Run a local server (recommended):

```powershell
python -m http.server 5500
```

5. Open `http://localhost:5500` in your browser.

## Configuration

In `script.js`, replace hardcoded credentials with your own:

```js
const OPENWEATHER_API_KEY = "YOUR_OPENWEATHER_API_KEY";

const LLM_CONFIG = {
  endpoint: "https://api.groq.com/openai/v1/chat/completions",
  model: "llama-3.1-8b-instant",
  apiKey: "YOUR_LLM_API_KEY"
};
```

## Carbon Scoring Logic

Current daily score formula:

```text
score = transport_factor + (electricity_hours x 0.42) + food_factor
```

Defaults used:

- Transport: walk `0.0`, bike `0.2`, bus `1.4`, car `3.8`
- Food: veg `1.1`, mixed `2.2`, non-veg `3.4`
- Tree offset: `ceil(score / 0.8)`

Risk levels:

- `Low` if score < 4
- `Medium` if score < 8
- `High` otherwise

## Data Storage

All user and app data is stored in browser `localStorage` (no backend database), including:

- Registered usernames
- Per-user history, XP, badges, and challenge completion
- Current logged-in user
- AQI city preference
- Chat panel open/closed state

## Important Notes

- This is a frontend-only demo app.
- Authentication is username-only (no password or server auth).
- API keys in client-side code are exposed to users. For production, move API access behind a secure backend and rotate compromised keys.

## License

You can add your preferred license here (for example, MIT).
