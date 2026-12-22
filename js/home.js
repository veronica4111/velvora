document.addEventListener("DOMContentLoaded", function () {
  var grid = document.getElementById("best-sellers");
  if (grid) grid.innerHTML = '<p class="notice" role="status">Loading products...</p>';

  VelvoraStore.ready.then(function () {
    if (grid) grid.innerHTML = VelvoraStore.getProducts().filter(function (p) {
      return p.bestSeller && p.isActive;
    }).map(renderProductCard).join("");
  }).catch(function () {
    if (grid) grid.innerHTML = '<p class="notice notice--error" role="alert">Products could not be loaded. Please try again later.</p>';
  });
});
