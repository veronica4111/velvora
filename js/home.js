document.addEventListener("DOMContentLoaded", function () {
  var grid = document.getElementById("best-sellers");

  if (grid) {
    grid.innerHTML = PRODUCTS.filter(function (p) {
      return p.bestSeller;
    })
      .map(renderProductCard)
      .join("");
  }
});
