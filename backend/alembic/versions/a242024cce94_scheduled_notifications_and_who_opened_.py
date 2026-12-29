"""scheduled notifications and who opened them

Revision ID: a242024cce94
Revises: 4a9713e770c1
Create Date: 2026-12-29 10:04:41.328820

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a242024cce94'
down_revision: Union[str, None] = '4a9713e770c1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table('broadcast_opens',
    sa.Column('broadcast_id', sa.Uuid(), nullable=False),
    sa.Column('viewer', sa.String(length=64), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['broadcast_id'], ['broadcasts.id'], name=op.f('fk_broadcast_opens_broadcast_id_broadcasts'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('broadcast_id', 'viewer', name=op.f('pk_broadcast_opens'))
    )
    op.add_column('broadcasts', sa.Column('link_kind', sa.String(length=10), nullable=True))
    op.add_column('broadcasts', sa.Column('link_id', sa.Uuid(), nullable=True))
    op.add_column('broadcasts', sa.Column('send_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('broadcasts', sa.Column('started_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('broadcasts', sa.Column('skipped', sa.String(length=20), nullable=True))
    # Everything before this went out at once. Without a start it would count as waiting.
    op.execute("UPDATE broadcasts SET started_at = created_at")
    op.create_index('ix_broadcasts_waiting', 'broadcasts', ['send_at'], unique=False, postgresql_where=sa.text('started_at IS NULL'))
    op.add_column('notifications', sa.Column('broadcast_id', sa.Uuid(), nullable=True))
    op.create_index(op.f('ix_notifications_broadcast_id'), 'notifications', ['broadcast_id'], unique=False)
    op.create_foreign_key(op.f('fk_notifications_broadcast_id_broadcasts'), 'notifications', 'broadcasts', ['broadcast_id'], ['id'], ondelete='CASCADE')


def downgrade() -> None:
    # The code before this would show a waiting one as sent.
    op.execute("DELETE FROM broadcasts WHERE started_at IS NULL")
    op.drop_constraint(op.f('fk_notifications_broadcast_id_broadcasts'), 'notifications', type_='foreignkey')
    op.drop_index(op.f('ix_notifications_broadcast_id'), table_name='notifications')
    op.drop_column('notifications', 'broadcast_id')
    op.drop_index('ix_broadcasts_waiting', table_name='broadcasts', postgresql_where=sa.text('started_at IS NULL'))
    op.drop_column('broadcasts', 'skipped')
    op.drop_column('broadcasts', 'started_at')
    op.drop_column('broadcasts', 'send_at')
    op.drop_column('broadcasts', 'link_id')
    op.drop_column('broadcasts', 'link_kind')
    op.drop_table('broadcast_opens')
