# Business & Commerce: reference sites vs our template (types 1–30)

Method: each reference site opened in Chromium at 1440 and 390 wide by `scripts/capture.mjs` (10 Dec 2026),
home page plus up to four inner pages (shop, book, quote, track, contact). "Blocked" means the site refused an
automated browser (403 or a bot check); those were not worked around. For a type where both sites blocked, what
they offer comes from public web search results and is marked *(search)*. "Our template" is the Studio starter
for that type before this review.

Gap key: **A** = no-code owner can't do it today and it belongs in the builder (fixed in this review unless
noted); **B** = skilled-developer or enterprise need (plan only, `docs/product/DEVELOPER_PLATFORM_PLAN.md`);
**—** = matches.

## What every reference shop has, and what we lacked across the category

| Seen on | What the visitor does | Ours before | Gap |
|---|---|---|---|
| All 30 types that opened | Sees a photo of every product | "Things you sell" cards showed an icon, never a photo (photos only in the Pro catalogue) | **A** — photo on items and services |
| Tiffany, Ulta, Savers, Pets at Home, Halfords, Walgreens, Buc-ee's, Mood, Zara *(search)*, Waterstones *(search)* | Finds the nearest branch with its hours | One address only | **A** — "Our branches" section |
| Zara *(search)*, Away (colours), Decathlon (colour swatches), Mood | Picks a size or colour before buying | No choice on a card; the buyer types it in a note | **A** — options on an item (size, colour) chosen in the order dialog |
| Tiffany, Ulta, Mood, Method, Halfords, Decathlon | Tracks an order | Each request sends the buyer a private order-status link (`/order/<token>`) by email; signed-in buyers also see it under Orders | — (exists; no change) |
| Tiffany, Ulta, Savers, Halfords, Christianbook, Minerva, Waterstones *(search)* | Buys a gift card | Gift cards section exists but no shop starter used it | **A** — in the starters where the reference sites sell them |
| Nearly all | Signs up for news and offers | Email sign-up section exists (Premium) | — |
| Ulta, Away, Decathlon, Uncommon Goods | Wishlist / favourites, loyalty points, app | — | **B** |
| Zara *(search)* | Checks stock in a store; "notify me when back" | Sold-out label exists | **B** (stock per branch) |

## Type by type

| # | Type | Reference sites (state) | What the visitor does there | Our template before | Gap and fix |
|---|---|---|---|---|---|
| 1 | Fashion & Clothing Store | Zara, Uniqlo (both blocked) | *(search)* size guide and "find your size", size choice, store stock check, back-in-stock alert | Shared fashion pack: "Find your style", items, size/exchange FAQ | **A** sizes on items; size guide in FAQ kept. **B** store stock |
| 2 | Jewelry Shop | Tiffany (opened), Pandora (blocked) | Shop by category and occasion, gifts, store finder, "Request repair", track order, book an appointment | Fashion pack: "New arrivals… find your style", **size FAQ wrong for jewellery** | **A** own pack: ring size and engraving FAQ, "Repair or resize" request, branches |
| 3 | Cosmetics Store | Sephora (blocked), Ulta (opened) | Shop by brand and category, "Add to bag", deals, **beauty services and events**, find a store, gift cards, rewards | Fashion pack with a **size FAQ** | **A** own pack: shades/skin FAQ, brands, beauty services to book, gift cards. **B** rewards |
| 4 | Baby & Maternity | Mothercare (region gateway), Seraphine (blocked) | Region choice, then play / feeding / sleep groups | Fashion pack | **A** own pack: shop by age and stage, safety FAQ, gift sets |
| 5 | Thrift Store | Savers (opened), ThredUp (blocked) | **Find a store, donate**, fundraiser, loyalty club | Fashion pack | **A** own pack: "Bring or sell us your clothes" request, branches, pre-loved condition FAQ |
| 6 | Luggage Store | Samsonite (blocked), Away (opened) | Colour choice, **compare sizes**, warranty (LifetimeCare), personalise, live chat, stores | Fashion pack with size FAQ | **A** own pack: colours on items, cabin/checked sizes, warranty and repair FAQ |
| 7 | Textile & Fabric | Mood, Minerva (both opened) | **Fabric by the yard/metre**, free swatches, by project/colour, track order, store | Fashion pack | **A** own pack: sold by the metre, swatch item, colours |
| 8 | Electronics & Appliances | Best Buy (timeout), Currys (blocked) | *(search)* order and collect, delivery with **installation**, set-up help, **trade-in**, warranty | Home pack: best sellers, brands, warranty FAQ | **A** own pack: delivery and installation service, trade-in request, branches |
| 9 | Furniture & Decor | IKEA (gateway → US store), West Elm (blocked) | Deals by room, store selector | Home pack with a warranty FAQ | **A** own pack: delivery and assembly, made-to-order request, showroom visit |
| 10 | Bookshop & Stationery | Waterstones, WHSmith (both blocked) | *(search)* click and collect, **events and signings**, gift cards | Home pack: **"Is there a warranty?"** and "Brands we carry" — wrong for books | **A** own pack: events, "Order a book we don't stock", gift cards |
| 11 | Toys & Children | Hamleys, The Entertainer (both blocked) | *(search)* shop by age, **birthday parties and experiences**, gift wrap | Home pack with a warranty FAQ | **A** own pack: shop by age, party booking, gift wrap |
| 12 | Sports Equipment | Decathlon (opened), REI (blocked) | Shop by sport, colour swatches, deals, services | Home pack | **A** own pack: repair/servicing (bikes, rackets), colours and sizes |
| 13 | Music Instruments | Sweetwater (blocked), Thomann (opened, German) | Categories, brands, 3-year warranty, service and advice | Home pack | **A** own pack: lessons and repairs to book, brands kept |
| 14 | Pet Shop | Petco (blocked), Pets at Home (opened) | Shop by animal, click and collect, **health plans, grooming and vets**, find a store | Home pack | **A** own pack: grooming to book, shop by animal, branches |
| 15 | Gift Shop | Uncommon Goods, Not On The High Street (both opened) | Shop by recipient, occasion, interest; **personalised gifts** | Home pack with a warranty FAQ | **A** own pack: personalisation note, delivery date, gift wrap, gift cards |
| 16 | Camera Rental | Lensrentals (opened), BorrowLenses (now Lensrentals) | **Rent by dates**: shop, ship, shoot, return; packages; gear for sale | Home pack: **"Shop our best sellers"**, no rental | **A** own pack: rentals by day (equipment), deposit and ID FAQ, packages |
| 17 | Religious Products | Christianbook, The Catholic Company (both opened) | Books, Bibles, church supplies, gift guides by occasion, catalogue request, live chat | Home pack with a warranty FAQ | **A** own pack: by occasion (baptism, wedding), church orders by quote |
| 18 | Pharmacy & Drugstore | Boots (blocked), Walgreens (opened) | Prescription refills, **schedule vaccinations**, nearest store, health services | Own pack: licence, prescription FAQ | **A** booking for health checks/vaccines, branches. Prescription upload stays an owner decision |
| 19 | Supermarket & Grocery | Tesco, Whole Foods (both blocked) | *(search)* **delivery or collection slot**, minimum basket | Daily pack: delivery zones, payment | **A** order times and minimum in the starter; branches |
| 20 | Cleaning Supplies | Method, Grove (both opened) | Bundles, loyalty, track order, **subscribe and save** | Daily pack | **A** repeat orders on items; bundles. **B** subscriptions billing |
| 21 | Gas Station | Wawa (blocked), Buc-ee's (opened) | **Locations with fuel types and car wash**, careers | Own pack: today's prices, car wash | **A** branches with services |
| 22 | Auto Parts & Garage | AutoZone (blocked), Halfords (opened) | **Find servicing by registration and postcode**, free checks, track order, branch locator | Auto pack: services, booking | **A** booking and parts request ask the car (make, model, year) |
| 23 | Hardware Store | Home Depot (opened), Ace (blocked) | Departments, store and ZIP, services (installation), protection plans | Auto pack: "Find your part" | **A** own pack: delivery of building materials, tool hire, send your list |
| 24 | Car Care Products | Chemical Guys (opened), Meguiar's (blocked) | Kits, best sellers, **how-to guides and videos** | Auto pack: "Find your part", fitting service | **A** own pack: kits, how-to video, no fitting |
| 25 | Chemical Supplies | Univar (blocked), Brenntag (country gateway) | Country and language choice, then catalogue and enquiry | Auto pack: "Find your part", fitting | **A** own pack: quote request with quantity, data sheets on request, licence |
| 26 | Wholesale Supplier | Costco (page failed), Makro (bot check) | — (not viewed) | Trade pack: ask for a price | **A** units and minimum order on items; price list on request |
| 27 | Import/Export | Li & Fung, Olam (both opened) | Corporate pages; **"Get in touch" form**, businesses, downloads | Trade pack | **A** quote request with origin, destination and Incoterm |
| 28 | Office Supplies | Staples, Viking (both blocked) | *(search)* **quick order by item number**, bulk, business accounts | Trade pack | **A** "Send your list" request; repeat orders. **B** business accounts |
| 29 | Printing & Branding | Vistaprint (opened), MOO (country gateway) | Categories, **design services**, help line | Own pack: send your design, portfolio | — (matches); **A** quote request instead of "ask for a price" only |
| 30 | Real Estate Agency | Sotheby's (blocked), Knight Frank (see capture) | Listings to buy or rent, agents, valuations | Own pack: listings as plain items, team, viewing | **A** use the Properties section (size, bedrooms, viewing) instead of plain items |
