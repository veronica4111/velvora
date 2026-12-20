// DEMO ONLY: Admin IDs and roles are checked in client-side localStorage. This is not real security.
var ADMIN_IDS = ["VLV-ADMIN-001", "VLV-ADMIN-002"];

document.addEventListener("DOMContentLoaded", function () {
  document.querySelectorAll(".show-password").forEach(function (b) {
    b.addEventListener("click", function () {
      var input = b.parentElement.querySelector("input");

      if (input) {
        input.type = input.type === "password" ? "text" : "password";
        b.textContent = input.type === "password" ? "Show" : "Hide";
      }
    });
  });

  var login = document.getElementById("login-form");
  var reg = document.getElementById("register-form");
  var msg = document.getElementById("auth-message");
  var adminWrap = document.getElementById("admin-id-wrap");
  var adminInput = document.getElementById("admin-id");
  if (msg && new URLSearchParams(location.search).get("notice") === "admin-required") {
    msg.textContent = "Please sign in with an admin account to open the dashboard.";
  }

  function selectedRole() {
    var selected = document.querySelector('[name="account-type"]:checked');
    return selected ? selected.value : "customer";
  }

  function setRoleFields() {
    if (!adminWrap || !adminInput) return;
    var isAdmin = selectedRole() === "admin";
    adminWrap.hidden = !isAdmin;
    adminInput.disabled = !isAdmin;
    adminInput.required = isAdmin;
    adminInput.value = isAdmin ? adminInput.value : "";
    adminWrap.querySelector(".error-text").textContent = "";
  }

  document.querySelectorAll('[name="account-type"]').forEach(function (radio) {
    radio.addEventListener("change", setRoleFields);
  });
  setRoleFields();

  if (login) {
    login.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = document.getElementById("email").value.trim().toLowerCase();
      var pass = document.getElementById("password").value;
      var role = selectedRole();
      var adminId = adminInput ? adminInput.value.trim().toUpperCase() : "";
      var user = VelvoraStore.getUsers().find(function (u) {
        return u.email === email && u.password === pass;
      });

      if (!user) {
        msg.textContent = "Email or password is incorrect.";
        return;
      }

      var storedRole = user.role || "customer";
      if (storedRole !== role) {
        msg.textContent = role === "admin"
          ? "This account is not registered as an admin. Choose Customer to continue."
          : "This is an admin account. Choose Admin to continue.";
        return;
      }
      if (role === "admin" && (!ADMIN_IDS.includes(adminId) || user.adminId !== adminId)) {
        msg.textContent = "Admin ID does not match this admin account.";
        return;
      }

      var session = { name: user.name, email: user.email, role: storedRole };
      if (storedRole === "admin") session.adminId = user.adminId;
      VelvoraStore.setSession(session);
      location.href = storedRole === "admin" ? "admin.html" : "../index.html";
    });
  }

  if (reg) {
    reg.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = document.getElementById("name").value.trim();
      var email = document.getElementById("email").value.trim().toLowerCase();
      var pass = document.getElementById("password").value;
      var confirm = document.getElementById("confirm-password").value;
      var role = selectedRole();
      var adminId = adminInput ? adminInput.value.trim().toUpperCase() : "";

      if (!name) {
        msg.textContent = "Please enter your name.";
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        msg.textContent = "Enter a valid email address.";
        return;
      }
      if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(pass)) {
        msg.textContent = "Password needs 8 characters, including a letter and a number.";
        return;
      }
      if (pass !== confirm) {
        msg.textContent = "Passwords do not match.";
        return;
      }
      if (role === "admin") {
        if (!ADMIN_IDS.includes(adminId)) {
          msg.textContent = "That Admin ID is not on the approved demo list.";
          return;
        }
        if (VelvoraStore.getUsers().some(function (u) {
          return (u.role || "customer") === "admin" && u.adminId === adminId;
        })) {
          msg.textContent = "That Admin ID is already used by another admin account.";
          return;
        }
      }
      if (
        VelvoraStore.getUsers().some(function (u) {
          return u.email === email;
        })
      ) {
        msg.textContent = "An account with that email already exists.";
        return;
      }

      var user = { name: name, email: email, password: pass, role: role };
      if (role === "admin") user.adminId = adminId;
      VelvoraStore.saveUser(user);
      var session = { name: name, email: email, role: role };
      if (role === "admin") session.adminId = adminId;
      VelvoraStore.setSession(session);
      location.href = role === "admin" ? "admin.html" : "../index.html";
    });
  }
});
