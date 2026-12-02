document.addEventListener("DOMContentLoaded", function () {
  var search = document.getElementById("shop-search");
  var sort = document.getElementById("shop-sort");
  var range = document.getElementById("price-filter");
  var list = document.getElementById("categories");
  var grid = document.getElementById("shop-products");
  var cards = Array.from(grid.querySelectorAll(".card"));
  var params = new URLSearchParams(location.search);
  var active = params.get("category") || "All";

  var validCats = Array.from(list.querySelectorAll("[data-cat]")).map(function (b) {
    return b.dataset.cat;
  });

  if (validCats.indexOf(active) < 0) {
    active = "All";
  }

  search.value = params.get("search") || "";

  function markCategory() {
    list.querySelectorAll("[data-cat]").forEach(function (b) {
      b.classList.toggle("selected", b.dataset.cat === active);
    });
  }

  function render() {
    var q = search.value.trim().toLowerCase();
    var max = Number(range.value);
    var shown = 0;

    var order = cards.slice();

    if (sort.value === "low") {
      order.sort(function (a, b) { return a.dataset.price - b.dataset.price; });
    } else if (sort.value === "high") {
      order.sort(function (a, b) { return b.dataset.price - a.dataset.price; });
    } else if (sort.value === "name") {
      order.sort(function (a, b) { return a.dataset.name.localeCompare(b.dataset.name); });
    }

    order.forEach(function (card) {
      var ok = (active === "All" || card.dataset.category === active) &&
        Number(card.dataset.price) <= max &&
        card.dataset.search.indexOf(q) >= 0;

      card.hidden = !ok;
      grid.appendChild(card);

      if (ok) {
        shown++;
      }
    });

    document.getElementById("result-count").textContent =
      "Showing " + shown + " of " + cards.length + " products";
    document.getElementById("empty-results").hidden = shown > 0;
    document.getElementById("max-value").textContent = max;
  }

  list.addEventListener("click", function (e) {
    var b = e.target.closest("[data-cat]");

    if (!b) {
      return;
    }

    active = b.dataset.cat;
    markCategory();
    render();
  });

  document.getElementById("reset-filters").addEventListener("click", function () {
    active = "All";
    search.value = "";
    sort.value = "default";
    range.value = range.max;
    markCategory();
    render();
  });

  document.getElementById("filter-toggle").addEventListener("click", function () {
    document.getElementById("filters").classList.toggle("open");
  });

  search.addEventListener("input", render);
  sort.addEventListener("change", render);
  range.addEventListener("input", render);
  markCategory();
  render();
});
