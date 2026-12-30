"""The link of a shop: readable for Bangla names too, and it keeps working after the shop gets a new name."""

import pytest

from app.core.bangla import to_latin
from app.services.shop_service import _slugify
from tests.conftest import login, make_user


async def _open(client, name):
    answer = await client.post("/shops", json={"shop_name": name})
    assert answer.status_code == 201, answer.text
    return answer.json()


async def _rename(client, shop, name):
    answer = await client.patch(f"/shops/{shop['id']}", json={"shop_name": name})
    assert answer.status_code == 200, answer.text
    return answer.json()


@pytest.mark.parametrize(
    ("name", "link"),
    [
        ("স্বরূপ", "sworup"),
        ("রংতুলি", "rongtuli"),
        ("কেনাবেচা", "kenabecha"),
        ("বইঘর", "boighor"),
        ("আমার দোকান", "amar-dokan"),
        ("মিষ্টি বাজারের", "mishti-bajarer"),
        ("ক্যাম্পাস মার্ট", "kyampas-mart"),
        ("পদ্ম", "podmo"),
        ("চৌরঙ্গী থ্রেডস", "chourongi-threds"),
        ("আনন্দ গিফট", "anond-gift"),
        ("জ্ঞানকোষ", "gyankosh"),
        ("আয়না", "ayna"),  # the letter written as one sign
        ("আয়না", "ayna"),  # and as two
        ("চাঁদের হাট ২৪", "chander-hat-24"),
        # Whoever wrote the name in English letters too has chosen the link.
        ("দ্যুতি-Duti", "duti"),
        ("Nur's Store", "nur-s-store"),
        ("🌸🌸", "shop"),
    ],
)
def test_a_name_becomes_a_link(name, link):
    assert _slugify(name) == link


def test_a_long_bangla_name_still_fits():
    assert len(_slugify("ক্ষ" * 150)) <= 150
    assert to_latin("") == ""


async def test_the_old_link_opens_the_shop_under_its_new_name(client, db):
    await login(client, await make_user(db))
    shop = await _open(client, "Rongtuli")
    await _rename(client, shop, "রংতুলি আর্ট")
    await _rename(client, shop, "Color Box")

    for link in ("rongtuli", "rongtuli-art", "color-box"):
        for page in ("", "/stats", "/reviews"):
            assert (await client.get(f"/shops/{link}{page}")).status_code == 200, link + page
        assert (await client.get(f"/shops/{link}")).json()["slug"] == "color-box"


async def test_nobody_else_gets_a_link_that_was_shared_before(client, db):
    await login(client, await make_user(db))
    first = await _open(client, "Rongtuli")
    await _rename(client, first, "Color Box")
    second = await _open(client, "Rongtuli")

    assert second["slug"] == "rongtuli-2"
    assert (await client.get("/shops/rongtuli")).json()["id"] == first["id"]


async def test_the_first_name_brings_the_first_link_back(client, db):
    await login(client, await make_user(db))
    shop = await _open(client, "Rongtuli")
    await _rename(client, shop, "Color Box")

    assert (await _rename(client, shop, "Rongtuli"))["slug"] == "rongtuli"
    assert (await client.get("/shops/color-box")).json()["slug"] == "rongtuli"


async def test_a_name_that_gives_the_same_link_changes_nothing(client, db):
    await login(client, await make_user(db))
    await _open(client, "Rongtuli")
    second = await _open(client, "Rongtuli")

    assert (await _rename(client, second, "Rongtuli!"))["slug"] == "rongtuli-2"


async def test_the_link_of_a_shop_that_is_gone_stays_closed(client, db):
    await login(client, await make_user(db))
    shop = await _open(client, "Rongtuli")
    await _rename(client, shop, "Color Box")
    assert (await client.delete(f"/shops/{shop['id']}")).status_code == 204

    assert (await client.get("/shops/rongtuli")).status_code == 404


async def test_a_shop_cannot_take_the_address_of_a_page(client, db):
    """/shops/mine and /shops/dashboard are pages of their own: a shop there could never be opened."""
    await login(client, await make_user(db))

    assert (await _open(client, "Dashboard"))["slug"] == "dashboard-2"
