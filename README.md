# 🌿 NutriMind AI — Clinical Nutritionist

A full-stack AI-powered clinical nutrition platform built with Node.js/Express backend and a pure HTML/CSS/JS frontend.

---

## 📁 Project Structure

```
nutritionist/
├── backend/
│   ├── server.js          ← Express API server (main backend)
│   ├── package.json
│   ├── .env.example       ← Copy to .env and add your API key
│   └── .gitignore
│
└── frontend/
    └── index.html         ← Full frontend (single file, no build needed)
```

---

## ⚙️ Backend Setup

### 1. Install dependencies

```bash
cd backend
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Open `.env` and fill in:

```env
ANTHROPIC_API_KEY=sk-ant-your-key-here
PORT=3001
ALLOWED_ORIGIN=http://localhost:3000
```

Get your API key from: https://console.anthropic.com

### 3. Start the server

```bash
# Production
npm start

# Development (auto-restart on file change)
npm run dev
```

Server runs at: `http://localhost:3001`

---

## 🖥️ Frontend Setup

The frontend is a **single HTML file** — no build step, no npm, no framework.

### Option A: Open directly in browser (simplest)

```bash
open frontend/index.html
```

> ⚠️ Make sure the `BACKEND_URL` in `index.html` matches your running backend.

### Option B: Serve with a simple static server

```bash
cd frontend
npx serve .
# or
python3 -m http.server 3000
```

---

## 🔌 API Endpoints

### `GET /health`
Health check — confirms server is running.

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2025-01-01T00:00:00.000Z",
  "service": "NutriMind AI Backend"
}
```

---

### `POST /api/generate-plan`
Generates a full personalized clinical nutrition plan.

**Rate limit:** 5 requests/hour per IP

**Request body:**
```json
{
  "age": "28",
  "gender": "Female",
  "height": "162",
  "weight": "72",
  "location": "Lahore, Pakistan",
  "conditions": ["PCOS/PCOD", "IBS"],
  "otherConditions": "Insulin resistance suspected",
  "symptoms": "Fatigue, bloating, irregular periods, hair fall",
  "labs": "TSH 4.2, Vitamin D 18, Ferritin 11, HbA1c 5.7%",
  "medications": "Metformin 500mg",
  "dietType": "Vegetarian",
  "allergies": "Dairy",
  "dislikes": "Bitter gourd",
  "activity": "Lightly active (1-2 days/week)",
  "sleep": "6",
  "stress": "High",
  "water": "1.5 liters",
  "goals": ["Hormonal Balance", "Weight Loss", "Gut Health"],
  "extra": "Trying to conceive, budget is moderate"
}
```

**Response:**
```json
{
  "success": true,
  "plan": "## 1. Patient Summary...(full markdown plan)",
  "usage": {
    "input_tokens": 850,
    "output_tokens": 3200
  }
}
```

---

### `POST /api/chat`
Sends a follow-up message in an existing conversation.

**Rate limit:** 20 requests per 15 minutes per IP

**Request body:**
```json
{
  "messages": [
    { "role": "user", "content": "(original plan prompt)" },
    { "role": "assistant", "content": "(AI plan response)" },
    { "role": "user", "content": "Can I eat rice on this plan?" }
  ]
}
```

**Response:**
```json
{
  "success": true,
  "reply": "Yes, you can include rice...(markdown response)",
  "usage": {
    "input_tokens": 400,
    "output_tokens": 300
  }
}
```

---

## 🔒 Security Features

| Feature | Details |
|---|---|
| API Key Protection | Key stored in `.env`, never exposed to browser |
| Rate Limiting | 5 plan generations/hour, 20 chat/15min per IP |
| Input Sanitization | All user inputs stripped and length-limited |
| CORS | Only allows requests from your configured frontend origin |
| Helmet.js | Secure HTTP headers |
| Input Validation | Age, height, weight ranges validated server-side |

---

## 🚀 Deploy to Production

### Backend → Railway / Render / Fly.io

1. Push `backend/` to a GitHub repo
2. Connect to Railway/Render
3. Set environment variables:
   - `ANTHROPIC_API_KEY`
   - `ALLOWED_ORIGIN` (your frontend URL)
   - `PORT` (usually set automatically)

### Frontend → Netlify / Vercel / GitHub Pages

1. Update `BACKEND_URL` in `frontend/index.html` to your deployed backend URL
2. Drag & drop `frontend/` folder to Netlify, or push to GitHub and connect Vercel

---

## 🛠️ Customization

| What to change | Where |
|---|---|
| AI personality / behavior | `SYSTEM_PROMPT` in `server.js` |
| Rate limits | `planLimiter` and `apiLimiter` in `server.js` |
| Max tokens | `max_tokens` in each API call |
| Backend URL | `BACKEND_URL` const in `frontend/index.html` |
| Color theme | CSS variables at top of `frontend/index.html` |
| Conditions/Goals chips | HTML chip groups in `frontend/index.html` |

---

## ⚠️ Medical Disclaimer

This tool is for **informational and educational purposes only**. It does not constitute medical advice, diagnosis, or treatment. Always consult a qualified healthcare provider before making changes to your diet or starting supplements.

---

## 📄 License

MIT
