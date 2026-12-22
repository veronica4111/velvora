document.addEventListener("DOMContentLoaded", function () {
  document.querySelectorAll(".show-password").forEach(function (button) {
    button.addEventListener("click", function () {
      var input = button.parentElement.querySelector("input");
      if (!input) return;
      input.type = input.type === "password" ? "text" : "password";
      var visible = input.type === "text";
      button.classList.toggle("is-visible", visible);
      button.setAttribute("aria-pressed", String(visible));
      button.setAttribute("aria-label", visible ? "Hide password" : "Show password");
    });
  });

  var login = document.getElementById("login-form");
  var adminLogin = document.getElementById("admin-login-form");
  var register = document.getElementById("register-form");
  var adminToggle = document.getElementById("show-admin-login");
  var customerToggle = document.getElementById("show-customer-login");
  var loginMessage = document.getElementById("auth-message");
  var adminMessage = document.getElementById("admin-auth-message");
  var requestedRedirect = new URLSearchParams(location.search).get("redirect");
  var orderRedirect = /^order\.html\?id=[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestedRedirect || "");
  var redirectTarget = ["checkout.html", "cart.html", "orders.html"].indexOf(requestedRedirect) >= 0
    ? requestedRedirect : (orderRedirect ? requestedRedirect : null);

  if (redirectTarget && loginMessage) {
    loginMessage.textContent = redirectTarget === "orders.html"
      ? "Please log in to view your orders."
      : orderRedirect
        ? "Please log in to view this order."
      : "Please log in to complete your order.";
  }

  function setPending(form, pending) {
    var submit = form.querySelector('[type="submit"]');
    if (submit) submit.disabled = pending;
  }

  async function signOutChecked() {
    var result = await window.velvoraDb.auth.signOut();
    if (result.error) throw result.error;
  }

  function showAdminLogin() {
    if (!login || !adminLogin) return;
    login.hidden = true;
    adminLogin.hidden = false;
    adminToggle.setAttribute("aria-expanded", "true");
    document.getElementById("admin-email").focus();
  }

  function showCustomerLogin() {
    if (!login || !adminLogin) return;
    adminLogin.hidden = true;
    login.hidden = false;
    adminToggle.setAttribute("aria-expanded", "false");
    document.getElementById("email").focus();
  }

  if (adminToggle) adminToggle.addEventListener("click", showAdminLogin);
  if (customerToggle) customerToggle.addEventListener("click", showCustomerLogin);

  if (new URLSearchParams(location.search).get("notice") === "admin-required" && adminLogin) {
    showAdminLogin();
    adminMessage.textContent = "Please sign in with an admin account to open the dashboard.";
  }

  if (login) {
    login.addEventListener("submit", async function (event) {
      event.preventDefault();
      loginMessage.textContent = "";
      setPending(login, true);
      try {
        var result = await window.velvoraDb.auth.signInWithPassword({
          email: document.getElementById("email").value.trim(),
          password: document.getElementById("password").value,
        });
        if (result.error || !result.data.user) {
          loginMessage.textContent = "Email or password is incorrect.";
          return;
        }
        var profile = await window.velvoraDb.from("profiles").select("role").eq("id", result.data.user.id).single();
        if (profile.error) {
          await signOutChecked();
          loginMessage.textContent = "Unable to verify this account. Please try again.";
          return;
        }
        if (profile.data.role === "admin") {
          await signOutChecked();
          loginMessage.textContent = "This is an admin account. Use “Login as Admin” below.";
          return;
        }
        await VelvoraStore.refreshSession();
        location.href = redirectTarget || "../index.html";
      } catch (error) {
        loginMessage.textContent = "Unable to sign in right now. Please try again.";
      } finally {
        setPending(login, false);
      }
    });
  }

  if (adminLogin) {
    adminLogin.addEventListener("submit", async function (event) {
      event.preventDefault();
      adminMessage.textContent = "";
      setPending(adminLogin, true);
      var genericError = "Admin ID, email or password is incorrect.";
      try {
        var adminEmail = document.getElementById("admin-email").value.trim();
        var adminPassword = document.getElementById("admin-password").value;
        var adminId = document.getElementById("admin-id").value.trim().toUpperCase();
        if (!adminEmail || !adminPassword || !adminId) {
          adminMessage.textContent = genericError;
          return;
        }
        var result = await window.velvoraDb.auth.signInWithPassword({
          email: adminEmail,
          password: adminPassword,
        });
        if (result.error || !result.data.user) {
          adminMessage.textContent = genericError;
          return;
        }
        var verified = await window.velvoraDb.rpc("verify_admin_login", { p_admin_id: adminId });
        if (verified.error || verified.data !== true) {
          await signOutChecked();
          adminMessage.textContent = genericError;
          return;
        }
        await VelvoraStore.refreshSession();
        location.href = "admin.html";
      } catch (error) {
        if (window.velvoraDb && window.velvoraDb.auth) {
          try { await signOutChecked(); }
          catch (signOutError) { console.error("Could not clear the failed admin login session.", signOutError); }
        }
        adminMessage.textContent = genericError;
      } finally {
        setPending(adminLogin, false);
      }
    });
  }

  if (register) {
    register.addEventListener("submit", async function (event) {
      event.preventDefault();
      var message = document.getElementById("auth-message");
      message.textContent = "";
      message.className = "error-text";
      var name = document.getElementById("name").value.trim();
      var email = document.getElementById("email").value.trim();
      var password = document.getElementById("password").value;
      var confirmation = document.getElementById("confirm-password").value;

      if (!name) { message.textContent = "Please enter your name."; return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { message.textContent = "Enter a valid email address."; return; }
      if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(password)) { message.textContent = "Password needs 8 characters, including a letter and a number."; return; }
      if (password !== confirmation) { message.textContent = "Passwords do not match."; return; }

      setPending(register, true);
      try {
        var result = await window.velvoraDb.auth.signUp({
          email: email,
          password: password,
          options: { data: { full_name: name } },
        });
        if (result.error) {
          var errorText = String(result.error.message || "").toLowerCase();
          message.textContent = /already registered|user already exists|already been registered/.test(errorText)
            ? "An account with this email is already registered."
            : "Unable to create your account right now. Please try again.";
          return;
        }
        if (result.data.user && Array.isArray(result.data.user.identities) && result.data.user.identities.length === 0) {
          message.textContent = "An account with this email is already registered.";
          return;
        }
        if (result.data.session) {
          await VelvoraStore.refreshSession();
          location.href = "../index.html";
          return;
        }
        message.className = "notice notice--success";
        message.textContent = "Check your email to confirm your account.";
      } catch (error) {
        message.textContent = "Unable to create your account right now. Please try again.";
      } finally {
        setPending(register, false);
      }
    });
  }
});
