document.addEventListener("DOMContentLoaded", function () {
  var feedback = document.getElementById("admin-feedback");
  if (feedback) {
    feedback.hidden = false;
    feedback.textContent = "Loading dashboard...";
  }
  initializeAdmin().catch(function () {
    if (feedback) {
      feedback.hidden = false;
      feedback.className = "notice admin-feedback-error";
      feedback.textContent = "Dashboard data could not be loaded. Please try again later.";
    }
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

  var statusValues = ["pending", "confirmed", "preparing", "ready_for_pickup", "picked_up", "cancelled"];
  var orders = [];
  var products = [];
  var customers = [];
  var messages = [];
  var subscribers = [];
  var summary = {};
  var dialog = document.getElementById("admin-dialog");
  var feedback = document.getElementById("admin-feedback");
  var confirmAction = null;
  var esc = VelvoraStore.escapeHTML;
  var money = function (value) { return Number(value || 0).toLocaleString() + " EGP"; };

  function storageObjectPath(value) {
    if (!window.VELVORA_CONFIG || !window.VELVORA_CONFIG.SUPABASE_URL) return null;
    try {
      var prefix = new URL(window.VELVORA_CONFIG.SUPABASE_URL).origin + "/storage/v1/object/public/product-images/";
      if (String(value || "").indexOf(prefix) !== 0) return null;
      return decodeURIComponent(String(value).slice(prefix.length)) || null;
    } catch (error) { return null; }
  }

  async function removeUnusedProductImages(values) {
    var paths = Array.from(new Set(values.map(storageObjectPath).filter(Boolean)));
    if (!paths.length) return;
    var productResult = await window.velvoraDb.from("products").select("image,gallery");
    if (productResult.error) throw productResult.error;
    var unused = paths.filter(function (path) {
      var url = window.velvoraDb.storage.from("product-images").getPublicUrl(path).data.publicUrl;
      return !(productResult.data || []).some(function (product) {
        return product.image === url || (product.gallery || []).indexOf(url) >= 0;
      });
    });
    if (!unused.length) return;
    var removeResult = await window.velvoraDb.storage.from("product-images").remove(unused);
    if (removeResult.error) throw removeResult.error;
  }

  function validImageFile(file) {
    return file && ["image/jpeg", "image/png", "image/webp"].indexOf(file.type) >= 0 && file.size > 0 && file.size <= 5 * 1024 * 1024;
  }

  function uploadExtension(file) {
    return { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[file.type];
  }

  async function uploadProductImage(productId, file, index) {
    var random = window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    var path = productId + "/" + Date.now() + "-" + index + "-" + random + "." + uploadExtension(file);
    var uploadResult = await window.velvoraDb.storage.from("product-images").upload(path, file, {
      cacheControl: "3600", upsert: false, contentType: file.type,
    });
    if (uploadResult.error) throw uploadResult.error;
    var publicUrl = window.velvoraDb.storage.from("product-images").getPublicUrl(path).data.publicUrl;
    if (!/^https:\/\//i.test(publicUrl || "")) throw new Error("Supabase did not return a public image URL.");
    return { path: path, url: publicUrl };
  }

  async function rollbackUploadedImages(uploaded) {
    if (!uploaded.length) return;
    var result = await window.velvoraDb.storage.from("product-images").remove(uploaded.map(function (item) { return item.path; }));
    if (result.error) throw result.error;
  }

  function bindProductImagePreviews(form) {
    var mainInput = form.querySelector('[name="mainImage"]');
    var mainPreview = form.querySelector("[data-main-preview]");
    var galleryInput = form.querySelector('[name="galleryImages"]');
    var galleryPreview = form.querySelector("[data-gallery-preview]");
    function showFile(image, file) {
      if (image.dataset.objectUrl) URL.revokeObjectURL(image.dataset.objectUrl);
      image.dataset.objectUrl = URL.createObjectURL(file);
      image.src = image.dataset.objectUrl;
      image.hidden = false;
    }
    mainInput.addEventListener("change", function () {
      var file = mainInput.files[0];
      if (file && validImageFile(file)) showFile(mainPreview, file);
    });
    galleryInput.addEventListener("change", function () {
      galleryPreview.textContent = "";
      Array.from(galleryInput.files).forEach(function (file) {
        if (!validImageFile(file)) return;
        var image = document.createElement("img");
        image.alt = "Selected gallery image preview";
        image.className = "product-upload-preview";
        showFile(image, file);
        galleryPreview.appendChild(image);
      });
    });
  }

  function notify(message, type) {
    feedback.hidden = false;
    feedback.className = "notice " + (type === "error" ? "admin-feedback-error" : "admin-feedback-success");
    feedback.textContent = message;
    feedback.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function formatDate(value) {
    if (!value) return "—";
    var date = new Date(value);
    return isNaN(date.getTime()) ? esc(value) : date.toLocaleString();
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

  function orderNumber(order) { return order.number || "—"; }
  function orderStatus(order) { return statusValues.indexOf(order.status) >= 0 ? order.status : "pending"; }
  function statusLabel(status) { return VelvoraStore.statusLabel(status); }
  function itemName(item) { return item.name || "Item"; }
  function itemQty(item) { return Number(item.qty || 0); }

  async function loadOrders() {
    var result = await window.velvoraDb.from("orders")
      .select("*, order_items(*)").order("created_at", { ascending: false });
    if (result.error) throw result.error;
    orders = (result.data || []).map(function (row) {
      return {
        number: row.order_number,
        created: row.created_at,
        status: row.status,
        notes: row.notes || "",
        total: Number(row.total),
        customer: { name: row.customer_name, email: row.customer_email, phone: row.customer_phone },
        items: (row.order_items || []).map(function (item) {
          return { name: item.product_name, qty: item.quantity, unitPrice: Number(item.unit_price) };
        }),
      };
    });
  }

  async function loadProducts() {
    var result = await window.velvoraDb.from("products").select("*, categories(name)");
    if (result.error) throw result.error;
    products = (result.data || []).map(function (row) {
      return {
        id: row.id,
        name: row.name,
        category: row.categories ? row.categories.name : "",
        price: Number(row.price),
        description: row.description || "",
        image: row.image,
        gallery: row.gallery || [],
        bestSeller: !!row.best_seller,
        isActive: !!row.is_active,
        stock: Number(row.stock_quantity || 0),
      };
    });
  }

  async function loadCustomers() {
    var result = await window.velvoraDb.from("profiles")
      .select("full_name,email,created_at").eq("role", "customer");
    if (result.error) throw result.error;
    customers = (result.data || []).map(function (row) { return { name: row.full_name, email: row.email }; });
  }

  async function loadMessages() {
    var result = await window.velvoraDb.from("contact_messages").select("*").order("created_at", { ascending: false });
    if (result.error) throw result.error;
    messages = (result.data || []).map(function (row) {
      return Object.assign({}, row, { date: row.created_at });
    });
  }

  async function loadSubscribers() {
    var result = await window.velvoraDb.from("newsletter_subscribers").select("*").order("created_at", { ascending: false });
    if (result.error) throw result.error;
    subscribers = (result.data || []).map(function (row) {
      return { id: row.id, email: row.email, subscribedAt: row.created_at };
    });
  }

  async function loadSummary() {
    var result = await window.velvoraDb.rpc("admin_dashboard_stats");
    if (result.error) throw result.error;
    summary = result.data || {};
  }

  async function loadAllData() {
    await Promise.all([loadOrders(), loadProducts(), loadCustomers(), loadMessages(), loadSubscribers(), loadSummary()]);
    renderAll();
    feedback.hidden = true;
    feedback.textContent = "";
  }

  function renderSummary() {
    var cards = [
      ["Total orders", summary.total_orders],
      ["Revenue · non-cancelled", money(summary.revenue)],
      ["Pending orders", summary.pending_orders],
      ["Products", summary.products],
      ["Customers", summary.customers],
      ["Contact messages", summary.messages],
      ["Subscribers", summary.subscribers],
    ];
    document.getElementById("summary-cards").innerHTML = cards.map(function (card) {
      return '<article class="summary-card"><span>' + esc(card[0]) + '</span><strong>' + esc(card[1] == null ? 0 : card[1]) + "</strong></article>";
    }).join("");
  }

  function empty(text) { return '<div class="empty-state">' + esc(text) + "</div>"; }
  function table(headers, rows, emptyText) {
    if (!rows.length) return empty(emptyText || "Nothing to show yet.");
    return '<div class="table-wrap"><table class="admin-table"><thead><tr>' + headers.map(function (header) {
      return '<th scope="col">' + esc(header) + "</th>";
    }).join("") + "</tr></thead><tbody>" + rows.join("") + "</tbody></table></div>";
  }

  function renderOrders() {
    var root = document.getElementById("orders-table");
    var query = document.getElementById("order-search").value.trim().toLowerCase();
    var statusFilter = document.getElementById("order-status-filter").value;
    var visible = orders.filter(function (order) {
      var customer = order.customer || {};
      var numberMatch = orderNumber(order).toLowerCase().indexOf(query) >= 0;
      var nameMatch = String(customer.name || "").toLowerCase().indexOf(query) >= 0;
      var phoneMatch = String(customer.phone || "").toLowerCase().indexOf(query) >= 0;
      return (statusFilter === "all" || orderStatus(order) === statusFilter) && (numberMatch || nameMatch || phoneMatch);
    });
    root.innerHTML = table(["Order", "Date", "Customer", "Phone", "Items", "Total", "Status", "Details"], visible.map(function (order) {
      var customer = order.customer || {};
      var itemSummary = (order.items || []).map(function (item) { return itemName(item) + " × " + itemQty(item); }).join(", ");
      var options = statusValues.map(function (status) {
        return '<option value="' + esc(status) + '"' + (orderStatus(order) === status ? " selected" : "") + ">" + esc(statusLabel(status)) + "</option>";
      }).join("");
      var number = orderNumber(order);
      return '<tr class="order-row" tabindex="0" data-order-row="' + esc(number) + '"><td><strong>' + esc(number) + '</strong></td><td>' + formatDate(order.created) + '</td><td>' + esc(customer.name || "Guest") + '</td><td>' + esc(customer.phone || "—") + '</td><td>' + esc(itemSummary || "—") + '</td><td>' + money(order.total) + '</td><td><label class="visually-hidden" for="status-' + esc(number) + '">Status for ' + esc(number) + '</label><select id="status-' + esc(number) + '" data-order-status="' + esc(number) + '">' + options + '</select></td><td><button type="button" class="small-button" data-order-details="' + esc(number) + '">View</button></td></tr>';
    }), "No orders match these filters.");
  }

  function renderProducts() {
    document.getElementById("products-table").innerHTML = table(["Product", "Category", "Price", "Best seller", "Visibility", "Actions"], products.map(function (product) {
      var img = VelvoraStore.productImageUrl(product.image, true);
      return '<tr><td><div class="admin-product"><img data-fallback src="' + esc(img) + '" alt=""><strong>' + esc(product.name) + '</strong></div></td><td>' + esc(product.category) + '</td><td>' + money(product.price) + '</td><td>' + (product.bestSeller ? "Yes" : "No") + '</td><td><span class="status-pill">' + (product.isActive ? "Active" : "Hidden") + '</span></td><td><div class="admin-actions"><button type="button" class="small-button" data-edit-product="' + esc(product.id) + '">Edit</button><button type="button" class="small-button" data-toggle-product="' + esc(product.id) + '">' + (product.isActive ? "Hide" : "Show") + '</button><button type="button" class="small-button" data-delete-product="' + esc(product.id) + '">Delete</button></div></td></tr>';
    }), "No products yet.");
  }

  function renderCustomers() {
    document.getElementById("customers-table").innerHTML = table(["Name", "Email"], customers.map(function (customer) {
      return "<tr><td>" + esc(customer.name || "") + "</td><td>" + esc(customer.email || "") + "</td></tr>";
    }), "No customers yet.");
  }

  function renderMessages() {
    document.getElementById("messages-table").innerHTML = table(["Date", "Name", "Email", "Message", "Actions"], messages.map(function (item) {
      return '<tr><td>' + formatDate(item.date) + '</td><td>' + esc(item.name) + '</td><td>' + esc(item.email) + '</td><td>' + esc(item.message) + '</td><td><button type="button" class="small-button" data-delete-message="' + esc(item.id) + '">Delete</button></td></tr>';
    }), "No messages yet.");
  }

  function renderSubscribers() {
    document.getElementById("subscribers-table").innerHTML = table(["Email", "Subscribed", "Actions"], subscribers.map(function (item) {
      return '<tr><td>' + esc(item.email) + '</td><td>' + formatDate(item.subscribedAt) + '</td><td><button type="button" class="small-button" data-delete-subscriber="' + esc(item.id) + '">Delete</button></td></tr>';
    }), "No subscribers yet.");
  }

  function renderAll() {
    renderSummary();
    renderOrders();
    renderProducts();
    renderCustomers();
    renderMessages();
    renderSubscribers();
  }

  function orderDetails(number) {
    var order = orders.find(function (item) { return orderNumber(item) === number; });
    if (!order) return;
    var customer = order.customer || {};
    var lines = (order.items || []).map(function (item) {
      return "<li>" + esc(itemName(item)) + " × " + itemQty(item) + " — " + money(item.unitPrice) + " each</li>";
    }).join("");
    showDialog("Order " + number, '<div class="detail-grid"><p><strong>Order</strong><br>' + esc(number) + "</p><p><strong>Customer</strong><br>" + esc(customer.name || "Guest") + "</p><p><strong>Email</strong><br>" + esc(customer.email || "") + "</p><p><strong>Phone</strong><br>" + esc(customer.phone || "") + "</p><p><strong>Notes</strong><br>" + esc(order.notes || "—") + "</p><p><strong>Total</strong><br>" + money(order.total) + "</p><p><strong>Status</strong><br>" + esc(statusLabel(orderStatus(order))) + "</p></div><h3>Items</h3><ul>" + (lines || "<li>No line items saved.</li>") + "</ul>", '<button type="button" class="small-button" data-dialog-close>Close</button>');
  }

  async function upsertCategory(name) {
    var slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    var result = await window.velvoraDb.from("categories")
      .upsert({ name: name, slug: slug }, { onConflict: "slug" }).select("id").single();
    if (result.error || !result.data || result.data.id == null) throw result.error || new Error("Category could not be saved.");
    return result.data.id;
  }

  async function refreshProductsAfterWrite() {
    await Promise.all([loadProducts(), VelvoraStore.reloadProducts()]);
    await loadSummary();
    renderProducts();
    renderSummary();
  }

  async function refreshOrdersAfterWrite() {
    await Promise.all([loadOrders(), loadSummary()]);
    renderOrders();
    renderSummary();
  }

  async function deleteProduct(id) {
    var product = products.find(function (item) { return item.id === id; });
    if (!product) return;
    try {
      var result = await window.velvoraDb.from("products").delete().eq("id", id).select();
      if (result.error || !result.data || !result.data.length) throw result.error || new Error("No product row was deleted.");
      var warnings = [];
      try { await removeUnusedProductImages([product.image].concat(product.gallery || [])); }
      catch (imageError) {
        console.error("Product was deleted, but old images could not be cleaned up.", imageError);
        warnings.push("Product deleted, but image cleanup failed: " + (imageError.message || "unknown error"));
      }
      try { await refreshProductsAfterWrite(); }
      catch (refreshError) {
        console.error("Product was deleted, but the catalog refresh failed.", refreshError);
        warnings.push("Catalog refresh failed: " + (refreshError.message || "unknown error"));
      }
      notify(warnings.length ? warnings.join(" ") : "Product deleted.", warnings.length ? "error" : "success");
    } catch (error) {
      console.error("Could not delete product.", error);
      notify("Could not delete this product: " + (error.message || "Please try again."), "error");
    }
  }

  async function deleteMessage(id) {
    try {
      var result = await window.velvoraDb.from("contact_messages").delete().eq("id", id).select();
      if (result.error || !result.data || !result.data.length) throw result.error || new Error("No message row was deleted.");
      await Promise.all([loadMessages(), loadSummary()]);
      renderMessages();
      renderSummary();
      notify("Message deleted.", "success");
    } catch (error) {
      console.error("Could not delete contact message.", error);
      notify("Could not delete this message: " + (error.message || "Please try again."), "error");
    }
  }

  async function deleteSubscriber(id) {
    try {
      var result = await window.velvoraDb.from("newsletter_subscribers").delete().eq("id", id).select();
      if (result.error || !result.data || !result.data.length) throw result.error || new Error("No subscriber row was deleted.");
      await Promise.all([loadSubscribers(), loadSummary()]);
      renderSubscribers();
      renderSummary();
      notify("Subscriber removed.", "success");
    } catch (error) {
      console.error("Could not delete newsletter subscriber.", error);
      notify("Could not remove this subscriber: " + (error.message || "Please try again."), "error");
    }
  }

  function productForm(product) {
    var editing = !!product;
    var categoryNames = ["Classic", "Chocolate", "Nut", "Savory", "Fruit", "Other"]
      .concat(products.map(function (item) { return String(item.category || "").trim(); }))
      .concat(product ? [String(product.category || "").trim()] : []);
    var seenCategories = Object.create(null);
    var categories = categoryNames.filter(function (category) {
      var key = category.toLowerCase();
      if (!key || seenCategories[key]) return false;
      seenCategories[key] = true;
      return true;
    }).sort(function (a, b) { return a.localeCompare(b); });
    if (!editing && !categories.some(function (category) { return category === "Classic"; })) categories.unshift("Classic");
    var savedCategory = product ? String(product.category || "").trim() : "Classic";
    var selectedCategory = categories.find(function (category) {
      return category.toLowerCase() === savedCategory.toLowerCase();
    }) || savedCategory;
    var categoryOptions = categories.map(function (category) {
      return '<option value="' + esc(category) + '"' + (selectedCategory === category ? " selected" : "") + ">" + esc(category) + "</option>";
    }).join("");
    var initialGallery = product && product.gallery || [];
    var content = '<form class="admin-form" id="product-form" data-editing="' + editing + '"><input type="hidden" name="originalId" value="' + esc(product ? product.id : "") + '">' +
      '<label>Product name<input name="name" required maxlength="90" value="' + esc(product ? product.name : "") + '"></label>' +
      '<label>Category<select name="category" required>' + categoryOptions + "</select></label>" +
      '<label>Price (EGP)<input name="price" type="number" min="0" step="1" required value="' + esc(product ? product.price : "") + '"></label>' +
      '<label>Description<textarea name="description" required maxlength="500">' + esc(product ? product.description : "") + "</textarea></label>" +
      '<label>Main image (JPEG, PNG or WEBP, max 5 MB)<input name="mainImage" type="file" accept="image/jpeg,image/png,image/webp"' + (!editing ? " required" : "") + '></label>' +
      '<img class="product-upload-preview" data-main-preview data-fallback src="' + esc(VelvoraStore.productImageUrl(product && product.image, true)) + '" alt="Main image preview">' +
      '<label>Gallery images (optional; selecting files replaces the gallery)<input name="galleryImages" type="file" accept="image/jpeg,image/png,image/webp" multiple></label>' +
      '<div class="product-upload-previews" data-gallery-preview>' + initialGallery.map(function (image) {
        return '<img class="product-upload-preview" data-fallback src="' + esc(VelvoraStore.productImageUrl(image, true)) + '" alt="Gallery image preview">';
      }).join("") + "</div>" +
      '<div class="image-upload-error notice notice--error" role="alert" hidden></div>' +
      '<label>Stock quantity<input name="stock" type="number" min="0" step="1" required value="' + esc(product ? product.stock : 100) + '"></label>' +
      '<label class="admin-check"><input name="bestSeller" type="checkbox"' + (product && product.bestSeller ? " checked" : "") + '> Best seller</label>' +
      '<label class="admin-check"><input name="isActive" type="checkbox"' + (!product || product.isActive ? " checked" : "") + '> Visible in the storefront</label>' +
      '<button class="button" type="submit">' + (editing ? "Save changes" : "Add product") + "</button></form>";
    showDialog(editing ? "Edit product" : "Add product", content, '<button type="button" class="small-button" data-dialog-close>Cancel</button>');
    bindProductImagePreviews(document.getElementById("product-form"));
  }

  document.getElementById("order-search").addEventListener("input", renderOrders);
  document.getElementById("order-status-filter").addEventListener("change", renderOrders);
  statusValues.forEach(function (status) {
    var option = document.createElement("option");
    option.value = status;
    option.textContent = statusLabel(status);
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

  document.getElementById("orders-table").addEventListener("change", async function (event) {
    var select = event.target.closest("[data-order-status]");
    if (!select) return;
    var number = select.dataset.orderStatus;
    var status = select.value;
    select.disabled = true;
    try {
      var result = await window.velvoraDb.from("orders").update({ status: status })
        .eq("order_number", number).select();
      if (result.error || !result.data || !result.data.length) throw result.error || new Error("No order row was updated.");
      await refreshOrdersAfterWrite();
      notify("Order " + esc(number) + " is now " + statusLabel(status) + ".", "success");
    } catch (error) {
      console.error("Could not update order status.", error);
      renderOrders();
      var serverMessage = String(error && error.message || "").toLowerCase();
      var statusError = serverMessage.indexOf("cancelled") >= 0 || serverMessage.indexOf("picked-up") >= 0;
      notify(statusError ? error.message : "Could not update this order: " + (error.message || "Please try again."), "error");
    }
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
      event.preventDefault();
      orderDetails(row.dataset.orderRow);
    }
  });
  document.getElementById("products-table").addEventListener("click", async function (event) {
    var edit = event.target.closest("[data-edit-product]");
    var toggle = event.target.closest("[data-toggle-product]");
    var remove = event.target.closest("[data-delete-product]");
    if (edit) productForm(products.find(function (item) { return item.id === edit.dataset.editProduct; }));
    if (toggle) {
      var product = products.find(function (item) { return item.id === toggle.dataset.toggleProduct; });
      if (!product) return;
      toggle.disabled = true;
      try {
        var updateResult = await window.velvoraDb.from("products").update({ is_active: !product.isActive }).eq("id", product.id).select();
        if (updateResult.error || !updateResult.data || !updateResult.data.length) throw updateResult.error || new Error("No product row was updated.");
        await refreshProductsAfterWrite();
        notify(product.isActive ? "Product hidden from the storefront." : "Product is visible in the storefront.", "success");
      } catch (error) {
        console.error("Could not update product visibility.", error);
        toggle.disabled = false;
        notify("Could not update product visibility: " + (error.message || "Please try again."), "error");
      }
    }
    if (remove) {
      var productId = remove.dataset.deleteProduct;
      askConfirm("Delete product?", "This product will be removed from the catalog.", function () { deleteProduct(productId); });
    }
  });
  document.getElementById("add-product").addEventListener("click", function () { productForm(null); });
  document.getElementById("dialog-content").addEventListener("submit", async function (event) {
    var form = event.target.closest("#product-form");
    if (!form) return;
    event.preventDefault();
    var data = new FormData(form);
    var originalId = String(data.get("originalId") || "");
    var name = String(data.get("name") || "").trim();
    var category = String(data.get("category") || "").trim();
    var price = Number(data.get("price"));
    var stock = Number(data.get("stock"));
    var description = String(data.get("description") || "").trim();
    var id = originalId || name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    var product = originalId ? products.find(function (item) { return item.id === originalId; }) : null;
    var mainFile = form.querySelector('[name="mainImage"]').files[0] || null;
    var galleryFiles = Array.from(form.querySelector('[name="galleryImages"]').files);
    var selectedFiles = (mainFile ? [mainFile] : []).concat(galleryFiles);
    var uploadMessage = form.querySelector(".image-upload-error");
    function showFormError(message) {
      if (uploadMessage) {
        uploadMessage.textContent = message;
        uploadMessage.hidden = false;
      }
      notify(message, "error");
    }
    if (!id || !name || !category || !description || !Number.isFinite(price) || price < 0 || !Number.isInteger(price) || !Number.isInteger(stock) || stock < 0) {
      notify("Enter a name, category, description, whole-number price, and stock quantity of zero or more.", "error");
      return;
    }
    if ((!originalId && !mainFile) || selectedFiles.some(function (file) { return !validImageFile(file); })) {
      showFormError("Choose a main image for a new product. Images must be JPEG, PNG or WEBP and no larger than 5 MB each.");
      return;
    }
    if (!originalId && products.some(function (item) { return item.id === id; })) {
      notify("A product with this name already exists. Choose a different name.", "error");
      return;
    }

    var submit = form.querySelector('[type="submit"]');
    if (submit) submit.disabled = true;
    var uploaded = [];
    var saved = false;
    try {
      var uploadedMain = mainFile ? await uploadProductImage(id, mainFile, "main") : null;
      if (uploadedMain) uploaded.push(uploadedMain);
      var uploadedGallery = [];
      for (var i = 0; i < galleryFiles.length; i++) {
        var galleryUpload = await uploadProductImage(id, galleryFiles[i], "gallery-" + i);
        uploaded.push(galleryUpload);
        uploadedGallery.push(galleryUpload.url);
      }
      var categoryId = await upsertCategory(category);
      var imageUrl = uploadedMain ? uploadedMain.url : (product ? product.image : "");
      var galleryUrls = galleryFiles.length ? uploadedGallery : (product ? product.gallery || [] : []);
      var result;
      if (originalId) {
        var updateValues = {
          name: name,
          category_id: categoryId,
          price: price,
          description: description,
          best_seller: data.has("bestSeller"),
          is_active: data.has("isActive"),
          stock_quantity: stock,
        };
        if (uploadedMain) updateValues.image = imageUrl;
        if (galleryFiles.length) updateValues.gallery = galleryUrls;
        result = await window.velvoraDb.from("products").update(updateValues).eq("id", originalId).select();
      } else {
        result = await window.velvoraDb.from("products").insert({
          id: id,
          category_id: categoryId,
          name: name,
          description: description,
          price: price,
          image: imageUrl,
          ingredients: [],
          gallery: galleryUrls,
          allergens: "",
          best_seller: data.has("bestSeller"),
          is_active: data.has("isActive"),
          stock_quantity: stock,
        }).select();
      }
      if (result.error || !result.data || !result.data.length) throw result.error || new Error("No product row was saved.");
      saved = true;
    } catch (error) {
      console.error("Could not upload or save product images/product.", error);
      var rollbackError = null;
      if (!saved) {
        try { await rollbackUploadedImages(uploaded); }
        catch (cleanupError) {
          rollbackError = cleanupError;
          console.error("Could not remove uploaded images after product save failed.", cleanupError);
        }
      }
      showFormError("Could not upload or save this product: " + (error.message || "Please try again.") +
        (rollbackError ? " Uploaded image cleanup also failed: " + (rollbackError.message || "unknown error") : ""));
      if (submit) submit.disabled = false;
      return;
    }
    closeDialog();
    var oldImages = product ? (uploadedMain ? [product.image] : []).concat(galleryFiles.length ? product.gallery || [] : []) : [];
    var warning = "";
    try { await removeUnusedProductImages(oldImages); }
    catch (cleanupError) {
      console.error("Product saved, but replaced images could not be cleaned up.", cleanupError);
      warning = " Product saved, but image cleanup failed: " + (cleanupError.message || "unknown error");
    }
    try { await refreshProductsAfterWrite(); }
    catch (refreshError) {
      console.error("Product saved, but the catalog refresh failed.", refreshError);
      warning += " Catalog refresh failed: " + (refreshError.message || "unknown error");
    }
    notify((originalId ? "Product changes saved." : "Product added to the catalog.") + warning, warning ? "error" : "success");
  });
  document.getElementById("messages-table").addEventListener("click", function (event) {
    var button = event.target.closest("[data-delete-message]");
    if (!button) return;
    var id = button.dataset.deleteMessage;
    askConfirm("Delete message?", "This contact message will be permanently deleted.", function () { deleteMessage(id); });
  });
  document.getElementById("subscribers-table").addEventListener("click", function (event) {
    var button = event.target.closest("[data-delete-subscriber]");
    if (!button) return;
    var id = button.dataset.deleteSubscriber;
    askConfirm("Remove subscriber?", "This subscriber will be removed from the list.", function () { deleteSubscriber(id); });
  });

  await loadAllData();
}
