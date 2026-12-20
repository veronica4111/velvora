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

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function products() {
    var base = clone(window.PRODUCTS || []);
    var overrides = read("product_overrides", {});
    var additions = read("product_additions", []);
    return base.map(function (product) {
      var merged = Object.assign({}, product, overrides[product.id] || {});
      merged.isActive = merged.isActive !== false;
      merged.isAddition = false;
      return merged;
    }).concat(additions.map(function (product) {
      var merged = Object.assign({}, product, overrides[product.id] || {});
      merged.isActive = merged.isActive !== false;
      merged.isAddition = true;
      return merged;
    }));
  }

  function notify() {
    document.dispatchEvent(new Event("velvora:change"));
  }

  // Data-service boundary: browser keys map to users, carts/cart_items, orders/order_items,
  // contact_messages, newsletter_subscribers, and products in the planned SQLite contract.
  // Checkout keeps its existing camelCase JSON shape (deliveryFee/unitPrice) for this frontend demo.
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
      if (!window.PRODUCTS) {
        return cart().reduce(function (a, x) { return a + x.qty; }, 0);
      }
      var catalog = products();
      return cart().reduce(function (a, x) {
        var product = catalog.find(function (item) { return item.id === x.id && item.isActive; });
        return a + (product ? x.qty : 0);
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
    updateOrderStatus: function (number, status) {
      var orders = read("orders", []);
      var order = orders.find(function (item) { return item.number === number || item.order_number === number; });
      if (!order) return false;
      order.status = status;
      write("orders", orders);
      return true;
    },
    getProducts: products,
    saveProduct: function (product) {
      var base = window.PRODUCTS || [];
      var isExisting = base.some(function (item) { return item.id === product.id; });
      if (isExisting) {
        var overrides = read("product_overrides", {});
        overrides[product.id] = Object.assign({}, overrides[product.id] || {}, product);
        write("product_overrides", overrides);
      } else {
        var additions = read("product_additions", []);
        var index = additions.findIndex(function (item) { return item.id === product.id; });
        if (index < 0) additions.push(product); else additions[index] = Object.assign({}, additions[index], product);
        write("product_additions", additions);
      }
      return true;
    },
    getMessages: function () { return read("messages", []); },
    saveMessage: function (message) {
      var messages = read("messages", []);
      messages.push(message);
      write("messages", messages);
    },
    deleteMessage: function (id) {
      write("messages", read("messages", []).filter(function (item) { return item.id !== id; }));
    },
    getSubscribers: function () { return read("subscribers", []); },
    saveSubscriber: function (email, date) {
      email = String(email || "").trim().toLowerCase();
      if (!email) return false;
      var subscribers = read("subscribers", []);
      if (subscribers.some(function (item) { return String(typeof item === "string" ? item : item.email).toLowerCase() === email; })) return false;
      subscribers.push({ email: email, subscribedAt: date || new Date().toISOString() });
      write("subscribers", subscribers);
      return true;
    },
    deleteSubscriber: function (email) {
      write("subscribers", read("subscribers", []).filter(function (item) { return (typeof item === "string" ? item : item.email) !== email; }));
    },
    loadDemoData: function () {
      var orders = read("orders", []);
      var demoRows = [
        { number: "VLV-DEMO-001", created: "2026-12-01T10:00:00.000Z", customer: { name: "Demo Customer", email: "demo.customer@example.test", phone: "01012345678", address: "12 Demo Street", city: "Cairo" }, payment: "Cash on Delivery", items: [{ id: "classic-butter", qty: 2, name: "Classic Butter Croissant", unitPrice: 150 }], subtotal: 300, deliveryFee: 50, total: 350, status: "pending" },
        { number: "VLV-DEMO-002", created: "2026-12-02T12:30:00.000Z", customer: { name: "Sample Guest", email: "guest@example.test", phone: "01098765432", address: "8 Sample Avenue", city: "Giza" }, payment: "Mobile Wallet", items: [{ id: "pistachio", qty: 3, name: "Pistachio Croissant", unitPrice: 220 }], subtotal: 660, deliveryFee: 0, total: 660, status: "confirmed" },
        { number: "VLV-DEMO-003", created: "2026-12-03T15:15:00.000Z", customer: { name: "Nadia Example", email: "nadia@example.test", phone: "01112345678", address: "4 Garden Road", city: "Alexandria" }, payment: "Credit/Debit Card", items: [{ id: "mini-box", qty: 1, name: "Mini Croissant Box (6)", unitPrice: 360 }], subtotal: 360, deliveryFee: 50, total: 410, status: "preparing" }
      ];
      demoRows.forEach(function (order) {
        if (!orders.some(function (item) { return item.number === order.number; })) orders.push(order);
      });
      write("orders", orders);
      var messages = read("messages", []);
      if (!messages.some(function (item) { return item.id === "demo-message-1"; })) messages.push({ id: "demo-message-1", name: "Demo Visitor", email: "visitor@example.test", message: "Do you offer same-day delivery?", date: "2026-12-04T09:10:00.000Z" });
      if (!messages.some(function (item) { return item.id === "demo-message-2"; })) messages.push({ id: "demo-message-2", name: "Sample Customer", email: "customer@example.test", message: "Could you tell me about allergens?", date: "2026-12-05T10:20:00.000Z" });
      write("messages", messages);
      this.saveSubscriber("demo.newsletter@example.test", "2026-12-04T08:00:00.000Z");
      this.saveSubscriber("sample.subscriber@example.test", "2026-12-05T08:30:00.000Z");
      return true;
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
