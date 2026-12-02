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

  if (login) {
    login.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = document.getElementById("email").value.trim().toLowerCase();
      var pass = document.getElementById("password").value;
      var user = VelvoraStore.getUsers().find(function (u) {
        return u.email === email && u.password === pass;
      });

      if (!user) {
        msg.textContent = "Email or password is incorrect.";
        return;
      }

      VelvoraStore.setSession({ name: user.name, email: user.email });
      location.href = "../index.html";
    });
  }

  if (reg) {
    reg.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = document.getElementById("name").value.trim();
      var email = document.getElementById("email").value.trim().toLowerCase();
      var pass = document.getElementById("password").value;
      var confirm = document.getElementById("confirm-password").value;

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
      if (
        VelvoraStore.getUsers().some(function (u) {
          return u.email === email;
        })
      ) {
        msg.textContent = "An account with that email already exists.";
        return;
      }

      VelvoraStore.saveUser({ name: name, email: email, password: pass });
      VelvoraStore.setSession({ name: name, email: email });
      location.href = "../index.html";
    });
  }
});
