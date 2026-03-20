import json
import time
import re
from typing import Optional
from langchain_ollama import OllamaLLM
from app.core.config import get_settings
from app.core.logging import get_logger
from app.models.review import ReviewPersona
from app.agent.prompts import build_review_prompt

logger = get_logger(__name__)
settings = get_settings()


def _parse_llm_output(raw: str) -> Optional[dict]:
    """Robustly extract JSON from LLM output, handling markdown fences."""
    text = raw.strip()
    # Strip markdown fences if present
    fence_match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, re.DOTALL)
    if fence_match:
        text = fence_match.group(1)
    # Find the first top-level JSON object
    brace_match = re.search(r"\{.*\}", text, re.DOTALL)
    if brace_match:
        text = brace_match.group(0)
    try:
        return json.loads(text)
    except json.JSONDecodeError as e:
        logger.error("json_parse_failed", error=str(e), raw_snippet=raw[:200])
        return None


def _validate_output(data: dict) -> dict:
    """Ensure the output has the required fields with safe defaults."""
    return {
        "summary": str(data.get("summary", "Review completed.")),
        "issues": [
            {
                "severity": i.get("severity", "suggestion"),
                "filename": i.get("filename", "unknown"),
                "line": int(i.get("line", 1)),
                "title": str(i.get("title", "Issue found"))[:100],
                "body": str(i.get("body", "")),
            }
            for i in data.get("issues", [])
            if isinstance(i, dict)
        ][:10],
        "positives": [str(p) for p in data.get("positives", [])[:5]],
    }


def run_review(
    diff: str,
    linter_findings: list[dict],
    persona: ReviewPersona,
    pr_title: str = "",
    max_retries: int = 3,
) -> Optional[dict]:
    """
    Run the LLM review with retry logic on parse failures.
    Returns validated review dict or None on complete failure.
    """
    llm = OllamaLLM(
        base_url=settings.OLLAMA_BASE_URL,
        model=settings.OLLAMA_MODEL,
        temperature=0.1,
        format="json",
    )

    system_prompt, user_message = build_review_prompt(
        diff=diff,
        linter_findings=linter_findings,
        persona=persona,
        pr_title=pr_title,
    )

    full_prompt = f"{system_prompt}\n\n{user_message}"

    for attempt in range(1, max_retries + 1):
        logger.info("llm_review_attempt", attempt=attempt, persona=persona)
        start = time.time()

        try:
            raw_output = llm.invoke(full_prompt)
            latency_ms = int((time.time() - start) * 1000)
            logger.info("llm_response_received", latency_ms=latency_ms, chars=len(raw_output))

            parsed = _parse_llm_output(raw_output)
            if parsed is None:
                logger.warning("parse_failed_retrying", attempt=attempt)
                if attempt < max_retries:
                    # Append correction hint to prompt on retry
                    full_prompt += "\n\nIMPORTANT: Your previous response was not valid JSON. Return ONLY a JSON object."
                continue

            validated = _validate_output(parsed)
            validated["_meta"] = {
                "latency_ms": latency_ms,
                "attempt": attempt,
                "tokens_estimated": len(full_prompt.split()) + len(raw_output.split()),
            }
            logger.info(
                "review_complete",
                issues=len(validated["issues"]),
                latency_ms=latency_ms,
            )
            return validated

        except Exception as e:
            logger.error("llm_call_failed", attempt=attempt, error=str(e))
            if attempt == max_retries:
                return None
            time.sleep(2 ** attempt)

    return None