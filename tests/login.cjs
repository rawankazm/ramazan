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
const row=JSON.parse(sessionStorage.table||'null') || {state_key:'ds_management_2026_permanent',updated_at:'v1',state_value:Object.fromEntries(Array.from({length:12},(_,i)=>[i+1,[[...line]]]))};
window.supabase={createClient:()=>({
auth:{getSession:async()=>({data:{session:localStorage.who?{user:{id:localStorage.who}}:null}}),onAuthStateChange(){},signInWithPassword:async({email})=>{localStorage.who=email.split('@')[0];return {}},signOut:async()=>{localStorage.clear();return {}},signUp:async({options})=>{if(options.data.basma_ticket!=='token')throw Error();return {data:{user:{identities:[1]}}}}},
rpc:async(k,v)=>{if(k==='basma_dispatch'){window.sent=v;return {data:[{updated_at:'v2'}]}}return {data:k==='basma_ticket'?'token':localStorage.who}},
channel(){return {on(){return this},subscribe(){return this}}},
from(){return {update(patch){this.patch=patch;return this},upsert(){return Promise.resolve({})},select(){return this},eq(){return this},in(){return this},then(resolve){if(this.patch){Object.assign(row,this.patch,{updated_at:String(Date.now())});sessionStorage.table=JSON.stringify(row)}resolve({data:[row]})}}}
})};
});
const go=f=>p.goto('https://local.test/'+f+'.html');
async function login(role){await p.fill('[name=email]',role+'@local.test');await p.fill('[name=password]','test-only-123');await p.click('form button')}
await go('Dashboard');await p.waitForURL('**/login.html');await login('user');await p.waitForURL('**/2026.html');
await p.waitForFunction(()=>ready&&initialRemoteLoadComplete);
assert.equal(await p.locator('tbody input:enabled:not(.driver-editable,.ready-editable)').count(),0);
assert.equal(await p.locator('tbody input:enabled').count(),36);
assert.equal(await p.locator('.row-grip').count(),0);
assert.equal(await p.locator('.toolbar-add-btn').isVisible(),false);
await p.evaluate(()=>{const [sent,name]=document.querySelectorAll('#table-m-1 .driver-editable');sent.checked=true;name.value='Driver';name.dispatchEvent(new Event('input',{bubbles:true}))});
await p.waitForFunction(()=>window.sent&&!pending());
assert.deepEqual(await p.evaluate(()=>window.sent.changes),[{month:1,index:0,sent:true,driver:'Driver'}]);
await p.evaluate(()=>{document.querySelector('#table-m-1 .ready-editable').click()});
await p.waitForFunction(()=>window.sent.changes[0].ready===true&&!pending());
assert.deepEqual(await p.evaluate(()=>window.sent.changes),[{month:1,index:0,ready:true,sent:true,driver:'Driver'}]);
await go('users');await p.waitForURL('**/2026.html');await p.click('.account-nav button');await p.waitForURL('**/login.html');
await login('admin');await p.waitForURL('**/Dashboard.html');await p.click('.account-nav a');
await p.fill('[name=email]','new@local.test');await p.fill('[name=password]','test-only-123');await p.fill('[name=repeat]','test-only-123');await p.click('#enroll button');await p.waitForSelector('[data-ok=true]');
await p.setViewportSize({width:390,height:820});await go('2026');await p.waitForFunction(()=>ready&&initialRemoteLoadComplete);
assert.equal(await p.locator('tbody input:disabled').count(),0);
assert(await p.locator('.toolbar-add-btn').isVisible());assert(await p.locator('.active-table .pr-in').first().isVisible());
const grid=p.locator('.active-table tbody');
const grip=i=>grid.locator('.row-grip').nth(i);
const names=()=>grid.locator('tr td:nth-child(2) input').evaluateAll(els=>els.map(el=>el.value));
const settled=()=>p.waitForFunction(()=>!pending()&&!writing&&!sending);
for(const label of ['B','C']){
 await p.click('.toolbar-add-btn');
 await grid.locator('tr td:nth-child(2) input').first().fill(label);
 await settled();
}
assert.deepEqual(await names(),['C','B','A']);
async function dragRow(i,j,cancel=false){
 await grip(i).scrollIntoViewIfNeeded();
 const a=await grip(i).boundingBox(),b=await grip(j).boundingBox();
 await p.mouse.move(a.x+12,a.y+15);await p.mouse.down();
 await p.mouse.move(b.x+12,b.y+15,{steps:10});
 if(cancel)await p.keyboard.press('Escape');
 await p.mouse.up();await settled();
}
await dragRow(0,2);assert.deepEqual(await names(),['B','A','C']);
await dragRow(2,0,true);assert.deepEqual(await names(),['B','A','C']);
await dragRow(1,0);assert.deepEqual(await names(),['A','B','C']);
await p.reload();await p.waitForFunction(()=>ready&&initialRemoteLoadComplete);
assert.deepEqual(await names(),['A','B','C']);
assert.deepEqual(await grid.locator('.row-id span').allTextContents(),['1','2','3']);
await p.setViewportSize({width:1280,height:820});
await grip(2).press('ArrowUp');await settled();
assert.deepEqual(await names(),['A','C','B']);
assert.deepEqual(await grid.locator('.selected-row').count(),0);
console.log('reorder, cancel, reload, numbering and keyboard passed');
assert.deepEqual(faults,[]);console.log('login redirect, user fields, dispatch RPC, admin-only URL, logout, registration, mobile admin passed');
}finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})
