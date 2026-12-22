document.addEventListener("DOMContentLoaded", function () {
  var root = document.getElementById("order-details-root");
  var orderId = new URLSearchParams(location.search).get("id") || "";
  var uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  var timer = null;
  var loadingStatus = false;
  var statusFinished = false;

  function showError(message) {
    root.innerHTML = '<div class="notice notice--error" role="alert">' + VelvoraStore.escapeHTML(message) + "</div>";
  }

  function money(value) {
    return Number(value || 0).toLocaleString() + " EGP";
  }

  function renderStatus(status) {
    var statusRoot = document.getElementById("order-status-view");
    if (!statusRoot) return;
    var steps = ["pending", "confirmed", "preparing", "ready_for_pickup"];
    var index = steps.indexOf(status);
    var finalState = status === "picked_up" || status === "cancelled";
    statusFinished = finalState;
    var progress = steps.map(function (step, stepIndex) {
      var complete = status === "picked_up" || (index >= 0 && stepIndex < index);
      var current = index === stepIndex;
      var classes = complete ? " order-step-done" : (current ? " order-step-current" : "");
      return '<span class="order-step' + classes + '">' + VelvoraStore.escapeHTML(VelvoraStore.statusLabel(step)) + "</span>";
    }).join("");
    statusRoot.innerHTML = '<p><span class="status-pill">Status: ' + VelvoraStore.escapeHTML(VelvoraStore.statusLabel(status)) +
      "</span></p>" + (finalState
        ? '<p class="order-final-state">' + VelvoraStore.escapeHTML(VelvoraStore.statusLabel(status)) + "</p>"
        : '<div class="order-progress" aria-label="Order progress">' + progress + "</div>") +
      (status === "ready_for_pickup" ? '<p class="notice notice--success">Your order is ready! Come to the bakery, show your order number and pay at pick-up.</p>' : "");
  }

  function render(order) {
    var date = order.created_at ? new Date(order.created_at).toLocaleString() : "";
    var items = (order.order_items || []).map(function (item) {
      return "<li>" + VelvoraStore.escapeHTML(item.product_name || "Item") + " × " +
        Number(item.quantity) + " — " + money(item.unit_price) + " each</li>";
    }).join("");
    root.innerHTML = '<section class="order-detail notice notice--success"><h1>Order details</h1>' +
      '<h2>' + VelvoraStore.escapeHTML(order.order_number) + '</h2>' +
      '<p>Placed ' + VelvoraStore.escapeHTML(date) + '</p>' +
      '<div id="order-status-view" aria-live="polite"><p class="notice" role="status">Loading order status...</p></div>' +
      '<h3>Items</h3><ul>' + (items || "<li>No order items were found.</li>") + '</ul>' +
      '<p><strong>Total: ' + money(order.total) + '</strong></p>' +
      '<h3>Pickup details</h3><p><strong>' + VelvoraStore.escapeHTML(order.customer_name) + '</strong><br>' +
      VelvoraStore.escapeHTML(order.customer_email || "") + '<br>' + VelvoraStore.escapeHTML(order.customer_phone || "") + '</p>' +
      (order.notes ? '<p><strong>Notes:</strong> ' + VelvoraStore.escapeHTML(order.notes) + '</p>' : "") +
      '<p>Collect your order at the bakery and pay there. Show your order number when you arrive.</p>' +
      '<a class="button" href="orders.html">My orders</a> <a class="button" href="../index.html">Back to home</a></section>';
    renderStatus(order.status);
  }

  async function refreshStatus() {
    if (loadingStatus || document.hidden) return;
    loadingStatus = true;
    try {
      var result = await window.velvoraDb.from("orders").select("status").eq("id", orderId).single();
      if (result.error || !result.data) throw result.error || new Error("Order status unavailable.");
      renderStatus(result.data.status);
      if (result.data.status === "picked_up" || result.data.status === "cancelled") {
        if (timer) clearInterval(timer);
        timer = null;
      }
    } catch (error) {
      var statusRoot = document.getElementById("order-status-view");
      if (statusRoot) statusRoot.innerHTML = '<p class="notice notice--error" role="alert">Order status could not be refreshed. Please try again later.</p>';
    } finally {
      loadingStatus = false;
    }
  }

  async function loadOrder() {
    if (!uuidPattern.test(orderId)) {
      showError("This order link is invalid.");
      return;
    }
    try {
      await VelvoraStore.ready;
      var session = VelvoraStore.getSession();
      if (!session) {
        location.replace("login.html?redirect=" + encodeURIComponent("order.html?id=" + orderId));
        return;
      }
      if (session.role !== "customer") {
        showError("This order is only available to the customer who placed it.");
        return;
      }
      var authResult = await window.velvoraDb.auth.getUser();
      if (authResult.error || !authResult.data.user) throw authResult.error || new Error("Could not verify your account.");
      var result = await window.velvoraDb.from("orders")
        .select("id,user_id,order_number,status,total,notes,customer_name,customer_phone,customer_email,created_at,order_items(product_name,quantity,unit_price)")
        .eq("id", orderId).eq("user_id", authResult.data.user.id).single();
      if (result.error || !result.data) throw result.error || new Error("Order unavailable.");
      render(result.data);
      if (result.data.status !== "picked_up" && result.data.status !== "cancelled" && !document.hidden) {
        timer = setInterval(refreshStatus, 20000);
      }
    } catch (error) {
      console.error("Could not load order details.", error);
      showError("This order could not be loaded. It may not exist or may belong to another customer.");
    }
  }

  document.addEventListener("visibilitychange", function () {
    if (document.hidden && timer) {
      clearInterval(timer);
      timer = null;
    } else if (!document.hidden && !timer && !statusFinished && document.getElementById("order-status-view")) {
      refreshStatus();
      timer = setInterval(refreshStatus, 20000);
    }
  });

  loadOrder();
});
