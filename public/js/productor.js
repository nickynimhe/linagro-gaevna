(() => {
  const user = requireRole("productor");
  if (!user) return;

  const view = document.getElementById("view");
  let editId = null;
  let chatWith = null;

  document.getElementById("user-mini").innerHTML = `
    ${user.avatar ? `<img class="avatar" src="${escapeHtml(user.avatar)}" alt="" />` : `<span class="avatar">${escapeHtml(user.name.charAt(0))}</span>`}
    <div>
      <strong>${escapeHtml(user.name.split(" ")[0])}</strong>
      <div class="muted" style="font-size:0.8rem">${escapeHtml(user.vereda || "Facatativá")}</div>
    </div>
  `;
  document.getElementById("btn-logout").onclick = logout;
  document.getElementById("menu-toggle").onclick = () =>
    document.getElementById("sidebar").classList.toggle("is-open");

  async function myProducts() {
    const { products } = await api(`/api/products?producer_id=${encodeURIComponent(user.id)}`);
    return products;
  }

  async function renderHome() {
    const products = await myProducts();
    const { shipments } = await api("/api/shipments/mine");
    const pending = shipments.filter((s) => s.status === "pendiente").length;
    const revenue = shipments
      .filter((s) => !["rechazado", "cancelado"].includes(s.status))
      .reduce((n, s) => n + s.total, 0);
    view.innerHTML = `
      <div class="top-row">
        <div>
          <h1 class="page-title">Tu parcela digital</h1>
          <p>Publica, acepta envíos y llega al comprador.</p>
        </div>
        <a class="btn btn--primary" href="#/envios">Ver envíos ${pending ? `(${pending})` : ""}</a>
      </div>
      <div class="stats">
        <div class="stat"><strong>${products.length}</strong><span>Productos</span></div>
        <div class="stat"><strong>${pending}</strong><span>Por aceptar</span></div>
        <div class="stat"><strong>${formatCOP(revenue)}</strong><span>En pedidos</span></div>
      </div>
      <div class="grid-products">
        ${
          products.slice(0, 4).map((p) => `
          <article class="card-product">
            ${productThumb(p)}
            <div class="card-product__body">
              <h3>${escapeHtml(p.name)}</h3>
              <p class="price">${formatCOP(p.price)} <small>/ ${escapeHtml(p.unit)}</small></p>
              <p class="muted" style="margin:0">Stock: ${p.stock}</p>
            </div>
          </article>`).join("") || `<div class="empty">Aún no publicas productos. <a href="#/nuevo">Publica el primero</a></div>`
        }
      </div>
    `;
  }

  async function renderProducts() {
    const products = await myProducts();
    view.innerHTML = `
      <div class="top-row">
        <h1 class="page-title">Mis productos</h1>
        <a class="btn btn--primary" href="#/nuevo">Nuevo + foto</a>
      </div>
      <div class="panel table-wrap">
        <table>
          <thead><tr><th>Producto</th><th>Precio</th><th>Stock</th><th></th></tr></thead>
          <tbody>
            ${
              products.map((p) => `
              <tr>
                <td>
                  <div style="display:flex;gap:0.7rem;align-items:center">
                    ${p.image ? `<img src="${escapeHtml(p.image)}" alt="" style="width:48px;height:48px;border-radius:10px;object-fit:cover" />` : `<span class="avatar">${escapeHtml((p.name || "P").charAt(0))}</span>`}
                    <div>
                      <strong>${escapeHtml(p.name)}</strong>
                      <div class="muted">${escapeHtml(p.category)}</div>
                    </div>
                  </div>
                </td>
                <td>${formatCOP(p.price)} / ${escapeHtml(p.unit)}</td>
                <td>${p.stock}</td>
                <td style="white-space:nowrap">
                  <button class="btn btn--ghost btn--sm" data-edit="${p.id}">Editar</button>
                  <button class="btn btn--danger btn--sm" data-del="${p.id}">Eliminar</button>
                </td>
              </tr>`).join("") || `<tr><td colspan="4">Sin productos</td></tr>`
            }
          </tbody>
        </table>
      </div>
    `;
    document.querySelectorAll("[data-edit]").forEach((b) => {
      b.onclick = () => {
        editId = b.dataset.edit;
        location.hash = "#/nuevo";
        render();
      };
    });
    document.querySelectorAll("[data-del]").forEach((b) => {
      b.onclick = async () => {
        if (!confirm("¿Eliminar este producto?")) return;
        try {
          await api(`/api/products/${b.dataset.del}`, { method: "DELETE" });
          toast("Producto eliminado");
          render();
        } catch (err) {
          toast(err.message, "err");
        }
      };
    });
  }

  async function renderForm() {
    let product = null;
    if (editId) {
      try {
        product = (await api(`/api/products/${editId}`)).product;
      } catch (_) {
        editId = null;
      }
    }
    view.innerHTML = `
      <h1 class="page-title">${product ? "Editar producto" : "Publicar producto"}</h1>
      <p>Una buena foto genera más confianza y ventas.</p>
      <form class="panel form-grid" id="product-form">
        <label class="full">Foto del producto
          <div class="preview-upload">
            ${product?.image ? `<img id="img-preview" src="${escapeHtml(product.image)}" alt="" />` : `<div id="img-preview" class="muted">JPG o PNG · máximo 5 MB</div>`}
            <input type="file" name="image" accept="image/*" style="margin-top:0.75rem" />
          </div>
        </label>
        <label>Nombre<input name="name" required value="${escapeHtml(product?.name || "")}" placeholder="Ej. Papa criolla" /></label>
        <label>Categoría
          <select name="category">
            ${["Papa", "Hortalizas", "Frutas", "Canastas", "Flores", "Hierbas", "Granos"]
              .map((c) => `<option ${product?.category === c ? "selected" : ""}>${c}</option>`).join("")}
          </select>
        </label>
        <label>Precio (COP)<input type="number" name="price" min="0" required value="${product?.price ?? ""}" /></label>
        <label>Unidad<input name="unit" value="${escapeHtml(product?.unit || "kg")}" /></label>
        <label>Stock<input type="number" name="stock" min="0" required value="${product?.stock ?? ""}" /></label>
        <label class="full">Descripción<textarea name="description" rows="3" required placeholder="Origen, frescura, tip de uso…">${escapeHtml(product?.description || "")}</textarea></label>
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap">
          <button class="btn btn--primary" type="submit">${product ? "Guardar" : "Publicar"}</button>
          ${product ? `<button class="btn btn--ghost" type="button" id="cancel-edit">Cancelar</button>` : ""}
        </div>
      </form>
    `;
    const file = view.querySelector('input[type="file"]');
    file.onchange = () => {
      const f = file.files[0];
      if (!f) return;
      document.getElementById("img-preview").outerHTML =
        `<img id="img-preview" src="${URL.createObjectURL(f)}" alt="" />`;
    };
    document.getElementById("cancel-edit")?.addEventListener("click", () => {
      editId = null;
      location.hash = "#/productos";
    });
    document.getElementById("product-form").onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        if (product) {
          await api(`/api/products/${product.id}`, { method: "PUT", body: fd });
          toast("Producto actualizado");
        } else {
          await api("/api/products", { method: "POST", body: fd });
          toast("Producto publicado");
        }
        editId = null;
        location.hash = "#/productos";
      } catch (err) {
        toast(err.message, "err");
      }
    };
  }

  async function renderSales() {
    const { sales } = await api("/api/orders/sales");
    view.innerHTML = `
      <h1 class="page-title">Ventas</h1>
      <div class="panel table-wrap">
        <table>
          <thead><tr><th>Fecha</th><th>Comprador</th><th>Producto</th><th>Cant.</th><th>Total</th><th>Estado</th><th></th></tr></thead>
          <tbody>
            ${
              sales.map((s) => `
              <tr>
                <td>${new Date(s.created_at).toLocaleString("es-CO")}</td>
                <td>${escapeHtml(s.buyer_name)}</td>
                <td>${escapeHtml(s.name)}</td>
                <td>${s.qty}</td>
                <td>${formatCOP(s.price * s.qty)}</td>
                <td><span class="status ${escapeHtml(s.status || "")}">${escapeHtml(shipLabel(s.status || "pendiente"))}</span></td>
                <td>${s.shipment_id ? `<a class="btn btn--ghost btn--sm" href="#/envios">Ver</a>` : "—"}</td>
              </tr>`).join("") || `<tr><td colspan="7">Sin ventas aún</td></tr>`
            }
          </tbody>
        </table>
      </div>
    `;
  }

  async function renderShipments() {
    const { shipments } = await api("/api/shipments/mine");
    const pending = shipments.filter((s) => s.status === "pendiente").length;
    view.innerHTML = `
      <div class="track-hero">
        <img src="/assets/logo.png" alt="" />
        <div>
          <h1 style="color:#fff;margin:0;font-size:1.7rem">Bandeja de envíos</h1>
          <p>${pending} por aceptar · Tú decides si sales a entregar.</p>
        </div>
      </div>
      <div class="stats">
        <div class="stat"><strong>${shipments.filter((s) => s.status === "pendiente").length}</strong><span>Por aceptar</span></div>
        <div class="stat"><strong>${shipments.filter((s) => s.status === "aceptado").length}</strong><span>Preparando</span></div>
        <div class="stat"><strong>${shipments.filter((s) => s.status === "en_camino").length}</strong><span>En camino</span></div>
        <div class="stat"><strong>${shipments.filter((s) => s.status === "entregado").length}</strong><span>Entregados</span></div>
      </div>
      ${
        shipments.length
          ? shipments.map((s) => `
            <div class="ship-card">
              <div class="ship-card__head">
                <div>
                  <strong>${escapeHtml(s.buyer_name)}</strong>
                  <div class="muted">${escapeHtml(s.address || "")} · ${escapeHtml(s.phone || s.buyer_phone || "")}</div>
                </div>
                <div style="text-align:right">
                  <span class="status ${escapeHtml(s.status)}">${escapeHtml(shipLabel(s.status))}</span>
                  <div class="muted" style="margin-top:0.35rem">${formatCOP(s.total)}</div>
                </div>
              </div>
              <ul style="margin:0;padding-left:1.1rem;color:var(--muted)">
                ${s.items.map((i) => `<li>${i.qty}× ${escapeHtml(i.name)}</li>`).join("")}
              </ul>
              ${s.notes ? `<p class="muted" style="margin:0.6rem 0 0">Nota: ${escapeHtml(s.notes)}</p>` : ""}
              <div class="ship-actions">
                ${s.status === "pendiente" ? `
                  <button class="btn btn--primary btn--sm" data-ship="${s.id}" data-status="aceptado">Aceptar envío</button>
                  <button class="btn btn--danger btn--sm" data-ship="${s.id}" data-status="rechazado">Rechazar</button>
                ` : ""}
                ${s.status === "aceptado" ? `
                  <button class="btn btn--wheat btn--sm" data-ship="${s.id}" data-status="en_camino">Marcar en camino</button>
                ` : ""}
                ${s.status === "en_camino" ? `
                  <button class="btn btn--primary btn--sm" data-ship="${s.id}" data-status="entregado">Marcar entregado</button>
                ` : ""}
                ${s.buyer_phone ? `<a class="btn btn--ghost btn--sm" href="https://wa.me/57${String(s.buyer_phone).replace(/\\D/g, "")}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
              </div>
            </div>`).join("")
          : `<div class="empty">Todavía no tienes solicitudes de envío.</div>`
      }
    `;
    document.querySelectorAll("[data-ship]").forEach((b) => {
      b.onclick = async () => {
        const status = b.dataset.status;
        let reject_reason = "";
        if (status === "rechazado") {
          reject_reason = prompt("¿Por qué rechazas este envío?") || "";
          if (!reject_reason.trim()) return toast("Indica un motivo", "err");
        }
        try {
          await api(`/api/shipments/${b.dataset.ship}`, {
            method: "PATCH",
            body: JSON.stringify({ status, reject_reason }),
          });
          toast(status === "aceptado" ? "Envío aceptado" : status === "en_camino" ? "En camino" : status === "entregado" ? "Entregado" : "Actualizado");
          render();
        } catch (err) {
          toast(err.message, "err");
        }
      };
    });
  }

  async function renderMessages() {
    if (chatWith) {
      const { messages } = await api(`/api/messages/${chatWith.id}`);
      view.innerHTML = `
        <button class="btn btn--ghost btn--sm" id="back-chat">← Conversaciones</button>
        <h1 class="page-title" style="margin-top:1rem">${escapeHtml(chatWith.name)}</h1>
        <div class="panel">
          <div class="chat-thread">
            ${
              messages.map((m) => `
              <div class="bubble ${m.from_id === user.id ? "is-mine" : ""}">
                <p>${escapeHtml(m.text)}</p>
                <time>${new Date(m.created_at).toLocaleString("es-CO")}</time>
              </div>`).join("") || `<p class="muted">Sin mensajes</p>`
            }
          </div>
          <form class="chat-form" id="msg-form">
            <input name="text" required placeholder="Responder…" />
            <button class="btn btn--primary" type="submit">Enviar</button>
          </form>
        </div>
      `;
      document.getElementById("back-chat").onclick = () => { chatWith = null; render(); };
      document.getElementById("msg-form").onsubmit = async (e) => {
        e.preventDefault();
        await api("/api/messages", {
          method: "POST",
          body: JSON.stringify({ to_id: chatWith.id, text: e.target.text.value }),
        });
        toast("Enviado");
        render();
      };
      return;
    }

    const { threads } = await api("/api/messages");
    view.innerHTML = `
      <h1 class="page-title">Mensajes</h1>
      <div class="panel">
        ${
          threads.length
            ? threads.map((t) => `
            <button type="button" class="list-row" data-chat='${escapeHtml(JSON.stringify(t.other))}' style="width:100%;background:none;border:none;cursor:pointer;text-align:left;padding:0.85rem 0">
              <span class="avatar">${escapeHtml(t.other.name.charAt(0))}</span>
              <div>
                <strong>${escapeHtml(t.other.name)}</strong>
                <div class="muted">${escapeHtml(t.last.text)}</div>
              </div>
              <span class="muted">${new Date(t.last.created_at).toLocaleDateString("es-CO")}</span>
              <span></span>
            </button>`).join("")
            : `<div class="empty">Aún no tienes mensajes</div>`
        }
      </div>
    `;
    document.querySelectorAll("[data-chat]").forEach((b) => {
      b.onclick = () => {
        chatWith = JSON.parse(b.getAttribute("data-chat"));
        render();
      };
    });
  }

  async function renderProfile() {
    const me = (await api("/api/auth/me")).user;
    view.innerHTML = `
      <h1 class="page-title">Mi perfil</h1>
      <form class="panel form-grid" id="profile-form">
        <label class="full">Foto
          <div class="preview-upload">
            ${me.avatar ? `<img src="${escapeHtml(me.avatar)}" id="avatar-preview" alt="" />` : `<div id="avatar-preview" class="muted">Sin foto</div>`}
            <input type="file" name="avatar" accept="image/*" style="margin-top:0.75rem" />
          </div>
        </label>
        <label>Nombre<input name="name" value="${escapeHtml(me.name)}" required /></label>
        <label>Teléfono<input name="phone" value="${escapeHtml(me.phone || "")}" /></label>
        <label>Vereda<input name="vereda" value="${escapeHtml(me.vereda || "")}" /></label>
        <label class="full">Bio<textarea name="bio" rows="3">${escapeHtml(me.bio || "")}</textarea></label>
        <button class="btn btn--primary" type="submit">Guardar</button>
      </form>
    `;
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
    const path = routePath();
    try {
      if (path === "/") await renderHome();
      else if (path.startsWith("/productos")) await renderProducts();
      else if (path.startsWith("/nuevo")) await renderForm();
      else if (path.startsWith("/envios")) await renderShipments();
      else if (path.startsWith("/ventas")) await renderSales();
      else if (path.startsWith("/mensajes")) await renderMessages();
      else if (path.startsWith("/perfil")) await renderProfile();
      else await renderHome();
    } catch (err) {
      if (err.status === 401) return logout();
      view.innerHTML = `<div class="empty">${escapeHtml(err.message)}</div>`;
    }
    document.getElementById("sidebar").classList.remove("is-open");
  }

  window.addEventListener("hashchange", () => {
    if (!routePath().startsWith("/nuevo")) editId = null;
    if (!routePath().startsWith("/mensajes")) chatWith = null;
    render();
  });
  render();
})();
