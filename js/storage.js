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

  var productCache = [];
  var settingsCache = { free_delivery_threshold: 500, delivery_fee: 50 };
  var sessionCache = null;

  async function loadProductCache() {
    var productResult = await window.velvoraDb.from("products")
      .select("id, category_id, name, description, price, image, gallery, ingredients, allergens, best_seller, is_active, categories(name)");
    if (productResult.error) throw productResult.error;
    productCache = (productResult.data || []).map(function (row) {
      return {
        id: row.id, name: row.name,
        category: row.categories ? row.categories.name : "",
        price: Number(row.price), image: row.image,
        gallery: row.gallery || [], description: row.description || "",
        ingredients: row.ingredients || [], allergens: row.allergens || "",
        bestSeller: !!row.best_seller, isActive: !!row.is_active,
      };
    });
  }

  async function refreshSession() {
    sessionCache = null;
    var sessionResult = await window.velvoraDb.auth.getSession();
    if (sessionResult.error) throw sessionResult.error;
    var authSession = sessionResult.data.session;
    if (!authSession) {
      notify();
      return null;
    }

    var user = authSession.user;
    var profileResult = await window.velvoraDb.from("profiles")
      .select("full_name").eq("id", user.id).single();
    if (profileResult.error) throw profileResult.error;
    var adminResult = await window.velvoraDb.rpc("is_admin");
    sessionCache = {
      name: profileResult.data.full_name || (user.user_metadata && user.user_metadata.full_name) || "",
      email: user.email || "",
      role: !adminResult.error && adminResult.data === true ? "admin" : "customer",
    };
    notify();
    return Object.assign({}, sessionCache);
  }
  var ready = Promise.resolve().then(async function () {
    if (!window.velvoraDb) throw new Error("Supabase is not configured.");
    await loadProductCache();
    var settingsResult = await window.velvoraDb.from("store_settings")
      .select("key, value").in("key", ["free_delivery_threshold", "delivery_fee"]);
    if (settingsResult.error) throw settingsResult.error;
    (settingsResult.data || []).forEach(function (row) {
      settingsCache[row.key] = Number(row.value);
    });
    await refreshSession();
  });

  function notify() {
    document.dispatchEvent(new Event("velvora:change"));
  }

  // Data-service boundary: browser keys map to users, carts/cart_items, orders/order_items,
  // contact_messages, newsletter_subscribers, and the Supabase product catalog.
  // Checkout keeps a compact camelCase order shape for the local pickup-order demo.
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
        var product = productCache.find(function (item) { return item.id === x.id && item.isActive; });
        return a + (product ? x.qty : 0);
      }, 0);
    },
    getUsers: function () { return []; },
    getSession: function () { return sessionCache ? Object.assign({}, sessionCache) : null; },
    refreshSession: refreshSession,
    logout: async function () {
      var result = await window.velvoraDb.auth.signOut();
      if (result.error) throw result.error;
      sessionCache = null;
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
    ready: ready,
    getProducts: function () { return clone(productCache); },
    getSettings: function () { return Object.assign({}, settingsCache); },
    reloadProducts: async function () {
      await loadProductCache();
      notify();
    },
    statusLabel: function (status) {
      var labels = {
        pending: "Received",
        confirmed: "Confirmed",
        preparing: "Being prepared",
        ready_for_pickup: "Ready for pickup",
        picked_up: "Picked up",
        cancelled: "Cancelled",
      };
      return labels[status] || String(status || "");
    },
    saveProduct: function (product) {
      var index = productCache.findIndex(function (item) { return item.id === product.id; });
      if (index < 0) productCache.push(Object.assign({}, product));
      else productCache[index] = Object.assign({}, productCache[index], product);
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
        { number: "VLV-DEMO-001", created: "2026-12-01T10:00:00.000Z", customer: { name: "Demo Customer", email: "demo.customer@example.test", phone: "01012345678" }, notes: "", items: [{ id: "classic-butter", qty: 2, name: "Classic Butter Croissant", unitPrice: 150 }], total: 300, status: "pending" },
        { number: "VLV-DEMO-002", created: "2026-12-02T12:30:00.000Z", customer: { name: "Sample Guest", email: "guest@example.test", phone: "01098765432" }, notes: "", items: [{ id: "pistachio", qty: 3, name: "Pistachio Croissant", unitPrice: 220 }], total: 660, status: "confirmed" },
        { number: "VLV-DEMO-003", created: "2026-12-03T15:15:00.000Z", customer: { name: "Nadia Example", email: "nadia@example.test", phone: "01112345678" }, notes: "", items: [{ id: "mini-box", qty: 1, name: "Mini Croissant Box (6)", unitPrice: 360 }], total: 360, status: "preparing" }
      ];
      demoRows.forEach(function (order) {
        if (!orders.some(function (item) { return item.number === order.number; })) orders.push(order);
      });
      write("orders", orders);
      var messages = read("messages", []);
      if (!messages.some(function (item) { return item.id === "demo-message-1"; })) messages.push({ id: "demo-message-1", name: "Demo Visitor", email: "visitor@example.test", message: "Can I collect my order in the afternoon?", date: "2026-12-04T09:10:00.000Z" });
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

  if (window.velvoraDb && window.velvoraDb.auth) {
    window.velvoraDb.auth.onAuthStateChange(function () {
      setTimeout(function () {
        refreshSession().catch(function () {
          sessionCache = null;
          notify();
        });
      }, 0);
    });
  }
})();
