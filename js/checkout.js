document.addEventListener("DOMContentLoaded", function () {
  var root = document.getElementById("checkout-root");
  if (root) root.innerHTML = '<div class="notice" role="status">Loading checkout...</div>';
  VelvoraStore.ready.then(function () { initializeCheckout(root); }).catch(function () {
    if (root) root.innerHTML = '<div class="notice" role="alert">Checkout could not be loaded. Please try again later.</div>';
  });
});

function initializeCheckout(root) {
  var catalog = VelvoraStore.getProducts();
  var cart = VelvoraStore.getCart().map(function (row) {
    return { id: String(row && row.id || ""), qty: Number(row && row.qty) };
  }).filter(function (row) {
    return Number.isInteger(row.qty) && row.qty >= 1 && row.qty <= 10 &&
      catalog.some(function (product) { return product.id === row.id && product.isActive; });
  });

  if (!root) {
    return;
  }

  function totals() {
    var sub = cart.reduce(function (n, r) {
      var p = catalog.find(function (x) {
        return x.id === r.id;
      });
      return n + (p && p.isActive ? Number(p.price) * Number(r.qty) : 0);
    }, 0);

    return { sub: sub, total: sub };
  }

  if (!cart.length) {
    root.innerHTML = '<div class="notice">Your cart is empty. <a class="text-link" href="shop.html">Browse the shop</a></div>';
    return;
  }

  var session = VelvoraStore.getSession();
  if (!session) {
    root.innerHTML = "";
    location.replace("login.html?redirect=checkout.html");
    return;
  }

  var t = totals();
  root.innerHTML = `<div class="checkout-layout"><form id="checkout-form" class="checkout-form" novalidate>
    <div id="checkout-message" class="notice notice--error" aria-live="polite" hidden></div>
    <h2>Your details</h2>
    <div class="form-field"><label for="full-name">Full name</label><input id="full-name" required autocomplete="name"><small class="error-text"></small></div>
    <div class="form-field"><label for="email">Email</label><input id="email" type="email" required autocomplete="email"><small class="error-text"></small></div>
    <div class="form-field"><label for="phone">Egyptian phone</label><input id="phone" type="tel" required placeholder="01XXXXXXXXX"><small class="error-text"></small></div>
    <div class="form-field"><label for="notes">Notes (optional)</label><textarea id="notes" rows="3"></textarea></div>
    <p class="notice">This is a pick-up order. Collect it at the bakery with your order number and pay there.</p>

    <button class="button" type="submit">Place Order · ${t.total} EGP</button>
  </form><aside class="checkout-summary"><h2>Your order</h2>${cart
    .map(function (r) {
      var p = catalog.find(function (x) {
        return x.id === r.id;
      });
      return p && p.isActive
        ? `<div class="summary-line"><span>${VelvoraStore.escapeHTML(p.name)} × ${Number(r.qty)}</span><span>${Number(p.price) * Number(r.qty)} EGP</span></div>`
        : "";
    })
    .join("")}
    <div class="summary-line"><span>Subtotal</span><span>${t.sub} EGP</span></div>
    <div class="summary-line"><strong>Total</strong><strong>${t.total} EGP</strong></div>
  </aside></div>`;

  document.getElementById("full-name").value = session.name || "";
  document.getElementById("email").value = session.email || "";
  var form = document.getElementById("checkout-form");
  var message = document.getElementById("checkout-message");
  var submit = form.querySelector('[type="submit"]');
  var submitLabel = submit.textContent;

  function watchOrder(orderId) {
    var statusRoot = document.getElementById("order-status-view");
    var timer = null;
    var stopped = false;
    var steps = ["pending", "confirmed", "preparing", "ready_for_pickup"];

    function stop() {
      stopped = true;
      if (timer) clearInterval(timer);
      timer = null;
    }

    async function refreshStatus() {
      if (stopped || document.hidden) return;
      try {
        var result = await window.velvoraDb.from("orders")
          .select("order_number,status,total,created_at").eq("id", orderId).single();
        if (result.error || !result.data) throw result.error || new Error("Order status unavailable.");
        var order = result.data;
        var index = steps.indexOf(order.status);
        var finalState = order.status === "picked_up" || order.status === "cancelled";
        var progress = steps.map(function (status, stepIndex) {
          var classes = stepIndex === index ? " order-step-current" : (index >= 0 && stepIndex < index ? " order-step-done" : "");
          return '<span class="order-step' + classes + '">' + VelvoraStore.escapeHTML(VelvoraStore.statusLabel(status)) + "</span>";
        }).join("");
        statusRoot.innerHTML = '<p><span class="status-pill">Status: ' + VelvoraStore.escapeHTML(VelvoraStore.statusLabel(order.status)) +
          '</span></p>' + (finalState
            ? '<p class="order-final-state">' + VelvoraStore.escapeHTML(VelvoraStore.statusLabel(order.status)) + "</p>"
            : '<div class="order-progress" aria-label="Order progress">' + progress + "</div>") +
          (order.status === "ready_for_pickup" ? '<p class="notice notice--success">Your order is ready! Come to the bakery, show your order number and pay at pick-up.</p>' : "");
        if (finalState) stop();
      } catch (error) {
        statusRoot.innerHTML = '<p class="notice notice--error" role="alert">Order status could not be loaded. We will try again.</p>';
      }
    }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        if (timer) clearInterval(timer);
        timer = null;
      } else if (!stopped) {
        refreshStatus();
        if (!timer) timer = setInterval(refreshStatus, 20000);
      }
    });
    refreshStatus();
    if (!document.hidden) timer = setInterval(refreshStatus, 20000);
  }

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    var ok = true;

    form.querySelectorAll(".form-field").forEach(function (field) {
      var input = field.querySelector("input");
      var msg = field.querySelector(".error-text");

      if (!input || !msg) {
        return;
      }

      var val = input.value.trim();
      var err = "";

      if (input.required && !val) {
        err = "This field is required.";
      }
      if (input.id === "email" && val && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
        err = "Enter a valid email.";
      }
      if (input.id === "phone" && val && !/^(\+?20|0)?1[0125]\d{8}$/.test(val.replace(/[\s-]/g, ""))) {
        err = "Enter a valid Egyptian mobile number.";
      }

      msg.textContent = err;

      if (err) {
        ok = false;
      }
    });

    if (!ok) {
      return;
    }

    message.hidden = true;
    submit.disabled = true;
    submit.textContent = "Placing order…";
    try {
      var result = await window.velvoraDb.rpc("place_order", {
        p_customer_name: document.getElementById("full-name").value.trim(),
        p_customer_phone: document.getElementById("phone").value.trim(),
        p_customer_email: document.getElementById("email").value.trim(),
        p_notes: document.getElementById("notes").value.trim() || "",
        p_items: cart.map(function (row) { return { product_id: row.id, quantity: row.qty }; }),
      });
      if (result.error) {
        var errorText = String(result.error.message || "");
        if (/log in/i.test(errorText) || Number(result.error.status) === 401) {
          location.replace("login.html?redirect=checkout.html");
          return;
        }
        message.textContent = errorText || "Your order could not be placed. Please try again.";
        message.hidden = false;
        submit.disabled = false;
        submit.textContent = submitLabel;
        return;
      }
      if (!result.data || !result.data.id || !result.data.order_number || result.data.total === undefined || result.data.total === null) {
        message.textContent = "Your order could not be placed. Please try again.";
        message.hidden = false;
        submit.disabled = false;
        submit.textContent = submitLabel;
        return;
      }

      VelvoraStore.clearCart();
      root.innerHTML = `<div class="notice notice--success"><h1>Order confirmed!</h1>
        <h2>${VelvoraStore.escapeHTML(result.data.order_number)}</h2>
        <p>Show this number at the bakery to collect your order and pay at pick-up. Please keep it.</p>
        <p>Total: ${VelvoraStore.escapeHTML(result.data.total)} EGP</p>
        <div id="order-status-view" aria-live="polite"><p class="notice" role="status">Loading order status...</p></div>
        <a class="button" href="orders.html">My orders</a>
        <a class="button" href="../index.html">Back to home</a></div>`;
      watchOrder(result.data.id);
    } catch (error) {
      message.textContent = "Your order could not be placed. Please try again.";
      message.hidden = false;
      submit.disabled = false;
      submit.textContent = submitLabel;
    }
  });
}
