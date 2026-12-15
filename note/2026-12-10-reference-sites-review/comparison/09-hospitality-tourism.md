# Hospitality & Tourism: reference websites against our template

Captured 10 Dec 2026 (desktop and phone, home plus up to four inner pages). Gap key: **A** builder (fixed here),
**B** developer plan, **—** matches. The category was audited earlier (rooms with stay rules, tours with departures,
rentals, event requests, fixed start times), so the rows below are what the reference sites added. "After" is
what `frontend-next/lib/hospitalityStarterContent.ts` now gives.

## Across the category

| Seen on most sites | Before | Gap and fix |
|---|---|---|
| **Offers and packages** (The Hoxton, Lydgate House, St Christopher's, Lapa Rios, G Adventures, Intrepid, Equitours) | none | **A** "Special offers" for stays, "Packages" for eco-lodges, "Deals" for multi-day tours |
| **Gift vouchers** (The Hoxton, Ballyvolane, andBeyond, Backroads, British Museum Shop) | none | **A** gift vouchers for hotels, resorts, B&Bs, safari lodges, hotel restaurants, every tour and the souvenir shop |
| **Several properties** (Haile "Select branch", Kuriftu, Generator, St Christopher's, KOA, Huttopia, Singita, Mott 32) | one map | **A** "Our hotels / resorts / hostels / campgrounds / lodges and camps / restaurants" (branches) |
| **Meetings, weddings and groups** (The Hoxton, Ballyvolane, St Christopher's "Groups", Windermere "Private hire") | weddings only | **A** event request for hotels, resorts, hostel groups and lake cruises |
| **Tailor-made trips and brochures** (Intrepid "Tailor-made", Naturetrek, Andante "Order a brochure", OARS and Backroads catalogues, Rockjumper "Enquire") | tours with dates only | **A** "Plan a private trip" (quote request) for multi-day tours, birding, riding and cycling; "Charters" for helicopters |
| **Venue tours and wedding prices** (Oheka "Book a tour", Hedsor "Pricing & packages") | "Check a date" | **A** packages and "Book a tour of the venue" |
| Timetables (Windermere), events (Visit Ethiopia), quotes (World Nomads, Royal Airport Concierge, iVisa) | none | **A** timetable for cruises, events for tourist info, quote request for insurance, visas and airport greeting |
| Book a room, book a tour with dates, rent a car | rooms, tours, rentals | — |
| **Manage my booking and accounts** (The Hoxton, Intrepid, Discover Cars, Marhaba), **loyalty** (Hoxton "Dis-loyalty"), **trip comparison and wish lists** (G Adventures, Naturetrek), **live flight status** (Serengeti "Today's flights"), **webcams and service status** (Windermere), **chat assistants** (Visit Ethiopia, KOA) | none | **B** |

## Type by type

| # | Type | Sites (state) | What the sites do | After |
|---|---|---|---|---|
| 241 | Hotel & Guesthouse | Haile Hotels, The Hoxton (both opened) | Branches, check rates, offers, gift vouchers, meetings, manage booking | **A** offers, vouchers, meetings, hotels. **B** manage booking, loyalty |
| 242 | Resort & Spa | Kuriftu (opened), Six Senses (blocked) | Destinations, resorts, experiences, wellness | **A** offers, vouchers, meetings, resorts |
| 243 | Eco-Lodge | Bale Mountain Lodge (blocked), Lapa Rios (opened) | Suites, experiences, packages | **A** packages |
| 244 | Bed & Breakfast | Ballyvolane, Lydgate House (both opened) | Rooms, special offers, gift vouchers, weddings | **A** offers, vouchers |
| 245 | Hostel | Generator, St Christopher's (both opened) | Destinations, offers, groups | **A** offers, group bookings, hostels |
| 246 | Campground | KOA, Huttopia (both opened) | Find a campground, RV and tent sites, app | **A** offers, campgrounds. **B** app |
| 247 | Safari Lodge | Singita, andBeyond (both opened) | Lodges, enquire, travel vouchers, plan my trip | **A** offers, vouchers, lodges |
| 248 | Desert Camp | Wadi Rum Night Luxury Camp (domain for sale), Desert Nights Camp (does not resolve) | — (both links broken) | — |
| 249 | Wedding Venue | Oheka Castle, Hedsor House (both opened) | Book a tour, pricing and packages, availability | **A** packages, venue tour |
| 250 | Hotel Restaurant | Dinner by Heston, Mott 32 (both opened) | Reservations, locations, newsletter | **A** vouchers, restaurants |
| 251 | Tour Operator | G Adventures, Intrepid (both opened) | Trips by destination and style, deals, tailor-made | **A** deals, private trip, vouchers. **B** compare, wish list |
| 252 | Cultural Guide | Context Travel, Withlocals (both opened) | Tours by city, private tours, dates | **A** vouchers |
| 253 | Historical Tour | Andante, Walks of Italy (both opened) | Brochure, appointment, tours by city | **A** deals, private trip, vouchers |
| 254 | Coffee Tour | Doka Estate, Greenwell Farms (both opened) | Tours, shop, coffee club | **A** vouchers |
| 255 | Photo Tour | Muench, Light & Land (both opened) | Workshops by year and region, calendar | **A** vouchers |
| 256 | Bird Watching | Rockjumper, Naturetrek (both opened) | Enquire, tour calendar, tailor-made | **A** private trip, vouchers |
| 257 | Pilgrimage Tour | 206 Tours (blocked), Catholic Travel Centre (parked page) | — | **A** deals, private trip |
| 258 | Balloon Tour | Royal Balloon, Serengeti Balloon Safaris (both opened) | Book now, fleet, flight photos | **A** vouchers. **B** today's flights |
| 259 | Horse Riding | Unicorn Trails, Equitours (both opened) | Enquiry, special offers, rides by region | **A** private trip, vouchers |
| 260 | Bike Tour | Backroads, Butterfield & Robinson (both opened) | Gift guide, catalogue, find your trip | **A** private trip, vouchers |
| 261 | Lake Cruise | Windermere Lake Cruises, Zephyr Cove (both opened) | Timetables, fares, private hire, groups | **A** timetable, private hire, vouchers. **B** service status |
| 262 | Rafting | OARS, Adrift (both opened) | Trips, packages, book an activity | **A** vouchers |
| 263 | Helicopter Tour | Blue Hawaiian, Maverick (both opened) | Tours by island, charters, book | **A** charters, vouchers |
| 264 | Mountain Climb | Alpine Ascents, Ultimate Kilimanjaro (both opened) | Climbs, dates and prices, book a trip | **A** deals, private trip, vouchers |
| 265 | Tourist Info | Visit Ethiopia, VisitBritain (both opened) | Destinations, events, plan your trip | **A** events. **B** chat assistant |
| 266 | Tourist Car Rental | Europcar, Discover Cars (both opened) | Search, manage booking | — . **B** manage booking |
| 267 | Travel Insurance | World Nomads, SafetyWing (both opened) | Get a quote, buy now | **A** quote request. **B** instant quote and buy |
| 268 | Visa Service | VFS Global, iVisa (both opened) | Start your application | **A** application request. **B** online application |
| 269 | Airport Greet | Marhaba, Royal Airport Concierge (both opened) | Request a quote, find my booking | **A** quote request |
| 270 | Souvenir Shop | British Museum Shop (opened), MoMA Design Store (blocked) | Gifts by person, collections | **A** gift cards |
