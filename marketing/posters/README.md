# Posters for the Facebook page

52 posters, 2160 x 2700, one for each day. Admin, Facebook posts shows them with their captions.

- `node marketing/posters/draw.mjs` draws all of them in about a minute, `… draw.mjs budget save` only these. It needs Chrome and `npm ci` in `frontend/`.
- It writes `frontend/public/facebook/<key>.png` and `frontend/content/facebook-posts.json`. Never change those two by hand.
- `kit.mjs`: headline, footer, cards, people, things. `buy.mjs`, `sell.mjs`, `shop.mjs`, `chat.mjs`, `app.mjs`, `category.mjs`, `more.mjs`: the posters with their captions. `posters.mjs`: the order of the days.
- A key stays as it is once it is live: what was posted is remembered by it.
- Only say what the site does, and what is on sale. No "no commission", no phone number, no "verified students": nobody checks a student ID. Everything in the pictures is drawn, no photo of a seller.
