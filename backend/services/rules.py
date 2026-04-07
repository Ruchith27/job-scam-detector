"""
Rule Engine
===========
Deterministic, pattern-based risk scoring.

Each rule inspects the raw job-posting text and returns:
  - A FlagItem-compatible dict  (label, detail, type)
  - A numeric risk contribution

Risk levels (cumulative):
   0–20   → Safe
  21–50   → Suspicious
  51–100  → Scam
"""

import re
from dataclasses import dataclass


@dataclass
class RuleFlag:
    label:  str
    detail: str
    type:   str          # "danger" | "warning" | "safe"
    score:  int          # risk points contributed by this flag


# ---------------------------------------------------------------------------
# Individual rule functions
# ---------------------------------------------------------------------------

def _check_money_request(text: str) -> RuleFlag | None:
    patterns = [
        r"\bpay\s+(a\s+)?fee\b",
        r"\bregistration\s+fee\b",
        r"\bsecurity\s+deposit\b",
        r"\bpurchase\s+(a\s+)?kit\b",
        r"\bwire\s+transfer\b",
        r"\bsend\s+money\b",
        r"\badvance\s+payment\b",
        r"\brefundable\s+deposit\b",
    ]
    for pat in patterns:
        if re.search(pat, text, re.IGNORECASE):
            return RuleFlag(
                label="Requests money or payment from applicant",
                detail=(
                    "Legitimate employers never ask candidates to pay fees, "
                    "purchase kits, or make deposits before or during hiring. "
                    "This is a major red flag."
                ),
                type="danger",
                score=30,
            )
    return None


def _check_free_email(text: str) -> RuleFlag | None:
    pattern = r"[\w.\-+]+@(gmail|yahoo|hotmail|outlook|aol|protonmail|mail|yandex)\.com"
    if re.search(pattern, text, re.IGNORECASE):
        return RuleFlag(
            label="Contact email uses a free provider (Gmail/Yahoo/etc.)",
            detail=(
                "Established companies use their own domain emails. "
                "A Gmail, Yahoo, or Hotmail address as the only contact is "
                "a common sign of a fraudulent posting."
            ),
            type="danger",
            score=20,
        )
    return None


def _check_unrealistic_salary(text: str) -> RuleFlag | None:
    # Detect very high salary numbers (absolute value > 500k USD or > 1 Cr INR)
    # or explicit "no experience required" + high pay phrases
    patterns = [
        r"\$\s*[5-9]\d{2},\d{3}",           # $500k–$999k
        r"\$\s*[1-9]\d{3},\d{3}",            # $1M+
        r"₹\s*[1-9]\d{1,2}\s*(lakh|lac|cr)", # ₹10L+ / ₹1Cr+
        r"earn\s+(up\s+to\s+)?\$\s*[5-9]\d{2}",  # earn up to $500/day
        r"(daily|weekly)\s+(income|earning)\s+of\s+\$",
        r"no\s+experience\s+(required|needed).{0,80}(high|great|excellent)\s+(pay|salary|income)",
    ]
    for pat in patterns:
        if re.search(pat, text, re.IGNORECASE):
            return RuleFlag(
                label="Salary or earnings claim appears unrealistic",
                detail=(
                    "Unusually high compensation or 'earn $X/day with no experience' "
                    "language is a classic scam tactic designed to attract desperate "
                    "job seekers."
                ),
                type="danger",
                score=20,
            )
    return None


def _check_urgency(text: str) -> RuleFlag | None:
    patterns = [
        r"\burgent(ly)?\b",
        r"\bimmediate\s+(start|joining|hire)\b",
        r"\blimited\s+(seats?|spots?|positions?|slots?)\b",
        r"\bhiring\s+now\b",
        r"\bapply\s+(today|immediately|asap|right\s+now)\b",
        r"\bdon.t\s+(miss|wait)\b",
        r"\blast\s+(chance|few\s+seats?)\b",
    ]
    for pat in patterns:
        if re.search(pat, text, re.IGNORECASE):
            return RuleFlag(
                label="Uses urgency or pressure tactics",
                detail=(
                    "Phrases like 'apply immediately', 'limited seats', or 'urgent hiring' "
                    "are pressure tactics used to prevent applicants from researching the "
                    "company or consulting others."
                ),
                type="warning",
                score=10,
            )
    return None


def _check_missing_company(text: str) -> RuleFlag | None:
    # Heuristic: very short text with no ORG-like words
    has_company_hint = bool(
        re.search(
            r"\b(company|corporation|corp|ltd|llc|inc|pvt|solutions|technologies|services|group)\b",
            text,
            re.IGNORECASE,
        )
    )
    if not has_company_hint and len(text) < 600:
        return RuleFlag(
            label="No clear company name or identity",
            detail=(
                "The posting does not mention a verifiable company name. "
                "Scam postings often omit company details to avoid scrutiny."
            ),
            type="warning",
            score=20,
        )
    return None


def _check_work_from_home_vague(text: str) -> RuleFlag | None:
    patterns = [
        r"work\s+from\s+home.{0,60}(no\s+experience|easy\s+money|part[\s-]time)",
        r"(easy|simple)\s+(online\s+)?work\s+from\s+home",
        r"make\s+money\s+(online|at\s+home)\s+fast",
    ]
    for pat in patterns:
        if re.search(pat, text, re.IGNORECASE):
            return RuleFlag(
                label="Vague 'easy work from home' language",
                detail=(
                    "Generic work-from-home claims combined with 'easy money' or "
                    "'no experience needed' are hallmarks of data-entry and reshipping scams."
                ),
                type="warning",
                score=10,
            )
    return None


def _check_personal_info_request(text: str) -> RuleFlag | None:
    patterns = [
        r"\b(aadhar|aadhaar|social\s+security|ssn|pan\s+card|passport\s+number)\b",
        r"send\s+(us\s+)?(your\s+)?(bank\s+details|account\s+number|credit\s+card)",
    ]
    for pat in patterns:
        if re.search(pat, text, re.IGNORECASE):
            return RuleFlag(
                label="Asks for sensitive personal / financial information upfront",
                detail=(
                    "Requests for Aadhaar, SSN, bank details, or passport numbers "
                    "in a job advertisement are a serious identity theft risk."
                ),
                type="danger",
                score=30,
            )
    return None


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

_RULES = [
    _check_money_request,
    _check_free_email,
    _check_unrealistic_salary,
    _check_urgency,
    _check_missing_company,
    _check_work_from_home_vague,
    _check_personal_info_request,
]


def apply_rules(text: str) -> tuple[list[dict], int]:
    """
    Run all rules against the text.

    Returns
    -------
    flags : list[dict]
        Each dict has keys: label, detail, type  (matches FlagItem schema).
    total_score : int
        Cumulative risk score (capped at 100).
    """
    flags       = []
    total_score = 0

    for rule_fn in _RULES:
        result = rule_fn(text)
        if result is not None:
            flags.append(
                {
                    "label":  result.label,
                    "detail": result.detail,
                    "type":   result.type,
                }
            )
            total_score += result.score

    total_score = min(total_score, 100)
    return flags, total_score


def score_to_decision(score: int) -> str:
    """Map a numeric risk score to a human-readable decision label."""
    if score <= 20:
        return "Safe"
    if score <= 50:
        return "Suspicious"
    return "Scam"
