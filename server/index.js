const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const bcrypt = require("bcryptjs");
const { randomUUID } = require("crypto");
const { db, productsDir, avatarsDir } = require("./db");
const { seed } = require("./seed");

seed();

const app = express();
const PORT = process.env.PORT || 3847;

app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use("/uploads", express.static(path.join(__dirname, "..", "uploads")));
app.use("/assets", express.static(path.join(__dirname, "..", "assets")));
app.use(express.static(path.join(__dirname, "..", "public")));

function now() {
  return new Date().toISOString();
}

function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    phone: row.phone,
    vereda: row.vereda,
    bio: row.bio,
    avatar: row.avatar ? `/uploads/avatars/${row.avatar}` : "",
    rating: row.rating,
    active: !!row.active,
    created_at: row.created_at,
  };
}

function productImageUrl(image) {
  if (!image) return "";
  if (image.startsWith("http") || image.startsWith("/")) return image;
  return `/uploads/products/${image}`;
}

function mapProduct(row) {
  return {
    id: row.id,
    producer_id: row.producer_id,
    producer_name: row.producer_name,
    producer_vereda: row.producer_vereda,
    name: row.name,
    category: row.category,
    price: row.price,
    unit: row.unit,
    stock: row.stock,
    description: row.description,
    image: productImageUrl(row.image),
    active: !!row.active,
    created_at: row.created_at,
  };
}

function getUserByToken(token) {
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?`
    )
    .get(token);
  return row || null;
}

function auth(requiredRoles = null) {
  return (req, res, next) => {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    const user = getUserByToken(token);
    if (!user || !user.active) {
      return res.status(401).json({ error: "No autenticado" });
    }
    if (requiredRoles && !requiredRoles.includes(user.role)) {
      return res.status(403).json({ error: "Sin permiso" });
    }
    req.user = user;
    req.token = token;
    next();
  };
}

function optionalAuth(req, _res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  req.user = getUserByToken(token);
  next();
}

const productUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, productsDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || ".jpg";
      cb(null, `${randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      return cb(new Error("Solo imágenes"));
    }
    cb(null, true);
  },
});

const avatarUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, avatarsDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || ".jpg";
      cb(null, `${randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) return cb(new Error("Solo imágenes"));
    cb(null, true);
  },
});

/* ---------- Auth ---------- */
app.post("/api/auth/register", (req, res) => {
  const { name, email, password, role, phone, vereda } = req.body || {};
  if (!name || !email || !password) {
    return res.status(400).json({ error: "Datos incompletos" });
  }
  if (!["comprador", "productor"].includes(role)) {
    return res.status(400).json({ error: "Rol inválido" });
  }
  const exists = db.prepare("SELECT id FROM users WHERE email = ?").get(String(email).toLowerCase());
  if (exists) return res.status(409).json({ error: "El correo ya está registrado" });

  const id = randomUUID();
  db.prepare(
    `INSERT INTO users (id, name, email, password, role, phone, vereda, bio, avatar, rating, active, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', 5, 1, ?)`
  ).run(
    id,
    name.trim(),
    String(email).toLowerCase().trim(),
    bcrypt.hashSync(password, 10),
    role,
    phone || "",
    vereda || "Facatativá",
    role === "productor" ? "Productor local de Facatativá." : "Comprador LINAGRO.",
    now()
  );

  const token = randomUUID();
  db.prepare("INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)").run(token, id, now());
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
  res.json({ token, user: publicUser(user) });
});

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body || {};
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(String(email || "").toLowerCase().trim());
  if (!user || !user.active || !bcrypt.compareSync(password || "", user.password)) {
    return res.status(401).json({ error: "Correo o contraseña incorrectos" });
  }
  const token = randomUUID();
  db.prepare("INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)").run(token, user.id, now());
  res.json({ token, user: publicUser(user) });
});

app.post("/api/auth/logout", auth(), (req, res) => {
  db.prepare("DELETE FROM sessions WHERE token = ?").run(req.token);
  res.json({ ok: true });
});

app.get("/api/auth/me", auth(), (req, res) => {
  res.json({ user: publicUser(req.user) });
});

/* ---------- Products ---------- */
app.get("/api/products", optionalAuth, (req, res) => {
  const { q, category, producer_id } = req.query;
  let sql = `
    SELECT p.*, u.name AS producer_name, u.vereda AS producer_vereda
    FROM products p
    JOIN users u ON u.id = p.producer_id
    WHERE p.active = 1 AND u.active = 1
  `;
  const params = [];
  if (category && category !== "Todos") {
    sql += " AND p.category = ?";
    params.push(category);
  }
  if (producer_id) {
    sql += " AND p.producer_id = ?";
    params.push(producer_id);
  }
  if (q) {
    sql += " AND (p.name LIKE ? OR p.description LIKE ? OR p.category LIKE ?)";
    const like = `%${q}%`;
    params.push(like, like, like);
  }
  sql += " ORDER BY p.created_at DESC";
  const rows = db.prepare(sql).all(...params).map(mapProduct);

  let favorites = new Set();
  if (req.user) {
    favorites = new Set(
      db.prepare("SELECT product_id FROM favorites WHERE user_id = ?").all(req.user.id).map((r) => r.product_id)
    );
  }
  res.json({
    products: rows.map((p) => ({ ...p, favorite: favorites.has(p.id) })),
  });
});

app.get("/api/products/:id", optionalAuth, (req, res) => {
  const row = db
    .prepare(
      `SELECT p.*, u.name AS producer_name, u.vereda AS producer_vereda
       FROM products p JOIN users u ON u.id = p.producer_id WHERE p.id = ?`
    )
    .get(req.params.id);
  if (!row) return res.status(404).json({ error: "No encontrado" });
  let favorite = false;
  if (req.user) {
    favorite = !!db
      .prepare("SELECT 1 FROM favorites WHERE user_id = ? AND product_id = ?")
      .get(req.user.id, row.id);
  }
  res.json({ product: { ...mapProduct(row), favorite } });
});

app.post("/api/products", auth(["productor", "admin"]), productUpload.single("image"), (req, res) => {
  try {
    const { name, category, price, unit, stock, description, producer_id } = req.body;
    if (!name || !category || price == null) {
      return res.status(400).json({ error: "Faltan campos" });
    }
    const producerId =
      req.user.role === "admin" && producer_id ? producer_id : req.user.id;
    const id = randomUUID();
    const image = req.file ? req.file.filename : "";
    db.prepare(
      `INSERT INTO products (id, producer_id, name, category, price, unit, stock, description, image, active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
    ).run(
      id,
      producerId,
      name.trim(),
      category,
      Number(price),
      unit || "kg",
      Number(stock || 0),
      description || "",
      image,
      now()
    );
    const row = db
      .prepare(
        `SELECT p.*, u.name AS producer_name, u.vereda AS producer_vereda
         FROM products p JOIN users u ON u.id = p.producer_id WHERE p.id = ?`
      )
      .get(id);
    res.status(201).json({ product: mapProduct(row) });
  } catch (err) {
    res.status(400).json({ error: err.message || "Error al crear" });
  }
});

app.put("/api/products/:id", auth(["productor", "admin"]), productUpload.single("image"), (req, res) => {
  const existing = db.prepare("SELECT * FROM products WHERE id = ?").get(req.params.id);
  if (!existing) return res.status(404).json({ error: "No encontrado" });
  if (req.user.role === "productor" && existing.producer_id !== req.user.id) {
    return res.status(403).json({ error: "Sin permiso" });
  }

  const { name, category, price, unit, stock, description, active, producer_id } = req.body;
  let image = existing.image;
  if (req.file) {
    if (existing.image) {
      const old = path.join(productsDir, existing.image);
      if (fs.existsSync(old)) fs.unlinkSync(old);
    }
    image = req.file.filename;
  }

  let producerId = existing.producer_id;
  if (req.user.role === "admin" && producer_id) {
    const prod = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'productor'").get(producer_id);
    if (prod) producerId = producer_id;
  }

  db.prepare(
    `UPDATE products SET name=?, category=?, price=?, unit=?, stock=?, description=?, image=?, active=?, producer_id=?
     WHERE id=?`
  ).run(
    name ?? existing.name,
    category ?? existing.category,
    price != null ? Number(price) : existing.price,
    unit ?? existing.unit,
    stock != null ? Number(stock) : existing.stock,
    description ?? existing.description,
    image,
    active != null ? Number(active) : existing.active,
    producerId,
    existing.id
  );

  const row = db
    .prepare(
      `SELECT p.*, u.name AS producer_name, u.vereda AS producer_vereda
       FROM products p JOIN users u ON u.id = p.producer_id WHERE p.id = ?`
    )
    .get(existing.id);
  res.json({ product: mapProduct(row) });
});

app.delete("/api/products/:id", auth(["productor", "admin"]), (req, res) => {
  const existing = db.prepare("SELECT * FROM products WHERE id = ?").get(req.params.id);
  if (!existing) return res.status(404).json({ error: "No encontrado" });
  if (req.user.role === "productor" && existing.producer_id !== req.user.id) {
    return res.status(403).json({ error: "Sin permiso" });
  }
  db.prepare("DELETE FROM products WHERE id = ?").run(existing.id);
  if (existing.image) {
    const file = path.join(productsDir, existing.image);
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
  res.json({ ok: true });
});

/* ---------- Producers ---------- */
app.get("/api/producers", (_req, res) => {
  const rows = db
    .prepare(`SELECT * FROM users WHERE role = 'productor' AND active = 1 ORDER BY name`)
    .all()
    .map(publicUser)
    .map((u) => {
      const count = db
        .prepare("SELECT COUNT(*) AS n FROM products WHERE producer_id = ? AND active = 1")
        .get(u.id).n;
      return { ...u, product_count: count };
    });
  res.json({ producers: rows });
});

app.get("/api/producers/:id", (req, res) => {
  const user = db
    .prepare(`SELECT * FROM users WHERE id = ? AND role = 'productor'`)
    .get(req.params.id);
  if (!user || !user.active) return res.status(404).json({ error: "No encontrado" });
  const products = db
    .prepare(
      `SELECT p.*, u.name AS producer_name, u.vereda AS producer_vereda
       FROM products p JOIN users u ON u.id = p.producer_id
       WHERE p.producer_id = ? AND p.active = 1`
    )
    .all(user.id)
    .map(mapProduct);
  res.json({ producer: publicUser(user), products });
});

/* ---------- Profile ---------- */
app.put("/api/profile", auth(), avatarUpload.single("avatar"), (req, res) => {
  const { name, phone, vereda, bio } = req.body;
  let avatar = req.user.avatar;
  if (req.file) {
    if (req.user.avatar) {
      const old = path.join(avatarsDir, req.user.avatar);
      if (fs.existsSync(old)) fs.unlinkSync(old);
    }
    avatar = req.file.filename;
  }
  db.prepare(
    `UPDATE users SET name=?, phone=?, vereda=?, bio=?, avatar=? WHERE id=?`
  ).run(
    name ?? req.user.name,
    phone ?? req.user.phone,
    vereda ?? req.user.vereda,
    bio ?? req.user.bio,
    avatar,
    req.user.id
  );
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
  res.json({ user: publicUser(user) });
});

/* ---------- Favorites ---------- */
app.get("/api/favorites", auth(["comprador"]), (req, res) => {
  const products = db
    .prepare(
      `SELECT p.*, u.name AS producer_name, u.vereda AS producer_vereda
       FROM favorites f
       JOIN products p ON p.id = f.product_id
       JOIN users u ON u.id = p.producer_id
       WHERE f.user_id = ?`
    )
    .all(req.user.id)
    .map((r) => ({ ...mapProduct(r), favorite: true }));
  res.json({ products });
});

app.post("/api/favorites/:productId", auth(["comprador"]), (req, res) => {
  const product = db.prepare("SELECT id FROM products WHERE id = ?").get(req.params.productId);
  if (!product) return res.status(404).json({ error: "Producto no encontrado" });
  const exists = db
    .prepare("SELECT 1 FROM favorites WHERE user_id = ? AND product_id = ?")
    .get(req.user.id, product.id);
  if (exists) {
    db.prepare("DELETE FROM favorites WHERE user_id = ? AND product_id = ?").run(req.user.id, product.id);
    return res.json({ favorite: false });
  }
  db.prepare("INSERT INTO favorites (user_id, product_id) VALUES (?, ?)").run(req.user.id, product.id);
  res.json({ favorite: true });
});

/* ---------- Orders & Shipments ---------- */
const SHIPMENT_FLOW = {
  pendiente: ["aceptado", "rechazado"],
  aceptado: ["en_camino", "cancelado"],
  en_camino: ["entregado"],
  entregado: [],
  rechazado: [],
  cancelado: [],
};

function mapShipment(row) {
  if (!row) return null;
  return {
    ...row,
    producer_name: row.producer_name,
    producer_phone: row.producer_phone,
    producer_vereda: row.producer_vereda,
    buyer_name: row.buyer_name,
    buyer_phone: row.buyer_phone,
    payment: row.payment,
    items: db
      .prepare("SELECT * FROM order_items WHERE shipment_id = ?")
      .all(row.id),
  };
}

function syncOrderStatus(orderId) {
  const shipments = db.prepare("SELECT status FROM shipments WHERE order_id = ?").all(orderId);
  if (!shipments.length) return;
  const statuses = shipments.map((s) => s.status);
  let status = "pendiente";
  if (statuses.every((s) => s === "entregado")) status = "entregado";
  else if (statuses.every((s) => s === "rechazado" || s === "cancelado")) status = "cancelado";
  else if (statuses.some((s) => s === "en_camino")) status = "en_camino";
  else if (statuses.some((s) => s === "aceptado" || s === "en_camino" || s === "entregado")) status = "aceptado";
  else if (statuses.some((s) => s === "pendiente")) status = "pendiente";
  db.prepare("UPDATE orders SET status = ? WHERE id = ?").run(status, orderId);
}

function getOrder(id) {
  const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(id);
  if (!order) return null;
  const items = db.prepare("SELECT * FROM order_items WHERE order_id = ?").all(id);
  const shipments = db
    .prepare(
      `SELECT s.*, u.name AS producer_name, u.phone AS producer_phone, u.vereda AS producer_vereda
       FROM shipments s
       JOIN users u ON u.id = s.producer_id
       WHERE s.order_id = ?
       ORDER BY s.created_at ASC`
    )
    .all(id)
    .map((s) => ({
      ...s,
      items: db.prepare("SELECT * FROM order_items WHERE shipment_id = ?").all(s.id),
    }));
  const buyer = db.prepare("SELECT name, phone, email FROM users WHERE id = ?").get(order.user_id);
  return { ...order, items, shipments, buyer };
}

function getShipment(id) {
  const row = db
    .prepare(
      `SELECT s.*,
        p.name AS producer_name, p.phone AS producer_phone, p.vereda AS producer_vereda,
        b.name AS buyer_name, b.phone AS buyer_phone,
        o.payment, o.user_id
       FROM shipments s
       JOIN users p ON p.id = s.producer_id
       JOIN orders o ON o.id = s.order_id
       JOIN users b ON b.id = o.user_id
       WHERE s.id = ?`
    )
    .get(id);
  return mapShipment(row);
}

app.post("/api/orders", auth(["comprador"]), (req, res) => {
  const { items, payment, address, phone, notes } = req.body || {};
  if (!Array.isArray(items) || !items.length) {
    return res.status(400).json({ error: "Carrito vacío" });
  }
  if (!String(address || "").trim()) {
    return res.status(400).json({ error: "Indica la dirección de entrega" });
  }

  const orderId = randomUUID();
  const lines = [];
  let total = 0;

  for (const item of items) {
    const product = db.prepare("SELECT * FROM products WHERE id = ? AND active = 1").get(item.product_id);
    if (!product || product.stock < item.qty) {
      return res.status(400).json({ error: `Stock insuficiente: ${product?.name || "producto"}` });
    }
    lines.push({ product, qty: Number(item.qty) });
    total += product.price * Number(item.qty);
  }

  const byProducer = new Map();
  for (const line of lines) {
    const list = byProducer.get(line.product.producer_id) || [];
    list.push(line);
    byProducer.set(line.product.producer_id, list);
  }

  const deliveryAddress = String(address).trim();
  const deliveryPhone = String(phone || req.user.phone || "").trim();
  const deliveryNotes = String(notes || "").trim();

  try {
    db.exec("BEGIN");
    db.prepare(
      `INSERT INTO orders (id, user_id, total, payment, status, address, phone, notes, created_at)
       VALUES (?, ?, ?, ?, 'pendiente', ?, ?, ?, ?)`
    ).run(
      orderId,
      req.user.id,
      total,
      payment || "Nequi/Daviplata",
      deliveryAddress,
      deliveryPhone,
      deliveryNotes,
      now()
    );

    const insertShipment = db.prepare(
      `INSERT INTO shipments (id, order_id, producer_id, status, address, phone, notes, created_at)
       VALUES (?, ?, ?, 'pendiente', ?, ?, ?, ?)`
    );
    const insertItem = db.prepare(
      `INSERT INTO order_items (id, order_id, product_id, producer_id, name, qty, price, shipment_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const updateStock = db.prepare(`UPDATE products SET stock = stock - ? WHERE id = ?`);

    for (const [producerId, producerLines] of byProducer.entries()) {
      const shipmentId = randomUUID();
      insertShipment.run(
        shipmentId,
        orderId,
        producerId,
        deliveryAddress,
        deliveryPhone,
        deliveryNotes,
        now()
      );
      for (const line of producerLines) {
        insertItem.run(
          randomUUID(),
          orderId,
          line.product.id,
          line.product.producer_id,
          line.product.name,
          line.qty,
          line.product.price,
          shipmentId
        );
        updateStock.run(line.qty, line.product.id);
      }
    }
    db.exec("COMMIT");
  } catch (err) {
    try { db.exec("ROLLBACK"); } catch (_) {}
    return res.status(400).json({ error: err.message || "No se pudo crear el pedido" });
  }

  res.status(201).json({ order: getOrder(orderId) });
});

app.get("/api/orders/mine", auth(["comprador"]), (req, res) => {
  const orders = db
    .prepare("SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC")
    .all(req.user.id)
    .map((o) => getOrder(o.id));
  res.json({ orders });
});

app.get("/api/orders/sales", auth(["productor"]), (req, res) => {
  const items = db
    .prepare(
      `SELECT oi.*, o.created_at, s.status, o.payment, o.user_id, u.name AS buyer_name, s.id AS shipment_id
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN users u ON u.id = o.user_id
       LEFT JOIN shipments s ON s.id = oi.shipment_id
       WHERE oi.producer_id = ?
       ORDER BY o.created_at DESC`
    )
    .all(req.user.id);
  res.json({ sales: items });
});

app.get("/api/orders/:id", auth(["comprador", "admin"]), (req, res) => {
  const order = getOrder(req.params.id);
  if (!order) return res.status(404).json({ error: "Pedido no encontrado" });
  if (req.user.role === "comprador" && order.user_id !== req.user.id) {
    return res.status(403).json({ error: "Sin permiso" });
  }
  res.json({ order });
});

app.get("/api/shipments/mine", auth(["productor"]), (req, res) => {
  const shipments = db
    .prepare(
      `SELECT s.*,
        b.name AS buyer_name, b.phone AS buyer_phone,
        o.payment, o.created_at AS order_created_at
       FROM shipments s
       JOIN orders o ON o.id = s.order_id
       JOIN users b ON b.id = o.user_id
       WHERE s.producer_id = ?
       ORDER BY
         CASE s.status
           WHEN 'pendiente' THEN 0
           WHEN 'aceptado' THEN 1
           WHEN 'en_camino' THEN 2
           ELSE 3
         END,
         s.created_at DESC`
    )
    .all(req.user.id)
    .map((s) => ({
      ...s,
      items: db.prepare("SELECT * FROM order_items WHERE shipment_id = ?").all(s.id),
      total: db
        .prepare("SELECT COALESCE(SUM(price * qty),0) AS n FROM order_items WHERE shipment_id = ?")
        .get(s.id).n,
    }));
  res.json({ shipments });
});

app.get("/api/shipments/:id", auth(), (req, res) => {
  const shipment = getShipment(req.params.id);
  if (!shipment) return res.status(404).json({ error: "Envío no encontrado" });
  const canSee =
    req.user.role === "admin" ||
    req.user.id === shipment.producer_id ||
    req.user.id === shipment.user_id;
  if (!canSee) return res.status(403).json({ error: "Sin permiso" });
  res.json({ shipment });
});

app.patch("/api/shipments/:id", auth(["productor", "admin"]), (req, res) => {
  const shipment = db.prepare("SELECT * FROM shipments WHERE id = ?").get(req.params.id);
  if (!shipment) return res.status(404).json({ error: "Envío no encontrado" });
  if (req.user.role === "productor" && shipment.producer_id !== req.user.id) {
    return res.status(403).json({ error: "Sin permiso" });
  }

  const { status, reject_reason } = req.body || {};
  const allowed = SHIPMENT_FLOW[shipment.status] || [];
  if (!allowed.includes(status) && req.user.role !== "admin") {
    return res.status(400).json({
      error: `No puedes pasar de "${shipment.status}" a "${status}"`,
    });
  }
  if (req.user.role === "admin") {
    const all = ["pendiente", "aceptado", "en_camino", "entregado", "rechazado", "cancelado"];
    if (!all.includes(status)) return res.status(400).json({ error: "Estado inválido" });
  }

  const stamp = now();
  const fields = { status, reject_reason: reject_reason || shipment.reject_reason || "" };
  if (status === "aceptado") fields.accepted_at = stamp;
  if (status === "en_camino") fields.shipped_at = stamp;
  if (status === "entregado") fields.delivered_at = stamp;
  if (status === "rechazado" && !String(reject_reason || "").trim()) {
    return res.status(400).json({ error: "Indica el motivo del rechazo" });
  }

  // Restore stock if rejected/cancelled from pending/accepted
  if ((status === "rechazado" || status === "cancelado") && ["pendiente", "aceptado"].includes(shipment.status)) {
    const items = db.prepare("SELECT product_id, qty FROM order_items WHERE shipment_id = ?").all(shipment.id);
    const restock = db.prepare("UPDATE products SET stock = stock + ? WHERE id = ?");
    for (const item of items) {
      if (item.product_id) restock.run(item.qty, item.product_id);
    }
  }

  db.prepare(
    `UPDATE shipments
     SET status = ?, reject_reason = ?,
         accepted_at = COALESCE(?, accepted_at),
         shipped_at = COALESCE(?, shipped_at),
         delivered_at = COALESCE(?, delivered_at)
     WHERE id = ?`
  ).run(
    fields.status,
    fields.reject_reason,
    fields.accepted_at || null,
    fields.shipped_at || null,
    fields.delivered_at || null,
    shipment.id
  );

  syncOrderStatus(shipment.order_id);
  res.json({ shipment: getShipment(shipment.id) });
});

/* ---------- Messages ---------- */
app.get("/api/messages/:userId", auth(), (req, res) => {
  const messages = db
    .prepare(
      `SELECT * FROM messages
       WHERE (from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?)
       ORDER BY created_at ASC`
    )
    .all(req.user.id, req.params.userId, req.params.userId, req.user.id);
  res.json({ messages });
});

app.post("/api/messages", auth(), (req, res) => {
  const { to_id, text } = req.body || {};
  if (!to_id || !String(text || "").trim()) {
    return res.status(400).json({ error: "Mensaje vacío" });
  }
  const id = randomUUID();
  db.prepare(
    `INSERT INTO messages (id, from_id, to_id, text, created_at) VALUES (?, ?, ?, ?, ?)`
  ).run(id, req.user.id, to_id, String(text).trim(), now());
  const message = db.prepare("SELECT * FROM messages WHERE id = ?").get(id);
  res.status(201).json({ message });
});

app.get("/api/messages", auth(), (req, res) => {
  const rows = db
    .prepare(
      `SELECT m.*, 
        CASE WHEN m.from_id = ? THEN m.to_id ELSE m.from_id END AS other_id
       FROM messages m
       WHERE m.from_id = ? OR m.to_id = ?
       ORDER BY m.created_at DESC`
    )
    .all(req.user.id, req.user.id, req.user.id);

  const seen = new Set();
  const threads = [];
  for (const m of rows) {
    if (seen.has(m.other_id)) continue;
    seen.add(m.other_id);
    const other = db.prepare("SELECT * FROM users WHERE id = ?").get(m.other_id);
    threads.push({
      other: publicUser(other),
      last: { text: m.text, created_at: m.created_at, from_id: m.from_id },
    });
  }
  res.json({ threads });
});

/* ---------- Admin ---------- */
app.get("/api/admin/stats", auth(["admin"]), (_req, res) => {
  const users = db.prepare("SELECT COUNT(*) AS n FROM users").get().n;
  const producers = db.prepare("SELECT COUNT(*) AS n FROM users WHERE role='productor'").get().n;
  const buyers = db.prepare("SELECT COUNT(*) AS n FROM users WHERE role='comprador'").get().n;
  const products = db.prepare("SELECT COUNT(*) AS n FROM products").get().n;
  const orders = db.prepare("SELECT COUNT(*) AS n FROM orders").get().n;
  const revenue = db.prepare("SELECT COALESCE(SUM(total),0) AS n FROM orders").get().n;
  const pendingShipments = db.prepare("SELECT COUNT(*) AS n FROM shipments WHERE status='pendiente'").get().n;
  const onRoute = db.prepare("SELECT COUNT(*) AS n FROM shipments WHERE status='en_camino'").get().n;
  res.json({ users, producers, buyers, products, orders, revenue, pendingShipments, onRoute });
});

app.get("/api/admin/users", auth(["admin"]), (_req, res) => {
  const users = db
    .prepare("SELECT * FROM users ORDER BY created_at DESC")
    .all()
    .map(publicUser);
  res.json({ users });
});

app.patch("/api/admin/users/:id", auth(["admin"]), (req, res) => {
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.params.id);
  if (!user) return res.status(404).json({ error: "No encontrado" });
  if (user.id === req.user.id) return res.status(400).json({ error: "No puedes desactivarte a ti mismo" });

  const { active, role } = req.body || {};
  if (role && !["comprador", "productor", "admin"].includes(role)) {
    return res.status(400).json({ error: "Rol inválido" });
  }
  db.prepare(`UPDATE users SET active = COALESCE(?, active), role = COALESCE(?, role) WHERE id = ?`).run(
    active != null ? Number(active) : null,
    role || null,
    user.id
  );
  if (active === 0 || active === false) {
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(user.id);
  }
  res.json({ user: publicUser(db.prepare("SELECT * FROM users WHERE id = ?").get(user.id)) });
});

app.delete("/api/admin/users/:id", auth(["admin"]), (req, res) => {
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.params.id);
  if (!user) return res.status(404).json({ error: "No encontrado" });
  if (user.id === req.user.id) return res.status(400).json({ error: "No puedes eliminarte a ti mismo" });
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(user.id);
  db.prepare("DELETE FROM users WHERE id = ?").run(user.id);
  res.json({ ok: true });
});

app.get("/api/admin/producers", auth(["admin"]), (_req, res) => {
  const producers = db
    .prepare(`SELECT * FROM users WHERE role = 'productor' ORDER BY name`)
    .all()
    .map(publicUser);
  res.json({ producers });
});

app.get("/api/admin/products", auth(["admin"]), (_req, res) => {
  const products = db
    .prepare(
      `SELECT p.*, u.name AS producer_name, u.vereda AS producer_vereda
       FROM products p JOIN users u ON u.id = p.producer_id
       ORDER BY p.created_at DESC`
    )
    .all()
    .map(mapProduct);
  res.json({ products });
});

app.get("/api/admin/orders", auth(["admin"]), (_req, res) => {
  const orders = db
    .prepare(
      `SELECT o.*, u.name AS buyer_name
       FROM orders o JOIN users u ON u.id = o.user_id
       ORDER BY o.created_at DESC`
    )
    .all()
    .map((o) => getOrder(o.id));
  res.json({ orders });
});

app.get("/api/admin/shipments", auth(["admin"]), (_req, res) => {
  const shipments = db
    .prepare(
      `SELECT s.*,
        p.name AS producer_name,
        b.name AS buyer_name,
        o.payment
       FROM shipments s
       JOIN users p ON p.id = s.producer_id
       JOIN orders o ON o.id = s.order_id
       JOIN users b ON b.id = o.user_id
       ORDER BY s.created_at DESC`
    )
    .all()
    .map((s) => ({
      ...s,
      items: db.prepare("SELECT * FROM order_items WHERE shipment_id = ?").all(s.id),
    }));
  res.json({ shipments });
});

app.patch("/api/admin/orders/:id", auth(["admin"]), (req, res) => {
  const { status } = req.body || {};
  const allowed = ["pendiente", "aceptado", "en_camino", "entregado", "cancelado"];
  if (!allowed.includes(status)) return res.status(400).json({ error: "Estado inválido" });
  db.prepare("UPDATE orders SET status = ? WHERE id = ?").run(status, req.params.id);
  res.json({ order: getOrder(req.params.id) });
});

app.patch("/api/admin/shipments/:id", auth(["admin"]), (req, res) => {
  const { status } = req.body || {};
  const all = ["pendiente", "aceptado", "en_camino", "entregado", "rechazado", "cancelado"];
  if (!all.includes(status)) return res.status(400).json({ error: "Estado inválido" });
  const shipment = db.prepare("SELECT * FROM shipments WHERE id = ?").get(req.params.id);
  if (!shipment) return res.status(404).json({ error: "No encontrado" });
  const stamp = now();
  db.prepare(
    `UPDATE shipments SET status = ?,
      accepted_at = CASE WHEN ? = 'aceptado' THEN COALESCE(accepted_at, ?) ELSE accepted_at END,
      shipped_at = CASE WHEN ? = 'en_camino' THEN COALESCE(shipped_at, ?) ELSE shipped_at END,
      delivered_at = CASE WHEN ? = 'entregado' THEN COALESCE(delivered_at, ?) ELSE delivered_at END
     WHERE id = ?`
  ).run(status, status, stamp, status, stamp, status, stamp, shipment.id);
  syncOrderStatus(shipment.order_id);
  res.json({ shipment: getShipment(shipment.id) });
});

/* ---------- SPA fallbacks ---------- */
app.get(["/login", "/registro"], (_req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "login.html"));
});
app.get("/comprador/*splat", (_req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "comprador.html"));
});
app.get("/comprador", (_req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "comprador.html"));
});
app.get("/productor/*splat", (_req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "productor.html"));
});
app.get("/productor", (_req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "productor.html"));
});
app.get("/admin/*splat", (_req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "admin.html"));
});
app.get("/admin", (_req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "admin.html"));
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(400).json({ error: err.message || "Error" });
});

app.listen(PORT, () => {
  console.log(`LINAGRO GAEVNA en http://localhost:${PORT}`);
});
