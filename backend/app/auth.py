import os
import secrets

from fastapi import Header, HTTPException


def require_admin(x_admin_key: str = Header(default="")):
    """Writes are disabled unless ADMIN_API_KEY is set and the request sends it."""
    expected = os.getenv("ADMIN_API_KEY", "")
    if not expected or not secrets.compare_digest(x_admin_key.encode(), expected.encode()):
        raise HTTPException(status_code=403, detail="Admin key required")
