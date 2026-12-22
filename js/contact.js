document.addEventListener("DOMContentLoaded", function () {
  var form = document.getElementById("contact-form");
  var msg = document.getElementById("contact-message");

  if (!form) {
    return;
  }

  VelvoraStore.ready.then(function () {
    var session = VelvoraStore.getSession();
    if (!session) return;
    var nameInput = document.getElementById("contact-name");
    var emailInput = document.getElementById("contact-email");
    if (!nameInput.value) nameInput.value = session.name || "";
    if (!emailInput.value) emailInput.value = session.email || "";
  }).catch(function () {
    msg.className = "notice notice--error";
    msg.textContent = "Sorry, your message could not be sent. Please try again.";
  });

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    var email = document.getElementById("contact-email").value.trim();
    var submit = form.querySelector('[type="submit"]') || form.querySelector("button");

    if (!form.checkValidity() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      msg.className = "notice notice--error";
      msg.textContent = "Please complete all fields with a valid email.";
      form.reportValidity();
      return;
    }

    if (submit) submit.disabled = true;
    try {
      var result = await window.velvoraDb.from("contact_messages").insert({
        name: document.getElementById("contact-name").value.trim(),
        email: email.toLowerCase(),
        message: document.getElementById("contact-message-input").value.trim(),
      });
      if (result.error) throw result.error;
      msg.className = "notice notice--success";
      msg.textContent = "Thank you! Your message has been received.";
      form.reset();
    } catch (error) {
      msg.className = "notice notice--error";
      msg.textContent = "Sorry, your message could not be sent. Please try again.";
    } finally {
      if (submit) submit.disabled = false;
    }
  });
});
