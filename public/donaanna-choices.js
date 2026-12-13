(function () {
  "use strict";
  var root = document.querySelector(".da-choice");
  if (!root || !window.fetch) return;
  var form = root.querySelector("form");
  var status = root.querySelector('[role="status"]');
  var poll = root.id === "stem";
  var flavours = {sitron:"sitron",rosmarin:"rosmarin",hvitlok:"hvitløk",chili:"chili"};
  var allowed = poll ? Object.keys(flavours) : ["harvest","mill","taste"];
  var key = "da-bordoliven-v1";
  if (poll) {
    try {
      if (window.sessionStorage.getItem(key) === "voted") {
        status.textContent = "Takk! Du har allerede stemt i denne fanen.";
        return;
      }
    } catch (_) {}
  }
  var sending = false;
  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    var topic = form.elements.topic.value;
    if (sending || form.hidden || !allowed.includes(topic)) return;
    sending = true;
    var controls = Array.from(form.elements);
    controls.forEach(function (control) {control.disabled = true;});
    status.textContent = poll ? "Sender stemmen din …" : "Sender ønsket ditt …";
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
      if (poll) {
        try { window.sessionStorage.setItem(key,"voted"); } catch (_) {}
      }
      status.textContent = poll ? "Takk! Vi har registrert stemmen din på " + flavours[topic] + "." : "Takk for ønsket! Her er et tips fra oss.";
    } catch (_) {
      status.textContent = poll ? "Vi fikk ikke bekreftet stemmen din. Prøv igjen litt senere." : "Vi fikk ikke bekreftet svaret. Du kan fortsatt lese tipset nedenfor.";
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
