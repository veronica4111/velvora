document.addEventListener("DOMContentLoaded", function () {
  var form = document.getElementById("contact-form");
  var msg = document.getElementById("contact-message");

  if (!form) {
    return;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var email = document.getElementById("contact-email").value.trim();

    if (!form.checkValidity() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      msg.className = "notice notice--error";
      msg.textContent = "Please complete all fields with a valid email.";
      form.reportValidity();
      return;
    }

    VelvoraStore.saveMessage({
      id: "msg-" + Date.now(),
      name: document.getElementById("contact-name").value.trim(),
      email: email.toLowerCase(),
      message: document.getElementById("contact-message-input").value.trim(),
      date: new Date().toISOString(),
    });
    msg.className = "notice notice--success";
    msg.textContent = "Thank you! Your message has been received.";
    form.reset();
  });
});
