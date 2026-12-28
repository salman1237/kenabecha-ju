"""warning notifications

Revision ID: d56518fa296d
Revises: d3f8a2c6e5b1
Create Date: 2026-12-28 04:58:41.181292

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd56518fa296d'
down_revision: Union[str, None] = 'd3f8a2c6e5b1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Alembic does not see enum values. Safe inside the transaction, because nothing here uses the new one yet.
    op.execute("ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'warning'")


def downgrade() -> None:
    # Postgres cannot take an enum value back, and rows may use it by now.
    pass
