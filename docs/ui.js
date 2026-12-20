'use strict';
const $=q=>document.querySelector(q);
const icons={paste:'<rect x="5" y="4" width="14" height="17" rx="2"/><rect x="9" y="2" width="6" height="4" rx="1" fill="var(--paper)"/><path d="M9 11h6m-6 4h5"/>',
edit:'<path d="M16 4l4 4M4 20l5-1L21 7a1.5 1.5 0 0 0 0-2l-2-2a1.5 1.5 0 0 0-2 0L5 15Zm0 0h16"/>',
book:'<path d="M12 6c-3-2-6-2-10-1v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1v14"/>',
bookmark:'<path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z"/>',
history:'<path d="M3 5v5h5M3.5 10A9 9 0 1 1 4 16m8-9v5l3 2"/>',
copy:'<rect x="8" y="8" width="13" height="13" rx="2.5"/><path d="M15 5V4a1.5 1.5 0 0 0-1.5-1.5H5A2.5 2.5 0 0 0 2.5 5v9A2 2 0 0 0 5 16"/>',
settings:'<path d="m9.5 3 .5-1h4l.7 2.3 2.2 1.3 2.4-.5 2 3.5-1.7 1.8V13l1.7 2-2 3.6-2.5-.5-2.1 1.3-.7 2.5h-4l-.7-2.5-2.1-1.3-2.5.5-2-3.6 1.7-2v-2.6L2.7 8.6l2-3.5 2.4.5 2.2-1.3Z"/><circle cx="12" cy="12" r="3.4"/>',
upload:'<path d="M12 15V3m-5 5 5-5 5 5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/>',
document:'<path d="M5 3h10l4.5 4.5V21H5ZM14 3v6h5M9 13h7m-7 4h5"/>',
down:'<path d="m6 9 6 6 6-6"/>',left:'<path d="m15 6-6 6 6 6"/>',right:'<path d="m9 6 6 6-6 6"/>',
expand:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5"/>',shrink:'<path d="M9 4v5H4m16 0h-5V4M4 15h5v5m6 0v-5h5"/>',
languages:'<path d="M2 5h13M8 2v3m-3 3q2 5 6 7m1-10q-.6 8-10 12M12 21l5-13 5 13m-8-4h6"/>',
scan:'<path d="M3 9V4h5m8 0h5v5m0 6v5h-5M8 20H3v-5M2 12h20M8 8h8m-8 8h8"/>',
mouse:'<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>',
shield:'<path d="m12 2 8 3v7c0 5-5 8-8 10-4-2-8-5-8-10V5Zm-4 9 3 3 5-5"/>',
pointer:'<path d="M3 10V4h6m12 6V4h-6M9 20H3v-5m7-6 3 12 3-4 5-2Z"/>',
refresh:'<path d="M3 5v5h5M3.5 10A9 9 0 0 1 20 7m1 12v-5h-5m4.5 0A9 9 0 0 1 4 17"/>',
x:'<path d="m6 6 12 12M18 6 6 18"/>'
};
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[k]+'</svg>';
document.querySelectorAll('[data-i]').forEach(i=>i.innerHTML=icon(i.dataset.i));
const send=web.send;
const show=(q,on=true)=>$(q).hidden=!on;
const put=(q,t)=>$(q).textContent=t;
const click=(q,fn)=>$(q).onclick=fn;
const make=(tag,txt='',cl='')=>{const el=document.createElement(tag);el.textContent=txt;el.className=cl;return el};
const button=(txt,fn,cl)=>{const b=make('button',txt,cl);b.onclick=fn;return b};
let timer;
function toast(text){clearTimeout(timer);put('#toast',text);show('#toast');timer=setTimeout(()=>show('#toast',false),3400)}
let api=null;
function serviceSettings(){
  dialog('翻译服务设置');
  const field=(label,value,placeholder,type='text')=>{
    const wrap=make('label',label,'apiField'),input=make('input');
    input.type=type;input.value=value;input.placeholder=placeholder;input.autocomplete='off';input.spellcheck=false;
    wrap.append(input);content.append(wrap);return input
  };
  content.append(make('p','兼容 OpenAI Chat Completions。只填写你信任的服务地址，选文和密钥会发往该地址。'));
  const url=field('API 地址',api?.url||'','https://api.openai.com/v1');
  const model=field('模型名称',api?.model||'','填写服务商提供的模型 ID');
  const key=field('API Key','',api?.hasKey?'已保存 · 地址不变时留空沿用':'输入自己的 API Key','password');
  const msg=make('p');msg.id='configError';
  const row=make('div','','dialogrow');
  row.append(button('清除密钥',()=>send('configure',{reset:true})),button('保存并使用 API',()=>send('configure',{reset:false,url:url.value.trim(),model:model.value.trim(),key:key.value.trim()}),'primary'));
  content.append(make('p','地址可填基础路径或完整的 /chat/completions 接口。密钥仅保留到刷新页面。服务须支持浏览器跨域访问（CORS），建议使用限额密钥。'),msg,row);
}
const cfg={font:'宋体',size:22,spacing:'适中',auto:true,context:false,color:'白',saved:[]};
let doc=samplePage,historyList=[],active=null,serial=0,lastKey='',delay,ready=false,online=true,held=false,selTimer,originalPage=null;
const cache=new Map();
function save(){send('save',{prefs:JSON.stringify(cfg)})}
function toggle(b,val){b.setAttribute('aria-checked',String(val))}
function apply(){
  const root=document.documentElement, style=root.style;
  if(root.dataset.color!==cfg.color){root.dataset.color=cfg.color;landscape()}
  style.setProperty('--body',({'宋体':'var(--serif)','楷体':'var(--kai)','黑体':'"Microsoft YaHei",sans-serif'})[cfg.font]);
  style.setProperty('--font',cfg.size+'px');style.setProperty('--lh',({'紧凑':1.68,'适中':2.02,'宽松':2.42})[cfg.spacing]);
  put('#size',cfg.size);$('#zoom').value=cfg.size;
  $('#bigger').disabled=cfg.size>=36;$('#smaller').disabled=cfg.size<=16;
  toggle($('#auto'),cfg.auto);
  const focus=document.body.classList.contains('focus');
  $('#focus i').innerHTML=icon(focus?'shrink':'expand');$('#focus').title=focus?'退出专注阅读（Esc）':'专注阅读（F11）';
  $('#focus').setAttribute('aria-label',$('#focus').title);
  put('#instructions',cfg.auto?'在左侧按住鼠标划选文字，松开即可翻译':'划选原文后，点击右侧「翻译选文」');
  put('#hint',cfg.auto?'在左侧按住鼠标拖动，松开后在这里查看白话译文和字词注解。':'选中文字，再点击「翻译选文」。');
  put('#privacy span',!online&&!api?'示例可试读 · 其他文字请设置 API':cfg.context?'翻译时发送选文和前后各 80 字至 '+(api?'所选 API':'Codex'):'文档在本机读取，仅将选文发送至 '+(api?'所选 API':'Codex'));
  requestAnimationFrame(progress);
}
function choices(parent,key,options){
  parent.replaceChildren();
  for(const pair of options){
    let [v,t]=Array.isArray(pair)?pair:[pair,pair];
    parent.append(button(t,()=>{cfg[key]=v;save();apply();choices(parent,key,options)},cfg[key]===v?'active':''));
  }
}
function fontSize(n){cfg.size=Math.max(16,Math.min(36,n));save();apply()}
click('#smaller',()=>fontSize(cfg.size-2));click('#bigger',()=>fontSize(cfg.size+2));
$('#zoom').oninput=e=>fontSize(+e.target.value);
click('#font',()=>{
  const pop=$('#fontbox');if(!pop.hidden){pop.hidden=true;return}
  const anchor=$('#font').getBoundingClientRect();
  choices($('#fonts'),'font',['宋体','楷体','黑体']);choices($('#lines'),'spacing',['紧凑','适中','宽松']);
  pop.style.left=Math.max(12,anchor.right-188)+'px';pop.style.top=anchor.bottom+12+'px';pop.hidden=false
});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#font,#fontbox'))show('#fontbox',false)});
function focusMode(on){document.body.classList.toggle('focus',on);apply()}
click('#focus',()=>focusMode(!document.body.classList.contains('focus')));
click('#auto',()=>{
  cfg.auto=!cfg.auto;apply();save();
  if(!cfg.auto&&active&&!active.result){cancel();pending('','manual')}
  toast(cfg.auto?'已开启自动翻译，下次划选即生效':'已暂停自动翻译')
});
click('#open',()=>send('open'));
function moveTo(page,ocr=false) {
  if(page<1 || page>doc.pages||!Number.isInteger(page)){toast('请输入 1 到 '+doc.pages+' 之间的页码');$('#page').value=doc.page;return}
  if(!$('#busy').hidden || (page===doc.page&&!ocr))return;
  send('page',{page,ocr});
}
click('#next',()=>moveTo(doc.page+1));click('#prev',()=>moveTo(doc.page-1));
click('#ocr',()=>{
  if(originalPage){drawPage(originalPage);return}
  if(doc.ocr){toast('本页已使用 OCR。选中文字后，点击右侧铅笔可修正选文。');return}
  moveTo(doc.page,true)
});
$('#page').onfocus=e=>e.target.select();
$('#page').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
$('#page').onblur=e=>{let n=Number(e.target.value);e.target.value=doc.page;moveTo(n)};
function progress(){
  const el=$('#scroll');let delta=el.scrollHeight-el.clientHeight;
  let completed=delta<=1?1:el.scrollTop/delta;
  let num=Math.max(0,Math.min(100,Math.round((doc.page-1+completed)/doc.pages*100)))+'%';
  put('#percent',num);$('.track div').style.width=num;
}
$('#scroll').onscroll=progress;window.addEventListener('resize',()=>{progress();show('#fontbox',false)});
function cancel(){
  clearTimeout(delay);clearTimeout(selTimer);serial++;send('cancel')
}
function reset(){
  cancel();lastKey='';active=null;CSS.highlights?.delete('picked');getSelection().removeAllRanges();
  show('#view',false);show('#empty');show('#savebar',false)
}
function drawPage(page){
  originalPage=page.manualOcr?doc:null;
  reset();doc=page;const sample=page.kind==='sample';
  show('#busy',false);put('#file',page.name);$('#file').title=page.name;put('#kind',sample?'示例':page.kind.toUpperCase());
  show('#ocr',page.kind==='pdf');show('#ocrline',page.kind==='pdf');
  put('#ocr span',originalPage?'恢复文字':page.ocr?'已识别':'识别本页');
  $('#ocr').title=originalPage?'返回 PDF 原文字层':page.ocr?'本页已自动识别':'用本机 OCR 重新识别当前页';
  show('#pagination',page.pages>1);put('#total','/ '+page.pages+(page.kind==='pdf'?' 页':' 节'));$('#page').value=page.page;
  $('#prev').disabled=page.page<=1;$('#next').disabled=page.page>=page.pages;
  const raw=page.text.trim(),lines=raw.split(/[\r\n]+/).map(x=>x.trim()).filter(Boolean);
  const a=$('#text');a.replaceChildren();a.classList.toggle('plain',!sample);
  show('#hero',sample);
  put('#title',sample?'桃花源记':'');put('#byline',sample?'东晋 · 陶渊明':'');
  const compact=!sample && lines.every(line=>line.length<=30);
  for(const [i,line] of lines.entries()){
    const heading=!sample && i===0 && lines.length>1 && line.length<24 && !/[。？！；，：]$/.test(line);
    a.append(make(heading?'h3':'p',line,compact?'short':''));
  }
  show('#notice',!!page.notice);put('#notice',page.notice||'');
  const n=Array.from(raw.replace(/[\s\p{P}]/gu,'')).length;
  put('#count',(page.pages>1?(page.kind==='pdf'?'本页 ':'本节 '):'全文 ')+n.toLocaleString('zh-CN')+' 字');
  $('#scroll').scrollTop=0;apply();
  if(sample) {
    const node=a.firstChild.firstChild,offset=node.data.indexOf(sampleQuote);
    const range=new Range(); range.setStart(node,offset);range.setEnd(node,offset+sampleQuote.length);mark(range);
    active={text:sampleQuote,context:'',source:doc.name,result:preset(sampleQuote)};
    viewQuote();display(active.result,false);
  }
}
function mark(range){CSS.highlights?.set('picked',new Highlight(range.cloneRange()))}
function viewQuote(){
  put('#view h4',active.edited?'修正后的选文':active.pasted?'粘贴原文':'选中原文');
  show('#empty',false);show('#view');show('#answer',false);show('#savebar',false);show('#waiting',false);
  put('#quote',active.text);$('#transbody').scrollTop=0;$('#quote').scrollTop=0
}
function pending(msg,mode) {
  show('#waiting');show('#answer',false);show('#savebar',false);
  const state=$('#state'),actions=$('#actions');state.replaceChildren();actions.replaceChildren();
  if(mode==='loading')state.append(make('b','','spinner'));
  state.append(make('span',msg));
  if(mode==='loading')actions.append(button('取消翻译',()=>{cancel();pending('已取消本次翻译。','manual')}));
  else if(mode!=='limit')actions.append(button(mode==='manual'?'翻译选文':'重新尝试',()=>run(false),'primary'));
}
function keyFor(a){return JSON.stringify([a.text,cfg.context?a.context:''])}
function run(force=false) {
  if(!active)return;
  cancel();const id=serial;
  if(active.text.length>3000){pending('一次最多翻译 3,000 字。请缩小选区后再试。','limit');return}
  const key=keyFor(active),hit=!force && (cache.get(key)||(!api&&preset(active.text)));
  if(hit){display(hit);return}
  if(!online&&!api){pending('请点右上角设置，进入翻译服务设置并接入 API。','limit');$('#actions').append(button('设置 API',serviceSettings,'primary'));return}
  active.result=null;pending('正在翻译选文…','loading');
  delay=setTimeout(()=>{
    if(serial===id)send('translate',{text:active.text,context:cfg.context?active.context:'',id});
  },230);
}
function display(result,record=true){
  active.result=result;
  show('#waiting',false);show('#answer');show('#savebar');
  put('#meaning',result.translation);const dl=$('#notes');dl.replaceChildren();
  for(const w of result.words||[])dl.append(make('dt',w.term),make('dd',w.meaning));
  show('#glossary',!!dl.childNodes.length);
  put('#source',result.local?'《桃花源记》内置译注':'由 '+(result.provider||'Codex')+' 翻译，释义供参考');
  if(record){
    historyList=[{...active,context:''},...historyList.filter(x=>!equal(x,active))].slice(0,60);
    const key=keyFor(active);cache.set(key,result);
    if(cache.size>80)cache.delete(cache.keys().next().value);
  }
  refreshSave()
}
function select(){
  const a=$('#text'),s=getSelection();if(!s.rangeCount||s.isCollapsed||held||!$('#busy').hidden||$('#modal').open)return;
  let range=s.getRangeAt(0).cloneRange();
  if(!a.contains(s.anchorNode))return;
  if(!a.contains(range.startContainer))range.setStart(a,0);
  if(!a.contains(range.endContainer))range.setEnd(a,a.childNodes.length);
  if(range.collapsed)return;
  const holder=make('div');holder.append(range.cloneContents());
  const text=[...holder.childNodes].map(n=>n.textContent).join('\n').replace(/[\r\n]+/g,'\n').trim();
  if(!text || !/[\p{L}\p{N}]/u.test(text))return;
  const earlier=new Range();earlier.selectNodeContents(a);earlier.setEnd(range.startContainer,range.startOffset);
  const pos=earlier.toString().length,key=pos+'|'+text;
  if(lastKey===key&&active?.text===text&&active.result){mark(range);return}
  lastKey=key;cancel();mark(range);
  let context='';
  if(cfg.context){
    const all=a.textContent;
    context=all.slice(Math.max(0,pos-80),pos)+'〔选文〕'+all.slice(pos+range.toString().length,pos+range.toString().length+80);
  }
  active={text,context,source:doc.name+(doc.pages>1?' · '+doc.page+(doc.kind==='pdf'?' 页':' 节'):''),result:null};
  if(document.body.classList.contains('focus'))focusMode(false);
  viewQuote();
  if(text.length>3000){pending('一次最多翻译 3,000 字。请缩小选区后再试。','limit');return}
  if(cfg.auto)run();else pending('','manual');
}
function afterSelection(){clearTimeout(selTimer);selTimer=setTimeout(select,30)}
$('#text').addEventListener('pointerdown',e=>{if(e.button===0){held=true;CSS.highlights?.delete('picked');clearTimeout(selTimer)}});
window.addEventListener('pointerup',e=>{if(held){held=false;afterSelection()}});
window.addEventListener('pointercancel',()=>held=false);
window.addEventListener('blur',()=>held=false);
window.addEventListener('keyup',e=>{if(e.key==='Shift'||(e.key.startsWith('Arrow')&&e.shiftKey))afterSelection()});
window.addEventListener('keydown',e=>{
  if($('#modal').open)return;
  if(e.key==='Escape'){show('#fontbox',false);if(document.body.classList.contains('focus'))focusMode(false);return}
  if(e.key==='F11'){e.preventDefault();$('#focus').click();return}
  if(e.ctrlKey&&e.key.toLowerCase()==='o'){e.preventDefault();send('open');return}
  if(e.ctrlKey&&['+','-','='].includes(e.key)){e.preventDefault();fontSize(cfg.size+(e.key==='-'?-2:2));return}
  if(['INPUT','TEXTAREA'].includes(e.target.tagName))return;
  if(e.ctrlKey&&e.key.toLowerCase()==='a'){e.preventDefault();let range=new Range();range.selectNodeContents($('#text'));let s=getSelection();s.removeAllRanges();s.addRange(range);afterSelection()}
  if((e.key==='ArrowRight'||e.key==='ArrowLeft')&&!e.shiftKey&&doc.pages>1){const n=doc.page+(e.key==='ArrowLeft'?-1:1);if(n>0&&n<=doc.pages)moveTo(n)}
});
function equal(a,b){return a.text===b.text&&a.result?.translation===b.result?.translation}
function refreshSave(){const saved=cfg.saved.some(x=>equal(x,active));$('#collect').classList.toggle('on',saved);put('#collect span',saved?'已收藏':'收藏本条')}
function allText(item){let r=item.result;return item.text+'\n\n【白话译文】\n'+r.translation+(r.words?.length?'\n\n【字词注解】\n'+r.words.map(w=>w.term+'　'+w.meaning).join('\n'):'')}
function copy(text){send('copy',{text})}
click('#quoteCopy',()=>copy(active.text));click('#copy',()=>copy(active.result.translation));click('#copyAll',()=>copy(allText(active)));
click('#editQuote',()=>{
  if(!active)return;
  dialog('修正选文');
  const box=make('textarea');box.id='correction';box.value=active.text;
  box.setAttribute('aria-label','修正选文');
  const row=make('div','','dialogrow'),count=make('small');
  const start=button('翻译修正后的选文',()=>{
    const text=box.value.trim();if(!text||text.length>3000)return;
    cancel();lastKey='';active={...active,text,result:null,edited:true};
    modal.close();viewQuote();run()
  },'primary');
  function measure(){const len=box.value.trim().length;count.textContent=len+' / 3,000 字';start.disabled=!len||len>3000}
  box.oninput=measure;measure();row.append(count,start);
  content.append(box,make('p','只修改本次译文使用的文字，原文件保持不变。'),row);box.focus()
});
click('#again',()=>{active={...active};run(true)});
click('#collect',()=>{
  let i=cfg.saved.findIndex(x=>equal(x,active));
  if(i===-1){
    if(cfg.saved.length>=200){toast('已收藏 200 条，请先移除不需要的条目。');return}
    cfg.saved.unshift({...active,context:''});toast('已加入我的收藏')
  }else{cfg.saved.splice(i,1);toast('已取消收藏')}
  save();refreshSave()
});
const modal=$('#modal'),content=$('#content');
function dialog(name){
  show('#fontbox',false);put('#dialogtitle',name);content.replaceChildren();if(!modal.open)modal.showModal();content.scrollTop=0
}
click('#close',()=>modal.close());modal.onclick=e=>{if(e.target===modal){let r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}};
function pasteDialog(initial=''){
  dialog('粘贴翻译');
  const box=make('textarea');box.id='correction';box.value=initial;
  box.placeholder='在此输入文言文，或按 Ctrl+V 粘贴…';
  box.setAttribute('aria-label','待翻译的文言文');
  const tools=make('div','','dialogrow'),count=make('small'),row=make('div','','dialogrow');
  const msg=make('p');
  const start=button('开始翻译',()=>{
    const text=box.value.trim();if(!text||text.length>3000)return;
    modal.close();content.replaceChildren();reset();focusMode(false);
    active={text,context:'',source:'粘贴翻译',pasted:true,result:null};
    viewQuote();run();
  },'primary');
  function update(){
    const n=box.value.trim().length;
    count.textContent=n.toLocaleString('zh-CN')+' / 3,000 字';
    start.disabled=n===0||n>3000;
    msg.textContent=n>3000?'请分段翻译，当前超出 '+(n-3000)+' 字。':'确认后仅翻译输入框内的文字，不会替换当前文档。';
  }
  box.oninput=update;
  box.onkeydown=e=>{if(e.ctrlKey&&e.key==='Enter'){e.preventDefault();start.click()}};
  tools.append(button('从剪贴板粘贴',()=>send('readPaste'),'link'),button('清空',()=>{box.value='';update();box.focus()}));
  row.append(count,start);start.title='Ctrl+Enter';
  content.append(tools,box,msg,row);update();box.focus();box.select()
}
click('#paste',()=>pasteDialog());
window.addEventListener('paste',e=>{
  if(modal.open||e.target.closest('input,textarea'))return;
  const text=e.clipboardData?.getData('text/plain');if(!text)return;
  e.preventDefault();pasteDialog(text)
});
function records(favorites) {
  const list=favorites?cfg.saved:historyList;
  dialog((favorites?'我的收藏':'翻译记录')+'  ·  '+list.length);
  if(!list.length){content.append(make('p',favorites?'点击译文下方的「收藏本条」，就能在这里找到它。':'还没有翻译记录。用鼠标在原文中划选一句试试。','nothing'));return}
  const top=make('div','','dialogrow');top.append(make('p',favorites?'收藏保存在本机。':'仅保留本次打开期间最近的 60 条。'));
  if(favorites)top.append(button('复制全部',()=>{copy(list.map(allText).join('\n\n────\n\n'));modal.close()},'link'));
  else top.append(button('清空记录',()=>{historyList=[];cache.clear();records(false)},'link'));
  content.append(top);
  for(const [idx,item] of list.entries()){
    let card=make('div','','record'),row=make('div','','inline');
    row.append(make('small',item.source),button('复制',()=>{copy(allText(item));modal.close()},'link'));
    if(favorites)row.append(button('移除',()=>{cfg.saved.splice(idx,1);save();if(active)refreshSave();records(true)},'link'));
    card.append(row,button(item.text.slice(0,120)+(item.text.length>120?'…':''),()=>{
      reset();active={...item};viewQuote();display(item.result,false);modal.close()
    },'read'),make('p',item.result.translation));content.append(card);
  }
}
click('#favorites',()=>records(true));click('#history',()=>records(false));
click('#settings',()=>{
  dialog('阅读与翻译设置');
  function row(name,control){
    let r=make('div','','dialogrow');r.append(make('span',name),control);content.append(r)
  }
  row(api?'当前服务 · 自定义 API':'未设置 API',button('翻译服务设置 / API',serviceSettings,'primary'));let colors=make('div','','choices');choices(colors,'color',[['白','素白'],['茶','暖纸'],['夜','夜间']]);row('纸张颜色',colors);
  let ctx=button('',()=>{cfg.context=!cfg.context;toggle(ctx,cfg.context);save();apply()});
  ctx.setAttribute('role','switch');ctx.setAttribute('aria-label','结合上下文');toggle(ctx,cfg.context);
  row('结合上下文翻译',ctx);
  content.append(make('p','默认仅将选中文字交给当前翻译服务。开启后，划选时还会附上前后各最多 80 字，帮助判断代词和多义词的含义。'));
  if(!api)content.append(make('div',online?'翻译服务 · 已检测到 Codex CLI':'翻译服务 · 需要个人 API 密钥','subsection'));
  if(!api)content.append(make('p','使用你填写的翻译服务，可能产生费用。示例中的部分句子有内置译注。译文仅供参考。'));
  content.append(make('div','文档与隐私','subsection'),make('p','导入 Word、PDF 或 TXT 后，在本机提取正文并重新排版。扫描件使用 浏览器 OCR 识别，竖排、异体字或模糊页面可能有误。一次可翻译 3,000 字。设置和收藏仅保存到本机。'));
  row('内置示例',button('打开《桃花源记》',()=>{if(!$('#busy').hidden)return;send('sample');drawPage(samplePage);modal.close()},'link'));
  content.append(button('第三方组件许可',()=>send('licenses'),'link'))
});
window.addEventListener('dragover',ev=>{ev.preventDefault();if(!modal.open&&Array.from(ev.dataTransfer.types).includes('Files')){ev.dataTransfer.dropEffect='copy';show('#mask')}});
window.addEventListener('dragleave',ev=>{if(!ev.relatedTarget)show('#mask',false)});
window.addEventListener('drop',ev=>{
  ev.preventDefault();show('#mask',false);if(modal.open)return;
  const f=ev.dataTransfer.files[0];if(!f)return;
  try{web.load(f)}catch{toast('请点击「导入文档」选择文件。')}
});
web.listen(e=>{
  const {tag,data}=e.data;
  switch(tag){
        case 'configured':
      api=data;cache.clear();lastKey='';cancel();if(active&&!active.result)pending('服务已切换。','manual');
      modal.close();content.replaceChildren();apply();toast(api?'已切换到 API，划选文字即可翻译':'已清除 API 配置');break;
    case 'configError':if($('#configError'))put('#configError',data);break;     case 'pasteText':
      if(modal.open&&$('#dialogtitle').textContent==='粘贴翻译'){
        const box=$('#correction');
        if(!data){$('#content p').textContent='剪贴板里没有可用的文字。';break}
        box.setRangeText(data,box.selectionStart,box.selectionEnd,'end');box.oninput();box.focus()
      }
      break; case 'init':
      try{Object.assign(cfg,JSON.parse(data.prefs)||{})}catch{}
      api=data.api;online=data.available;drawPage(samplePage);ready=true;break;
    case 'page':drawPage(data);break;
    case 'loading':put('#busy span',data);show('#busy');break;
    case 'failed':show('#busy',false);toast(data);break;
    case 'toast':toast(data);break;
    case 'result':if(active&&data.id===serial)display(data.result);break;
    case 'error':if(active&&data.id===serial)pending(data.message,'error');break;
  }
});
document.addEventListener('selectionchange',()=>{
 if(matchMedia('(pointer:coarse)').matches&&!held&&!modal.open){clearTimeout(selTimer);selTimer=setTimeout(select,650)}
});
send('ready');


