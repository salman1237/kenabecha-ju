"""listings no longer expire

Revision ID: a0e94a4081af
Revises: d56518fa296d
Create Date: 2026-12-28 06:58:06.514282

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a0e94a4081af'
down_revision: Union[str, None] = 'd56518fa296d'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Brings back what only time took down. Sold, paused and removed listings stay as they are.
    # Compared as text: on an empty database 'expired' was added in this same transaction, and Postgres refuses to use it.
    op.execute("UPDATE listings SET status = 'active' WHERE status::text = 'expired' AND deleted_at IS NULL")
    op.execute("UPDATE listings SET expires_at = NULL WHERE expires_at IS NOT NULL")


def downgrade() -> None:
    # Which ones had expired is not known any more.
    pass
