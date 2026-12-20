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
      header.innerHTML = `<div class="announcement">Free delivery on orders over 500 EGP! &nbsp;·&nbsp; <a href="#" data-nojump>Track Order</a> &nbsp;·&nbsp; <a href="#" data-nojump>Help</a> &nbsp;·&nbsp; <span id="account-slot"></span></div>
        <header class="site-header"><div class="container header-inner">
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
      var link = document.getElementById("account-link");
      var slot = document.getElementById("account-slot");

      if (link) {
        link.textContent = s
          ? "Hi, " + VelvoraStore.escapeHTML(s.name.split(" ")[0])
          : "Account";
        link.href = s ? "#" : "../pages/login.html";

        if (!inPages && !s) {
          link.href = "pages/login.html";
        }
      }

      if (slot) {
        slot.innerHTML = s
          ? '<a href="#" id="logout-link">' +
            VelvoraStore.escapeHTML(s.name.split(" ")[0]) +
            " · Logout</a>"
          : "";
      }
    }

    refresh();
    document.addEventListener("velvora:change", refresh);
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

    document.addEventListener("click", function (e) {
      if (e.target.id === "logout-link" || e.target.closest("#logout-link")) {
        e.preventDefault();
        VelvoraStore.logout();
        location.href = base + "index.html";
      }
    });

    var year = document.getElementById("year");

    if (year) {
      year.textContent = new Date().getFullYear();
    }

    var nf = document.getElementById("newsletter-form");

    if (nf) {
      nf.addEventListener("submit", function (e) {
        e.preventDefault();
        var msg = document.getElementById("newsletter-message");
        var email = document.getElementById("newsletter-email").value.trim().toLowerCase();
        var added = VelvoraStore.saveSubscriber(email, new Date().toISOString());
        if (msg) msg.textContent = added ? "Thanks for subscribing!" : "You’re already subscribed.";

        nf.reset();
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

    return `<article class="card" data-id="${store.escapeHTML(product.id)}" data-name="${store.escapeHTML(product.name)}" data-category="${store.escapeHTML(product.category)}" data-price="${Number(product.price)}" data-search="${store.escapeHTML((product.name + " " + product.description + " " + product.category).toLowerCase())}">
      <a href="${onPages ? "" : "pages/"}${product.isAddition ? "product.html?id=" + encodeURIComponent(product.id) : "product-" + encodeURIComponent(product.id) + ".html"}">
        <img class="card-img" data-fallback src="${onPages ? "../assets/images/" : "assets/images/"}${store.escapeHTML(product.image)}" alt="${store.escapeHTML(product.name)}" loading="lazy">
        <div class="card-body"><span class="card-cat">${store.escapeHTML(product.category)}</span><h3>${store.escapeHTML(product.name)}</h3><div class="card-price">${product.price} EGP</div></div>
      </a>
      <div class="card-body card-footer"><button class="button" data-add="${store.escapeHTML(product.id)}">Add to Cart</button></div>
    </article>`;
  };

  window.syncProductCards = function () {
    if (!window.VelvoraStore || !window.PRODUCTS) return;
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
        link.href = onProductPage(product.id, product.isAddition, pagesContext);
        var image = link.querySelector("img");
        if (image) {
          image.src = (location.pathname.toLowerCase().indexOf("/pages/") >= 0 ? "../assets/images/" : "assets/images/") + VelvoraStore.escapeHTML(product.image);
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
  };

  function onProductPage(id, isAddition, onPages) {
    return (onPages ? "" : "pages/") + (isAddition ? "product.html?id=" + encodeURIComponent(id) : "product-" + encodeURIComponent(id) + ".html");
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
    window.syncProductCards();
  });
})();
