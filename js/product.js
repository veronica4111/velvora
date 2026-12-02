document.addEventListener("DOMContentLoaded", function () {
  var info = document.querySelector(".product-info");

  if (!info) {
    return;
  }

  var id = info.dataset.id;
  var price = Number(info.dataset.price);
  var name = info.dataset.name;
  var main = document.getElementById("main-image");
  var q = document.getElementById("qty");
  var total = document.getElementById("total");
  var thumbs = document.querySelectorAll(".gallery-thumbs button");

  thumbs.forEach(function (b) {
    b.addEventListener("click", function () {
      main.src = b.dataset.src;
      thumbs.forEach(function (x) {
        x.classList.toggle("active", x === b);
      });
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
    var n = Math.max(1, Math.min(10, +q.value || 1));
    VelvoraStore.addToCart(id, n);
    showToast(n + " × " + name + " added to your cart");
  });
});
