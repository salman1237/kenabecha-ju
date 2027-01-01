"""The lists of the admin panel look through everything.

The page loads 100 rows at a time and used to search only in those, so an admin was told that an item or a person did
not exist. Every test here asks for one row at a time: what is found must not depend on what is on the first page.
"""

from datetime import UTC, datetime, timedelta

import pytest

from app.models.audit import AuditAction
from app.models.category import Category
from app.models.listing import ListingStatus
from app.models.post import PostStatus, ShopPost
from app.models.shop import Shop
from app.services import audit_service
from tests.conftest import login, make_listing, make_user


@pytest.fixture
async def admin(client, db):
    user = await make_user(db, role="admin", email="boss@juniv.edu")
    await login(client, user)
    return user


async def _shop(db, owner, name: str, shop_type: str | None = None, **more) -> Shop:
    shop = Shop(owner_id=owner.id, shop_name=name, slug=name.lower().replace(" ", "-"), shop_type=shop_type, **more)
    db.add(shop)
    await db.flush()
    return shop


async def _all(client, path: str, key: str, **params) -> list:
    """Every row of an answer, asked for one at a time, as the page does it with 100."""
    found, total = [], 1
    while len(found) < total:
        res = await client.get(path, params={**params, "limit": 1, "offset": len(found)})
        assert res.status_code == 200, res.text
        total = res.json()["total"]
        found += [row[key] for row in res.json()["items"]]
        assert len(found) <= 200
    return found


async def _listings(client, **params) -> list[str]:
    return await _all(client, "/admin/listings", "title", **params)


async def _stock(db) -> None:
    nusrat, rafi = await make_user(db), await make_user(db)
    nusrat.full_name, rafi.full_name = "Nusrat Jahan", "Rafi Hasan"
    shop = await _shop(db, rafi, "Batighar")
    now = datetime.now(UTC)
    parent = Category(name="Zz Hostel", slug="zz-hostel", sort_order=900)
    db.add(parent)
    await db.flush()
    child = Category(name="Zz Lamps", slug="zz-lamps", sort_order=901, parent_id=parent.id)
    db.add(child)
    await db.flush()
    await make_listing(db, nusrat, title="Desk lamp", price="300", category_id=child.id, view_count=7)
    await make_listing(db, nusrat, title="bicycle 100% new", price="7500", category_id=parent.id, status=ListingStatus.sold, view_count=9)
    await make_listing(db, rafi, title="Tote bag", price="250", shop_id=shop.id, is_top=True, custom_category="Bags")
    await make_listing(db, rafi, title="Old notes", price=None, price_type="free", featured_until=now + timedelta(days=1))
    await make_listing(db, rafi, title="Gel pens", price="60", shop_id=shop.id, featured_until=now - timedelta(days=1))


@pytest.mark.parametrize(
    ("q", "found"),
    [
        ("LAMP", {"Desk lamp"}),
        ("nusrat", {"Desk lamp", "bicycle 100% new"}),
        ("batighar", {"Tote bag", "Gel pens"}),
        ("lamp nusrat", {"Desk lamp"}),  # Words of two columns, in any order.
        ("hasan bag", {"Tote bag"}),
        ("100%", {"bicycle 100% new"}),  # Not "everything with 100 in it", and % alone is not everything.
        ("zebra", set()),
    ],
)
async def test_listings_are_found_by_title_seller_and_shop(client, db, admin, q, found):
    await _stock(db)
    assert set(await _listings(client, q=q)) == found


async def test_listings_are_filtered(client, db, admin):
    await _stock(db)
    parent = next(c for c in (await client.get("/admin/categories")).json() if c["slug"] == "zz-hostel")
    assert await _listings(client, status="sold") == ["bicycle 100% new"]
    # A promotion that is over does not count.
    assert set(await _listings(client, promoted=True)) == {"Tote bag", "Old notes"}
    assert set(await _listings(client, uncategorized=True)) == {"Tote bag", "Old notes", "Gel pens"}
    assert set(await _listings(client, category_id=parent["id"])) == {"Desk lamp", "bicycle 100% new"}
    assert await _listings(client, category_id=parent["id"], status="active", q="desk") == ["Desk lamp"]


@pytest.mark.parametrize(
    ("sort", "first", "last"),
    [
        ("title", "bicycle 100% new", "Tote bag"),  # Small letters are not after the big ones.
        ("price", "Old notes", "bicycle 100% new"),  # Free is the lowest price.
        ("views", None, "bicycle 100% new"),
    ],
)
async def test_listings_are_in_the_order_that_was_asked_for(client, db, admin, sort, first, last):
    await _stock(db)
    up = await _listings(client, sort=sort, up=True)
    down = await _listings(client, sort=sort)
    assert len(set(up)) == len(up) == 5
    assert up[-1] == down[0] == last
    if first:
        assert up[0] == down[-1] == first


async def test_every_column_that_can_be_sorted_answers(client, db, admin):
    await _stock(db)
    for path, columns in {
        "/admin/listings": "title price category status views",
        "/admin/shops": "name type listings opened status",
        "/admin/users": "name student role status joined",
        "/admin/posts": "title shop status items sent",
        "/admin/audit": "when who action target",
    }.items():
        for column in columns.split():
            assert (await client.get(path, params={"sort": column})).status_code == 200, (path, column)
        assert (await client.get(path, params={"sort": "password"})).status_code == 422


async def test_shops(client, db, admin):
    owner = await make_user(db)
    for name, kind in (("Batighar", "Stationery"), ("Cake Corner", "Food"), ("Pitha Ghar", "Food")):
        await _shop(db, owner, name, kind)
    full = await _shop(db, owner, "Full House", "Crafts")
    await make_listing(db, owner, shop_id=full.id)
    await make_listing(db, owner, shop_id=full.id, status=ListingStatus.sold)
    assert set(await _all(client, "/admin/shops", "shop_name", q="ghar")) == {"Batighar", "Pitha Ghar"}
    assert set(await _all(client, "/admin/shops", "shop_name", shop_type="Food")) == {"Cake Corner", "Pitha Ghar"}
    assert (await client.get("/admin/shops/types")).json() == ["Crafts", "Food", "Stationery"]
    first = (await client.get("/admin/shops", params={"sort": "listings", "limit": 1})).json()["items"][0]
    assert (first["shop_name"], first["listing_count"]) == ("Full House", 1)


async def test_people_of_a_role_are_found_however_old_they_are(client, db, admin):
    """The admins are among the first who signed up, so they were never on the first page."""
    await make_user(db, role="moderator", email="helper@juniv.edu")
    for _ in range(3):
        await make_user(db)
    assert await _all(client, "/admin/users", "email", role="admin") == ["boss@juniv.edu"]
    assert await _all(client, "/admin/users", "email", role="moderator", q="helper") == ["helper@juniv.edu"]
    assert await _all(client, "/admin/users", "email", role="user", q="helper") == []


async def test_posts(client, db, admin):
    owner = await make_user(db)
    shop = await _shop(db, owner, "Batighar")
    for title, state in (("Exam week", PostStatus.pending), ("New pens", PostStatus.published)):
        db.add(ShopPost(shop_id=shop.id, title=title, description_html="<p>x</p>", slug=title.lower().replace(" ", "-"), status=state, images=[], listings=[]))
    await db.flush()
    assert await _all(client, "/admin/posts", "title", q="exam") == ["Exam week"]
    assert set(await _all(client, "/admin/posts", "title", q="batighar")) == {"Exam week", "New pens"}
    assert await _all(client, "/admin/posts", "title", q="batighar", status="published") == ["New pens"]


async def test_the_record_is_searched_by_person_and_target(client, db, admin):
    for target in ("Desk lamp", "Tote bag"):
        audit_service.record(db, actor=admin, action=AuditAction.LISTING_REMOVED, target_type="listing", target_label=target)
    await db.flush()
    assert await _all(client, "/admin/audit", "target_label", q="lamp") == ["Desk lamp"]
    assert set(await _all(client, "/admin/audit", "target_label", q="boss@juniv")) == {"Desk lamp", "Tote bag"}
    assert await _all(client, "/admin/audit", "target_label", q="lamp", action=AuditAction.POST_DELETED) == []


async def test_a_moderator_searches_what_they_may_see(client, db):
    await login(client, await make_user(db, role="moderator"))
    assert (await client.get("/admin/listings", params={"q": "lamp"})).status_code == 200
    assert (await client.get("/admin/shops/types")).status_code == 200
    assert (await client.get("/admin/users", params={"role": "admin"})).status_code == 403
