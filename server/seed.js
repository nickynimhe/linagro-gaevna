const bcrypt = require("bcryptjs");
const { randomUUID } = require("crypto");
const { db } = require("./db");

function now() {
  return new Date().toISOString();
}

const DEMO_REMOVE = [
  "ana@correo.com",
  "carlos@facatativa.co",
  "maria@facatativa.co",
  "jorge@facatativa.co",
];

const CATALOG_PRODUCERS = [
  {
    id: "prod-coop-1",
    name: "Cooperativa El Rosal",
    email: "elrosal@linagro.co",
    password: "campo123",
    phone: "3112003344",
    vereda: "Vereda El Rosal",
    bio: "Papa, tubérculos y granos de altura en Facatativá.",
    rating: 4.9,
  },
  {
    id: "prod-coop-2",
    name: "Huerta La Esperanza",
    email: "esperanza@linagro.co",
    password: "campo123",
    phone: "3125556677",
    vereda: "Vereda La Esperanza",
    bio: "Hortalizas de hoja y raíz, cosecha diaria.",
    rating: 4.8,
  },
  {
    id: "prod-coop-3",
    name: "Frutos del Alto",
    email: "frutos@linagro.co",
    password: "campo123",
    phone: "3138889900",
    vereda: "Vereda Alto del Águila",
    bio: "Fresas, berries, hierbas y canastas campesinas.",
    rating: 4.85,
  },
];

const CATALOG_PRODUCTS = [
  // Cooperativa El Rosal — papa / tubérculos
  { producer_id: "prod-coop-1", name: "Papa pastusa", category: "Papa", price: 2800, unit: "kg", stock: 200, description: "🥔 Pastusa fresca para sopas y puré." },
  { producer_id: "prod-coop-1", name: "Papa criolla", category: "Papa", price: 4500, unit: "kg", stock: 150, description: "🥔 Criolla dorada, ideal para sudados." },
  { producer_id: "prod-coop-1", name: "Papa sabanera", category: "Papa", price: 2600, unit: "kg", stock: 180, description: "🥔 Sabanera firme para freír." },
  { producer_id: "prod-coop-1", name: "Papa única", category: "Papa", price: 3000, unit: "kg", stock: 90, description: "🥔 Única de buen tamaño." },
  { producer_id: "prod-coop-1", name: "Yuca criolla", category: "Hortalizas", price: 2200, unit: "kg", stock: 80, description: "🌿 Yuca tierna de finca." },
  { producer_id: "prod-coop-1", name: "Arracacha", category: "Hortalizas", price: 3500, unit: "kg", stock: 55, description: "🌿 Arracacha amarilla." },
  { producer_id: "prod-coop-1", name: "Cubios", category: "Hortalizas", price: 4000, unit: "kg", stock: 40, description: "🌿 Cubios frescos de clima frío." },
  { producer_id: "prod-coop-1", name: "Ibias", category: "Hortalizas", price: 3800, unit: "kg", stock: 35, description: "🌿 Ibias para cocido boyacense." },
  { producer_id: "prod-coop-1", name: "Maíz tierno", category: "Hortalizas", price: 1500, unit: "unidad", stock: 120, description: "🌽 Mazorca tierna para asar." },
  { producer_id: "prod-coop-1", name: "Maíz seco", category: "Granos", price: 3200, unit: "kg", stock: 70, description: "🌽 Maíz seco para arepas." },
  { producer_id: "prod-coop-1", name: "Habas verdes", category: "Hortalizas", price: 4500, unit: "kg", stock: 45, description: "🟢 Habas frescas en vaina." },
  { producer_id: "prod-coop-1", name: "Arveja verde", category: "Hortalizas", price: 5000, unit: "kg", stock: 50, description: "🟢 Arveja dulce de cosecha." },

  // Huerta La Esperanza — hortalizas
  { producer_id: "prod-coop-2", name: "Lechuga crespa", category: "Hortalizas", price: 2500, unit: "unidad", stock: 80, description: "🥬 Crespa cosechada en la mañana." },
  { producer_id: "prod-coop-2", name: "Lechuga romana", category: "Hortalizas", price: 2800, unit: "unidad", stock: 60, description: "🥬 Romana crujiente." },
  { producer_id: "prod-coop-2", name: "Espinaca", category: "Hortalizas", price: 3000, unit: "atado", stock: 55, description: "🥬 Espinaca tierna." },
  { producer_id: "prod-coop-2", name: "Acelga", category: "Hortalizas", price: 2200, unit: "atado", stock: 40, description: "🥬 Acelga fresca." },
  { producer_id: "prod-coop-2", name: "Zanahoria", category: "Hortalizas", price: 3200, unit: "kg", stock: 100, description: "🥕 Zanahoria dulce y firme." },
  { producer_id: "prod-coop-2", name: "Remolacha", category: "Hortalizas", price: 3000, unit: "kg", stock: 65, description: "🟣 Remolacha jugosa." },
  { producer_id: "prod-coop-2", name: "Rábano", category: "Hortalizas", price: 2000, unit: "atado", stock: 40, description: "🔴 Rábano fresco." },
  { producer_id: "prod-coop-2", name: "Brócoli", category: "Hortalizas", price: 4000, unit: "unidad", stock: 50, description: "🥦 Brócoli compacto." },
  { producer_id: "prod-coop-2", name: "Coliflor", category: "Hortalizas", price: 4200, unit: "unidad", stock: 35, description: "🤍 Coliflor blanca." },
  { producer_id: "prod-coop-2", name: "Repollo", category: "Hortalizas", price: 2800, unit: "unidad", stock: 45, description: "🥬 Repollo verde." },
  { producer_id: "prod-coop-2", name: "Cebolla larga", category: "Hortalizas", price: 3500, unit: "atado", stock: 90, description: "🧅 Cebolla larga para guisos." },
  { producer_id: "prod-coop-2", name: "Cebolla cabezona", category: "Hortalizas", price: 2800, unit: "kg", stock: 110, description: "🧅 Cabezona morada/blanca." },
  { producer_id: "prod-coop-2", name: "Ajo campesino", category: "Hortalizas", price: 12000, unit: "kg", stock: 25, description: "🧄 Ajo seco de finca." },
  { producer_id: "prod-coop-2", name: "Tomate chonto", category: "Hortalizas", price: 3500, unit: "kg", stock: 95, description: "🍅 Chonto maduro." },
  { producer_id: "prod-coop-2", name: "Tomate cherry", category: "Hortalizas", price: 8000, unit: "caja 500g", stock: 40, description: "🍅 Cherry dulce." },
  { producer_id: "prod-coop-2", name: "Pimentón", category: "Hortalizas", price: 5500, unit: "kg", stock: 40, description: "🌶️ Pimentón rojo/verde." },
  { producer_id: "prod-coop-2", name: "Pepino", category: "Hortalizas", price: 2500, unit: "kg", stock: 70, description: "🥒 Pepino fresco." },
  { producer_id: "prod-coop-2", name: "Calabacín", category: "Hortalizas", price: 3200, unit: "kg", stock: 45, description: "🟢 Calabacín tierno." },

  // Frutos del Alto — frutas, hierbas, canastas, flores
  { producer_id: "prod-coop-3", name: "Fresa", category: "Frutas", price: 8000, unit: "caja 500g", stock: 60, description: "🍓 Fresa dulce de altura." },
  { producer_id: "prod-coop-3", name: "Mora", category: "Frutas", price: 6000, unit: "libreta", stock: 70, description: "🫐 Mora para jugos." },
  { producer_id: "prod-coop-3", name: "Uchuva", category: "Frutas", price: 7000, unit: "caja 400g", stock: 45, description: "🟡 Uchuva en cáscara." },
  { producer_id: "prod-coop-3", name: "Feijoa", category: "Frutas", price: 5500, unit: "kg", stock: 40, description: "🟢 Feijoa aromática." },
  { producer_id: "prod-coop-3", name: "Curuba", category: "Frutas", price: 5000, unit: "kg", stock: 35, description: "🍌 Curuba para jugo." },
  { producer_id: "prod-coop-3", name: "Gulupa", category: "Frutas", price: 6500, unit: "kg", stock: 30, description: "🟣 Gulupa madura." },
  { producer_id: "prod-coop-3", name: "Tomate de árbol", category: "Frutas", price: 4000, unit: "kg", stock: 55, description: "🟠 Tomate de árbol." },
  { producer_id: "prod-coop-3", name: "Lulo", category: "Frutas", price: 4500, unit: "kg", stock: 50, description: "🟠 Lulo fresco." },
  { producer_id: "prod-coop-3", name: "Manzana local", category: "Frutas", price: 5000, unit: "kg", stock: 40, description: "🍎 Manzana de clima frío." },
  { producer_id: "prod-coop-3", name: "Pera", category: "Frutas", price: 5200, unit: "kg", stock: 35, description: "🍐 Pera jugosa." },
  { producer_id: "prod-coop-3", name: "Hierbabuena", category: "Hierbas", price: 1500, unit: "atado", stock: 50, description: "🌿 Hierbabuena fresca." },
  { producer_id: "prod-coop-3", name: "Cilantro", category: "Hierbas", price: 1200, unit: "atado", stock: 80, description: "🌿 Cilantro del día." },
  { producer_id: "prod-coop-3", name: "Perejil", category: "Hierbas", price: 1200, unit: "atado", stock: 45, description: "🌿 Perejil crespo." },
  { producer_id: "prod-coop-3", name: "Toronjil", category: "Hierbas", price: 1800, unit: "atado", stock: 30, description: "🌿 Toronjil para aromática." },
  { producer_id: "prod-coop-3", name: "Canasta familiar", category: "Canastas", price: 35000, unit: "canasta", stock: 25, description: "🧺 Papa, hortalizas y fruta para 3–4 personas." },
  { producer_id: "prod-coop-3", name: "Canasta premium", category: "Canastas", price: 52000, unit: "canasta", stock: 15, description: "🧺 Mix premium con fresa, hierbas y verduras." },
  { producer_id: "prod-coop-3", name: "Canasta jugos", category: "Canastas", price: 28000, unit: "canasta", stock: 20, description: "🧃 Lulo, mora, curuba y uchuva." },
  { producer_id: "prod-coop-3", name: "Ramo de flores silvestres", category: "Flores", price: 18000, unit: "ramo", stock: 20, description: "💐 Flores de temporada." },
  { producer_id: "prod-coop-3", name: "Astromelia", category: "Flores", price: 12000, unit: "ramo", stock: 25, description: "💐 Astromelia de colores." },
  { producer_id: "prod-coop-3", name: "Hortensia", category: "Flores", price: 15000, unit: "rama", stock: 15, description: "💐 Hortensia fresca." },
];

function removeOldDemoUsers() {
  const del = db.prepare("DELETE FROM users WHERE email = ?");
  let removed = 0;
  for (const email of DEMO_REMOVE) {
    const info = del.run(email);
    removed += info.changes;
  }
  if (removed) console.log(`Usuarios demo eliminados: ${removed}`);
}

function ensureAdmin() {
  const exists = db.prepare("SELECT id FROM users WHERE email = ?").get("admin@linagro.co");
  if (exists) return;
  db.prepare(
    `INSERT INTO users (id, name, email, password, role, phone, vereda, bio, avatar, rating, active, created_at)
     VALUES (?, ?, ?, ?, 'admin', ?, ?, ?, '', 5, 1, ?)`
  ).run(
    "admin-1",
    "Admin LINAGRO",
    "admin@linagro.co",
    bcrypt.hashSync("admin123", 10),
    "3225488662",
    "Facatativá",
    "Administración de la plataforma LINAGRO GAEVNA.",
    now()
  );
  console.log("Admin creado.");
}

function ensureProducers() {
  const insert = db.prepare(`
    INSERT INTO users (id, name, email, password, role, phone, vereda, bio, avatar, rating, active, created_at)
    VALUES (@id, @name, @email, @password, 'productor', @phone, @vereda, @bio, '', @rating, 1, @created_at)
  `);
  for (const p of CATALOG_PRODUCERS) {
    const exists = db.prepare("SELECT id FROM users WHERE id = ? OR email = ?").get(p.id, p.email);
    if (exists) continue;
    insert.run({
      ...p,
      password: bcrypt.hashSync(p.password, 10),
      created_at: now(),
    });
    console.log(`Productor creado: ${p.name}`);
  }
}

function ensureProducts() {
  const count = db.prepare("SELECT COUNT(*) AS n FROM products").get().n;
  if (count >= CATALOG_PRODUCTS.length) {
    assignNanaImages();
    return;
  }

  const insert = db.prepare(`
    INSERT INTO products (id, producer_id, name, category, price, unit, stock, description, image, active, created_at)
    VALUES (@id, @producer_id, @name, @category, @price, @unit, @stock, @description, '', 1, @created_at)
  `);
  const existsName = db.prepare(
    "SELECT id FROM products WHERE producer_id = ? AND name = ?"
  );

  let added = 0;
  for (const p of CATALOG_PRODUCTS) {
    if (existsName.get(p.producer_id, p.name)) continue;
    const producer = db.prepare("SELECT id FROM users WHERE id = ?").get(p.producer_id);
    if (!producer) continue;
    insert.run({ ...p, id: randomUUID(), created_at: now() });
    added++;
  }
  if (added) console.log(`Productos agregados al catálogo: ${added}`);
  assignNanaImages();
}

/** Fotos de la carpeta public/nana */
const NANA_IMAGE_MAP = {
  "Cebolla larga": "cebolla-larga-nebuka-ipc-01.jpg",
  "Calabacín": "calabacin-k9TD--1248x698@abc.jpg",
  "Astromelia": "astromelia-caracteristicas-cuidados-significado.webp",
  "Hortensia": "plantas-de-hortensia-de-flores-azules.webp",
  "Gulupa": "Fruta_gulupa.jpg",
  "Feijoa": "frutos-de-feijoa.jpg",
  "Uchuva": "goldenberries-in-tray-copy-1-1024x768-1.jpg",
  "Ajo campesino": "growing-garlic.png.webp",
  "Remolacha": "w700_remolacha.jpg",
  "Tomate chonto": "TOMATE-CHONTO-UNIDAD-639051_b.webp",
  "Toronjil": "toronjil-uso-cosmetico-la-saponaria.jpg",
  "Perejil": "Usos-valor-nutricional-y-beneficios-para-la-salud-del-perejil.jpg",
  "Lulo": "lulo.webp",
  "Tomate de árbol": "Tamarillo2-570c09353df78c7d9ef911d3.jpg",
  "Cubios": "propiedades-y-beneficios-de-los-cubios-847686.jpg",
  "Pera": "El-origen-de-la-pera.png",
  "Papa pastusa": "images (1).jpg",
  "Papa criolla": "images (2).jpg",
  "Papa sabanera": "images (3).jpg",
  "Papa única": "images (4).jpg",
  "Yuca criolla": "images (5).jpg",
  "Arracacha": "images (6).jpg",
  "Ibias": "images (7).jpg",
  "Maíz tierno": "images (8).jpg",
  "Maíz seco": "images (9).jpg",
  "Habas verdes": "images (10).jpg",
  "Arveja verde": "images (11).jpg",
  "Lechuga crespa": "images (12).jpg",
  "Lechuga romana": "images (13).jpg",
  "Espinaca": "images (14).jpg",
  "Acelga": "images (15).jpg",
  "Zanahoria": "images (16).jpg",
  "Rábano": "images (17).jpg",
  "Brócoli": "images (18).jpg",
  "Coliflor": "images (19).jpg",
  "Repollo": "images (20).jpg",
  "Cebolla cabezona": "images (21).jpg",
  "Tomate cherry": "images (22).jpg",
  "Pimentón": "images (23).jpg",
  "Pepino": "images (24).jpg",
  "Fresa": "3-5.jpg",
  "Mora": "450_1000.jpg",
  "Curuba": "840_560.jpg",
  "Manzana local": "images.jpg",
  "Hierbabuena": "istockphoto-2279995803-612x612.jpg",
  "Cilantro": "580953164_185057519_1024x576.webp",
  "Canasta familiar": "148645_a8f66feb-a550-4553-9d48-b28db3e8f5f1.webp",
  "Canasta premium": "ChCdNddKPWwWEbA4rj2XcHi5uIM.avif",
  "Canasta jugos": "933fe390-4202-466e-951d-4d6342f496eb.c6e573ac7508809dc9b88f7506f2ef7c.avif",
  "Ramo de flores silvestres": "images (1).jpg",
};

function assignNanaImages() {
  const update = db.prepare("UPDATE products SET image = ? WHERE name = ?");
  let n = 0;
  for (const [name, file] of Object.entries(NANA_IMAGE_MAP)) {
    const info = update.run(`/nana/${file}`, name);
    n += info.changes;
  }
  // Rellenar productos sin foto con sobrantes
  const used = new Set(Object.values(NANA_IMAGE_MAP));
  const fs = require("fs");
  const path = require("path");
  const nanaDir = path.join(__dirname, "..", "public", "nana");
  let pool = [];
  if (fs.existsSync(nanaDir)) {
    pool = fs.readdirSync(nanaDir).filter((f) => !used.has(f) && /\.(jpe?g|png|webp|avif)$/i.test(f));
  }
  const missing = db.prepare("SELECT id, name FROM products WHERE image IS NULL OR image = ''").all();
  const byId = db.prepare("UPDATE products SET image = ? WHERE id = ?");
  missing.forEach((row, i) => {
    if (!pool.length) return;
    const file = pool[i % pool.length];
    byId.run(`/nana/${file}`, row.id);
    n++;
  });
  if (n) console.log(`Imágenes Nana asignadas: ${n}`);
}

function seed() {
  removeOldDemoUsers();
  ensureAdmin();
  ensureProducers();
  ensureProducts();
}

if (require.main === module) {
  seed();
  console.log("Catálogo listo.");
}

module.exports = { seed, CATALOG_PRODUCERS, CATALOG_PRODUCTS };
