(() => {
 const picker=document.getElementById("languagePicker");
 if(!picker)return;
 const languages=["ru","en","de","es","el"];
 const key="anyminus:architecture-language";
 const labels={ru:"Язык",en:"Language",de:"Sprache",es:"Idioma",el:"Γλώσσα"};
 const current=document.documentElement.lang;
 const supported=value=>languages.includes(value);
 const fromBrowser=()=>{for(const value of navigator.languages?.length?navigator.languages:[navigator.language]){const code=String(value).toLowerCase().split(/[-_]/)[0];if(supported(code))return code}return "en"};
 const target=(lang,keepChapter)=>{
   const url=new URL(lang==="ru"?"./index.html":"./index-"+lang+".html",location.href);
   url.hash=location.hash;
   const chapter=keepChapter?Number((document.getElementById("sceneCode")?.textContent||"").slice(0,2))-1:Number(new URLSearchParams(location.search).get("chapter"));
   if(Number.isInteger(chapter)&&chapter>0&&chapter<Number(document.getElementById('chapterCount')?.textContent||0))url.searchParams.set("chapter",String(chapter));
   return url;
 };
 const store=value=>{try{localStorage.setItem(key,value)}catch{}};
 picker.value=current;
 picker.setAttribute("aria-label",labels[current]||labels.en);
 picker.addEventListener("change",()=>{
   const value=picker.value;
   if(!supported(value))return;
   store(value);
   if(value!==current)location.assign(target(value,true));
 });
 // Directory entry honors the architecture preference, then the app language,
 // then browser language. Explicit localized URLs always win.
 if(location.pathname.endsWith("/architecture/")){
   let preference;
   try{preference=localStorage.getItem(key)||localStorage.getItem("anyminus:language")}catch{}
   const desired=supported(preference)?preference:fromBrowser();
   if(desired!==current)location.replace(target(desired,false));
 }
})();
