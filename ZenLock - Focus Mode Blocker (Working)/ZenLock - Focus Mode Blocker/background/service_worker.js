const DEFAULT_MINUTES=25;
const normalize=e=>(e||"").trim().toLowerCase().replace(/^https?:\/\//,"").replace(/^www\./,"").replace(/\/+$/,"");
const entryToFilter=e=>{e=normalize(e);if(!e)return null;const p=e.split("/");const host=p[0];const path=p.slice(1).join("/");return path?`*://*.${host}/${path}*`:`*://*.${host}/*`;};
async function getState(){const d=await chrome.storage.local.get(["blockingEnabled","domains","focus","strictMode","autoStart"]);
return{blockingEnabled:d.blockingEnabled??false,domains:(d.domains??[]).map(normalize).filter(Boolean),
focus:d.focus??{running:false,endsAt:0,durationSec:DEFAULT_MINUTES*60},strictMode:d.strictMode??false,autoStart:d.autoStart??true};}
async function setState(p){await chrome.storage.local.set(p);}
async function syncRules(){const s=await getState();
const existing=await chrome.declarativeNetRequest.getDynamicRules();const removeIds=existing.map(r=>r.id);
if(removeIds.length)await chrome.declarativeNetRequest.updateDynamicRules({removeRuleIds:removeIds});
if(!s.blockingEnabled)return;
const rules=[];let id=1;
for(const entry of s.domains.slice(0,200)){const filter=entryToFilter(entry);if(!filter)continue;
rules.push({id:id++,priority:1,action:{type:"redirect",redirect:{extensionPath:"/blocked/blocked.html"}},condition:{urlFilter:filter,resourceTypes:["main_frame"]}});
}
if(rules.length)await chrome.declarativeNetRequest.updateDynamicRules({addRules:rules});}
async function focusStart(){const s=await getState();const dur=s.focus?.durationSec??DEFAULT_MINUTES*60;const endsAt=Date.now()+dur*1000;
await setState({focus:{running:true,endsAt,durationSec:dur}});chrome.alarms.create("zenlock_focus_end",{when:endsAt});}
async function focusStop(){const s=await getState();await setState({focus:{running:false,endsAt:0,durationSec:s.focus?.durationSec??DEFAULT_MINUTES*60}});
chrome.alarms.clear("zenlock_focus_end");await syncRules();}
async function focusEnd(){const s=await getState();await setState({focus:{running:false,endsAt:0,durationSec:s.focus?.durationSec??DEFAULT_MINUTES*60},blockingEnabled:false});await syncRules();}
chrome.runtime.onInstalled.addListener(async()=>{
const s=await getState();
if(!s.domains||s.domains.length===0){
await setState({domains:["instagram.com","facebook.com","twitter.com","x.com","web.whatsapp.com","reddit.com","tiktok.com","youtube.com/shorts"],
autoStart:true,strictMode:false,blockingEnabled:false,focus:{running:false,endsAt:0,durationSec:DEFAULT_MINUTES*60}});
}
await syncRules();
});
chrome.alarms.onAlarm.addListener(async(alarm)=>{if(alarm.name==="zenlock_focus_end")await focusEnd();});
chrome.runtime.onMessage.addListener((msg,sender,sendResponse)=>{(async()=>{
if(msg?.type==="SYNC_RULES"){await syncRules();sendResponse({ok:true});return;}
if(msg?.type==="FOCUS_START"){await focusStart();await syncRules();sendResponse({ok:true});return;}
if(msg?.type==="FOCUS_STOP"){await focusStop();sendResponse({ok:true});return;}
if(msg?.type==="FOCUS_END"){await focusEnd();sendResponse({ok:true});return;}
sendResponse({ok:false});
})();return true;});
