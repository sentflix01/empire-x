// Chosen sample photos per business type. A ref is "<search slug>#<index>" into the cached
// Unsplash search response cache/<slug>.json (kept in the working folder, not in Git).
// type -> dict(hero, about, gallery[], items{name: ref}); ref = "cacheslug#index"
export const P = {};
P['Bakery & Pastry'] = { hero: 'bakery-bread-display#10', about: 'bakery-bread-display#1',
  gallery: ['bakery-bread-display#3','bakery-bread-display#19','croissant#25'],
  items: {'Sourdough loaf':'bakery-bread-display#13','Croissant':'croissant#3','Birthday cake':'birthday-cake#16'} };
P['Coffee Shop'] = { hero: 'cappuccino-latte-art#17', about: 'cappuccino-latte-art#11',
  gallery: ['cappuccino-latte-art#7','croissant#20','ethiopian-coffee-ceremony#4'],
  items: {'Cappuccino':'cappuccino-latte-art#5','Macchiato':'cappuccino-latte-art#13','Black coffee':'ethiopian-coffee-ceremony#5','Croissant':'croissant#5'} };
P['Pizza & Italian'] = { hero: 'pizza-margherita#2', about: 'pizza-margherita#20',
  gallery: ['pizza-margherita#1','pizza-margherita#22','spaghetti-bolognese#20','pizza-margherita#29'],
  items: {'Margherita':'pizza-margherita#11','Vegetable pizza':'pizza-margherita#12','Spaghetti bolognese':'spaghetti-bolognese#10'} };
P['Chinese & Asian'] = { hero: 'noodles-stir-fry#0', about: 'noodles-stir-fry#14',
  gallery: ['noodles-stir-fry#16','spring-rolls#9','noodles-stir-fry#3'],
  items: {'Beef noodles':'noodles-stir-fry#8','Spring rolls':'spring-rolls#11'} };
P['Juice Bar'] = { hero: 'smoothie#10', about: 'avocado-juice#22',
  gallery: ['smoothie#2','avocado-juice#4','smoothie#28'],
  items: {'Avocado juice':'avocado-juice#7','Mango juice':'smoothie#25','Spris':'smoothie#12'} };
P['Smoothie Bar'] = { hero: 'smoothie#2', about: 'smoothie#9',
  gallery: ['smoothie#3','smoothie#19','smoothie#7'],
  items: {'Berry smoothie':'smoothie#5','Green smoothie':'avocado-juice#3','Smoothie bowl':'smoothie#11','Banana and peanut':'smoothie#26'} };
P['Ice Cream Shop'] = { hero: 'ice-cream-scoops#15', about: 'ice-cream-scoops#24',
  gallery: ['ice-cream-scoops#7','ice-cream-scoops#14','ice-cream-scoops#9','ice-cream-scoops#22'],
  items: {'Two scoops':'ice-cream-scoops#3','Sundae':'ice-cream-scoops#19','Fruit sorbet':'ice-cream-scoops#4','Milkshake':'smoothie#29'} };
P['Food Truck'] = { hero: 'burger-and-fries#0', about: 'burger-and-fries#23',
  gallery: ['burger-and-fries#13','burger-and-fries#17','burger-and-fries#27'],
  items: {'Beef burger':'burger-and-fries#2'} };
P['Food Delivery'] = { hero: 'burger-and-fries#18', about: 'meal-prep-containers#4',
  gallery: ['burger-and-fries#15'],
  items: {'Burger and fries':'burger-and-fries#16','Lunch box':'meal-prep-containers#1'} };
P['Butcher Shop'] = { hero: 'butcher-shop-meat#21', about: 'butcher-shop-meat#16',
  gallery: ['butcher-shop-meat#1','butcher-shop-meat#12','butcher-shop-meat#10'],
  items: {'Beef':'butcher-shop-meat#24','Lamb (1 kg)':'butcher-shop-meat#25'} };
P['Fish Market'] = { hero: 'fresh-fish-market#14', about: 'fresh-fish-market#21',
  gallery: ['fresh-fish-market#0','fresh-fish-market#24','fresh-fish-market#3','fresh-fish-market#22'],
  items: {} };
P['Honey & Organic'] = { hero: 'honey-jar#29', about: 'honey-jar#14',
  gallery: ['honey-jar#16','honey-jar#6','honey-jar#19'],
  items: {'Forest honey (500 g)':'honey-jar#10'} };
P['Spice Shop'] = { hero: 'spices-market#2', about: 'spices-market#20',
  gallery: ['spices-market#15','spices-market#11','spices-market#16','spices-market#21'],
  items: {'Berbere':'spices-market#19'} };
P['Craft Brewery'] = { hero: 'craft-beer#15', about: 'craft-beer#12',
  gallery: ['craft-beer#8','craft-beer#28','craft-beer#9'],
  items: {'Pale ale':'craft-beer#17','Amber lager':'craft-beer#27'} };
P['Meal Prep Service'] = { hero: 'meal-prep-containers#0', about: 'meal-prep-containers#12',
  gallery: ['meal-prep-containers#9','meal-prep-containers#2','meal-prep-containers#29'],
  items: {'High-protein meal':'meal-prep-containers#11','Vegetarian meal':'meal-prep-containers#8','Fasting meal':'meal-prep-containers#3'} };
P['Catering Business'] = { hero: 'catering-buffet#3', about: 'catering-buffet#13',
  gallery: ['catering-buffet#22','catering-buffet#2','catering-buffet#20','catering-buffet#29'],
  items: {'Wedding buffet':'catering-buffet#16','Office lunch':'meal-prep-containers#9','Coffee ceremony for events':'ethiopian-coffee-ceremony#1'} };
P['Cooking Classes'] = { hero: 'cooking-class#1', about: 'cooking-class#7',
  gallery: ['cooking-class#0','cooking-class#13','cooking-class#27','cooking-class#6'],
  items: {'Baking class':'cooking-class#22','Private class':'cooking-class#4'} };
P['Ethiopian Restaurant'] = { hero: 'ethiopian-food-injera--landscape#5', about: 'ethiopian-food#2',
  gallery: ['ethiopian-food#23','ethiopian-coffee-ceremony#20','ethiopian-coffee-ceremony#7','ethiopian-food#19'],
  items: {'Beef tibs':'ethiopian-food-injera--landscape#10','Ethiopian coffee':'ethiopian-coffee-ceremony#4'} };
P['Tej & Traditional'] = { hero: 'ethiopian-food#23', about: 'ethiopian-coffee-ceremony#20',
  gallery: ['ethiopian-food#2','ethiopian-coffee-ceremony#7','ethiopian-food-injera--landscape#5'],
  items: {'Tibs':'ethiopian-food-injera--landscape#10'} };
P['Vegan Restaurant'] = { hero: 'vegan-bowl#3', about: 'vegan-bowl#24',
  gallery: ['vegan-bowl#0','vegan-bowl#18','vegan-bowl#17','chickpea-curry#26'],
  items: {'Lentil bowl':'vegan-bowl#12','Chickpea curry':'chickpea-curry#12','Avocado salad':'vegan-bowl#4','Fresh juice':'smoothie#28'} };
P['Lounge & Café'] = { hero: 'cafe-interior#21', about: 'cafe-interior#13',
  gallery: ['cafe-interior#15','cafe-interior#6','cappuccino-latte-art#14','cafe-interior#23'],
  items: {'Cappuccino':'cappuccino-latte-art#4','Club sandwich':'club-sandwich#2','Fruit salad':'fruit-salad#2','Fresh juice':'smoothie#21'} };
P['Food Truck']['items']['Sambusa']='samosa#0';
P['Food Truck']['gallery'].push('samosa#24');
P['Juice Bar']['items']['Fruit salad']='fruit-salad#17';
P['Meal Prep Service']['items']['Fruit box']='fruit-salad#16';
P['Street Food Aggregator'] = { hero: 'street-food-vendor-africa#18', about: 'street-food-vendor-africa#1',
  gallery: ['samosa#12','roasted-peanuts-snack#23','samosa#21'],
  items: {'Sambusa':'samosa#13','Fresh juice':'smoothie#21'} };
P['Snacks Brand'] = { hero: 'roasted-peanuts-snack#16', about: 'roasted-peanuts-snack#13',
  gallery: ['roasted-peanuts-snack#0','roasted-peanuts-snack#22','roasted-peanuts-snack#29'],
  items: {'Peanut snack (200 g)':'roasted-peanuts-snack#14'} };
P['Beverage Distributor'] = { hero: 'beverage-warehouse-crates#0', about: 'beverage-warehouse-crates#1',
  gallery: ['beverage-warehouse-crates#5'], items: {} };
P['Coffee Export'] = { hero: 'green-coffee-beans-sacks#1', about: 'green-coffee-beans-sacks#16',
  gallery: ['green-coffee-beans-sacks#13','green-coffee-beans-sacks#28','coffee-roasting#22','green-coffee-beans-sacks#26'],
  items: {'Green coffee, washed Yirgacheffe':'green-coffee-beans-sacks#3','Green coffee, natural Sidama':'green-coffee-beans-sacks#5','Roasted coffee (1 kg)':'coffee-roasting#20'} };
P['Oil Distributor'] = { hero: 'cooking-oil-bottles#2', about: 'cooking-oil-bottles#25',
  gallery: ['cooking-oil-bottles#1','cooking-oil-bottles#22'],
  items: {'Cooking oil (5 L)':'cooking-oil-bottles#16'} };
P['Bottled Water'] = { hero: 'water-bottles#4', about: 'water-bottles#25',
  gallery: ['water-bottles#28','water-bottles#6','water-bottles#1'],
  items: {'Water 500 ml (pack of 12)':'water-bottles#10'} };
P['Ice Supply'] = { hero: 'ice-cubes#0', about: 'ice-cubes#11',
  gallery: ['ice-cubes#3','ice-cubes#24','ice-cubes#2'],
  items: {'Ice cubes (10 kg bag)':'ice-cubes#15'} };
P['Restaurant Supply'] = { hero: 'commercial-kitchen#27', about: 'commercial-kitchen#5',
  gallery: ['commercial-kitchen#15','commercial-kitchen#25','commercial-kitchen#0'],
  items: {'Kitchen equipment':'commercial-kitchen#28'} };
P['Chinese & Asian']['items']['Vegetable fried rice']='fried-rice#7';
P['Chinese & Asian']['gallery'].push('fried-rice#12');
P['Fish Market']['items']['Tilapia']='tilapia-fish#13';
P['Fish Market']['gallery'].push('tilapia-fish#0');
P['Honey & Organic']['gallery'].push('lentil-soup#20');
P['Canteen Service'] = { hero: 'school-canteen-lunch#27', about: 'school-canteen-lunch#18',
  gallery: ['school-canteen-lunch#5','school-canteen-lunch#12','commercial-kitchen#18'],
  items: {'Lunch plate':'school-canteen-lunch#6','Fasting plate':'chickpea-curry#1','Tea or coffee':'ethiopian-coffee-ceremony#5'} };
P['Beverage Distributor']['gallery'].push('beverage-warehouse-crates#4','water-bottles#4');
P['Food Delivery']['gallery'].push('meal-prep-containers#14','burger-and-fries#25');
P['Oil Distributor']['gallery'].push('cooking-oil-bottles#7');
// --- Hospitality & Tourism ---
P['Tour Operator'] = { hero: 'ethiopia#0', about: 'ethiopia#2',
  gallery: ['ethiopia#3','ethiopia#21','ethiopia#8','ethiopia#13','ethiopia#14','ethiopia#24'],
  items: {'4-day Simien trek':'ethiopia#10','Lalibela day trip':'ethiopia#4'} };
P['Historical Tour'] = { hero: 'ethiopia#4', about: 'ethiopia#18',
  gallery: ['ethiopia#9','lalibela#2','ethiopia#13'],
  items: {'Gondar castles':'ethiopia#3','Northern circuit':'lalibela#4'} };
P['Pilgrimage Tour'] = { hero: 'ethiopia#17', about: 'lalibela#19',
  gallery: ['ethiopia#18','lalibela#5','ethiopia#2'],
  items: {'Lalibela pilgrimage':'ethiopia#4'} };
P['Desert Camp'] = { hero: 'ethiopia#8', about: 'ethiopia#22',
  gallery: ['ethiopia#14','ethiopia#16','ethiopia#28'],
  items: {'Sunrise walk':'ethiopia#26'} };
P['Mountain Climb'] = { hero: 'ethiopia#21', about: 'lalibela#7',
  gallery: ['ethiopia#0','ethiopia#1','lalibela#1'],
  items: {'Ras Dashen climb':'ethiopia#10','Day hike':'ethiopia#24'} };
P['Balloon Tour'] = { hero: 'hot-air-balloon#15', about: 'hot-air-balloon#9',
  gallery: ['hot-air-balloon#2','hot-air-balloon#12','hot-air-balloon#22'],
  items: {'Sunrise flight':'hot-air-balloon#13','Photo package':'hot-air-balloon#14','Private basket':'hot-air-balloon#25'} };
P['Rafting'] = { hero: 'white-water-rafting#0', about: 'white-water-rafting#23',
  gallery: ['white-water-rafting#2','white-water-rafting#5','white-water-rafting#9'],
  items: {'Full-day rafting':'white-water-rafting#8','Half-day rafting':'white-water-rafting#10','Group trip':'white-water-rafting#1'} };
P['Hotel & Guesthouse'] = { hero: 'hotel-room#1', about: 'hotel-room#6',
  gallery: ['hotel-room#2','hotel-room#15','hotel-room#17'],
  items: {'Double room':'hotel-room#0','Single room':'hotel-room#5','Family room':'hotel-room#26'} };
P['Bed & Breakfast'] = { hero: 'hotel-room#11', about: 'hotel-room#15',
  gallery: ['hotel-room#24','hotel-room#14','hotel-room#21'],
  items: {'Double room':'hotel-room#4','Twin room':'hotel-room#26'} };
P['Resort & Spa'] = { hero: 'resort-pool#1', about: 'spa-massage#11',
  gallery: ['resort-pool#4','spa-massage#25','resort-pool#17'],
  items: {'Spa day':'spa-massage#23','Lake-view room':'hotel-room#18','Garden room':'eco-lodge#15'} };
P['Wedding Venue'] = { hero: 'wedding-reception-venue#1', about: 'wedding-reception-venue#4',
  gallery: ['wedding-reception-venue#6','wedding-reception-venue#15','wedding-reception-venue#29'],
  items: {'Garden and hall':'wedding-reception-venue#20','Decoration and lighting':'wedding-reception-venue#0','Engagement party':'wedding-reception-venue#5'} };
P['Eco-Lodge'] = { hero: 'eco-lodge#0', about: 'eco-lodge#23',
  gallery: ['eco-lodge#1','eco-lodge#12','eco-lodge#25'],
  items: {'Tukul':'eco-lodge#29','Guided nature walk':'eco-lodge#27'} };
P['Hostel'] = { hero: 'hostel-dorm#25', about: 'hostel-dorm#14',
  gallery: ['hostel-dorm#12','hostel-dorm#26','hostel-dorm#3'],
  items: {'Bed in a shared room':'hostel-dorm#1','Private room':'hotel-room#16'} };
P['Campground'] = { hero: 'camping-tent#1', about: 'camping-tent#19',
  gallery: ['camping-tent#5','camping-tent#21','camping-tent#26'],
  items: {'Tent pitch':'camping-tent#17','Tent with bedding':'camping-tent#0'} };
P['Hotel Restaurant'] = { hero: 'hotel-breakfast-buffet#9', about: 'hotel-breakfast-buffet#28',
  gallery: ['hotel-breakfast-buffet#19','hotel-breakfast-buffet#15','hotel-breakfast-buffet#7'],
  items: {'Breakfast buffet':'hotel-breakfast-buffet#6'} };
P['Tourist Info'] = { hero: 'travel-map-planning#3', about: 'travel-map-planning#20',
  gallery: ['travel-map-planning#9','travel-map-planning#13','travel-map-planning#16'],
  items: {'City map':'travel-map-planning#0','Trip planning':'travel-map-planning#7'} };
P['Tourist Car Rental'] = { hero: 'land-cruiser#4', about: 'land-cruiser#18',
  gallery: ['land-cruiser#14','land-cruiser#22','land-cruiser#24'],
  items: {'Land Cruiser with driver':'land-cruiser#6'} };
P['Cultural Guide'] = { hero: 'addis-ababa#24', about: 'ethiopian-coffee-ceremony#1',
  gallery: ['addis-ababa#7','addis-ababa#18','addis-ababa#25'],
  items: {'City walk':'addis-ababa#11','Coffee ceremony visit':'ethiopian-coffee-ceremony#7'} };
P['Bird Watching'] = { hero: 'african-birds#14', about: 'african-birds#21',
  gallery: ['african-birds#2','african-birds#22','african-birds#5'],
  items: {'Lake birding':'african-birds#17','Morning birding':'african-birds#4'} };
P['Coffee Tour'] = { hero: 'coffee-farm#21', about: 'coffee-farm#29',
  gallery: ['coffee-farm#22','coffee-farm#27','coffee-farm#26'],
  items: {'Coffee farm morning':'coffee-farm#14','Roasting class':'coffee-farm#17','Private group visit':'coffee-farm#16'} };
P['Safari Lodge'] = { hero: 'safari#1', about: 'eco-lodge#9',
  gallery: ['safari#3','safari#16','safari#11'],
  items: {'Game drive':'safari#14','Lodge room':'eco-lodge#3'} };
P['Horse Riding'] = { hero: 'horse-riding#11', about: 'horse-riding#28',
  gallery: ['horse-riding#1','horse-riding#3','horse-riding#24'],
  items: {'One-hour ride':'horse-riding#21','Half-day ride':'horse-riding#29','Riding lesson':'horse-riding#0'} };
P['Bike Tour'] = { hero: 'mountain-bike-trail#7', about: 'mountain-bike-trail#17',
  gallery: ['mountain-bike-trail#5','mountain-bike-trail#14','mountain-bike-trail#29'],
  items: {'Hill ride':'mountain-bike-trail#24','Bike hire':'mountain-bike-trail#23'} };
P['Photo Tour'] = { hero: 'photographer-travel#1', about: 'photographer-travel#4',
  gallery: ['photographer-travel#14','photographer-travel#22','photographer-travel#26'],
  items: {'Sunrise photo walk':'photographer-travel#23','Multi-day photo trip':'photographer-travel#15'} };
P['Souvenir Shop'] = { hero: 'handicraft-market#2', about: 'handicraft-market#9',
  gallery: ['handicraft-market#7','handicraft-market#19','handicraft-market#8'],
  items: {'Handwoven scarf':'handicraft-market#26','Coffee pot (jebena)':'ethiopian-coffee-ceremony#3'} };
P['Visa Service'] = { hero: 'passport#0', about: 'passport#20',
  gallery: ['passport#9','passport#29','airport-arrivals#1'],
  items: {'Document check':'passport#3'} };
P['Travel Insurance'] = { hero: 'airport-arrivals#1', about: 'travel-map-planning#5',
  gallery: ['airport-arrivals#10','passport#29','travel-map-planning#26'], items: {} };
P['Airport Greet'] = { hero: 'airport-arrivals#20', about: 'airport-arrivals#0',
  gallery: ['airport-arrivals#17','airport-arrivals#6','airport-arrivals#21'],
  items: {'Meet and greet':'airport-arrivals#4','Transfer to your hotel':'land-cruiser#13','Fast-track help':'airport-arrivals#22'} };
P['Lake Cruise'] = { hero: 'boat-on-lake#20', about: 'boat-on-lake#25',
  gallery: ['boat-on-lake#14','boat-on-lake#17','boat-on-lake#8'],
  items: {'Sunset cruise':'boat-on-lake#22','Private boat':'boat-on-lake#21'} };
P['Helicopter Tour'] = { hero: 'helicopter#21', about: 'helicopter#13',
  gallery: ['helicopter#22','helicopter#8','helicopter#2'],
  items: {'Scenic flight':'helicopter#14','Photo flight':'helicopter#7','Charter':'helicopter#10'} };
// --- Beauty & Personal Care ---
P['Hair Salon'] = { hero: 'salon-chair#13', about: 'hair-salon-interior#19',
  gallery: ['hair-salon-interior#14','hair-salon-interior#9','hair-salon-interior#10'],
  items: {'Box braids':'box-braids#0','Colour':'hair-extensions#14','Wash and blow-dry':'hair-dryer#1',
         'Shampoo and treatments you use in the salon':'hair-salon-interior#1'} };
P['Nail Studio'] = { hero: 'manicure#21', about: 'nail-polish#4',
  gallery: ['manicure#27','manicure#11','nail-polish#22'],
  items: {'Gel manicure':'manicure#19','Nail art':'manicure#13','Pedicure':'pedicure#13',
         'Polish and nail care you use in the salon':'nail-polish#13'} };
P['Bridal Services'] = { hero: 'makeup-brushes#18', about: 'makeup-brushes#21',
  gallery: ['makeup-palette#13','makeup-brushes#26','henna-hand#3'],
  items: {'Bridal makeup':'makeup-brushes#3','Bridal party makeup':'makeup-palette#4','Trial session':'makeup-palette#14'} };
P["Men's Grooming"] = { hero: 'barbershop#0', about: 'barbershop#21',
  gallery: ['barbershop#22','straight-razor-shave#10','barbershop#20'],
  items: {'Beard oil':'essential-oils#12','Shaving kit':'straight-razor-shave#16','Beard shape-up':'straight-razor-shave#4',
         'Face cleanse':'facial-treatment#16','Hot towel shave':'straight-razor-shave#2'} };
P['Skin Care'] = { hero: 'skincare-products#16', about: 'skincare-products#2',
  gallery: ['skincare-products#18','skincare-products#7','skincare-products#20'],
  items: {'Cleansers and creams you use in the salon':'skincare-products#1','Deep cleansing facial':'facial-treatment#2',
         'Facial':'facial-treatment#19','Skin consultation':'skincare-products#3'} };
P['Waxing Salon'] = { hero: 'wax#2', about: 'spa#1',
  gallery: ['wax#6','spa#27','skincare-products#26'],
  items: {'Aftercare products you use in the salon':'skincare-products#1','Brow shaping':'eyebrow#9'} };
P['Massage Therapy'] = { hero: 'massage-therapy#2', about: 'massage-therapy#25',
  gallery: ['massage-therapy#0','massage-therapy#6','massage-therapy#17'],
  items: {'Deep-tissue massage':'massage-therapy#8','Massage':'massage-therapy#5','Relaxation massage':'massage-therapy#23'} };
P['Aromatherapy'] = { hero: 'aromatherapy#17', about: 'aromatherapy#2',
  gallery: ['aromatherapy#10','aromatherapy#12','aromatherapy#20'],
  items: {'Blend for sleep':'aromatherapy#6','Essential oil':'aromatherapy#13','Aromatherapy massage':'aromatherapy#0',
         'Oil blend':'aromatherapy#3','Steam with oils':'aromatherapy#29'} };
P['Henna Art'] = { hero: 'henna-hand#16', about: 'henna-hand#19',
  gallery: ['henna-hand#17','henna-hand#11','henna-hand#21'],
  items: {'Henna cones':'henna-hand#24','Bridal henna':'henna-hand#3','Event henna':'henna-hand#26','Hand henna':'henna-hand#12'} };
P['Permanent Makeup'] = { hero: 'makeup-brushes#10', about: 'eyelash-extensions#14',
  gallery: ['eyebrow#7','eyebrow#29','makeup-brushes#16'],
  items: {'Brow microblading':'eyelash-extensions#8'} };
P['Lash Extensions'] = { hero: 'eyelash-extensions#12', about: 'eyelash-extensions#1',
  gallery: ['eyelash-extensions#2','eyelash-extensions#29','eyelash-extensions#7'],
  items: {'Classic full set':'eyelash-extensions#19','Lash fill':'eyelash-extensions#4','Lash removal':'eyelash-extensions#6'} };
P['Barber Supply'] = { hero: 'barbershop#8', about: 'hair-clipper#26',
  gallery: ['barbershop#27','hair-clipper#4','barbershop#22'],
  items: {'Hair clipper':'hair-clipper#24'} };
P['Beauty School'] = { hero: 'makeup-palette#9', about: 'makeup-palette#12',
  gallery: ['makeup-palette#28','box-braids#1','manicure#3'],
  items: {'Braiding course':'box-braids#0','Makeup course':'makeup-palette#2','Nail technician course':'manicure#0'} };
P['Fitness Wear'] = { hero: 'leggings#8', about: 'running-shoes#17',
  gallery: ['leggings#7','leggings#16','leggings#9'],
  items: {'Leggings':'leggings#12','Running shoes':'running-shoes#3','Sports top':'sports-bra#1'} };
P['Herbal Beauty'] = { hero: 'shea-butter#1', about: 'shea-butter#3',
  gallery: ['essential-oils#14','shea-butter#2','clay-mask#4'],
  items: {'Body butter':'shea-butter#4','Face mask powder':'clay-mask#0','Hair oil':'essential-oils#24'} };
P['Hair Extensions'] = { hero: 'hair-extensions#15', about: 'hair-extensions#22',
  gallery: ['hair-extensions#19','hair-extensions#9','hair-extensions#10'],
  items: {'Clip-in set':'hair-extensions#13','Human hair bundle':'hair-extensions#11',
         'Extension consultation':'hair-extensions#12','Extension fitting':'hair-extensions#21'} };
P['Wig Shop'] = { hero: 'wig#10', about: 'wig#26',
  gallery: ['wig#11','wig#13','wig#0'],
  items: {'Lace front wig':'wig#5','Synthetic wig':'wig#23','Custom wig making':'wig#21'} };
P['Cosmetic Dentistry'] = { hero: 'dental-clinic#25', about: 'dental-clinic#0',
  gallery: ['dental-clinic#2','dental-clinic#24','dental-clinic#28'],
  items: {'Smile consultation':'dental-clinic#11','Teeth cleaning':'dental-clinic#1','Veneers':'dental-clinic#6'} };
P['Weight Loss'] = { hero: 'meal-prep#0', about: 'meal-prep#1',
  gallery: ['meal-prep#13','meal-prep#3','meal-prep#27'],
  items: {'Meal planning session':'meal-prep#10'} };
P['Tattoo Studio'] = { hero: 'tattoo-studio#7', about: 'tattoo-studio#3',
  gallery: ['tattoo-studio#1','tattoo-studio#11','tattoo-studio#4'],
  items: {'Design consultation':'tattoo-studio#15','Small tattoo':'tattoo-studio#0','Touch-up':'tattoo-studio#20'} };
P["Men's Salon"] = { hero: 'barbershop#29', about: 'barbershop#6',
  gallery: ['hair-salon-interior#28','hair-salon-interior#20','barbershop#24'],
  items: {'Haircut':'hair-clipper#2','Haircut and beard trim':'straight-razor-shave#5'} };
P['Personal Stylist'] = { hero: 'clothing-rack#1', about: 'clothing-rack#0',
  gallery: ['clothing-rack#14','clothing-rack#24','clothing-rack#28'],
  items: {'Shopping session':'clothing-rack#22','Style consultation':'clothing-rack#13','Wardrobe review':'clothing-rack#3'} };
P['Image Consultant'] = { hero: 'color-swatches#10', about: 'clothing-rack#5',
  gallery: ['color-swatches#3','clothing-rack#20','color-swatches#8'],
  items: {'Colour swatch wallet':'color-swatches#23','Colour analysis':'color-swatches#5','Personal image session':'clothing-rack#17'} };
P['Perfume Shop'] = { hero: 'perfume-bottle#6', about: 'perfume-bottle#12',
  gallery: ['perfume-bottle#15','perfume-bottle#16','perfume-bottle#4'],
  items: {'Eau de parfum 100 ml':'perfume-bottle#14','Oud oil 12 ml':'perfume-bottle#9'} };
P['Natural Soap'] = { hero: 'handmade-soap#0', about: 'handmade-soap#8',
  gallery: ['handmade-soap#15','handmade-soap#2','handmade-soap#3'],
  items: {'Coffee scrub soap':'handmade-soap#18','Shea butter soap':'handmade-soap#11','Soap gift box':'handmade-soap#27'} };
P['Beauty Box'] = { hero: 'skincare-products#7', about: 'handmade-soap#19',
  gallery: ['makeup-palette#5','skincare-products#24','nail-polish#28'],
  items: {'Gift box':'handmade-soap#27','Mini sample box':'skincare-products#15','Monthly beauty box':'makeup-brushes#0'} };
P['Makeup Agency'] = { hero: 'makeup-brushes#9', about: 'makeup-brushes#24',
  gallery: ['makeup-palette#15','makeup-brushes#12','makeup-palette#17'],
  items: {'Event makeup':'makeup-brushes#5','Makeup lesson':'makeup-palette#21','Photo shoot makeup':'makeup-brushes#17'} };
P['Beauty Equipment'] = { hero: 'salon-chair#14', about: 'hair-salon-interior#23',
  gallery: ['salon-chair#21','hair-dryer#3','hair-salon-interior#11'],
  items: {'Hair dryer':'hair-dryer#10','Salon chair':'salon-chair#22'} };
P['Reflexology'] = { hero: 'massage-therapy#10', about: 'spa#27',
  gallery: ['massage-therapy#13','pedicure#7','spa#21'],
  items: {'Foot reflexology':'massage-therapy#28','Hand and foot session':'massage-therapy#15','Package of 5 sessions':'spa#19'} };
P['Body Sculpting'] = { hero: 'spa#16', about: 'spa#12',
  gallery: ['spa#3','spa#18','spa#20'],
  items: {'Body treatment session':'massage-therapy#9'} };
// --- Business & Commerce ---
P['Fashion & Clothing Store'] = { hero: 'clothing-boutique#8', about: 'clothing-boutique#18',
  gallery: ['clothing-boutique#3','clothing-boutique#15','clothing-boutique#11'],
  items: {'Hand-woven cotton dress':'clothing-boutique#16','Linen shirt':'clothing-boutique#5'} };
P['Electronics & Appliances'] = { hero: 'electronics-store#21', about: 'electronics-store#5',
  gallery: ['electronics-store#27','electronics-store#0','electronics-store#10'],
  items: {} };
P['Pharmacy & Drugstore'] = { hero: 'pharmacy#2', about: 'pharmacy#3',
  gallery: ['pharmacy#25','pharmacy#0','pharmacy#11'],
  items: {'Digital thermometer':'pharmacy#20','Paracetamol 500 mg':'pharmacy#16','Vitamin C 1000 mg':'pharmacy#24'} };
P['Supermarket & Grocery'] = { hero: 'supermarket#3', about: 'supermarket#1',
  gallery: ['supermarket#8','supermarket#25','supermarket#10'], items: {} };
P['Real Estate Agency'] = { hero: 'apartment-interior#11', about: 'apartment-interior#0',
  gallery: ['apartment-interior#14','apartment-interior#9','apartment-interior#22'],
  items: {'3-bedroom apartment, Bole':'apartment-interior#24','Office space, Kazanchis':'office-interior#22'} };
P['Auto Parts & Garage'] = { hero: 'auto-parts#8', about: 'auto-parts#14',
  gallery: ['auto-parts#7','auto-parts#11','auto-parts#24'],
  items: {'Brake pads':'auto-parts#20','Engine oil 5W-30, 4 L':'motor-oil#3','Car service':'auto-parts#10','Fitting parts you buy here':'auto-parts#17'} };
P['Wholesale Supplier'] = { hero: 'warehouse#21', about: 'warehouse#9',
  gallery: ['warehouse#19','warehouse#11','warehouse#24'],
  items: {'Large orders':'warehouse#0'} };
P['Import/Export'] = { hero: 'shipping-containers-port#3', about: 'shipping-containers-port#9',
  gallery: ['shipping-containers-port#1','shipping-containers-port#15','shipping-containers-port#20'],
  items: {'Freight coordination':'shipping-containers-port#7','Product sourcing':'warehouse#1'} };
P['Furniture & Decor'] = { hero: 'furniture-showroom#0', about: 'furniture-showroom#9',
  gallery: ['furniture-showroom#4','furniture-showroom#6','furniture-showroom#22'],
  items: {'Dining table set':'furniture-showroom#3','Three-seat sofa':'furniture-showroom#11','Made-to-measure furniture':'furniture-showroom#28'} };
P['Bookshop & Stationery'] = { hero: 'bookstore#27', about: 'bookstore#4',
  gallery: ['bookstore#3','bookstore#14','bookstore#29'],
  items: {'Notebook pack':'office-supplies#19'} };
P['Hardware Store'] = { hero: 'hardware-store#18', about: 'hardware-store#3',
  gallery: ['hardware-store#10','hardware-store#7','hardware-store#0'],
  items: {'Wall paint 20 L':'paint-cans#6','Building materials order':'hardware-store#9'} };
P['Toys & Children'] = { hero: 'toys#0', about: 'toys#5',
  gallery: ['toys#7','toys#17','toys#14'],
  items: {'Building blocks set':'toys#29','Remote-control car':'toys#21'} };
P['Sports Equipment'] = { hero: 'sports-equipment#4', about: 'sports-equipment#19',
  gallery: ['sports-equipment#1','sports-equipment#7','sports-equipment#11'],
  items: {'Dumbbell pair':'sports-equipment#2','Football':'sports-equipment#26','Running shoes':'running-shoes#3','Racket stringing':'sports-equipment#23'} };
P['Jewelry Shop'] = { hero: 'jewelry#15', about: 'jewelry#7',
  gallery: ['jewelry#27','jewelry#6','jewelry#23'],
  items: {'Gold pendant necklace':'jewelry#12','Wedding ring':'jewelry#9'} };
P['Office Supplies'] = { hero: 'office-supplies#1', about: 'office-supplies#16',
  gallery: ['office-supplies#7','office-supplies#22','office-supplies#12'],
  items: {'A4 paper, box of 5 reams':'office-supplies#13','Monthly office supply':'office-supplies#3','Office chair':'salon-chair#7'} };
P['Pet Shop'] = { hero: 'pet-shop#10', about: 'pet-shop#21',
  gallery: ['pet-shop#16','pet-shop#2','pet-shop#17'],
  items: {'Pet collar and lead':'pet-shop#8','Dog grooming':'pet-shop#23'} };
P['Printing & Branding'] = { hero: 'printing-press#1', about: 'printing-press#24',
  gallery: ['printing-press#2','printing-press#4','printing-press#13'], items: {} };
P['Music Instruments'] = { hero: 'guitar#2', about: 'guitar#13',
  gallery: ['guitar#9','guitar#17','guitar#24'],
  items: {'Acoustic guitar':'guitar#4','Guitar or krar lesson':'guitar#1'} };
P['Gas Station'] = { hero: 'gas-station#10', about: 'gas-station#4',
  gallery: ['gas-station#2','gas-station#15','gas-station#24'],
  items: {'Benzine':'gas-station#13','Diesel':'gas-station#8','Engine oil 4 L':'motor-oil#3','Car wash':'car-wash#19'} };
P['Cleaning Supplies'] = { hero: 'cleaning-supplies#18', about: 'cleaning-supplies#10',
  gallery: ['cleaning-supplies#6','cleaning-supplies#28','cleaning-supplies#16'],
  items: {'Floor cleaner 5 L':'cleaning-supplies#29','Office cleaning pack':'cleaning-supplies#0'} };
P['Textile & Fabric'] = { hero: 'fabric-rolls#11', about: 'fabric-rolls#12',
  gallery: ['fabric-rolls#13','fabric-rolls#8','fabric-rolls#4'],
  items: {'Bulk fabric order':'fabric-rolls#5','Cotton fabric':'fabric-rolls#3','Fabric swatch':'fabric-rolls#15'} };
P['Baby & Maternity'] = { hero: 'baby-clothes#15', about: 'baby-clothes#23',
  gallery: ['baby-clothes#18','baby-clothes#22','baby-clothes#13'],
  items: {'Baby gift set':'baby-clothes#16','Newborn starter set':'baby-clothes#6'} };
P['Thrift Store'] = { hero: 'thrift-store#20', about: 'thrift-store#8',
  gallery: ['thrift-store#25','thrift-store#14','thrift-store#23'],
  items: {'Clothing bundle':'thrift-store#16','Leather handbag (pre-loved)':'thrift-store#27'} };
P['Chemical Supplies'] = { hero: 'laboratory-chemicals#21', about: 'laboratory-chemicals#13',
  gallery: ['laboratory-chemicals#3','laboratory-chemicals#25','laboratory-chemicals#8'],
  items: {'Lab-grade ethanol 1 L':'laboratory-chemicals#1'} };
P['Cosmetics Store'] = { hero: 'makeup-palette#5', about: 'skincare-products#20',
  gallery: ['makeup-brushes#13','nail-polish#4','makeup-palette#18'],
  items: {'Moisturising face cream':'skincare-products#6','Shea body butter':'shea-butter#9',
         'Make-up session':'makeup-brushes#9','Skin consultation':'skincare-products#13'} };
P['Gift Shop'] = { hero: 'gift-shop#8', about: 'gift-shop#3',
  gallery: ['gift-shop#25','gift-shop#2','gift-shop#17'], items: {} };
P['Camera Rental'] = { hero: 'camera-lens#15', about: 'camera-lens#14',
  gallery: ['camera-lens#26','camera-lens#13','camera-lens#2'],
  items: {'DSLR camera with lens':'camera-lens#28','Lens':'camera-lens#20'} };
P['Luggage Store'] = { hero: 'suitcase#3', about: 'suitcase#27',
  gallery: ['suitcase#16','suitcase#17','suitcase#13'],
  items: {'Cabin suitcase':'suitcase#1','Large suitcase':'suitcase#14'} };
P['Religious Products'] = { hero: 'orthodox-church-candles#3', about: 'orthodox-church-candles#9',
  gallery: ['orthodox-church-candles#1','orthodox-church-candles#11','orthodox-church-candles#28'],
  items: {'Wedding icon':'orthodox-church-candles#14'} };
P['Car Care Products'] = { hero: 'car-wash#2', about: 'car-wash#13',
  gallery: ['car-wash#6','car-wash#21','car-wash#8'],
  items: {'Microfibre cloths':'microfiber-cloth#26','Tyre shine':'car-wash#16'} };
// --- Health & Medical ---
P['Medical Clinic'] = { hero: 'medical-clinic#5', about: 'medical-clinic#2',
  gallery: ['medical-clinic#14','medical-clinic#28','stethoscope#0'],
  items: {'Blood pressure and sugar check':'stethoscope#4','Child check-up':'pediatric#5','General consultation':'stethoscope#24'} };
P['Dental Clinic'] = { hero: 'dental-clinic#21', about: 'dental-clinic#10',
  gallery: ['dental-clinic#26','dental-clinic#7','dental-clinic#16'],
  items: {'Dental check-up':'dental-clinic#15','Scaling and polishing':'dental-clinic#28'} };
P['Gym & Fitness'] = { hero: 'gym#9', about: 'gym#24',
  gallery: ['gym#7','gym#13','gym#11'],
  items: {'Day pass':'gym#1','Fitness assessment':'gym#20','Personal training session':'gym#21'} };
P['Spa & Wellness'] = { hero: 'spa#12', about: 'spa#5',
  gallery: ['spa#21','spa#19','spa#3'],
  items: {'Steam and sauna':'spa#20','Relaxation massage':'massage-therapy#2'} };
P['Mental Health'] = { hero: 'therapy-office#13', about: 'therapy-office#4',
  gallery: ['therapy-office#2','therapy-office#7','therapy-office#5'],
  items: {'Family session':'therapy-office#17','First counselling session':'therapy-office#11','Follow-up session':'therapy-office#24'} };
P['Nutrition Coaching'] = { hero: 'meal-prep#2', about: 'meal-prep#7',
  gallery: ['meal-prep#9','meal-prep#11','meal-prep#20'],
  items: {'First nutrition consultation':'meal-prep#12','Meal plan':'meal-prep#0'} };
P['Veterinary Clinic'] = { hero: 'veterinary#3', about: 'veterinary#10',
  gallery: ['veterinary#15','veterinary#21','veterinary#7'],
  items: {'Vaccination':'veterinary#6','Vet consultation':'veterinary#16'} };
P['Eye Care & Optical'] = { hero: 'eyeglasses#13', about: 'eyeglasses#11',
  gallery: ['eyeglasses#5','eyeglasses#21','eyeglasses#9'],
  items: {'Eye test':'eyeglasses#2','Glasses frames':'eyeglasses#12'} };
P['Physiotherapy'] = { hero: 'physiotherapy#17', about: 'physiotherapy#21',
  gallery: ['physiotherapy#5','physiotherapy#11','physiotherapy#28'],
  items: {'First assessment':'physiotherapy#22','Physiotherapy session':'physiotherapy#12'} };
P['Diagnostic Lab'] = { hero: 'blood-sample-tubes#9', about: 'blood-sample-tubes#1',
  gallery: ['blood-sample-tubes#7','blood-sample-tubes#28','blood-sample-tubes#4'],
  items: {'Complete blood count':'blood-sample-tubes#6','Home sample collection':'blood-sample-tubes#0','Lipid profile':'blood-sample-tubes#2'} };
P['Herbal Medicine'] = { hero: 'herbal-tea#10', about: 'herbal-tea#29',
  gallery: ['herbal-tea#5','herbal-tea#24','herbal-tea#13'],
  items: {'Herbal consultation':'herbal-tea#4','Herbal teas':'herbal-tea#21'} };
P['Home Healthcare'] = { hero: 'stethoscope#23', about: 'first-aid-kit#1',
  gallery: ['stethoscope#10','medical-clinic#3','stethoscope#20'],
  items: {'Nurse home visit':'stethoscope#13','Wound dressing at home':'first-aid-kit#8'} };
P['Blood Bank'] = { hero: 'blood-donation#1', about: 'blood-donation#17',
  gallery: ['blood-donation#11','blood-donation#12','blood-donation#16'],
  items: {'Blood group test':'blood-donation#14','Book a blood donation':'blood-donation#7','Group donation day':'blood-donation#15'} };
P['Maternity Clinic'] = { hero: 'ultrasound#5', about: 'ultrasound#12',
  gallery: ['ultrasound#17','ultrasound#19','ultrasound#22'],
  items: {'Antenatal visit':'ultrasound#28','Postnatal check-up':'baby-feet#2','Ultrasound scan':'ultrasound#2'} };
P['Oncology Center'] = { hero: 'hospital-room#14', about: 'hospital-room#13',
  gallery: ['hospital-room#6','hospital-corridor#29','medical-clinic#12'],
  items: {'Specialist consultation':'stethoscope#27','Second-opinion review':'stethoscope#15'} };
P['Dermatology'] = { hero: 'hospital-room#1', about: 'skincare-products#24',
  gallery: ['skincare-products#26','skincare-products#14','skincare-products#5'], items: {} };
P['Pediatric Clinic'] = { hero: 'pediatric#20', about: 'pediatric#5',
  gallery: ['pediatric#3','toys#17','hospital-room#13'],
  items: {'Child consultation':'pediatric#21','Vaccination visit':'medical-clinic#11'} };
P['Speech Therapy'] = { hero: 'therapy-office#5', about: 'therapy-office#14',
  gallery: ['toys#17','therapy-office#7','office-supplies#18'],
  items: {'Speech assessment':'therapy-office#8','Therapy session':'toys#5'} };
P['Occupational Therapy'] = { hero: 'therapy-office#6', about: 'physiotherapy#3',
  gallery: ['physiotherapy#4','physiotherapy#16','toys#29'],
  items: {'Assessment':'physiotherapy#10','Therapy session':'physiotherapy#11'} };
P['Chiropractic'] = { hero: 'physiotherapy#15', about: 'physiotherapy#28',
  gallery: ['physiotherapy#7','physiotherapy#18','physiotherapy#27'],
  items: {'Posture assessment':'physiotherapy#26','First visit':'physiotherapy#1','Follow-up session':'physiotherapy#13'} };
P['Lab Supplies'] = { hero: 'microscope#13', about: 'laboratory-chemicals#19',
  gallery: ['microscope#29','blood-sample-tubes#13','laboratory-chemicals#2'],
  items: {'Microscope':'microscope#0','Reagents':'laboratory-chemicals#12','Test tubes and vacutainers':'blood-sample-tubes#7',
         'Servicing and calibration':'microscope#4','Installation and training':'microscope#10'} };
P['Ambulance Service'] = { hero: 'ambulance#11', about: 'ambulance#17',
  gallery: ['ambulance#1','ambulance#18','ambulance#23'],
  items: {'Event standby':'ambulance#4','Hospital transfer':'ambulance#15','Long-distance transfer':'ambulance#3'} };
P['Medical Waste'] = { hero: 'hospital-corridor#5', about: 'first-aid-kit#10',
  gallery: ['medical-clinic#11','hospital-corridor#9','stethoscope#7'], items: {} };
P['Safety Training'] = { hero: 'first-aid-kit#0', about: 'first-aid-kit#20',
  gallery: ['first-aid-kit#8','first-aid-kit#1','first-aid-kit#3'],
  items: {'First aid course':'first-aid-kit#9'} };
P['Fertility Clinic'] = { hero: 'ultrasound#7', about: 'hospital-room#7',
  gallery: ['ultrasound#25','ultrasound#9','medical-clinic#14'],
  items: {'Couple consultation':'ultrasound#12','First consultation':'stethoscope#9'} };
P['Sleep Clinic'] = { hero: 'sleep#24', about: 'sleep#9',
  gallery: ['sleep#5','sleep#17','sleep#11'],
  items: {'Overnight sleep study':'hospital-room#11','Sleep consultation':'sleep#25'} };
P['Podiatry'] = { hero: 'physiotherapy#28', about: 'pedicure#7',
  gallery: ['massage-therapy#13','pedicure#24','physiotherapy#12'],
  items: {'Foot assessment':'massage-therapy#10','Nail care':'pedicure#13'} };
P['Addiction Treatment'] = { hero: 'therapy-office#17', about: 'therapy-office#0',
  gallery: ['therapy-office#14','therapy-office#6','therapy-office#11'],
  items: {'Confidential first talk':'therapy-office#16','Counselling session':'therapy-office#13','Family support session':'therapy-office#2'} };
P['Medical Tourism'] = { hero: 'hospital-corridor#29', about: 'hospital-room#0',
  gallery: ['suitcase#16','hospital-room#11','airport-arrivals#1'],
  items: {'Hospital appointment arrangement':'hospital-corridor#5','Travel and stay arrangement':'suitcase#1','Treatment planning call':'office-supplies#4'} };
P['Public Health'] = { hero: 'blood-donation#9', about: 'stethoscope#9',
  gallery: ['first-aid-kit#3','stethoscope#1','medical-clinic#11'],
  items: {'Screening day':'stethoscope#4','Health worker training':'first-aid-kit#9'} };
// --- Professional Services ---
P['Law Firm'] = { hero: 'law-office#3', about: 'law-office#9',
  gallery: ['law-office#6','law-office#14','law-office#11'],
  items: {'Contract review':'law-office#2','Court representation':'law-office#8','First consultation':'law-office#16'} };
P['Accounting & Tax'] = { hero: 'calculator-documents#24', about: 'calculator-documents#6',
  gallery: ['calculator-documents#3','calculator-documents#20','calculator-documents#27'],
  items: {'Annual audit':'calculator-documents#16','Monthly bookkeeping':'calculator-documents#14','Tax filing':'calculator-documents#4'} };
P['Marketing Agency'] = { hero: 'marketing-strategy#10', about: 'marketing-strategy#4',
  gallery: ['marketing-strategy#3','marketing-strategy#18','marketing-strategy#21'],
  items: {'Campaign':'marketing-strategy#8','Photo and video shoot':'camera-lens#22','Social media management':'marketing-strategy#14'} };
P['Printing & Design'] = { hero: 'printing-press#24', about: 'business-cards#2',
  gallery: ['business-cards#11','printing-press#1','color-swatches#2'],
  items: {'Business cards':'business-cards#17'} };
P['HR & Recruitment'] = { hero: 'law-office#11', about: 'signing-contract#2',
  gallery: ['filing-cabinet#29','marketing-strategy#4','law-office#29'],
  items: {'HR policies':'law-office#17','Payroll':'calculator-documents#29','Recruitment':'signing-contract#28'} };
P['IT Support'] = { hero: 'server-room#5', about: 'server-room#11',
  gallery: ['server-room#2','server-room#21','server-room#25'],
  items: {'Network setup':'server-room#10','Office support plan':'server-room#17'} };
P['Architecture Firm'] = { hero: 'architecture-model#1', about: 'architecture-model#4',
  gallery: ['architecture-model#7','architecture-model#20','architecture-model#24'],
  items: {'Building design':'architecture-model#22','Design consultation':'engineering-blueprint#19','Interior design':'apartment-interior#11'} };
P['Engineering'] = { hero: 'engineering-blueprint#4', about: 'engineering-blueprint#7',
  gallery: ['engineering-blueprint#0','engineering-blueprint#22','engineering-blueprint#10'],
  items: {'Building assessment':'engineering-blueprint#27','Structural design':'engineering-blueprint#16'} };
P['Business Registration'] = { hero: 'signing-contract#9', about: 'calculator-documents#1',
  gallery: ['signing-contract#26','filing-cabinet#2','rubber-stamp-documents#5'],
  items: {'Private company (PLC) registration':'signing-contract#7','Sole trader registration':'signing-contract#0',
         'Licence renewal':'rubber-stamp-documents#7','Company amendments':'signing-contract#23'} };
P['IP Lawyer'] = { hero: 'law-office#1', about: 'law-office#10',
  gallery: ['law-office#6','graphic-design#13','law-office#14'],
  items: {'Trademark registration':'rubber-stamp-documents#9','Trademark search':'financial-planning#15'} };
P['Patent Agent'] = { hero: 'engineering-blueprint#13', about: 'engineering-blueprint#10',
  gallery: ['engineering-blueprint#21','engineering-blueprint#1','engineering-blueprint#9'],
  items: {'Patent application':'signing-contract#24','Patentability check':'engineering-blueprint#14','Utility model filing':'engineering-blueprint#3'} };
P['Immigration'] = { hero: 'passport#3', about: 'passport#20',
  gallery: ['passport#0','passport#9','signing-contract#11'],
  items: {'Document translation':'dictionary#10','Residence permit advice':'signing-contract#15','Work permit application':'signing-contract#22'} };
P['Notary Public'] = { hero: 'signing-contract#16', about: 'rubber-stamp-documents#6',
  gallery: ['signing-contract#10','signing-contract#3','rubber-stamp-documents#1'],
  items: {'Certified copies':'rubber-stamp-documents#8','Power of attorney':'signing-contract#17','Signature witnessing':'signing-contract#14'} };
P['Financial Advisor'] = { hero: 'financial-planning#1', about: 'financial-planning#12',
  gallery: ['financial-planning#8','financial-planning#21','financial-planning#24'],
  items: {'Business plan and loan file':'financial-planning#4','Planning session':'financial-planning#13','Savings plan review':'financial-planning#16'} };
P['Insurance'] = { hero: 'house-exterior#21', about: 'signing-contract#1',
  gallery: ['car-keys#6','house-exterior#18','financial-planning#22'],
  items: {'Motor insurance':'car-keys#2','Property insurance':'house-exterior#10','Health insurance for staff':'stethoscope#1'} };
P['Real Estate Appraisal'] = { hero: 'house-exterior#5', about: 'calculator-documents#9',
  gallery: ['house-exterior#2','house-exterior#11','engineering-blueprint#18'],
  items: {'Property valuation':'house-exterior#13','Rental value report':'apartment-interior#12'} };
P['Quantity Surveyor'] = { hero: 'engineering-blueprint#24', about: 'calculator-documents#18',
  gallery: ['engineering-blueprint#6','engineering-blueprint#18','calculator-documents#0'],
  items: {'Bill of quantities':'calculator-documents#15','Cost estimate':'calculator-documents#21','Payment certificate review':'calculator-documents#25'} };
P['Environmental'] = { hero: 'recycling#4', about: 'recycling#9',
  gallery: ['recycling#23','recycling#16','recycling#12'],
  items: {'Environmental audit':'recycling#17','Environmental impact assessment':'recycling#14','Waste plan':'recycling#19'} };
P['Translation'] = { hero: 'dictionary#1', about: 'dictionary#12',
  gallery: ['dictionary#2','dictionary#25','dictionary#6'],
  items: {'Certified translation':'dictionary#10','Document translation':'dictionary#4','Interpreting':'call-center-headset#1'} };
P['Virtual Assistant'] = { hero: 'financial-planning#27', about: 'marketing-strategy#17',
  gallery: ['marketing-strategy#23','financial-planning#15','office-supplies#4'],
  items: {'Data clean-up':'marketing-strategy#19','Email and calendar':'financial-planning#11','Monthly assistant':'marketing-strategy#22'} };
P['Call Center'] = { hero: 'call-center-headset#7', about: 'call-center-headset#1',
  gallery: ['server-room#15','marketing-strategy#24','office-supplies#9'],
  items: {'Customer service line':'call-center-headset#8'} };
P['Mailing Service'] = { hero: 'mailbox#22', about: 'mailbox#25',
  gallery: ['mailbox#3','mailbox#27','mailbox#7'],
  items: {'Bulk mailing':'mailbox#12','Business address':'mailbox#21','Mail handling':'mailbox#11'} };
P['Event Management'] = { hero: 'conference-event#5', about: 'conference-event#16',
  gallery: ['conference-event#14','conference-event#24','conference-event#8'],
  items: {'Corporate event':'conference-event#4','Day coordination':'wedding-decoration#11','Party planning':'wedding-decoration#23'} };
P['Wedding Planner'] = { hero: 'wedding-decoration#3', about: 'wedding-decoration#6',
  gallery: ['wedding-decoration#15','wedding-decoration#21','wedding-decoration#29'],
  items: {'Day coordination':'wedding-decoration#4','Decoration':'wedding-decoration#2','Full wedding planning':'wedding-decoration#12'} };
P['Funeral Services'] = { hero: 'funeral-flowers#17', about: 'funeral-flowers#0',
  gallery: ['funeral-flowers#1','funeral-flowers#9','funeral-flowers#16'],
  items: {'Funeral arrangements':'funeral-flowers#4','Transport':'funeral-flowers#8'} };
P['Security Consulting'] = { hero: 'cctv-camera#17', about: 'cctv-camera#2',
  gallery: ['cctv-camera#11','cctv-camera#5','cctv-camera#24'],
  items: {'CCTV planning':'cctv-camera#21','Security assessment':'cctv-camera#14'} };
P['Graphic Design'] = { hero: 'graphic-design#7', about: 'graphic-design#1',
  gallery: ['graphic-design#13','graphic-design#28','graphic-design#8'],
  items: {'Logo':'graphic-design#2','Social media templates':'graphic-design#21'} };
P['Web Development'] = { hero: 'web-developer-code#6', about: 'web-developer-code#24',
  gallery: ['web-developer-code#0','web-developer-code#12','web-developer-code#20'],
  items: {'Business website':'web-developer-code#8','Online shop':'web-developer-code#5','Website care':'web-developer-code#3'} };
P['Data Entry'] = { hero: 'filing-cabinet#9', about: 'filing-cabinet#2',
  gallery: ['filing-cabinet#4','filing-cabinet#16','filing-cabinet#1'],
  items: {'Data entry':'marketing-strategy#24','Form processing':'signing-contract#6','Scanning and indexing':'filing-cabinet#14'} };
P['Voice Over'] = { hero: 'microphone-studio#28', about: 'microphone-studio#6',
  gallery: ['microphone-studio#8','microphone-studio#25','microphone-studio#19'],
  items: {'Phone menu recording':'microphone-studio#2','Radio advert':'microphone-studio#24','Video narration':'microphone-studio#1'} };
// --- Education ---
P['Driving School'] = { hero: 'driving-lesson#27', about: 'driving-lesson#7',
  gallery: ['driving-lesson#12','driving-lesson#21','driving-lesson#13'],
  items: {'Automobile licence course':'driving-lesson#18','Extra driving lesson':'driving-lesson#22','Refresher lessons':'driving-lesson#17'} };
P['Language School'] = { hero: 'classroom#5', about: 'classroom#18',
  gallery: ['classroom#4','classroom#11','classroom#2'],
  items: {'Conversation class':'classroom#7','English for beginners':'dictionary#2','Placement test':'exam-students#1'} };
P['Kindergarten'] = { hero: 'kindergarten#7', about: 'kindergarten#14',
  gallery: ['kindergarten#18','kindergarten#26','kindergarten#12'],
  items: {'KG 1 to KG 3':'kindergarten#19','Nursery':'kindergarten#21','School bus':'school-bus#0'} };
P['Exam Prep'] = { hero: 'exam-students#17', about: 'exam-students#2',
  gallery: ['exam-students#3','classroom#12','classroom#9'],
  items: {'Grade 12 national exam preparation':'exam-students#1','Grade 8 exam preparation':'exam-students#6','Practice exams':'exam-students#10'} };
P['Vocational Training'] = { hero: 'welding#14', about: 'welding#22',
  gallery: ['welding#19','welding#12','welding#17'],
  items: {'Welding':'welding#2','Plumbing':'plumbing#9'} };
P['Music School'] = { hero: 'piano#11', about: 'piano#3',
  gallery: ['piano#14','piano#24','guitar#2'],
  items: {'Piano lessons':'hands-playing-piano--landscape#22','Trial lesson':'hands-playing-piano--landscape#23'} };
P['Art School'] = { hero: 'art-class#13', about: 'art-class#0',
  gallery: ['art-class#2','art-class#11','art-class#29'],
  items: {'Drawing for beginners':'art-class#9','Painting class':'art-class#3','Weekend art club for children':'art-class#12'} };
P['Sports Academy'] = { hero: 'football-training#5', about: 'football-training#17',
  gallery: ['football-training#2','football-training#19','football-training#7'],
  items: {'Football training, ages 8 to 14':'football-training#10','Swimming lessons':'swimming-pool#9'} };
P['Test Prep Center'] = { hero: 'classroom#22', about: 'dictionary#8',
  gallery: ['dictionary#20','exam-students#7','school-supplies#26'],
  items: {'IELTS preparation':'online-class#29','TOEFL preparation':'dictionary#14'} };
P['Online Learning'] = { hero: 'online-class#0', about: 'online-class#9',
  gallery: ['online-class#8','online-class#29','online-class#11'],
  items: {'Live online class':'online-class#4','One-to-one online tutoring':'online-class#26','Recorded course':'online-class#10'} };
P['Adult Literacy'] = { hero: 'classroom#2', about: 'dictionary#11',
  gallery: ['school-supplies#26','classroom#23','school-supplies#29'],
  items: {'Everyday numbers':'calculator-documents#1','Next level reading':'dictionary#16','Reading and writing for beginners':'adult-education#24'} };
P['Special Needs'] = { hero: 'classroom#18', about: 'kindergarten#10',
  gallery: ['kindergarten#25','toys#17','kindergarten#21'],
  items: {'First meeting with the family':'therapy-office#4','Parent support group':'therapy-office#17','Small-group class':'kindergarten#6'} };
P['Religious School'] = { hero: 'orthodox-church-candles#9', about: 'dictionary#5',
  gallery: ['orthodox-church-candles#1','classroom#4','dictionary#18'],
  items: {'Adult classes':'classroom#11','Weekend classes':'classroom#17','Holiday program':'kindergarten#26'} };
P['Study Abroad'] = { hero: 'graduation#2', about: 'passport#9',
  gallery: ['graduation#5','graduation#18','graduation#26'],
  items: {'First advice session':'online-class#11','University application help':'signing-contract#3','Visa document checklist':'passport#20'} };
P['Scholarship Info'] = { hero: 'graduation#27', about: 'graduation#13',
  gallery: ['graduation#8','graduation#25','school-supplies#1'],
  items: {'Application review':'signing-contract#10','Essay feedback':'exam-students#2','Scholarship search session':'online-class#8'} };
P['Entrepreneurship'] = { hero: 'marketing-strategy#12', about: 'marketing-strategy#25',
  gallery: ['marketing-strategy#15','financial-planning#8','marketing-strategy#2'],
  items: {'Business plan clinic':'financial-planning#22','Start your business workshop':'conference-event#14'} };
P['Public Speaking'] = { hero: 'microphone-studio#3', about: 'conference-event#14',
  gallery: ['microphone-studio#22','conference-event#24','conference-event#29'],
  items: {'One-to-one coaching':'microphone-studio#13','Speak with confidence workshop':'conference-event#26'} };
P['Summer Camp'] = { hero: 'football-training#1', about: 'art-class#26',
  gallery: ['swimming-pool#2','art-class#5','football-training#5'],
  items: {'Art and science week':'art-class#4','Day camp, ages 6 to 12':'kindergarten#2','Sports week':'football-training#19'} };
P['School Supply'] = { hero: 'school-supplies#6', about: 'school-supplies#3',
  gallery: ['school-supplies#8','school-supplies#11','school-supplies#25'],
  items: {'Exercise books':'school-supplies#29','School bags':'school-supplies#9'} };
P['Educational Toys'] = { hero: 'toys#5', about: 'kindergarten#6',
  gallery: ['kindergarten#10','toys#7','kindergarten#13'],
  items: {'Building blocks':'toys#29','Early reading books':'kindergarten#0','Puzzles':'puzzle#10'} };
P['Teacher Training'] = { hero: 'classroom#0', about: 'classroom#15',
  gallery: ['classroom#14','classroom#28','school-supplies#7'],
  items: {'Classroom management workshop':'classroom#9','Early childhood teaching':'kindergarten#19','Teaching with technology':'computer-lab#25'} };
P['Parenting Workshop'] = { hero: 'therapy-office#2', about: 'kindergarten#4',
  gallery: ['kindergarten#24','kindergarten#5','toys#0'],
  items: {'Early years talk':'kindergarten#13','Parents of teenagers':'online-class#15','Positive parenting workshop':'therapy-office#13'} };
P['STEM Robotics'] = { hero: 'robotics#28', about: 'robotics#27',
  gallery: ['robotics#17','robotics#5','robotics#22'],
  items: {'Coding for kids':'web-developer-code#12','Holiday tech camp':'robotics#23','Robotics club, ages 9 to 14':'robotics#12'} };
P['Agri Training'] = { hero: 'beehive#13', about: 'chicken-farm#1',
  gallery: ['beehive#25','chicken-farm#13','beehive#0'],
  items: {'Beekeeping':'beehive#18','Poultry keeping':'chicken-farm#6'} };
P['Nursing School'] = { hero: 'hospital-room#4', about: 'stethoscope#26',
  gallery: ['stethoscope#3','hospital-room#24','first-aid-kit#8'],
  items: {'Caregiver course':'stethoscope#14','First aid short course':'first-aid-kit#1','Nursing diploma program':'graduation#5'} };
P['Aviation Training'] = { hero: 'airplane-cabin#3', about: 'airplane-cabin#12',
  gallery: ['airplane-cabin#15','airplane-cabin#8','airplane-cabin#19'],
  items: {'Cabin crew course':'airplane-cabin#25'} };
P['Hospitality Training'] = { hero: 'hotel-reception#6', about: 'hotel-reception#15',
  gallery: ['hotel-reception#14','hotel-reception#9','hotel-reception#24'],
  items: {'Front office':'hotel-reception#23','Housekeeping':'cleaning-supplies#4','Food and beverage service':'wedding-decoration#22'} };
P['Computer Training'] = { hero: 'computer-lab#14', about: 'computer-lab#18',
  gallery: ['computer-lab#9','computer-lab#1','computer-lab#6'],
  items: {'Basic computer skills':'computer-lab#16','Excel for work':'financial-planning#2','Graphic design basics':'graphic-design#7'} };
P['Photography Class'] = { hero: 'camera-lens#15', about: 'camera-lens#24',
  gallery: ['camera-lens#26','camera-lens#13','camera-lens#5'],
  items: {'Beginner photography':'camera-lens#7','Phone photography':'cooking-class#29','Photo editing':'graphic-design#18'} };
P['Culinary School'] = { hero: 'cooking-class#13', about: 'cooking-class#6',
  gallery: ['cooking-class#2','cooking-class#3','cooking-class#18'],
  items: {'Pastry and baking':'cooking-class#27','Professional cooking course':'cooking-class#25'} };
// --- Transport & Logistics ---
P['Courier Service'] = { hero: 'courier-delivery#3', about: 'courier-delivery#21',
  gallery: ['courier-delivery#14','courier-delivery#18','courier-delivery#24'],
  items: {'Business pick-ups':'courier-delivery#12','City delivery':'courier-delivery#7','Delivery to other cities':'courier-delivery#1'} };
P['Car Rental'] = { hero: 'car-rental#20', about: 'car-rental#22',
  gallery: ['car-rental#4','car-rental#26','car-rental#17'],
  items: {'Car for a week':'car-rental#13','SUV with driver':'car-rental#11','Small car (self-drive)':'car-keys#8'} };
P['Travel Agency'] = { hero: 'airport-arrivals#12', about: 'passport#0',
  gallery: ['airplane-cabin#17','suitcase#3','airport-arrivals#7'],
  items: {'Flight tickets':'airplane-cabin#8','Holiday packages':'suitcase#0','Visa document help':'passport#3'} };
P['Moving Service'] = { hero: 'moving-boxes#4', about: 'moving-boxes#19',
  gallery: ['moving-boxes#2','moving-boxes#13','moving-boxes#10'],
  items: {'Home move in the city':'moving-boxes#0','Office move':'moving-boxes#29','Packing materials':'moving-boxes#9'} };
P['Taxi Service'] = { hero: 'taxi#0', about: 'taxi#9',
  gallery: ['taxi#15','taxi#5','taxi#20'],
  items: {'Airport pick-up':'airport-arrivals#20','Car with driver by the hour':'taxi#11','Ride in the city':'taxi#16'} };
P['Bajaj Service'] = { hero: 'tuk-tuk#21', about: 'tuk-tuk#16',
  gallery: ['tuk-tuk#3','tuk-tuk#14','tuk-tuk#4'],
  items: {'Market run':'tuk-tuk#23','Short trip':'tuk-tuk#20','Small parcel delivery':'courier-delivery#0'} };
P['Vehicle Import'] = { hero: 'car-rental#14', about: 'tow-truck#15',
  gallery: ['shipping-containers-port#18','tow-truck#2','shipping-containers-port#1'],
  items: {'Customs and registration help':'signing-contract#10','Pre-purchase inspection':'auto-parts#10'} };
P['Auto Body Repair'] = { hero: 'car-body-repair#0', about: 'car-body-repair#25',
  gallery: ['car-body-repair#14','car-body-repair#9','car-body-repair#24'],
  items: {'Accident repair estimate':'car-body-repair#13','Dent and scratch repair':'car-body-repair#10','Full respray':'car-body-repair#2'} };
P['Tire Shop'] = { hero: 'tires#28', about: 'tires#9',
  gallery: ['tires#4','tires#13','tires#23'],
  items: {'Car tyre 175/70 R13':'tires#0','Car tyre 185/65 R14':'tires#6','Car tyre 195/65 R15':'tires#15','Fitting':'tires#1'} };
P['Car Wash'] = { hero: 'car-wash#10', about: 'car-wash#0',
  gallery: ['car-wash#22','car-wash#23','car-wash#14'],
  items: {'Engine wash':'car-battery#10','Full wash (inside and out)':'car-wash#12','Outside wash':'car-wash#7'} };
P['License Assistance'] = { hero: 'windshield#6', about: 'signing-contract#6',
  gallery: ['driving-lesson#5','driving-lesson#29','car-keys#20'],
  items: {'Driver document check':'signing-contract#11','Licence class upgrade advice':'driving-lesson#28','Licence renewal help':'rubber-stamp-documents#5'} };
P['Roadside Help'] = { hero: 'tow-truck#16', about: 'tow-truck#9',
  gallery: ['tow-truck#1','tow-truck#28','tow-truck#11'],
  items: {'Battery jump start':'car-battery#1','Flat tyre change':'tires#16','Towing':'tow-truck#10'} };
P['Vehicle Tracking'] = { hero: 'gps-map#9', about: 'gps-map#2',
  gallery: ['gps-map#3','gps-map#21','gps-map#26'],
  items: {'Fleet setup':'car-rental#22','GPS tracker with installation':'gps-map#12','Monthly tracking service':'gps-map#25'} };
P['Boat Transport'] = { hero: 'ferry-boat#2', about: 'ferry-boat#23',
  gallery: ['ferry-boat#0','ferry-boat#12','ferry-boat#24'],
  items: {'Boat hire for groups':'boat-on-lake#21','Goods by boat':'ferry-boat#17','Passenger crossing':'ferry-boat#21'} };
P['Air Cargo'] = { hero: 'cargo-plane#29', about: 'cargo-plane#19',
  gallery: ['cargo-plane#1','cargo-plane#13','cargo-plane#25'],
  items: {'Air freight':'cargo-plane#10','Customs papers':'signing-contract#9','Small packages by air':'parcel#6'} };
P['Bicycle Shop'] = { hero: 'bicycle-shop#2', about: 'bicycle-shop#18',
  gallery: ['bicycle-shop#14','bicycle-shop#22','bicycle-shop#0'],
  items: {'City bicycle':'bicycle-shop#25','Bicycle service':'bicycle-shop#9'} };
P['Truck Stop'] = { hero: 'truck-parking#14', about: 'truck-parking#8',
  gallery: ['truck-parking#11','truck-parking#3','truck-parking#2'],
  items: {'Benzine':'gas-station#13','Diesel':'gas-station#8','Parking for trucks':'truck-parking#1'} };
P['Fuel Transport'] = { hero: 'fuel-tanker-truck#3', about: 'fuel-tanker-truck#1',
  gallery: ['fuel-tanker-truck#17','fuel-tanker-truck#23','fuel-tanker-truck#25'],
  items: {'Fuel delivery by tanker':'fuel-tanker-truck#10','Regular supply contract':'fuel-tanker-truck#24','Tanker hire':'fuel-tanker-truck#28'} };
P['Livestock Transport'] = { hero: 'cattle-truck#9', about: 'cattle-truck#0',
  gallery: ['cattle-truck#15','cattle-truck#18','cattle-truck#8'],
  items: {'Cattle truck to market':'cattle-truck#12','Long-distance transport':'cattle-truck#11'} };
P['Refrigerated Transport'] = { hero: 'refrigerated-truck#0', about: 'refrigerated-truck#4',
  gallery: ['refrigerated-truck#15','refrigerated-truck#6','refrigerated-truck#19'],
  items: {'Cold storage on arrival':'refrigerated-truck#2','Cold truck hire':'refrigerated-truck#18','Regular cold deliveries':'refrigerated-truck#10'} };
P['Motorcycle Parts'] = { hero: 'motorcycle-parts#5', about: 'motorcycle-parts#29',
  gallery: ['motorcycle-parts#3','motorcycle-parts#11','motorcycle-parts#23'],
  items: {'Brake pads':'motorcycle-disc-brake#7','Chain and sprocket set':'motorcycle-parts#0','Fitting':'motorcycle-parts#21'} };
P['Car Battery'] = { hero: 'car-battery#12', about: 'car-battery#11',
  gallery: ['car-battery#13','car-battery#1','car-battery#27'],
  items: {'Car battery 45 Ah':'car-battery#4','Battery test and fitting':'car-battery#6'} };
P['Vehicle Leasing'] = { hero: 'car-rental#17', about: 'car-rental#23',
  gallery: ['car-rental#8','car-rental#0','car-rental#25'],
  items: {'Company car lease':'car-rental#7','Lease with driver':'car-rental#27'} };
P['Auto Glass'] = { hero: 'windshield#3', about: 'windshield#8',
  gallery: ['windshield#2','windshield#13','windshield#9'],
  items: {'Chip repair':'windshield#4','Side window replacement':'windshield#19','Windscreen replacement':'windshield#20'} };
P['Container Sales'] = { hero: 'shipping-containers-port#5', about: 'shipping-containers-port#25',
  gallery: ['shipping-containers-port#8','shipping-containers-port#17','shipping-containers-port#6'],
  items: {'20-foot container':'shipping-containers-port#9','40-foot container':'shipping-containers-port#15','Container delivery':'truck-parking#25'} };
P['Port Handling'] = { hero: 'shipping-containers-port#13', about: 'shipping-containers-port#26',
  gallery: ['shipping-containers-port#29','shipping-containers-port#27','shipping-containers-port#21'],
  items: {'Container clearing and forwarding':'signing-contract#9','Inland transport from the port':'truck-parking#25','Warehouse storage':'warehouse#7'} };
P['Courier Franchise'] = { hero: 'parcel#1', about: 'parcel#14',
  gallery: ['parcel#6','parcel#21','parcel#17'],
  items: {'Collect a parcel':'parcel#8','Send a parcel':'parcel#24'} };
P['School Bus'] = { hero: 'minibus#14', about: 'school-bus#7',
  gallery: ['school-bus#16','school-bus#25','school-bus#13'],
  items: {'Morning and afternoon trips':'school-bus#27','Morning trip only':'school-bus#28','School trips and events':'school-bus#2'} };
P['Tour Charter'] = { hero: 'tour-bus#3', about: 'tour-bus#13',
  gallery: ['tour-bus#10','tour-bus#16','tour-bus#1'],
  items: {'Bus for a group trip':'tour-bus#2','Minibus with driver (full day)':'minibus#7','Wedding cars':'car-rental#29'} };
P['Airport Shuttle'] = { hero: 'minibus#3', about: 'airport-arrivals#14',
  gallery: ['minibus#1','airport-arrivals#5','airport-arrivals#8'],
  items: {'Airport to hotel':'minibus#0','Hotel to airport':'hotel-reception#9','Private airport transfer':'car-rental#20'} };
// --- Construction & Trade ---
P['Construction Company'] = { hero: 'construction-site#12', about: 'construction-site#5',
  gallery: ['construction-site#9','construction-site#16','construction-site#28'],
  items: {'Commercial and apartment buildings':'construction-site#13','House construction':'construction-site#1','Renovation and extensions':'demolition#5'} };
P['Architect & Interior'] = { hero: 'architecture-model#4', about: 'engineering-blueprint#19',
  gallery: ['architecture-model#1','apartment-interior#14','engineering-blueprint#1'],
  items: {'House design and drawings':'engineering-blueprint#0','Interior design':'apartment-interior#9','Site supervision':'construction-site#22'} };
P['Solar Energy'] = { hero: 'solar-panels#2', about: 'solar-panels#14',
  gallery: ['solar-panels#6','solar-panels#15','solar-panels#28'],
  items: {'Home solar system':'solar-panels#9','Solar water heater':'solar-panels#5','Solar water pump':'solar-panels#0'} };
P['Cleaning Services'] = { hero: 'cleaning-supplies#12', about: 'cleaning-supplies#23',
  gallery: ['cleaning-supplies#22','cleaning-supplies#24','cleaning-supplies#19'],
  items: {'Home deep clean':'cleaning-supplies#2','Move-in or move-out clean':'cleaning-supplies#29','Office cleaning':'cleaning-supplies#0'} };
P['Security Services'] = { hero: 'security-gate#18', about: 'cctv-camera#2',
  gallery: ['security-gate#7','cctv-camera#17','security-gate#13'],
  items: {'Event security':'crowd-barrier#9','Guards for building sites':'security-gate#26','Guards for homes and offices':'security-gate#16'} };
P['Plumbing & Electrical'] = { hero: 'electrician#7', about: 'plumbing#7',
  gallery: ['electrician#25','plumbing#29','electrician#13'],
  items: {'Bathroom and kitchen fitting':'plumbing#25','Emergency plumber':'plumbing#9','Wiring and sockets':'electrician#2'} };
P['Real Estate Developer'] = { hero: 'construction-site#5', about: 'apartment-interior#11',
  gallery: ['house-exterior#17','apartment-interior#22','construction-site#23'],
  items: {'Apartments for sale':'apartment-interior#0','Payment plans':'calculator-documents#24','Site visits':'construction-site#10'} };
P['Glass & Aluminum'] = { hero: 'aluminium-windows#12', about: 'aluminium-windows#26',
  gallery: ['aluminium-windows#5','aluminium-windows#27','aluminium-windows#0'],
  items: {'Aluminium windows and doors':'aluminium-windows#6','Broken glass replacement':'glass-repair#21','Shower screens':'glass-shower#2'} };
P['Tile & Flooring'] = { hero: 'ceramic-tiles#14', about: 'ceramic-tiles#7',
  gallery: ['ceramic-tiles#9','ceramic-tiles#16','ceramic-tiles#2'],
  items: {'Ceramic wall tile 30×60':'ceramic-tiles#1','Porcelain tile 60×60':'ceramic-tiles#0','Tile sample':'ceramic-tiles#10'} };
P['Paint Shop'] = { hero: 'paint-cans#17', about: 'paint-cans#26',
  gallery: ['paint-cans#6','paint-cans#4','paint-cans#0'],
  items: {'Exterior paint':'paint-cans#10','Interior emulsion':'paint-cans#2','Painting service':'paint-cans#12'} };
P['Water & Sanitation'] = { hero: 'water-tank#21', about: 'water-tank#4',
  gallery: ['water-tank#11','water-tank#24','plumbing#11'],
  items: {'Borehole and pump service':'plumbing#6','Water tank cleaning':'water-tank#2'} };
P['Metal Fabrication'] = { hero: 'welding#7', about: 'welding#22',
  gallery: ['welding#20','security-gate#1','welding#29'],
  items: {'Gates and doors':'security-gate#12','Steel structures':'scaffolding#28','Window grills and railings':'security-gate#11'} };
P['Roofing Contractor'] = { hero: 'roofing#16', about: 'roofing#13',
  gallery: ['roofing#5','roofing#14','roofing#25'],
  items: {'New roof':'roofing#9','Roof repair and leaks':'roofing#18'} };
P['Generator Supply'] = { hero: 'generator#1', about: 'generator#2',
  gallery: ['generator#7','generator#26','generator#3'],
  items: {'Emergency generator repair':'generator#19','Generator sale':'generator#29','Generator service':'generator-maintenance#24'} };
P['Landscaping'] = { hero: 'garden-landscaping#1', about: 'garden-landscaping#4',
  gallery: ['garden-landscaping#20','garden-landscaping#5','garden-landscaping#22'],
  items: {'Garden design and planting':'garden-landscaping#25','Lawn and garden care':'garden-landscaping#2','Paving and walkways':'garden-landscaping#13'} };
P['Elevator Services'] = { hero: 'elevator#1', about: 'elevator#9',
  gallery: ['elevator#20','elevator#17','elevator#13'],
  items: {'Emergency lift call-out':'elevator#5','Lift maintenance contract':'elevator#24','New lift installation':'elevator#22'} };
P['Pool Construction'] = { hero: 'swimming-pool#17', about: 'swimming-pool#20',
  gallery: ['swimming-pool#4','swimming-pool#6','swimming-pool#27'],
  items: {'New swimming pool':'swimming-pool#10','Pool repair and tiling':'swimming-pool#8','Pumps and filters':'swimming-pool#5'} };
P['Event Equipment'] = { hero: 'event-tent#27', about: 'event-tent#0',
  gallery: ['event-tent#3','event-tent#29','wedding-decoration#19'],
  items: {'Chairs and tables':'wedding-decoration#3','Sound and lights':'event-tent#24','Tent hire':'event-tent#12'} };
P['Prefab Buildings'] = { hero: 'construction-site#23', about: 'shipping-containers-port#25',
  gallery: ['construction-site#21','scaffolding#24','construction-site#29'],
  items: {'Prefab site office':'shipping-containers-port#9','Delivery and assembly':'construction-site#2'} };
P['Scaffolding'] = { hero: 'scaffolding#8', about: 'scaffolding#13',
  gallery: ['scaffolding#10','scaffolding#14','scaffolding#26'],
  items: {'Erection and removal':'scaffolding#12','Safety nets and boards':'scaffolding#20','Scaffolding hire':'scaffolding#2'} };
P['Demolition'] = { hero: 'demolition#22', about: 'demolition#1',
  gallery: ['demolition#17','demolition#21','demolition#28'],
  items: {'Building demolition':'demolition#14','Interior strip-out':'demolition#4','Rubble removal':'demolition#25'} };
P['Flooring Install'] = { hero: 'ceramic-tiles#2', about: 'ceramic-tiles#12',
  gallery: ['ceramic-tiles#18','apartment-interior#12','ceramic-tiles#22'],
  items: {'Tile laying':'ceramic-tiles#6','Wooden and vinyl floors':'aluminium-windows#12'} };
P['Insulation'] = { hero: 'roofing#7', about: 'roofing#26',
  gallery: ['roofing#20','construction-site#15','roofing#12'],
  items: {'Roof insulation':'roofing#3','Site check':'construction-site#14'} };
P['Concrete Cutting'] = { hero: 'construction-site#27', about: 'construction-site#20',
  gallery: ['construction-site#19','construction-site#7','demolition#24'],
  items: {'Core drilling':'construction-site#3','Wall and slab cutting':'welding#12'} };
P['Surveying'] = { hero: 'land-surveyor#0', about: 'land-surveyor#11',
  gallery: ['land-surveyor#3','land-surveyor#23','land-surveyor#14'],
  items: {'Plot survey':'land-surveyor#2','Setting out on site':'land-surveyor#1','Topographic survey':'engineering-blueprint#16'} };
P['Heavy Equipment'] = { hero: 'excavator#0', about: 'excavator#6',
  gallery: ['excavator#23','excavator#14','excavator#26'],
  items: {'Dump truck hire':'construction-site#28','Excavator hire':'excavator#7','Loader hire':'excavator#21'} };
P['Fire Safety'] = { hero: 'fire-extinguisher#6', about: 'fire-extinguisher#5',
  gallery: ['fire-extinguisher#8','fire-extinguisher#16','fire-extinguisher#19'],
  items: {'Fire extinguisher (6 kg)':'fire-extinguisher#4','Extinguisher refill and check':'fire-extinguisher#12','Fire alarm installation':'fire-extinguisher#14'} };
P['Waterproofing'] = { hero: 'roofing#29', about: 'water-tank#17',
  gallery: ['roofing#20','water-tank#0','construction-site#16'],
  items: {'Basement and water tank':'water-tank#24','Leak inspection':'roofing#18','Roof and terrace waterproofing':'roof-waterproofing#2'} };
P['Waste Management'] = { hero: 'recycling#19', about: 'recycling#4',
  gallery: ['recycling#1','recycling#29','recycling#16'],
  items: {'Business collection contract':'recycling#14','Construction waste removal':'demolition#25','Household waste collection':'recycling#0'} };
P['Building Inspection'] = { hero: 'construction-site#22', about: 'engineering-blueprint#27',
  gallery: ['construction-site#14','engineering-blueprint#28','construction-site#26'],
  items: {'Crack and damp check':'wall-crack#10','Inspection before you buy':'house-exterior#13','Stage inspection during building':'construction-site#11'} };

// ---- Agriculture & Farming ----
P['Farm Producer'] = { hero: 'vegetable-market#3', about: 'drip-irrigation#10',
  gallery: ['vegetable-market#9','vegetable-market#18','vegetable-market#24'],
  items: {'Mixed vegetable box':'vegetable-market#1','Onions':'onions#23','Tomatoes':'vegetable-market#12'} };
P['Agri Supplies'] = { hero: 'seeds#16', about: 'seeds#13',
  gallery: ['seeds#23','drip-irrigation#7','plant-nursery#9'],
  items: {'Fertiliser (NPS)':'soil-sample#4','Hand sprayer, 16 L':'crop-spraying#25','Shade net':'plant-nursery#2'} };
P['Veterinary Services'] = { hero: 'cattle-herd#4', about: 'goats#17',
  gallery: ['cattle-herd#13','sheep-flock#9','goats#8'],
  items: {'Farm visit and check-up':'cattle-herd#22'} };
P['Coffee Farm'] = { hero: 'coffee-farm#21', about: 'coffee-farm#22',
  gallery: ['coffee-farm#6','coffee-farm#28','coffee-farm#14','coffee-farm#25','coffee-farm#2','coffee-farm#15'],
  items: {'Natural (sun-dried) coffee lot':'coffee-farm#29','Roasted coffee for local buyers':'coffee-farm#10','Washed coffee lot':'green-coffee-beans-sacks#13'} };
P['Flower Export'] = { hero: 'rose-greenhouse#6', about: 'rose-greenhouse#11',
  gallery: ['rose-greenhouse#12','rose-greenhouse#8','plant-nursery#1'],
  items: {'Roses (50 cm stems)':'rose-greenhouse#7','Summer flowers mix':'vegetable-market#15'} };
P['Spice Farm'] = { hero: 'ginger-turmeric#12', about: 'ginger-turmeric#3',
  gallery: ['ginger-turmeric#17','ginger-turmeric#16','spices-market#5'],
  items: {'Dried ginger':'ginger-turmeric#5','Turmeric':'ginger-turmeric#15'} };
P['Fruit Orchard'] = { hero: 'mango-avocado#4', about: 'mango-avocado#18',
  gallery: ['mango-avocado#24','mango-avocado#28','plant-nursery#29'],
  items: {'Avocados':'mango-avocado#2','Seedlings':'seeds#13'} };
P['Vegetable Farm'] = { hero: 'drip-irrigation#11', about: 'drip-irrigation#4',
  gallery: ['drip-irrigation#27','vegetable-market#5','vegetable-market#23'],
  items: {'Cabbage':'cabbage#3','Green peppers':'vegetable-market#9','Potatoes':'potatoes#2'} };
P['Poultry Farm'] = { hero: 'chicken-farm#12', about: 'chicken-farm#4',
  gallery: ['chicken-farm#3','chicken-farm#13','chicken-farm#11'],
  items: {'Broilers':'chicken-farm#2','Day-old chicks':'chicken-farm#10','Eggs':'fresh-eggs#20'} };
P['Fish Farm'] = { hero: 'tilapia-fish#0', about: 'tilapia-fish#10',
  gallery: ['tilapia-fish#2','tilapia-fish#6','tilapia-fish#13'],
  items: {'Fingerlings':'tilapia-fish#1','Tilapia, whole':'tilapia-fish#15'} };
P['Goat & Sheep'] = { hero: 'goats#7', about: 'sheep-flock#2',
  gallery: ['goats#14','sheep-flock#8','goats#3'],
  items: {'Goats':'goats#12','Sheep for holidays':'sheep-flock#1'} };
P['Cattle Ranch'] = { hero: 'cattle-herd#28', about: 'cattle-herd#8',
  gallery: ['cattle-herd#18','cattle-herd#15','cattle-herd#0'],
  items: {'Fattened cattle':'cattle-herd#1','Heifers':'cattle-herd#13','Fattening on contract':'cattle-herd#22'} };
P['Beekeeping'] = { hero: 'beehive#13', about: 'beehive#15',
  gallery: ['beehive#9','beehive#18','honey-jar#3'],
  items: {'Beeswax':'beehive#6','Modern beehive':'beehive#4'} };
P['Teff Farming'] = { hero: 'wheat-field#12', about: 'seeds#26',
  gallery: ['grain-sacks#6','seeds#16','seeds#2'],
  items: {} };
P['Oilseed Farming'] = { hero: 'crop-spraying#10', about: 'sesame-seeds#3',
  gallery: ['sesame-seeds#7','sesame-seeds#5','cooking-oil-bottles#2'],
  items: {'Niger seed (noug)':'sesame-seeds#14','Sesame':'sesame-seeds#4'} };
P['Cereal Farming'] = { hero: 'wheat-field#7', about: 'wheat-field#1',
  gallery: ['wheat-field#21','wheat-field#9','tractor#27'],
  items: {'Barley':'wheat-field#20','Wheat':'wheat-field#15','Maize':'corn-cobs#8'} };
P['Horticulture'] = { hero: 'plant-nursery#9', about: 'plant-nursery#7',
  gallery: ['plant-nursery#24','plant-nursery#14','plant-nursery#6'],
  items: {'Potted plants':'plant-nursery#17','Seedlings tray':'seeds#13','Garden setup':'garden-landscaping#1'} };
P['Agro-Processing'] = { hero: 'grain-sacks#10', about: 'green-coffee-beans-sacks#20',
  gallery: ['seeds#16','grain-sacks#7','sesame-seeds#3'],
  items: {'Edible oil':'cooking-oil-bottles#2','Packed teff flour':'seeds#26','Milling for you':'seeds#2'} };
P['Organic Certification'] = { hero: 'drip-irrigation#10', about: 'farm-tablet#16',
  gallery: ['soil-sample#5','vegetable-market#3','coffee-farm#21'],
  items: {'Farm inspection':'farm-tablet#4','Help with the paperwork':'farm-tablet#29'} };
P['Farm Machinery'] = { hero: 'tractor#9', about: 'tractor#8',
  gallery: ['tractor#15','tractor#2','tractor#11'],
  items: {'Combine harvesting':'tractor#20','Ploughing':'tractor#4','Tractor hire by the day':'tractor#29'} };
P['Irrigation'] = { hero: 'drip-irrigation#14', about: 'drip-irrigation#0',
  gallery: ['drip-irrigation#26','drip-irrigation#13','drip-irrigation#6'],
  items: {'Drip irrigation setup':'drip-irrigation#4','Drip line (16 mm)':'drip-irrigation#7','Water pump installation':'drip-irrigation#29'} };
P['Soil Testing'] = { hero: 'soil-sample#6', about: 'soil-sample#13',
  gallery: ['soil-sample#1','soil-sample#24','soil-sample#16'],
  items: {'Sampling at your farm':'soil-sample#5','Soil test with advice':'soil-sample#26','Water test for irrigation':'drip-irrigation#19'} };
P['Seed Multiplication'] = { hero: 'wheat-field#0', about: 'seeds#2',
  gallery: ['seeds#29','seeds#1','seeds#17'],
  items: {'Maize seed':'corn-kernels#2','Teff seed':'seeds#26','Wheat seed':'wheat-field#16'} };
P['Agrochemical'] = { hero: 'crop-spraying#16', about: 'crop-spraying#0',
  gallery: ['crop-spraying#13','crop-spraying#6','crop-spraying#11'],
  items: {'Insecticide, 1 L':'crop-spraying#25'} };
P['Farm Software'] = { hero: 'farm-tablet#4', about: 'farm-tablet#16',
  gallery: ['farm-tablet#29','farm-tablet#23','drip-irrigation#10'],
  items: {'Farm records app':'farm-tablet#28','Setup and training':'farm-tablet#10'} };
P['Cooperative'] = { hero: 'grain-sacks#7', about: 'coffee-farm#6',
  gallery: ['coffee-farm#29','honey-jar#29','grain-sacks#6'],
  items: {'Grain for buyers':'grain-sacks#10','Honey from our members':'honey-jar#10','Washed coffee from our members':'green-coffee-beans-sacks#6'} };
P['Feed Mill'] = { hero: 'grain-sacks#2', about: 'seeds#16',
  gallery: ['chicken-farm#13','cattle-herd#18','seeds#12'],
  items: {'Broiler feed':'animal-feed-pellets#9','Layer feed':'animal-feed-pellets#7','Dairy concentrate':'animal-feed-pellets#22'} };
P['Vet Pharmacy'] = { hero: 'goats#17', about: 'cattle-herd#13',
  gallery: ['chicken-farm#11','sheep-flock#9','goats#8'],
  items: {'Vitamins for poultry':'chicken-farm#4'} };
P['Dairy Processing'] = { hero: 'dairy-milk#29', about: 'dairy-milk#23',
  gallery: ['dairy-milk#25','dairy-milk#17','dairy-milk#4'],
  items: {'Fresh milk':'dairy-milk#1'} };
P['Extension Services'] = { hero: 'drip-irrigation#27', about: 'farm-tablet#10',
  gallery: ['soil-sample#5','coffee-farm#21','wheat-field#9'],
  items: {'Farm visit and advice':'farm-tablet#4'} };
