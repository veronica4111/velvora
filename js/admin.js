document.addEventListener("DOMContentLoaded", function () {
  var feedback = document.getElementById("admin-feedback");
  if (feedback) { feedback.hidden = false; feedback.textContent = "Loading dashboard..."; }
  initializeAdmin().catch(function () {
    if (feedback) { feedback.hidden = false; feedback.className = "notice admin-feedback-error"; feedback.textContent = "Dashboard data could not be loaded. Please try again later."; }
  });
});

async function initializeAdmin() {
  await VelvoraStore.ready;
  var session = VelvoraStore.getSession();
  if (!session || session.role !== "admin") {
    location.replace("login.html?notice=admin-required");
    return;
  }
  document.querySelector(".admin-page").hidden = false;

  var statusValues = ["pending", "confirmed", "preparing", "out_for_delivery", "delivered", "cancelled"];
  var dialog = document.getElementById("admin-dialog");
  var feedback = document.getElementById("admin-feedback");
  var confirmAction = null;
  var esc = VelvoraStore.escapeHTML;
  var money = function (value) { return Number(value || 0).toLocaleString() + " EGP"; };
  var formatDate = function (value) {
    if (!value) return "—";
    var date = new Date(value);
    return isNaN(date.getTime()) ? esc(value) : date.toLocaleString();
  };

  function notify(message, type) {
    feedback.hidden = false;
    feedback.className = "notice " + (type === "error" ? "admin-feedback-error" : "admin-feedback-success");
    feedback.textContent = message;
    feedback.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function showDialog(title, content, actions) {
    document.getElementById("dialog-title").textContent = title;
    document.getElementById("dialog-content").innerHTML = content;
    document.getElementById("dialog-actions").innerHTML = actions || "";
    if (!dialog.open) dialog.showModal();
  }

  function closeDialog() { if (dialog.open) dialog.close(); }

  document.getElementById("dialog-actions").addEventListener("click", function (event) {
    if (event.target.matches("[data-dialog-close]")) closeDialog();
    if (event.target.matches("[data-confirm]") && confirmAction) {
      var action = confirmAction;
      confirmAction = null;
      closeDialog();
      action();
    }
  });
  dialog.querySelector(".dialog-close button").addEventListener("click", closeDialog);

  function askConfirm(title, text, action, label) {
    confirmAction = action;
    showDialog(title, "<p>" + esc(text) + "</p>", '<button type="button" class="small-button" data-dialog-close>Cancel</button><button type="button" class="button danger-button" data-confirm>' + esc(label || "Delete") + "</button>");
  }

  function getCustomer(order) {
    var c = order.customer || {};
    return {
      name: order.customer_name || c.name || "Guest",
      email: order.customer_email || c.email || "",
      phone: order.customer_phone || c.phone || order.customerPhone || "",
      address: order.address || c.address || order.customerAddress || "",
      city: order.city || c.city || order.customerCity || "",
    };
  }
  function orderNumber(order) { return order.number || order.order_number || "—"; }
  function orderStatus(order) { return statusValues.indexOf(order.status) >= 0 ? order.status : "pending"; }
  function orderTotal(order) { return order.total !== undefined ? order.total : order.total_amount; }
  function orderPayment(order) { return order.payment || order.payment_method || "—"; }
  function itemName(item) { return item.name || item.product_name || item.id || item.product_id || "Item"; }
  function itemQty(item) { return Number(item.qty || item.quantity || 0); }

  function renderSummary() {
    var orders = VelvoraStore.getOrders();
    var products = VelvoraStore.getProducts();
    var customers = VelvoraStore.getUsers().filter(function (user) { return (user.role || "customer") === "customer"; });
    var revenue = orders.reduce(function (sum, order) { return sum + (orderStatus(order) === "cancelled" ? 0 : Number(orderTotal(order) || 0)); }, 0);
    var pending = orders.filter(function (order) { return orderStatus(order) === "pending"; }).length;
    var cards = [
      ["Total orders", orders.length], ["Revenue · non-cancelled", money(revenue)], ["Pending orders", pending],
      ["Products", products.length], ["Customers", customers.length],
      ["Contact messages", VelvoraStore.getMessages().length], ["Subscribers", VelvoraStore.getSubscribers().length],
    ];
    document.getElementById("summary-cards").innerHTML = cards.map(function (card) {
      return '<article class="summary-card"><span>' + esc(card[0]) + '</span><strong>' + esc(card[1]) + "</strong></article>";
    }).join("");
  }

  function empty(text) { return '<div class="empty-state">' + esc(text) + "</div>"; }
  function table(headers, rows, emptyText) {
    if (!rows.length) return empty(emptyText || "Nothing to show yet.");
    return '<div class="table-wrap"><table class="admin-table"><thead><tr>' + headers.map(function (h) { return "<th scope=\"col\">" + esc(h) + "</th>"; }).join("") + "</tr></thead><tbody>" + rows.join("") + "</tbody></table></div>";
  }

  function renderOrders() {
    var root = document.getElementById("orders-table");
    var q = document.getElementById("order-search").value.trim().toLowerCase();
    var statusFilter = document.getElementById("order-status-filter").value;
    var orders = VelvoraStore.getOrders().slice().sort(function (a, b) { return new Date(b.created || b.created_at || 0) - new Date(a.created || a.created_at || 0); });
    var visible = orders.filter(function (order) {
      var customer = getCustomer(order);
      var status = orderStatus(order);
      return (statusFilter === "all" || status === statusFilter) &&
        (orderNumber(order).toLowerCase().indexOf(q) >= 0 || customer.name.toLowerCase().indexOf(q) >= 0);
    });
    root.innerHTML = table(["Order", "Date", "Customer", "Phone", "City", "Payment", "Items", "Total", "Status", "Details"], visible.map(function (order) {
      var customer = getCustomer(order);
      var itemSummary = (order.items || []).map(function (item) { return itemName(item) + " × " + itemQty(item); }).join(", ");
      var options = statusValues.map(function (status) { return '<option value="' + status + '"' + (orderStatus(order) === status ? " selected" : "") + ">" + esc(status.replace(/_/g, " ")) + "</option>"; }).join("");
      return '<tr class="order-row" tabindex="0" data-order-row="' + esc(orderNumber(order)) + '"><td><strong>' + esc(orderNumber(order)) + '</strong></td><td>' + formatDate(order.created || order.created_at) + '</td><td>' + esc(customer.name) + '</td><td>' + esc(customer.phone || "—") + '</td><td>' + esc(customer.city || "—") + '</td><td>' + esc(orderPayment(order)) + '</td><td>' + esc(itemSummary || "—") + '</td><td>' + money(orderTotal(order)) + '</td><td><label class="visually-hidden" for="status-' + esc(orderNumber(order)) + '">Status for ' + esc(orderNumber(order)) + '</label><select id="status-' + esc(orderNumber(order)) + '" data-order-status="' + esc(orderNumber(order)) + '">' + options + '</select></td><td><button type="button" class="small-button" data-order-details="' + esc(orderNumber(order)) + '">View</button></td></tr>';
    }), orders.length ? "No orders match these filters." : "No orders yet.");
  }

  function renderProducts() {
    var products = VelvoraStore.getProducts();
    document.getElementById("products-table").innerHTML = table(["Product", "Category", "Price", "Best seller", "Visibility", "Actions"], products.map(function (product) {
      var img = "../assets/images/" + product.image;
      return '<tr><td><div class="admin-product"><img src="' + esc(img) + '" alt=""><strong>' + esc(product.name) + '</strong></div></td><td>' + esc(product.category) + '</td><td>' + money(product.price) + '</td><td>' + (product.bestSeller ? "Yes" : "No") + '</td><td><span class="status-pill">' + (product.isActive ? "Active" : "Hidden") + '</span></td><td><div class="admin-actions"><button type="button" class="small-button" data-edit-product="' + esc(product.id) + '">Edit</button><button type="button" class="small-button" data-toggle-product="' + esc(product.id) + '">' + (product.isActive ? "Hide" : "Show") + "</button></div></td></tr>";
    }), "No products yet.");
  }

  function renderCustomers() {
    var customers = VelvoraStore.getUsers().filter(function (user) { return (user.role || "customer") === "customer"; });
    document.getElementById("customers-table").innerHTML = table(["Name", "Email"], customers.map(function (user) {
      return "<tr><td>" + esc(user.name) + "</td><td>" + esc(user.email) + "</td></tr>";
    }), "No customers yet.");
  }

  function renderMessages() {
    var messages = VelvoraStore.getMessages().slice().sort(function (a, b) { return new Date(b.date || b.created_at || 0) - new Date(a.date || a.created_at || 0); });
    document.getElementById("messages-table").innerHTML = table(["Date", "Name", "Email", "Message", "Actions"], messages.map(function (item) {
      return '<tr><td>' + formatDate(item.date || item.created_at) + '</td><td>' + esc(item.name) + '</td><td>' + esc(item.email) + '</td><td>' + esc(item.message) + '</td><td><button type="button" class="small-button" data-delete-message="' + esc(item.id) + '">Delete</button></td></tr>';
    }), "No messages yet.");
  }

  function renderSubscribers() {
    var subscribers = VelvoraStore.getSubscribers().slice().sort(function (a, b) { return new Date(b.subscribedAt || b.subscribed_at || 0) - new Date(a.subscribedAt || a.subscribed_at || 0); });
    document.getElementById("subscribers-table").innerHTML = table(["Email", "Subscribed", "Actions"], subscribers.map(function (item) {
      var email = typeof item === "string" ? item : item.email;
      var date = typeof item === "string" ? "" : item.subscribedAt || item.subscribed_at;
      return '<tr><td>' + esc(email) + '</td><td>' + formatDate(date) + '</td><td><button type="button" class="small-button" data-delete-subscriber="' + esc(email) + '">Delete</button></td></tr>';
    }), "No subscribers yet.");
  }

  function renderAll() {
    renderSummary(); renderOrders(); renderProducts(); renderCustomers(); renderMessages(); renderSubscribers();
  }

  function orderDetails(number) {
    var order = VelvoraStore.getOrders().find(function (item) { return orderNumber(item) === number; });
    if (!order) return;
    var customer = getCustomer(order);
    var lines = (order.items || []).map(function (item) {
      var unit = item.unitPrice !== undefined ? item.unitPrice : item.unit_price;
      return "<li>" + esc(itemName(item)) + " × " + itemQty(item) + " — " + money(unit) + " each</li>";
    }).join("");
    showDialog("Order " + number, '<div class="detail-grid"><p><strong>Customer</strong><br>' + esc(customer.name) + "</p><p><strong>Email</strong><br>" + esc(customer.email) + "</p><p><strong>Phone</strong><br>" + esc(customer.phone) + "</p><p><strong>City</strong><br>" + esc(customer.city) + "</p><p><strong>Address</strong><br>" + esc(customer.address) + "</p><p><strong>Payment</strong><br>" + esc(orderPayment(order)) + "</p><p><strong>Notes</strong><br>" + esc(order.notes || "—") + "</p><p><strong>Subtotal / Delivery / Total</strong><br>" + money(order.subtotal) + " / " + money(order.deliveryFee !== undefined ? order.deliveryFee : order.delivery_fee) + " / " + money(orderTotal(order)) + "</p></div><h3>Items</h3><ul>" + (lines || "<li>No line items saved.</li>") + "</ul>", '<button type="button" class="small-button" data-dialog-close>Close</button>');
  }

  function productForm(product) {
    var editing = !!product;
    var categories = Array.from(new Set(VelvoraStore.getProducts().map(function (item) { return item.category; }).concat(product ? [product.category] : []))).sort();
    var categoryOptions = categories.map(function (category) { return '<option value="' + esc(category) + '"' + (product && product.category === category ? " selected" : "") + ">" + esc(category) + "</option>"; }).join("");
    var content = '<form class="admin-form" id="product-form" data-editing="' + editing + '"><input type="hidden" name="originalId" value="' + esc(product ? product.id : "") + '">' +
      '<label>Product name<input name="name" required maxlength="90" value="' + esc(product ? product.name : "") + '"></label>' +
      '<label>Category<input name="category" list="category-options" required value="' + esc(product ? product.category : "Classic") + '"><datalist id="category-options">' + categoryOptions + "</datalist></label>" +
      '<label>Price (EGP)<input name="price" type="number" min="0" step="1" required value="' + esc(product ? product.price : "") + '"></label>' +
      '<label>Description<textarea name="description" required maxlength="500">' + esc(product ? product.description : "") + '</textarea></label>' +
      (!editing ? '<label>Main image file in assets/images/<input name="image" value="placeholder.svg" required></label>' : "") +
      '<label class="admin-check"><input name="bestSeller" type="checkbox"' + (product && product.bestSeller ? " checked" : "") + '> Best seller</label>' +
      '<label class="admin-check"><input name="isActive" type="checkbox"' + (!product || product.isActive ? " checked" : "") + '> Visible in the storefront</label>' +
      '<button class="button" type="submit">' + (editing ? "Save changes" : "Add product") + "</button></form>";
    showDialog(editing ? "Edit product" : "Add product", content, '<button type="button" class="small-button" data-dialog-close>Cancel</button>');
  }

  document.getElementById("order-search").addEventListener("input", renderOrders);
  document.getElementById("order-status-filter").addEventListener("change", renderOrders);
  statusValues.forEach(function (status) {
    var option = document.createElement("option"); option.value = status; option.textContent = status.replace(/_/g, " ");
    document.getElementById("order-status-filter").appendChild(option);
  });
  document.querySelectorAll("[data-tab]").forEach(function (tab) {
    tab.addEventListener("click", function () {
      document.querySelectorAll("[data-tab]").forEach(function (item) {
        var selected = item === tab;
        item.setAttribute("aria-selected", String(selected));
        document.getElementById(item.getAttribute("aria-controls")).hidden = !selected;
      });
    });
    tab.addEventListener("keydown", function (event) {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      event.preventDefault();
      var tabs = Array.from(document.querySelectorAll("[data-tab]"));
      var index = tabs.indexOf(tab);
      var next = tabs[(index + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
      next.focus();
      next.click();
    });
  });

  document.getElementById("orders-table").addEventListener("change", function (event) {
    var select = event.target.closest("[data-order-status]");
    if (!select) return;
    if (VelvoraStore.updateOrderStatus(select.dataset.orderStatus, select.value)) {
      notify("Order status updated.", "success"); renderSummary(); renderOrders();
    } else notify("Could not update this order.", "error");
  });
  document.getElementById("orders-table").addEventListener("click", function (event) {
    var button = event.target.closest("[data-order-details]");
    if (button) orderDetails(button.dataset.orderDetails);
    else {
      var row = event.target.closest("[data-order-row]");
      if (row && !event.target.closest("select, button, a")) orderDetails(row.dataset.orderRow);
    }
  });
  document.getElementById("orders-table").addEventListener("keydown", function (event) {
    var row = event.target.closest("[data-order-row]");
    if (row && (event.key === "Enter" || event.key === " ") && !event.target.closest("select, button, a")) {
      event.preventDefault(); orderDetails(row.dataset.orderRow);
    }
  });
  document.getElementById("products-table").addEventListener("click", function (event) {
    var edit = event.target.closest("[data-edit-product]");
    var toggle = event.target.closest("[data-toggle-product]");
    if (edit) productForm(VelvoraStore.getProducts().find(function (item) { return item.id === edit.dataset.editProduct; }));
    if (toggle) {
      var product = VelvoraStore.getProducts().find(function (item) { return item.id === toggle.dataset.toggleProduct; });
      if (!product) return;
      VelvoraStore.saveProduct({ id: product.id, isActive: !product.isActive });
      notify(product.isActive ? "Product hidden from the storefront." : "Product is visible in the storefront.", "success");
      renderAll();
    }
  });
  document.getElementById("add-product").addEventListener("click", function () { productForm(null); });
  document.getElementById("dialog-content").addEventListener("submit", function (event) {
    var form = event.target.closest("#product-form");
    if (!form) return;
    event.preventDefault();
    var data = new FormData(form);
    var originalId = data.get("originalId");
    var name = String(data.get("name")).trim();
    var id = originalId || name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!originalId && VelvoraStore.getProducts().some(function (item) { return item.id === id; })) {
      notify("A product with this name already exists. Choose a different name.", "error"); return;
    }
    var product = {
      id: id, name: name, category: String(data.get("category")).trim(), price: Number(data.get("price")),
      description: String(data.get("description")).trim(), bestSeller: data.has("bestSeller"), isActive: data.has("isActive"),
    };
    if (!originalId) {
      product.image = String(data.get("image") || "placeholder.svg").trim();
      product.ingredients = [];
    }
    if (!id || !product.name || !product.category || !product.description || !Number.isFinite(product.price) || product.price < 0 || !Number.isInteger(product.price)) {
      notify("Enter a name, category, description, and whole-number price of zero or more.", "error"); return;
    }
    if (!originalId && !/^[\w.-]+$/.test(String(data.get("image") || ""))) {
      notify("Use an image filename from assets/images/ without folder paths.", "error"); return;
    }
    VelvoraStore.saveProduct(product);
    closeDialog(); renderAll(); notify(originalId ? "Product changes saved." : "Product added to the catalog.", "success");
  });
  document.getElementById("messages-table").addEventListener("click", function (event) {
    var button = event.target.closest("[data-delete-message]");
    if (!button) return;
    var id = button.dataset.deleteMessage;
    askConfirm("Delete message?", "This contact message will be removed from this browser.", function () {
      VelvoraStore.deleteMessage(id); renderAll(); notify("Message deleted.", "success");
    });
  });
  document.getElementById("subscribers-table").addEventListener("click", function (event) {
    var button = event.target.closest("[data-delete-subscriber]");
    if (!button) return;
    var email = button.dataset.deleteSubscriber;
    askConfirm("Remove subscriber?", "This email will be removed from the local subscriber list.", function () {
      VelvoraStore.deleteSubscriber(email); renderAll(); notify("Subscriber removed.", "success");
    });
  });
  document.getElementById("load-demo").addEventListener("click", function () {
    VelvoraStore.loadDemoData(); renderAll(); notify("Demo orders, messages, and subscribers are ready.", "success");
  });

  renderAll();
}
