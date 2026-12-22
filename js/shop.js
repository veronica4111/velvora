document.addEventListener("DOMContentLoaded", function () {
  var grid = document.getElementById("shop-products");
  if (grid) grid.innerHTML = '<p class="notice" role="status">Loading products...</p>';
  VelvoraStore.ready.then(function () {
    initializeShop();
  }).catch(function () {
    if (grid) grid.innerHTML = '<p class="notice notice--error" role="alert">Products could not be loaded. Please try again later.</p>';
  });
});

function initializeShop() {
  var search = document.getElementById("shop-search");
  var sort = document.getElementById("shop-sort");
  var range = document.getElementById("price-filter");
  var list = document.getElementById("categories");
  var grid = document.getElementById("shop-products");
  var params = new URLSearchParams(location.search);
  var catalog = VelvoraStore.getProducts().filter(function (product) { return product.isActive; });
  var active = params.get("category") || "All";
  var maxPrice = Math.max(400, Math.ceil(Math.max.apply(null, catalog.map(function (p) { return p.price; }).concat([400])) / 10) * 10);

  range.min = Math.min(50, Math.min.apply(null, catalog.map(function (p) { return p.price; }).concat([50])));
  range.max = maxPrice;
  range.value = maxPrice;
  list.textContent = "";
  var counts = { All: catalog.length };
  var categoryNames = { classic: "Classic", chocolate: "Chocolate", nut: "Nut", savory: "Savory", fruit: "Fruit", other: "Other" };
  catalog.forEach(function (product) {
    var category = String(product.category || "").trim();
    if (!category) return;
    var label = categoryNames[category.toLowerCase()] || category;
    counts[label] = (counts[label] || 0) + 1;
  });
  if (!Object.keys(counts).some(function (category) { return category.toLowerCase() === "other"; })) counts.Other = 0;
  Object.keys(counts).sort(function (a, b) {
    if (a === "All") return -1;
    if (b === "All") return 1;
    return a.localeCompare(b);
  }).forEach(function (category) {
    var li = document.createElement("li");
    var button = document.createElement("button");
    button.type = "button";
    button.dataset.cat = category;
    button.textContent = category;
    var count = document.createElement("span");
    count.textContent = counts[category];
    button.appendChild(count);
    li.appendChild(button);
    list.appendChild(li);
  });
  grid.innerHTML = catalog.map(renderProductCard).join("");
  var cards = Array.from(grid.querySelectorAll(".card"));

  var validCats = Array.from(list.querySelectorAll("[data-cat]")).map(function (b) { return b.dataset.cat; });
  var matchingCategory = validCats.find(function (category) { return category.toLowerCase() === active.toLowerCase(); });
  if (matchingCategory) active = matchingCategory;
  else active = "All";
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
    if (sort.value === "low") order.sort(function (a, b) { return a.dataset.price - b.dataset.price; });
    else if (sort.value === "high") order.sort(function (a, b) { return b.dataset.price - a.dataset.price; });
    else if (sort.value === "name") order.sort(function (a, b) { return a.dataset.name.localeCompare(b.dataset.name); });
    order.forEach(function (card) {
      var ok = (active === "All" || card.dataset.category.toLowerCase() === active.toLowerCase()) && Number(card.dataset.price) <= max && card.dataset.search.indexOf(q) >= 0;
      card.hidden = !ok;
      grid.appendChild(card);
      if (ok) shown++;
    });
    document.getElementById("result-count").textContent = "Showing " + shown + " of " + cards.length + " products";
    document.getElementById("empty-results").hidden = shown > 0;
    document.getElementById("max-value").textContent = max;
  }

  list.addEventListener("click", function (e) {
    var button = e.target.closest("[data-cat]");
    if (!button) return;
    active = button.dataset.cat;
    markCategory();
    render();
  });
  document.getElementById("reset-filters").addEventListener("click", function () {
    active = "All"; search.value = ""; sort.value = "default"; range.value = range.max; markCategory(); render();
  });
  document.getElementById("filter-toggle").addEventListener("click", function () {
    document.getElementById("filters").classList.toggle("open");
  });
  search.addEventListener("input", render);
  sort.addEventListener("change", render);
  range.addEventListener("input", render);
  markCategory();
  render();
}
