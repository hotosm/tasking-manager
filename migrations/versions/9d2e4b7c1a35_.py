"""Add hanko_user_mappings for Hanko login

Revision ID: 9d2e4b7c1a35
Revises: cf06865f81c5
Create Date: 2026-10-30 00:00:00.000000

"""

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "9d2e4b7c1a35"
down_revision = "cf06865f81c5"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "hanko_user_mappings",
        sa.Column("hanko_user_id", sa.String(), nullable=False),
        sa.Column("app_user_id", sa.String(), nullable=False),
        sa.Column("app_name", sa.String(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False
        ),
        sa.Column("updated_at", sa.DateTime(), nullable=True),
        sa.PrimaryKeyConstraint("hanko_user_id"),
        sa.UniqueConstraint("hanko_user_id", "app_name", name="uq_hanko_app"),
    )
    # One HOT account per TM user
    op.create_index(
        "idx_app_user_id",
        "hanko_user_mappings",
        ["app_user_id", "app_name"],
        unique=True,
    )


def downgrade():
    op.drop_index("idx_app_user_id", table_name="hanko_user_mappings")
    op.drop_table("hanko_user_mappings")
