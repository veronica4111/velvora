document.addEventListener("DOMContentLoaded", function () {
  var info = document.querySelector(".product-info");
  var catalogRoot = document.getElementById("catalog-product");
  var catalog = VelvoraStore.getProducts();

  if (!info && catalogRoot) {
    var id = new URLSearchParams(location.search).get("id");
    var product = catalog.find(function (item) { return item.id === id; });
    if (!product || !product.isActive) {
      location.replace("shop.html");
      return;
    }
    var safe = VelvoraStore.escapeHTML;
    catalogRoot.innerHTML = `<div class="breadcrumb"><a href="../index.html">Home</a> / <a href="shop.html">Shop</a> / ${safe(product.name)}</div>
      <div class="product-detail"><div class="gallery"><div class="gallery-main"><img id="main-image" src="../assets/images/${safe(product.image)}" alt="${safe(product.name)}"></div></div>
      <div class="product-info" data-id="${safe(product.id)}"><span class="eyebrow">${safe(product.category)}</span><h1>${safe(product.name)}</h1><p class="detail-price">${Number(product.price)} EGP</p><p class="product-description">${safe(product.description)}</p>
      <div class="buy-row"><div class="quantity"><button type="button" id="minus" aria-label="Decrease quantity">−</button><input id="qty" type="number" min="1" max="10" value="1" aria-label="Quantity"><button type="button" id="plus" aria-label="Increase quantity">+</button></div><div class="line-total">Total: <span id="total">${Number(product.price)} EGP</span></div></div><div class="detail-actions"><button class="button" id="detail-add" type="button">Add to Cart</button></div></div></div>`;
    info = catalogRoot.querySelector(".product-info");
  }
  if (!info) return;

  var id = info.dataset.id;
  var product = catalog.find(function (item) { return item.id === id; });
  if (!product || !product.isActive) {
    location.replace("shop.html");
    return;
  }
  var price = Number(product.price);
  var name = product.name;
  var main = document.getElementById("main-image");
  var q = document.getElementById("qty");
  var total = document.getElementById("total");
  var thumbs = document.querySelectorAll(".gallery-thumbs button");
  info.querySelector("h1").textContent = product.name;
  info.dataset.price = product.price;
  info.dataset.name = product.name;
  var category = info.querySelector(".eyebrow");
  if (category) category.textContent = product.category;
  var description = info.querySelector(".product-description") || Array.from(info.querySelectorAll("p")).find(function (p) { return !p.classList.contains("detail-price") && !p.classList.contains("allergens"); });
  if (description) description.textContent = product.description;
  var detailPrice = info.querySelector(".detail-price");
  if (detailPrice) detailPrice.textContent = price + " EGP";
  if (main) {
    main.src = "../assets/images/" + product.image;
    main.alt = product.name;
  }

  thumbs.forEach(function (button) {
    button.addEventListener("click", function () {
      main.src = button.dataset.src;
      thumbs.forEach(function (item) { item.classList.toggle("active", item === button); });
    });
  });
  function setQty(n) {
    n = Math.max(1, Math.min(10, parseInt(n, 10) || 1));
    q.value = n;
    total.textContent = n * price + " EGP";
  }
  document.getElementById("minus").addEventListener("click", function () { setQty(+q.value - 1); });
  document.getElementById("plus").addEventListener("click", function () { setQty(+q.value + 1); });
  q.addEventListener("change", function () { setQty(q.value); });
  document.getElementById("detail-add").addEventListener("click", function () {
    var quantity = Math.max(1, Math.min(10, +q.value || 1));
    VelvoraStore.addToCart(id, quantity);
    showToast(quantity + " × " + name + " added to your cart");
  });
});
