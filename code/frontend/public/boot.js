/* Runs before first paint: applies saved theme, language, font size. Every stored value is checked against a fixed list. No inline scripts (strict CSP). */
(function(){
  var d=document.documentElement;
  function g(k,ok,def){var v=null;try{v=localStorage.getItem('luxa.'+k)}catch(e){}return ok.indexOf(v)>-1?v:def}
  var th=g('theme',['dark','light','system'],'system');
  if(th==='system')th=(window.matchMedia&&matchMedia('(prefers-color-scheme: light)').matches)?'light':'dark';
  d.setAttribute('data-theme',th);
  var lang=g('lang',['ar','en'],'ar');
  d.setAttribute('lang',lang);d.setAttribute('dir',lang==='ar'?'rtl':'ltr');
  var fs=g('fs',['sm','md','lg','xl'],'md');if(fs!=='md')d.setAttribute('data-fs',fs);
})();
