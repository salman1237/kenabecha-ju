"""What a registration number of JU says. 20251961829: the session that ends in 2025, so batch 54, and department 19.

JU begins every email that it gives to a student with that number, so a confirmed one proves who somebody is, and
nobody has to type it."""

import re
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.reference import Department
from app.models.user import User
from app.services.reference_service import JU_FOUNDING_YEAR

_NUMBER = re.compile(r"^(20\d{2})(\d{2})\d{5}$")
_EMAIL = re.compile(r"^(20\d{9})[^@]*@juniv\.edu$", re.I)

#: Seen in the numbers of 63 students, each code with one department only. 01, 28 and 31 are what is left in their
#: faculties. 18 and 22 are Drama and Fine Art in an order that nobody has told yet, and the institute of Remote Sensing
#: was not seen: those are asked for.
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


def number_in(email: str) -> str | None:
    """The registration number in an email that JU gave, or nothing."""
    found = _EMAIL.match(email)
    return found.group(1) if found and session_of(found.group(1)) else None


def session_of(number: str) -> str | None:
    """"2024-25" for 20251961829. Nothing for a number of another shape, such as those of older students."""
    found = _NUMBER.match(number)
    if not found:
        return None
    end = int(found.group(1))
    return f"{end - 1}-{end % 100:02d}" if 2001 <= end <= datetime.now(UTC).year + 1 else None


def batch_of(session: str) -> int:
    return int(session[:4]) - JU_FOUNDING_YEAR


async def department_of(db: AsyncSession, number: str) -> Department | None:
    found = _NUMBER.match(number)
    name = DEPARTMENTS.get(found.group(2)) if found else None
    return await db.scalar(select(Department).where(Department.name == name)) if name else None


async def welcome(db: AsyncSession, user: User) -> None:
    """Gives the badge to somebody whose email is confirmed and comes from JU, and fills in what the number says.

    What they typed themselves stays. The caller commits."""
    number = number_in(user.email) if user.is_verified else None
    if number is None:
        return
    user.ju_verified = True
    # The same person may have sold with another account before. That one keeps the number, this one works without.
    taken = select(User.id).where(User.registration_no == number, User.id != user.id)
    if not user.registration_no and await db.scalar(taken) is None:
        user.registration_no = number
    if user.department_id is None and (department := await department_of(db, number)) is not None:
        user.department_id = department.id
    if not user.batch:
        user.session = session_of(number)
        user.batch = batch_of(user.session)
