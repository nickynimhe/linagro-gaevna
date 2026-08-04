(() => {
  const user = requireRole("comprador");
  if (!user) return;

  const view = document.getElementById("view");
  let category = "Todos";
  let query = "";
  let selectedProducer = null;

  document.getElementById("user-mini").innerHTML = `
    ${user.avatar ? `<img class="avatar" src="${escapeHtml(user.avatar)}" alt="" />` : `<span class="avatar">${escapeHtml(user.name.charAt(0))}</span>`}
    <div>
      <strong>${escapeHtml(user.name.split(" ")[0])}</strong>
      <div class="muted" style="font-size:0.8rem">${escapeHtml(user.email)}</div>
    </div>
  `;
  document.getElementById("btn-logout").onclick = logout;
  document.getElementById("menu-toggle").onclick = () =>
    document.getElementById("sidebar").classList.toggle("is-open");

  function updateBadge() {
    const n = Cart.count();
    const el = document.getElementById("cart-badge");
    if (!el) return;
    el.innerHTML = n ? `<span class="badge-count">${n}</span>` : "";
  }

  function productCard(p) {
    const payload = escapeHtml(JSON.stringify({
      id: p.id, name: p.name, price: p.price, unit: p.unit, image: p.image || "",
    }));
    return `
      <article class="card-product">
        ${productThumb(p)}
        <div class="card-product__body">
          <div class="card-product__cat">${escapeHtml(p.category)}</div>
          <h3>${escapeHtml(p.name)}</h3>
          <p class="price">${formatCOP(p.price)} <small>/ ${escapeHtml(p.unit)}</small></p>
          <p class="muted" style="font-size:0.82rem;margin:0">${escapeHtml(p.producer_name || "")} · ${p.stock} disp.</p>
          <div class="card-actions">
            <button class="btn btn--primary btn--sm" data-add="${payload}">Agregar</button>
            <button class="btn btn--ghost btn--sm" data-fav="${p.id}" title="Favorito">${p.favorite ? "♥" : "♡"}</button>
          </div>
        </div>
      </article>
    `;
  }

  function bindProductActions() {
    document.querySelectorAll("[data-add]").forEach((b) => {
      b.onclick = () => {
        try {
          const p = JSON.parse(b.getAttribute("data-add"));
          Cart.add(p, 1);
          updateBadge();
          toast(`${p.name} agregado`);
        } catch (_) {
          toast("No se pudo agregar", "err");
        }
      };
    });
    document.querySelectorAll("[data-fav]").forEach((b) => {
      b.onclick = async () => {
        try {
          const data = await api(`/api/favorites/${b.dataset.fav}`, { method: "POST", body: "{}" });
          toast(data.favorite ? "Guardado en favoritos" : "Quitado de favoritos");
          render();
        } catch (err) {
          toast(err.message, "err");
        }
      };
    });
  }

  async function renderHome() {
    const { products } = await api("/api/products");
    view.innerHTML = `
      <div class="top-row">
        <div>
          <h1 class="page-title">Hola, ${escapeHtml(user.name.split(" ")[0])} 👋</h1>
          <p>Productos frescos de Facatativá, directo del productor.</p>
        </div>
        <a class="btn btn--primary" href="#/catalogo">Ver catálogo</a>
      </div>
      <div class="stats">
        <div class="stat"><strong>${products.length}</strong><span>Productos</span></div>
        <div class="stat"><strong>${Cart.count()}</strong><span>En carrito</span></div>
        <div class="stat"><strong>${formatCOP(Cart.total())}</strong><span>Total carrito</span></div>
      </div>
      <h2 style="margin:0 0 1rem;font-size:1.15rem">Para ti hoy</h2>
      <div class="grid-products">${products.slice(0, 6).map(productCard).join("")}</div>
    `;
    bindProductActions();
  }

  async function renderCatalog() {
    const qs = new URLSearchParams();
    if (category !== "Todos") qs.set("category", category);
    if (query) qs.set("q", query);
    const { products } = await api("/api/products?" + qs.toString());
    const cats = ["Todos", "Papa", "Hortalizas", "Frutas", "Canastas", "Flores"];
    view.innerHTML = `
      <div class="top-row">
        <div>
          <h1 class="page-title">Catálogo</h1>
          <p>Elige fresco y local.</p>
        </div>
        <form class="search" id="search-form">
          <input type="search" id="q" placeholder="Buscar papa, fresa…" value="${escapeHtml(query)}" />
        </form>
      </div>
      <div class="filters">
        ${cats.map((c) => `<button type="button" class="chip ${c === category ? "is-active" : ""}" data-cat="${c}">${c}</button>`).join("")}
      </div>
      <div class="grid-products">${products.length ? products.map(productCard).join("") : `<div class="empty">Sin resultados. Prueba otra búsqueda.</div>`}</div>
    `;
    document.getElementById("search-form").onsubmit = (e) => {
      e.preventDefault();
      query = document.getElementById("q").value.trim();
      render();
    };
    document.querySelectorAll("[data-cat]").forEach((b) => {
      b.onclick = () => { category = b.dataset.cat; render(); };
    });
    bindProductActions();
  }

  function renderCart() {
    const items = Cart.all();
    view.innerHTML = `
      <h1 class="page-title">Carrito</h1>
      ${
        !items.length
          ? `<div class="empty">Tu carrito está vacío. <a href="#/catalogo">Ir al catálogo</a></div>`
          : `
        <div class="panel">
          ${items.map((i) => `
            <div class="cart-row">
              ${i.image ? `<img src="${escapeHtml(i.image)}" alt="" />` : `<div class="thumb thumb--emoji">🌾</div>`}
              <div>
                <strong>${escapeHtml(i.name)}</strong>
                <div class="muted">${formatCOP(i.price)} / ${escapeHtml(i.unit)}</div>
              </div>
              <div class="qty">
                <button type="button" data-qty="${i.product_id}" data-d="-1">−</button>
                <span>${i.qty}</span>
                <button type="button" data-qty="${i.product_id}" data-d="1">+</button>
              </div>
              <strong>${formatCOP(i.price * i.qty)}</strong>
            </div>`).join("")}
        </div>
        <div class="panel checkout-box">
          <div class="track-hero" style="margin-bottom:1rem;padding:1rem;grid-template-columns:56px 1fr">
            <img src="/assets/logo.png" alt="" style="width:56px;height:56px" />
            <div>
              <strong style="color:#fff">Entrega LINAGRO</strong>
              <p>El productor aceptará tu pedido y lo enviará a tu dirección.</p>
            </div>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:1rem">
            <span class="muted">Total</span>
            <strong style="font-size:1.45rem;color:var(--leaf)">${formatCOP(Cart.total())}</strong>
          </div>
          <label class="field">Dirección de entrega
            <input id="address" required placeholder="Barrio, calle, vereda…" value="${escapeHtml(user.vereda || "")}" />
          </label>
          <label class="field">Teléfono / WhatsApp
            <input id="phone" required placeholder="300 000 0000" value="${escapeHtml(user.phone || "")}" />
          </label>
          <label class="field">Notas (opcional)
            <input id="notes" placeholder="Ej. entregar en la tarde" />
          </label>
          <label class="field">Método de pago
            <select id="pay">
              <option>Nequi/Daviplata</option>
              <option>Transferencia</option>
              <option>Tarjeta</option>
            </select>
          </label>
          <button class="btn btn--primary btn--block" id="checkout">Solicitar envío</button>
        </div>`
      }
    `;
    document.querySelectorAll("[data-qty]").forEach((b) => {
      b.onclick = () => {
        const item = Cart.all().find((x) => x.product_id === b.dataset.qty);
        Cart.setQty(b.dataset.qty, (item?.qty || 0) + Number(b.dataset.d));
        updateBadge();
        renderCart();
      };
    });
    document.getElementById("checkout")?.addEventListener("click", async () => {
      try {
        const order = await api("/api/orders", {
          method: "POST",
          body: JSON.stringify({
            items: Cart.all().map((i) => ({ product_id: i.product_id, qty: i.qty })),
            payment: document.getElementById("pay").value,
            address: document.getElementById("address").value,
            phone: document.getElementById("phone").value,
            notes: document.getElementById("notes").value,
          }),
        });
        Cart.clear();
        updateBadge();
        toast("Pedido enviado al productor");
        location.hash = `#/envio/${order.order.shipments[0]?.id || ""}`;
        if (!order.order.shipments[0]) location.hash = "#/pedidos";
      } catch (err) {
        toast(err.message, "err");
      }
    });
  }

  function timelineHtml(status) {
    const { flow, current, failed } = shipSteps(status);
    return `
      <div class="timeline">
        ${flow.map((step, i) => {
          let cls = "";
          if (failed && i === flow.length - 1) cls = "is-fail";
          else if (i < current) cls = "is-done";
          else if (i === current) cls = "is-current";
          const icon = step === "pendiente" ? "1" : step === "aceptado" ? "2" : step === "en_camino" ? "3" : step === "entregado" ? "✓" : "!";
          return `<div class="timeline-step ${cls}"><div class="timeline-step__dot">${icon}</div><small>${shipLabel(step)}</small></div>`;
        }).join("")}
      </div>
    `;
  }

  async function renderOrders() {
    const { orders } = await api("/api/orders/mine");
    view.innerHTML = `
      <div class="top-row">
        <div>
          <h1 class="page-title">Mis pedidos</h1>
          <p>Cada productor gestiona su propio envío.</p>
        </div>
      </div>
      ${
        orders.length
          ? orders.map((o) => `
          <div class="panel">
            <div style="display:flex;justify-content:space-between;gap:1rem;flex-wrap:wrap;align-items:center">
              <div>
                <strong>Pedido ${escapeHtml(o.id.slice(0, 8))}</strong>
                <div class="muted" style="font-size:0.85rem">${new Date(o.created_at).toLocaleString("es-CO")} · ${escapeHtml(o.payment)}</div>
              </div>
              <span class="status ${escapeHtml(o.status)}">${escapeHtml(shipLabel(o.status))}</span>
            </div>
            <div class="meta-grid">
              <div><strong>Dirección</strong>${escapeHtml(o.address || "—")}</div>
              <div><strong>Teléfono</strong>${escapeHtml(o.phone || "—")}</div>
              <div><strong>Total</strong>${formatCOP(o.total)}</div>
            </div>
            ${(o.shipments || []).map((s) => `
              <div class="ship-card" style="margin-top:1rem">
                <div class="ship-card__head">
                  <div>
                    <strong>${escapeHtml(s.producer_name)}</strong>
                    <div class="muted">${escapeHtml(s.producer_vereda || "")}</div>
                  </div>
                  <span class="status ${escapeHtml(s.status)}">${escapeHtml(shipLabel(s.status))}</span>
                </div>
                <ul style="margin:0;padding-left:1.1rem;color:var(--muted)">
                  ${s.items.map((i) => `<li>${i.qty}× ${escapeHtml(i.name)}</li>`).join("")}
                </ul>
                <div class="ship-actions">
                  <a class="btn btn--primary btn--sm" href="#/envio/${s.id}">Ver seguimiento</a>
                </div>
              </div>`).join("") || `<p class="muted">Sin envíos asociados (pedido antiguo).</p>`}
          </div>`).join("")
          : `<div class="empty">Sin pedidos todavía. <a href="#/catalogo">Empieza a comprar</a></div>`
      }
    `;
  }

  async function renderTrackingList() {
    const { orders } = await api("/api/orders/mine");
    const shipments = orders.flatMap((o) => (o.shipments || []).map((s) => ({ ...s, order: o })));
    view.innerHTML = `
      <div class="track-hero">
        <img src="/assets/logo.png" alt="LINAGRO" />
        <div>
          <h1 class="page-title" style="color:#fff;margin:0">Seguimiento de envíos</h1>
          <p>Del productor a tu puerta, paso a paso.</p>
        </div>
      </div>
      ${
        shipments.length
          ? shipments.map((s) => `
            <div class="ship-card">
              <div class="ship-card__head">
                <div>
                  <strong>${escapeHtml(s.producer_name)}</strong>
                  <div class="muted">${s.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</div>
                </div>
                <span class="status ${escapeHtml(s.status)}">${escapeHtml(shipLabel(s.status))}</span>
              </div>
              ${timelineHtml(s.status)}
              <a class="btn btn--ghost btn--sm" href="#/envio/${s.id}">Detalle completo</a>
            </div>`).join("")
          : `<div class="empty">Aún no tienes envíos activos.</div>`
      }
    `;
  }

  async function renderShipmentDetail(id) {
    const { shipment } = await api(`/api/shipments/${id}`);
    view.innerHTML = `
      <button class="btn btn--ghost btn--sm" id="back-ship">← Volver</button>
      <div class="track-hero" style="margin-top:1rem">
        <img src="/assets/logo.png" alt="" />
        <div>
          <h1 style="color:#fff;margin:0;font-size:1.6rem">Envío ${escapeHtml(shipment.id.slice(0, 8))}</h1>
          <p>${escapeHtml(shipLabel(shipment.status))} · ${escapeHtml(shipment.producer_name)}</p>
        </div>
      </div>
      ${timelineHtml(shipment.status)}
      <div class="panel">
        <h2>Qué lleva este envío</h2>
        <ul style="margin:0;padding-left:1.1rem;color:var(--muted)">
          ${shipment.items.map((i) => `<li>${i.qty}× ${escapeHtml(i.name)} — ${formatCOP(i.price * i.qty)}</li>`).join("")}
        </ul>
        <div class="meta-grid">
          <div><strong>Productor</strong>${escapeHtml(shipment.producer_name)}<br/><span class="muted">${escapeHtml(shipment.producer_vereda || "")}</span></div>
          <div><strong>WhatsApp productor</strong>${escapeHtml(shipment.producer_phone || "—")}</div>
          <div><strong>Tu dirección</strong>${escapeHtml(shipment.address || "—")}</div>
          <div><strong>Tu teléfono</strong>${escapeHtml(shipment.phone || "—")}</div>
          ${shipment.notes ? `<div><strong>Notas</strong>${escapeHtml(shipment.notes)}</div>` : ""}
          ${shipment.reject_reason ? `<div><strong>Motivo rechazo</strong>${escapeHtml(shipment.reject_reason)}</div>` : ""}
        </div>
        <div class="meta-grid" style="margin-top:0.75rem">
          <div><strong>Aceptado</strong>${shipment.accepted_at ? new Date(shipment.accepted_at).toLocaleString("es-CO") : "—"}</div>
          <div><strong>Salió</strong>${shipment.shipped_at ? new Date(shipment.shipped_at).toLocaleString("es-CO") : "—"}</div>
          <div><strong>Entregado</strong>${shipment.delivered_at ? new Date(shipment.delivered_at).toLocaleString("es-CO") : "—"}</div>
        </div>
      </div>
    `;
    document.getElementById("back-ship").onclick = () => { location.hash = "#/envios"; };
  }

  async function renderFavorites() {
    const { products } = await api("/api/favorites");
    view.innerHTML = `
      <h1 class="page-title">Favoritos</h1>
      <div class="grid-products">${products.length ? products.map(productCard).join("") : `<div class="empty">Aún no tienes favoritos. Márcalos con ♡ en el catálogo.</div>`}</div>
    `;
    bindProductActions();
  }

  async function renderProducers() {
    if (selectedProducer) {
      const { producer, products } = await api(`/api/producers/${selectedProducer}`);
      const { messages } = await api(`/api/messages/${producer.id}`);
      view.innerHTML = `
        <button class="btn btn--ghost btn--sm" id="back-prod">← Productores</button>
        <div style="display:flex;gap:1rem;align-items:center;margin:1rem 0 1.4rem;flex-wrap:wrap">
          ${producer.avatar ? `<img class="avatar avatar--lg" src="${escapeHtml(producer.avatar)}" alt="" />` : `<span class="avatar avatar--lg">${escapeHtml(producer.name.charAt(0))}</span>`}
          <div>
            <h1 class="page-title">${escapeHtml(producer.name)}</h1>
            <p style="margin:0">${escapeHtml(producer.vereda)} · ★ ${producer.rating}</p>
            <p style="margin:0.4rem 0 0">${escapeHtml(producer.bio || "")}</p>
          </div>
        </div>
        <div class="grid-products">${products.map(productCard).join("") || `<div class="empty">Sin productos</div>`}</div>
        <div class="panel" style="margin-top:1.4rem">
          <h2>Escribir al productor</h2>
          <div class="chat-thread">
            ${
              messages.length
                ? messages.map((m) => `
              <div class="bubble ${m.from_id === user.id ? "is-mine" : ""}">
                <p>${escapeHtml(m.text)}</p>
                <time>${new Date(m.created_at).toLocaleString("es-CO")}</time>
              </div>`).join("")
                : `<p class="muted">Coordina entrega o pregunta por disponibilidad.</p>`
            }
          </div>
          <form class="chat-form" id="msg-form">
            <input name="text" placeholder="Hola, ¿tienen entrega esta semana?" required />
            <button class="btn btn--primary" type="submit">Enviar</button>
          </form>
        </div>
      `;
      document.getElementById("back-prod").onclick = () => { selectedProducer = null; render(); };
      document.getElementById("msg-form").onsubmit = async (e) => {
        e.preventDefault();
        await api("/api/messages", {
          method: "POST",
          body: JSON.stringify({ to_id: producer.id, text: e.target.text.value }),
        });
        toast("Mensaje enviado");
        render();
      };
      bindProductActions();
      return;
    }

    const { producers } = await api("/api/producers");
    view.innerHTML = `
      <h1 class="page-title">Productores</h1>
      <p>Conoce quién cultiva lo que compras.</p>
      <div class="grid-products">
        ${producers.map((p) => `
          <button type="button" class="card-product producer-btn" data-prod="${p.id}">
            <div style="display:flex;gap:0.85rem;align-items:center">
              ${p.avatar ? `<img class="avatar" src="${escapeHtml(p.avatar)}" alt="" />` : `<span class="avatar">${escapeHtml(p.name.charAt(0))}</span>`}
              <div>
                <h3 style="margin:0">${escapeHtml(p.name)}</h3>
                <div class="muted">${escapeHtml(p.vereda || "")}</div>
                <div style="color:var(--green);font-size:0.85rem;margin-top:0.25rem;font-weight:600">★ ${p.rating} · ${p.product_count} productos</div>
              </div>
            </div>
          </button>`).join("")}
      </div>
    `;
    document.querySelectorAll("[data-prod]").forEach((b) => {
      b.onclick = () => { selectedProducer = b.dataset.prod; render(); };
    });
  }

  async function renderProfile() {
    const me = (await api("/api/auth/me")).user;
    view.innerHTML = `
      <h1 class="page-title">Mi perfil</h1>
      <form class="panel form-grid" id="profile-form">
        <label class="full">Foto de perfil
          <div class="preview-upload">
            ${me.avatar ? `<img src="${escapeHtml(me.avatar)}" alt="" id="avatar-preview" />` : `<div id="avatar-preview" class="muted">Sin foto aún</div>`}
            <input type="file" name="avatar" accept="image/*" style="margin-top:0.75rem" />
          </div>
        </label>
        <label>Nombre<input name="name" value="${escapeHtml(me.name)}" required /></label>
        <label>Teléfono<input name="phone" value="${escapeHtml(me.phone || "")}" /></label>
        <label>Zona<input name="vereda" value="${escapeHtml(me.vereda || "")}" /></label>
        <label class="full">Bio<textarea name="bio" rows="3">${escapeHtml(me.bio || "")}</textarea></label>
        <button class="btn btn--primary" type="submit">Guardar cambios</button>
      </form>
    `;
    const fileInput = view.querySelector('input[type="file"]');
    fileInput.onchange = () => {
      const file = fileInput.files[0];
      if (!file) return;
      document.getElementById("avatar-preview").outerHTML =
        `<img src="${URL.createObjectURL(file)}" alt="" id="avatar-preview" />`;
    };
    document.getElementById("profile-form").onsubmit = async (e) => {
      e.preventDefault();
      try {
        const data = await api("/api/profile", { method: "PUT", body: new FormData(e.target) });
        Session.set(Session.token, data.user);
        toast("Perfil actualizado");
        location.reload();
      } catch (err) {
        toast(err.message, "err");
      }
    };
  }

  async function render() {
    setActiveNav();
    updateBadge();
    const path = routePath();
    try {
      if (path === "/") await renderHome();
      else if (path.startsWith("/catalogo")) await renderCatalog();
      else if (path.startsWith("/carrito")) renderCart();
      else if (path.startsWith("/favoritos")) await renderFavorites();
      else if (path.startsWith("/pedidos")) await renderOrders();
      else if (path.startsWith("/envio/")) await renderShipmentDetail(path.split("/")[2]);
      else if (path.startsWith("/envios")) await renderTrackingList();
      else if (path.startsWith("/productores")) await renderProducers();
      else if (path.startsWith("/perfil")) await renderProfile();
      else await renderHome();
    } catch (err) {
      if (err.status === 401) return logout();
      view.innerHTML = `<div class="empty">${escapeHtml(err.message)}</div>`;
    }
    document.getElementById("sidebar").classList.remove("is-open");
  }

  window.addEventListener("hashchange", () => {
    if (!routePath().startsWith("/productores")) selectedProducer = null;
    render();
  });
  updateBadge();
  render();
})();
