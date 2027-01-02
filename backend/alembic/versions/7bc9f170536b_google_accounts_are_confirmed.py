"""google accounts are confirmed

Somebody who signed up with an email, did not type the code, and came back with Google under the same address went on as
"not confirmed". Google had confirmed it. The password goes, as it does from now on: nobody had proved who chose it, and
these people log in with Google.

Revision ID: 7bc9f170536b
Revises: 5e7e02dc24b6
Create Date: 2027-01-02 06:20:26.480293

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '7bc9f170536b'
down_revision: Union[str, None] = '5e7e02dc24b6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        "UPDATE users SET is_verified = true, hashed_password = NULL "
        "WHERE google_id IS NOT NULL AND NOT is_verified AND deleted_at IS NULL"
    )


def downgrade() -> None:
    # Who they were is not known any more, and they are confirmed.
    pass
