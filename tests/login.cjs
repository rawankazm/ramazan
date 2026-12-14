const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('fs');
(async()=>{
const browser=await chromium.launch({channel:'msedge'});try{
const p=await browser.newPage();const faults=[];p.on('pageerror',e=>faults.push(e.message));
p.setDefaultTimeout(4500);
await p.route('**/*',r=>{
const url=new URL(r.request().url());
if(url.hostname!=='local.test')return r.abort();
const f=require('path').join(__dirname,'..',decodeURIComponent(url.pathname));
return fs.existsSync(f)?r.fulfill({path:f}):r.abort()
});
await p.addInitScript(()=>{
const line=['A','B','01/12/2026',false,'5','3','4','12','',false,'','','','',false,''];
const row={state_key:'ds_management_2026_permanent',updated_at:'v1',state_value:Object.fromEntries(Array.from({length:12},(_,i)=>[i+1,[[...line]]]))};
window.supabase={createClient:()=>({
auth:{getSession:async()=>({data:{session:localStorage.who?{user:{id:localStorage.who}}:null}}),onAuthStateChange(){},signInWithPassword:async({email})=>{localStorage.who=email.split('@')[0];return {}},signOut:async()=>{localStorage.clear();return {}},signUp:async({options})=>{if(options.data.basma_ticket!=='token')throw Error();return {data:{user:{identities:[1]}}}}},
rpc:async(k,v)=>{if(k==='basma_dispatch'){window.sent=v;return {data:[{updated_at:'v2'}]}}return {data:k==='basma_ticket'?'token':localStorage.who}},
channel(){return {on(){return this},subscribe(){return this}}},
from(){return {select(){return this},eq(){return this},in(){return this},then(resolve){resolve({data:[row]})}}}
})};
});
const go=f=>p.goto('https://local.test/'+f+'.html');
async function login(role){await p.fill('[name=email]',role+'@local.test');await p.fill('[name=password]','test-only-123');await p.click('form button')}
await go('Dashboard');await p.waitForURL('**/login.html');await login('user');await p.waitForURL('**/2026.html');
await p.waitForFunction(()=>ready&&initialRemoteLoadComplete);
assert.equal(await p.locator('tbody input:enabled:not(.driver-editable)').count(),0);
assert.equal(await p.locator('tbody input:enabled').count(),24);
assert.equal(await p.locator('.toolbar-add-btn').isVisible(),false);
await p.evaluate(()=>{const [sent,name]=document.querySelectorAll('#table-m-1 .driver-editable');sent.checked=true;name.value='Driver';name.dispatchEvent(new Event('input',{bubbles:true}))});
await p.waitForFunction(()=>window.sent&&!pending());
assert.deepEqual(await p.evaluate(()=>window.sent.changes),[{month:1,index:0,sent:true,driver:'Driver'}]);
await go('users');await p.waitForURL('**/2026.html');await p.click('.account-nav button');await p.waitForURL('**/login.html');
await login('admin');await p.waitForURL('**/Dashboard.html');await p.click('.account-nav a');
await p.fill('[name=email]','new@local.test');await p.fill('[name=password]','test-only-123');await p.fill('[name=repeat]','test-only-123');await p.click('#enroll button');await p.waitForSelector('[data-ok=true]');
await p.setViewportSize({width:390,height:820});await go('2026');await p.waitForFunction(()=>ready&&initialRemoteLoadComplete);
assert.equal(await p.locator('tbody input:disabled').count(),0);
assert(await p.locator('.toolbar-add-btn').isVisible());assert(await p.locator('.active-table .pr-in').first().isVisible());assert.deepEqual(faults,[]);console.log('login redirect, user fields, dispatch RPC, admin-only URL, logout, registration, mobile admin passed');
}finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})
