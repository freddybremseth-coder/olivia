(function () {
  "use strict";
  var root = document.querySelector(".da-choice");
  if (!root || !window.fetch) return;
  var form = root.querySelector("form");
  var status = root.querySelector('[role="status"]');
  var sending = false;
  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    var topic = form.elements.topic.value;
    if (sending || form.hidden || !["harvest","mill","taste"].includes(topic)) return;
    sending = true;
    var controls = Array.from(form.elements);
    controls.forEach(function (control) {control.disabled = true;});
    status.textContent = "Sender ønsket ditt …";
    var controller = new AbortController();
    var timer = setTimeout(function () {controller.abort();},8000);
    try {
      var result = await fetch("https://realtyflow.chatgenius.pro/api/public/donaanna-topic", {
        method:"POST", headers:{"Content-Type":"application/json"},
        signal:controller.signal, credentials:"omit", referrerPolicy:"no-referrer",
        body:JSON.stringify({topic:topic})
      });
      if (result.status !== 204) throw new Error("not recorded");
      form.hidden = true;
      status.textContent = "Takk for ønsket! Her er et tips fra oss.";
    } catch (_) {
      status.textContent = "Vi fikk ikke bekreftet svaret. Du kan fortsatt lese tipset nedenfor.";
      controls.forEach(function (control) {control.disabled = false;});
    } finally {
      clearTimeout(timer);
      sending = false;
      root.querySelectorAll("[data-tip]").forEach(function (node) {node.hidden = node.dataset.tip !== topic;});
      status.focus({preventScroll:true});
    }
  });
  form.hidden = false;
})();
