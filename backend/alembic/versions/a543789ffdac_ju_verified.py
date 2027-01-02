"""ju verified

The badge, and what the emails that JU gave already say. Whoever had filled in the whole form keeps the badge.

Revision ID: a543789ffdac
Revises: 7bc9f170536b
Create Date: 2027-01-02 06:37:46.840964

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a543789ffdac'
down_revision: Union[str, None] = '7bc9f170536b'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


# As services/ju_service.py had it on that day.
DEPARTMENTS = {
    "01": "Mathematics",
    "02": "Statistics and Data Science",
    "03": "Chemistry",
    "04": "Physics",
    "05": "Geological Sciences",
    "06": "Computer Science and Engineering",
    "07": "Environmental Sciences",
    "08": "Economics",
    "09": "Geography & Environment",
    "10": "Government & Politics",
    "11": "Anthropology",
    "12": "Urban & Regional Planning",
    "13": "Public Administration",
    "14": "Bangla",
    "15": "English",
    "16": "History",
    "17": "Philosophy",
    "19": "Archaeology",
    "20": "International Relations",
    "21": "Journalism and Media Studies",
    "23": "Botany",
    "24": "Zoology",
    "25": "Pharmacy",
    "26": "Biochemistry & Molecular Biology",
    "27": "Microbiology",
    "28": "Biotechnology & Genetic Engineering",
    "29": "Public Health and Informatics",
    "30": "Finance & Banking",
    "31": "Marketing",
    "32": "Accounting and Information Systems",
    "33": "Management Studies",
    "34": "Law & Justice",
    "35": "Institute of Business Administration",
    "36": "Institute of Information Technology",
    "37": "Institute of Comparative Literature and Culture",
}


def upgrade() -> None:
    op.add_column("users", sa.Column("ju_verified", sa.Boolean(), server_default="false", nullable=False))
    conn = op.get_bind()
    conn.execute(
        sa.text(
            "UPDATE users SET ju_verified = true WHERE is_verified AND deleted_at IS NULL AND coalesce(phone, '') <> '' "
            "AND student_id IS NOT NULL AND registration_no IS NOT NULL AND hall_id IS NOT NULL "
            "AND department_id IS NOT NULL AND batch IS NOT NULL"
        )
    )
    departments = {name: id_ for id_, name in conn.execute(sa.text("SELECT id, name FROM departments"))}
    people = conn.execute(
        sa.text(
            "SELECT id, email FROM users WHERE is_verified AND deleted_at IS NULL "
            "AND email ~* '^20[0-2][0-9][0-9]{7}[^@]*@juniv[.]edu$' ORDER BY created_at"
        )
    ).all()
    for id_, email in people:
        number, end = email[:11], int(email[:4])
        taken = conn.scalar(sa.text("SELECT 1 FROM users WHERE registration_no = :n AND id <> :id"), {"n": number, "id": id_})
        conn.execute(
            sa.text(
                "UPDATE users SET ju_verified = true, registration_no = coalesce(registration_no, :number), "
                "department_id = coalesce(department_id, :department), "
                "session = CASE WHEN batch IS NULL THEN :session ELSE session END, batch = coalesce(batch, :batch) "
                "WHERE id = :id"
            ),
            {
                "id": id_,
                "number": None if taken else number,
                "department": departments.get(DEPARTMENTS.get(number[4:6])),
                "session": f"{end - 1}-{end % 100:02d}",
                "batch": end - 1971,
            },
        )


def downgrade() -> None:
    op.drop_column("users", "ju_verified")
