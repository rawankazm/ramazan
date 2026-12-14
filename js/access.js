(() => {
    const site = 'https://xjdcspnwzsxnnuvszsmu.supabase.co';
    const key = 'sb_publishable_lXGhCxRqJeE-i7E0wyNhPQ_beMK9fll';
    const page = location.pathname.split('/').pop().toLowerCase().replace(/\.html$/, '');
    const login = page === 'login';
    const archive = page === '2026';
    const client = window.supabase?.createClient(site,key,{auth:{detectSessionInUrl:false}});
    const route = role => role === 'admin' ? 'Dashboard.html' : '2026.html';
    const exit = () => { document.documentElement.style.display='none'; location.replace('login.html'); };
    async function getRole() {
        const {data,error} = await client.rpc('basma_role');
        if (error || !['admin','user'].includes(data)) throw Error('Access denied');
        return data;
    }
    async function protect() {
        try {
            const {data:{session}} = await client.auth.getSession();
            if (!session) return exit();
            const role = await getRole();
            if (!archive && role !== 'admin') { location.replace(route(role)); return; }
            const id = session.user.id;
            client.auth.onAuthStateChange((event, next) => {
                if (!next || next.user.id !== id) exit();
            });
            window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
            window.addEventListener('pagehide', () => document.documentElement.classList.remove('authorized'));
            document.documentElement.dataset.access = role;
            document.documentElement.classList.add('authorized');
            return {role,id,client};
        } catch { exit(); }
    }
    window.accessReady = login ? Promise.resolve(null) : protect();
    async function mount() {
        const account = await window.accessReady;
        if (!login && !account) return;
        if (account) {
            const nav=document.createElement('nav');
            nav.className='account-nav';
            if (page==='dashboard') {
                const link=document.createElement('a');
                link.href='users.html';link.textContent='＋ تۆمارکردنی یوزەر';
                nav.append(link);
            }
            const logout=document.createElement('button');
            logout.type='button';logout.textContent='چوونەدەرەوە';
            logout.onclick=async()=>{
                if (window.hasUnsyncedOrders?.() && !confirm('گۆڕانکاریی نەنێردراو هەیە. دەچیتە دەرەوە؟')) return;
                const {error}=await client.auth.signOut({scope:'local'});
                if (error) alert('چوونەدەرەوە سەرکەوتوو نەبوو.');
                else exit();
            };
            nav.append(logout);
            (document.querySelector('.month-tabs') || document.body).prepend(nav);
        }
        const form=document.querySelector('#login, #enroll');
        if (!form) return;
        form.onsubmit=async e=>{
            e.preventDefault();
            const status=form.querySelector('[role=status]'), submit=form.querySelector('button');
            const email=form.elements.email.value.trim().toLowerCase(), password=form.elements.password.value;
            status.dataset.ok='false';
            if (!login && password!==form.elements.repeat.value) {status.textContent='وشە نهێنییەکان یەکسان نین.';return;}
            submit.disabled=true;status.textContent='تکایە چاوەڕێ بکە…';
            try {
                if (login) {
                    const {error}=await client.auth.signInWithPassword({email,password});
                    if (error) throw error;
                    let role;
                    try { role=await getRole(); }
                    catch (error) { await client.auth.signOut({scope:'local'}); throw error; }
                    location.replace(route(role));
                } else {
                    const {data:ticket,error}=await client.rpc('basma_ticket',{account_email:email});
                    if (error || !ticket) throw error;
                    const isolated=window.supabase.createClient(site,key,{auth:{
                        persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'basma-enroll'
                    }});
                    const result=await isolated.auth.signUp({email,password,options:{
                        data:{basma_ticket:ticket},emailRedirectTo:new URL('login.html',location.href).href
                    }});
                    if (result.error || !result.data.user || result.data.user.identities?.length===0) throw result.error;
                    form.reset();status.dataset.ok='true';
                    status.textContent=result.data.session?'ئەکاونت دروست کرا. یوزەر ئێستا دەتوانێت لۆگین بکات.':'ئەکاونت دروست کرا. یوزەر دەبێت ئیمەیڵەکەی پشتڕاست بکاتەوە.';
                }
            } catch {
                status.textContent=login?'چوونەژوورەوە سەرکەوتوو نەبوو. ئیمەیڵ، وشەی نهێنی و دەسەڵاتەکەت بپشکنە.':'ئەکاونت دروست نەکرا. ئیمەیڵ و وشەی نهێنی بپشکنە.';
            } finally {submit.disabled=false;}
        };
    }
    if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',mount); else mount();
})();
