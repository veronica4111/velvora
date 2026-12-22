document.addEventListener("DOMContentLoaded", function () {
  var root = document.getElementById("cart-view");
  if (root) root.innerHTML = '<div class="notice" role="status">Loading your basket...</div>';
  VelvoraStore.ready.then(function () { initializeCart(root); }).catch(function () {
    if (root) root.innerHTML = '<div class="notice notice--error" role="alert">Your basket could not be loaded. Please try again later.</div>';
  });
});

function initializeCart(root) {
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
    if (!rows.length) {
      root.innerHTML = '<div class="notice"><h2>Your basket is waiting for something lovely.</h2><a class="button" href="shop.html">Browse Shop</a></div>';
      return;
    }

    root.innerHTML = `<div class="cart-layout"><div>${rows
      .map(function (r) {
        return `<article class="cart-row">
          <img data-fallback src="${VelvoraStore.escapeHTML(VelvoraStore.productImageUrl(r.p.image, true))}" alt="">
          <div><h3><a href="product.html?id=${encodeURIComponent(r.p.id)}">${VelvoraStore.escapeHTML(r.p.name)}</a></h3><span>${Number(r.p.price)} EGP each</span></div>
          <div class="cart-qty"><button data-qty="-" data-id="${VelvoraStore.escapeHTML(r.p.id)}" aria-label="Decrease">−</button><span>${Number(r.qty)}</span><button data-qty="+" data-id="${VelvoraStore.escapeHTML(r.p.id)}" aria-label="Increase">+</button></div>
          <strong class="line-total">${Number(r.p.price) * Number(r.qty)} EGP</strong>
          <button class="remove" data-remove="${VelvoraStore.escapeHTML(r.p.id)}">Remove</button>
        </article>`;
      })
      .join("")}<button class="text-link clear-cart" id="clear-cart">Clear cart</button></div>
      <aside class="summary"><h2>Order Summary</h2>
        <div class="summary-line"><span>Subtotal</span><span>${Number(subtotal)} EGP</span></div>
        <div class="summary-line summary-total"><span>Total</span><span>${Number(subtotal)} EGP</span></div>
        <a class="button" href="checkout.html">Proceed to Checkout</a>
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
}
