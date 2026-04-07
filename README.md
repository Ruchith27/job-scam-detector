# 🛡️ Job Scam Detector

A full-stack AI application that detects job scams using:

| Layer | Technology |
|---|---|
| Frontend | React + Vite + Tailwind + shadcn/ui + Framer Motion |
| Backend | FastAPI (Python) |
| Classification | `valhalla/distilbart-mnli-12-3` (zero-shot) |
| Explanation | `google/flan-t5-small` (text generation) |
| OCR | EasyOCR |
| NER | `dslim/bert-base-NER` |
| Rules | Custom pattern-based rule engine |

---

## 📁 Project Structure

```
job-scam-detector/
├── frontend/                  # React + Vite app
│   ├── src/
│   │   ├── pages/Index.tsx    # Main page (rewired to FastAPI)
│   │   ├── components/
│   │   │   ├── JobForm.tsx    # Upload screenshot OR enter details
│   │   │   └── ResultCard.tsx # Decision, score, flags, entities, explanation
│   │   └── ...
│   └── package.json
│
└── backend/                   # FastAPI server
    ├── main.py                # App entry point, endpoints, pipeline
    ├── requirements.txt
    └── services/
        ├── ai.py              # Classification + Explanation models
        ├── ocr.py             # EasyOCR image → text
        ├── ner.py             # dslim/bert-base-NER
        └── rules.py           # Rule-based risk engine
```

---

## ⚡ Quick Start

### 1. Backend

```bash
# From project root
cd backend

# Create and activate a virtual environment
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate

# Install dependencies  (~2–3 GB, models download on first run)
pip install -r requirements.txt

# Start the server
uvicorn main:app --reload --port 8000
```

The server will:
1. Download & cache the three HuggingFace models on **first start** (~2–5 min depending on internet speed)
2. Print `✅ All models ready.`
3. Serve at `http://localhost:8000`
4. Interactive API docs at `http://localhost:8000/docs`

### 2. Frontend

```bash
# From project root
cd frontend

# Install dependencies
npm install

# Start the dev server
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## 🔌 API Reference

### `POST /analyze-text`

Analyze a job posting entered manually.

**Request body:**
```json
{
  "title": "Data Entry Clerk",
  "company": "XYZ Corp",
  "salary": "$5000/day no experience needed",
  "description": "Work from home, send $50 registration fee to start.",
  "contact_email": "jobs@gmail.com"
}
```

**Response:**
```json
{
  "decision": "Scam",
  "risk_score": 80,
  "flags": [
    {
      "label": "Requests money or payment from applicant",
      "detail": "...",
      "type": "danger"
    }
  ],
  "entities": [
    { "word": "XYZ Corp", "entity": "ORG" }
  ],
  "explanation": "This posting raises multiple red flags..."
}
```

### `POST /analyze-image`

Analyze a job posting screenshot.

**Request body:**
```json
{
  "image_base64": "<raw base64 string, no data-URL prefix>"
}
```

Response is identical to `/analyze-text`.

---

## 🚨 Risk Score Levels

| Score | Decision | Meaning |
|---|---|---|
| 0 – 20 | ✅ Safe | No significant red flags |
| 21 – 50 | ⚠️ Suspicious | Some warning signs; review carefully |
| 51 – 100 | 🚫 Scam | Strong indicators of fraud; do not apply |

---

## 🧠 Rule Engine

| Rule | Risk Points |
|---|---|
| Asks applicant for money / fee | +30 |
| Contact uses Gmail / Yahoo etc. | +20 |
| Unrealistic salary claim | +20 |
| Missing company name | +20 |
| Urgency / pressure language | +10 |
| Vague "easy WFH" language | +10 |
| Requests Aadhaar / SSN / bank details | +30 |

AI classification confidence adds up to **+30** points on top of rule score (capped at 100).

---

## 🛠 Production Notes

- Replace `allow_origins=["*"]` in `main.py` with your actual frontend domain.
- For GPU inference, replace `device=-1` with `device=0` in the pipelines and install `torch` with CUDA support.
- Model files are cached in `~/.cache/huggingface/` after first download.
