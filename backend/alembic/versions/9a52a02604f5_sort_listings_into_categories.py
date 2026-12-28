"""sort listings into categories

Revision ID: 9a52a02604f5
Revises: a0e94a4081af
Create Date: 2026-12-28 08:30:49.056081

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '9a52a02604f5'
down_revision: Union[str, None] = 'a0e94a4081af'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


# Listings of the live site whose sellers had typed a name of their own, by the category they belong in. On any other
# database none of them exists, and nothing happens.
PLACES = {
    "earrings": [
        "101c1f76-4018-4eb9-8f40-4385d4f5ab59",  # Earrings
        "0c320e2b-1e18-4f15-8982-97f99a4cdd88",  # Earrings (minakari)
        "7426a655-4265-451b-b3b1-ed2b274e1395",  # Earcuff
        "532deea0-21e2-4bbf-8792-a44fdb8aa56d",  # Earring
    ],
    "rings": ["6d063e81-03e2-4694-aa07-9a03c6acea53"],  # Toe ring
    "necklaces-pendants": [
        "420327fb-ae09-4a3c-bdaa-9ad7e6f97b46",  # Necklace Set (Neko)
        "a599c60c-f67e-46eb-992a-8eb56c22b22d",  # Tulip Necklace Set
        "f1692efc-c662-4592-bb48-0efb48ab5130",  # Love Necklace
    ],
    "bangles-bracelets": [
        "b07d69e9-04ae-4f63-8a46-0a56a2ff412c",  # Payel + Bracelet
        "19ca00f1-df8d-498a-8372-25e97fc01554",  # Bangles Bracelet
        "b94afece-172e-4c0f-886a-564fd294dfc3",  # Brass bangles
    ],
    "services": [
        "77078471-c5cb-47ab-bf27-9edc4c08bc21",  # Canva Pro
        "5cb5d00f-4521-4155-b5fd-d1fe84f15dd2",  # Google AI Pro
    ],
    "notes-guides": ["4354e962-6f09-47a0-91d2-b819d1f757e8"],  # GRE Vocabulary Deck
    "miscellaneous": ["954b2c8a-2bc7-4fd6-a376-6fe5f67ff902"],  # Hidden Comb Knife
}


def upgrade() -> None:
    move = sa.text(
        "UPDATE listings SET category_id = c.id, custom_category = NULL FROM categories c "
        "WHERE c.slug = :slug AND listings.id = ANY(CAST(:ids AS uuid[])) "
        # Its seller may have chosen a category by now. That counts more.
        "AND listings.category_id IS NULL AND listings.custom_category IS NOT NULL"
    )
    for slug, ids in PLACES.items():
        op.get_bind().execute(move, {"slug": slug, "ids": ids})


def downgrade() -> None:
    # What the sellers had typed is not kept.
    pass
