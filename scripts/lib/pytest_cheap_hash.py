"""Pytest plugin used by scripts/test.mjs.

Argon2 is expensive on purpose, which made password hashing about 78% of the suite. Tests need it
to be correct, not slow: same algorithm, same code path, lowest cost. CI keeps the real cost.
"""


def pytest_sessionstart(session):
    # Imported here, not at the top: conftest.py must set DATABASE_URL before anything imports `app`.
    from app.core.security import pwd_context

    pwd_context.update(argon2__time_cost=1, argon2__memory_cost=8, argon2__parallelism=1)
