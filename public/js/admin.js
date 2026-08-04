(() => {
  const user = requireRole("admin");
  if (!user) return;

  const view = document.getElementById("view");
  let editProductId = null;
  let productFilter = "";

  document.getElementById("user-mini").innerHTML = `
    <img class="avatar" src="/assets/logo.png" alt="" />
    <div>
      <strong>${escapeHtml(user.name.split(" ")[0])}</strong>
      <div class="muted" style="font-size:0.8rem">Administración</div>
    </div>
  `;
  document.getElementById("btn-logout").onclick = logout;
  document.getElementById("menu-toggle").onclick = () =>
    document.getElementById("sidebar").classList.toggle("is-open");

  async function renderHome() {
    const [s, productsRes, ordersRes, shipmentsRes, usersRes] = await Promise.all([
      api("/api/admin/stats"),
      api("/api/admin/products"),
      api("/api/admin/orders"),
      api("/api/admin/shipments"),
      api("/api/admin/users"),
    ]);
    const products = productsRes.products || [];
    const orders = ordersRes.orders || [];
    const shipments = shipmentsRes.shipments || [];
    const users = usersRes.users || [];

    const byCat = {};
    products.forEach((p) => {
      byCat[p.category] = (byCat[p.category] || 0) + 1;
    });
    const catMax = Math.max(1, ...Object.values(byCat));
    const withPhoto = products.filter((p) => p.image).length;
    const recentOrders = orders.slice(0, 5);
    const pendingShip = shipments.filter((s) => s.status === "pendiente").slice(0, 5);
    const gallery = products.filter((p) => p.image).slice(0, 8);

    view.innerHTML = `
      <div class="track-hero admin-hero">
        <img src="/assets/logo.png" alt="" />
        <div>
          <h1 style="color:#fff;margin:0;font-size:1.75rem">Dashboard LINAGRO</h1>
          <p>Campo digital · ${products.length} productos · ${withPhoto} con foto</p>
        </div>
        <a class="btn btn--wheat" href="#/productos" style="justify-self:end">Editar catálogo</a>
      </div>

      <div class="admin-kpis">
        <a class="kpi" href="#/usuarios">
          <span class="kpi__icon">👥</span>
          <strong>${s.users}</strong>
          <span>Usuarios</span>
          <small>${s.producers} productores · ${s.buyers} compradores</small>
        </a>
        <a class="kpi" href="#/productos">
          <span class="kpi__icon">🌾</span>
          <strong>${s.products}</strong>
          <span>Productos</span>
          <small>${withPhoto} con imagen Nana</small>
        </a>
        <a class="kpi" href="#/pedidos">
          <span class="kpi__icon">🧾</span>
          <strong>${s.orders}</strong>
          <span>Pedidos</span>
          <small>${formatCOP(s.revenue)} en ventas</small>
        </a>
        <a class="kpi kpi--alert" href="#/envios">
          <span class="kpi__icon">🚚</span>
          <strong>${s.pendingShipments || 0}</strong>
          <span>Por aceptar</span>
          <small>${s.onRoute || 0} en camino</small>
        </a>
      </div>

      <div class="admin-grid">
        <section class="panel">
          <div class="panel-head">
            <h2>Categorías del catálogo</h2>
          </div>
          <div class="cat-bars">
            ${Object.entries(byCat).map(([cat, n]) => `
              <div class="cat-bar">
                <div class="cat-bar__label"><span>${escapeHtml(cat)}</span><strong>${n}</strong></div>
                <div class="cat-bar__track"><i style="width:${Math.round((n / catMax) * 100)}%"></i></div>
              </div>`).join("") || `<p class="muted">Sin productos</p>`}
          </div>
        </section>

        <section class="panel">
          <div class="panel-head">
            <h2>Envíos pendientes</h2>
            <a href="#/envios" class="text-link">Ver todos</a>
          </div>
          ${
            pendingShip.length
              ? pendingShip.map((sh) => `
                <div class="admin-row">
                  <div>
                    <strong>${escapeHtml(sh.producer_name)}</strong>
                    <div class="muted">${escapeHtml(sh.buyer_name)} · ${escapeHtml(sh.address || "Sin dirección")}</div>
                  </div>
                  <span class="status pendiente">Por aceptar</span>
                </div>`).join("")
              : `<div class="empty" style="padding:1.2rem">No hay envíos pendientes ✨</div>`
          }
        </section>

        <section class="panel">
          <div class="panel-head">
            <h2>Últimos pedidos</h2>
            <a href="#/pedidos" class="text-link">Ver todos</a>
          </div>
          ${
            recentOrders.length
              ? recentOrders.map((o) => `
                <div class="admin-row">
                  <div>
                    <strong>${escapeHtml(o.buyer?.name || o.buyer_name || "Cliente")}</strong>
                    <div class="muted">${new Date(o.created_at).toLocaleString("es-CO")}</div>
                  </div>
                  <div style="text-align:right">
                    <strong style="color:var(--leaf)">${formatCOP(o.total)}</strong>
                    <div><span class="status ${escapeHtml(o.status)}">${escapeHtml(shipLabel(o.status))}</span></div>
                  </div>
                </div>`).join("")
              : `<div class="empty" style="padding:1.2rem">Aún no hay pedidos</div>`
          }
        </section>

        <section class="panel">
          <div class="panel-head">
            <h2>Equipo en la plataforma</h2>
            <a href="#/usuarios" class="text-link">Gestionar</a>
          </div>
          <div class="user-chips">
            ${users.slice(0, 8).map((u) => `
              <div class="user-chip-card">
                ${u.avatar ? `<img src="${escapeHtml(u.avatar)}" alt="" />` : `<span>${escapeHtml(u.name.charAt(0))}</span>`}
                <div>
                  <strong>${escapeHtml(u.name)}</strong>
                  <small>${escapeHtml(u.role)}</small>
                </div>
              </div>`).join("")}
          </div>
        </section>
      </div>

      <section class="panel">
        <div class="panel-head">
          <h2>Galería del catálogo</h2>
          <a href="#/productos" class="btn btn--primary btn--sm">Editar fotos</a>
        </div>
        <div class="admin-gallery">
          ${
            gallery.map((p) => `
              <button type="button" class="gallery-card" data-goto-edit="${p.id}">
                <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" />
                <div>
                  <strong>${escapeHtml(p.name)}</strong>
                  <span>${formatCOP(p.price)}</span>
                </div>
              </button>`).join("") || `<div class="empty">Sube fotos desde Productos o usa la carpeta Nana</div>`
          }
        </div>
      </section>
    `;

    document.querySelectorAll("[data-goto-edit]").forEach((b) => {
      b.onclick = () => {
        editProductId = b.dataset.gotoEdit;
        location.hash = "#/productos";
      };
    });
  }

  async function renderUsers() {
    const { users } = await api("/api/admin/users");
    view.innerHTML = `
      <div class="top-row">
        <div>
          <h1 class="page-title">Usuarios</h1>
          <p>Activa, cambia rol o elimina cuentas.</p>
        </div>
      </div>
      <div class="panel table-wrap">
        <table>
          <thead><tr><th>Nombre</th><th>Rol</th><th>Correo</th><th>Estado</th><th>Acciones</th></tr></thead>
          <tbody>
            ${users.map((u) => `
              <tr>
                <td>
                  <div style="display:flex;gap:0.55rem;align-items:center">
                    ${u.avatar ? `<img class="avatar" src="${escapeHtml(u.avatar)}" alt="" />` : `<span class="avatar">${escapeHtml(u.name.charAt(0))}</span>`}
                    <strong>${escapeHtml(u.name)}</strong>
                  </div>
                </td>
                <td>
                  <select data-role="${u.id}" ${u.id === user.id ? "disabled" : ""}>
                    ${["comprador", "productor", "admin"]
                      .map((r) => `<option value="${r}" ${u.role === r ? "selected" : ""}>${r}</option>`).join("")}
                  </select>
                </td>
                <td>${escapeHtml(u.email)}</td>
                <td><span class="status ${u.active ? "" : "off"}">${u.active ? "Activo" : "Inactivo"}</span></td>
                <td style="white-space:nowrap">
                  ${
                    u.id === user.id
                      ? "—"
                      : `
                        <button class="btn btn--ghost btn--sm" data-toggle="${u.id}" data-active="${u.active ? 0 : 1}">
                          ${u.active ? "Desactivar" : "Activar"}
                        </button>
                        <button class="btn btn--danger btn--sm" data-del-user="${u.id}">Eliminar</button>
                      `
                  }
                </td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
    `;
    document.querySelectorAll("[data-toggle]").forEach((b) => {
      b.onclick = async () => {
        try {
          await api(`/api/admin/users/${b.dataset.toggle}`, {
            method: "PATCH",
            body: JSON.stringify({ active: Number(b.dataset.active) }),
          });
          toast("Usuario actualizado");
          render();
        } catch (err) {
          toast(err.message, "err");
        }
      };
    });
    document.querySelectorAll("[data-role]").forEach((s) => {
      s.onchange = async () => {
        try {
          await api(`/api/admin/users/${s.dataset.role}`, {
            method: "PATCH",
            body: JSON.stringify({ role: s.value }),
          });
          toast("Rol actualizado");
        } catch (err) {
          toast(err.message, "err");
        }
      };
    });
    document.querySelectorAll("[data-del-user]").forEach((b) => {
      b.onclick = async () => {
        if (!confirm("¿Eliminar este usuario y sus datos relacionados?")) return;
        try {
          await api(`/api/admin/users/${b.dataset.delUser}`, { method: "DELETE" });
          toast("Usuario eliminado");
          render();
        } catch (err) {
          toast(err.message, "err");
        }
      };
    });
  }

  function productFormHtml(product, producers) {
    const cats = ["Papa", "Hortalizas", "Frutas", "Canastas", "Flores", "Hierbas", "Granos"];
    return `
      <form class="panel form-grid" id="admin-product-form">
        <h2 class="full" style="margin:0">${product ? "Editar producto" : "Nuevo producto"}</h2>
        <label class="full">Foto del producto
          <div class="preview-upload">
            ${
              product?.image
                ? `<img id="admin-img-preview" src="${escapeHtml(product.image)}" alt="" />`
                : `<div id="admin-img-preview" class="muted">Sube una foto (JPG/PNG)</div>`
            }
            <input type="file" name="image" accept="image/*" style="margin-top:0.75rem" />
          </div>
        </label>
        <label>Nombre<input name="name" required value="${escapeHtml(product?.name || "")}" /></label>
        <label>Categoría
          <select name="category">
            ${cats.map((c) => `<option ${product?.category === c ? "selected" : ""}>${c}</option>`).join("")}
          </select>
        </label>
        <label>Precio (COP)<input type="number" name="price" min="0" required value="${product?.price ?? ""}" /></label>
        <label>Unidad<input name="unit" value="${escapeHtml(product?.unit || "kg")}" /></label>
        <label>Stock<input type="number" name="stock" min="0" required value="${product?.stock ?? 0}" /></label>
        <label>Productor
          <select name="producer_id" required>
            ${producers.map((p) => `
              <option value="${p.id}" ${(product?.producer_id || producers[0]?.id) === p.id ? "selected" : ""}>
                ${escapeHtml(p.name)}
              </option>`).join("")}
          </select>
        </label>
        <label>Estado
          <select name="active">
            <option value="1" ${!product || product.active ? "selected" : ""}>Activo</option>
            <option value="0" ${product && !product.active ? "selected" : ""}>Oculto</option>
          </select>
        </label>
        <label class="full">Descripción<textarea name="description" rows="3" required>${escapeHtml(product?.description || "")}</textarea></label>
        <div class="full" style="display:flex;gap:0.5rem;flex-wrap:wrap">
          <button class="btn btn--primary" type="submit">${product ? "Guardar cambios" : "Crear producto"}</button>
          ${product ? `<button class="btn btn--ghost" type="button" id="cancel-edit">Cancelar</button>` : ""}
        </div>
      </form>
    `;
  }

  async function renderProducts() {
    const [{ products }, { producers }] = await Promise.all([
      api("/api/admin/products"),
      api("/api/admin/producers"),
    ]);

    if (!producers.length) {
      view.innerHTML = `<div class="empty">No hay productores. Crea una cuenta productor primero.</div>`;
      return;
    }

    let editing = null;
    if (editProductId) {
      editing = products.find((p) => p.id === editProductId) || null;
      if (!editing) {
        try {
          editing = (await api(`/api/products/${editProductId}`)).product;
        } catch (_) {
          editProductId = null;
        }
      }
    }

    const filtered = productFilter
      ? products.filter((p) =>
          `${p.name} ${p.category} ${p.producer_name}`.toLowerCase().includes(productFilter.toLowerCase())
        )
      : products;

    view.innerHTML = `
      <div class="top-row">
        <div>
          <h1 class="page-title">Catálogo</h1>
          <p>${products.length} productos · edita fotos, precios y stock</p>
        </div>
        <form class="search" id="filter-form">
          <input type="search" id="product-q" placeholder="Buscar producto o productor…" value="${escapeHtml(productFilter)}" />
        </form>
      </div>

      ${productFormHtml(editing, producers)}

      <div class="panel table-wrap">
        <table>
          <thead><tr><th>Producto</th><th>Productor</th><th>Precio</th><th>Stock</th><th>Estado</th><th></th></tr></thead>
          <tbody>
            ${
              filtered.map((p) => `
              <tr>
                <td>
                  <div style="display:flex;gap:0.65rem;align-items:center">
                    ${
                      p.image
                        ? `<img src="${escapeHtml(p.image)}" alt="" style="width:52px;height:52px;border-radius:12px;object-fit:cover" />`
                        : `<div class="thumb thumb--emoji" style="width:52px;height:52px;border-radius:12px;font-size:1.4rem">🌾</div>`
                    }
                    <div>
                      <strong>${escapeHtml(p.name)}</strong>
                      <div class="muted">${escapeHtml(p.category)}</div>
                    </div>
                  </div>
                </td>
                <td>${escapeHtml(p.producer_name)}</td>
                <td>${formatCOP(p.price)}</td>
                <td>${p.stock}</td>
                <td><span class="status ${p.active ? "" : "off"}">${p.active ? "Activo" : "Oculto"}</span></td>
                <td style="white-space:nowrap">
                  <button class="btn btn--ghost btn--sm" data-edit="${p.id}">Editar</button>
                  <button class="btn btn--danger btn--sm" data-del="${p.id}">Eliminar</button>
                </td>
              </tr>`).join("") || `<tr><td colspan="6">Sin productos</td></tr>`
            }
          </tbody>
        </table>
      </div>
    `;

    document.getElementById("filter-form").onsubmit = (e) => {
      e.preventDefault();
      productFilter = document.getElementById("product-q").value.trim();
      render();
    };

    const file = view.querySelector('input[type="file"]');
    file?.addEventListener("change", () => {
      const f = file.files[0];
      if (!f) return;
      document.getElementById("admin-img-preview").outerHTML =
        `<img id="admin-img-preview" src="${URL.createObjectURL(f)}" alt="" />`;
    });

    document.getElementById("cancel-edit")?.addEventListener("click", () => {
      editProductId = null;
      render();
    });

    document.getElementById("admin-product-form").onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        if (editing) {
          await api(`/api/products/${editing.id}`, { method: "PUT", body: fd });
          toast("Producto actualizado");
        } else {
          await api("/api/products", { method: "POST", body: fd });
          toast("Producto creado");
        }
        editProductId = null;
        render();
      } catch (err) {
        toast(err.message, "err");
      }
    };

    document.querySelectorAll("[data-edit]").forEach((b) => {
      b.onclick = () => {
        editProductId = b.dataset.edit;
        window.scrollTo({ top: 0, behavior: "smooth" });
        render();
      };
    });

    document.querySelectorAll("[data-del]").forEach((b) => {
      b.onclick = async () => {
        if (!confirm("¿Eliminar producto?")) return;
        try {
          await api(`/api/products/${b.dataset.del}`, { method: "DELETE" });
          toast("Eliminado");
          if (editProductId === b.dataset.del) editProductId = null;
          render();
        } catch (err) {
          toast(err.message, "err");
        }
      };
    });
  }

  async function renderOrders() {
    const { orders } = await api("/api/admin/orders");
    view.innerHTML = `
      <h1 class="page-title">Pedidos</h1>
      <div class="panel table-wrap">
        <table>
          <thead><tr><th>Fecha</th><th>Comprador</th><th>Total</th><th>Pago</th><th>Estado</th><th>Envíos</th></tr></thead>
          <tbody>
            ${
              orders.map((o) => `
              <tr>
                <td>${new Date(o.created_at).toLocaleString("es-CO")}</td>
                <td>${escapeHtml(o.buyer?.name || o.buyer_name || "—")}</td>
                <td>${formatCOP(o.total)}</td>
                <td>${escapeHtml(o.payment)}</td>
                <td><span class="status ${escapeHtml(o.status)}">${escapeHtml(shipLabel(o.status))}</span></td>
                <td>${(o.shipments || []).length}</td>
              </tr>`).join("") || `<tr><td colspan="6">Sin pedidos</td></tr>`
            }
          </tbody>
        </table>
      </div>
    `;
  }

  async function renderShipments() {
    const { shipments } = await api("/api/admin/shipments");
    view.innerHTML = `
      <div class="track-hero">
        <img src="/assets/logo.png" alt="" />
        <div>
          <h1 style="color:#fff;margin:0;font-size:1.6rem">Envíos</h1>
          <p>Supervisa aceptaciones, rutas y entregas.</p>
        </div>
      </div>
      <div class="panel table-wrap">
        <table>
          <thead><tr><th>Productor</th><th>Comprador</th><th>Dirección</th><th>Estado</th><th>Cambiar</th></tr></thead>
          <tbody>
            ${
              shipments.map((s) => `
              <tr>
                <td>${escapeHtml(s.producer_name)}</td>
                <td>${escapeHtml(s.buyer_name)}</td>
                <td>${escapeHtml(s.address || "—")}</td>
                <td><span class="status ${escapeHtml(s.status)}">${escapeHtml(shipLabel(s.status))}</span></td>
                <td>
                  <select data-ship="${s.id}">
                    ${["pendiente", "aceptado", "en_camino", "entregado", "rechazado", "cancelado"]
                      .map((st) => `<option value="${st}" ${s.status === st ? "selected" : ""}>${shipLabel(st)}</option>`).join("")}
                  </select>
                </td>
              </tr>`).join("") || `<tr><td colspan="5">Sin envíos</td></tr>`
            }
          </tbody>
        </table>
      </div>
    `;
    document.querySelectorAll("[data-ship]").forEach((sel) => {
      sel.onchange = async () => {
        try {
          await api(`/api/admin/shipments/${sel.dataset.ship}`, {
            method: "PATCH",
            body: JSON.stringify({ status: sel.value }),
          });
          toast("Envío actualizado");
          render();
        } catch (err) {
          toast(err.message, "err");
        }
      };
    });
  }

  async function render() {
    setActiveNav();
    const path = routePath();
    try {
      if (path === "/") await renderHome();
      else if (path.startsWith("/usuarios")) await renderUsers();
      else if (path.startsWith("/productos")) await renderProducts();
      else if (path.startsWith("/pedidos")) await renderOrders();
      else if (path.startsWith("/envios")) await renderShipments();
      else await renderHome();
    } catch (err) {
      if (err.status === 401) return logout();
      view.innerHTML = `<div class="empty">${escapeHtml(err.message)}</div>`;
    }
    document.getElementById("sidebar").classList.remove("is-open");
  }

  window.addEventListener("hashchange", () => {
    if (!routePath().startsWith("/productos")) editProductId = null;
    render();
  });
  render();
})();
