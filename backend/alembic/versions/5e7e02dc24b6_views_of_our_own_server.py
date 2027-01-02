"""views of our own server

The website asks the API for a listing when it builds the page, and until now that counted as a view by somebody at the
address of its container. Those rows get "s:" in front instead of "a:", so they count nowhere. None is deleted, and
what sellers see (listings.view_count) stays as it is.

Revision ID: 5e7e02dc24b6
Revises: d8ab225d19b7
Create Date: 2027-01-02 03:37:45.034475

"""
import hashlib
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

from app.core.config import get_settings


# revision identifiers, used by Alembic.
revision: str = '5e7e02dc24b6'
down_revision: Union[str, None] = 'd8ab225d19b7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _own_keys() -> set[str]:
    """Every key that the website itself could have had: Node, at any address of Docker's network for the services."""
    secret = get_settings().JWT_SECRET_KEY
    return {
        "a:" + hashlib.sha256(f"10.0.{i >> 8}.{i & 255}|node|{secret}".encode()).hexdigest()[:60] for i in range(65536)
    }


def upgrade() -> None:
    conn = op.get_bind()
    there = conn.execute(sa.text("SELECT DISTINCT viewer_key FROM listing_views WHERE viewer_key LIKE 'a:%'")).scalars()
    keys = _own_keys()
    if own := [key for key in there if key in keys]:
        conn.execute(
            sa.text("UPDATE listing_views SET viewer_key = 's:' || substr(viewer_key, 3) WHERE viewer_key = ANY(:own)"),
            {"own": own},
        )


def downgrade() -> None:
    op.execute("UPDATE listing_views SET viewer_key = 'a:' || substr(viewer_key, 3) WHERE viewer_key LIKE 's:%'")
