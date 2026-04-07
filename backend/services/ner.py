"""
NER Service
===========
Uses dslim/bert-base-NER to extract named entities from job text.

Focuses on:
  - ORG  → Company / Organisation
  - PER  → Person names
  - LOC  → Location
  - MISC → Miscellaneous (catches some salary / benefit mentions)

The pipeline is loaded ONCE via load_models() in ai.py and shared,
but NER has its own lazy singleton here for flexibility.
"""

from transformers import pipeline

_ner_pipeline = None

NER_MODEL = "dslim/bert-base-NER"

# Entity groups we care about for scam detection
RELEVANT_GROUPS = {"ORG", "PER", "LOC", "MISC"}


def _get_ner():
    """Return a cached NER pipeline; create on first call."""
    global _ner_pipeline
    if _ner_pipeline is None:
        _ner_pipeline = pipeline(
            "ner",
            model=NER_MODEL,
            aggregation_strategy="simple",   # merge sub-word tokens
            device=-1,
        )
    return _ner_pipeline


def extract_entities(text: str) -> list[dict]:
    """
    Run NER on the given text and return a deduplicated list of entities.

    Each entity is a dict with keys:
        word         : str   — the entity surface form
        entity_group : str   — e.g. "ORG", "PER", "LOC", "MISC"
        score        : float — confidence

    Only entities with score > 0.80 are included.
    """
    ner = _get_ner()

    # Truncate so BERT's 512-token limit is not exceeded
    truncated = text[:1000]

    raw = ner(truncated)

    import re as _re

    cleaned = []

    for ent in raw:
        group = ent.get("entity_group", "")
        word  = ent.get("word", "").strip()
        score = ent.get("score", 0.0)

        if group not in RELEVANT_GROUPS:
            continue
        if score < 0.80:
            continue

        # ── Clean up BERT WordPiece artefacts ─────────────────────────────
        # Remove "##" continuation prefixes left by imperfect aggregation
        word = word.replace("##", "").strip()
        # Collapse any irregular internal whitespace
        word = _re.sub(r"\s+", " ", word).strip()
        # Drop lone punctuation / single characters
        if not word or len(word) < 2:
            continue

        # Title-case person names
        if group == "PER":
            word = word.title()

        cleaned.append({"word": word, "entity_group": group, "score": round(float(score), 3)})

    # ── Deduplicate: prefer longer / higher-scored version of same entity ──
    # Key = (group, normalised_lower). If two entries share the same group
    # and one normalised form is a substring of the other, keep the longer one.
    def _norm(w: str) -> str:
        return _re.sub(r"\s+", "", w).lower()

    kept: list[dict] = []
    for candidate in cleaned:
        cn  = _norm(candidate["word"])
        cg  = candidate["entity_group"]
        dominated = False
        for existing in kept:
            if existing["entity_group"] != cg:
                continue
            en = _norm(existing["word"])
            # candidate is a sub-string of something already kept → skip
            if cn in en:
                dominated = True
                break
            # existing is a sub-string of candidate → replace existing
            if en in cn:
                existing["word"]  = candidate["word"]
                existing["score"] = max(existing["score"], candidate["score"])
                dominated = True
                break
        if not dominated:
            kept.append(candidate)

    # Final exact-duplicate pass (same group + same word)
    seen:   set  = set()
    result: list = []
    for ent in kept:
        key = (ent["entity_group"], ent["word"].lower())
        if key in seen:
            continue
        seen.add(key)
        result.append(ent)

    return result