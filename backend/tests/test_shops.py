"""The public list of shops."""

import uuid

from app.models.listing import ListingImage, ListingStatus
from app.models.shop import Shop
from tests.conftest import login, make_listing, make_user


async def _shop(db, owner, name):
    shop = Shop(owner_id=owner.id, shop_name=name, slug=f"{name.lower()}-{uuid.uuid4().hex[:6]}")
    db.add(shop)
    await db.commit()
    await db.refresh(shop)
    return shop


async def _goods(db, owner, shop, place, *photos, status=ListingStatus.active):
    listing = await make_listing(db, owner, shop_id=shop.id, sort_order=place, status=status)
    db.add_all(ListingImage(listing_id=listing.id, image_url=url, sort_order=i) for i, url in enumerate(photos))
    await db.commit()


async def test_a_shop_card_gets_the_first_photo_of_its_first_three_goods(client, db):
    owner = await make_user(db)
    shop = await _shop(db, owner, "Bakery")
    await _goods(db, owner, shop, 3, "/fourth.jpg")
    await _goods(db, owner, shop, 1, "/second.jpg", "/second-from-the-side.jpg")
    await _goods(db, owner, shop, 0, "/first.jpg")
    await _goods(db, owner, shop, 2, "/third.jpg")

    shops = (await client.get("/shops")).json()

    assert shops[0]["preview_images"] == ["/first.jpg", "/second.jpg", "/third.jpg"]


async def test_a_shop_card_shows_only_what_is_on_sale_in_that_shop(client, db):
    owner = await make_user(db)
    empty = await _shop(db, owner, "Empty")
    shop = await _shop(db, owner, "Books")
    await _goods(db, owner, shop, 0, "/sold.jpg", status=ListingStatus.sold)
    await _goods(db, owner, shop, 1)
    await _goods(db, owner, shop, 2, "/on-sale.jpg")

    photos = {s["id"]: s["preview_images"] for s in (await client.get("/shops")).json()}

    assert photos == {str(shop.id): ["/on-sale.jpg"], str(empty.id): []}


async def test_the_list_says_which_shops_the_viewer_follows(client, db):
    owner, reader = await make_user(db), await make_user(db)
    followed, other = [await _shop(db, owner, name) for name in ("Followed", "Other")]

    # A visitor is told nothing, rather than "no".
    assert {s["is_following"] for s in (await client.get("/shops")).json()} == {None}

    await login(client, reader)
    assert (await client.post(f"/shops/{followed.id}/follow")).json() == {"following": True}
    answer = {s["id"]: s["is_following"] for s in (await client.get("/shops")).json()}
    assert answer == {str(followed.id): True, str(other.id): False}
