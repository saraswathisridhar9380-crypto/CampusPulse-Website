(() => {
"use strict";
const LOCATIONS = [
  {id:"C01",key:"canteen",name:"Canteen",icon:"☕",capacity:120,description:"Food, refreshments and student dining"},
  {id:"L02",key:"library",name:"Library",icon:"📚",capacity:90,description:"Quiet study and reading spaces"},
  {id:"CL03",key:"classrooms",name:"Classrooms",icon:"🏫",capacity:240,description:"Teaching rooms and lecture halls"},
  {id:"P04",key:"parking",name:"Parking Area",icon:"🅿️",capacity:160,description:"Campus vehicle parking zone"},
  {id:"ME05",key:"entrance",name:"Main Entrance",icon:"🚪",capacity:100,description:"Main campus entry and exit point"}
];
const STORAGE_KEY="campuspulse_demo_v1";
const EXPIRY_MS=30*60*1000;
let state=loadState(), occupancyChart=null, activityChart=null, detailChart=null, expiryTimer=null;

function freshState(){return {active:[],events:[],history:[]};}
function loadState(){
  try { const parsed=JSON.parse(localStorage.getItem(STORAGE_KEY)); if(parsed&&Array.isArray(parsed.active)&&Array.isArray(parsed.events)&&Array.isArray(parsed.history)) return parsed; } catch(e){}
  return freshState();
}
function saveState(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state));return true;}catch(e){toast("Storage unavailable","Your browser could not save this change. Check storage settings and try again.",true);return false;}}
function persistAndRender(){if(saveState())renderAll();}
function now(){return Date.now();}
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function locationByKey(key){return LOCATIONS.find(l=>l.key===key);}
function activeFor(key){return state.active.filter(a=>a.locationKey===key);}
function crowd(key){return activeFor(key).length;}
function pct(key){const l=locationByKey(key);return Math.min(100,Math.round(crowd(key)/l.capacity*100));}
function status(key){const p=pct(key);return p>=75?"High":p>=40?"Moderate":"Low";}
function statusClass(s){return s==="High"?"high":s==="Moderate"?"medium":"low";}
function formatTime(ts){return new Date(ts).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});}
function timeAgo(ts){const mins=Math.max(0,Math.floor((now()-ts)/60000));return mins<1?"Just now":mins<60?`${mins} min ago`:`${Math.floor(mins/60)} hr ago`;}
function toast(title,message,error=false){const region=document.getElementById("toastRegion");const el=document.createElement("div");el.className="toast"+(error?" error":"");el.innerHTML=`<b>${escapeHTML(title)}</b><span>${escapeHTML(message)}</span>`;region.appendChild(el);setTimeout(()=>el.remove(),4200);}
function addEvent(type,locationKey,nickname){state.events.unshift({id:cryptoId(),type,locationKey,nickname,at:now()});state.events=state.events.slice(0,250);}
function cryptoId(){return "evt-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,9);}
function cleanupExpired(silent=true){
  const t=now(),expired=state.active.filter(a=>a.expiresAt<=t);
  if(!expired.length)return false;
  state.active=state.active.filter(a=>a.expiresAt>t);
  expired.forEach(a=>{addEvent("expired",a.locationKey,a.nickname);});
  saveState();
  if(!silent)toast("Check-in expired","Your 30-minute check-in ended. Check in again if you are still there.");
  return true;
}
function checkIn(key,nickname){
  cleanupExpired();
  const clean=nickname.trim().replace(/\s+/g," ");
  if(clean.length<2||clean.length>24){toast("Nickname required","Enter a nickname between 2 and 24 characters.",true);return false;}
  if(!/^[\p{L}\p{N} _.-]+$/u.test(clean)){toast("Invalid nickname","Use letters, numbers, spaces, dots, dashes or underscores.",true);return false;}
  if(state.active.some(a=>a.nickname.toLocaleLowerCase()===clean.toLocaleLowerCase())){toast("Already checked in","This nickname already has an active check-in on this browser.",true);return false;}
  const record={id:cryptoId(),nickname:clean,locationKey:key,checkedInAt:now(),expiresAt:now()+EXPIRY_MS};
  state.active.push(record);addEvent("checkin",key,clean);
  if(!saveState()){state.active=state.active.filter(a=>a.id!==record.id);return false;}
  toast("Check-in successful",`${clean} is now checked in at ${locationByKey(key).name}.`);
  renderAll();return true;
}
function checkOut(id){
  cleanupExpired();
  const record=state.active.find(a=>a.id===id);
  if(!record){toast("Check-in not found","This check-in may have expired or already been checked out.",true);renderAll();return false;}
  state.active=state.active.filter(a=>a.id!==id);addEvent("checkout",record.locationKey,record.nickname);
  if(!saveState()){state.active.push(record);return false;}
  toast("Check-out successful",`${record.nickname} has checked out of ${locationByKey(record.locationKey).name}.`);
  renderAll();return true;
}
function confirmPresence(id){
  cleanupExpired();
  const record=state.active.find(a=>a.id===id);
  if(!record){toast("Check-in expired","Please check in again to confirm your presence.",true);renderAll();return false;}
  record.expiresAt=now()+EXPIRY_MS;record.lastConfirmedAt=now();
  if(!saveState())return false;
  toast("Presence confirmed","Your check-in timer has been reset to 30 minutes.");
  renderAll();return true;
}
function cardHTML(l){
  const n=crowd(l.key),p=pct(l.key),s=status(l.key);
  return `<article class="location-card" data-open-location="${l.key}" tabindex="0" role="link" aria-label="Open ${l.name} details">
    <div class="loc-card-top"><div class="loc-icon">${l.icon}</div><span class="status-pill status-${statusClass(s)}">${s} crowd</span></div>
    <h3>${l.name}</h3><div class="loc-sub">${l.description}</div>
    <div class="count-row"><strong>${n}</strong><span>/ ${l.capacity} people</span></div>
    <div class="progress-track"><div class="progress-fill progress-${statusClass(s)}" style="width:${p}%"></div></div>
    <div class="card-bottom"><span>${p}% occupied</span><span>View details →</span></div></article>`;
}
function renderNav(){
  document.getElementById("locationNav").innerHTML=LOCATIONS.map(l=>`<a class="nav-link" href="#location/${l.key}" data-nav-location="${l.key}"><span>${l.icon}</span>${l.name}</a>`).join("");
}
function renderDashboard(){
  const total=state.active.length,capacity=LOCATIONS.reduce((a,l)=>a+l.capacity,0);
  document.getElementById("totalPeople").textContent=total;
  document.getElementById("capacityValue").textContent=capacity.toLocaleString();
  document.getElementById("averageOccupancy").textContent=Math.round(LOCATIONS.reduce((a,l)=>a+pct(l.key),0)/LOCATIONS.length)+"%";
  document.getElementById("dashboardLocations").innerHTML=LOCATIONS.map(cardHTML).join("");
  document.getElementById("miniHeatmap").innerHTML=LOCATIONS.map(l=>`<div class="mini-tile ${statusClass(status(l.key))}"><span>${l.icon}</span><b>${l.name}</b><small>${crowd(l.key)} / ${l.capacity}</small></div>`).join("");
  const recent=state.events.slice(0,5);
  document.getElementById("recentActivity").innerHTML=recent.length?recent.map(e=>{const l=locationByKey(e.locationKey);const label=e.type==="checkin"?"checked in":e.type==="checkout"?"checked out":"check-in expired";return `<div class="activity-item"><div class="activity-icon">${l.icon}</div><div class="activity-copy"><b>${escapeHTML(e.nickname)} ${label}</b><small>${l.name}</small></div><span class="activity-time">${timeAgo(e.at)}</span></div>`;}).join(""):`<div class="empty-state">No activity yet. Your check-ins will appear here.</div>`;
}
function renderHeatmap(){
  document.getElementById("heatmapLocations").innerHTML=LOCATIONS.map(cardHTML).join("");
  LOCATIONS.forEach(l=>{const el=document.getElementById("map-"+l.key);if(el)el.textContent=`${crowd(l.key)} / ${l.capacity} people`;const node=document.querySelector(`[data-map-location="${l.key}"]`);if(node){node.classList.toggle("medium-crowd",status(l.key)==="Moderate");node.classList.toggle("high-crowd",status(l.key)==="High");}});
}
function todayStart(){const d=new Date();d.setHours(0,0,0,0);return d.getTime();}
function renderAnalytics(){
  const todays=state.events.filter(e=>e.at>=todayStart());
  document.getElementById("checkinsToday").textContent=todays.filter(e=>e.type==="checkin").length;
  document.getElementById("checkoutsToday").textContent=todays.filter(e=>e.type==="checkout").length;
  document.getElementById("activeNow").textContent=state.active.length;
  document.getElementById("analyticsTable").innerHTML=LOCATIONS.map(l=>`<tr><td>${l.icon} ${l.name}</td><td>${crowd(l.key)}</td><td>${l.capacity}</td><td>${pct(l.key)}%</td><td><span class="status-pill status-${statusClass(status(l.key))}">${status(l.key)}</span></td><td>${todays.filter(e=>e.locationKey===l.key&&e.type==="checkin").length}</td></tr>`).join("");
  if(typeof Chart==="undefined")return;
  const labels=LOCATIONS.map(l=>l.name),values=LOCATIONS.map(l=>crowd(l.key));
  if(occupancyChart)occupancyChart.destroy();
  occupancyChart=new Chart(document.getElementById("occupancyChart"),{type:"bar",data:{labels,datasets:[{label:"People",data:values,backgroundColor:["#edc8d8","#d8cdf3","#c7e3f3","#ccebd9","#f4e2bf"],borderRadius:8,borderSkipped:false}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true,ticks:{precision:0},grid:{color:"#f1eef4"}},x:{grid:{display:false}}}}});
  const last=state.events.slice(0,20).reverse();
  const labs=last.map(e=>formatTime(e.at)),ins=last.map(e=>e.type==="checkin"?1:0),outs=last.map(e=>e.type==="checkout"?1:0);
  if(activityChart)activityChart.destroy();
  activityChart=new Chart(document.getElementById("activityChart"),{type:"line",data:{labels:labs,datasets:[{label:"Check-ins",data:ins,borderColor:"#9b83cb",backgroundColor:"#9b83cb22",tension:.35,fill:true},{label:"Check-outs",data:outs,borderColor:"#e29ab1",backgroundColor:"#e29ab122",tension:.35,fill:true}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{labels:{boxWidth:8,usePointStyle:true,font:{size:10}}}},scales:{y:{beginAtZero:true,ticks:{stepSize:1},grid:{color:"#f1eef4"}},x:{grid:{display:false},ticks:{maxTicksLimit:6}}}}});
}
function renderAll(){cleanupExpired();renderDashboard();renderHeatmap();renderAnalytics();updateCountdown();}
function openLocation(key){
  const l=locationByKey(key);if(!l)return;
  const current=state.active.find(a=>a.locationKey===key);
  const p=pct(key),s=status(key);
  document.getElementById("locationDetail").innerHTML=`
    <div class="detail-hero"><div class="detail-intro"><div class="detail-icon">${l.icon}</div><div><div class="eyebrow">CAMPUS LOCATION · ${l.id}</div><h1>${l.name}</h1><p>${l.description}</p></div></div>
    <div class="detail-count"><div class="eyebrow">CURRENT CROWD</div><div class="big-count">${crowd(key)} <span style="font-size:13px;color:#aaa">/ ${l.capacity}</span></div><p>People currently checked in · ${p}% occupancy</p><div style="margin-top:12px"><span class="status-pill status-${statusClass(s)}">${s} crowd</span></div></div></div>
    <div class="detail-grid">
      <article class="panel checkin-panel"><h3>Student check-in</h3><p>Use a nickname to register your presence at this location. Check-ins expire after 30 minutes.</p>
        ${current?`<div class="active-checkin"><strong>✓ You are checked in as ${escapeHTML(current.nickname)}</strong><p>Your presence is active at ${l.name}.</p><div class="countdown" id="countdown">30:00</div><small style="color:#849487">Time remaining</small><div class="button-row"><button class="btn btn-confirm" id="confirmPresence">↻ Confirm presence · +30 min</button><button class="btn btn-danger" id="checkOut">Check Out</button></div></div>`:
        `<label class="field-label" for="nickname">Your nickname</label><input class="text-input" id="nickname" maxlength="24" autocomplete="nickname" placeholder="e.g. CampusGuest"><div class="button-row"><button class="btn btn-primary" id="checkIn">✓ Check In</button></div><p style="margin:12px 0 0;font-size:9px;color:#aaa4b1">Demo note: your nickname is stored locally in this browser, not verified as a student identity.</p>`}
      </article>
      <article class="panel qr-panel"><h3>Location QR code</h3><p>Scan to open this location on a supported device.</p><div id="qrcode"><div class="qr-fallback">Preparing QR code…</div></div><div class="qr-url" id="qrUrl"></div><button class="btn btn-secondary" id="downloadQR" style="margin-top:12px">↓ Download QR code</button></article>
    </div>
    <article class="panel history-detail"><h3>Historical crowd statistics</h3><p>Recorded check-in activity for this location in this browser.</p><div class="detail-chart"><canvas id="locationHistoryChart"></canvas></div></article>`;
  if(current){
    document.getElementById("confirmPresence").addEventListener("click",()=>confirmPresence(current.id));
    document.getElementById("checkOut").addEventListener("click",()=>checkOut(current.id));
  }else{
    document.getElementById("checkIn").addEventListener("click",()=>{
      const btn=document.getElementById("checkIn"),input=document.getElementById("nickname");
      btn.disabled=true;btn.textContent="Checking in…";
      const ok=checkIn(key,input.value);
      if(!ok&&document.body.contains(btn)){btn.disabled=false;btn.textContent="✓ Check In";}
    });
    document.getElementById("nickname").addEventListener("keydown",e=>{if(e.key==="Enter")document.getElementById("checkIn").click();});
  }
  createQR(l);drawLocationHistory(l);
}
function createQR(l){
  const target=`${location.origin}${location.pathname}#location/${l.key}`;
  const holder=document.getElementById("qrcode"),url=document.getElementById("qrUrl");
  url.textContent=target;
  if(typeof QRCode==="undefined"){holder.innerHTML='<div class="qr-fallback">QR library could not load. Connect to the internet and refresh to generate this code.</div>';document.getElementById("downloadQR").disabled=true;return;}
  holder.innerHTML="";new QRCode(holder,{text:target,width:150,height:150,colorDark:"#302b40",colorLight:"#ffffff",correctLevel:QRCode.CorrectLevel.H});
  document.getElementById("downloadQR").addEventListener("click",()=>{
    const canvas=holder.querySelector("canvas"),img=holder.querySelector("img");
    const data=canvas?canvas.toDataURL("image/png"):img?.src;
    if(!data){toast("QR not ready","Please wait for the QR code to finish generating.",true);return;}
    const a=document.createElement("a");a.href=data;a.download=`CampusPulse-${l.id}-QR.png`;a.click();
  });
}
function drawLocationHistory(l){
  if(typeof Chart==="undefined")return;
  const relevant=state.events.filter(e=>e.locationKey===l.key).slice(0,12).reverse();
  const labels=relevant.length?relevant.map(e=>formatTime(e.at)):["No activity"];
  let running=Math.max(0,crowd(l.key)-relevant.filter(e=>e.type==="checkin").length+relevant.filter(e=>e.type==="checkout"||e.type==="expired").length);
  const values=relevant.length?relevant.map(e=>{if(e.type==="checkin")running++;else running=Math.max(0,running-1);return running;}):[crowd(l.key)];
  if(detailChart)detailChart.destroy();
  detailChart=new Chart(document.getElementById("locationHistoryChart"),{type:"line",data:{labels,datasets:[{label:"Estimated active check-ins",data:values,borderColor:"#9b83cb",backgroundColor:"#e9e1f7",fill:true,tension:.35,pointRadius:3}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true,ticks:{precision:0},grid:{color:"#f1eef4"}},x:{grid:{display:false}}}}});
}
function updateCountdown(){
  if(expiryTimer)clearInterval(expiryTimer);
  const tick=()=>{
    const record=state.active.find(a=>a.locationKey===currentRouteKey());
    const el=document.getElementById("countdown");if(!el||!record)return;
    const remaining=Math.max(0,record.expiresAt-now()),mins=Math.floor(remaining/60000),secs=Math.floor((remaining%60000)/1000);
    el.textContent=`${String(mins).padStart(2,"0")}:${String(secs).padStart(2,"0")}`;
    if(remaining<=0){cleanupExpired(false);renderAll();navigate();};
  };
  tick();expiryTimer=setInterval(tick,1000);
}
function currentRouteKey(){const m=location.hash.match(/^#location\/([^/]+)$/);return m?m[1]:null;}
function navigate(){
  const hash=location.hash||"#dashboard";
  document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));
  document.querySelectorAll(".nav-link").forEach(a=>a.classList.remove("active"));
  let page="dashboard",label="Overview";
  if(hash==="#heatmap"){page="heatmap";label="Campus heatmap";}
  else if(hash==="#analytics"){page="analytics";label="Analytics";}
  else if(hash.startsWith("#location/")){const key=hash.split("/")[1];if(locationByKey(key)){page="location";label=locationByKey(key).name;openLocation(key);}else{location.hash="#dashboard";return;}}
  document.getElementById(page+"Page").classList.add("active");
  document.getElementById("crumbCurrent").textContent=label;
  const nav=document.querySelector(`[data-nav="${page}"]`);if(nav)nav.classList.add("active");
  const locNav=document.querySelector(`[data-nav-location="${currentRouteKey()}"]`);if(locNav)locNav.classList.add("active");
  document.getElementById("sidebar").classList.remove("open");
  window.scrollTo(0,0);
  if(page!=="location"&&expiryTimer){clearInterval(expiryTimer);expiryTimer=null;}
}
function bindGlobal(){
  document.getElementById("backDashboard").addEventListener("click",()=>location.hash="#dashboard");
  document.getElementById("mobileMenu").addEventListener("click",()=>document.getElementById("sidebar").classList.toggle("open"));
  document.getElementById("todayDate").textContent=new Date().toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric",year:"numeric"});
  document.addEventListener("click",e=>{const card=e.target.closest("[data-open-location]");if(card)location.hash=`#location/${card.dataset.openLocation}`;const node=e.target.closest("[data-map-location]");if(node)location.hash=`#location/${node.dataset.mapLocation}`;});
  document.addEventListener("keydown",e=>{const card=e.target.closest("[data-open-location]");if(card&&(e.key==="Enter"||e.key===" ")){e.preventDefault();location.hash=`#location/${card.dataset.openLocation}`;}});
  window.addEventListener("hashchange",navigate);
  window.addEventListener("storage",e=>{if(e.key===STORAGE_KEY){state=loadState();renderAll();if(currentRouteKey())navigate();}});
  window.addEventListener("focus",()=>{const changed=cleanupExpired();if(changed)renderAll();});
  setInterval(()=>{const changed=cleanupExpired();if(changed){renderAll();if(currentRouteKey())navigate();}},5000);
}
renderNav();bindGlobal();renderAll();navigate();
})();