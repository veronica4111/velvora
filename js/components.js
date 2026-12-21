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
      header.innerHTML = `<header class="site-header"><div class="container header-inner">
          <a class="brand" href="${base}index.html"><img src="${base}assets/images/logo.jpg" alt="Velvora Logo">
          <button class="menu-toggle" aria-label="Open navigation" aria-expanded="false">☰</button>
          <nav class="main-nav" aria-label="Main navigation">
            <a class="${active("index.html")}" href="${base}index.html">Home</a>
            <a class="${active("shop.html")}" href="${base}pages/shop.html">Shop</a>
            <a class="${active("about.html")}" href="${base}pages/about.html">About</a>
            <a class="${active("contact.html")}" href="${base}pages/contact.html">Contact</a>
            <a class="dashboard-nav ${active("admin.html")}" href="${base}pages/admin.html" hidden>Dashboard</a>
          </nav>
          <div class="header-actions">
            <form class="search-form" action="${base}pages/shop.html">
              <input name="search" aria-label="Search croissants" placeholder="Find a treat…">
              <button aria-label="Search">⌕</button>
            </form>
             <a class="my-orders-link" id="my-orders-link" href="${base}pages/orders.html" hidden>My Orders</a>
             <a class="account-link" id="account-link" href="${base}pages/login.html">Account</a>
             <a class="cart-link" aria-label="Cart" href="${base}pages/cart.html">🛒<span class="cart-count">0</span></a>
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

    function refresh() {
      var badge = document.querySelector(".cart-count");

      if (badge) {
        badge.textContent = VelvoraStore.getCartCount();
      }

      var s = VelvoraStore.getSession();
      var dashboardLink = document.querySelector(".dashboard-nav");
      if (dashboardLink) dashboardLink.hidden = !s || s.role !== "admin";
      var ordersLink = document.getElementById("my-orders-link");
      if (ordersLink) ordersLink.hidden = !s;
      var link = document.getElementById("account-link");

      if (link) {
        link.textContent = s
          ? "Hi, " + s.name.split(" ")[0]
          : "Account";
        link.href = s ? "#" : "../pages/login.html";

        if (!inPages && !s) {
          link.href = "pages/login.html";
        }
        if (!link.dataset.logoutHandler) {
          link.dataset.logoutHandler = "true";
          link.addEventListener("click", async function (event) {
            if (!VelvoraStore.getSession()) return;
            event.preventDefault();
            if (!window.confirm("Log out of Velvora?")) return;
            try {
              await VelvoraStore.logout();
              location.href = base + "index.html";
            } catch (error) {
              showToast("Could not log out. Please try again.");
            }
          });
        }
      }

    }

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

    var toggle = document.querySelector(".menu-toggle");
    var nav = document.querySelector(".main-nav");

    if (toggle && nav) {
      toggle.addEventListener("click", function () {
        var open = nav.classList.toggle("open");
        toggle.setAttribute("aria-expanded", String(open));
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
        if (button) button.disabled = true;
        try {
          var result = await window.velvoraDb.from("newsletter_subscribers").insert({ email: email });
          if (!result.error) {
            if (msg) msg.textContent = "Thanks for subscribing!";
            nf.reset();
          } else if (result.error.code === "23505") {
            if (msg) msg.textContent = "You’re already subscribed.";
            nf.reset();
          } else if (msg) {
            msg.textContent = "Something went wrong. Please try again.";
          }
        } catch (error) {
          if (msg) msg.textContent = "Something went wrong. Please try again.";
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
    var image = String(product.image || "placeholder.svg");
    var imageUrl = (onPages ? "../assets/" : "assets/") + (image.indexOf("../") === 0 ? image.slice(3) : "images/" + image);

    return `<article class="card" data-id="${store.escapeHTML(product.id)}" data-name="${store.escapeHTML(product.name)}" data-category="${store.escapeHTML(product.category)}" data-price="${Number(product.price)}" data-search="${store.escapeHTML((product.name + " " + product.description + " " + product.category).toLowerCase())}">
      <a href="${onPages ? "" : "pages/"}product.html?id=${encodeURIComponent(product.id)}">
        <img class="card-img" data-fallback src="${store.escapeHTML(imageUrl)}" alt="${store.escapeHTML(product.name)}" loading="lazy">
        <div class="card-body"><span class="card-cat">${store.escapeHTML(product.category)}</span><h3>${store.escapeHTML(product.name)}</h3><div class="card-price">${product.price} EGP</div></div>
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
          var path = String(product.image || "placeholder.svg");
          image.src = (pagesContext ? "../assets/" : "assets/") + (path.indexOf("../") === 0 ? path.slice(3) : "images/" + path);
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
