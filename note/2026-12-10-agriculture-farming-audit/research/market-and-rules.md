# Agriculture & Farming category: market and regulatory research (Ethiopia focus)

Research date: 2026-12-10. **Method caveat:** this session used web search only and fetched no pages directly. Every
item below comes from search-result excerpts of the cited pages, not from reading each page in full. Labels:
- **[S]** = seen in a search excerpt from the cited page.
- **[U]** = not confirmed; inference or general industry knowledge.

None of this is legal advice. Check the primary texts (Federal Negarit Gazeta, Ministry of Agriculture, ECTA, the
Ethiopian Agricultural Authority) before building compliance features on them.

## 1. How real sites work (by subcategory)

### Crops & Plantations (Farm Producer, Coffee, Flowers, Spice, Fruit, Vegetables, Teff, Oilseed, Cereal, Horticulture)
- **Farm stores sell by weight and by harvest.** Barn2Door, GrazeCart, Local Line and Harvie are farm storefronts
  that double as the farm's website. They take **pre-orders before harvest** ("take payments up to one year in
  advance and lock in orders before products are harvested"), **pickup days** chosen weekly or monthly, and
  **subscriptions** (CSA boxes, meat shares, dairy) paid up front or with each pickup [S, barn2door.com/delivery;
  grazecart.com/blog; UCANR and UVM extension guides].
- **Products have a unit and often a minimum.** Prices per kg, per quintal (100 kg), per crate, per bunch; wholesale
  buyers see a minimum order and a price for volume [U; Local Line advertises wholesale price lists, S
  localline.co/compare]. In Ethiopia grain, pulses, oilseeds and coffee are quoted in **ETB per quintal** (ECX
  daily trade data, e.g. sesame in birr per quintal) [S, 2merkato.com ECX daily data].
- **Coffee exporters list lots, not products.** Each lot shows the region and washing station or producer,
  **process** (washed, natural), **grade** (G1–G5), **altitude** (e.g. 1,700–2,200 masl), a cup score, bags
  available (60 kg bags) and a **minimum order**; the visitor **requests a sample**; prices are FOB Djibouti, CFR or
  CIF on request [S, sustainableharvest.com; algrano.com lot ET-144; ethiopiancoffeebeans.pages.dev
  "sample requests are always welcome", 48-hour response; greenacres-coffee "volume, grade (G1–G5) and processing
  method", "FOB Djibouti"].
- **EU deforestation rule (EUDR).** Applies to coffee placed on the EU market from **30 December 2026** for large
  and medium operators and **30 June 2027** for micro and small ones (Regulation 2025/2650). Each lot needs plot
  **geolocation** (polygons above 4 ha); Ethiopia is "standard risk"; ECTA's traceability system (ECTMS) links plots
  through the ECTA app and land-use certificates [S, efi.int guide 2026-07 and preparedness check; ico.org TW3;
  trellis.net]. A no-code site cannot hold plot polygons; this is builder B [U].
- **Export coffee pricing is regulated.** The authority sets minimum export prices, checked daily against
  international prices, and exporters must match ECX buying costs [S, addisfortune.news Dec 2024 and Oct 2025].
- **Flowers.** EHPEA members export roses and summer flowers (Gypsophila, Limonium, Hypericum, carnations); real
  sites list varieties with stem length, colour, vase life and availability, and take standing orders from
  importers [S, thursd.com EHPEA articles for varieties; stem length and standing orders U].

### Livestock & Animal Health (Poultry, Fish, Goat & Sheep, Cattle, Beekeeping, Dairy, Vet Services, Vet Pharmacy)
- **Day-old chicks are pre-ordered by batch.** EthioChicken, the largest seller, sells through agents who rear chicks
  for 6–7 weeks before selling [S, acumen.org case study]. Real farm sites take a pre-order for a hatch date and a
  number of chicks; eggs sell by the **tray of 30** [U].
- **Dairy and eggs are delivered on a schedule.** Daily or weekly milk delivery is a subscription (GrazeCart "fresh
  dairy subscriptions") [S, grazecart.com].
- **Live animals sell per head with a viewing**, priced by breed, age and weight; demand peaks before holidays
  (Fasika, Eid al-Adha, Meskel) [U].
- **Honey** is exported to the EU (accredited since 2008); a national honey mark and certification scheme started
  in 2025; moisture limits disqualify many lots [S, giz.de sector brief; allafrica 2025; UNIDO].
- **Vets.** Online vet services such as Vetster are video calls for pets and refer to an in-person visit when an exam
  is needed; they do not cover farm animals [S, vetster.com; catster review]. A farm vet's visit needs the
  **species, number of animals, the problem and where the farm is** [U].
- **Veterinary drugs and feed** are regulated under the Veterinary Drug and Feed Administration and Control
  Proclamation 728/2011: no feed or feed additive may be used unless it meets quality standards; vet drugs and
  vet-drug professionals are licensed [S, leap.unep.org; ampeid.org]. Prescription-only vet drugs should not be
  sold through a shop button [U].

### Inputs & Equipment (Agri Supplies, Farm Machinery, Irrigation, Seed Multiplication, Agrochemical, Feed Mill)
- **Pesticides** are registered under the Pesticide Registration and Control Proclamation 674/2010 (registration,
  manufacture, handling, labelling, use and placing on the market) [S, leap.unep.org]. Real input shops show the
  registration number, the crop and pest, and safety instructions [U].
- **Seed** falls under the Seed Proclamation 1288/2023 (applies to any seed) [S, leap.unep.org; FAOLEX]. Certified
  seed shows the variety, class and lot [U].
- **Digital input channels.** Lersha sells inputs through an app, a call centre and agents with same-day delivery
  (as reported); the government e-voucher reaches 9.5 million smallholders [S, howwemadeitinafrica; MoA Digital
  Agriculture Roadmap]. Farmers order by phone and agent more than by checkout [U].
- **Tractors and ploughing** are hired by the hour, the day or **per hectare**, with an operator [U].

### Processing & Services (Agro-Processing, Organic Certification, Soil Testing, Farm Software, Cooperative, Extension)
- **Soil testing:** the farmer brings or sends a sample; the lab gives results and a fertiliser advice; prices per
  sample and per test package [U].
- **Cooperatives and unions** buy from members and sell to buyers and exporters; they show what they collect,
  seasons and contacts [U]. Cooperative Societies Proclamation 985/2016 not confirmed by search [U].
- **Organic certification:** certificates (EU organic, Fairtrade, Rainforest Alliance) have a body, a scope and an
  expiry date [U].

## 2. What this means for builder A (no-code owner)
- Prices need a **unit** (kg, quintal, tray, litre, head, stem, bag, hectare) and the order a **quantity in that
  unit**, with an optional **minimum**.
- **Seasonal availability** ("in season", "next harvest in March") and **pre-orders** for a harvest or hatch date.
- **Repeat deliveries** of milk, eggs or vegetables on a schedule.
- **Sample requests** and lot fields (grade, process, altitude, bags) for coffee and other export crops; quotes with
  quantity, destination and Incoterm.
- **Farm visits** by vets and advisers asking the animal, how many, the problem and where.
- **Live animals** sold per head with an enquiry and a viewing, like cars and flats.
- **Registration and licence numbers** with expiry for pesticides, seed, vet drugs and organic certificates.

## 3. What belongs to builder B (skilled developer, plan only)
- EUDR traceability (plot polygons, due-diligence statements, ECTMS links); ECX and export-licence integrations.
- Farm management software, herd and flock records, cold-chain and logistics, input marketplaces with agents.
- Market price feeds; e-voucher and mobile-money subsidy links; IoT irrigation and sensors.

## Sources (search excerpts)
- barn2door.com/delivery, barn2door.com/overview, grazecart.com/blog/best-ecommerce-platform-for-farm-stores,
  localline.co/compare/barn2door-old, UCANR extension chart (class.ucanr.edu), ACES ANR-2933
- sustainableharvest.com/experience-the-boutique-coffees-of-ethiopia, algrano.com (ET-144),
  ethiopiancoffeebeans.pages.dev, greenacres-coffee.netlify.app
- efi.int (Ethiopian coffee value chain and the EUDR, 2026; preparedness check 2025), ico.org TW3 EUDR 2026-05-27,
  trellis.net (EUDR December 2026 deadline)
- addisfortune.news (ECX price floors, Dec 2024; export price rule, Oct 2025), 2merkato.com ECX daily trade data
- leap.unep.org (Proclamations 674/2010, 728/2011, 1288/2023), ampeid.org, moa.gov.et
- acumen.org (EthioChicken), howwemadeitinafrica.com (Lersha), moa.gov.et Digital Agriculture Roadmap
- thursd.com and ehpea.org (flowers), giz.de, allafrica.com and unido.org (honey)
- vetster.com, catster.com (online vets)
