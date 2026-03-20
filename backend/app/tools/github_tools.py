import httpx
from typing import Optional
from app.core.config import get_settings
from app.core.logging import get_logger

logger = get_logger(__name__)
settings = get_settings()

GITHUB_API = "https://api.github.com"

HEADERS = {
    "Authorization": f"Bearer {settings.GITHUB_TOKEN}",
    "Accept": "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
}


async def fetch_pr_diff(repo_full_name: str, pr_number: int) -> Optional[str]:
    url = f"{GITHUB_API}/repos/{repo_full_name}/pulls/{pr_number}"
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.get(
            url,
            headers={**HEADERS, "Accept": "application/vnd.github.v3.diff"},
        )
        if resp.status_code != 200:
            logger.error("fetch_pr_diff_failed", status=resp.status_code, url=url)
            return None
        return resp.text


async def fetch_pr_files(repo_full_name: str, pr_number: int) -> list[dict]:
    url = f"{GITHUB_API}/repos/{repo_full_name}/pulls/{pr_number}/files"
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.get(url, headers=HEADERS)
        if resp.status_code != 200:
            logger.error("fetch_pr_files_failed", status=resp.status_code)
            return []
        return resp.json()


async def fetch_file_content(repo_full_name: str, file_path: str, ref: str) -> Optional[str]:
    url = f"{GITHUB_API}/repos/{repo_full_name}/contents/{file_path}?ref={ref}"
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.get(url, headers=HEADERS)
        if resp.status_code != 200:
            return None
        data = resp.json()
        if data.get("encoding") == "base64":
            import base64
            return base64.b64decode(data["content"]).decode("utf-8", errors="replace")
        return None


async def post_pr_review(
    repo_full_name: str,
    pr_number: int,
    commit_sha: str,
    comments: list[dict],
    summary: str,
) -> bool:
    """
    Post a review with inline comments to a GitHub PR.
    comments: list of {path, line, body}
    """
    url = f"{GITHUB_API}/repos/{repo_full_name}/pulls/{pr_number}/reviews"

    valid_comments = [c for c in comments if c.get("path") and c.get("line") and c.get("body")]

    payload = {
        "commit_id": commit_sha,
        "body": summary,
        "event": "COMMENT",
        "comments": valid_comments,
    }

    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(url, headers=HEADERS, json=payload)
        if resp.status_code not in (200, 201):
            logger.error(
                "post_review_failed",
                status=resp.status_code,
                body=resp.text[:300],
            )
            return False
        logger.info("review_posted", pr=pr_number, repo=repo_full_name)
        return True


async def get_pr_details(repo_full_name: str, pr_number: int) -> Optional[dict]:
    url = f"{GITHUB_API}/repos/{repo_full_name}/pulls/{pr_number}"
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.get(url, headers=HEADERS)
        if resp.status_code != 200:
            return None
        return resp.json()