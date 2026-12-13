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
  var endpoint = "https://realtyflow.chatgenius.pro/api/public/donaanna-topic";
  var notes = {
    sitron:"Prøv å lukte på et tynt flak sitronskall ved siden av en grønn oliven. Hvor mye av olivenduften kjenner du fortsatt?",
    rosmarin:"Gni én rosmarinnål mellom fingrene. Kjenn på duften før du smaker en oliven. Hvor lenge sitter rosmarinen igjen?",
    hvitlok:"Gni litt hvitløk på bare den ene halvdelen av en ristet brødskive. Smak begge med samme type oliven. Hva endrer seg?",
    chili:"Prøv én bordoliven uten krydder og en til med et lite flak chili. Hvilken smak blir igjen etter at varmen har lagt seg?"
  };
  async function showTally() {
    var box = root.querySelector("[data-tally]");
    if (!box || !box.querySelector) return;
    var controller = new AbortController();
    var timer = setTimeout(function(){controller.abort();},5000);
    try {
      var response = await fetch(endpoint,{credentials:"omit",referrerPolicy:"no-referrer",signal:controller.signal});
      if (response.status !== 200) return;
      var data = await response.json();
      if (!data || typeof data !== "object" || Array.isArray(data)) return;
      var values = Object.keys(flavours).map(function(name){return data[name] === undefined ? 0 : data[name];});
      if (!values.every(function(n){return Number.isSafeInteger(n) && n >= 0;})) return;
      var total = values.reduce(function(sum,n){return sum+n;},0);
      var text = box.querySelector("[data-tally-summary]");
      if (total < 5) {
        text.textContent = "Her viser vi fordelingen når panelet har fått fem stemmer.";
      } else {
        text.textContent = "Slik fordeler de " + total + " stemmene seg så langt";
        values.forEach(function(n,i){
          var row = box.querySelector('[data-result="' + i + '"]');
          row.querySelector("meter").value = n / total;
          row.querySelector("[data-count]").textContent = String(n);
          row.hidden = false;
        });
      }
      box.hidden = false;
    } catch (_) { /* A missing tally never invalidates a recorded vote. */ }
    finally {clearTimeout(timer);}
  }
  if (poll) {
    try {
      if (window.sessionStorage.getItem(key) === "voted") {
        status.textContent = "Takk! Du har allerede stemt i denne fanen.";
        void showTally();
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
      var result = await fetch(endpoint, {
        method:"POST", headers:{"Content-Type":"application/json"},
        signal:controller.signal, credentials:"omit", referrerPolicy:"no-referrer",
        body:JSON.stringify({topic:topic})
      });
      if (result.status !== 204) throw new Error("not recorded");
      form.hidden = true;
      if (poll) {
        try { window.sessionStorage.setItem(key,"voted"); } catch (_) {}
        var note = root.querySelector("[data-taste-note]");
        if (note) {note.textContent = notes[topic];note.hidden = false;}
        void showTally();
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
