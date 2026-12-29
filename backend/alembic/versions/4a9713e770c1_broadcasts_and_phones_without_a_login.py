"""broadcasts and phones without a login

Revision ID: 4a9713e770c1
Revises: 9a52a02604f5
Create Date: 2026-12-29 09:04:43.614861

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '4a9713e770c1'
down_revision: Union[str, None] = '9a52a02604f5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Alembic does not see enum values. Safe inside the transaction, because nothing here uses the new one yet.
    op.execute("ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'announcement'")
    op.create_table('broadcasts',
    sa.Column('key', sa.Uuid(), nullable=False),
    sa.Column('sender_id', sa.Uuid(), nullable=True),
    sa.Column('audience', sa.Enum('everybody', 'shop_owners', 'person', name='broadcast_audience'), nullable=False),
    sa.Column('person_id', sa.Uuid(), nullable=True),
    sa.Column('title_en', sa.String(length=80), nullable=False),
    sa.Column('title_bn', sa.String(length=80), nullable=False),
    sa.Column('body_en', sa.Text(), nullable=False),
    sa.Column('body_bn', sa.Text(), nullable=False),
    sa.Column('image_url', sa.Text(), nullable=True),
    sa.Column('link_url', sa.Text(), nullable=True),
    sa.Column('link_label', sa.String(length=200), nullable=True),
    sa.Column('people', sa.Integer(), nullable=False),
    sa.Column('phones', sa.Integer(), nullable=False),
    sa.Column('delivered', sa.Integer(), nullable=False),
    sa.Column('finished_at', sa.DateTime(timezone=True), nullable=True),
    sa.Column('id', sa.Uuid(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['person_id'], ['users.id'], name=op.f('fk_broadcasts_person_id_users'), ondelete='SET NULL'),
    sa.ForeignKeyConstraint(['sender_id'], ['users.id'], name=op.f('fk_broadcasts_sender_id_users'), ondelete='SET NULL'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_broadcasts')),
    sa.UniqueConstraint('key', name=op.f('uq_broadcasts_key'))
    )
    op.create_index('ix_broadcasts_created_at', 'broadcasts', ['created_at'], unique=False)
    op.add_column('device_tokens', sa.Column('language', sa.String(length=2), server_default='en', nullable=False))
    op.add_column('device_tokens', sa.Column('news', sa.Boolean(), server_default=sa.text('true'), nullable=False))
    op.alter_column('device_tokens', 'user_id',
               existing_type=sa.UUID(),
               nullable=True)
    op.add_column('notifications', sa.Column('title_bn', sa.String(length=200), nullable=True))
    op.add_column('notifications', sa.Column('body_bn', sa.Text(), nullable=True))
    op.add_column('notifications', sa.Column('image_url', sa.Text(), nullable=True))


def downgrade() -> None:
    # The code before this cannot load the new kind, nor a phone without a person. The enum value itself stays.
    op.execute("DELETE FROM notifications WHERE type = 'announcement'")
    op.execute("DELETE FROM device_tokens WHERE user_id IS NULL")
    op.drop_column('notifications', 'image_url')
    op.drop_column('notifications', 'body_bn')
    op.drop_column('notifications', 'title_bn')
    op.alter_column('device_tokens', 'user_id',
               existing_type=sa.UUID(),
               nullable=False)
    op.drop_column('device_tokens', 'news')
    op.drop_column('device_tokens', 'language')
    op.drop_index('ix_broadcasts_created_at', table_name='broadcasts')
    op.drop_table('broadcasts')
    sa.Enum(name='broadcast_audience').drop(op.get_bind())
