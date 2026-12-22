document.addEventListener("DOMContentLoaded", function () {
  var root = document.getElementById("orders-view");
  var refreshButton = document.getElementById("refresh-orders");
  var timer = null;
  var loading = false;

  function showError(message) {
    root.innerHTML = '<div class="notice notice--error" role="alert">' + VelvoraStore.escapeHTML(message) + "</div>";
  }

  function money(value) {
    return Number(value || 0).toLocaleString() + " EGP";
  }

  function render(rows) {
    if (!rows.length) {
      root.innerHTML = '<div class="empty-state">You have no orders yet. <a class="text-link" href="shop.html">Visit the shop</a></div>';
      return;
    }
    root.innerHTML = '<div class="orders-list">' + rows.map(function (order) {
      var items = (order.order_items || []).map(function (item) {
        return "<li>" + VelvoraStore.escapeHTML(item.product_name || "Item") + " × " +
          VelvoraStore.escapeHTML(item.quantity) + " — " + money(item.unit_price) + " each</li>";
      }).join("");
      var date = order.created_at ? new Date(order.created_at).toLocaleString() : "";
      var cancel = order.status === "pending"
        ? '<button type="button" class="button" data-cancel-order="' + VelvoraStore.escapeHTML(order.id) + '">Cancel order</button>'
        : "";
      var detailsUrl = "order.html?id=" + encodeURIComponent(order.id);
      var ready = order.status === "ready_for_pickup"
        ? '<p class="order-ready-notice">Ready for pickup: show this order number at the bakery and pay there.</p>'
        : "";
      return '<article class="order-card"><h2>' + VelvoraStore.escapeHTML(order.order_number) + '</h2>' +
        '<div class="order-card-meta"><span>' + VelvoraStore.escapeHTML(date) + '</span><span class="status-pill">' +
        VelvoraStore.escapeHTML(VelvoraStore.statusLabel(order.status)) + '</span></div>' + ready + '<ul>' + items +
        '</ul><p><strong>Total: ' + money(order.total) + '</strong></p><div class="order-card-actions"><a class="button" href="' +
        VelvoraStore.escapeHTML(detailsUrl) + '">View details</a>' + cancel +
        "</div></article>";
    }).join("") + "</div>";
  }

  async function loadOrders() {
    if (loading) return;
    loading = true;
    refreshButton.disabled = true;
    try {
      await VelvoraStore.ready;
      if (!VelvoraStore.getSession()) {
        location.replace("login.html?redirect=orders.html");
        return;
      }
      var result = await window.velvoraDb.from("orders")
        .select("id,order_number,status,total,notes,created_at,order_items(product_name,quantity,unit_price)")
        .order("created_at", { ascending: false });
      if (result.error) throw result.error;
      render(result.data || []);
    } catch (error) {
      showError("Your orders could not be loaded. Please try again.");
    } finally {
      loading = false;
      refreshButton.disabled = false;
    }
  }

  root.addEventListener("click", async function (event) {
    var button = event.target.closest("[data-cancel-order]");
    if (!button || !window.confirm("Cancel this order?")) return;
    var orderId = button.dataset.cancelOrder;
    button.disabled = true;
    try {
      var result = await window.velvoraDb.rpc("cancel_my_order", { p_order_id: orderId });
      if (result.error) throw result.error;
      await loadOrders();
    } catch (error) {
      button.disabled = false;
      showError(error && error.message ? error.message : "Could not cancel this order. Please try again.");
    }
  });

  refreshButton.addEventListener("click", loadOrders);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      if (timer) clearInterval(timer);
      timer = null;
    } else if (!timer) {
      loadOrders();
      timer = setInterval(loadOrders, 20000);
    }
  });

  VelvoraStore.ready.then(function () {
    if (!VelvoraStore.getSession()) {
      location.replace("login.html?redirect=orders.html");
      return;
    }
    loadOrders();
    if (!document.hidden) timer = setInterval(loadOrders, 20000);
  }).catch(function () {
    showError("Your orders could not be loaded. Please try again.");
  });
});
