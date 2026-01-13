const $=id=>document.getElementById(id);
const toggleBtn=$("toggle"),toggleLabel=toggleBtn.querySelector(".label");
const timeEl=$("time"),stateEl=$("state");
const startBtn=$("start"),stopBtn=$("stop");
const strictChk=$("strict"),autoStartChk=$("autoStart");
const domainsUl=$("domains"),domainInput=$("domain"),addDomainBtn=$("addDomain");
const DEFAULT_MINUTES=25;
const mmss=s=>{s=Math.max(0,Math.floor(s));const m=Math.floor(s/60),x=s%60;return `${String(m).padStart(2,"0")}:${String(x).padStart(2,"0")}`;}
const sanitize=r=>{if(!r)return null;r=r.trim().toLowerCase().replace(/^https?:\/\//,"").replace(/^www\./,"").split("#")[0].split("?")[0].replace(/\/+$/,"");if(!r.includes("."))return null;return r;}
async function getState(){const d=await chrome.storage.local.get(["blockingEnabled","domains","focus","strictMode","autoStart"]);return{
blockingEnabled:d.blockingEnabled??false,
domains:d.domains??["instagram.com","facebook.com","twitter.com","x.com","web.whatsapp.com","reddit.com","tiktok.com","youtube.com/shorts"],
focus:d.focus??{running:false,endsAt:0,durationSec:DEFAULT_MINUTES*60},
strictMode:d.strictMode??false,autoStart:d.autoStart??true};}
async function setState(p){await chrome.storage.local.set(p);}
function setToggleUI(on){toggleBtn.classList.toggle("on",!!on);toggleLabel.textContent=on?"ON":"OFF";}
function renderDomains(domains){domainsUl.innerHTML="";for(const dom of domains){const li=document.createElement("li");li.className="domainItem";
li.innerHTML=`<div><div style="font-weight:900">${dom}</div><div style="opacity:.65;font-size:12px">Blocked during focus</div></div>`;
const del=document.createElement("button");del.className="del";del.textContent="Remove";
del.onclick=async()=>{const s=await getState();await setState({domains:s.domains.filter(x=>x!==dom)});await chrome.runtime.sendMessage({type:"SYNC_RULES"});init();};
li.appendChild(del);domainsUl.appendChild(li);}}
async function updateTimer(){const s=await getState();const now=Date.now();
let rem = s.focus.running?Math.max(0,Math.floor((s.focus.endsAt-now)/1000)):(s.focus.durationSec??DEFAULT_MINUTES*60);
timeEl.textContent=mmss(rem);
stateEl.textContent=s.focus.running?"Focusing":(s.blockingEnabled?"Blocking active":"Ready");
const lock=s.focus.running&&s.strictMode;toggleBtn.disabled=lock;stopBtn.disabled=lock;strictChk.disabled=s.focus.running;
if(s.focus.running && rem===0){await chrome.runtime.sendMessage({type:"FOCUS_END"});}
}
toggleBtn.onclick=async()=>{const s=await getState();if(s.focus.running&&s.strictMode)return;
await setState({blockingEnabled:!s.blockingEnabled});await chrome.runtime.sendMessage({type:"SYNC_RULES"});init();};
startBtn.onclick=async()=>{const s=await getState();const dur=s.focus.durationSec??DEFAULT_MINUTES*60;const endsAt=Date.now()+dur*1000;
await setState({focus:{running:true,endsAt,durationSec:dur}});
if(s.autoStart){await setState({blockingEnabled:true});await chrome.runtime.sendMessage({type:"SYNC_RULES"});}
await chrome.runtime.sendMessage({type:"FOCUS_START"});init();};
stopBtn.onclick=async()=>{const s=await getState();if(s.focus.running&&s.strictMode)return;await chrome.runtime.sendMessage({type:"FOCUS_STOP"});init();};
strictChk.onchange=async()=>{await setState({strictMode:strictChk.checked});init();};
autoStartChk.onchange=async()=>{await setState({autoStart:autoStartChk.checked});init();};
addDomainBtn.onclick=async()=>{const dom=sanitize(domainInput.value);if(!dom){domainInput.value="";return;}
const s=await getState();if(s.domains.includes(dom)){domainInput.value="";return;}
await setState({domains:[dom,...s.domains].slice(0,80)});await chrome.runtime.sendMessage({type:"SYNC_RULES"});domainInput.value="";init();};
domainInput.onkeydown=e=>{if(e.key==="Enter")addDomainBtn.click();};
async function init(){const s=await getState();setToggleUI(!!s.blockingEnabled);strictChk.checked=!!s.strictMode;autoStartChk.checked=!!s.autoStart;
renderDomains(s.domains);await updateTimer();}
setInterval(updateTimer,500);init();
