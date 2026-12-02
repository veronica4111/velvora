(function () {
  "use strict";

  var key = "velvora_";

  function read(name, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(key + name));
      return v === null ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }

  function write(name, value) {
    try {
      localStorage.setItem(key + name, JSON.stringify(value));
    } catch (e) {}
  }

  function cart() {
    return read("cart", []);
  }

  function notify() {
    document.dispatchEvent(new Event("velvora:change"));
  }

  window.VelvoraStore = {
    getCart: cart,
    addToCart: function (id, qty) {
      var c = cart();
      var row = c.find(function (x) {
        return x.id === id;
      });

      if (row) {
        row.qty = Math.min(10, row.qty + qty);
      } else {
        c.push({ id: id, qty: Math.min(10, qty) });
      }

      write("cart", c);
      notify();
    },
    updateQty: function (id, qty) {
      var c = cart();
      var r = c.find(function (x) {
        return x.id === id;
      });

      if (r) {
        r.qty = Math.max(1, Math.min(10, qty));
      }

      write("cart", c);
      notify();
    },
    removeFromCart: function (id) {
      write(
        "cart",
        cart().filter(function (x) {
          return x.id !== id;
        }),
      );
      notify();
    },
    clearCart: function () {
      write("cart", []);
      notify();
    },
    getCartCount: function () {
      return cart().reduce(function (a, x) {
        return a + x.qty;
      }, 0);
    },
    getUsers: function () {
      return read("users", []);
    },
    saveUser: function (user) {
      var a = read("users", []);
      a.push(user);
      write("users", a);
    },
    getSession: function () {
      return read("session", null);
    },
    setSession: function (user) {
      write("session", user);
      notify();
    },
    logout: function () {
      write("session", null);
      notify();
    },
    getOrders: function () {
      return read("orders", []);
    },
    saveOrder: function (order) {
      var a = read("orders", []);
      a.push(order);
      write("orders", a);
    },
    escapeHTML: function (s) {
      return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
        return {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        }[c];
      });
    },
  };
})();
