(function(){
  "use strict";
  var root=document.querySelector(".da-letter");
  if(!root || !window.fetch) return;
  var form=root.querySelector("form"), fields=form.elements;
  var confirm=root.querySelector("[data-confirm]"), message=root.querySelector("[role=status]");
  var submit=root.querySelector("button[type=submit]"), change=root.querySelector("button[type=button]");
  function stage(second){
    confirm.hidden=change.hidden=!second;
    fields.address.readOnly=fields.consent.disabled=fields.pin.required=second;
    fields.pin.value="";
    submit.textContent=second?"Bekreft påmelding":"Send meg en kode →";
  }
  change.onclick=function(){
    if(submit.disabled)return;
    stage(false);message.textContent="";fields.address.focus();
  };
  form.addEventListener("submit",async function(e){
    e.preventDefault();
    if(form.hidden||submit.disabled||!fields.consent.checked||fields.website.value)return;
    var second=!confirm.hidden;
    var payload={email:fields.address.value.trim(),consent:true};
    if(second)payload.code=fields.pin.value;
    submit.disabled=change.disabled=fields.consent.disabled=fields.address.readOnly=true;
    message.textContent=second?"Sjekker koden …":"Ber om kode …";
    var controller=new AbortController(),timer=setTimeout(function(){controller.abort();},20000);
    try{
      var r=await fetch("https://realtyflow.chatgenius.pro/api/public/donaanna-letter",{
        method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),
        credentials:"omit",referrerPolicy:"no-referrer",signal:controller.signal
      });
      if(!second && (r.status===204||r.status===429)){
        stage(true);
        message.textContent=r.status===204?"Se etter en åttesifret kode i e-posten. Koden gjelder i 15 minutter.":"Bruk koden du eventuelt allerede har fått, eller prøv igjen om 15 minutter.";
        fields.pin.focus();
      }else if(second && r.status===204){
        form.hidden=true;form.reset();
        message.textContent="Du er påmeldt Brev fra olivenlunden. Velkommen!";
        message.focus();
      }else if(r.status===422){
        message.textContent="Vi kunne ikke bekrefte koden. Sjekk sifrene eller be om ny kode etter 15 minutter.";
      }else if(r.status===400){
        message.textContent="Sjekk e-postadresse og eventuelle kodesifre.";
      }else throw Error();
    }catch(_){
      message.textContent="Vi kunne ikke bekrefte påmeldingen. Prøv senere eller kontakt info@donaanna.com.";
    }finally{
      clearTimeout(timer);
      submit.disabled=change.disabled=false;
      fields.address.readOnly=fields.consent.disabled=!confirm.hidden;
    }
  });
  form.hidden=false;
})();
