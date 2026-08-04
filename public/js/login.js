(() => {
  if (Session.user && Session.token) {
    location.replace(Session.panelFor(Session.user.role));
    return;
  }

  const loginForm = document.getElementById("login-form");
  const registerForm = document.getElementById("register-form");
  const tabs = document.querySelectorAll(".auth-tab");
  const veredaField = document.getElementById("vereda-field");

  function showTab(tab) {
    tabs.forEach((t) => t.classList.toggle("is-active", t.dataset.tab === tab));
    loginForm.hidden = tab !== "login";
    registerForm.hidden = tab !== "register";
    history.replaceState(null, "", tab === "register" ? "#registro" : "#login");
  }

  tabs.forEach((t) => t.addEventListener("click", () => showTab(t.dataset.tab)));
  if (location.hash === "#registro") showTab("register");

  document.querySelectorAll('input[name="role"]').forEach((r) => {
    r.addEventListener("change", () => {
      veredaField.hidden = document.querySelector('input[name="role"]:checked').value !== "productor";
    });
  });

  async function enter(email, password) {
    try {
      const data = await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      Session.set(data.token, data.user);
      toast(`Hola, ${data.user.name.split(" ")[0]}`);
      location.href = Session.panelFor(data.user.role);
    } catch (err) {
      toast(err.message, "err");
    }
  }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(loginForm);
    await enter(fd.get("email"), fd.get("password"));
  });

  registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(registerForm);
    try {
      const data = await api("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name: fd.get("name"),
          email: fd.get("email"),
          password: fd.get("password"),
          phone: fd.get("phone"),
          role: fd.get("role"),
          vereda: fd.get("vereda"),
        }),
      });
      Session.set(data.token, data.user);
      toast("Cuenta creada");
      location.href = Session.panelFor(data.user.role);
    } catch (err) {
      toast(err.message, "err");
    }
  });

  document.querySelectorAll("[data-demo]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const email = btn.dataset.demo;
      const password = email.startsWith("admin") ? "admin123" : "campo123";
      enter(email, password);
    });
  });
})();
