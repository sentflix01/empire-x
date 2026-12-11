# Chosen sample photos per business type. A ref is "<search slug>#<index>" into the cached
# Unsplash search response cache/<slug>.json (kept in the working folder, not in Git).
# type -> dict(hero, about, gallery[], items{name: ref}); ref = "cacheslug#index"
P = {}
P['Bakery & Pastry'] = dict(hero='bakery-bread-display#10', about='bakery-bread-display#1',
  gallery=['bakery-bread-display#3','bakery-bread-display#19','croissant#25'],
  items={'Sourdough loaf':'bakery-bread-display#13','Croissant':'croissant#3','Birthday cake':'birthday-cake#16'})
P['Coffee Shop'] = dict(hero='cappuccino-latte-art#17', about='cappuccino-latte-art#11',
  gallery=['cappuccino-latte-art#7','croissant#20','ethiopian-coffee-ceremony#4'],
  items={'Cappuccino':'cappuccino-latte-art#5','Macchiato':'cappuccino-latte-art#13','Black coffee':'ethiopian-coffee-ceremony#5','Croissant':'croissant#5'})
P['Pizza & Italian'] = dict(hero='pizza-margherita#2', about='pizza-margherita#20',
  gallery=['pizza-margherita#1','pizza-margherita#22','spaghetti-bolognese#20','pizza-margherita#29'],
  items={'Margherita':'pizza-margherita#11','Vegetable pizza':'pizza-margherita#12','Spaghetti bolognese':'spaghetti-bolognese#10'})
P['Chinese & Asian'] = dict(hero='noodles-stir-fry#0', about='noodles-stir-fry#14',
  gallery=['noodles-stir-fry#16','spring-rolls#9','noodles-stir-fry#3'],
  items={'Beef noodles':'noodles-stir-fry#8','Spring rolls':'spring-rolls#11'})
P['Juice Bar'] = dict(hero='smoothie#10', about='avocado-juice#22',
  gallery=['smoothie#2','avocado-juice#4','smoothie#28'],
  items={'Avocado juice':'avocado-juice#7','Mango juice':'smoothie#25','Spris':'smoothie#12'})
P['Smoothie Bar'] = dict(hero='smoothie#2', about='smoothie#9',
  gallery=['smoothie#3','smoothie#19','smoothie#7'],
  items={'Berry smoothie':'smoothie#5','Green smoothie':'avocado-juice#3','Smoothie bowl':'smoothie#11','Banana and peanut':'smoothie#26'})
P['Ice Cream Shop'] = dict(hero='ice-cream-scoops#15', about='ice-cream-scoops#24',
  gallery=['ice-cream-scoops#7','ice-cream-scoops#14','ice-cream-scoops#9','ice-cream-scoops#22'],
  items={'Two scoops':'ice-cream-scoops#3','Sundae':'ice-cream-scoops#19','Fruit sorbet':'ice-cream-scoops#4','Milkshake':'smoothie#29'})
P['Food Truck'] = dict(hero='burger-and-fries#0', about='burger-and-fries#23',
  gallery=['burger-and-fries#7','burger-and-fries#17','burger-and-fries#27'],
  items={'Beef burger':'burger-and-fries#2'})
P['Food Delivery'] = dict(hero='burger-and-fries#18', about='meal-prep-containers#4',
  gallery=['burger-and-fries#15'],
  items={'Burger and fries':'burger-and-fries#16','Lunch box':'meal-prep-containers#1'})
P['Butcher Shop'] = dict(hero='butcher-shop-meat#21', about='butcher-shop-meat#16',
  gallery=['butcher-shop-meat#1','butcher-shop-meat#12','butcher-shop-meat#10'],
  items={'Beef':'butcher-shop-meat#24','Lamb (1 kg)':'butcher-shop-meat#25'})
P['Fish Market'] = dict(hero='fresh-fish-market#14', about='fresh-fish-market#21',
  gallery=['fresh-fish-market#0','fresh-fish-market#24','fresh-fish-market#3','fresh-fish-market#22'],
  items={})
P['Honey & Organic'] = dict(hero='honey-jar#29', about='honey-jar#14',
  gallery=['honey-jar#16','honey-jar#6','honey-jar#19'],
  items={'Forest honey (500 g)':'honey-jar#10'})
P['Spice Shop'] = dict(hero='spices-market#2', about='spices-market#20',
  gallery=['spices-market#15','spices-market#11','spices-market#16','spices-market#21'],
  items={'Berbere':'spices-market#19'})
P['Craft Brewery'] = dict(hero='craft-beer#15', about='craft-beer#12',
  gallery=['craft-beer#8','craft-beer#28','craft-beer#9'],
  items={'Pale ale':'craft-beer#17','Amber lager':'craft-beer#27'})
P['Meal Prep Service'] = dict(hero='meal-prep-containers#0', about='meal-prep-containers#12',
  gallery=['meal-prep-containers#9','meal-prep-containers#2','meal-prep-containers#29'],
  items={'High-protein meal':'meal-prep-containers#11','Vegetarian meal':'meal-prep-containers#8','Fasting meal':'meal-prep-containers#3'})
P['Catering Business'] = dict(hero='catering-buffet#3', about='catering-buffet#13',
  gallery=['catering-buffet#22','catering-buffet#2','catering-buffet#20','catering-buffet#29'],
  items={'Wedding buffet':'catering-buffet#16','Office lunch':'meal-prep-containers#9','Coffee ceremony for events':'ethiopian-coffee-ceremony#1'})
P['Cooking Classes'] = dict(hero='cooking-class#1', about='cooking-class#7',
  gallery=['cooking-class#0','cooking-class#13','cooking-class#27','cooking-class#6'],
  items={'Baking class':'cooking-class#22','Private class':'cooking-class#21'})
P['Ethiopian Restaurant'] = dict(hero='ethiopian-food-injera--landscape#5', about='ethiopian-food#2',
  gallery=['ethiopian-food#23','ethiopian-coffee-ceremony#20','ethiopian-coffee-ceremony#7','ethiopian-food#19'],
  items={'Beef tibs':'ethiopian-food-injera--landscape#10','Ethiopian coffee':'ethiopian-coffee-ceremony#4'})
P['Tej & Traditional'] = dict(hero='ethiopian-food#23', about='ethiopian-coffee-ceremony#20',
  gallery=['ethiopian-food#2','ethiopian-coffee-ceremony#7','ethiopian-food-injera--landscape#5'],
  items={'Tibs':'ethiopian-food-injera--landscape#10'})
P['Vegan Restaurant'] = dict(hero='vegan-bowl#3', about='vegan-bowl#24',
  gallery=['vegan-bowl#0','vegan-bowl#18','vegan-bowl#17','chickpea-curry#26'],
  items={'Lentil bowl':'vegan-bowl#12','Chickpea curry':'chickpea-curry#12','Avocado salad':'vegan-bowl#4','Fresh juice':'smoothie#28'})
P['Lounge & Café'] = dict(hero='cafe-interior#21', about='cafe-interior#13',
  gallery=['cafe-interior#15','cafe-interior#6','cappuccino-latte-art#14','cafe-interior#23'],
  items={'Cappuccino':'cappuccino-latte-art#4','Club sandwich':'club-sandwich#2','Fruit salad':'fruit-salad#2','Fresh juice':'smoothie#21'})
P['Food Truck']['items']['Sambusa']='samosa#0'
P['Food Truck']['gallery'].append('samosa#24')
P['Juice Bar']['items']['Fruit salad']='fruit-salad#17'
P['Meal Prep Service']['items']['Fruit box']='fruit-salad#16'
P['Street Food Aggregator'] = dict(hero='street-food-vendor-africa#18', about='street-food-vendor-africa#1',
  gallery=['samosa#12','roasted-peanuts-snack#23','street-food-vendor-africa#7','samosa#21'],
  items={'Sambusa':'samosa#13','Fresh juice':'smoothie#21'})
P['Snacks Brand'] = dict(hero='roasted-peanuts-snack#16', about='roasted-peanuts-snack#13',
  gallery=['roasted-peanuts-snack#0','roasted-peanuts-snack#22','roasted-peanuts-snack#29'],
  items={'Peanut snack (200 g)':'roasted-peanuts-snack#14'})
P['Beverage Distributor'] = dict(hero='beverage-warehouse-crates#0', about='beverage-warehouse-crates#1',
  gallery=['beverage-warehouse-crates#5'], items={})
P['Coffee Export'] = dict(hero='green-coffee-beans-sacks#1', about='green-coffee-beans-sacks#16',
  gallery=['green-coffee-beans-sacks#13','green-coffee-beans-sacks#28','coffee-roasting#22','green-coffee-beans-sacks#26'],
  items={'Green coffee, washed Yirgacheffe':'green-coffee-beans-sacks#3','Green coffee, natural Sidama':'green-coffee-beans-sacks#5','Roasted coffee (1 kg)':'coffee-roasting#20'})
P['Oil Distributor'] = dict(hero='cooking-oil-bottles#2', about='cooking-oil-bottles#25',
  gallery=['cooking-oil-bottles#1','cooking-oil-bottles#22'],
  items={'Cooking oil (5 L)':'cooking-oil-bottles#16'})
P['Bottled Water'] = dict(hero='water-bottles#4', about='water-bottles#25',
  gallery=['water-bottles#28','water-bottles#6','water-bottles#1'],
  items={'Water 500 ml (pack of 12)':'water-bottles#10'})
P['Ice Supply'] = dict(hero='ice-cubes#0', about='ice-cubes#11',
  gallery=['ice-cubes#3','ice-cubes#24','ice-cubes#2'],
  items={'Ice cubes (10 kg bag)':'ice-cubes#15'})
P['Restaurant Supply'] = dict(hero='commercial-kitchen#27', about='commercial-kitchen#5',
  gallery=['commercial-kitchen#15','commercial-kitchen#25','commercial-kitchen#0'],
  items={'Kitchen equipment':'commercial-kitchen#28'})
P['Chinese & Asian']['items']['Vegetable fried rice']='fried-rice#7'
P['Chinese & Asian']['gallery'].append('fried-rice#12')
P['Fish Market']['items']['Tilapia']='tilapia-fish#13'
P['Fish Market']['gallery'].append('tilapia-fish#0')
P['Honey & Organic']['gallery'].append('lentil-soup#20')
P['Canteen Service'] = dict(hero='school-canteen-lunch#27', about='school-canteen-lunch#18',
  gallery=['school-canteen-lunch#5','school-canteen-lunch#12','commercial-kitchen#18'],
  items={'Lunch plate':'school-canteen-lunch#6','Fasting plate':'chickpea-curry#1','Tea or coffee':'ethiopian-coffee-ceremony#5'})
P['Beverage Distributor']['gallery'] += ['beverage-warehouse-crates#4','water-bottles#4']
P['Food Delivery']['gallery'] += ['meal-prep-containers#14','burger-and-fries#25']
P['Oil Distributor']['gallery'] += ['cooking-oil-bottles#7']
# --- Hospitality & Tourism ---
P['Tour Operator'] = dict(hero='ethiopia#0', about='ethiopia#2',
  gallery=['ethiopia#3','ethiopia#21','ethiopia#8','ethiopia#13','ethiopia#14','ethiopia#24'],
  items={'4-day Simien trek':'ethiopia#10','Lalibela day trip':'ethiopia#4'})
P['Historical Tour'] = dict(hero='ethiopia#4', about='ethiopia#18',
  gallery=['ethiopia#9','lalibela#2','ethiopia#13'],
  items={'Gondar castles':'ethiopia#3','Northern circuit':'lalibela#4'})
P['Pilgrimage Tour'] = dict(hero='ethiopia#17', about='lalibela#19',
  gallery=['ethiopia#18','lalibela#5','ethiopia#2'],
  items={'Lalibela pilgrimage':'ethiopia#4'})
P['Desert Camp'] = dict(hero='ethiopia#8', about='ethiopia#22',
  gallery=['ethiopia#14','ethiopia#16','ethiopia#28'],
  items={'Sunrise walk':'ethiopia#26'})
P['Mountain Climb'] = dict(hero='ethiopia#21', about='lalibela#7',
  gallery=['ethiopia#0','ethiopia#1','lalibela#1'],
  items={'Ras Dashen climb':'ethiopia#10','Day hike':'ethiopia#24'})
P['Balloon Tour'] = dict(hero='hot-air-balloon#15', about='hot-air-balloon#9',
  gallery=['hot-air-balloon#2','hot-air-balloon#12','hot-air-balloon#22'],
  items={'Sunrise flight':'hot-air-balloon#13','Photo package':'hot-air-balloon#14','Private basket':'hot-air-balloon#25'})
P['Rafting'] = dict(hero='white-water-rafting#0', about='white-water-rafting#23',
  gallery=['white-water-rafting#2','white-water-rafting#5','white-water-rafting#9'],
  items={'Full-day rafting':'white-water-rafting#8','Half-day rafting':'white-water-rafting#10','Group trip':'white-water-rafting#1'})
P['Hotel & Guesthouse'] = dict(hero='hotel-room#1', about='hotel-room#6',
  gallery=['hotel-room#2','hotel-room#15','hotel-room#17'],
  items={'Double room':'hotel-room#0','Single room':'hotel-room#5','Family room':'hotel-room#26'})
P['Bed & Breakfast'] = dict(hero='hotel-room#11', about='hotel-room#15',
  gallery=['hotel-room#24','hotel-room#14','hotel-room#21'],
  items={'Double room':'hotel-room#4','Twin room':'hotel-room#26'})
P['Resort & Spa'] = dict(hero='resort-pool#1', about='spa-massage#11',
  gallery=['resort-pool#4','spa-massage#25','resort-pool#17'],
  items={'Spa day':'spa-massage#23','Lake-view room':'hotel-room#18','Garden room':'eco-lodge#15'})
P['Wedding Venue'] = dict(hero='wedding-reception-venue#1', about='wedding-reception-venue#4',
  gallery=['wedding-reception-venue#6','wedding-reception-venue#15','wedding-reception-venue#29'],
  items={'Garden and hall':'wedding-reception-venue#20','Decoration and lighting':'wedding-reception-venue#0','Engagement party':'wedding-reception-venue#5'})
P['Eco-Lodge'] = dict(hero='eco-lodge#0', about='eco-lodge#23',
  gallery=['eco-lodge#1','eco-lodge#12','eco-lodge#25'],
  items={'Tukul':'eco-lodge#29','Guided nature walk':'eco-lodge#27'})
P['Hostel'] = dict(hero='hostel-dorm#25', about='hostel-dorm#14',
  gallery=['hostel-dorm#12','hostel-dorm#26','hostel-dorm#3'],
  items={'Bed in a shared room':'hostel-dorm#1','Private room':'hotel-room#16'})
P['Campground'] = dict(hero='camping-tent#1', about='camping-tent#19',
  gallery=['camping-tent#5','camping-tent#21','camping-tent#26'],
  items={'Tent pitch':'camping-tent#17','Tent with bedding':'camping-tent#0'})
P['Hotel Restaurant'] = dict(hero='hotel-breakfast-buffet#9', about='hotel-breakfast-buffet#28',
  gallery=['hotel-breakfast-buffet#19','hotel-breakfast-buffet#15','hotel-breakfast-buffet#7'],
  items={'Breakfast buffet':'hotel-breakfast-buffet#6'})
P['Tourist Info'] = dict(hero='travel-map-planning#3', about='travel-map-planning#20',
  gallery=['travel-map-planning#9','travel-map-planning#13','travel-map-planning#16'],
  items={'City map':'travel-map-planning#0','Trip planning':'travel-map-planning#7'})
P['Tourist Car Rental'] = dict(hero='land-cruiser#4', about='land-cruiser#18',
  gallery=['land-cruiser#14','land-cruiser#22','land-cruiser#24'],
  items={'Land Cruiser with driver':'land-cruiser#6'})
P['Cultural Guide'] = dict(hero='addis-ababa#24', about='ethiopian-coffee-ceremony#1',
  gallery=['addis-ababa#7','addis-ababa#18','addis-ababa#25'],
  items={'City walk':'addis-ababa#11','Coffee ceremony visit':'ethiopian-coffee-ceremony#7'})
P['Bird Watching'] = dict(hero='african-birds#14', about='african-birds#21',
  gallery=['african-birds#2','african-birds#22','african-birds#5'],
  items={'Lake birding':'african-birds#17','Morning birding':'african-birds#4'})
P['Coffee Tour'] = dict(hero='coffee-farm#21', about='coffee-farm#29',
  gallery=['coffee-farm#22','coffee-farm#27','coffee-farm#26'],
  items={'Coffee farm morning':'coffee-farm#14','Roasting class':'coffee-farm#17','Private group visit':'coffee-farm#16'})
P['Safari Lodge'] = dict(hero='safari#1', about='eco-lodge#9',
  gallery=['safari#3','safari#16','safari#11'],
  items={'Game drive':'safari#14','Lodge room':'eco-lodge#3'})
P['Horse Riding'] = dict(hero='horse-riding#11', about='horse-riding#28',
  gallery=['horse-riding#1','horse-riding#3','horse-riding#24'],
  items={'One-hour ride':'horse-riding#21','Half-day ride':'horse-riding#29','Riding lesson':'horse-riding#0'})
P['Bike Tour'] = dict(hero='mountain-bike-trail#7', about='mountain-bike-trail#17',
  gallery=['mountain-bike-trail#5','mountain-bike-trail#14','mountain-bike-trail#29'],
  items={'Hill ride':'mountain-bike-trail#24','Bike hire':'mountain-bike-trail#23'})
P['Photo Tour'] = dict(hero='photographer-travel#1', about='photographer-travel#4',
  gallery=['photographer-travel#14','photographer-travel#22','photographer-travel#26'],
  items={'Sunrise photo walk':'photographer-travel#23','Multi-day photo trip':'photographer-travel#15'})
P['Souvenir Shop'] = dict(hero='handicraft-market#2', about='handicraft-market#9',
  gallery=['handicraft-market#7','handicraft-market#19','handicraft-market#8'],
  items={'Handwoven scarf':'handicraft-market#26','Coffee pot (jebena)':'ethiopian-coffee-ceremony#3'})
P['Visa Service'] = dict(hero='passport#0', about='passport#20',
  gallery=['passport#9','passport#29','airport-arrivals#1'],
  items={'Document check':'passport#3'})
P['Travel Insurance'] = dict(hero='airport-arrivals#1', about='travel-map-planning#5',
  gallery=['airport-arrivals#10','passport#29','travel-map-planning#26'], items={})
P['Airport Greet'] = dict(hero='airport-arrivals#20', about='airport-arrivals#0',
  gallery=['airport-arrivals#17','airport-arrivals#6','airport-arrivals#21'],
  items={'Meet and greet':'airport-arrivals#4','Transfer to your hotel':'land-cruiser#13','Fast-track help':'airport-arrivals#22'})
P['Lake Cruise'] = dict(hero='boat-on-lake#20', about='boat-on-lake#25',
  gallery=['boat-on-lake#14','boat-on-lake#17','boat-on-lake#8'],
  items={'Sunset cruise':'boat-on-lake#22','Private boat':'boat-on-lake#21'})
P['Helicopter Tour'] = dict(hero='helicopter#21', about='helicopter#13',
  gallery=['helicopter#22','helicopter#8','helicopter#2'],
  items={'Scenic flight':'helicopter#14','Photo flight':'helicopter#7','Charter':'helicopter#10'})
