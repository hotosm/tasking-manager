"""Add project_oeg table for Organised Editing Guidelines details

Revision ID: 7b4e2d9a1c6f
Revises: c3f8a1b2e9d4
Create Date: 2026-12-03 00:00:00.000000

Creates a new, empty table. The projects table is only referenced by a foreign key
and is not altered or rewritten.
"""

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision = "7b4e2d9a1c6f"
down_revision = "c3f8a1b2e9d4"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "project_oeg",
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("wiki_url", sa.String(), nullable=True),
        sa.Column("community_notice_url", sa.String(), nullable=True),
        sa.Column("community_notified_on", sa.Date(), nullable=True),
        sa.Column(
            "is_emergency",
            sa.Boolean(),
            nullable=False,
            server_default=sa.false(),
        ),
        sa.Column("declaration", sa.Integer(), nullable=True),
        sa.Column("declared_by", sa.BigInteger(), nullable=True),
        sa.Column("declared_at", sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name="fk_project_oeg_project",
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["declared_by"],
            ["users.id"],
            name="fk_project_oeg_declared_by",
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("project_id"),
    )


def downgrade():
    op.drop_table("project_oeg")
