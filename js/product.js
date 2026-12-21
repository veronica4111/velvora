document.addEventListener("DOMContentLoaded", function () {
  var root = document.getElementById("catalog-product");
  if (root) root.innerHTML = '<div class="notice" role="status">Loading product...</div>';
  VelvoraStore.ready.then(function () { initializeProduct(root); }).catch(function () {
    if (root) root.innerHTML = '<div class="notice" role="alert">Product details could not be loaded. Please try again later.</div>';
  });
});

function initializeProduct(root) {
  var catalog = VelvoraStore.getProducts();
  var id = root ? new URLSearchParams(location.search).get("id") : null;
  var product = catalog.find(function (item) { return item.id === id && item.isActive; });
  if (!product) { location.replace("shop.html"); return; }

  var safe = VelvoraStore.escapeHTML;
  function imagePath(path) {
    path = String(path || "placeholder.svg");
    return "../assets/" + (path.indexOf("../") === 0 ? path.slice(3) : "images/" + path);
  }
  var gallery = (product.gallery && product.gallery.length ? product.gallery : [product.image]).filter(Boolean);
  var related = catalog.filter(function (item) { return item.isActive && item.category === product.category && item.id !== product.id; }).slice(0, 4);
  root.innerHTML = `<div class="breadcrumb"><a href="../index.html">Home</a> / <a href="shop.html?category=${encodeURIComponent(product.category)}">${safe(product.category)}</a> / ${safe(product.name)}</div>
    <div class="product-detail"><div class="gallery"><div class="gallery-main"><img id="main-image" data-fallback src="${safe(imagePath(gallery[0]))}" alt="${safe(product.name)}"></div>
    ${gallery.length > 1 ? `<div class="gallery-thumbs">${gallery.map(function (image, index) { return `<button type="button" class="${index === 0 ? "active" : ""}" data-src="${safe(imagePath(image))}" aria-label="View product image ${index + 1}"><img src="${safe(imagePath(image))}" alt=""></button>`; }).join("")}</div>` : ""}</div>
    <div class="product-info" data-id="${safe(product.id)}"><span class="eyebrow">${safe(product.category)}</span><h1>${safe(product.name)}</h1><p class="detail-price">${Number(product.price)} EGP</p><p class="product-description">${safe(product.description)}</p>
    ${product.allergens ? `<p class="allergens">Contains: ${safe(product.allergens)}</p>` : ""}
    <div class="buy-row"><div class="quantity"><button type="button" id="minus" aria-label="Decrease quantity">−</button><input id="qty" type="number" min="1" max="10" value="1" aria-label="Quantity"><button type="button" id="plus" aria-label="Increase quantity">+</button></div><div class="line-total">Total: <span id="total">${Number(product.price)} EGP</span></div></div><div class="detail-actions"><button class="button" id="detail-add" type="button">Add to Cart</button></div></div></div>
    ${related.length ? `<section class="related"><h2>You might also like</h2><div class="grid product-grid">${related.map(renderProductCard).join("")}</div></section>` : ""}`;

  var price = Number(product.price);
  var main = document.getElementById("main-image");
  var q = document.getElementById("qty");
  var total = document.getElementById("total");
  var thumbs = root.querySelectorAll(".gallery-thumbs button");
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
    VelvoraStore.addToCart(product.id, quantity);
    showToast(quantity + " × " + product.name + " added to your cart");
  });
}
