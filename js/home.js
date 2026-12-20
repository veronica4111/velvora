document.addEventListener("DOMContentLoaded", function () {
  var grid = document.getElementById("best-sellers");

  if (grid) {
    grid.innerHTML = VelvoraStore.getProducts().filter(function (p) {
      return p.bestSeller && p.isActive;
    })
      .map(renderProductCard)
      .join("");
  }
});
