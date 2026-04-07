"""
Advanced AI Service
===================
Multi-model pipeline for job scam detection:

1. Zero-shot classification  → valhalla/distilbart-mnli-12-3
2. Sentence embeddings       → all-MiniLM-L6-v2  (semantic similarity vs known scams)
3. Sentiment / hype          → distilbert-base-uncased-finetuned-sst-2-english
4. Toxicity / manipulation   → unitary/toxic-bert

All models loaded ONCE at startup and reused for every request.
"""

from transformers import pipeline
from sentence_transformers import SentenceTransformer, util
import torch
import re

# ---------------------------------------------------------------------------
# Module-level handles
# ---------------------------------------------------------------------------
_classifier  = None
_embedder    = None
_sentiment   = None
_toxic       = None

CLASSIFIER_MODEL = "valhalla/distilbart-mnli-12-3"
EMBEDDER_MODEL   = "all-MiniLM-L6-v2"
SENTIMENT_MODEL  = "distilbert-base-uncased-finetuned-sst-2-english"
TOXIC_MODEL      = "unitary/toxic-bert"

CLASSIFICATION_LABELS = ["Real Job", "Suspicious Job", "Fake Job"]

# ---------------------------------------------------------------------------
# Known scam / legit reference sentences for semantic similarity
# ---------------------------------------------------------------------------
SCAM_SENTENCES = [
    "You need to pay a registration fee before starting work.",
    "Send us your bank account details for salary processing.",
    "Work from home, no experience required, earn thousands daily.",
    "Earn thousands of dollars daily with minimal effort.",
    "Urgent hiring, apply immediately, limited seats available.",
    "We will send you a cheque, please wire the excess back to us.",
    "No interview required, you are selected, just pay the joining fee.",
    "Part time job, earn 50000 per week from home, no skills needed.",
    "Your Aadhaar and PAN details are required upfront to process your offer.",
    "This job offer is only valid for 24 hours, act now.",
    "Send your passport copy and bank details to claim this position.",
    "Multi-level marketing opportunity with passive income potential.",
    "You have been selected, pay the security deposit to confirm your slot.",
    "Make easy money online by working just 2 hours a day.",
]

LEGIT_SENTENCES = [
    "We are a registered company with a professional HR team.",
    "Competitive salary based on experience and industry standards.",
    "Candidates will go through technical interviews and assessments.",
    "Benefits include health insurance, provident fund and paid leave.",
    "The role requires a degree in computer science or a related field.",
    "Please apply through our official careers portal on our website.",
    "Candidates will be shortlisted based on resume and skill fit.",
    "You will be working with a cross-functional team of engineers.",
    "We offer flexible working hours and a collaborative culture.",
    "The position requires 3 to 5 years of relevant work experience.",
]

_scam_embeddings = None
_legit_embeddings = None


def load_models() -> None:
    global _classifier, _embedder, _sentiment, _toxic
    global _scam_embeddings, _legit_embeddings

    print(f"  [1/4] Zero-shot classifier  : {CLASSIFIER_MODEL}")
    _classifier = pipeline(
        "zero-shot-classification",
        model=CLASSIFIER_MODEL,
        device=-1,
    )

    print(f"  [2/4] Sentence embedder     : {EMBEDDER_MODEL}")
    _embedder = SentenceTransformer(EMBEDDER_MODEL)
    _scam_embeddings = _embedder.encode(SCAM_SENTENCES, convert_to_tensor=True)
    _legit_embeddings = _embedder.encode(LEGIT_SENTENCES, convert_to_tensor=True)

    print(f"  [3/4] Sentiment model       : {SENTIMENT_MODEL}")
    _sentiment = pipeline(
        "sentiment-analysis",
        model=SENTIMENT_MODEL,
        device=-1,
    )

    print(f"  [4/4] Toxicity model        : {TOXIC_MODEL}")
    _toxic = pipeline(
        "text-classification",
        model=TOXIC_MODEL,
        device=-1,
        top_k=None,
    )

    print("  ✅  All 4 models loaded.")


# ---------------------------------------------------------------------------
# Analysis functions
# ---------------------------------------------------------------------------

def classify_text(text: str) -> dict:
    """Zero-shot classification into Real / Suspicious / Fake Job."""
    if _classifier is None:
        raise RuntimeError("Models not loaded.")
    result = _classifier(text[:2000], candidate_labels=CLASSIFICATION_LABELS)
    return {
        "label": result["labels"][0],
        "score": result["scores"][0],
        "all":   list(zip(result["labels"], [round(s, 3) for s in result["scores"]])),
    }


def semantic_scam_score(text: str) -> dict:
    """
    Cosine similarity between the job text and known scam / legit sentences.
    High scam_similarity → semantically resembles fraud postings even without
    exact keyword matches.
    """
    if _embedder is None:
        raise RuntimeError("Models not loaded.")

    text_emb  = _embedder.encode(text[:1000], convert_to_tensor=True)
    scam_sims = util.cos_sim(text_emb, _scam_embeddings)[0]
    legit_sims = util.cos_sim(text_emb, _legit_embeddings)[0]

    top_scam_idx  = int(torch.argmax(scam_sims))
    top_legit_idx = int(torch.argmax(legit_sims))

    return {
        "scam_similarity":  round(float(scam_sims.max()), 3),
        "legit_similarity": round(float(legit_sims.max()), 3),
        "scam_mean":        round(float(scam_sims.mean()), 3),
        "top_scam_match":   SCAM_SENTENCES[top_scam_idx],
        "top_legit_match":  LEGIT_SENTENCES[top_legit_idx],
    }


def analyze_sentiment(text: str) -> dict:
    """
    Scam postings tend to be either excessively positive (hype)
    or emotionally coercive. We detect hype language on top of
    standard sentiment.
    """
    if _sentiment is None:
        raise RuntimeError("Models not loaded.")

    result = _sentiment(text[:512], truncation=True)[0]

    hype_pattern = re.compile(
        r"\b(guarantee[d]?|100\s*%|risk.?free|unlimited earning|passive income"
        r"|life.?changing|dream job|exclusive opportunity|once.?in.?a.?lifetime"
        r"|you.?are.?selected|congratulations.*chosen|no experience.*earn"
        r"|selected candidate|offer letter ready)\b",
        re.I,
    )
    hype_matches = hype_pattern.findall(text)

    return {
        "sentiment":  result["label"],
        "confidence": round(result["score"], 3),
        "hype_count": len(hype_matches),
        "hype_terms": list(set(m if isinstance(m, str) else m[0] for m in hype_matches)),
        "is_hype":    len(hype_matches) >= 2,
    }


def analyze_toxicity(text: str) -> dict:
    """
    Detect coercive / manipulative language using toxic-bert.
    Manipulation score > 0.25 is flagged.
    """
    if _toxic is None:
        raise RuntimeError("Models not loaded.")

    results = _toxic(text[:512], truncation=True)[0]
    scores  = {r["label"]: round(r["score"], 3) for r in results}

    manipulation_score = max(
        scores.get("threat", 0),
        scores.get("insult", 0),
        scores.get("identity_hate", 0),
    )

    return {
        "scores":             scores,
        "manipulation_score": round(manipulation_score, 3),
        "is_manipulative":    manipulation_score > 0.25,
    }


def analyze_corporate_signals(text: str) -> dict:
    """
    7-point forensic analysis of corporate authenticity signals:

    1. Communication standards  – job ID, full name salutation, official domain
    2. Language quality         – grammar error detection
    3. Hiring process           – portal application, interview stages, shortlisting logic
    4. Generic personalization  – 'Dear Candidate' vs named greeting
    5. Psychological tactics    – urgency + opportunity combo pressure
    6. Location trust tricks    – real city/area name without verifiable meeting details
    7. Verification anchors     – careers link, recruiter signature, official email
    """

    # -----------------------------------------------------------------------
    # 1. Communication standards
    # -----------------------------------------------------------------------
    has_job_id = bool(re.search(
        r"\b(job\s*id|req(uisition)?\s*(no|#|id)|reference\s*(no|#|id)|position\s*id)\b",
        text, re.I,
    ))
    has_full_name_salutation = bool(re.search(
        r"\b(dear\s+[A-Z][a-z]+(\s+[A-Z][a-z]+)+)\b", text
    ))
    has_official_domain_email = bool(re.search(
        r"@(?!gmail|yahoo|hotmail|outlook|rediffmail|aol|proton|zoho)"
        r"([a-z0-9\-]+\.(com|org|in|net|io|co\.in))",
        text, re.I,
    ))
    comm_standard_score = sum([has_job_id, has_full_name_salutation, has_official_domain_email])
    # All three missing is the worst case
    comm_standards_missing = comm_standard_score == 0

    # -----------------------------------------------------------------------
    # 2. Language quality – grammar error signals
    # -----------------------------------------------------------------------
    grammar_error_patterns = [
        r"\bhow\s+you\s+expertise\b",          # "how you expertise aligns"
        r"\bmake\s+sure\s+carry\b",             # "make sure carry with"
        r"\bplease\s+do\s+the\s+needful\b",
        r"\byour\s+self\b",                      # "your self" instead of "yourself"
        r"\bkindly\s+revert\s+back\b",
        r"\bdo\s+the\s+reply\b",
        r"\bwe\s+are\s+here\s+by\b",            # "hereby" split
        r"\bexpierience\b",                      # common misspelling
        r"\brecieve\b",
        r"\boppertunity\b",
        r"\bimmidiately\b",
    ]
    grammar_errors_found = [
        p for p in grammar_error_patterns
        if re.search(p, text, re.I)
    ]
    has_grammar_errors = len(grammar_errors_found) > 0

    # -----------------------------------------------------------------------
    # 3. Hiring process mismatch
    # -----------------------------------------------------------------------
    mentions_portal_apply = bool(re.search(
        r"\b(apply\s+(on|via|through|at)\s+(our|the)?\s*(careers?|portal|website)|"
        r"submit\s+(your\s+)?application|careers?\.(com|in|page))\b",
        text, re.I,
    ))
    mentions_interview = bool(re.search(
        r"\b(interview|assessment|screening\s+round|technical\s+round|hr\s+round|"
        r"aptitude\s+test|written\s+test)\b",
        text, re.I,
    ))
    direct_shortlist_no_context = bool(re.search(
        r"\b(shortlisted|selected|chosen|you\s+have\s+been\s+selected)\b",
        text, re.I,
    )) and not mentions_portal_apply
    hiring_mismatch = direct_shortlist_no_context and not mentions_interview

    # -----------------------------------------------------------------------
    # 4. Generic personalization
    # -----------------------------------------------------------------------
    generic_salutation = bool(re.search(
        r"\b(dear\s+(candidate|applicant|sir|madam|sir\s*/?\s*madam|job\s+seeker))\b",
        text, re.I,
    ))

    # -----------------------------------------------------------------------
    # 5. Psychological pressure tactics – urgency + opportunity combo
    # -----------------------------------------------------------------------
    urgency_signals = re.findall(
        r"\b(urgent|urgently|deadline|last\s+date|limited\s+(seats?|slots?|openings?)|"
        r"act\s+now|respond\s+(by|before|immediately)|as\s+soon\s+as\s+possible|asap|"
        r"availability\s+before|before\s+deadline|today\s+only|expires?)\b",
        text, re.I,
    )
    opportunity_signals = re.findall(
        r"\b(we\s+believe|your\s+skills?|ideal\s+candidate|perfect\s+fit|great\s+opportunity|"
        r"exciting\s+role|rare\s+opportunity|growth\s+opportunity|unique\s+chance)\b",
        text, re.I,
    )
    pressure_combo = len(urgency_signals) >= 1 and len(opportunity_signals) >= 1

    # -----------------------------------------------------------------------
    # 6. Location trust trick – real-sounding location without verifiable anchor
    # -----------------------------------------------------------------------
    mentions_location = bool(re.search(
        r"\b(bangalore|bengaluru|mumbai|delhi|hyderabad|chennai|pune|kolkata|"
        r"noida|gurgaon|gurugram|whitefield|electronic\s*city|koramangala|"
        r"hsr\s*layout|indiranagar|marathahalli)\b",
        text, re.I,
    ))
    has_verifiable_meeting = bool(re.search(
        r"\b(gate\s+pass|visitor\s+id|hr\s+contact|contact\s+(person|name|no|number)|"
        r"reception|building\s+(no|number)|floor\s+no|landmark|maps?\.(google|apple)|"
        r"google\s+maps?)\b",
        text, re.I,
    ))
    location_trick = mentions_location and not has_verifiable_meeting

    # -----------------------------------------------------------------------
    # 7. Verification anchors missing
    # -----------------------------------------------------------------------
    has_careers_link = bool(re.search(
        r"(https?://)?(www\.)?[a-z0-9\-]+\.(com|in|io|org)/(careers?|jobs?|hiring)",
        text, re.I,
    ))
    has_recruiter_signature = bool(re.search(
        r"\b(regards|sincerely|warm\s+regards|best\s+regards)\b.*"
        r"\b([A-Z][a-z]+\s+[A-Z][a-z]+)\b",
        text, re.DOTALL | re.I,
    ))
    has_hr_contact = bool(re.search(
        r"\b(hr\s+(team|department|contact|manager|executive)|talent\s+acquisition|"
        r"recruiter|hiring\s+manager|contact\s+us\s+at)\b",
        text, re.I,
    ))
    verification_anchors_present = sum([has_careers_link, has_recruiter_signature, has_hr_contact])
    verification_anchors_missing = verification_anchors_present == 0

    # -----------------------------------------------------------------------
    # Composite risk bump from these 7 checks
    # -----------------------------------------------------------------------
    corporate_risk_flags = sum([
        comm_standards_missing,
        has_grammar_errors,
        hiring_mismatch,
        generic_salutation,
        pressure_combo,
        location_trick,
        verification_anchors_missing,
    ])

    return {
        # raw signals
        "has_job_id":                   has_job_id,
        "has_full_name_salutation":     has_full_name_salutation,
        "has_official_domain_email":    has_official_domain_email,
        "comm_standards_missing":       comm_standards_missing,
        "grammar_errors_found":         grammar_errors_found,
        "has_grammar_errors":           has_grammar_errors,
        "mentions_portal_apply":        mentions_portal_apply,
        "mentions_interview":           mentions_interview,
        "hiring_mismatch":              hiring_mismatch,
        "generic_salutation":           generic_salutation,
        "urgency_signals":              len(urgency_signals),
        "opportunity_signals":          len(opportunity_signals),
        "pressure_combo":               pressure_combo,
        "location_trick":               location_trick,
        "has_careers_link":             has_careers_link,
        "has_recruiter_signature":      has_recruiter_signature,
        "has_hr_contact":               has_hr_contact,
        "verification_anchors_missing": verification_anchors_missing,
        # summary
        "corporate_risk_flags":         corporate_risk_flags,
        "is_corporate_suspicious":      corporate_risk_flags >= 3,
    }


def analyze_linguistic_patterns(text: str) -> dict:
    """
    Deep linguistic analysis:
    - Promise-to-requirement ratio
    - Vagueness score
    - Salary anomaly detection
    - Company name vs free email mismatch
    - Writing quality signals
    """
    words      = text.split()
    word_count = len(words)

    # Specificity: professional job postings mention concrete responsibilities
    specificity_words = re.findall(
        r"\b(years?\s+experience|bachelor|master|mba|degree|proficient|"
        r"knowledge\s+of|responsible\s+for|manage|develop|analyse|report\s+to|"
        r"kpi|deliverable|collaborate|stakeholder|roadmap|sprint|agile|ci/cd)\b",
        text, re.I,
    )
    vagueness_score = max(0.0, 1.0 - len(specificity_words) / max(word_count / 25, 1))

    # Promise density
    benefit_words = re.findall(
        r"\b(earn|income|salary|pay|bonus|reward|profit|money|cash|free|"
        r"gift|prize|winning|lucky|selected|chosen)\b",
        text, re.I,
    )
    requirement_words = re.findall(
        r"\b(experience|skill|degree|qualification|responsible|manage|develop|"
        r"report|deliver|knowledge|proficiency|certification|portfolio)\b",
        text, re.I,
    )
    benefit_count     = len(benefit_words)
    requirement_count = len(requirement_words)
    promise_ratio     = benefit_count / max(requirement_count, 1)

    # Salary anomaly
    salary_anomaly = False
    salary_value   = None
    for match in re.finditer(r"[\$₹]\s*([\d,]+)", text):
        try:
            val = int(match.group(1).replace(",", ""))
            salary_value = val
            context = text[max(0, match.start()-40):match.end()+40].lower()
            if re.search(r"(per day|daily|a day)", context) and val > 1500:
                salary_anomaly = True
            if re.search(r"(per week|weekly)", context) and val > 8000:
                salary_anomaly = True
            if re.search(r"(per month|monthly)", context) and val > 60000:
                salary_anomaly = True
        except ValueError:
            pass

    # Contact mismatch: named company + free email
    has_company_name = bool(re.search(
        r"\b[A-Z][a-z]+\s+(Technologies|Solutions|Corp|Ltd|Inc|Pvt|Group|"
        r"Services|Systems|Consulting|Enterprises|Global|International)\b",
        text,
    ))
    has_free_email = bool(re.search(
        r"@(gmail|yahoo|hotmail|outlook|rediffmail|aol)\.", text, re.I
    ))
    contact_mismatch = has_company_name and has_free_email

    # Writing quality
    exclamation_count = text.count("!")
    caps_ratio        = sum(1 for c in text if c.isupper()) / max(len(text), 1)

    return {
        "word_count":        word_count,
        "vagueness_score":   round(vagueness_score, 3),
        "promise_ratio":     round(promise_ratio, 3),
        "benefit_count":     benefit_count,
        "requirement_count": requirement_count,
        "salary_anomaly":    salary_anomaly,
        "salary_value":      salary_value,
        "contact_mismatch":  contact_mismatch,
        "exclamation_count": exclamation_count,
        "caps_ratio":        round(caps_ratio, 3),
        "is_vague":          vagueness_score > 0.70,
        "is_promise_heavy":  promise_ratio > 2.5,
        "is_low_quality":    exclamation_count > 3 or caps_ratio > 0.15,
    }


# ---------------------------------------------------------------------------
# Forensic explanation builder
# ---------------------------------------------------------------------------

def build_explanation(
    classification:    dict,
    semantic:          dict,
    sentiment_data:    dict,
    toxicity:          dict,
    linguistic:        dict,
    corporate_signals: dict,
    risk_score:        int,
) -> str:
    parts = []

    # 1. Classifier verdict
    label = classification["label"]
    conf  = classification["score"]
    all_scores = classification.get("all", [])
    score_str = ", ".join(f"{l}: {s*100:.0f}%" for l, s in all_scores)
    parts.append(
        f"The AI classifier identified this as '{label}' "
        f"with {conf*100:.0f}% confidence (full breakdown — {score_str})."
    )

    # 2. Semantic similarity
    scam_sim  = semantic["scam_similarity"]
    legit_sim = semantic["legit_similarity"]
    if scam_sim > 0.50:
        parts.append(
            f"Semantic embedding analysis detected {scam_sim*100:.0f}% cosine similarity "
            f"to known fraud postings. The closest scam template match was: "
            f"\"{semantic['top_scam_match']}\""
        )
    elif legit_sim > 0.55:
        parts.append(
            f"Semantic analysis found {legit_sim*100:.0f}% similarity to verified "
            f"legitimate job postings, which is a positive signal."
        )
    else:
        parts.append(
            f"Semantic similarity: {scam_sim*100:.0f}% to scam templates, "
            f"{legit_sim*100:.0f}% to legitimate postings."
        )

    # 3. Linguistic forensics
    ling = linguistic
    if ling["is_promise_heavy"]:
        parts.append(
            f"Linguistic analysis found a promise-to-requirement ratio of "
            f"{ling['promise_ratio']:.1f}x ({ling['benefit_count']} reward/money "
            f"words vs {ling['requirement_count']} job-requirement words). "
            f"Legitimate postings are requirement-heavy; scam postings are promise-heavy."
        )
    if ling["is_vague"]:
        parts.append(
            f"The posting scored {ling['vagueness_score']*100:.0f}% on the vagueness "
            f"index — it lacks specific skills, responsibilities or qualifications "
            f"that real employers always define."
        )
    if ling["salary_anomaly"]:
        parts.append(
            f"The stated compensation (value: {ling['salary_value']:,}) is a "
            f"statistical outlier for its payment frequency — unrealistic salary "
            f"claims are among the most reliable scam indicators."
        )
    if ling["contact_mismatch"]:
        parts.append(
            "Entity mismatch detected: a formal company name is mentioned, but the "
            "contact email uses a free consumer domain (Gmail/Yahoo). Legitimate "
            "companies universally use their own email domain for hiring."
        )
    if ling["is_low_quality"]:
        parts.append(
            f"Writing quality signals: {ling['exclamation_count']} exclamation marks, "
            f"capitalisation ratio {ling['caps_ratio']*100:.1f}% — statistically "
            f"associated with low-credibility listings."
        )

    # 4. Sentiment / hype
    if sentiment_data["is_hype"]:
        hype_terms = ", ".join(f'"{t}"' for t in sentiment_data["hype_terms"][:4])
        parts.append(
            f"Hype/manipulation language detected ({sentiment_data['hype_count']} instances): "
            f"{hype_terms}. This emotional language bypasses critical thinking "
            f"and is a hallmark of social-engineering fraud."
        )

    # 5. Toxicity
    if toxicity["is_manipulative"]:
        parts.append(
            f"The toxicity model flagged coercive language patterns "
            f"(manipulation score: {toxicity['manipulation_score']*100:.0f}%). "
            f"Scammers often use pressure and fear to prevent applicants from pausing to verify."
        )

    # 6. Corporate authenticity signals (7-point forensic check)
    cs = corporate_signals
    if cs["is_corporate_suspicious"]:
        flag_details = []
        if cs["comm_standards_missing"]:
            missing = []
            if not cs["has_job_id"]:
                missing.append("no Job ID / requisition number")
            if not cs["has_full_name_salutation"]:
                missing.append("no full-name salutation")
            if not cs["has_official_domain_email"]:
                missing.append("no official company domain email")
            flag_details.append(
                f"Communication standards violated — {', '.join(missing)}. "
                f"Verified enterprise hirers always include these in outreach."
            )
        if cs["has_grammar_errors"]:
            flag_details.append(
                f"Language quality red flag: grammar error patterns detected "
                f"(e.g. constructs like 'how you expertise aligns', 'make sure carry'). "
                f"Large companies never send poorly written hiring emails."
            )
        if cs["hiring_mismatch"]:
            flag_details.append(
                "Hiring process mismatch: the email claims you are 'shortlisted' "
                "without referencing any portal application, and skips standard "
                "interview/assessment stages entirely."
            )
        if cs["generic_salutation"]:
            flag_details.append(
                "Generic salutation ('Dear Candidate') detected. Real ATS-driven "
                "recruiters address applicants by full name; bulk-scam mailers do not."
            )
        if cs["pressure_combo"]:
            flag_details.append(
                f"Psychological pressure tactics: {cs['urgency_signals']} urgency "
                f"signal(s) combined with {cs['opportunity_signals']} flattery / "
                f"opportunity signal(s). This urgency + validation combo is a "
                f"classic social-engineering technique to prevent verification."
            )
        if cs["location_trick"]:
            flag_details.append(
                "Location authenticity trick: a real city or area is mentioned to "
                "build trust, but no verifiable meeting details are provided "
                "(no HR contact name, gate-pass info, building number, or map link)."
            )
        if cs["verification_anchors_missing"]:
            flag_details.append(
                "Verification anchors absent: no clickable careers-page URL, no "
                "named recruiter signature, and no HR department contact — all of "
                "which genuine companies always include."
            )
        if flag_details:
            parts.append(
                f"Corporate forensics raised {cs['corporate_risk_flags']}/7 flags: "
                + " | ".join(flag_details)
            )

    # 7. Final recommendation
    if risk_score >= 51:
        parts.append(
            "⛔ Final Recommendation: HIGH RISK — Do not apply. Do not pay any fee, "
            "share Aadhaar/PAN/bank details, or respond to this contact."
        )
    elif risk_score >= 21:
        parts.append(
            "⚠️ Final Recommendation: MODERATE RISK — Verify this company independently "
            "via LinkedIn, MCA portal, or official website before proceeding."
        )
    else:
        parts.append(
            "✅ Final Recommendation: LOW RISK — This posting appears legitimate. "
            "Standard due diligence (verify the company website, cross-check on LinkedIn) is still advised."
        )

    return " ".join(parts)
