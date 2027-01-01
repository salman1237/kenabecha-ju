"""restored notifications

Revision ID: a00a37a08d2d
Revises: 9bd79b81d178
Create Date: 2027-01-01 16:45:49.014542

"""
from typing import Sequence, Union

from alembic import op


# revision identifiers, used by Alembic.
revision: str = 'a00a37a08d2d'
down_revision: Union[str, None] = '9bd79b81d178'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Alembic does not see new enum values. Nothing in this transaction uses it, which Postgres would refuse.
    op.execute("ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'restored'")


def downgrade() -> None:
    # Postgres cannot drop a value from an enum, and one that nobody uses does no harm.
    pass
