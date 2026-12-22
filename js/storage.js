(function () {
  "use strict";

  var key = "velvora_";
  ["users", "session", "orders", "messages", "subscribers", "product_overrides", "product_additions"].forEach(function (name) {
    try { localStorage.removeItem(key + name); } catch (e) {}
  });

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
      return true;
    } catch (e) {}
    return false;
  }

  var activeCartUserId = null;
  var cartOwnerInitialized = false;

  function cartStorageName(userId) {
    return userId ? "cart_user_" + userId : "cart";
  }

  function cart() {
    return read(cartStorageName(activeCartUserId), []);
  }

  function mergeGuestCartInto(userId) {
    var guestCart = read("cart", []);
    if (!Array.isArray(guestCart) || !guestCart.length) return;
    var userCart = read(cartStorageName(userId), []);
    if (!Array.isArray(userCart)) userCart = [];
    var mergedCart = [];
    userCart.concat(guestCart).forEach(function (item) {
      if (!item || typeof item.id !== "string" || !Number.isInteger(item.qty) || item.qty < 1) return;
      var existing = mergedCart.find(function (row) { return row.id === item.id; });
      if (existing) existing.qty = Math.min(10, existing.qty + item.qty);
      else mergedCart.push({ id: item.id, qty: Math.min(10, item.qty) });
    });
    if (!write(cartStorageName(userId), mergedCart)) return;
    try { localStorage.removeItem(key + "cart"); }
    catch (e) { write("cart", []); }
  }

  function switchCartOwner(userId) {
    var nextUserId = userId || null;
    if (!cartOwnerInitialized && nextUserId) {
      // Preserve the legacy cart without assigning its contents to a signed-in customer.
      try {
        var legacyCart = localStorage.getItem(key + "cart");
        if (legacyCart !== null) {
          localStorage.setItem(key + "cart_unassigned_" + Date.now(), legacyCart);
          localStorage.removeItem(key + "cart");
        }
      }
      catch (e) { write("cart", []); }
    }
    if (cartOwnerInitialized && activeCartUserId === nextUserId) return;
    if (cartOwnerInitialized && activeCartUserId === null && nextUserId) mergeGuestCartInto(nextUserId);
    activeCartUserId = nextUserId;
    cartOwnerInitialized = true;
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  var productCache = [];
  var sessionCache = null;
  var sessionWarning = "";

  function productImageUrl(value, inPages) {
    var path = String(value || "").trim();
    if (/^https:\/\//i.test(path)) return path;
    if (!path) path = "placeholder.svg";
    var assets = inPages ? "../assets/" : "assets/";
    return assets + (path.indexOf("../croissants/") === 0 ? "croissants/" + path.slice("../croissants/".length) : "images/" + path);
  }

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
    sessionWarning = "";
    var sessionResult = await window.velvoraDb.auth.getSession();
    if (sessionResult.error) throw sessionResult.error;
    var authSession = sessionResult.data.session;
    if (!authSession) {
      switchCartOwner(null);
      notify();
      return null;
    }

    var user = authSession.user;
    switchCartOwner(user.id);
    var profileResult = await window.velvoraDb.from("profiles")
      .select("full_name").eq("id", user.id).single();
    if (profileResult.error) throw profileResult.error;
    var adminResult = await window.velvoraDb.rpc("is_admin");
    if (adminResult.error) {
      console.error("Could not verify admin access.", adminResult.error);
      sessionWarning = "Your account is signed in, but staff access could not be verified. Please retry or contact an administrator.";
    }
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
    await refreshSession();
  });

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

      write(cartStorageName(activeCartUserId), c);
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

      write(cartStorageName(activeCartUserId), c);
      notify();
    },
    removeFromCart: function (id) {
      write(
        cartStorageName(activeCartUserId),
        cart().filter(function (x) {
          return x.id !== id;
        }),
      );
      notify();
    },
    clearCart: function () {
      write(cartStorageName(activeCartUserId), []);
      notify();
    },
    getCartCount: function () {
      return cart().reduce(function (a, x) {
        var product = productCache.find(function (item) { return item.id === x.id && item.isActive; });
        return a + (product ? x.qty : 0);
      }, 0);
    },
    getSession: function () { return sessionCache ? Object.assign({}, sessionCache) : null; },
    takeSessionWarning: function () {
      var warning = sessionWarning;
      sessionWarning = "";
      return warning;
    },
    refreshSession: refreshSession,
    logout: async function () {
      var result = await window.velvoraDb.auth.signOut();
      if (result.error) throw result.error;
      sessionCache = null;
      switchCartOwner(null);
      notify();
    },
    ready: ready,
    getProducts: function () { return clone(productCache); },
    productImageUrl: productImageUrl,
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
