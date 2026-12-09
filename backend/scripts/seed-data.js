// Demo fleet for local development and tests. `price` is the daily rental rate in INR.
// Car rates match the original seedCars.js. The original seedBikes.js used showroom prices
// (e.g. ₹79,00,000 for the H2), which can't be daily rates, so bikes use rental rates here.
const LOCATIONS = ['Bengaluru', 'Chennai', 'Kochi', 'Mumbai'];
const ALL = LOCATIONS;

const cars = [
  { name: 'Baleno', brand: 'Maruti Suzuki', type: 'Hatchback', price: 800, image: 'baleno.jpg', seats: 5, transmission: 'Manual', fuel: 'Petrol', engine: '1.2L', locations: ALL, description: 'Premium hatchback with great fuel efficiency.' },
  { name: 'Brezza', brand: 'Maruti Suzuki', type: 'SUV', price: 1000, image: 'brezza.jpg', seats: 5, transmission: 'Automatic', fuel: 'Petrol', engine: '1.5L', locations: ['Bengaluru', 'Chennai'], description: 'Compact SUV with modern features.' },
  { name: 'Creta', brand: 'Hyundai', type: 'SUV', price: 1200, image: 'creta.jpg', seats: 5, transmission: 'Automatic', fuel: 'Diesel', engine: '1.5L CRDi', locations: ALL, description: 'Mid-size SUV with premium features.' },
  { name: 'Elevate', brand: 'Honda', type: 'SUV', price: 1100, image: 'elevate.jpg', seats: 5, transmission: 'Automatic', fuel: 'Petrol', engine: '1.5L i-VTEC', locations: ['Chennai', 'Kochi'], description: 'Stylish SUV with advanced safety features.' },
  { name: 'Fortuner', brand: 'Toyota', type: 'SUV', price: 2500, image: 'fortuner.jpg', seats: 7, transmission: 'Automatic', fuel: 'Diesel', engine: '2.8L', locations: ALL, description: 'Full-size SUV with serious road presence.' },
  { name: 'Hector', brand: 'MG', type: 'SUV', price: 1800, image: 'hector.jpg', seats: 5, transmission: 'Automatic', fuel: 'Petrol', engine: '1.5L turbo', locations: ['Bengaluru', 'Mumbai'], description: 'Feature-rich SUV with connected-car tech.' },
  { name: 'Kiger', brand: 'Renault', type: 'SUV', price: 900, image: 'kiger.jpg', seats: 5, transmission: 'Manual', fuel: 'Petrol', engine: '1.0L turbo', locations: ['Chennai', 'Kochi'], description: 'Compact SUV with a sharp modern design.' },
  { name: 'Nexon', brand: 'Tata', type: 'SUV', price: 1000, image: 'nexon.jpg', seats: 5, transmission: 'Manual', fuel: 'Petrol', engine: '1.2L turbo', locations: ALL, description: 'Five-star safety in a compact SUV.' },
  { name: 'Seltos', brand: 'Kia', type: 'SUV', price: 1300, image: 'seltos.jpg', seats: 5, transmission: 'Automatic', fuel: 'Diesel', engine: '1.5L CRDi', locations: ['Bengaluru', 'Kochi', 'Mumbai'], description: 'Feature-loaded mid-size SUV.' },
  { name: 'Thar', brand: 'Mahindra', type: 'Off-road', price: 1500, image: 'thar.jpg', featured: true, seats: 4, transmission: 'Manual', fuel: 'Diesel', engine: '2.2L mHawk', locations: ['Bengaluru', 'Kochi'], description: 'Iconic 4×4 built for trails and weekend escapes.' },
  { name: 'Virtus', brand: 'Volkswagen', type: 'Sedan', price: 1200, image: 'virtus.jpg', seats: 5, transmission: 'Automatic', fuel: 'Petrol', engine: '1.5L TSI', locations: ALL, description: 'Premium sedan with German engineering.' },
  { name: 'GR86', brand: 'Toyota', type: 'Sports', price: 6500, image: 'gr86.jpg', seats: 4, transmission: 'Manual', fuel: 'Petrol', engine: '2.4L boxer', locations: ['Bengaluru', 'Mumbai'], description: 'Rear-drive sports coupe tuned for pure driving feel.' },
  { name: 'Panamera', brand: 'Porsche', type: 'Luxury', price: 18000, image: 'porsche.jpg', seats: 4, transmission: 'Automatic', fuel: 'Petrol', engine: '2.9L V6 twin-turbo', locations: ['Mumbai'], description: 'Four-door grand tourer with sports-car pace.' },
  { name: 'Challenger SRT Hellcat', brand: 'Dodge', type: 'Muscle', price: 22000, image: 'hellcat.jpg', seats: 4, transmission: 'Automatic', fuel: 'Petrol', engine: '6.2L supercharged V8', locations: ['Mumbai'], description: 'Supercharged American muscle. Handle with intent.' },
].map((v) => ({ ...v, category: 'car' }));

const bikes = [
  { name: 'Thunderbird 350', brand: 'Royal Enfield', type: 'Cruiser', price: 1200, image: 'tb.jpg', seats: 2, transmission: 'Manual', fuel: 'Petrol', engine: '346 cc', locations: ALL, description: 'Classic cruiser with timeless design.' },
  { name: 'Ninja H2', brand: 'Kawasaki', type: 'Superbike', price: 15000, image: 'h2.jpg', featured: true, seats: 1, transmission: 'Manual', fuel: 'Petrol', engine: '998 cc supercharged', locations: ['Mumbai'], description: 'Supercharged hyperbike with cutting-edge technology.' },
  { name: 'GSX-R1000', brand: 'Suzuki', type: 'Superbike', price: 8000, image: 'gsxr.jpg', seats: 2, transmission: 'Manual', fuel: 'Petrol', engine: '999 cc', locations: ['Bengaluru', 'Chennai'], description: 'High-performance sportbike with racing heritage.' },
  { name: 'CBR1000RR', brand: 'Honda', type: 'Superbike', price: 8000, image: 'cbr.jpg', seats: 2, transmission: 'Manual', fuel: 'Petrol', engine: '1000 cc', locations: ['Bengaluru', 'Mumbai'], description: 'Advanced superbike with excellent handling.' },
  { name: 'YZF-R1', brand: 'Yamaha', type: 'Superbike', price: 8500, image: 'r1.jpg', seats: 2, transmission: 'Manual', fuel: 'Petrol', engine: '998 cc crossplane', locations: ['Chennai', 'Kochi'], description: 'Track-focused superbike with MotoGP technology.' },
  { name: 'S 1000 RR', brand: 'BMW', type: 'Superbike', price: 9500, image: 's1krr.jpg', seats: 2, transmission: 'Manual', fuel: 'Petrol', engine: '999 cc', locations: ['Bengaluru', 'Mumbai'], description: 'German engineering meets superbike performance.' },
  { name: 'Panigale V4', brand: 'Ducati', type: 'Superbike', price: 12000, image: 'panigale.jpg', seats: 2, transmission: 'Manual', fuel: 'Petrol', engine: '1103 cc V4', locations: ['Mumbai', 'Bengaluru'], description: 'Italian V4 superbike. As fast as it looks.' },
].map((v) => ({ ...v, category: 'bike' }));


// The everyday rental fleet: models Indian self-drive operators commonly run.
// No licensed photos ship with these, so each gets a studio illustration (see lib/illustrate.js)
// until an admin uploads a real photo. `paint` picks the illustration colour.
// Rates are starting points in line with the original fleet; review them in Admin.
const SOUTH = ['Bengaluru', 'Chennai', 'Kochi'];
const METRO = ['Bengaluru', 'Chennai', 'Mumbai'];
const c = (brand, name, type, price, seats, transmission, fuel, engine, paint, locations = ALL, description = '') => ({
  brand, name, type, price, seats, transmission, fuel, engine, paint, locations, description, category: 'car',
});
const b = (brand, name, type, price, transmission, fuel, engine, paint, locations = ALL, description = '') => ({
  brand, name, type, price, seats: 2, transmission, fuel, engine, paint, locations, description, category: 'bike',
});

const commercialCars = [
  c('Maruti Suzuki', 'Swift', 'Hatchback', 800, 5, 'Manual', 'Petrol', '1.2L', 'red', ALL, 'India’s favourite hatchback. Easy to park, easy on fuel.'),
  c('Maruti Suzuki', 'WagonR', 'Hatchback', 700, 5, 'Manual', 'CNG', '1.0L CNG', 'silver', ALL, 'Tall-boy hatch with a roomy cabin and low running costs.'),
  c('Hyundai', 'i20', 'Hatchback', 900, 5, 'Manual', 'Petrol', '1.2L', 'blue', ALL, 'Premium hatchback with a well-finished cabin.'),
  c('Hyundai', 'Grand i10 Nios', 'Hatchback', 750, 5, 'Manual', 'Petrol', '1.2L', 'white', SOUTH, 'Compact, comfortable and simple to drive in traffic.'),
  c('Tata', 'Tiago', 'Hatchback', 700, 5, 'Manual', 'Petrol', '1.2L', 'orange', ALL, 'Solidly built city hatch with a 4-star safety rating.'),
  c('Tata', 'Altroz', 'Hatchback', 850, 5, 'Manual', 'Petrol', '1.2L', 'graphite', METRO, 'Premium hatch with five-star crash safety.'),
  c('Toyota', 'Glanza', 'Hatchback', 850, 5, 'Automatic', 'Petrol', '1.2L', 'sand', ['Bengaluru', 'Mumbai'], 'Spacious hatch with an easy automatic gearbox.'),
  c('Maruti Suzuki', 'Dzire', 'Sedan', 900, 5, 'Manual', 'CNG', '1.2L CNG', 'white', ALL, 'The workhorse compact sedan, with a generous boot.'),
  c('Hyundai', 'Aura', 'Sedan', 900, 5, 'Manual', 'Petrol', '1.2L', 'silver', SOUTH, 'Compact sedan with a comfortable rear seat.'),
  c('Honda', 'Amaze', 'Sedan', 950, 5, 'Automatic', 'Petrol', '1.2L i-VTEC', 'graphite', ALL, 'Refined compact sedan with a smooth CVT.'),
  c('Honda', 'City', 'Sedan', 1300, 5, 'Automatic', 'Petrol', '1.5L i-VTEC', 'white', ALL, 'Spacious, refined mid-size sedan for longer trips.'),
  c('Hyundai', 'Verna', 'Sedan', 1300, 5, 'Automatic', 'Petrol', '1.5L', 'black', METRO, 'Feature-loaded sedan with a quiet cabin.'),
  c('Skoda', 'Slavia', 'Sedan', 1300, 5, 'Automatic', 'Petrol', '1.0L TSI', 'blue', ['Bengaluru', 'Mumbai'], 'European-tuned sedan with a big boot.'),
  c('Hyundai', 'Venue', 'SUV', 1000, 5, 'Manual', 'Petrol', '1.2L', 'teal', ALL, 'Compact SUV that is easy to drive in the city.'),
  c('Kia', 'Sonet', 'SUV', 1000, 5, 'Automatic', 'Petrol', '1.2L', 'red', ALL, 'Compact SUV with a well-equipped cabin.'),
  c('Maruti Suzuki', 'Fronx', 'SUV', 950, 5, 'Manual', 'Petrol', '1.2L', 'orange', SOUTH, 'Coupe-styled crossover with low running costs.'),
  c('Tata', 'Punch', 'SUV', 850, 5, 'Manual', 'Petrol', '1.2L', 'green', ALL, 'Micro SUV with high ground clearance for rough roads.'),
  c('Mahindra', 'XUV 3XO', 'SUV', 1050, 5, 'Manual', 'Petrol', '1.2L turbo', 'graphite', METRO, 'Punchy compact SUV with a panoramic sunroof.'),
  c('Maruti Suzuki', 'Grand Vitara', 'SUV', 1300, 5, 'Automatic', 'Hybrid', '1.5L hybrid', 'silver', ALL, 'Strong-hybrid SUV with excellent mileage.'),
  c('Toyota', 'Urban Cruiser Hyryder', 'SUV', 1300, 5, 'Automatic', 'Hybrid', '1.5L hybrid', 'white', ['Bengaluru', 'Chennai'], 'Efficient hybrid SUV for city and highway.'),
  c('Tata', 'Harrier', 'SUV', 1800, 5, 'Automatic', 'Diesel', '2.0L Kryotec', 'black', METRO, 'Large five-seat SUV built for highways.'),
  c('Tata', 'Safari', 'SUV', 2100, 7, 'Automatic', 'Diesel', '2.0L Kryotec', 'graphite', ALL, 'Three-row SUV for big families and long drives.'),
  c('Mahindra', 'Scorpio-N', 'SUV', 1900, 7, 'Manual', 'Diesel', '2.2L mHawk', 'black', ALL, 'Rugged seven-seater that handles any road.'),
  c('Mahindra', 'XUV700', 'SUV', 2000, 7, 'Automatic', 'Diesel', '2.2L mHawk', 'white', ALL, 'Feature-packed seven-seat SUV with ADAS.'),
  c('Maruti Suzuki', 'Ertiga', 'MUV', 1200, 7, 'Manual', 'CNG', '1.5L CNG', 'silver', ALL, 'Seven seats at hatchback running costs. A fleet favourite.'),
  c('Maruti Suzuki', 'XL6', 'MUV', 1350, 6, 'Automatic', 'Petrol', '1.5L', 'graphite', SOUTH, 'Six captain-style seats for comfortable group trips.'),
  c('Kia', 'Carens', 'MUV', 1400, 7, 'Manual', 'Petrol', '1.5L', 'blue', ALL, 'Practical three-row MPV with plenty of features.'),
  c('Renault', 'Triber', 'MUV', 900, 7, 'Manual', 'Petrol', '1.0L', 'orange', SOUTH, 'Budget seven-seater with modular seating.'),
  c('Toyota', 'Innova Crysta', 'MUV', 2400, 7, 'Manual', 'Diesel', '2.4L', 'white', ALL, 'The go-to people mover for outstation trips.'),
  c('Toyota', 'Innova Hycross', 'MUV', 2800, 7, 'Automatic', 'Hybrid', '2.0L hybrid', 'silver', ALL, 'Hybrid MPV with a smooth, quiet ride.'),
  c('Tata', 'Nexon EV', 'SUV', 1400, 5, 'Automatic', 'Electric', 'Electric', 'teal', METRO, 'Electric compact SUV. Quiet, quick and cheap to run.'),
  c('Tata', 'Tiago EV', 'Hatchback', 1000, 5, 'Automatic', 'Electric', 'Electric', 'blue', ['Bengaluru', 'Mumbai'], 'Electric city hatch, ideal for daily errands.'),
  c('MG', 'Windsor EV', 'MUV', 1500, 5, 'Automatic', 'Electric', 'Electric', 'sand', ['Bengaluru', 'Mumbai'], 'Electric crossover with a lounge-like rear seat.'),
];

const commercialBikes = [
  b('Honda', 'Activa 6G', 'Scooter', 400, 'Automatic', 'Petrol', '110 cc', 'graphite', ALL, 'India’s best-selling scooter. Effortless around town.'),
  b('TVS', 'Jupiter', 'Scooter', 400, 'Automatic', 'Petrol', '113 cc', 'blue', ALL, 'Comfortable family scooter with big storage.'),
  b('Suzuki', 'Access 125', 'Scooter', 450, 'Automatic', 'Petrol', '125 cc', 'white', ALL, 'Smooth 125 cc scooter with great mileage.'),
  b('TVS', 'Ntorq 125', 'Scooter', 500, 'Automatic', 'Petrol', '125 cc', 'red', SOUTH, 'Sporty scooter with lively performance.'),
  b('Honda', 'Dio', 'Scooter', 400, 'Automatic', 'Petrol', '110 cc', 'orange', ALL, 'Light, nimble scooter for quick city runs.'),
  b('Yamaha', 'Fascino 125', 'Scooter', 400, 'Automatic', 'Hybrid', '125 cc hybrid', 'teal', METRO, 'Retro-styled scooter with a mild-hybrid assist.'),
  b('Ather', '450X', 'Electric scooter', 600, 'Automatic', 'Electric', 'Electric', 'graphite', ['Bengaluru', 'Chennai'], 'Quick electric scooter with navigation on the dash.'),
  b('Ola', 'S1 Pro', 'Electric scooter', 550, 'Automatic', 'Electric', 'Electric', 'white', ALL, 'Electric scooter with long range and big boot.'),
  b('TVS', 'iQube', 'Electric scooter', 550, 'Automatic', 'Electric', 'Electric', 'silver', SOUTH, 'Practical electric scooter for daily commutes.'),
  b('Bajaj', 'Chetak', 'Electric scooter', 550, 'Automatic', 'Electric', 'Electric', 'sand', ['Bengaluru', 'Mumbai'], 'Metal-bodied electric scooter with classic looks.'),
  b('Hero', 'Splendor Plus', 'Commuter', 350, 'Manual', 'Petrol', '97 cc', 'black', ALL, 'The most fuel-efficient way to get around.'),
  b('Honda', 'Shine 125', 'Commuter', 400, 'Manual', 'Petrol', '124 cc', 'red', ALL, 'Reliable 125 cc commuter with a comfy seat.'),
  b('Bajaj', 'Pulsar 150', 'Street', 550, 'Manual', 'Petrol', '149 cc', 'blue', ALL, 'Classic sporty commuter with strong low-end pull.'),
  b('Bajaj', 'Pulsar NS200', 'Street', 750, 'Manual', 'Petrol', '199 cc', 'orange', METRO, 'Naked street bike with sharp handling.'),
  b('TVS', 'Apache RTR 160 4V', 'Street', 650, 'Manual', 'Petrol', '160 cc', 'white', ALL, 'Race-bred street bike with ride modes.'),
  b('Yamaha', 'FZ-S', 'Street', 600, 'Manual', 'Petrol', '149 cc', 'graphite', ALL, 'Muscular 150 cc street bike, comfortable in traffic.'),
  b('Yamaha', 'MT-15', 'Street', 800, 'Manual', 'Petrol', '155 cc', 'teal', SOUTH, 'Aggressive naked bike with VVA engine.'),
  b('Yamaha', 'R15 V4', 'Sport', 900, 'Manual', 'Petrol', '155 cc', 'blue', ALL, 'Fully faired supersport style in a 155 cc package.'),
  b('KTM', 'Duke 200', 'Street', 900, 'Manual', 'Petrol', '199 cc', 'orange', METRO, 'Light, punchy naked bike.'),
  b('KTM', 'Duke 390', 'Street', 1400, 'Manual', 'Petrol', '399 cc', 'orange', ['Bengaluru', 'Mumbai'], 'Big-thrill naked bike for experienced riders.'),
  b('Royal Enfield', 'Classic 350', 'Cruiser', 1100, 'Manual', 'Petrol', '349 cc', 'green', ALL, 'Timeless thumper. The weekend-ride favourite.'),
  b('Royal Enfield', 'Bullet 350', 'Cruiser', 1000, 'Manual', 'Petrol', '349 cc', 'black', ALL, 'The original Bullet, with its signature thump.'),
  b('Royal Enfield', 'Hunter 350', 'Street', 950, 'Manual', 'Petrol', '349 cc', 'red', ALL, 'Compact roadster that is easy to ride anywhere.'),
  b('Royal Enfield', 'Meteor 350', 'Cruiser', 1200, 'Manual', 'Petrol', '349 cc', 'sand', ALL, 'Relaxed highway cruiser with turn-by-turn navigation.'),
  b('Royal Enfield', 'Himalayan 450', 'Adventure', 1800, 'Manual', 'Petrol', '452 cc', 'white', ALL, 'Go-anywhere adventure bike for mountain trips.'),
  b('Bajaj', 'Dominar 400', 'Sport', 1400, 'Manual', 'Petrol', '373 cc', 'graphite', METRO, 'Sports tourer built for long-distance riding.'),
  b('Triumph', 'Speed 400', 'Street', 1500, 'Manual', 'Petrol', '398 cc', 'red', ['Bengaluru', 'Mumbai'], 'Premium modern-classic roadster.'),
  b('Harley-Davidson', 'X440', 'Cruiser', 1500, 'Manual', 'Petrol', '440 cc', 'graphite', ['Bengaluru', 'Mumbai'], 'Torquey roadster with Harley character.'),
  b('Honda', 'CB350', 'Cruiser', 1200, 'Manual', 'Petrol', '348 cc', 'blue', METRO, 'Smooth, refined retro cruiser.'),
];

module.exports = { LOCATIONS, vehicles: [...cars, ...commercialCars, ...bikes, ...commercialBikes] };
