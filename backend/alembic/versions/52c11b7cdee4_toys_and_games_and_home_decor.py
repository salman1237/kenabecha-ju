"""toys and games and home decor

Toys had no place at all. Home decor belongs to living, next to furniture. A category that somebody made by hand
under the same slug meanwhile stays as it is.

Revision ID: 52c11b7cdee4
Revises: e14522b34063
Create Date: 2026-12-30 12:00:00.000000

"""
import uuid
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '52c11b7cdee4'
down_revision: Union[str, None] = 'e14522b34063'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

CHILDREN = [
    ("Soft Toys", "soft-toys"),
    ("Board Games & Puzzles", "board-games-puzzles"),
    ("Collectibles", "collectibles"),
]

# Listings of the live site that waited for these categories. On any other database none of them exists.
DECOR = ["c56a5e6d-953c-4f62-a85d-381a858a5d7d"]  # Mirror Wall Hanging, its seller had typed "Room Decor"
COLLECTIBLES = [  # they lie in "Other"
    "c1462e4c-b8e8-47d6-8295-ed954dbac083",  # 1 poisa coin of Bangladesh
    "cf9b6c15-c5c2-4e45-8d90-c4cd8860055e",  # 1 taka banknote of Bangladesh
    "784c0ddd-02ed-44fc-96be-dcf99431be5e",  # 4 different coins of Tajikistan
]


def upgrade() -> None:
    conn = op.get_bind()

    def find(slug: str):
        return conn.execute(sa.text("SELECT id FROM categories WHERE slug = :s"), {"s": slug}).scalar()

    def add(name: str, slug: str, parent, order: int, icon: str | None = None):
        if (there := find(slug)) is not None:
            return there
        new = uuid.uuid4()
        conn.execute(
            sa.text(
                "INSERT INTO categories (id, name, slug, icon, parent_id, sort_order) "
                "VALUES (:id, :name, :slug, :icon, :parent, :sort)"
            ),
            {"id": new, "name": name, "slug": slug, "icon": icon, "parent": parent, "sort": order},
        )
        return new

    if find("toys-games") is None:
        # The catch-all stays last.
        last = conn.execute(sa.text("SELECT sort_order FROM categories WHERE slug = 'other'")).scalar()
        if last is None:
            last = conn.execute(
                sa.text("SELECT coalesce(max(sort_order), -1) + 1 FROM categories WHERE parent_id IS NULL")
            ).scalar()
        conn.execute(
            sa.text("UPDATE categories SET sort_order = sort_order + 1 WHERE parent_id IS NULL AND sort_order >= :s"),
            {"s": last},
        )
        toys = add("Toys & Games", "toys-games", None, last, "🧸")
        for order, (name, slug) in enumerate(CHILDREN):
            add(name, slug, toys, order)

    living = find("hostel-living")
    if living is not None:
        order = conn.execute(
            sa.text("SELECT coalesce(max(sort_order), -1) + 1 FROM categories WHERE parent_id = :p"), {"p": living}
        ).scalar()
        add("Home Decor", "home-decor", living, order)

    # Whoever chose another category meanwhile knows better.
    conn.execute(
        sa.text(
            "UPDATE listings SET category_id = c.id, custom_category = NULL FROM categories c "
            "WHERE c.slug = 'home-decor' AND listings.id = ANY(CAST(:ids AS uuid[])) "
            "AND listings.category_id IS NULL AND listings.custom_category IS NOT NULL"
        ),
        {"ids": DECOR},
    )
    conn.execute(
        sa.text(
            "UPDATE listings SET category_id = c.id FROM categories c, categories o "
            "WHERE c.slug = 'collectibles' AND o.slug = 'other' AND listings.category_id = o.id "
            "AND listings.id = ANY(CAST(:ids AS uuid[]))"
        ),
        {"ids": COLLECTIBLES},
    )


def downgrade() -> None:
    # What lies in them goes back to where it came from, as far as that is known.
    conn = op.get_bind()
    conn.execute(
        sa.text(
            "UPDATE listings SET category_id = (SELECT id FROM categories WHERE slug = 'other') WHERE category_id IN "
            "(SELECT id FROM categories WHERE slug IN ('toys-games', 'soft-toys', 'board-games-puzzles', 'collectibles'))"
        )
    )
    conn.execute(
        sa.text(
            "UPDATE listings SET category_id = (SELECT id FROM categories WHERE slug = 'hostel-living') "
            "WHERE category_id = (SELECT id FROM categories WHERE slug = 'home-decor')"
        )
    )
    conn.execute(sa.text("DELETE FROM categories WHERE slug IN ('toys-games', 'home-decor')"))
