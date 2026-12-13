(function(){
  var button=document.querySelector(".year-print");
  if(!button || typeof window.print!=="function")return;
  var sections=Array.from(document.querySelectorAll(".year-season"));
  var opened;
  function prepare(){
    if(opened)return;
    opened=sections.map(function(el){return el.open;});
    sections.forEach(function(el){el.open=true;});
  }
  window.addEventListener("beforeprint",prepare);
  window.addEventListener("afterprint",function(){
    if(!opened)return;
    sections.forEach(function(el,i){el.open=opened[i];});
    opened=null;
  });
  button.hidden=false;
  button.addEventListener("click",function(){prepare();window.print();});
})();

(function(){
  var form=document.querySelector(".tree-suggest");
  if(!form || !window.fetch || !window.AbortController)return;
  var field=form.elements.candidate, button=form.querySelector("button");
  var status=document.querySelector(".tree-result");
  var help="Skriv bare treets navn. Bruk 2–32 tegn med bokstaver, mellomrom eller bindestrek.";
  var failure="Vi kunne ikke bekrefte at forslaget kom frem. Prøv igjen eller bruk e-postlenken nedenfor.";
  form.addEventListener("submit",async function(event){
    event.preventDefault();
    if(button.disabled || form.hidden)return;
    var name=field.value.normalize("NFC").trim().replace(/ +/g," ");
    if(name.length<2 || name.length>32 || !/^[A-Za-zÀ-ÖØ-öø-ÿ]+(?:[ -][A-Za-zÀ-ÖØ-öø-ÿ]+)*$/.test(name)){
      status.textContent=help;field.focus();return;
    }
    button.disabled=field.readOnly=true;
    status.textContent="Sender forslaget …";
    var controller=new AbortController(),timer=setTimeout(function(){controller.abort();},12000);
    try {
      var response=await fetch("https://realtyflow.chatgenius.pro/api/public/donaanna-tree-name",{
        method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:name}),
        credentials:"omit",referrerPolicy:"no-referrer",redirect:"error",signal:controller.signal
      });
      if(response.status===204){
        form.hidden=true;
        status.textContent="Takk! «"+name+"» er med på forslagslisten. Anna og Freddy går gjennom navnene før avstemningen.";
      }else if(response.status===400)status.textContent=help;
      else if(response.status===429)status.textContent="Vi har fått mange forslag. Prøv igjen senere eller bruk e-postlenken nedenfor.";
      else status.textContent=failure;
    } catch { status.textContent=failure; }
    finally {clearTimeout(timer);button.disabled=field.readOnly=false;status.focus();}
  });
  form.hidden=false;
})();
