"""
Job Scam Detector — FastAPI Backend (Advanced)
===============================================
POST /analyze-text   → manual form input
POST /analyze-image  → base64 screenshot (OCR first)
"""

from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import concurrent.futures
import os
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from services.ai import (
    load_models,
    classify_text,
    semantic_scam_score,
    analyze_sentiment,
    analyze_toxicity,
    analyze_linguistic_patterns,
    analyze_corporate_signals,
    build_explanation,
)
from services.ocr   import extract_text_from_base64
from services.ner   import extract_entities
from services.rules import apply_rules, score_to_decision

from database import engine, Base
from routes import auth
from models.user import User

# Initialize DB schema
Base.metadata.create_all(bind=engine)


@asynccontextmanager
async def lifespan(app: FastAPI):
    print("⏳  Loading AI models — first run may take a few minutes…")
    load_models()
    print("✅  All models ready. Server is live.")
    yield


app = FastAPI(title="Job Scam Detector API", version="2.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:8080",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:8080",
        "*"
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------

class TextRequest(BaseModel):
    title:         Optional[str] = ""
    company:       Optional[str] = ""
    salary:        Optional[str] = ""
    description:   Optional[str] = ""
    contact_email: Optional[str] = ""


class ImageRequest(BaseModel):
    image_base64: str


class FlagItem(BaseModel):
    label:  str
    detail: str
    type:   str   # "danger" | "warning" | "safe"


class EntityItem(BaseModel):
    word:   str
    entity: str


class AnalysisResponse(BaseModel):
    decision:    str
    risk_score:  int
    flags:       list[FlagItem]
    entities:    list[EntityItem]
    explanation: str


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _build_text(req: TextRequest) -> str:
    parts = []
    if req.title:         parts.append(f"Job Title: {req.title}")
    if req.company:       parts.append(f"Company: {req.company}")
    if req.salary:        parts.append(f"Salary: {req.salary}")
    if req.contact_email: parts.append(f"Contact Email: {req.contact_email}")
    if req.description:   parts.append(f"Description: {req.description}")
    return "\n".join(parts)


def _run_pipeline(text: str) -> AnalysisResponse:
    if not text.strip():
        raise HTTPException(status_code=400, detail="No text to analyse.")

    # ── Run AI models in parallel iteratively ─────────────────────────────
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as executor:
        f_class = executor.submit(classify_text, text)
        f_sem   = executor.submit(semantic_scam_score, text)
        f_sent  = executor.submit(analyze_sentiment, text)
        f_tox   = executor.submit(analyze_toxicity, text)
        f_ling  = executor.submit(analyze_linguistic_patterns, text)
        f_corp  = executor.submit(analyze_corporate_signals, text)

        classification = f_class.result()
        semantic       = f_sem.result()
        sentiment_data = f_sent.result()
        toxicity       = f_tox.result()
        linguistic     = f_ling.result()
        corporate_signals = f_corp.result()

    # ── Rule engine ────────────────────────────────────────────────────────
    rule_flags, rule_score = apply_rules(text)

    # ── NER ────────────────────────────────────────────────────────────────
    raw_entities = extract_entities(text)
    entities = [EntityItem(word=e["word"], entity=e["entity_group"]) for e in raw_entities]

    # ── Composite risk score ───────────────────────────────────────────────
    # Start with rule score, then layer AI signals on top

    ai_bump = 0

    # Zero-shot classification contribution (up to +25)
    label = classification["label"]
    conf  = classification["score"]
    if label == "Fake Job":
        ai_bump += int(25 * conf)
    elif label == "Suspicious Job":
        ai_bump += int(12 * conf)

    # Semantic similarity contribution (up to +20)
    scam_sim = semantic["scam_similarity"]
    if scam_sim > 0.60:
        ai_bump += 20
    elif scam_sim > 0.45:
        ai_bump += 10

    # Linguistic flags (up to +15)
    if linguistic["is_promise_heavy"]:
        ai_bump += 8
    if linguistic["is_vague"]:
        ai_bump += 5
    if linguistic["salary_anomaly"]:
        ai_bump += 10
    if linguistic["contact_mismatch"]:
        ai_bump += 10
    if linguistic["is_low_quality"]:
        ai_bump += 5

    # Hype / manipulation (up to +15)
    if sentiment_data["is_hype"]:
        ai_bump += 10
    if toxicity["is_manipulative"]:
        ai_bump += 10

    # Corporate authenticity signals (up to +21 — 3 pts per flag, 7 flags)
    corp_flags = corporate_signals["corporate_risk_flags"]
    ai_bump += min(21, corp_flags * 3)

    total_risk = min(100, rule_score + ai_bump)
    decision   = score_to_decision(total_risk)

    # ── Build advanced flags ───────────────────────────────────────────────
    ai_flags = []

    # Semantic similarity flag
    if scam_sim > 0.45:
        ai_flags.append(FlagItem(
            label=f"Semantic similarity to known scam templates: {scam_sim*100:.0f}%",
            detail=(
                f"Sentence embedding model detected {scam_sim*100:.0f}% semantic "
                f"similarity to fraud postings. Closest match: "
                f"\"{semantic['top_scam_match']}\""
            ),
            type="danger" if scam_sim > 0.60 else "warning",
        ))

    # Linguistic flags
    if linguistic["is_promise_heavy"]:
        ai_flags.append(FlagItem(
            label=f"Promise-to-requirement ratio is {linguistic['promise_ratio']:.1f}x (scam pattern)",
            detail=(
                f"Found {linguistic['benefit_count']} reward/money words vs "
                f"{linguistic['requirement_count']} job-requirement words. "
                f"Scam postings over-promise and under-specify."
            ),
            type="danger",
        ))

    if linguistic["is_vague"]:
        ai_flags.append(FlagItem(
            label=f"High vagueness score: {linguistic['vagueness_score']*100:.0f}%",
            detail=(
                "The posting lacks specific job responsibilities, required skills, "
                "qualifications or experience levels. Real jobs are always specific."
            ),
            type="warning",
        ))

    if linguistic["salary_anomaly"]:
        ai_flags.append(FlagItem(
            label=f"Salary anomaly detected (value: {linguistic['salary_value']:,})",
            detail=(
                "The stated compensation is a statistical outlier for its payment "
                "frequency. Unrealistic pay is one of the top scam indicators."
            ),
            type="danger",
        ))

    if linguistic["contact_mismatch"]:
        ai_flags.append(FlagItem(
            label="Company name present but contact uses free email (mismatch)",
            detail=(
                "A formal company name is mentioned, but the contact email uses "
                "Gmail/Yahoo. Legitimate companies use their own domain."
            ),
            type="danger",
        ))

    if linguistic["is_low_quality"]:
        ai_flags.append(FlagItem(
            label=f"Low writing quality ({linguistic['exclamation_count']}x '!', {linguistic['caps_ratio']*100:.1f}% CAPS)",
            detail="Excessive punctuation and capitalisation are statistically associated with fraudulent listings.",
            type="warning",
        ))

    # Hype flag
    if sentiment_data["is_hype"]:
        hype_terms = ", ".join(f'"{t}"' for t in sentiment_data["hype_terms"][:4])
        ai_flags.append(FlagItem(
            label=f"Hype/manipulation language detected ({sentiment_data['hype_count']} instances)",
            detail=f"Terms found: {hype_terms}. This language bypasses rational judgment and is a social engineering tactic.",
            type="danger",
        ))

    # Toxicity flag
    if toxicity["is_manipulative"]:
        ai_flags.append(FlagItem(
            label=f"Coercive language detected (score: {toxicity['manipulation_score']*100:.0f}%)",
            detail="The toxicity model flagged pressure/coercion patterns. Scammers use urgency and fear to prevent verification.",
            type="danger",
        ))

    # Corporate authenticity signal flags
    cs = corporate_signals
    if cs["comm_standards_missing"]:
        missing_parts = []
        if not cs["has_job_id"]:            missing_parts.append("Job ID")
        if not cs["has_full_name_salutation"]: missing_parts.append("full-name salutation")
        if not cs["has_official_domain_email"]: missing_parts.append("official domain email")
        ai_flags.append(FlagItem(
            label="Communication standards not met (" + ", ".join(missing_parts) + " missing)",
            detail=(
                "Enterprise hirers always include a Job/Requisition ID, address you by full name, "
                "and contact you from their official domain. None of these were found."
            ),
            type="danger",
        ))

    if cs["has_grammar_errors"]:
        ai_flags.append(FlagItem(
            label=f"Grammar errors detected ({len(cs['grammar_errors_found'])} pattern(s))",
            detail=(
                "Detected non-standard constructs typical of template-based scam emails "
                "(e.g. 'how you expertise aligns', 'make sure carry'). "
                "Large companies maintain strict editorial standards in all HR communications."
            ),
            type="danger",
        ))

    if cs["hiring_mismatch"]:
        ai_flags.append(FlagItem(
            label="Hiring process mismatch — skipped application & interview stages",
            detail=(
                "Claimed shortlisting without referencing a portal application and without "
                "mentioning any interview or assessment round. Standard hiring flows never skip these steps."
            ),
            type="danger",
        ))

    if cs["generic_salutation"]:
        ai_flags.append(FlagItem(
            label="Generic salutation ('Dear Candidate') — bulk-send indicator",
            detail=(
                "Legitimate ATS-backed recruiting systems always personalise with the applicant's "
                "full name. A generic greeting strongly indicates bulk or mass-mail scam activity."
            ),
            type="warning",
        ))

    if cs["pressure_combo"]:
        ai_flags.append(FlagItem(
            label=f"Psychological pressure tactics ({cs['urgency_signals']} urgency + {cs['opportunity_signals']} flattery signals)",
            detail=(
                "Urgency ('deadline', 'limited seats') combined with opportunity framing "
                "('we believe your skills', 'great fit') is a classic social-engineering combo "
                "designed to bypass critical thinking."
            ),
            type="danger",
        ))

    if cs["location_trick"]:
        ai_flags.append(FlagItem(
            label="Location authenticity trick — real area mentioned without verifiable details",
            detail=(
                "A credible city or neighbourhood is cited to build trust, but no verifiable "
                "meeting anchor is present (no HR name, gate pass, building number, or map link). "
                "Scammers use real locations to appear legitimate."
            ),
            type="warning",
        ))

    if cs["verification_anchors_missing"]:
        ai_flags.append(FlagItem(
            label="Verification anchors absent — no careers link, no recruiter signature, no HR contact",
            detail=(
                "Genuine hiring emails always include at least one verifiable anchor: "
                "an official careers-page URL, a named recruiter with contact details, "
                "or an HR department reference. None were found."
            ),
            type="danger",
        ))

    # AI classifier flag
    ai_flags.append(FlagItem(
        label=f"Zero-shot AI: '{label}' ({conf*100:.0f}% confidence)",
        detail=(
            f"Classification scores — "
            + ", ".join(f"{l}: {s*100:.0f}%" for l, s in classification.get("all", []))
        ),
        type="danger" if label == "Fake Job" else ("warning" if label == "Suspicious Job" else "safe"),
    ))

    # Combine rule flags + AI flags
    all_flags = rule_flags + ai_flags

    # Build forensic explanation
    explanation = build_explanation(
        classification=classification,
        semantic=semantic,
        sentiment_data=sentiment_data,
        toxicity=toxicity,
        linguistic=linguistic,
        corporate_signals=corporate_signals,
        risk_score=total_risk,
    )

    return AnalysisResponse(
        decision=decision,
        risk_score=total_risk,
        flags=[FlagItem(**f) if isinstance(f, dict) else f for f in all_flags],
        entities=entities,
        explanation=explanation,
    )


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@app.post("/analyze-text", response_model=AnalysisResponse)
async def analyze_text(req: TextRequest):
    return _run_pipeline(_build_text(req))


@app.post("/analyze-image", response_model=AnalysisResponse)
async def analyze_image(req: ImageRequest):
    text = extract_text_from_base64(req.image_base64)
    if not text.strip():
        raise HTTPException(
            status_code=422,
            detail="OCR could not extract text from the image. Try a clearer screenshot.",
        )
    return _run_pipeline(text)


@app.get("/health")
async def health():
    return {"status": "ok", "version": "2.0.0"}


# ---------------------------------------------------------------------------
# Static React Frontend Serving
# ---------------------------------------------------------------------------
frontend_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "../frontend/dist"))

assets_path = os.path.join(frontend_path, "assets")
if os.path.exists(assets_path):
    app.mount("/assets", StaticFiles(directory=assets_path), name="assets")

@app.get("/{full_path:path}")
async def serve_frontend(full_path: str):
    """
    Catch-all route.
    If the requested path resolves to a real file in /dist (like vite.svg), serve it.
    Otherwise, serve the React index.html for all client-side routing.
    """
    file_path = os.path.join(frontend_path, full_path)
    if os.path.exists(file_path) and os.path.isfile(file_path):
        return FileResponse(file_path)
    return FileResponse(os.path.join(frontend_path, "index.html"))
