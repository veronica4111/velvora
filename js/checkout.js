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

    return {
      sub: sub,
      delivery: sub > VelvoraStore.getSettings().free_delivery_threshold ? 0 : VelvoraStore.getSettings().delivery_fee,
      total: sub + (sub > VelvoraStore.getSettings().free_delivery_threshold ? 0 : VelvoraStore.getSettings().delivery_fee),
    };
  }

  if (!cart.length) {
    root.innerHTML = '<div class="notice">Your cart is empty. <a class="text-link" href="shop.html">Browse the shop</a></div>';
    return;
  }

  var t = totals();
  root.innerHTML = `<div class="checkout-layout"><form id="checkout-form" class="checkout-form" novalidate>
    <h2>Delivery details</h2>
    <div class="form-field"><label for="full-name">Full name</label><input id="full-name" required autocomplete="name"><small class="error-text"></small></div>
    <div class="form-field"><label for="email">Email</label><input id="email" type="email" required autocomplete="email"><small class="error-text"></small></div>
    <div class="form-field"><label for="phone">Egyptian phone</label><input id="phone" type="tel" required placeholder="01XXXXXXXXX"><small class="error-text"></small></div>
    <div class="form-field"><label for="address">Address</label><input id="address" required autocomplete="street-address"><small class="error-text"></small></div>
    <div class="form-field"><label for="city">City</label><input id="city" required><small class="error-text"></small></div>
    <div class="form-field"><label for="notes">Notes (optional)</label><textarea id="notes" rows="3"></textarea></div>
    <h2>Payment method</h2>
    <div class="radio-list">
      <label><input type="radio" name="payment" value="Cash on Delivery" checked> Cash on Delivery</label>
      <label><input type="radio" name="payment" value="Credit/Debit Card"> Credit/Debit Card (UI only)</label>
      <label><input type="radio" name="payment" value="Mobile Wallet"> Mobile Wallet</label>
    </div>
    <div id="card-fields" class="card-fields">
      <div class="form-field"><label for="card-number">Card number</label><input id="card-number" inputmode="numeric" placeholder="16 digit card number"><small class="error-text"></small></div>
      <div class="form-field"><label for="card-expiry">Expiry (MM/YY)</label><input id="card-expiry" placeholder="MM/YY"><small class="error-text"></small></div>
    </div>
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
    <div class="summary-line"><span>Delivery</span><span>${t.delivery ? t.delivery + " EGP" : "Free"}</span></div>
    <div class="summary-line"><strong>Total</strong><strong>${t.total} EGP</strong></div>
  </aside></div>`;

  var form = document.getElementById("checkout-form");
  var card = document.getElementById("card-fields");

  form.addEventListener("change", function (e) {
    if (e.target.name === "payment") {
      card.classList.toggle("visible", e.target.value === "Credit/Debit Card");
    }
  });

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
      if (input.id === "card-number" && card.classList.contains("visible") && !/^\d{16}$/.test(val.replace(/\s/g, ""))) {
        err = "Enter a 16 digit card number.";
      }
      if (input.id === "card-expiry" && card.classList.contains("visible") && !/^\d{2}\/\d{2}$/.test(val)) {
        err = "Use MM/YY format.";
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
        address: document.getElementById("address").value.trim(),
        city: document.getElementById("city").value.trim(),
      },
      payment: form.querySelector('[name=payment]:checked').value,
      notes: document.getElementById("notes").value.trim(),
      subtotal: t.sub,
      deliveryFee: t.delivery,
      status: "pending",
      items: cart.map(function (row) {
        var product = catalog.find(function (item) { return item.id === row.id; });
        return product ? { id: row.id, qty: row.qty, name: product.name, unitPrice: product.price } : null;
      }).filter(Boolean),
      total: t.total,
    };

    VelvoraStore.saveOrder(order);
    VelvoraStore.clearCart();
    root.innerHTML = `<div class="notice notice--success"><h1>Order confirmed!</h1>
      <p>Thank you, ${VelvoraStore.escapeHTML(order.customer.name)}! Your order number is <strong>${order.number}</strong>.</p>
      <a class="button" href="../index.html">Back to home</a></div>`;
  });
}
