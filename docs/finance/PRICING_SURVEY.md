# Seller Price Survey

> Last reviewed: 2026-12-31

> **Confidential: do not copy to the production clone.** Date: 2026-12-23. Goal: check with sellers that the prices
> set on 2026-12-23 are right ([PRICING_RESEARCH.md](PRICING_RESEARCH.md)).
> **Corrected 2026-12-31:** the plan lists and question 13 now match the plans on sale. Do not use an older copy.
> **The Amharic is a draft.** A native speaker must check it before the first interview.

## How to do it

1. **Who:** 30 to 50 sellers who could really use the app. Aim for 10 shops, 10 restaurants or cafés, 5 hotels or guest
   houses and 10 services (salon, repair, tutor). About one third outside Addis Ababa, and at least 4 in 10 women.
2. **Not only friends.** Friends are polite about price. At least two thirds should be people you do not know.
3. **Try it on 3 sellers first.** Fix any question they do not understand, then start.
4. **How:** in person or by phone, about 10 minutes, one seller at a time.
5. **Do not say our price before question 12.** Do not explain or defend it. Write what they say.
6. **Privacy:** ask permission first. Give each seller a number. Do not write their name, phone, ID or bank details.
   If they want news from us, keep that contact on a separate list, only with their permission.
7. Write the answers in [pricing-survey-answers.xlsx](pricing-survey-answers.xlsx). The "Results" page calculates itself.
   Save the filled copy outside Git.

## Say this first

> We are building an app where a business makes its own website, shows products and takes orders. We want a fair price.
> May I ask you 13 questions? It takes 10 minutes. I will not write your name, and you can stop at any time.

> ንግዶች የራሳቸውን ድረ-ገጽ የሚሠሩበት፣ ምርቶቻቸውን የሚያሳዩበትና ትዕዛዝ የሚቀበሉበት መተግበሪያ እየሠራን ነው። ተገቢ ዋጋ ማውጣት እንፈልጋለን።
> 13 ጥያቄዎች ልጠይቅዎት? 10 ደቂቃ ይወስዳል። ስምዎን አልጽፍም፤ በማንኛውም ጊዜ ማቆም ይችላሉ።

## Questions

| # | English | Amharic (draft) |
|---|---|---|
| 1 | What do you sell, and how many people work with you? | ምን ይሸጣሉ? ስንት ሰዎች አብረውዎት ይሠራሉ? |
| 2 | Where do customers find you today? (Telegram, Facebook, TikTok, shop, other) | ደንበኞች ዛሬ የት ያገኙዎታል? (ቴሌግራም፣ ፌስቡክ፣ ቲክቶክ፣ ሱቅ፣ ሌላ) |
| 3 | What do you pay each month for adverts, a website or online selling? (birr) | ለማስታወቂያ፣ ለድረ-ገጽ ወይም በኢንተርኔት ለመሸጥ በወር ስንት ብር ይከፍላሉ? |
| 4 | What is hardest: finding buyers, showing products, taking orders, or getting paid? | በጣም የሚከብድዎት የቱ ነው፦ ገዢ ማግኘት፣ ምርት ማሳየት፣ ትዕዛዝ መቀበል ወይስ ክፍያ ማግኘት? |
| 5 | *Show the app for 2 minutes, then the Premium list below.* What would you use first? | *መተግበሪያውን ለ2 ደቂቃ ያሳዩ።* መጀመሪያ የትኛውን ይጠቀማሉ? |
| 6 | At what monthly price is it so cheap that you would doubt the quality? | በወር ስንት ብር ቢሆን በጣም ርካሽ ከመሆኑ የተነሳ ጥራቱን ይጠራጠራሉ? |
| 7 | At what monthly price is it a good deal? | በወር ስንት ብር ቢሆን ጥሩ ዋጋ ነው ይላሉ? |
| 8 | At what monthly price is it expensive, but you would still think about it? | በወር ስንት ብር ቢሆን ውድ ነው፣ ግን ሊያስቡበት ይችላሉ? |
| 9 | At what monthly price is it too expensive, so you would never buy it? | በወር ስንት ብር ቢሆን በጣም ውድ ስለሆነ ፈጽሞ አይገዙትም? |
| 10 | Would you pay monthly, every 3 months or yearly? By Telebirr, bank or card? | የሚከፍሉት በወር፣ በ3 ወር ወይስ በዓመት ነው? በቴሌብር፣ በባንክ ወይስ በካርድ? |
| 11 | What would you pay for one week of being shown higher in the feed? (0 if nothing) | ለአንድ ሳምንት ከሌሎች በላይ ለመታየት ስንት ብር ይከፍላሉ? (ካልከፈሉ 0) |
| 12 | Premium is ETB 700 a month. Would you join today: yes, maybe or no? Why? | ፕሪሚየም በወር 700 ብር ነው። ዛሬ ይመዘገባሉ፦ አዎ፣ ምናልባት ወይስ አይ? ለምን? |
| 13 | *Only for a business that rents rooms, tours, cars or classes, delivers parcels, or books by staff member. Show the Pro list first.* What is a fair monthly price for Pro? | *ክፍል፣ ጉዞ፣ መኪና ወይም ትምህርት ለሚያስይዙ፣ ዕቃ ለሚያደርሱ ወይም በሠራተኛ ቀጠሮ ለሚይዙ ብቻ። መጀመሪያ የፕሮ ዝርዝሩን ያሳዩ።* ለፕሮ ተገቢ የወር ዋጋ ስንት ብር ነው? |

The lists below come from `backend/lib/subscriptionPlans.ts`. Check them again before the first interview.

**Say first, for every plan:** one website for each business, and no commission to us on sales. Free gives 20 basic section
types and 50 products and services.

**Premium list to show in question 5** (only what works today): 25 more section types (booking, gift cards, product
catalogue, offers, map, video and more), up to 10,000 products and services, online appointment booking, bulk product
import, discount coupons, analytics with charts, and choosing what the feed card shows.

**Pro list to show before question 13:** everything in Premium, online booking for rooms, tours, rentals and classes, parcel
tracking and live location, up to 20,000 products and services, booking by staff member, booking deposits, partner sales, and
an analytics report to download.

The four prices must go up from question 6 to 9. If they do not, ask again kindly. The sheet marks such rows "Check" and
leaves them out.

## How to decide

The Results page shows, for each price, how many sellers call it a good deal and how many would still think about it.

| Result at ETB 700 | Suggested decision |
|---|---|
| 4 in 10 or more would still think about it, **and** 2 in 10 or more say "yes" today | Keep ETB 700 |
| Only one of the two is true | Go back to ETB 500 for the first year, then ask again |
| Neither is true | Go back to ETB 500. Improve what Premium gives, or bring sellers more buyers first |

These limits are our own rule of thumb. People often say yes more easily than they pay, so the first 20 real payments
matter more than any survey. With 30 to 50 answers, a difference of 10 points between two prices may be chance.
Below 30 complete answers, do not decide yet.
