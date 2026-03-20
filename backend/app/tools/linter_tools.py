import subprocess
import tempfile
import os
import json
from typing import Optional
from app.core.logging import get_logger

logger = get_logger(__name__)


def _detect_language(filename: str) -> Optional[str]:
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    mapping = {
        "py": "python",
        "js": "javascript",
        "ts": "typescript",
        "jsx": "javascript",
        "tsx": "typescript",
    }
    return mapping.get(ext)


def run_pylint_on_snippet(code: str, filename: str = "snippet.py") -> dict:
    """Run pylint on a Python code snippet and return structured results."""
    with tempfile.NamedTemporaryFile(
        mode="w", suffix=".py", delete=False, encoding="utf-8"
    ) as f:
        f.write(code)
        tmp_path = f.name

    try:
        result = subprocess.run(
            [
                "pylint",
                tmp_path,
                "--output-format=json",
                "--disable=C0114,C0115,C0116",  # ignore missing docstrings
                "--score=no",
            ],
            capture_output=True,
            text=True,
            timeout=30,
        )
        issues = []
        if result.stdout.strip():
            raw = json.loads(result.stdout)
            for item in raw:
                issues.append({
                    "line": item.get("line", 0),
                    "column": item.get("column", 0),
                    "type": item.get("type", "convention"),
                    "message": item.get("message", ""),
                    "symbol": item.get("symbol", ""),
                })
        return {"language": "python", "issues": issues, "error": None}
    except subprocess.TimeoutExpired:
        logger.warning("pylint_timeout", filename=filename)
        return {"language": "python", "issues": [], "error": "timeout"}
    except Exception as e:
        logger.error("pylint_error", error=str(e))
        return {"language": "python", "issues": [], "error": str(e)}
    finally:
        os.unlink(tmp_path)


def extract_added_code_from_diff(diff: str, filename: str) -> str:
    """Extract only the added lines (+) from a diff for a specific file."""
    lines = []
    in_file = False
    for line in diff.splitlines():
        if line.startswith("diff --git") and filename in line:
            in_file = True
            continue
        if line.startswith("diff --git") and in_file:
            break
        if in_file and line.startswith("+") and not line.startswith("+++"):
            lines.append(line[1:])
    return "\n".join(lines)


def lint_diff(diff: str, changed_files: list[dict]) -> list[dict]:
    """Run linting on all changed Python files in a diff and return findings."""
    all_findings = []
    for file_info in changed_files:
        filename = file_info.get("filename", "")
        lang = _detect_language(filename)
        if lang != "python":
            continue
        code = extract_added_code_from_diff(diff, filename)
        if not code.strip():
            continue
        result = run_pylint_on_snippet(code, filename)
        for issue in result.get("issues", []):
            all_findings.append({
                "filename": filename,
                **issue,
            })
    return all_findings