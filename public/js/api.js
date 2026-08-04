/* Shared API + session helpers */
const API = "";

const Session = {
  get token() {
    return localStorage.getItem("linagro_token");
  },
  get user() {
    try {
      return JSON.parse(localStorage.getItem("linagro_user") || "null");
    } catch {
      return null;
    }
  },
  set(token, user) {
    localStorage.setItem("linagro_token", token);
    localStorage.setItem("linagro_user", JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem("linagro_token");
    localStorage.removeItem("linagro_user");
  },
  panelFor(role) {
    if (role === "admin") return "/admin";
    if (role === "productor") return "/productor";
    return "/comprador";
  },
};

async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (!(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }
  if (Session.token) headers.Authorization = `Bearer ${Session.token}`;

  const res = await fetch(API + path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || "Error de servidor");
    err.status = res.status;
    throw err;
  }
  return data;
}

function formatCOP(n) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(n || 0);
}

function toast(msg, type = "ok") {
  let el = document.getElementById("toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast";
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.dataset.type = type;
  el.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => {
    el.hidden = true;
  }, 2800);
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function requireRole(...roles) {
  const user = Session.user;
  if (!Session.token || !user) {
    location.href = "/login";
    return null;
  }
  if (roles.length && !roles.includes(user.role)) {
    location.href = Session.panelFor(user.role);
    return null;
  }
  return user;
}

/** Mark only the best-matching sidebar link as active */
function setActiveNav(selector = ".nav-link") {
  const hash = location.hash || "#/";
  const path = hash.split("?")[0];
  const links = [...document.querySelectorAll(selector)];
  links.forEach((a) => a.classList.remove("is-active"));
  let best = null;
  let bestLen = -1;
  for (const a of links) {
    const href = a.getAttribute("href") || "";
    if (href === "#/" || href === "#") {
      if (path === "#/" || path === "#" || path === "") {
        best = a;
        bestLen = 999;
      }
      continue;
    }
    if (path.startsWith(href) && href.length > bestLen) {
      best = a;
      bestLen = href.length;
    }
  }
  best?.classList.add("is-active");
}

function routePath() {
  return ((location.hash || "#/").replace(/^#/, "").split("?")[0]) || "/";
}

const SHIP_LABELS = {
  pendiente: "Por aceptar",
  aceptado: "Preparando",
  en_camino: "En camino",
  entregado: "Entregado",
  rechazado: "Rechazado",
  cancelado: "Cancelado",
};

function shipLabel(status) {
  return SHIP_LABELS[status] || status;
}

function shipSteps(status) {
  const flow = ["pendiente", "aceptado", "en_camino", "entregado"];
  if (status === "rechazado" || status === "cancelado") {
    return { flow: ["pendiente", status], current: 1, failed: true };
  }
  const idx = Math.max(0, flow.indexOf(status));
  return { flow, current: idx, failed: false };
}

async function logout() {
  try {
    await api("/api/auth/logout", { method: "POST", body: "{}" });
  } catch (_) {}
  Session.clear();
  location.href = "/login";
}

function productThumb(p) {
  if (p.image) {
    return `<img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" class="thumb" />`;
  }
  const emoji = (p.description || "").match(/^(\p{Emoji_Presentation}|\p{Extended_Pictographic})/u);
  return `<div class="thumb thumb--emoji">${emoji ? emoji[0] : "🌾"}</div>`;
}

const Cart = {
  key: "linagro_cart_v2",
  all() {
    try {
      return JSON.parse(localStorage.getItem(this.key) || "[]");
    } catch {
      return [];
    }
  },
  save(items) {
    localStorage.setItem(this.key, JSON.stringify(items));
  },
  add(product, qty = 1) {
    const items = this.all();
    const found = items.find((i) => i.product_id === product.id);
    if (found) found.qty += qty;
    else {
      items.push({
        product_id: product.id,
        name: product.name,
        price: product.price,
        unit: product.unit,
        image: product.image,
        qty,
      });
    }
    this.save(items);
  },
  setQty(id, qty) {
    let items = this.all();
    if (qty <= 0) items = items.filter((i) => i.product_id !== id);
    else {
      const row = items.find((i) => i.product_id === id);
      if (row) row.qty = qty;
    }
    this.save(items);
  },
  clear() {
    this.save([]);
  },
  count() {
    return this.all().reduce((n, i) => n + i.qty, 0);
  },
  total() {
    return this.all().reduce((n, i) => n + i.price * i.qty, 0);
  },
};
