(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    var inPages = location.pathname.toLowerCase().indexOf("/pages/") >= 0;
    var base = inPages ? "../" : "";
    var header = document.getElementById("site-header");
    var footer = document.getElementById("site-footer");

    function active(name) {
      return location.pathname.toLowerCase().endsWith(name) ? "active" : "";
    }

    if (header) {
      header.innerHTML = `<header class="site-header"><div class="header-inner">
          <a class="brand" href="${base}index.html"><img src="${base}assets/images/logo.jpg" alt="Velvora Logo"></a>
          <nav class="main-nav" id="main-navigation" aria-label="Main navigation">
            <a class="${active("index.html")}" href="${base}index.html">Home</a>
            <a class="${active("shop.html")}" href="${base}pages/shop.html">Shop</a>
            <a class="${active("about.html")}" href="${base}pages/about.html">About</a>
            <a class="${active("contact.html")}" href="${base}pages/contact.html">Contact</a>
            <form class="search-form search-form--mobile" action="${base}pages/shop.html" role="search">
              <input name="search" aria-label="Search croissants" placeholder="Find a treat&hellip;">
              <button type="submit" aria-label="Search"><span aria-hidden="true">&#x2315;</span></button>
            </form>
          </nav>
          <div class="header-actions">
            <form class="search-form search-form--desktop" action="${base}pages/shop.html" role="search">
              <input name="search" aria-label="Search croissants" placeholder="Find a treat&hellip;">
              <button type="submit" aria-label="Search"><span aria-hidden="true">&#x2315;</span></button>
            </form>
            <a class="cart-link" aria-label="Cart, 0 items" href="${base}pages/cart.html">
              <svg aria-hidden="true" viewBox="0 0 24 24" focusable="false"><path d="M3 4h2l2.1 10.1a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 1.9-1.4L22 8H6"/><circle cx="10" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/></svg>
              <span class="cart-count" aria-hidden="true">0</span>
            </a>
            <div class="account-wrap">
              <button type="button" class="account-link" id="account-link" aria-controls="account-dropdown" aria-expanded="false" aria-haspopup="false"><span data-account-label>Log in</span><svg class="account-chevron" aria-hidden="true" viewBox="0 0 12 8" focusable="false"><path d="m1 1 5 5 5-5"/></svg></button>
              <div class="account-dropdown" id="account-dropdown" role="menu" aria-label="Account menu" hidden>
                <div class="account-summary"><strong data-account-name hidden></strong><span data-account-email hidden></span></div>
                <a class="account-menu-link my-orders-link" id="my-orders-link" href="${base}pages/orders.html" role="menuitem">My Orders</a>
                <a class="account-menu-link dashboard-nav" id="dashboard-nav" href="${base}pages/admin.html" role="menuitem">Dashboard</a>
                <button class="account-menu-link account-logout" type="button" data-account-logout role="menuitem">Log out</button>
                <div class="account-error error-message" role="alert" hidden></div>
              </div>
            </div>
            <button class="menu-toggle" type="button" aria-label="Open navigation" aria-controls="main-navigation" aria-expanded="false"><svg aria-hidden="true" viewBox="0 0 24 24" focusable="false"><path d="M3 6h18M3 12h18M3 18h18"/></svg></button>
          </div>
        </div></header>`;
    }


    if (footer) {
      footer.innerHTML = `<footer class="site-footer"><div class="container"><div class="footer-grid">

        <div>
          <a href="${base}index.html" class="brand">
            <img src="${base}assets/images/logo.jpg" alt="Velvora Logo">
          </a>
          <p class="footer-note" style="margin-top:16px">A little French patisserie magic, baked fresh and shared with love.</p>
        </div>

        <div><h3>Quick Links</h3><div class="footer-links">
          <a href="${base}index.html">Home</a><a href="${base}pages/shop.html">Shop</a>
          <a href="${base}pages/about.html">About Us</a><a href="${base}pages/contact.html">Contact</a>
        </div></div>

        <div><h3>Customer Support</h3><div class="footer-links">
          <a href="#" data-nojump>Help Center</a><a href="#" data-nojump>Track Order</a><a href="#" data-nojump>FAQs</a>
        </div><p class="footer-contact">Contact details: PLACEHOLDER<br>hello@example.com · +20 100 000 0000</p>
          <p><a href="#" data-nojump aria-label="Instagram">◎</a> &nbsp; <a href="#" data-nojump aria-label="Facebook">f</a> &nbsp; <a href="#" data-nojump aria-label="TikTok">♪</a></p></div>

        <div><h3>Sweet notes from us</h3><p class="footer-note">Join our newsletter for bakery news.</p>
          <form class="newsletter" id="newsletter-form"><label class="sr-only" for="newsletter-email">Email address</label>
            <input id="newsletter-email" type="email" required placeholder="Your email"><button class="button" type="submit">Join</button>
          </form><div id="newsletter-message" class="footer-note" aria-live="polite"></div></div>

      </div><div class="copyright">© <span id="year"></span> Velvora. Baked with love.</div></div></footer>`;
    }


    document.body.insertAdjacentHTML(
      "beforeend",
      '<div class="toast" role="status" aria-live="polite"></div>',
    );
    document.body.insertAdjacentHTML("beforeend", '<dialog class="logout-dialog" aria-labelledby="logout-dialog-title"><h2 id="logout-dialog-title">Log out?</h2><p>Are you sure you want to log out of Velvora?</p><div class="logout-error error-message" role="alert" hidden></div><div class="logout-actions"><button type="button" class="small-button" data-logout-cancel>Cancel</button><button type="button" class="button danger-button" data-logout-confirm>Log out</button></div></dialog>');

    window.showToast = function (m) {
      var t = document.querySelector(".toast");

      if (t) {
        t.textContent = m;
        t.classList.add("show");
        clearTimeout(window._toastTimer);
        window._toastTimer = setTimeout(function () {
          t.classList.remove("show");
        }, 2400);
      }
    };

    var accountButton = document.getElementById("account-link");
    var accountDropdown = document.getElementById("account-dropdown");
    var accountWrap = document.querySelector(".account-wrap");
    var accountError = document.querySelector(".account-error");
    var logoutButton = document.querySelector("[data-account-logout]");
    var logoutDialog = document.querySelector(".logout-dialog");
    var logoutConfirm = logoutDialog.querySelector("[data-logout-confirm]");
    var logoutCancel = logoutDialog.querySelector("[data-logout-cancel]");
    var logoutError = logoutDialog.querySelector(".logout-error");
    var menuToggle = document.querySelector(".menu-toggle");
    var mainNav = document.querySelector(".main-nav");

    function setAccountOpen(open, returnFocus) {
      if (!accountButton || !accountDropdown) return;
      accountDropdown.hidden = !open;
      accountButton.setAttribute("aria-expanded", String(open));
      if (open) {
        var firstItem = accountDropdown.querySelector('[role="menuitem"]:not([hidden])');
        if (firstItem) firstItem.focus();
      } else if (returnFocus) accountButton.focus();
    }

    function refresh() {
      var badge = document.querySelector(".cart-count");
      var s = VelvoraStore.getSession();
      var isAdmin = !!s && s.role === "admin";
      var cartLink = document.querySelector(".cart-link");
      var ordersLink = document.getElementById("my-orders-link");
      var dashboardLink = document.getElementById("dashboard-nav");
      var accountName = document.querySelector("[data-account-name]");
      var accountEmail = document.querySelector("[data-account-email]");
      var accountLabel = document.querySelector("[data-account-label]");
      if (badge) badge.textContent = VelvoraStore.getCartCount();
      if (cartLink) {
        cartLink.hidden = isAdmin;
        cartLink.setAttribute("aria-label", "Cart, " + VelvoraStore.getCartCount() + " items");
      }
      if (ordersLink) {
        ordersLink.hidden = !s || isAdmin;
        if (!ordersLink.hidden && active("orders.html")) ordersLink.setAttribute("aria-current", "page");
        else ordersLink.removeAttribute("aria-current");
      }
      if (dashboardLink) {
        dashboardLink.hidden = !isAdmin;
        if (!dashboardLink.hidden && active("admin.html")) dashboardLink.setAttribute("aria-current", "page");
        else dashboardLink.removeAttribute("aria-current");
      }
      if (accountButton) {
        var displayName = s && String(s.name || "").trim();
        if (accountLabel) accountLabel.textContent = displayName || (s ? "Account" : "Log in");
        var chevron = accountButton.querySelector(".account-chevron");
        if (chevron) chevron.hidden = !s;
        accountButton.setAttribute("aria-label", s ? (displayName || "Account") + " menu" : "Log in");
        accountButton.setAttribute("aria-haspopup", s ? "menu" : "false");
      }
      if (accountName) {
        accountName.textContent = s && String(s.name || "").trim() || "";
        accountName.hidden = !accountName.textContent;
      }
      if (accountEmail) {
        accountEmail.textContent = s && String(s.email || "").trim() || "";
        accountEmail.hidden = !accountEmail.textContent;
      }
      if (accountDropdown) accountDropdown.hidden = !s || accountButton.getAttribute("aria-expanded") !== "true";
      if (accountButton) accountButton.setAttribute("aria-expanded", String(!!s && !accountDropdown.hidden));
      if (accountError) accountError.hidden = true;
      var warning = VelvoraStore.takeSessionWarning();
      if (warning) showToast(warning);
    }

    if (accountButton) {
      accountButton.addEventListener("click", function () {
        if (!VelvoraStore.getSession()) {
          location.href = base + "pages/login.html";
          return;
        }
        setAccountOpen(accountDropdown.hidden, false);
        if (accountError) accountError.hidden = true;
      });
      accountButton.addEventListener("keydown", function (event) {
        if (event.key === "ArrowDown" && !accountDropdown.hidden) {
          event.preventDefault();
          var firstItem = accountDropdown.querySelector('[role="menuitem"]:not([hidden])');
          if (firstItem) firstItem.focus();
        }
      });
    }

    document.addEventListener("click", function (event) {
      if (accountWrap && !accountWrap.contains(event.target)) setAccountOpen(false, false);
      if (mainNav && mainNav.classList.contains("open") && !mainNav.contains(event.target) && !menuToggle.contains(event.target)) {
        mainNav.classList.remove("open");
        menuToggle.setAttribute("aria-expanded", "false");
      }
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        if (accountDropdown && !accountDropdown.hidden) setAccountOpen(false, true);
        if (mainNav && mainNav.classList.contains("open")) {
          mainNav.classList.remove("open");
          menuToggle.setAttribute("aria-expanded", "false");
          menuToggle.focus();
        }
      }
      if (accountDropdown && !accountDropdown.hidden && ["ArrowDown", "ArrowUp", "Home", "End"].indexOf(event.key) >= 0) {
        var items = Array.from(accountDropdown.querySelectorAll('[role="menuitem"]:not([hidden])'));
        var index = items.indexOf(document.activeElement);
        if (!items.length) return;
        if (event.key === "Home") index = 0;
        else if (event.key === "End") index = items.length - 1;
        else index = (index + (event.key === "ArrowDown" ? 1 : items.length - 1)) % items.length;
        event.preventDefault();
        items[index].focus();
      }
    });

    if (logoutButton) logoutButton.addEventListener("click", function () {
      if (accountError) accountError.hidden = true;
      logoutError.hidden = true;
      logoutDialog.showModal();
    });
    logoutCancel.addEventListener("click", function () { logoutDialog.close(); });
    logoutDialog.addEventListener("click", function (event) {
      if (event.target === logoutDialog) logoutDialog.close();
    });
    logoutDialog.addEventListener("close", function () {
      if (logoutButton) logoutButton.focus();
    });
    logoutConfirm.addEventListener("click", async function () {
      logoutConfirm.disabled = true;
      logoutCancel.disabled = true;
      logoutError.hidden = true;
      try {
        await VelvoraStore.logout();
        location.href = base + "index.html";
      } catch (error) {
        console.error("Could not log out.", error);
        var message = "Could not log out. " + VelvoraStore.escapeHTML(error && error.message || "Please try again.");
        logoutError.innerHTML = message;
        logoutError.hidden = false;
        showToast("Could not log out. Please try again.");
      } finally {
        logoutConfirm.disabled = false;
        logoutCancel.disabled = false;
      }
    });

    VelvoraStore.ready.then(refresh).catch(function () {
      if (window.showToast) showToast("Store data could not be loaded. Please refresh the page.");
    });
    document.addEventListener("velvora:change", function () {
      VelvoraStore.ready.then(refresh);
    });
    document.querySelectorAll("[data-nojump]").forEach(function (a) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
      });
    });

    if (menuToggle && mainNav) {
      menuToggle.addEventListener("click", function () {
        var open = mainNav.classList.toggle("open");
        menuToggle.setAttribute("aria-expanded", String(open));
        menuToggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
      });
      mainNav.querySelectorAll("a").forEach(function (link) {
        link.addEventListener("click", function () {
          mainNav.classList.remove("open");
          menuToggle.setAttribute("aria-expanded", "false");
        });
      });
    }

    var year = document.getElementById("year");

    if (year) {
      year.textContent = new Date().getFullYear();
    }

    var nf = document.getElementById("newsletter-form");

    if (nf) {
      nf.addEventListener("submit", async function (e) {
        e.preventDefault();
        var msg = document.getElementById("newsletter-message");
        var email = document.getElementById("newsletter-email").value.trim().toLowerCase();
        var button = nf.querySelector('button[type="submit"]');
        if (msg) { msg.textContent = ""; msg.className = "footer-note"; }
        if (button) button.disabled = true;
        try {
          var result = await window.velvoraDb.from("newsletter_subscribers").insert({ email: email });
          if (!result.error) {
            if (msg) { msg.className = "footer-note"; msg.textContent = "Thanks for subscribing!"; }
            nf.reset();
          } else if (result.error.code === "23505") {
            if (msg) { msg.className = "footer-note"; msg.textContent = "You\u2019re already subscribed."; }
            nf.reset();
          } else if (msg) {
            msg.className = "footer-note error-text";
            msg.textContent = "Something went wrong. Please try again.";
          }
        } catch (error) {
          console.error("Could not subscribe to the newsletter.", error);
          if (msg) { msg.className = "footer-note error-text"; msg.textContent = "Something went wrong. Please try again."; }
        } finally {
          if (button) button.disabled = false;
        }
      });
    }
    document.querySelectorAll("img[data-fallback]").forEach(function (im) {
      im.addEventListener(
        "error",
        function () {
          im.src = base + "assets/images/placeholder.svg";
        },
        { once: true },
      );
    });
  });

  window.renderProductCard = function (product) {
    var store = VelvoraStore;
    var onPages = location.pathname.toLowerCase().indexOf("/pages/") >= 0;
    var imageUrl = store.productImageUrl(product.image, onPages);

    return `<article class="card" data-id="${store.escapeHTML(product.id)}" data-name="${store.escapeHTML(product.name)}" data-category="${store.escapeHTML(product.category)}" data-price="${Number(product.price)}" data-search="${store.escapeHTML((product.name + " " + product.description + " " + product.category).toLowerCase())}">
      <a href="${onPages ? "" : "pages/"}product.html?id=${encodeURIComponent(product.id)}">
        <img class="card-img" data-fallback src="${store.escapeHTML(imageUrl)}" alt="${store.escapeHTML(product.name)}" loading="lazy">
        <div class="card-body"><span class="card-cat">${store.escapeHTML(product.category)}</span><h3>${store.escapeHTML(product.name)}</h3><div class="card-price">${Number(product.price)} EGP</div></div>
      </a>
      <div class="card-body card-footer"><button class="button" data-add="${store.escapeHTML(product.id)}">Add to Cart</button></div>
    </article>`;
  };

  window.syncProductCards = function () {
    if (!window.VelvoraStore) return Promise.resolve();
    return VelvoraStore.ready.then(function () {
    var pagesContext = location.pathname.toLowerCase().indexOf("/pages/") >= 0;
    var catalog = VelvoraStore.getProducts();
    document.querySelectorAll("article.card[data-id]").forEach(function (card) {
      var product = catalog.find(function (item) { return item.id === card.dataset.id; });
      if (!product) return;
      card.hidden = product.isActive === false;
      card.dataset.name = product.name;
      card.dataset.category = product.category;
      card.dataset.price = product.price;
      card.dataset.search = (product.name + " " + product.description + " " + product.category).toLowerCase();
      var link = card.querySelector("a");
      if (link) {
        link.href = onProductPage(product.id, pagesContext);
        var image = link.querySelector("img");
        if (image) {
          image.src = VelvoraStore.productImageUrl(product.image, pagesContext);
          image.alt = VelvoraStore.escapeHTML(product.name);
        }
        var cat = link.querySelector(".card-cat");
        var title = link.querySelector("h3");
        var price = link.querySelector(".card-price");
        if (cat) cat.textContent = product.category;
        if (title) title.textContent = product.name;
        if (price) price.textContent = product.price + " EGP";
      }
      var add = card.querySelector("[data-add]");
      if (add) add.dataset.add = product.id;
    });
    });
  };

  function onProductPage(id, onPages) {
    return (onPages ? "" : "pages/") + "product.html?id=" + encodeURIComponent(id);
  }

  document.addEventListener("click", function (event) {
    var add = event.target.closest("[data-add]");

    if (add) {
      VelvoraStore.addToCart(add.dataset.add, 1);

      if (window.showToast) {
        showToast("Added to your cart ♡");
      }
    }
  });

  document.addEventListener(
    "error",
    function (event) {
      if (event.target && event.target.matches && event.target.matches("img[data-fallback]")) {
        event.target.dataset.fallback = "done";
        event.target.src =
          (location.pathname.toLowerCase().indexOf("/pages/") >= 0
            ? "../assets/images/"
            : "assets/images/") + "placeholder.svg";
      }
    },
    true,
  );

  document.addEventListener("DOMContentLoaded", function () {
    window.syncProductCards().catch(function () {
      if (window.showToast) showToast("Products could not be loaded. Please refresh the page.");
    });
  });
})();
