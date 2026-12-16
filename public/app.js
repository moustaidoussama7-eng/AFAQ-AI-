(() => {
'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const read = (key, fallback) => { try { const v=JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; } };
const state = {
  lang: localStorage.getItem('afaq-lang') || 'ar',
  theme: localStorage.getItem('afaq-theme') || 'dark',
  chats: read('afaq-chats', []),
  current: null,
  attachment: null,
  chatAttachment: null,
  chatMode: 'chat',
  library: read('afaq-library', [])
};
const labels = {
 ar:{home:'الرئيسية',tools:'الأدوات الذكية',library:'مكتبتي',history:'سجل المحادثات',settings:'الإعدادات',help:'المساعدة',chat:'المحادثة'},
 en:{home:'Home',tools:'AI Tools',library:'My Library',history:'Chat History',settings:'Settings',help:'Help',chat:'Chat'}
};
function save(){
 const chats=state.chats.map(c=>({...c,messages:(c.messages||[]).map(m=>{const x={...m};delete x.image;return x;})}));
 try{localStorage.setItem('afaq-chats',JSON.stringify(chats));localStorage.setItem('afaq-library',JSON.stringify(state.library));}catch(e){console.warn('Local storage is full',e);}
}
function applyPrefs(){
 document.documentElement.lang=state.lang;document.documentElement.dir=state.lang==='ar'?'rtl':'ltr';
 document.body.classList.toggle('light',state.theme==='light');
 if($('#languageSelect'))$('#languageSelect').value=state.lang;
 if($('#themeSelect'))$('#themeSelect').value=state.theme;
 if($('#langToggle'))$('#langToggle').textContent=state.lang==='ar'?'EN':'عربي';
}
function navigate(name){
 $$('.view').forEach(v=>v.classList.toggle('active',v.id==='view-'+name));
 $$('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===name));
 if($('#pageName'))$('#pageName').textContent=labels[state.lang][name]||name;
 $('#sidebar')?.classList.remove('open');$('#scrim')?.classList.remove('show');
 if(name==='history')renderHistory();if(name==='library')renderLibrary();
}
function currentChat(){return state.chats.find(c=>c.id===state.current)||null;}
function createChat(){
 const c={id:(Date.now()+Math.random()).toString(36),title:state.lang==='ar'?'محادثة جديدة':'New chat',messages:[],updated:Date.now()};
 state.chats.unshift(c);state.current=c.id;save();renderRecent();openChat(c.id);return c;
}
function openChat(id){
 state.current=id;const c=currentChat();if(!c)return;
 if($('#chatTitle'))$('#chatTitle').textContent=c.title;
 renderMessages();navigate('chat');
}
function renderRecent(){
 const box=$('#recentChats');if(!box)return;box.replaceChildren();
 state.chats.slice(0,8).forEach(c=>{const b=document.createElement('button');b.className='recent-chat';b.textContent=c.title;b.onclick=()=>openChat(c.id);box.append(b);});
}
function renderMessages(){
 const box=$('#messages'),c=currentChat();if(!box)return;box.replaceChildren();if(!c)return;
 c.messages.forEach(m=>{
  const d=document.createElement('article');d.className='message '+m.role;
  const role=document.createElement('div');role.className='role';role.textContent=m.role==='user'?(state.lang==='ar'?'أنت':'You'):'أفق AI';
  const t=document.createElement('div');t.className='message-content';t.textContent=m.content||'';d.append(role,t);
  if(m.image){const img=document.createElement('img');img.className='generated-image';img.src=m.image;img.alt=m.prompt||'AFAQ AI image';img.loading='lazy';d.append(img);}
  box.append(d);
 });box.scrollTop=box.scrollHeight;
}
function addMessage(role,content,extra={}){
 let c=currentChat();if(!c)c=createChat();
 c.messages.push({role,content,...extra});c.updated=Date.now();
 if(c.messages.length===1&&role==='user')c.title=content.slice(0,42)+(content.length>42?'…':'');
 save();renderMessages();renderRecent();
}
function setBusy(busy){
 ['#chatSend','#sendBtn'].forEach(s=>{const b=$(s);if(b)b.disabled=busy;});
}
async function api(path,options={}){
 const response=await fetch(path,options);
 let data;try{data=await response.json();}catch{throw new Error('استجابة غير مفهومة من الخادم.');}
 if(!response.ok)throw new Error(data.error||('خطأ في الاتصال ('+response.status+')'));
 return data;
}
function isImagePrompt(t){
 const text=String(t||'').trim();
 if(!text)return false;
 // Route clear image/design requests to the image endpoint instead of letting
 // the chat model answer with a text-only "I cannot create images" refusal.
 const action=/(?:صمم|صمّم|أنشئ|انشئ|ولد|ولّد|ارسم|ابتكر|اصنع|حوّل إلى صورة|حول الى صورة)/i;
 const imageObject=/(?:صورة|تصويرة|صور|رسمة|رسم|تصميم|شعار|لوجو|logo|خلفية|ملصق|بوستر|أيقونة|ايقونة|illustration|image|picture|wallpaper|poster|icon|avatar)/i;
 const directImageIntent=/(?:بغيت|أريد|اريد|عايز|صايب ليا|صاوب ليا|عطيني|give me|i want|make me|create me).{0,35}(?:صورة|تصويرة|رسمة|تصميم|شعار|خلفية|image|picture|logo|wallpaper)/i;
 const imperativeDesign=/^\s*(?:صمم|صمّم|ارسم|أنشئ|انشئ|ولد|ولّد|ابتكر|اصنع)\s+(?:لي\s+)?/i;
 const englishDesign=/^\s*(?:generate|create|draw|design|make)\s+(?:me\s+)?(?:an?\s+)?(?:image|picture|illustration|logo|poster|wallpaper|icon)\b/i;
 const explicitlyText=/(?:اكتب|لخص|اشرح|ترجم|حلل|فسر|شرح|write|summarize|explain|translate|analyze)\b/i;
 if(explicitlyText.test(text)&&!imageObject.test(text))return false;
 return (action.test(text)&&imageObject.test(text)) ||
        directImageIntent.test(text) ||
        imperativeDesign.test(text) ||
        englishDesign.test(text);
}
async function sendImageRequest(prompt){
 if(!currentChat())createChat();addMessage('user',prompt);setBusy(true);
 const wait=showTyping('جارٍ إنشاء الصورة…');
 try{const d=await api('/api/generate-image',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt})});
  wait.remove();addMessage('assistant','تم إنشاء الصورة المطلوبة.',{image:d.image,prompt});
 }catch(e){wait.remove();addMessage('assistant','تعذر إنشاء الصورة: '+e.message);}
 finally{setBusy(false);$('#chatInput')?.focus();}
}
function showTyping(message){
 const box=$('#messages'),d=document.createElement('div');d.className='typing';d.textContent=message;box?.append(d);if(box)box.scrollTop=box.scrollHeight;return d;
}
async function sendMessage(raw){
 const message=String(raw||'').trim();if(!message)return;
 if(state.chatMode==='image'||isImagePrompt(message)){state.chatMode='chat';$('#chatImageMode')?.setAttribute('aria-pressed','false');await sendImageRequest(message);return;}
 if(!currentChat())createChat();
 addMessage('user',message);setBusy(true);
 const wait=showTyping(state.lang==='ar'?'أفق يفكر الآن…':'AFAQ is thinking…');
 try{
  const c=currentChat();const history=c.messages.slice(0,-1).slice(-16).map(m=>({role:m.role,content:m.content}));
  const d=await api('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message,history})});
  wait.remove();addMessage('assistant',d.reply||'لم تصل إجابة من الخدمة.');
 }catch(e){wait.remove();addMessage('assistant',(state.lang==='ar'?'تعذر الحصول على رد: ':'Could not get a reply: ')+e.message);}
 finally{setBusy(false);$('#chatInput')?.focus();}
}
function renderHistory(filter=''){
 const box=$('#historyList');if(!box)return;box.replaceChildren();
 const items=state.chats.filter(c=>(c.title||'').toLowerCase().includes(filter.toLowerCase()));
 if(!items.length){box.innerHTML='<div class="empty-state">لا توجد محادثات مطابقة.</div>';return;}
 items.forEach(c=>{
  const d=document.createElement('div');d.className='history-item';const info=document.createElement('div'),b=document.createElement('b'),sm=document.createElement('small');
  b.textContent=c.title;sm.textContent=new Date(c.updated).toLocaleString();info.append(b,sm);
  const actions=document.createElement('div'),open=document.createElement('button'),del=document.createElement('button');
  open.className='subtle-btn';open.textContent='فتح';open.onclick=()=>openChat(c.id);
  del.className='danger-btn';del.textContent='حذف';del.onclick=()=>{state.chats=state.chats.filter(x=>x.id!==c.id);if(state.current===c.id)state.current=null;save();renderHistory($('#historySearch')?.value||'');renderRecent();};
  actions.append(open,del);d.append(info,actions);box.append(d);
 });
}
function renderLibrary(){
 const box=$('#libraryList');if(!box)return;box.replaceChildren();
 if(!state.library.length){box.innerHTML='<div class="empty-state">لا توجد ملفات مضافة بعد.</div>';return;}
 state.library.forEach((f,i)=>{const d=document.createElement('div');d.className='library-item';const info=document.createElement('div'),b=document.createElement('b'),s=document.createElement('small'),del=document.createElement('button');
 b.textContent=f.name;s.textContent=f.date;info.append(b,s);del.className='danger-btn';del.textContent='إزالة';del.onclick=()=>{state.library.splice(i,1);save();renderLibrary();};d.append(info,del);box.append(d);});
}
function rememberFile(file){state.library.unshift({name:file.name,date:new Date().toLocaleString()});save();renderLibrary();}
async function analyzeFile(file, question='حلل هذا الملف واشرح محتواه واستخرج أهم المعلومات.'){
 if(!file)return;if(file.size>4*1024*1024){alert('الحد الأقصى الحالي لحجم الملف هو 4MB.');return;}
 if(file.type.startsWith('video/')){await acceptVideo(file);return;}
 rememberFile(file);if(!currentChat())createChat();navigate('chat');
 addMessage('user','📎 '+file.name+' — '+question);
 const wait=showTyping('جارٍ تحليل الملف…'),form=new FormData();form.append('file',file);form.append('question',question);
 try{const d=await api('/api/analyze-file',{method:'POST',body:form});wait.remove();addMessage('assistant',d.reply);}
 catch(e){wait.remove();addMessage('assistant','تعذر تحليل الملف: '+e.message);}
}
async function acceptVideo(file){
 const form=new FormData();form.append('file',file);
 try{await api('/api/upload-media',{method:'POST',body:form});rememberFile(file);if(!currentChat())createChat();navigate('chat');
  const url=URL.createObjectURL(file),video=document.createElement('video');video.className='media-preview';video.controls=true;video.src=url;
  const item=document.createElement('div');item.className='message user';item.textContent='🎬 '+file.name+' — تم قبول الفيديو للمعاينة.';item.append(video);$('#messages')?.append(item);
 }catch(e){alert('تعذر قبول الفيديو: '+e.message);}
}
async function checkHealth(){
 try{const d=await api('/api/health');const ready=d.chatConfigured;$('#serviceStatus').textContent=ready?'خدمة المحادثة مهيأة':'أضف مفتاح خدمة الذكاء الاصطناعي في Vercel';if($('#serviceStatus')?.previousElementSibling)$('#serviceStatus').previousElementSibling.style.background=ready?'#65c99b':'#d6a95d';}
 catch{$('#serviceStatus').textContent='تعذر فحص الخدمات';}
}
function sendFromHome(){
 const input=$('#messageInput'),value=input?.value||'';if(!value.trim()&&!state.attachment)return;
 if(state.attachment){const file=state.attachment;state.attachment=null;$('#attachmentPreview').replaceChildren();input.value='';analyzeFile(file);return;}
 input.value='';if(!currentChat())createChat();navigate('chat');sendMessage(value);
}
$$('[data-view]').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.view)));
$('#newChat')?.addEventListener('click',createChat);
$('#sendBtn')?.addEventListener('click',sendFromHome);
$('#messageInput')?.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendFromHome();}});
$('#chatSend')?.addEventListener('click',()=>{const input=$('#chatInput'),v=input?.value||'';if(state.chatAttachment){const file=state.chatAttachment;state.chatAttachment=null;$('#chatAttachmentPreview')?.replaceChildren();if(input)input.value='';analyzeFile(file,v.trim()||'حلل هذا الملف واشرح محتواه واستخرج أهم المعلومات.');return;}if(input)input.value='';sendMessage(v);});
$('#chatAttachBtn')?.addEventListener('click',()=>$('#chatFileInput')?.click());
$('#chatFileInput')?.addEventListener('change',e=>{const file=e.target.files?.[0];if(file){if(file.size>4*1024*1024){alert('الحد الأقصى الحالي لحجم الملف هو 4MB.');}else{state.chatAttachment=file;const box=$('#chatAttachmentPreview');box?.replaceChildren(document.createTextNode('📎 '+file.name+' '));const remove=document.createElement('button');remove.type='button';remove.className='subtle-btn';remove.textContent='إزالة';remove.onclick=()=>{state.chatAttachment=null;box?.replaceChildren();};box?.append(remove);}}e.target.value='';});
$('#chatImageMode')?.addEventListener('click',()=>{state.chatMode=state.chatMode==='image'?'chat':'image';const active=state.chatMode==='image';$('#chatImageMode')?.setAttribute('aria-pressed',String(active));$('#chatInput').placeholder=active?'صف الصورة التي تريد إنشاءها...':'اكتب رسالتك...';});
$('#chatInput')?.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('#chatSend')?.click();}});
$$('[data-prompt]').forEach(b=>b.addEventListener('click',()=>{navigate('home');$('#messageInput').value=b.dataset.prompt;$('#messageInput').focus();}));
function showImageTool(){navigate('tools');$('#videoTool')?.classList.add('hidden');$('#imageTool')?.classList.remove('hidden');$('#imagePrompt')?.focus();}
function showVideoTool(){navigate('tools');$('#imageTool')?.classList.add('hidden');$('#videoTool')?.classList.remove('hidden');$('#videoPrompt')?.focus();}
$$('[data-tool="video"]').forEach(b=>b.onclick=showVideoTool);$$('[data-tool="image"]').forEach(b=>b.onclick=showImageTool);
$$('[data-tool="file"]').forEach(b=>b.onclick=()=>$('#libraryUpload')?.click());
$('#closeVideoTool')?.addEventListener('click',()=>$('#videoTool')?.classList.add('hidden'));
$('#closeImageTool')?.addEventListener('click',()=>$('#imageTool')?.classList.add('hidden'));
$('#generateImage')?.addEventListener('click',async()=>{
 const prompt=$('#imagePrompt')?.value.trim();if(!prompt)return;const status=$('#imageStatus'),btn=$('#generateImage');status.textContent='جارٍ توليد الصورة…';btn.disabled=true;
 try{const d=await api('/api/generate-image',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt})});const img=document.createElement('img');img.className='generated-image';img.src=d.image;img.alt=prompt;$('#generatedImage').replaceChildren(img);status.textContent='تم إنشاء الصورة.';}
 catch(e){status.textContent=e.message;}finally{btn.disabled=false;}
});
$('#generateVideo')?.addEventListener('click',async()=>{
 const prompt=$('#videoPrompt')?.value.trim();if(!prompt)return;const status=$('#videoStatus'),btn=$('#generateVideo');btn.disabled=true;status.textContent='جارٍ بدء إنشاء الفيديو…';
 try{const d=await api('/api/generate-video',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt})});let videoUrl=null;
  for(let i=0;i<60;i++){await new Promise(r=>setTimeout(r,3000));const p=await api('/api/generate-video/'+encodeURIComponent(d.id));status.textContent='جارٍ إنشاء الفيديو… '+((i+1)*3)+' ثانية';if(p.status==='succeeded'){videoUrl=p.video;break;}if(['failed','canceled'].includes(p.status))throw new Error(p.error||'فشل إنشاء الفيديو.');}
  if(!videoUrl)throw new Error('استغرق إنشاء الفيديو وقتاً أطول من المتوقع.');const video=document.createElement('video');video.className='generated-video';video.controls=true;video.playsInline=true;video.src=videoUrl;$('#generatedVideo').replaceChildren(video);status.textContent='تم إنشاء الفيديو.';
 }catch(e){status.textContent=e.message;}finally{btn.disabled=false;}
});
function previewAttachment(file){
 state.attachment=file;const box=$('#attachmentPreview');if(!box)return;box.replaceChildren(document.createTextNode('📎 '+file.name+' '));
 const remove=document.createElement('button');remove.textContent='إزالة';remove.onclick=()=>{state.attachment=null;box.replaceChildren();};box.append(remove);
}
$('#fileInput')?.addEventListener('change',e=>{if(e.target.files[0])previewAttachment(e.target.files[0]);e.target.value='';});
$('#libraryUpload')?.addEventListener('change',e=>{if(e.target.files[0])analyzeFile(e.target.files[0]);e.target.value='';});
$('#historySearch')?.addEventListener('input',e=>renderHistory(e.target.value));
$('#renameChat')?.addEventListener('click',()=>{const c=currentChat();if(!c)return;const v=prompt('اسم المحادثة:',c.title);if(v?.trim()){c.title=v.trim();save();$('#chatTitle').textContent=c.title;renderRecent();}});
$('#themeToggle')?.addEventListener('click',()=>{state.theme=state.theme==='dark'?'light':'dark';localStorage.setItem('afaq-theme',state.theme);applyPrefs();});
$('#themeSelect')?.addEventListener('change',e=>{state.theme=e.target.value;localStorage.setItem('afaq-theme',state.theme);applyPrefs();});
$('#languageSelect')?.addEventListener('change',e=>{state.lang=e.target.value;localStorage.setItem('afaq-lang',state.lang);applyPrefs();});
$('#langToggle')?.addEventListener('click',()=>{state.lang=state.lang==='ar'?'en':'ar';localStorage.setItem('afaq-lang',state.lang);applyPrefs();});
$('#fontSelect')?.addEventListener('change',e=>document.body.style.fontSize=e.target.value==='large'?'18px':'16px');
$('#clearData')?.addEventListener('click',()=>{if(confirm('هل تريد حذف جميع المحادثات والملفات المحفوظة محلياً؟')){state.chats=[];state.library=[];state.current=null;save();renderRecent();renderHistory();renderLibrary();navigate('home');}});
$('#openSidebar')?.addEventListener('click',()=>{$('#sidebar')?.classList.add('open');$('#scrim')?.classList.add('show');});
const closeSidebar=()=>{$('#sidebar')?.classList.remove('open');$('#scrim')?.classList.remove('show');};
$('#closeSidebar')?.addEventListener('click',closeSidebar);$('#scrim')?.addEventListener('click',closeSidebar);
$('#voiceBtn')?.addEventListener('click',()=>{
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){alert('الإملاء الصوتي غير مدعوم في هذا المتصفح.');return;}
 const rec=new SR();rec.lang=state.lang==='ar'?'ar-MA':'en-US';rec.onresult=e=>{$('#messageInput').value=($('#messageInput').value+' '+e.results[0][0].transcript).trim();};rec.start();
});
applyPrefs();renderRecent();renderLibrary();checkHealth();
if('serviceWorker' in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(err=>console.warn('Offline shell unavailable',err)));}
})();