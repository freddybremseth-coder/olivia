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
