document.addEventListener("DOMContentLoaded", function () {
  var root = document.getElementById("checkout-root");
  if (root) root.innerHTML = '<div class="notice" role="status">Loading checkout...</div>';
  VelvoraStore.ready.then(function () { initializeCheckout(root); }).catch(function () {
    if (root) root.innerHTML = '<div class="notice" role="alert">Checkout could not be loaded. Please try again later.</div>';
  });
});

function initializeCheckout(root) {
  var catalog = VelvoraStore.getProducts();
  var cart = VelvoraStore.getCart().filter(function (row) {
    return catalog.some(function (product) { return product.id === row.id && product.isActive; });
  });

  if (!root) {
    return;
  }

  function totals() {
    var sub = cart.reduce(function (n, r) {
      var p = catalog.find(function (x) {
        return x.id === r.id;
      });
      return n + (p && p.isActive ? p.price * r.qty : 0);
    }, 0);

    return { sub: sub, total: sub };
  }

  if (!cart.length) {
    root.innerHTML = '<div class="notice">Your cart is empty. <a class="text-link" href="shop.html">Browse the shop</a></div>';
    return;
  }

  var t = totals();
  root.innerHTML = `<div class="checkout-layout"><form id="checkout-form" class="checkout-form" novalidate>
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
        ? `<div class="summary-line"><span>${VelvoraStore.escapeHTML(p.name)} × ${r.qty}</span><span>${p.price * r.qty} EGP</span></div>`
        : "";
    })
    .join("")}
    <div class="summary-line"><span>Subtotal</span><span>${t.sub} EGP</span></div>
    <div class="summary-line"><strong>Total</strong><strong>${t.total} EGP</strong></div>
  </aside></div>`;

  var form = document.getElementById("checkout-form");
  form.addEventListener("submit", function (e) {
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

    var order = {
      number: "VLV-" + Date.now().toString().slice(-7),
      created: new Date().toISOString(),
      customer: {
        name: document.getElementById("full-name").value.trim(),
        email: document.getElementById("email").value.trim(),
        phone: document.getElementById("phone").value.trim(),
      },
      notes: document.getElementById("notes").value.trim(),
      status: "pending",
      items: cart.map(function (row) {
        var product = catalog.find(function (item) { return item.id === row.id; });
        return product ? { id: row.id, qty: row.qty, name: product.name, unitPrice: product.price } : null;
      }).filter(Boolean),
      total: t.sub,
    };

    VelvoraStore.saveOrder(order);
    VelvoraStore.clearCart();
    root.innerHTML = `<div class="notice notice--success">
      <p>Order confirmed! Your order number is <b>${VelvoraStore.escapeHTML(order.number)}</b>. Show this number at the bakery to collect your order and pay at pick-up.</p>
      <a class="button" href="../index.html">Back to home</a></div>`;
  });
}
