(function(){
  "use strict";
  var poll=document.querySelector(".pilot-poll");
  if(!poll || !window.fetch || !window.AbortController)return;
  var buttons=poll.querySelectorAll("button"),status=poll.querySelector("[role=status]");
  var group=poll.querySelector("[role=group]");
  var busy=false;
  buttons.forEach(function(button){
    button.addEventListener("click",async function(){
      if(busy || group.hidden)return;
      busy=true;
      buttons.forEach(function(b){b.disabled=true;});
      status.textContent="Sender svar …";
      var controller=new AbortController(),timer=setTimeout(function(){controller.abort();},12000);
      var failure="Vi kunne ikke bekrefte svaret. Du kan fortsatt følge treet og bruke trekortet.";
      try{
        var response=await fetch("https://realtyflow.chatgenius.pro/api/public/donaanna-topic",{
          method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({topic:button.dataset.choice}),credentials:"omit",
          referrerPolicy:"no-referrer",redirect:"error",signal:controller.signal
        });
        if(response.status===204){
          group.hidden=true;
          status.textContent="Takk! Vi har registrert svaret ditt. Du valgte «"+button.textContent+"».";
        }else status.textContent=response.status===429?"Prøv igjen litt senere. Du kan bruke trekortet med en gang.":failure;
      }catch{status.textContent=failure;}
      finally{
        clearTimeout(timer);
        busy=false;
        buttons.forEach(function(b){b.disabled=false;});
        status.focus();
      }
    });
  });
  poll.hidden=false;
})();

(function(){
  "use strict";
  var box=document.querySelector(".tree-compare");
  if(!box || !window.URL || !URL.createObjectURL)return;
  var clear=[];
  box.querySelectorAll('input[type="file"]').forEach(function(input){
    var host=input.parentElement,slot=host.querySelector(".tree-preview"),message=host.querySelector("small");
    var current;
    function release(){
      if(current)URL.revokeObjectURL(current);
      current=null;
      slot.textContent="";
      message.textContent="";
    }
    function reset(){release();input.value="";}
    clear.push(reset);
    reset();
    input.addEventListener("change",function(){
      var file=input.files[0];
      if(!file)return;
      release();
      if(!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type)||file.size>25*1024*1024){
        input.value="";
        message.textContent="Velg en bildefil på opptil 25 MB. Prøv gjerne JPEG.";
        return;
      }
      var image=new Image(),url=URL.createObjectURL(file);
      current=url;
      image.alt="Ditt bilde fra "+host.querySelector("label").textContent;
      image.onerror=function(){
        if(current!==url)return;
        reset();
        message.textContent="Bildet kunne ikke vises i denne nettleseren. Prøv JPEG eller PNG.";
      };
      image.src=url;
      slot.appendChild(image);
    });
  });
  function remove(){clear.forEach(function(reset){reset();});}
  box.querySelector("button").addEventListener("click",remove);
  window.addEventListener("pagehide",remove);
  box.hidden=false;
})();

(function(){
  "use strict";
  var board=document.querySelector(".hunt-board");
  if(!board)return;
  var buttons=Array.from(board.querySelectorAll(".hunt-options button"));
  var preview=board.querySelector(".hunt-detail img");
  var title=board.querySelector(".hunt-round");
  var feedback=board.querySelector("[role=status]");
  var next=board.querySelector(".hunt-next");
  var order=[1,0,2],round=0,answer;
  function show(){
    answer=buttons[order[round]];
    buttons.forEach(function(button){
      button.disabled=false;
      button.classList.remove("found");
    });
    preview.src=answer.querySelector("img").src;
    preview.alt=answer.dataset.detail;
    preview.style.left=-4*parseFloat(answer.style.getPropertyValue("--x"))+"%";
    preview.style.top=-8*parseFloat(answer.style.getPropertyValue("--y"))+"%";
    title.textContent="Detalj "+(round+1)+" av "+order.length;
    feedback.textContent="";
    next.hidden=true;
  }
  buttons.forEach(function(button){
    button.addEventListener("click",function(){
      if(!next.hidden)return;
      if(button!==answer){
        feedback.textContent="Prøv igjen. "+answer.dataset.hint;
        return;
      }
      button.classList.add("found");
      buttons.forEach(function(b){b.disabled=true;});
      var last=round===order.length-1;
      feedback.textContent="Riktig, bilde "+button.textContent.trim()+"! "+answer.dataset.detail+(last?" Du fant alle tre!":"");
      next.textContent=last?"Spill igjen":"Neste detalj";
      next.hidden=false;
      next.focus({preventScroll:true});
      if(next.getBoundingClientRect().top<80)next.scrollIntoView({block:"center"});
    });
  });
  next.addEventListener("click",function(){
    round=(round+1)%order.length;
    show();
    title.focus({preventScroll:true});
    board.scrollIntoView({block:"nearest"});
  });
  show();
  board.hidden=false;
})();
