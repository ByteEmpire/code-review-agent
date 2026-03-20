import redis as redis_client
from app.core.config import get_settings
from app.core.logging import get_logger

logger = get_logger(__name__)
settings = get_settings()

_redis = redis_client.Redis.from_url(settings.REDIS_URL, decode_responses=True)


def is_rate_limited(repo_full_name: str, pr_number: int) -> bool:
    """
    Returns True if this repo+PR was already reviewed within RATE_LIMIT_SECONDS.
    Uses a Redis key with TTL as the rate limit mechanism.
    """
    key = f"rate_limit:{repo_full_name}:{pr_number}"
    exists = _redis.exists(key)
    if exists:
        ttl = _redis.ttl(key)
        logger.info("rate_limited", repo=repo_full_name, pr=pr_number, ttl_remaining=ttl)
        return True
    _redis.setex(key, settings.RATE_LIMIT_SECONDS, "1")
    return False


def clear_rate_limit(repo_full_name: str, pr_number: int) -> None:
    key = f"rate_limit:{repo_full_name}:{pr_number}"
    _redis.delete(key)
    logger.info("rate_limit_cleared", repo=repo_full_name, pr=pr_number)