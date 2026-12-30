"""phone app on the home page

Revision ID: e14522b34063
Revises: c50f3dab48fd
Create Date: 2026-12-30 04:09:16.536782

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e14522b34063'
down_revision: Union[str, None] = 'c50f3dab48fd'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


OLD = "'hero', 'stats', 'top_products', 'latest_listings', 'featured_shops', 'categories', 'how_it_works', 'reviews', 'cta', 'newsletter'"


def _values(values: str) -> None:
    # A new type instead of ADD VALUE: Postgres does not let the same transaction use an added value, and the row
    # below needs it. The table has a handful of rows.
    op.execute("ALTER TYPE section_type RENAME TO section_type_old")
    op.execute(f"CREATE TYPE section_type AS ENUM ({values})")
    op.execute(
        "ALTER TABLE page_sections ALTER COLUMN section_type TYPE section_type USING section_type::text::section_type"
    )
    op.execute("DROP TYPE section_type_old")


def upgrade() -> None:
    _values(f"{OLD}, 'phone_app'")

    # After the newest listings, wherever the admins have put those; at the end when they are gone.
    connection = op.get_bind()
    place = connection.execute(
        sa.text(
            "SELECT COALESCE((SELECT max(sort_order) FROM page_sections WHERE section_type = 'latest_listings'),"
            " (SELECT max(sort_order) FROM page_sections), -1) + 1"
        )
    ).scalar_one()
    connection.execute(
        sa.text("UPDATE page_sections SET sort_order = sort_order + 1 WHERE sort_order >= :place"), {"place": place}
    )
    connection.execute(
        sa.text(
            "INSERT INTO page_sections (id, key, section_type, sort_order, is_active, settings)"
            " VALUES (gen_random_uuid(), 'phone-app', 'phone_app', :place, true, '{}')"
        ),
        {"place": place},
    )


def downgrade() -> None:
    op.execute("DELETE FROM page_sections WHERE section_type = 'phone_app'")
    _values(OLD)
