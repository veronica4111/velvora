document.addEventListener("DOMContentLoaded", function () {
  var root = document.getElementById("cart-view");

  function render() {
    if (!root) {
      return;
    }

    var cart = VelvoraStore.getCart();
    var catalog = VelvoraStore.getProducts();
    var rows = cart
      .map(function (r) {
        var p = catalog.find(function (x) {
          return x.id === r.id;
        });
        return p && p.isActive ? { p: p, qty: r.qty } : null;
      })
      .filter(Boolean);
    var subtotal = rows.reduce(function (n, r) {
      return n + r.p.price * r.qty;
    }, 0);
    var delivery = subtotal === 0 || subtotal > 500 ? 0 : 50;

    if (!rows.length) {
      root.innerHTML = '<div class="notice"><h2>Your basket is waiting for something lovely.</h2><a class="button" href="shop.html">Browse Shop</a></div>';
      return;
    }

    root.innerHTML = `<div class="cart-layout"><div>${rows
      .map(function (r) {
        return `<article class="cart-row">
          <img data-fallback src="../assets/images/${VelvoraStore.escapeHTML(r.p.image)}" alt="">
          <div><h3><a href="product-${encodeURIComponent(r.p.id)}.html">${VelvoraStore.escapeHTML(r.p.name)}</a></h3><span>${r.p.price} EGP each</span></div>
          <div class="cart-qty"><button data-qty="-" data-id="${r.p.id}" aria-label="Decrease">−</button><span>${r.qty}</span><button data-qty="+" data-id="${r.p.id}" aria-label="Increase">+</button></div>
          <strong class="line-total">${r.p.price * r.qty} EGP</strong>
          <button class="remove" data-remove="${r.p.id}">Remove</button>
        </article>`;
      })
      .join("")}<button class="text-link clear-cart" id="clear-cart">Clear cart</button></div>
      <aside class="summary"><h2>Order Summary</h2>
        <div class="summary-line"><span>Subtotal</span><span>${subtotal} EGP</span></div>
        <div class="summary-line"><span>Delivery</span><span>${delivery ? delivery + " EGP" : "Free"}</span></div>
        <div class="summary-line summary-total"><span>Total</span><span>${subtotal + delivery} EGP</span></div>
        <a class="button" href="checkout.html">Proceed to Checkout</a>
        <p class="footer-note">Free delivery on orders over 500 EGP.</p>
      </aside></div>`;
  }

  root.addEventListener("click", function (e) {
    var b = e.target.closest("[data-qty]");
    var r = e.target.closest("[data-remove]");

    if (b) {
      var item = VelvoraStore.getCart().find(function (x) {
        return x.id === b.dataset.id;
      });
      VelvoraStore.updateQty(b.dataset.id, item.qty + (b.dataset.qty === "+" ? 1 : -1));
      render();
    }

    if (r) {
      VelvoraStore.removeFromCart(r.dataset.remove);
      render();
    }

    if (e.target.id === "clear-cart") {
      VelvoraStore.clearCart();
      render();
    }
  });

  document.addEventListener("velvora:change", render);
  render();
});
