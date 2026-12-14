const $=id=>document.getElementById(id);
const PK='lt-profiles';let PF=[];try{PF=JSON.parse(localStorage.getItem(PK)||'[]')}catch(e){}
let CUR=null;try{CUR=sessionStorage.getItem('lt-cur')}catch(e){}
if(CUR&&!PF.find(p=>p.id===CUR))CUR=null;
const K=CUR?'lista-tarefas-v1:'+CUR:'lt-none';
let S={lists:[{id:'l1',name:'Geral'}],tasks:[],done:{},hidden:{},fav:[],jus:{},jt:{},mx:{},trash:[]};
try{const r=localStorage.getItem(K);if(r)S=Object.assign(S,JSON.parse(r))}catch(e){}
const save=()=>{try{localStorage.setItem(K,JSON.stringify(S));if(!cApplying)localStorage.setItem(K+':ut',String(Date.now()))}catch(e){}schedPush();schedCloud()};
const pad=n=>String(n).padStart(2,'0');
const fmt=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const par=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const diff=(a,b)=>Math.round((par(a)-par(b))/864e5);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const PAL=['#4f8cff','#3ecf8e','#f5a623','#e85d8a','#a66cff','#2ec4d6','#ef6c4d','#c8d34a'];const col=l=>l.c||PAL[Math.max(0,S.lists.indexOf(l))%PAL.length];
let pk=null,fl=[],dq=null,op=null,eq=null,dl2=null,jq=null,me=false,tv=false,bo=false,pend=null,bmsg='',bexp='',mo=false,mmsg='';const recNow=()=>{const p=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date());const g=t=>p.find(x=>x.type===t).value;return{d:g('year')+'-'+g('month')+'-'+g('day'),t:g('hour')+':'+g('minute')}};
;let todayS=recNow().d;let sel=todayS,view=par(todayS);view.setDate(1);
try{const o=JSON.parse(sessionStorage.getItem('sel-v1')||'null');if(o&&o.sel&&o.view){sel=o.sel;view=par(o.view)}}catch(e){}
function occ(t,d){if(t.ex&&t.ex.includes(d))return false;const df=diff(d,t.date);if(df<0)return false;if(t.until&&d>t.until)return false;
 switch(t.rec){case'none':return df===0;case'daily':return true;case'weekly':return df%7===0;
 case'monthly':return par(d).getDate()===par(t.date).getDate();case'custom':return df%(t.n||2)===0}return false}
const forDay=d=>S.tasks.filter(t=>!S.hidden[t.list]&&occ(t,d)).sort((a,b)=>(a.time||'99:99').localeCompare(b.time||'99:99'));
const nowT=()=>recNow().t;const dlLate=t=>t.dl&&(t.dl<todayS||(t.dl===todayS&&t.dh&&t.dh<nowT()));
const carry=()=>{const r=[];S.tasks.forEach(t=>{if(!fl.length&&S.hidden[t.list])return;if(fl.length&&!fl.includes(t.list))return;let d=null;
 if(t.rec==='none'){if(t.date<todayS||(dlLate(t)&&t.date!==todayS))d=t.date}
 else{for(let i=1;i<=7&&!d;i++){const p=par(todayS);p.setDate(p.getDate()-i);const s=fmt(p);if(s<t.date)break;if(occ(t,s))d=s}}
 if(d){const k=t.id+'|'+d;if(!S.done[k]&&!S.jus[k])r.push(Object.assign({},t,{_late:1,_od:d}))}});
 return r.sort((a,b)=>a._od.localeCompare(b._od)||(a.time||'').localeCompare(b.time||''))};
const UG={'Leve':'#3ecf8e','Médio':'#f5d142','Alto':'#f5a623','Muito Alto':'#ef5b5b','Indescritível':'#c04bff'};
const meta=(t,f)=>{const a=[];if(t.ug)a.push(`<b style="color:${UG[t.ug]}">⚑ ${t.ug}</b>`);if(t.dl){const late=dlLate(t)&&!f;a.push(`<span style="color:${late?'#ef5b5b':'inherit'}">Prazo: ${t.dl.split('-').reverse().join('/')}${t.dh?' às '+t.dh:''}${late?' (atrasada)':''}</span>`)}const ra=rmArr(t.rm),rda=rmArr(t.rd);if(ra.length||rda.length)a.push('🔔 '+[ra.length?ra.map(m=>rlb(m)).join(', ')+' antes':'',rda.length?rda.map(m=>rlb(m)).join(', ')+' antes do prazo':''].filter(Boolean).join(' · '));if(t.addr)a.push('📍 '+esc(t.addr));return a.length?`<span class="tag">${a.join(' · ')}</span>`:''};
const RL={none:'',daily:'🔁 todo dia',weekly:'🔁 toda semana',monthly:'🔁 todo mês'};
const TD=30*864e5;
function toTrash(e){e.id='x'+Date.now()+Math.random().toString(36).slice(2,6);e.at=Date.now();(S.trash=S.trash||[]).push(e)}
function purge(){const n=Date.now(),b=(S.trash||[]).length;S.trash=(S.trash||[]).filter(e=>n-e.at<TD);if(S.trash.length!==b){save();return true}return false}
function restore(e){
 if(e.k==='l'){if(!S.lists.find(l=>l.id===e.list.id))S.lists.push(e.list);if(S.shx)delete S.shx[e.list.id];if(e.list.sh&&DB)subscribe(e.list);e.tasks.forEach(t=>{if(!S.tasks.find(x=>x.id===t.id))S.tasks.push(t)})}
 else if(e.k==='t'){if(!S.lists.find(l=>l.id===e.task.list))e.task.list=S.lists[0].id;if(!S.tasks.find(x=>x.id===e.task.id))S.tasks.push(e.task)}
 else{const t=S.tasks.find(x=>x.id===e.tid);if(t){if(e.k==='o')t.ex=(t.ex||[]).filter(x=>x!==e.od);else t.until=e.pu}}}
function renderTrash(){const T=(S.trash||[]).slice().reverse();const fd=ts=>new Date(ts).toLocaleDateString('pt-BR'),dm=s=>s.split('-').reverse().join('/');
 let h=`<div class="row" style="justify-content:space-between"><h2 style="margin:0">🗑 Lixeira (${T.length})</h2><button class="g" data-tv="1" style="font-size:12px;padding:4px 8px">${tv?'Fechar':'Abrir'}</button></div>`;
 if(tv){h+=T.length?T.map(e=>{const d=Math.max(0,Math.ceil((e.at+TD-Date.now())/864e5));const nm=e.k==='l'?'📁 '+esc(e.list.name)+' ('+e.tasks.length+' tarefa'+(e.tasks.length===1?'':'s')+')':e.k==='t'?'📝 '+esc(e.task.title):e.k==='o'?'↻ '+esc(e.title)+' — só o dia '+dm(e.od):'↻ '+esc(e.title)+' — a partir de '+dm(e.od);
  return `<div class="li" style="flex-wrap:wrap"><span style="min-width:60%">${nm}<small style="display:block;color:var(--mut)">Apagada em ${fd(e.at)} · some em ${d} dia${d===1?'':'s'}</small></span><div class="row" style="flex-basis:100%"><button class="g" style="font-size:12px;padding:4px 8px" data-tr="${e.id}">Restaurar</button><button class="g del" style="font-size:12px;padding:4px 8px" data-tp="${e.id}">Apagar permanentemente</button></div></div>`}).join(''):'<div style="color:var(--mut);margin-top:8px;font-size:13px">A lixeira está vazia.</div>';h+='<div style="color:var(--mut);font-size:12px;margin-top:8px">Itens ficam aqui por 30 dias e depois são apagados automaticamente.</div>'}
 $('trashc').innerHTML=h}
const DK=['lists','tasks','done','jus','jt','hidden','fav','trash','msg','gc','email','gsh','mx','rfired','ract','shb','shx'],LK=['id','name','c','g','sh'],TK=['id','title','list','date','time','rec','n','until','dl','dh','ug','desc','addr','ex','rm','rd'],EK=['k','id','at','list','tasks','task','tid','title','od','pu'];
const pick=(o,K)=>{const r={};K.forEach(k=>{if(o&&o[k]!==undefined)r[k]=o[k]});return r};
const isO=o=>o&&typeof o==='object'&&!Array.isArray(o);
const dat=p=>p.tipo==='lista'?{lists:[p.lista],tasks:p.tarefas||[],done:p.concluidas,jus:p.justificativas,jt:p.justificadasEm}:(p.dados||{});
function scan(p){const u=new Set();const chk=(o,K,pre)=>{if(isO(o))Object.keys(o).forEach(k=>{if(!K.includes(k))u.add(pre+k)})};const d=dat(p);
 if(p.tipo==='lista')chk(p,['app','versao','tipo','exportadoEm','lista','oculta','tarefas','concluidas','justificativas','justificadasEm'],'');else{chk(p,['app','versao','tipo','perfil','exportadoEm','dados'],'');chk(d,DK,'')}
 (d.lists||[]).forEach(l=>chk(l,LK,'lista.'));(d.tasks||[]).forEach(t=>chk(t,TK,'tarefa.'));
 (d.trash||[]).forEach(e=>{chk(e,EK,'lixeira.');if(e.list)chk(e.list,LK,'lista.');(e.tasks||[]).forEach(t=>chk(t,TK,'tarefa.'));if(e.task)chk(e.task,TK,'tarefa.')});return [...u]}
function applyImport(p){const d=dat(p);let nl=0,nt=0;
 (d.lists||[]).forEach(l=>{l=pick(l,LK);if(!l.id||!l.name)return;const i=S.lists.findIndex(x=>x.id===l.id);if(i>=0)S.lists[i]=l;else S.lists.push(l);nl++});
 (d.tasks||[]).forEach(t=>{t=pick(t,TK);if(!t.id||!t.title||!t.date)return;if(!S.lists.find(x=>x.id===t.list))t.list=S.lists[0].id;const i=S.tasks.findIndex(x=>x.id===t.id);if(i>=0)S.tasks[i]=t;else S.tasks.push(t);nt++});
 if(isO(d.done))Object.assign(S.done,d.done);if(isO(d.jus))Object.assign(S.jus,d.jus);if(isO(d.jt))Object.assign(S.jt,d.jt);
 if(p.tipo==='lista'){if(p.oculta!==undefined&&p.lista)S.hidden[p.lista.id]=!!p.oculta}
 else{if(isO(d.hidden))Object.assign(S.hidden,d.hidden);if(isO(d.gc))Object.assign(S.gc=S.gc||{},d.gc);if(isO(d.gsh))Object.assign(S.gsh=S.gsh||{},d.gsh);if(isO(d.mx))Object.assign(S.mx=S.mx||{},d.mx);if(isO(d.rfired))Object.assign(S.rfired=S.rfired||{},d.rfired);(d.fav||[]).forEach(a=>{if(!S.fav.includes(a))S.fav.push(a)});if(d.msg)S.msg=d.msg;if(d.email&&!S.email)S.email=d.email;
  (d.trash||[]).forEach(e=>{if(!isO(e)||(S.trash||[]).find(x=>x.id===e.id))return;e=pick(e,EK);if(e.list)e.list=pick(e.list,LK);if(e.tasks)e.tasks=e.tasks.map(t=>pick(t,TK));if(e.task)e.task=pick(e.task,TK);(S.trash=S.trash||[]).push(e)})}
 save();return{nl,nt}}
const impMsg=(r,u)=>`Importado: ${r.nl} lista(s) e ${r.nt} tarefa(s), com concluídas, justificativas e demais dados.`+(u&&u.length?` Ignorado (não suportado): ${u.join(', ')}.`:'');
try{const pk0='lt-pimp:'+CUR,pt0=CUR&&localStorage.getItem(pk0);if(pt0){localStorage.removeItem(pk0);setTimeout(()=>{bo=true;startImport(pt0);if(!bmsg&&!pend)bmsg='Backup do Google Drive aplicado a este perfil.';render()},0)}}catch(e){}
function startImport(text){let p;try{p=extractBackup(text)||JSON.parse(text)}catch(e){bmsg='Arquivo inválido: não foi possível ler o conteúdo.';return}
 if(!isO(p)||p.app!=='lista-tarefas'||(p.tipo==='lista'?!isO(p.lista):!isO(p.dados))){bmsg='Este arquivo não parece ser uma exportação deste aplicativo.';return}
 const u=scan(p);if(u.length){pend={p,u};bmsg='';return}bmsg=impMsg(applyImport(p))}
async function doExport(obj,name){bexp='';bmsg='';const txt=JSON.stringify(obj,null,1);
 try{const c=window.APP&&window.APP.use?await window.APP.use('downloads'):null;if(!c){bexp=txt;bmsg='Download indisponível aqui: copie o conteúdo abaixo e salve num arquivo .json.'}else{await c.save({filename:name,data:txt});bmsg='Arquivo gerado: '+name}}
 catch(e){if(e&&e.code==='declined')bmsg='Exportação cancelada.';else{bexp=txt;bmsg='Não foi possível baixar o arquivo: copie o conteúdo abaixo e salve num arquivo .json.'}}
 render()}
const mdq=s=>String(s==null?'':s).replace(/\r?\n/g,' ').trim();
function mdBackup(){const d=new Date(),pr=PF.find(x=>x.id===CUR),L=S.lists||[],T=S.tasks||[];
 const urg={};const out=[];const P=s=>out.push(s);
 P('# Backup — Minhas Tarefas');P('');P('- Perfil: '+mdq(pr&&pr.name||''));P('- Exportado em: '+d.toLocaleString('pt-BR'));P('- Listas: '+L.length+' · Tarefas: '+T.length);P('');
 const groups=[];L.forEach(l=>{const g=l.g||'';if(!groups.includes(g))groups.push(g)});
 P('## Grupos e listas');P('');
 const dn=id=>Object.keys(S.done||{}).filter(k=>k.indexOf(id)>=0),dd=(o,id)=>Object.keys(o||{}).filter(k=>k.indexOf(id)>=0);
 groups.forEach(g=>{P('### Grupo: '+(g?mdq(g):'(sem grupo)')+(g&&S.gsh&&S.gsh[g]?' · compartilhado (código '+mdq(S.gsh[g].c)+')':'')+(g&&S.gc&&S.gc[g]?' · cor '+mdq(S.gc[g]):''));P('');
  L.filter(l=>(l.g||'')===g).forEach(l=>{P('#### Lista: '+mdq(l.name));
   P('- Cor: '+mdq(l.c||'padrão')+' · '+(S.hidden&&S.hidden[l.id]?'oculta':'visível')+(l.sh?' · compartilhada (código '+mdq(l.id)+')':'')+' · id: '+mdq(l.id));P('');
   const ts=T.filter(t=>t.list===l.id).sort((a,b)=>(a.date||'').localeCompare(b.date||'')||(a.time||'').localeCompare(b.time||''));
   if(!ts.length)P('_(sem tarefas)_');
   ts.forEach(t=>{const dk=dd(S.done,t.id),jk=dd(S.jus,t.id);
    P('- ['+(dk.length&&!t.rec?'x':' ')+'] **'+mdq(t.title)+'** — '+mdq(t.date)+(t.time?' '+mdq(t.time):''));
    const A=(k,v)=>{if(v!==undefined&&v!==null&&v!==''&&!(Array.isArray(v)&&!v.length))P('  - '+k+': '+(typeof v==='object'?JSON.stringify(v):mdq(v)))};
    A('Recorrência',t.rec?mdq(t.rec)+(t.n?' (a cada '+mdq(t.n)+')':'')+(t.until?' até '+mdq(t.until):''):'');A('Prazo',t.dl?mdq(t.dl)+(t.dh?' '+mdq(t.dh):''):'');A('Urgência',t.ug);A('Descrição',t.desc);A('Local',t.addr);A('Exceções (dias apagados)',t.ex);A('Lembretes da tarefa',t.rm);A('Lembretes do prazo',t.rd);
    dk.forEach(k=>A('Concluída ('+k.replace(t.id,'').replace(/^[:|_-]+/,'')+')',S.done[k]===true?'sim':new Date(+S.done[k]||S.done[k]).toString().indexOf('Invalid')<0&&!isNaN(+S.done[k])?ft(+S.done[k]):S.done[k]));
    jk.forEach(k=>A('Justificada',(S.jt&&S.jt[k]?ft(+S.jt[k]):'sim')+' — '+mdq(S.jus[k]===true?'':S.jus[k])));
    A('id',t.id)});P('')})});
 P('## Outras informações');P('');
 P('- Frase do Dia: '+mdq(S.msg||'—'));P('- E-mails do resumo: '+mdq(S.email&&(S.email.to||S.email)||'—'));
 P('- Locais favoritos: '+((S.fav||[]).map(mdq).join('; ')||'—'));
 P('- Itens na lixeira: '+((S.trash||[]).length));
 (S.trash||[]).forEach(e=>P('  - '+(e.k==='l'?'Lista: '+mdq(e.list&&e.list.name):'Tarefa: '+mdq(e.task&&e.task.title||e.title))+(e.at?' (apagado em '+ft(+e.at)+')':'')));
 P('');P('## Dados completos para restauração');P('');P('> Não edite o bloco abaixo: ele é usado para restaurar este backup no app.');P('');
 P('```json');P(JSON.stringify({app:'lista-tarefas',versao:1,tipo:'completo',perfil:pr&&pr.name||'',exportadoEm:d.toISOString(),dados:S},null,1));P('```');
 return out.join('\n')}
function extractBackup(t){t=String(t||'').trim();if(!t)return null;try{if(t[0]==='{')return JSON.parse(t)}catch(e){return null}
 const m=t.match(/```json\s*([\s\S]*?)```\s*$/);if(!m)return null;try{return JSON.parse(m[1])}catch(e){return null}}
const GDS='Google Drive',GDK=()=>'lt-gd:'+CUR;let GD=null;try{GD=JSON.parse(localStorage.getItem(GDK())||'null')}catch(e){}
let gdMsg='',gdBusy=false,gdQ='',gdFolders=null,gdFiles=null;
const GDOK={folder:GD&&GD.id||null,files:new Set()};
const gdSet=v=>{GD=v;GDOK.folder=v?v.id:null;GDOK.files=new Set();try{if(v)localStorage.setItem(GDK(),JSON.stringify(v));else localStorage.removeItem(GDK())}catch(e){}};
function gdNorm(r){let p=r&&r.payload!==undefined?r.payload:r;if(typeof p==='string'){try{p=JSON.parse(p)}catch(e){}}
 if(p&&Array.isArray(p.content)){const t=p.content.map(c=>c&&c.text||'').join('');try{p=JSON.parse(t)}catch(e){p={text:t}}}return p}
const BKRE=/^tarefas-backup-.*\.(md|json)$/;
const FOLDERQ="mimeType = 'application/vnd.google-apps.folder' and trashed = false";
function gdGuard(tool,i){i=i||{};
 if(tool==='search_files'){const q=String(i.query||'');if(i.excludeContentSnippets!==true)throw new Error('blocked');
  if(q.indexOf(FOLDERQ)===0)return;
  if(GDOK.folder&&q.indexOf("parentId = '"+GDOK.folder+"' and ")===0)return;throw new Error('blocked')}
 if(tool==='create_file'){if(i.mimeType==='application/vnd.google-apps.folder'&&!i.parentId&&i.title&&!i.textContent)return;
  if(GDOK.folder&&i.parentId===GDOK.folder&&BKRE.test(String(i.title||'')))return;throw new Error('blocked')}
 if(tool==='download_file_content'){if(GDOK.files.has(i.fileId))return;throw new Error('blocked')}
 throw new Error('blocked')}
async function gdCall(tool,input){gdGuard(tool,input);const m=await window.APP.use('mcp');if(!m)throw new Error('mcp');return gdNorm(await m.callTool(GDS,tool,input))}
const gdList=p=>{const a=Array.isArray(p)?p:p&&(p.files||p.items)||[];return a.map(f=>({id:f.id||f.fileId,name:f.title||f.name||'(sem nome)',t:f.modifiedTime||f.modifiedDate||''})).filter(f=>f.id)};
const gdErr=e=>{const c=e&&(e.code||e.message)||'';return /declin|denied|consent/i.test(c)?'Permissão do Google Drive não concedida.':/not_connected|mcp/i.test(c)?'Não foi possível conectar ao Google Drive. Verifique a internet ou conecte em ⚙ Aplicativo.':'Não foi possível falar com o Google Drive agora.'};
const gdQs=s=>String(s).replace(/\\/g,'\\\\').replace(/'/g,"\\'");
async function gdRun(fn){if(gdBusy)return;gdBusy=true;gdMsg='';render();try{await fn()}catch(e){gdMsg=gdErr(e)}gdBusy=false;render()}
const gdSearchFolders=()=>gdRun(async()=>{const q=(gdQ||'').trim();const r=await gdCall('search_files',{query:FOLDERQ+(q?" and title contains '"+gdQs(q)+"'":''),orderBy:'modifiedTime desc',pageSize:10,excludeContentSnippets:true});gdFolders=gdList(r);gdMsg=gdFolders.length?'Escolha a pasta:':'Nenhuma pasta encontrada.'});
const gdNewFolder=()=>gdRun(async()=>{const n=(gdQ||'').trim()||'Minhas Tarefas - Backup';const r=await gdCall('create_file',{title:n,mimeType:'application/vnd.google-apps.folder'});const id=r&&(r.id||r.fileId);if(!id)throw new Error('x');gdSet({id,name:n});gdFolders=null;gdMsg='Pasta criada e selecionada.'});
const gdBackup=()=>gdRun(async()=>{if(!GD)return;const pr=PF.find(x=>x.id===CUR),nm=((pr&&pr.name)||'perfil').replace(/[^\w\-]+/g,'_').slice(0,30),d=new Date(),z=n=>String(n).padStart(2,'0');
 const title=`tarefas-backup-${nm}-${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}.md`;
 await gdCall('create_file',{title,parentId:GD.id,textContent:mdBackup(),contentMimeType:'text/markdown',disableConversionToGoogleType:true});gdMsg='Backup salvo na pasta "'+GD.name+'": '+title});
const gdListBk=()=>gdRun(async()=>{if(!GD)return;const r=await gdCall('search_files',{query:"parentId = '"+gdQs(GD.id)+"' and title contains 'tarefas-backup' and trashed = false",orderBy:'modifiedTime desc',pageSize:10,excludeContentSnippets:true});gdFiles=gdList(r).filter(f=>BKRE.test(f.name));GDOK.files=new Set(gdFiles.map(f=>f.id));gdMsg=gdFiles.length?'Escolha o backup para restaurar:':'Nenhum backup nessa pasta.'});
const gdRestore=i=>gdRun(async()=>{const f=gdFiles&&gdFiles[i];if(!f)return;const r=await gdCall('download_file_content',{fileId:f.id});let t=null;
 const b=r&&(r.base64Content||r.content||r.data||r.contentBase64);
 if(typeof b==='string'){try{const bin=atob(b.replace(/\s/g,''));t=new TextDecoder().decode(Uint8Array.from(bin,c=>c.charCodeAt(0)))}catch(e){t=b}}else if(r&&typeof r.text==='string')t=r.text;
 if(!t)throw new Error('x');bexp='';pend=null;bmsg='';startImport(t);gdMsg=bmsg||'Backup restaurado.';bmsg='';gdFiles=null});
function renderDrive(){const L=(a,k)=>a.map((f,i)=>`<button class="g" data-${k}="${i}" style="text-align:left;font-size:13px">${esc(f.name)}${f.t&&k==='gdr'?' · '+esc(ft(f.t)):''}</button>`).join('');
 let h=`<div style="border-top:1px solid var(--line);padding-top:10px;display:grid;gap:8px"><b style="font-size:14px">☁ Backup no Google Drive</b><div style="font-size:12px;color:var(--mut)">Por segurança, o app só enxerga as pastas e arquivos que ele mesmo criou no seu Drive.</div>`;
 if(GD){h+=`<div style="font-size:13px">Pasta: <b>${esc(GD.name)}</b></div><div class="row"><button data-gdb="1"${gdBusy?' disabled':''}>Fazer backup agora</button><button class="g" data-gdl="1"${gdBusy?' disabled':''}>Restaurar backup</button><button class="g" data-gdx="1">Trocar pasta</button></div>`;
  if(gdFiles&&gdFiles.length)h+=`<div style="display:grid;gap:6px">${L(gdFiles,'gdr')}</div>`}
 if(!GD||gdPick){h+=`<input id="gdq" placeholder="Nome da pasta (para buscar ou criar)" value="${esc(gdQ)}" style="width:100%;min-width:0"><div class="row"><button data-gdf="1"${gdBusy?' disabled':''}>Buscar pasta</button><button class="g" data-gdn="1"${gdBusy?' disabled':''}>Criar nova pasta</button></div>`;
  if(gdFolders&&gdFolders.length)h+=`<div style="display:grid;gap:6px">${L(gdFolders,'gds')}</div>`}
 if(gdBusy)h+='<div style="font-size:13px;color:var(--mut)">Aguarde…</div>';
 if(gdMsg)h+=`<div style="font-size:13px">${esc(gdMsg)}</div>`;
 return h+'</div>'}
let gdPick=false;
function renderBackup(){let h=`<div class="row" style="justify-content:space-between"><h2 style="margin:0">💾 Exportar e importar</h2><button class="g" data-bo="1" style="font-size:12px;padding:4px 8px">${bo?'Fechar':'Abrir'}</button></div>`;
 if(bo){h+=`<div style="margin-top:10px;display:grid;gap:8px"><button data-bx="1">Exportar tudo (backup)</button><div style="display:grid;gap:8px"><select id="bls" style="width:100%;min-width:0">${S.lists.map(l=>`<option value="${l.id}">${esc(l.name)}</option>`).join('')}</select><button data-bl="1">Exportar lista</button></div><label class="lb">Importar de um arquivo<input type="file" id="imf" accept=".json,.md,application/json,text/markdown,text/plain"></label><textarea id="imt" rows="3" placeholder="ou cole aqui o conteúdo exportado (.json ou .md)" style="width:100%;resize:vertical"></textarea><button class="g" data-bi="1">Importar texto colado</button>`;
  if(pend)h+=`<div style="border:1px solid #f5a623;border-radius:8px;padding:10px;font-size:13px">⚠ Este arquivo tem informações que esta versão não suporta: <b>${pend.u.map(esc).join(', ')}</b>.<br>Deseja importar apenas as informações suportadas (listas, tarefas, concluídas, justificativas e demais dados conhecidos)?<div class="row" style="margin-top:8px"><button data-by="1">Importar informações suportadas</button><button class="g" data-bn="1">Cancelar</button></div></div>`;
  h+=renderDrive();
  if(bexp)h+=`<textarea readonly rows="5" style="width:100%">${esc(bexp)}</textarea>`;
  if(bmsg)h+=`<div style="font-size:13px">${esc(bmsg)}</div>`;
  h+='</div>'}
 $('bkc').innerHTML=h}
const ft=ts=>{const d=new Date(ts);return d.toLocaleDateString('pt-BR')+' às '+d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})};
function renderSearch(){const n=$('sn').value.trim().toLowerCase(),dd=$('sd').value,el=$('sres');if(!n&&!dd){el.innerHTML='';return}
 const r=[];S.tasks.forEach(t=>{if(n&&!(t.title||'').toLowerCase().includes(n))return;if(dd){if(!occ(t,dd))return;r.push({t,d:dd})}else r.push({t,d:t.date})});
 r.sort((a,b)=>a.d.localeCompare(b.d)||(a.t.time||'').localeCompare(b.t.time||''));
 el.innerHTML=`<div style="color:var(--mut);font-size:13px;margin:10px 0 6px">${r.length} resultado(s)${!dd?' · data de início de cada tarefa':''}</div>`+r.slice(0,50).map(({t,d})=>{const k=t.id+'|'+d,f=S.done[k],j=S.jus[k],L=S.lists.find(l=>l.id===t.list);
  const st=f?'<span style="color:var(--ok)">✓ Concluída'+(f>1?' em '+ft(f):'')+'</span>':j?'<span style="color:#f5a623">Justificada'+(S.jt[k]?' em '+ft(S.jt[k]):'')+'</span>':(d<todayS?'<span style="color:#ef4444">Não concluída</span>':'Pendente');
  return `<div class="tk" data-go="${d}" style="cursor:pointer;border-left:5px solid ${L?col(L):'#4f8cff'}"><div class="n">${esc(t.title)}<span class="tag">${esc(L?L.name:'')} · ${d.split('-').reverse().join('/')}${t.time?' · '+t.time:''}${t.rec!=='none'?' · 🔁':''}</span><span class="tag">${st}</span></div></div>`}).join('')+(r.length>50?'<div style="color:var(--mut);font-size:12px">Mostrando os 50 primeiros resultados.</div>':'')}
function resumo(){const sv=fl;fl=[];const ts=forDay(sel).filter(t=>!S.mx[t.list]),late=(sel===todayS?carry():[]).filter(t=>!S.mx[t.list]);fl=sv;const dm=s=>s.split('-').reverse().join('/');
 const ln=(t,d)=>{const k=t.id+'|'+d;return ' '+(S.done[k]?'✓':S.jus[k]?'⚠':'☐')+' '+(t.time?t.time+' — ':'')+t.title+(t.ug?' ['+t.ug+']':'')+(t.dl?' (prazo '+dm(t.dl)+(t.dh?' '+t.dh:'')+')':'')+(t.addr?' 📍 '+t.addr:'')+(S.jus[k]?' — justificativa: '+S.jus[k]:'')};
 const out=[];S.lists.forEach(l=>{const a=ts.filter(t=>t.list===l.id);if(a.length){out.push('','📁 '+l.name);a.forEach(t=>out.push(ln(t,sel)))}});
 if(late.length){out.push('','⚠ ATRASADAS');late.forEach(t=>out.push(ln(t,t._od)+' (era do dia '+dm(t._od)+')'))}
 const dn=ts.filter(t=>S.done[t.id+'|'+sel]).length;
 const head=par(sel).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
 const body=head+'\n'+(ts.length?dn+' de '+ts.length+' tarefas concluídas':'Nenhuma tarefa neste dia')+(out.length?'\n'+out.join('\n'):'');
 return{subject:'Tarefas de '+dm(sel),body}}
function sendMail(){const to=(S.email||'').split(/[,;\s]+/).filter(x=>/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)).join(',');if(!to){mmsg='Digite ao menos um e-mail válido antes de enviar.';render();return}
 const r=resumo();let b=r.body;const mk=x=>'mailto:'+to+'?subject='+encodeURIComponent(r.subject)+'&body='+encodeURIComponent(x);while(mk(b).length>1900)b=b.slice(0,b.length-60)+'\n…';
 const a=document.createElement('a');a.href=mk(b);a.target='_blank';a.rel='noopener';document.body.appendChild(a);a.click();a.remove();
 mmsg='Abrindo seu aplicativo de e-mail… Se não abrir, copie o texto da prévia abaixo.';render()}
function renderMail(){let h=`<div class="row" style="justify-content:space-between"><h2 style="margin:0">✉ Resumo por e-mail</h2><button class="g" data-mo="1" style="font-size:12px;padding:4px 8px">${mo?'Fechar':'Abrir'}</button></div>`;
 if(mo){const r=resumo();h+=`<div style="margin-top:10px;display:grid;gap:8px"><label class="lb">E-mails (separe por vírgula; ficam salvos)<input id="mem" type="text" placeholder="voce@exemplo.com, outro@exemplo.com" value="${esc(S.email||'')}"></label><div style="font-size:13px">Listas e grupos no resumo:</div><div style="display:grid;gap:4px">${mailSel()}</div><div style="color:var(--mut);font-size:12px">Prévia · assunto: ${esc(r.subject)} · dia selecionado no calendário</div><textarea readonly rows="7" style="width:100%">${esc(r.body)}</textarea><button data-ms2="1">Enviar resumo por e-mail</button>${mmsg?`<div style="font-size:13px">${esc(mmsg)}</div>`:''}</div>`}
 $('mlc').innerHTML=h}
let DB=null,cid=Math.random().toString(36).slice(2),pt=null,shv={},subs={},applying=false,shmsg='',gp=null;
const hasLegacy=()=>{try{return !!localStorage.getItem('lista-tarefas-v1')}catch(e){return false}};
function pickProfile(id){try{sessionStorage.setItem('lt-cur',id)}catch(e){}setTimeout(()=>location.reload(),80)}
let pwFor=null,pwErr='',npErr='',pwm=false,pwmsg='';
const PUT=PK+':ut',PDK=PK+':del';let PDEL=[];try{PDEL=JSON.parse(localStorage.getItem(PDK)||'[]')}catch(e){}
const pdSave=()=>{try{localStorage.setItem(PDK,JSON.stringify(PDEL))}catch(e){}};
function wipeLocal(id){try{localStorage.removeItem('lista-tarefas-v1:'+id);localStorage.removeItem('lista-tarefas-v1:'+id+':ut')}catch(e){}}
async function wipeCloud(id){if(!DB||!UID)return;const kill=async k=>{const r=DB.doc(ckey(k));try{if(typeof r.delete==='function')await r.delete();else await r.set({s:''})}catch(e){try{await r.set({s:''})}catch(x){}}};
 let n=0;try{const m=await DB.doc(ckey('p_'+id+'_m')).get();if(m.exists)n=m.data().n||0}catch(e){}
 for(let i=0;i<n;i++)await kill('p_'+id+'_'+i);await kill('p_'+id+'_m')}
const pfSave=()=>{try{localStorage.setItem(PK,JSON.stringify(PF));localStorage.setItem(PUT,String(Date.now()))}catch(e){}};
const toHex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const newSalt=()=>toHex(crypto.getRandomValues(new Uint8Array(16)));
async function hashPw(pw,salt){const enc=new TextEncoder();const k=await crypto.subtle.importKey('raw',enc.encode(pw),'PBKDF2',false,['deriveBits']);return toHex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:150000,hash:'SHA-256'},k,256))}
async function checkPw(p,pw){try{return (await hashPw(pw,p.s))===p.h}catch(e){return false}}
async function syncIdx(){if(!DB||!UID)return;try{await DB.doc(ckey('idx')).set(JSON.parse(JSON.stringify({profiles:PF.map(p=>({id:p.id,name:p.name,s:p.s||null,h:p.h||null,a:p.av||null})),upd:Date.now(),del:PDEL.slice(-200)})))}catch(e){}}
const AVM='<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="#1b2f5e"/><circle cx="50" cy="39" r="17" fill="#aebfe3"/><path d="M15 100c0-22 15-34 35-34s35 12 35 34z" fill="#aebfe3"/></svg>';
const AVF='<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="#1b2f5e"/><path d="M29 46c0-19 8-31 21-31s21 12 21 31c0 10 3 18 7 24H22c4-6 7-14 7-24z" fill="#7f95c4"/><circle cx="50" cy="41" r="15" fill="#aebfe3"/><path d="M15 100c0-22 15-34 35-34s35 12 35 34z" fill="#aebfe3"/></svg>';
const SVGI=(w,d,sw)=>`<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="${sw||2}" stroke-linecap="round" stroke-linejoin="round" style="display:block">${d}</svg>`;
const PLUSI=SVGI(36,'<path d="M12 5v14M5 12h14"/>'),PENI=SVGI(15,'<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>'),CAMI=SVGI(26,'<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>');
const LOCKI='<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-1px"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const isPh=v=>typeof v==='string'&&/^data:image\//.test(v);
const avHtml=v=>isPh(v)?`<img src="${v.replace(/"/g,'')}" alt="">`:v==='f'?AVF:AVM;
let npOpen=false,npAv='m',npName='',npPw='',edMode=false,edId=null,edAv='m',edName='',edPw='',edErr='',delAsk=false,pwMode='enter';
const capForm=()=>{if($('pn'))npName=$('pn').value;if($('pw1'))npPw=$('pw1').value;if($('en'))edName=$('en').value;if($('ep'))edPw=$('ep').value};
function readPhoto(file,cb){const fr=new FileReader();fr.onload=()=>{const img=new Image();img.onload=()=>{try{const s=Math.min(img.width,img.height),c=document.createElement('canvas');c.width=c.height=144;c.getContext('2d').drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,144,144);cb(c.toDataURL('image/jpeg',0.82))}catch(e){cb(null)}};img.onerror=()=>cb(null);img.src=fr.result};fr.onerror=()=>cb(null);fr.readAsDataURL(file)}
async function createProfile(){capForm();const n=(npName||'').trim();if(!n){npErr='Digite um nome.';showPicker();return}const pw=npPw||'';
 if(pw&&pw.length<4){npErr='A senha precisa ter ao menos 4 caracteres.';showPicker();return}
 const id='p'+Date.now();const o={id,name:n,av:npAv||'m'};
 if(pw){try{o.s=newSalt();o.h=await hashPw(pw,o.s)}catch(e){npErr='Não foi possível definir a senha neste navegador.';showPicker();return}}
 npErr='';PF.push(o);pfSave();
 try{if(PF.length===1){const lg=localStorage.getItem('lista-tarefas-v1');if(lg)localStorage.setItem('lista-tarefas-v1:'+id,lg)}}catch(e){}
 await syncIdx();pickProfile(id)}
function openEd(p){delAsk=false;edPw='';edErr='';edId=p.id;edAv=p.av||'m';edName=p.name;pwFor=null;npOpen=false;showPicker();setTimeout(()=>{const i=$('en');if(i)i.focus()},0)}
async function saveEdit(){capForm();const p=PF.find(x=>x.id===edId);if(!p)return;const n=(edName||'').trim();if(!n){edErr='Digite um nome.';showPicker();return}
 if(edPw){if(edPw.length<4){edErr='A senha precisa ter ao menos 4 caracteres.';showPicker();return}
  try{const s=newSalt();p.h=await hashPw(edPw,s);p.s=s}catch(e){edErr='Não foi possível definir a senha neste navegador.';showPicker();return}}
 p.name=n;p.av=edAv||'m';pfSave();edId=null;edPw='';edErr='';showPicker();await syncIdx()}
async function delProfile(){const id=edId;if(!id)return;PF=PF.filter(x=>x.id!==id);if(!PDEL.includes(id))PDEL.push(id);pdSave();pfSave();wipeLocal(id);edId=null;delAsk=false;pwFor=null;
 if(!PF.length)edMode=false;showPicker();await wipeCloud(id);await syncIdx()}
async function rmEditPw(){const p=PF.find(x=>x.id===edId);if(!p)return;capForm();delete p.s;delete p.h;edPw='';pfSave();showPicker();await syncIdx()}
async function unlock(){const p=PF.find(x=>x.id===pwFor);if(!p)return;const v=($('pwi')||{}).value||'';
 if(await checkPw(p,v)){pwErr='';if(pwMode==='edit'){pwFor=null;openEd(p)}else pickProfile(p.id)}
 else{await new Promise(r=>setTimeout(r,700));pwErr='Senha incorreta.';showPicker();const i=$('pwi');if(i)i.focus()}}
const avPk=(k,cur)=>`<div class="avs">${[['m','Masculino',AVM],['f','Feminino',AVF]].map(a=>`<div class="avo"><button type="button" class="pc sm${cur===a[0]?' sel':''}" data-av="${k}:${a[0]}" title="${a[1]}">${a[2]}</button><span>${a[1]}</span></div>`).join('')}<div class="avo"><label class="pc sm${isPh(cur)?' sel':''}" title="Foto do aparelho">${isPh(cur)?avHtml(cur):CAMI}<input type="file" id="avf-${k}" accept="image/*" hidden></label><span>Foto</span></div></div>`;
let pdr=null;
const pdrRun=async fn=>{if(!pdr||pdr.busy)return;pdr.busy=true;pdr.msg='';showPicker();try{await fn()}catch(e){pdr.msg=gdErr(e)}if(pdr)pdr.busy=false;showPicker()};
const pdrSearch=()=>pdrRun(async()=>{capForm();const q=(pdr.q||'').trim();const r=await gdCall('search_files',{query:FOLDERQ+(q?" and title contains '"+gdQs(q)+"'":''),orderBy:'modifiedTime desc',pageSize:10,excludeContentSnippets:true});pdr.folders=gdList(r);pdr.files=null;pdr.msg=pdr.folders.length?'Escolha a pasta onde estão os backups:':'Nenhuma pasta encontrada.'});
const pdrFolder=i=>pdrRun(async()=>{const f=pdr.folders&&pdr.folders[i];if(!f)return;GDOK.folder=f.id;GDOK.files=new Set();pdr.fname=f.name;
 const r=await gdCall('search_files',{query:"parentId = '"+gdQs(f.id)+"' and title contains 'tarefas-backup' and trashed = false",orderBy:'modifiedTime desc',pageSize:10,excludeContentSnippets:true});
 pdr.files=gdList(r).filter(x=>BKRE.test(x.name));GDOK.files=new Set(pdr.files.map(x=>x.id));pdr.folders=null;pdr.msg=pdr.files.length?'Escolha o backup:':'Nenhum backup nessa pasta.'});
const pdrPick=i=>pdrRun(async()=>{const f=pdr.files&&pdr.files[i];if(!f)return;const r=await gdCall('download_file_content',{fileId:f.id});
 const b=r&&(r.base64Content||r.content||r.data||r.contentBase64);let t=null;
 if(typeof b==='string'){try{t=new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\s/g,'')),c=>c.charCodeAt(0)))}catch(e){t=b}}else if(r&&typeof r.text==='string')t=r.text;
 const o=extractBackup(t);if(!o||o.app!=='lista-tarefas'||!o.dados||typeof o.dados!=='object'){pdr.msg='Este arquivo não parece ser um backup deste aplicativo.';return}
 if(pdr.mode==='edit'){try{localStorage.setItem('lt-pimp:'+pdr.id,JSON.stringify(o))}catch(e){pdr.msg='Não foi possível guardar o backup neste navegador.';return}pdr=null;edId=null;edErr='';npOpen=false;pwFor=null;pdrDone='Backup pronto: ele será aplicado quando você abrir esse perfil.';return}
 capForm();const n=((npName||'').trim()||String(o.perfil||'').trim()||'Perfil restaurado').slice(0,30);const id='p'+Date.now();
 try{localStorage.setItem('lt-pimp:'+id,JSON.stringify(o))}catch(e){pdr.msg='Não foi possível guardar o backup neste navegador.';return}
 PF.push({id,name:n,av:npAv||'m'});pfSave();await syncIdx();pickProfile(id)});
let pdrDone='';
function pdrPanel(){if(!pdr)return '';const L=(a,k)=>a.map((f,i)=>`<button class="g" data-${k}="${i}" style="text-align:left;font-size:13px">${esc(f.name)}${f.t&&k==='pdb'?' · '+esc(ft(f.t)):''}</button>`).join('');
 return `<div class="card" id="pdrcard"><h2>Restaurar de um backup do Drive</h2><div style="display:grid;gap:8px"><div style="font-size:12px;color:var(--mut)">O app só lê arquivos <b>tarefas-backup-…</b> da pasta que você escolher.</div><input id="pdq" placeholder="Nome da pasta (opcional)" value="${esc(pdr.q||'')}" style="width:100%;min-width:0"><div class="row"><button data-pdsr="1"${pdr.busy?' disabled':''}>Buscar pasta</button><button class="g" data-pdx="1">Fechar</button></div>${pdr.folders&&pdr.folders.length?`<div style="display:grid;gap:6px">${L(pdr.folders,'pdf')}</div>`:''}${pdr.files&&pdr.files.length?`<div style="display:grid;gap:6px">${L(pdr.files,'pdb')}</div>`:''}${pdr.busy?'<div style="font-size:13px;color:var(--mut)">Aguarde…</div>':''}${pdr.msg?`<div style="font-size:13px">${esc(pdr.msg)}</div>`:''}</div></div>`}
function showPicker(){const el=$('pf');capForm();el.style.display='block';const N=PF.length;
 const item=p=>`<div class="pi"><div class="pcw"><button class="pc${edMode?' ed':''}" data-pp="${p.id}" title="${esc(p.name)}">${avHtml(p.av)}</button>${edMode?`<button type="button" class="bdg" data-pen="${p.id}" title="Editar perfil" aria-label="Editar ${esc(p.name)}">${PENI}</button>`:''}</div><div class="pnm">${p.h?LOCKI+' ':''}${esc(p.name)}</div></div>`;
 const ps=N===0?'grid-column:1/-1':'';
 const grid=`<div class="pgrid">${PF.map(item).join('')}<div class="pi" id="pnew" style="${ps}"><div class="pcw"><button class="pc pplus" data-pa="1" title="Novo perfil" aria-label="Novo perfil">${PLUSI}</button></div></div></div>`;
 const editBtn=N?`<div style="text-align:center;margin:4px 0 16px"><button class="g" id="pedit" data-pe="1" style="color:#fff">${edMode?'Concluir':'Editar perfis'}</button></div>`:'';
 const pl=PF.find(x=>x.id===pwFor);const pdn=pdrDone?`<div class="card" style="font-size:13px">${esc(pdrDone)}</div>`:'';
 const pwCard=pl?`<div class="card"><div style="font-size:13px;margin-bottom:6px">Senha de ${esc(pl.name)}</div><div class="row" style="flex-wrap:nowrap"><input id="pwi" type="password" autocomplete="current-password" placeholder="Senha" maxlength="64" style="flex:1;min-width:0"><button data-pu="1">${pwMode==='edit'?'Continuar':'Entrar'}</button><button class="g" data-pq="1">Cancelar</button></div>${pwErr?`<div style="color:#ef4444;font-size:13px;margin-top:6px">${esc(pwErr)}</div>`:''}</div>`:'';
 const showNp=npOpen||N===0;
 const npCard=showNp?`<div class="card" id="npcard"><h2>Novo perfil</h2><div style="display:grid;gap:10px"><div class="lb">Foto de perfil${avPk('n',npAv)}</div><input id="pn" placeholder="Seu nome" maxlength="30" value="${esc(npName)}">${npErr?`<div style="color:#ef4444;font-size:13px">${esc(npErr)}</div>`:''}<div class="row"><button data-pc="1">Criar</button>${N?'<button class="g" data-pcx="1">Cancelar</button>':''}</div><div><button class="g" data-pdr="new" style="font-size:13px">Criar a partir de um backup do Drive</button></div>${!N&&hasLegacy()?'<div style="color:var(--mut);font-size:12px">Suas tarefas atuais serão mantidas no primeiro perfil que você criar.</div>':''}</div></div>`:'';
 const ep=PF.find(x=>x.id===edId);
 const edCard=ep?`<div class="card" id="edcard"><h2>Editar perfil</h2><div style="display:grid;gap:10px"><div class="lb">Foto de perfil${avPk('e',edAv)}</div><input id="en" placeholder="Nome" maxlength="30" value="${esc(edName)}"><div class="lb">Senha${ep.h?' (ativa)':''}<input id="ep" type="password" autocomplete="new-password" maxlength="64" placeholder="${ep.h?'Nova senha (vazio mantém a atual)':'Criar senha (opcional)'}" value="${esc(edPw)}" style="margin-top:4px"></div>${ep.h?'<div><button class="g" data-prm="1">Remover senha</button></div>':''}<div><button class="g" data-pdr="edit" style="font-size:13px">Restaurar backup do Drive neste perfil</button></div>${edErr?`<div style="color:#ef4444;font-size:13px">${esc(edErr)}</div>`:''}<div class="row"><button data-pes="1">Salvar</button><button class="g" data-pex="1">Cancelar</button></div>${delAsk?`<div id="delbox" style="border:1px solid #ef4444;border-radius:12px;padding:12px;display:grid;gap:10px"><div style="font-size:14px">Se você apagar este perfil, suas listas serão permanentemente apagadas.</div><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><button class="g" data-pdc="1" style="flex:0 0 auto;width:auto">Cancelar</button><button data-pdd="1" style="flex:0 0 auto;width:auto;white-space:nowrap;background:#ef4444;color:#fff;border-color:#ef4444">Apagar permanentemente</button></div></div>`:`<div><button class="g" data-pdl="1" style="color:#ef4444">Apagar perfil</button></div>`}</div></div>`:'';
 el.innerHTML=`<div style="padding:24px 16px 40px"><h1 class="ptitle">Escolha um perfil</h1>${grid}${editBtn}<div class="pcard">${pdn}${pwCard}${npCard}${edCard}${pdrPanel()}</div></div>`}
async function pwSave(){const p=PF.find(x=>x.id===CUR);if(!p)return;const n=$('pmn').value;
 if(p.h&&!(await checkPw(p,$('pmc').value))){pwmsg='Senha atual incorreta.';return renderProf(true)}
 if(!p.h&&$('pmn2')&&n!==$('pmn2').value){pwmsg='As senhas não conferem.';return renderProf(true)}
 if(n.length<4){pwmsg='Use ao menos 4 caracteres.';return renderProf(true)}
 try{p.s=newSalt();p.h=await hashPw(n,p.s)}catch(e){pwmsg='Não foi possível definir a senha neste navegador.';return renderProf(true)}
 pfSave();await syncIdx();pwmsg='Senha salva.';renderProf(true)}
async function pwRemove(){const p=PF.find(x=>x.id===CUR);if(!p||!p.h)return;
 if(!(await checkPw(p,$('pmc').value))){pwmsg='Senha atual incorreta.';return renderProf(true)}
 delete p.s;delete p.h;pfSave();await syncIdx();pwm=false;pwmsg='';renderProf(true)}
const pwPanel=p=>`<div class="pal" style="display:block;border:none;padding:4px 0 8px"><div style="display:grid;gap:6px">${p.h?'<input id="pmc" type="password" autocomplete="current-password" placeholder="Senha atual" maxlength="64"><input id="pmn" type="password" autocomplete="new-password" placeholder="Nova senha" maxlength="64"><div class="row"><button data-pms="1">Alterar senha</button><button class="g del" data-pmr="1">Remover senha</button></div>':'<input id="pmn" type="password" autocomplete="new-password" placeholder="Nova senha (mín. 4 caracteres)" maxlength="64"><input id="pmn2" type="password" autocomplete="new-password" placeholder="Repita a senha" maxlength="64"><button data-pms="1">Definir senha</button>'}${pwmsg?`<div style="font-size:12px;color:${/salva/.test(pwmsg)?'var(--ok)':'#ef4444'}">${esc(pwmsg)}</div>`:''}<div style="color:var(--mut);font-size:12px">A senha só é pedida ao escolher o perfil. Ela bloqueia o acesso pela tela, mas não criptografa os dados.</div></div></div>`;
function renderProf(force){const p=PF.find(x=>x.id===CUR);const el=$('pfl');
 if(!force&&pwm&&el.contains(document.activeElement)&&document.activeElement.tagName==='INPUT'){$('shm').textContent=shmsg;return}
 el.innerHTML=p?`<div class="row" style="justify-content:space-between;margin:6px 0"><span>👤 ${esc(p.name)}<small style="display:block;color:var(--mut)">${esc(cmsg)}</small></span><button class="g" data-pw="1" style="font-size:12px;padding:4px 8px">Trocar perfil</button></div><div style="margin-bottom:6px"><button class="g" data-pm="1" style="font-size:12px;padding:4px 8px">${p.h?'🔒 Senha':'🔓 Definir senha'}</button></div>${pwm?pwPanel(p):''}`:'';$('shm').textContent=shmsg}
function schedPush(){if(applying||!DB||!S.lists.some(l=>l.sh))return;clearTimeout(pt);pt=setTimeout(pushAll,700)}
/* Listas compartilhadas: mesclagem em 3 vias (base = última versão sincronizada, guardada em S.shb).
   Antes, cada aparelho enviava a SUA cópia inteira da lista (até ao disparar um lembrete) e cada
   leitura substituía a lista local inteira, o que apagava tarefas criadas por outra pessoa/aparelho. */
const SK=['done','jus','jt'],shLock={};
const shB=id=>(S.shb||{})[id]||null;
const shxSet=(id,on)=>{S.shx=S.shx||{};if(on)S.shx[id]=1;else delete S.shx[id]};
const shxHas=id=>!!(S.shx&&S.shx[id]);
const keepS=()=>{try{localStorage.setItem(K,JSON.stringify(S))}catch(e){}};
function snapL(l){const t={},k={};S.tasks.forEach(x=>{if(x.list===l.id)t[x.id]=JSON.stringify(x)});SK.forEach(o=>Object.keys(S[o]||{}).forEach(q=>{if(t[q.split('|')[0]])k[o+'|'+q]=JSON.stringify(S[o][q])}));return{n:l.name,c:l.c||null,t,k}}
function snapD(d){const t={},k={};(d.tasks||[]).forEach(x=>{if(x&&x.id)t[x.id]=JSON.stringify(x)});SK.forEach(o=>Object.keys(d[o]||{}).forEach(q=>{if(t[q.split('|')[0]])k[o+'|'+q]=JSON.stringify(d[o][q])}));return{n:d.name,c:d.c||null,t,k,u:+d.upd||0}}
const pick3=(B,L,R)=>L===R?L:L===B?R:R===B?L:(L!==undefined?L:R);
function m3(b,l,r){const o={};new Set(Object.keys(b).concat(Object.keys(l),Object.keys(r))).forEach(i=>{const v=pick3(b[i],l[i],r[i]);if(v!==undefined)o[i]=v});return o}
function mergeS(b,l,r){b=b||{t:{},k:{}};const t=m3(b.t||{},l.t,r.t),k=m3(b.k||{},l.k,r.k);Object.keys(k).forEach(q=>{if(!t[q.split('|')[1]])delete k[q]});const c=pick3(b.c,l.c,r.c);return{n:pick3(b.n,l.n,r.n)||r.n||l.n,c:c||null,t,k}}
const mEq=(a,b)=>{const x=Object.keys(a);return x.length===Object.keys(b).length&&x.every(i=>a[i]===b[i])};
const eqS=(a,b)=>!!a&&!!b&&a.n===b.n&&(a.c||null)===(b.c||null)&&mEq(a.t,b.t)&&mEq(a.k,b.k);
function applyS(l,m){const ids=new Set(Object.keys(m.t));S.tasks.forEach(x=>{if(x.list===l.id)ids.add(x.id)});
 SK.forEach(o=>{S[o]=S[o]||{};Object.keys(S[o]).forEach(q=>{if(ids.has(q.split('|')[0]))delete S[o][q]})});
 S.tasks=S.tasks.filter(x=>!ids.has(x.id)).concat(Object.keys(m.t).map(i=>JSON.parse(m.t[i])));
 Object.keys(m.k).forEach(q=>{const i=q.indexOf('|');S[q.slice(0,i)][q.slice(i+1)]=JSON.parse(m.k[q])});
 l.name=m.n;if(m.c)l.c=m.c;else delete l.c}
function setBase(id,m,u){S.shb=S.shb||{};S.shb[id]={n:m.n,c:m.c||null,t:m.t,k:m.k,u:u||0}}
function docFrom(id,m,upd){const d={id,name:m.n,c:m.c||null,tasks:Object.keys(m.t).map(i=>JSON.parse(m.t[i])),done:{},jus:{},jt:{},upd,by:cid};Object.keys(m.k).forEach(q=>{const i=q.indexOf('|');d[q.slice(0,i)][q.slice(i+1)]=JSON.parse(m.k[q])});return d}
async function syncList(id){if(shLock[id]){shLock[id]=2;return}shLock[id]=1;let nm='';
 try{let l=S.lists.find(x=>x.id===id);if(!l||!l.sh)return;nm=l.name;const ref=DB.doc('shared/'+id);
  let rd=null;if(APP.fid('shared/'+id)){const s=await ref.get();rd=s&&s.exists?s.data():null}
  l=S.lists.find(x=>x.id===id);if(!l||!l.sh)return;
  const b=shB(id),loc=snapL(l),R=rd&&rd.id?snapD(rd):null,m=R?mergeS(b,loc,R):loc;
  if(!eqS(m,loc)){applying=true;applyS(l,m);applying=false;render()}
  if(R&&eqS(m,R)){setBase(id,R,R.u);keepS();shmsg='';return}
  const upd=Math.max(Date.now(),(R?R.u:0)+1,((b&&b.u)||0)+1);
  await ref.set(docFrom(id,m,upd));setBase(id,m,upd);keepS();shmsg=''}
 catch(e){applying=false;shmsg='Não foi possível sincronizar a lista "'+nm+'" (sem conexão ou sem permissão). As alterações ficam guardadas e serão enviadas depois.'}
 finally{const again=shLock[id]===2;delete shLock[id];if(again)syncList(id)}}
async function pushAll(){if(!DB)return;S.lists.slice().forEach(l=>{if(l.g&&S.gsh&&S.gsh[l.g]&&!l.sh&&!shxHas(l.id))shareList(l.id)});for(const l of S.lists.filter(x=>x.sh)){const b=shB(l.id);if(!b||!eqS(snapL(l),b))await syncList(l.id)}for(const g of Object.keys(S.gsh||{})){try{await pushGroup(g)}catch(e){}}render()}
function applyDoc(d){if(!d||!d.id)return;const R=snapD(d);let l=S.lists.find(x=>x.id===d.id);const b=l?shB(d.id):null;
 if(b&&R.u<=(b.u||0))return;/* versão igual ou mais antiga que a já conhecida (ex.: leitura atrasada) */
 if(!l){l={id:d.id,name:d.name};S.lists.push(l)}l.sh=true;
 const m=mergeS(b,snapL(l),R);applying=true;applyS(l,m);setBase(d.id,R,R.u);keepS();applying=false;render();
 if(!eqS(m,R))schedPush()}
function refreshShared(){if(!DB)return;S.lists.filter(l=>l.sh).forEach(l=>{subscribe(l);DB.doc('shared/'+l.id).get().then(s=>{if(s&&s.exists)applyDoc(s.data())}).catch(()=>{})});schedPush()}
function subscribe(l){if(!DB||subs[l.id])return;try{subs[l.id]=DB.doc('shared/'+l.id).onSnapshot(s=>{if(s&&s.exists)applyDoc(s.data())},()=>{})}catch(e){}}
function shareList(id){const l=S.lists.find(x=>x.id===id);if(!l||!DB)return;shxSet(id,false);
 if(l.id==='l1'){const nid='l'+Date.now()+Math.random().toString(36).slice(2,5);S.tasks.forEach(t=>{if(t.list===l.id)t.list=nid});if(S.hidden[l.id]){S.hidden[nid]=S.hidden[l.id];delete S.hidden[l.id]}if(pk===l.id)pk=nid;l.id=nid}
 l.sh=true;save();subscribe(l);pushAll()}
async function joinList(){const c=$('jc').value.trim(),el=$('jm');if(!c)return;if(c[0]==='g'&&DB){try{await joinGroup(c);$('jc').value='';el.textContent='Você entrou no grupo compartilhado.'}catch(e){el.textContent='Código de grupo não encontrado.'}return}if(!DB){el.textContent='Para entrar em listas compartilhadas, conecte o Google Drive em ⚙ Aplicativo.';return}
 try{const s=await DB.doc('shared/'+c).get();if(!s.exists){el.textContent='Código não encontrado.';return}const d0=s.data();if(!d0||!d0.id){el.textContent='Código não encontrado.';return}shxSet(d0.id,false);shv[d0.id]=0;applyDoc(d0);subscribe({id:d0.id});$('jc').value='';el.textContent='Você entrou na lista compartilhada.'}catch(e){el.textContent='Não foi possível entrar na lista.'}}
async function pushGroup(g){const x=S.gsh[g],ref=DB.doc('groups/'+x.c);let old=[];try{const s=await ref.get();if(s.exists)old=s.data().lists||[]}catch(e){}
 const mine=S.lists.filter(l=>(l.g||'')===g&&l.sh).map(l=>({id:l.id,name:l.name,c:l.c||null,f:APP.fid('shared/'+l.id)||null}));if(mine.every(m=>old.find(o=>o.id===m.id&&o.f===m.f)))return;
 const ids=new Set(mine.map(m=>m.id));await ref.set(JSON.parse(JSON.stringify({id:x.c,name:g,lists:mine.concat(old.filter(o=>!ids.has(o.id))),upd:Date.now(),by:cid})))}
function shareGroup(g){if(!DB)return;S.lists.filter(l=>(l.g||'')===g&&!l.sh).forEach(l=>shareList(l.id));S.gsh=S.gsh||{};if(!S.gsh[g])S.gsh[g]={c:'g'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),o:1};save();subscribeG(S.gsh[g].c,g);pushAll()}
async function joinOne(x,g,force){if(force)shxSet(x.id,false);else if(shxHas(x.id))return;const s=await DB.doc('shared/'+(x.f||x.id)).get();if(!s.exists)return;const d=s.data();if(!d||!d.id)return;shv[d.id]=0;applyDoc(d);const l=S.lists.find(y=>y.id===d.id);if(l){l.g=g;save()}subscribe({id:d.id})}
async function joinGroup(c){const s=await DB.doc('groups/'+c).get();if(!s.exists)throw new Error('nf');const d=s.data();S.gsh=S.gsh||{};S.gsh[d.name]={c:c,o:0};for(const x of d.lists||[])await joinOne(x,d.name,true);save();subscribeG(c,d.name);render()}
function subscribeG(code,g){if(!DB||subs['g'+code])return;try{subs['g'+code]=DB.doc('groups/'+code).onSnapshot(s=>{if(!s||!s.exists)return;(s.data().lists||[]).forEach(x=>{if(!S.lists.find(l=>l.id===x.id)&&!shxHas(x.id))joinOne(x,g)})},()=>{})}catch(e){}}
const groupUI=g=>{if(gp!==g)return '';const x=(S.gsh||{})[g];return '<div class="pal" style="display:block;padding:8px 4px">'+(!DB?'Para compartilhar, conecte o Google Drive em ⚙ Aplicativo.':x?`🔗 Grupo compartilhado. Código:<div class="row" style="margin-top:4px"><input readonly value="${esc(APP.code('groups/'+x.c))}" style="flex:1;min-width:0"></div><div style="color:var(--mut);font-size:12px;margin:4px 0">Quem entrar com este código recebe todas as listas do grupo e as novas listas que forem colocadas nele.</div><button class="g" data-sgu="${esc(g)}" style="font-size:12px;padding:4px 8px">Parar de compartilhar o grupo</button>`:`<div style="font-size:13px;margin-bottom:6px">Compartilhar todas as listas do grupo “${esc(g)}” de uma vez.</div><button class="g" data-sgo="${esc(g)}">🔗 Compartilhar grupo</button>`)+'</div>'};
const shareUI=l=>!DB?'<div style="color:var(--mut);font-size:12px;margin-bottom:8px">Para compartilhar, conecte o Google Drive em ⚙ Aplicativo.</div>':l.sh?`<div style="margin-bottom:8px;font-size:13px">🔗 Lista compartilhada. Código:<div class="row" style="margin-top:4px"><input readonly value="${esc(APP.code('shared/'+l.id))}" style="flex:1;min-width:0"></div><div style="color:var(--mut);font-size:12px;margin-top:4px">Envie este código. Quem usa o app Minhas Tarefas com o Google Drive conectado entra em "Código de lista compartilhada".</div><button class="g" data-su="${l.id}" style="font-size:12px;padding:4px 8px;margin-top:6px">Parar de compartilhar</button></div>`:`<button class="g" data-sh="${l.id}" style="margin-bottom:8px">🔗 Compartilhar lista</button>`;
const RLB={5:'5 min',15:'15 min',30:'30 min',60:'1 hora',120:'2 horas',1440:'1 dia',2880:'2 dias'};
const rlb=m=>{if(RLB[m])return RLB[m];if(m%1440===0)return (m/1440)+(m/1440===1?' dia':' dias');if(m%60===0)return (m/60)+(m/60===1?' hora':' horas');return m+' min'};
const rmOpts=s=>'<option value="">Sem lembrete</option>'+Object.keys(RLB).map(k=>`<option value="${k}"${String(s)===k?' selected':''}>${RLB[k]} antes</option>`).join('')+`<option value="custom"${s==='custom'?' selected':''}>Personalizado…</option>`;
const rmArr=s=>Array.isArray(s)?s.map(Number).filter(n=>n>0):(+s>0?[+s]:[]);
const rmRow=s=>{const cu=!!s&&!RLB[s];let n='',u=1;if(cu){u=s%1440===0?1440:s%60===0?60:1;n=s/u}
 return `<div class="rmrow" style="margin-bottom:6px"><div class="row" style="flex-wrap:nowrap"><select class="rmsel" style="flex:1;min-width:0">${rmOpts(cu?'custom':s)}</select><button type="button" class="x rmdel" title="Remover este lembrete">✕</button></div><div class="rmc row" style="display:${cu?'flex':'none'};flex-wrap:nowrap;margin-top:6px"><input type="number" class="rmn" min="1" max="9999" value="${n}" placeholder="Quantidade" style="width:100px;flex:none"><select class="rmu" style="flex:1;min-width:0"><option value="1"${u===1?' selected':''}>minutos</option><option value="60"${u===60?' selected':''}>horas</option><option value="1440"${u===1440?' selected':''}>dias</option></select></div></div>`};
const rmField=s=>{const a=rmArr(s);return (a.length?a:[0]).map(rmRow).join('')+'<button type="button" class="g rmadd" style="font-size:12px;padding:4px 8px">+ Adicionar outro lembrete</button>'};
const rmRead=b=>{const r=[];b.querySelectorAll('.rmrow').forEach(w=>{const s=w.querySelector('.rmsel').value;let m=0;if(s==='custom'){const n=Math.floor(+w.querySelector('.rmn').value);m=n>0?Math.min(n*(+w.querySelector('.rmu').value),525600):0}else m=+s||0;if(m>0&&!r.includes(m))r.push(m)});return r.sort((x,y)=>y-x)};
const atT=(d,t,min)=>{const[y,m,dd]=d.split('-').map(Number),[h,mi]=(t||'0:0').split(':').map(Number);return new Date(y,m-1,dd,h||0,mi||0).getTime()-min*60000};
function fire(t,msg,id){(S.ract=S.ract||[]).unshift({id,title:t.title,msg,at:Date.now()});try{if('Notification' in window&&Notification.permission==='granted')new Notification('🔔 '+t.title,{body:msg})}catch(e){}}
function checkReminders(){const now=Date.now();let ch=false;S.rfired=S.rfired||{};const dm=s=>s.split('-').reverse().join('/');
 S.tasks.forEach(t=>{if(S.hidden[t.list])return;
  const ra=rmArr(t.rm);
  if(ra.length){const mx=Math.max(...ra);for(let i=0;i<=Math.max(3,Math.ceil(mx/1440)+1);i++){const p=new Date();p.setDate(p.getDate()+i);const d=fmt(p);if(!occ(t,d))continue;const k=t.id+'|'+d;if(S.done[k]||S.jus[k]||S.rfired[k+'|r'])continue;const ev=atT(d,t.time||'09:00',0);
   const due=ra.filter(m=>!S.rfired[k+'|r'+m]&&ev-m*60000<=now&&ev>=now-3600000);
   if(due.length){due.forEach(m=>{S.rfired[k+'|r'+m]=1});const m=Math.min(...due);fire(t,'Começa '+(t.time?'às '+t.time+' ':'')+'em '+dm(d)+' · lembrete de '+rlb(m)+' antes',k+'|r'+m);ch=true}}}
  const rda=rmArr(t.rd);
  if(rda.length&&t.dl&&!S.done[t.id+'|'+t.date]&&!S.rfired[t.id+'|'+t.dl+'|d']){const ev=atT(t.dl,t.dh||'23:59',0),b=t.id+'|'+t.dl+'|d';
   const due=rda.filter(m=>!S.rfired[b+m]&&ev-m*60000<=now&&ev>=now-3600000);
   if(due.length){due.forEach(m=>{S.rfired[b+m]=1});const m=Math.min(...due);fire(t,'Prazo final: '+dm(t.dl)+(t.dh?' às '+t.dh:'')+' · faltam '+rlb(m),b+m);ch=true}}});
 if(ch){save();render()}}
function renderReminders(){const el=$('rmc');const n0=(S.ract||[]).length;
 S.ract=(S.ract||[]).filter(x=>{const p=String(x.id).split('|'),t=S.tasks.find(y=>y.id===p[0]);if(!t)return false;const dk=(p[2]||'')[0]==='d'?t.id+'|'+t.date:p[0]+'|'+p[1];return !(S.done[dk]||S.jus[dk])});
 if(S.ract.length!==n0)save();const a=S.ract;
 $('ntc').innerHTML='🔔 Os lembretes aparecem aqui enquanto o app estiver aberto.'+(('Notification' in window&&Notification.permission==='default')?' <button class="g" data-nt="1" style="font-size:12px;padding:4px 8px">Ativar notificações</button>':'');
 if(!a.length){el.style.display='none';return}el.style.display='block';
 el.innerHTML=`<div class="row" style="justify-content:space-between"><h2 style="margin:0;color:#f5a623">🔔 Lembretes</h2><button class="g" data-rx="all" style="font-size:12px;padding:4px 8px">Dispensar todos</button></div>`+a.map(x=>`<div class="li"><span><b>${esc(x.title)}</b><small style="display:block;color:var(--mut)">${esc(x.msg)}</small></span><button class="g" data-rx="${esc(x.id)}" style="font-size:12px;padding:4px 8px">Dispensar</button></div>`).join('')}
const mailSel=()=>{const gs=[...new Set(S.lists.map(l=>l.g||''))].sort((a,b)=>a===''?-1:b===''?1:0);return gs.map(g=>{const ls=S.lists.filter(l=>(l.g||'')===g);return (g?`<label style="display:flex;gap:6px;align-items:center;font-weight:600;margin-top:4px"><input type="checkbox" data-mg="${esc(g)}" ${ls.every(l=>!S.mx[l.id])?'checked':''}> ${esc(g)}</label>`:'')+ls.map(l=>`<label style="display:flex;gap:6px;align-items:center;padding-left:${g?20:0}px"><input type="checkbox" data-ml="${l.id}" ${S.mx[l.id]?'':'checked'}><span style="color:${col(l)}">●</span> ${esc(l.name)}</label>`).join('')}).join('')};
let UID=null,cUpd=0,cpt=null,cApplying=false,cmsg='';
const ckey=k=>'data/users/'+UID+'/'+k;
function schedCloud(){if(cApplying||!DB||!UID||!CUR)return;clearTimeout(cpt);cmsg='☁ Sincronizando…';cpt=setTimeout(pushCloud,1500)}
async function pushCloud(){if(!DB||!UID||!CUR)return;
 try{const str=JSON.stringify(S),N=60000,n=Math.ceil(str.length/N)||1,upd=Date.now();
  for(let i=0;i<n;i++)await DB.doc(ckey('p_'+CUR+'_'+i)).set({s:str.slice(i*N,(i+1)*N)});
  cUpd=upd;await DB.doc(ckey('p_'+CUR+'_m')).set({n,upd,by:cid});try{localStorage.setItem(K+':ut',String(upd))}catch(e){}cmsg='☁ Salvo no seu Google Drive'}
 catch(e){cmsg='☁ Não foi possível salvar no Google Drive'}
 renderProf()}
async function pullCloud(m){const parts=[];for(let i=0;i<m.n;i++){const s=await DB.doc(ckey('p_'+CUR+'_'+i)).get();if(!s.exists)return;parts.push(s.data().s)}
 let o;try{o=JSON.parse(parts.join(''))}catch(e){return}
 cApplying=true;S=Object.assign({lists:[{id:'l1',name:'Geral'}],tasks:[],done:{},hidden:{},fav:[],jus:{},jt:{},mx:{},trash:[]},o);
 try{localStorage.setItem(K,JSON.stringify(S));localStorage.setItem(K+':ut',String(m.upd))}catch(e){}cUpd=m.upd;cApplying=false;
 refreshShared();cmsg='☁ Atualizado a partir do seu Google Drive';render()}
function onMeta(m){if(!m||m.upd===cUpd)return;let lu=0;try{lu=+localStorage.getItem(K+':ut')||0}catch(e){}if(m.upd>lu)pullCloud(m);else if(lu>m.upd)schedCloud()}
async function cloudInit(){try{const U=await APP.use('user');UID=U?await U.id():null}catch(e){UID=null}
 if(!DB||!UID){cmsg='';render();return}
 try{const s=await DB.doc(ckey('idx')).get();const d=s.exists?s.data():{};let ch=false,dn=false;(d.del||[]).forEach(id=>{if(!PDEL.includes(id)){PDEL.push(id);dn=true}});if(dn)pdSave();const nb=PF.length;PF=PF.filter(x=>{if(PDEL.includes(x.id)){wipeLocal(x.id);return false}return true});if(PF.length!==nb)ch=true;const cl=(d.profiles||[]).filter(x=>!PDEL.includes(x.id));let lu=0;try{lu=+localStorage.getItem(PUT)||0}catch(e){}
  cl.forEach(p=>{const lp=PF.find(x=>x.id===p.id);if(!lp){const o={id:p.id,name:p.name};if(p.h){o.s=p.s;o.h=p.h}if(p.a)o.av=p.a;PF.push(o);ch=true}else if((d.upd||0)>lu&&((lp.h||null)!==(p.h||null)||(lp.av||null)!==(p.a||null)||lp.name!==p.name)){lp.name=p.name;if(p.h){lp.s=p.s;lp.h=p.h}else{delete lp.s;delete lp.h}if(p.a)lp.av=p.a;else delete lp.av;ch=true}});
  const need=PF.some(p=>!cl.find(x=>x.id===p.id))||lu>(d.upd||0)||PDEL.some(id=>!(d.del||[]).includes(id));
  if(ch)pfSave();
  if(need)await syncIdx()}catch(e){}
 if(CUR&&PDEL.includes(CUR)){try{sessionStorage.removeItem('lt-cur')}catch(e){}location.reload();return}
 if(!CUR){showPicker();return}
 try{DB.doc(ckey('p_'+CUR+'_m')).onSnapshot(s=>{if(s&&s.exists)onMeta(s.data());else schedCloud()},()=>{cmsg='☁ Sem acesso ao seu Google Drive';renderProf()})}catch(e){}
 cmsg='☁ Sincronizando pelo seu Google Drive';render()}
function fillTl(){const gset=[...new Set(S.lists.map(l=>l.g||'').filter(Boolean))],hasNo=S.lists.some(l=>!l.g),gcur=$('tgf').value;
 $('tgf').innerHTML='<option value="">Todos os grupos</option>'+gset.map(g=>`<option value="g:${esc(g)}">${esc(g)}</option>`).join('')+(gset.length&&hasNo?'<option value="__none">Sem grupo</option>':'');
 if(gcur)$('tgf').value=gcur;$('lbg').style.display=gset.length?'':'none';
 const gv=$('tgf').value,cur=$('tl').value,ls=S.lists.filter(l=>!gv||(gv==='__none'?!l.g:('g:'+(l.g||''))===gv));
 $('tl').innerHTML=ls.map(l=>`<option value="${l.id}">${esc(l.name)}</option>`).join('');if(cur&&ls.some(l=>l.id===cur))$('tl').value=cur}
function renderMsg(){const el=$('msgc');if(me&&$('mt2'))return;
 if(me){el.innerHTML=`<textarea id="mt2" maxlength="520" rows="3" placeholder="Escreva a Frase do Dia" style="width:100%;resize:vertical">${esc(S.msg||'')}</textarea><div class="row" style="margin-top:8px"><button data-ms="1">Salvar</button><button class="g" data-mx="1">Cancelar</button></div>`;$('mt2').focus()}
 else el.innerHTML=`<div class="row" style="flex-wrap:nowrap;justify-content:space-between"><div style="flex:1;white-space:pre-wrap;overflow-wrap:anywhere;${S.msg?'font-style:italic;font-size:16px':'color:var(--mut)'}">${S.msg?esc(S.msg):'Toque na caneta para escrever a Frase do Dia.'}</div><button class="x" data-me="1" title="Editar a Frase do Dia"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg></button></div>`}
function render(){
 renderMsg();renderTrash();renderBackup();renderSearch();renderMail();renderProf();renderReminders();$('fcl').innerHTML=fl.length?`<button class="g" data-fc="1" style="margin-top:8px;width:100%">Desmarcar todas (${fl.length})</button>`:'';
 const row=l=>`<div class="li"><span class="cp" style="background:${col(l)}"></span><button class="x" data-h="${l.id}" title="${S.hidden[l.id]?'Mostrar lista':'Ocultar lista'}">${S.hidden[l.id]?'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#5f7399" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><path d="M1 1l22 22"/></svg>':'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>'}</button><span class="nm" data-fl="${l.id}" style="cursor:pointer;${fl.includes(l.id)?'font-weight:700;text-decoration:underline;':''}${S.hidden[l.id]?'opacity:.4':''}">${esc(l.name)}${l.sh?' 🔗':''}</span><button class="x" data-pk="${l.id}" title="Editar lista"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg></button></div>${pk===l.id?`<div class="pal" style="display:block"><div class="row" style="margin-bottom:8px"><input data-rn="${l.id}" value="${esc(l.name)}" placeholder="Nome da lista" style="flex:1;min-width:0"><button class="g" data-sv="${l.id}">OK</button></div><div class="row" style="margin-bottom:8px"><input data-rg="${l.id}" list="gl" value="${esc(l.g||'')}" placeholder="Grupo (opcional)" style="flex:1;min-width:0"></div>${shareUI(l)}<div class="row">${PAL.map(c=>`<button class="cp" data-set="${l.id}|${c}" style="background:${c}"></button>`).join('')}<label class="cp plus" title="Nova cor"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" style="display:block"><path d="M12 4v16M4 12h16"/></svg><input type="color" data-col="${l.id}" value="${col(l)}"></label></div>${S.lists.length<2?'<div style="color:var(--mut);font-size:12px;margin-top:8px">É preciso manter ao menos uma lista.</div>':dl2===l.id?`<div style="margin-top:10px;font-size:13px">Tem certeza que quer apagar essa lista e todas as tarefas dela?<div class="row" style="margin-top:6px"><button class="g del" data-dy="${l.id}">Sim, apagar</button><button class="g" data-dn2="1">Cancelar</button></div></div>`:`<button class="x del" data-dl="${l.id}" style="margin-top:8px">🗑 Apagar</button>`}</div>`:''}`;
 $('gl').innerHTML=[...new Set(S.lists.map(l=>l.g).filter(Boolean))].map(g=>`<option value="${esc(g)}">`).join('');
 $('fv').classList.toggle('on',S.fav.includes($('tad').value.trim()));
 const gs=[...new Set(S.lists.map(l=>l.g||''))].sort((a,b)=>a===''?-1:b===''?1:0);
 $('lists').innerHTML=gs.map(g=>{const ls=S.lists.filter(l=>(l.g||'')===g);if(!g)return ls.map(l=>row(l)).join('');const c=S.gc&&S.gc[g];return `<div class="gh" data-gc="${esc(g)}" style="display:flex;align-items:center;gap:6px"><span style="flex:1">${c?'▸':'▾'} ${esc(g)}${S.gsh&&S.gsh[g]?' 🔗':''} <small>(${ls.length})</small></span><button class="x" data-sg="${esc(g)}" title="Compartilhar grupo">🔗</button></div>${groupUI(g)}`+(c?'':ls.map(l=>row(l)).join(''))}).join('');
 fillTl();
 const M=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
 try{sessionStorage.setItem('sel-v1',JSON.stringify({sel:sel,view:fmt(view)}))}catch(e){}
 $('ms').value=view.getMonth();$('ys').value=view.getFullYear();
 let h=['D','S','T','Q','Q','S','S'].map(x=>`<div class="h">${x}</div>`).join('');
 const st=new Date(view);st.setDate(1-view.getDay());
 for(let i=0;i<42;i++){const d=new Date(st);d.setDate(st.getDate()+i);const s=fmt(d),n=forDay(s).length;
  h+=`<div class="d${d.getMonth()!==view.getMonth()?' o':''}${s===todayS?' t':''}${s===sel?' s':''}" data-d="${s}">${d.getDate()}<i>${n?'● '+n:'&nbsp;'}</i></div>`}
 $('cal').innerHTML=h;
 const D=par(sel);$('dt').textContent=(sel===todayS?'Hoje · ':'')+D.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});
 fl=fl.filter(id=>S.lists.find(x=>x.id===id));
 const ts0=(fl.length?S.tasks.filter(t=>fl.includes(t.list)&&occ(t,sel)).sort((a,b)=>(a.time||'99:99').localeCompare(b.time||'99:99')):forDay(sel));if(fl.length){$('dt').textContent+=' · '+fl.map(id=>S.lists.find(x=>x.id===id).name).join(', ')}
 const ts=(sel===todayS?carry():[]).concat(ts0);let out='',last=null,lastS=null,dn=0;
 const isLt=t=>{const o=t._od||sel,k=t.id+'|'+o;return !S.done[k]&&!S.jus[k]&&(t._late||o<todayS||dlLate(t))},isDn=t=>!!S.done[t.id+'|'+(t._od||sel)];
 const ord=ts.filter(isLt).concat(ts.filter(t=>!isLt(t)&&!isDn(t)),ts.filter(t=>!isLt(t)&&isDn(t)));
 ord.forEach(t=>{const od=t._od||sel,f=S.done[t.id+'|'+od],j=S.jus[t.id+'|'+od],late=!f&&!j&&(t._late||od<todayS||dlLate(t));if(f)dn++;const hr=t._late?'late':(t.time||'Sem horário'),sc=late?'L':f?'D':'N';
  if(sc!==lastS||hr!==last){if(sc!==lastS&&sc==='L')out+='<div class="hr" style="color:#ef4444">⚠ Atrasadas</div>';if(sc!==lastS&&sc==='D')out+='<div class="hr" style="color:var(--ok)">✓ Concluídas</div>';if(!t._late)out+=`<div class="hr"${sc==='L'?' style="color:#ef4444"':''}>${t.time?'🕐 '+t.time:'Sem horário'}</div>`;last=hr;lastS=sc}
  const ln=S.lists.find(l=>l.id===t.list);
  out+=`<div class="tk${f?' f':''}" style="${late?'border-color:#ef4444;background:rgba(239,68,68,.12);':''}border-left:5px solid ${late?'#ef4444':ln?col(ln):'#4f8cff'}${dq===t.id||eq===t.id||jq===t.id+'|'+od?';flex-wrap:wrap':''}"><button class="chk" data-c="${t.id}" data-od="${od}">${f?'✓':''}</button><div class="n"><span class="tt" data-op="${t.id}" style="cursor:pointer${late?';color:#ff8a8a':''}">${esc(t.title)}</span>${op===t.id?`<span class="tag" style="color:var(--txt);font-size:13px;white-space:pre-wrap">${t.desc?esc(t.desc):'Sem descrição.'}</span>`:''}<span class="tag" style="color:${ln?col(ln):''}">● ${esc(ln?ln.name:'')} ${t.rec==='custom'?'🔁 a cada '+t.n+' dias':RL[t.rec]}</span>${meta(t,f)}${f&&f>1?`<span class="tag" style="color:var(--ok)">✓ Concluída em ${ft(f)}</span>`:''}${j?`<span class="tag" style="color:#f5a623">Não concluída · ${esc(j)}${S.jt[t.id+'|'+od]?' · justificada em '+ft(S.jt[t.id+'|'+od]):''}</span>`:''}${t._late?`<span class="tag" style="color:#ff8a8a">Era do dia ${od.split('-').reverse().join('/')}</span>`:''}</div>${f?'':`<button class="g" data-jt="${t.id}|${od}" style="font-size:12px;padding:4px 8px" title="Não concluída, mas justificada">${j?'Justificada ✓':'Justificar'}</button>`}<button class="x" data-et="${t.id}" title="Editar tarefa"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg></button><button class="x" data-dt="${t.id}" title="Excluir">🗑</button>${eq===t.id?`<div class="form" data-ep="${t.id}" style="flex-basis:100%"><input data-ef="title" class="w" placeholder="Título" value="${esc(t.title)}"><select data-ef="list">${S.lists.map(l=>`<option value="${l.id}"${l.id===t.list?' selected':''}>${esc(l.name)}</option>`).join('')}</select><input data-ef="time" type="time" value="${t.time||''}"><label class="lb">Prazo<input data-ef="dl" type="date" value="${t.dl||''}"></label><label class="lb">Horário do prazo<input data-ef="dh" type="time" value="${t.dh||''}"></label><label class="lb">Urgência<select data-ef="ug">${Object.keys(UG).map(u=>`<option${u===t.ug?' selected':''}>${u}</option>`).join('')}</select></label><input data-ef="desc" class="w" maxlength="200" placeholder="Descrição" value="${esc(t.desc||'')}"><input data-ef="addr" class="w" maxlength="150" placeholder="Local em que a tarefa será realizada" value="${esc(t.addr||'')}"><label class="lb">Lembrete antes da tarefa<div data-ef="rm">${rmField(t.rm)}</div></label><label class="lb">Lembrete antes do prazo<div data-ef="rd">${rmField(t.rd)}</div></label><div class="row w"><button data-es="${t.id}">Salvar</button><button class="g" data-ex2="1">Cancelar</button></div></div>`:''}${jq===t.id+'|'+od?`<div class="row" style="flex-basis:100%"><input data-jf="${t.id}|${od}" maxlength="200" placeholder="Motivo (ex.: reunião adiada)" value="${esc(j||'')}" style="flex:1;min-width:0"><button data-js="${t.id}|${od}">Salvar</button><button class="g" data-jx="1">Cancelar</button></div>`:''}${dq===t.id?`<div class="row" style="flex-basis:100%"><button class="g" data-d1="${t.id}" data-od="${od}">Apagar somente essa</button><button class="g" data-dn="${t.id}" data-od="${od}">Apagar todas as seguintes</button><button class="x" data-dx="1">Cancelar</button></div>`:''}</div>`});
 $('tasks').innerHTML=out||'<div style="color:var(--mut)">Nenhuma tarefa neste dia.</div>';
 $('prog').textContent=ts.length?`${dn} de ${ts.length} concluídas neste dia`:'Sem tarefas no dia selecionado';
}
document.addEventListener('click',e=>{const t=e.target.closest('button,.d,.nm,.tt,.gh,[data-go]');if(!t)return;const q=t.dataset;
 if(q.d){sel=q.d;const d=par(q.d);if(d.getMonth()!==view.getMonth()){view=new Date(d.getFullYear(),d.getMonth(),1)}}
 else if(q.c){const k=q.c+'|'+(q.od||sel);if(S.done[k])delete S.done[k];else{S.done[k]=Date.now();delete S.jus[k];delete S.jt[k]}save()}
 else if(q.op){op=op===q.op?null:q.op}
 else if(q.gc){S.gc=S.gc||{};S.gc[q.gc]=!S.gc[q.gc];save()}
 else if(q.fl){const i=fl.indexOf(q.fl);if(i>=0)fl.splice(i,1);else fl.push(q.fl)}
 else if(q.fc){fl=[]}
 else if(q.sv){const v=document.querySelector('[data-rn="'+q.sv+'"]').value.trim();const l=S.lists.find(x=>x.id===q.sv);if(l&&v)l.name=v;const g=document.querySelector('[data-rg="'+q.sv+'"]');if(l&&g)l.g=g.value.trim();pk=null;save()}
 else if(q.pk){pk=pk===q.pk?null:q.pk;dl2=null}
 else if(q.set){const[i,c]=q.set.split('|');const l=S.lists.find(x=>x.id===i);if(l){l.c=c;save()}pk=null}
 else if(q.h){S.hidden[q.h]=!S.hidden[q.h];save()}
 else if(q.dl){dl2=q.dl}
 else if(q.dn2){dl2=null}
 else if(q.dy){const L=S.lists.find(l=>l.id===q.dy);if(L){toTrash({k:'l',list:L,tasks:S.tasks.filter(x=>x.list===q.dy)});S.lists=S.lists.filter(l=>l.id!==q.dy);if(subs[q.dy]){subs[q.dy]();delete subs[q.dy]}if(S.shb)delete S.shb[q.dy];if(L.sh||(L.g&&S.gsh&&S.gsh[L.g]))shxSet(q.dy,true);S.tasks=S.tasks.filter(x=>x.list!==q.dy)}dl2=null;pk=null;save()}
 else if(q.pen){const pr=PF.find(x=>x.id===q.pen);if(!pr)return;
  if(pr.h){pwFor=pr.id;pwMode='edit';pwErr='';edId=null;showPicker();setTimeout(()=>{const i=$('pwi');if(i)i.focus()},0)}else openEd(pr);return}
 else if(q.pp){const pr=PF.find(x=>x.id===q.pp);if(!pr)return;if(edMode)return;
  if(pr.h){pwFor=pwFor===pr.id?null:pr.id;pwMode=edMode?'edit':'enter';pwErr='';edId=null;showPicker();setTimeout(()=>{const i=$('pwi');if(i)i.focus()},0)}
  else if(edMode){openEd(pr)}else pickProfile(pr.id);return}
 else if(q.pu){unlock();return}
 else if(q.pq){pwFor=null;pwErr='';showPicker();return}
 else if(q.pa){pdrDone='';pdr=null;if(npOpen&&PF.length){npOpen=false}else{npOpen=true;edId=null;pwFor=null}showPicker();setTimeout(()=>{const i=$('pn');if(i)i.focus()},0);return}
 else if(q.pcx){npOpen=false;npName='';npPw='';npAv='m';npErr='';showPicker();return}
 else if(q.av){const a=q.av.split(':');if(a[0]==='n')npAv=a[1];else edAv=a[1];showPicker();return}
 else if(q.pe){pdrDone='';pdr=null;edMode=!edMode;edId=null;pwFor=null;showPicker();return}
 else if(q.pes){saveEdit();return}
 else if(q.pdr){capForm();pdrDone='';pdr={mode:q.pdr,id:edId,q:'',busy:false,msg:'',folders:null,files:null};showPicker();return}
 else if(q.pdsr){pdr.q=($('pdq')||{}).value||'';pdrSearch();return}
 else if(q.pdx){pdr=null;showPicker();return}
 else if(q.pdf!==undefined){pdrFolder(+q.pdf);return}
 else if(q.pdb!==undefined){pdrPick(+q.pdb);return}
 else if(q.prm){rmEditPw();return}
 else if(q.pdl){capForm();delAsk=true;showPicker();return}
 else if(q.pdc){capForm();delAsk=false;showPicker();return}
 else if(q.pdd){delProfile();return}
 else if(q.pex){delAsk=false;edId=null;showPicker();return}
 else if(q.pm){pwm=!pwm;pwmsg='';renderProf(true);return}
 else if(q.pms){pwSave();return}
 else if(q.pmr){pwRemove();return}
 else if(q.pc){createProfile();return}
 else if(q.pw){try{sessionStorage.removeItem('lt-cur')}catch(e){}location.reload();return}
 else if(q.rx){S.ract=q.rx==='all'?[]:(S.ract||[]).filter(x=>x.id!==q.rx);save()}
 else if(q.nt){try{Notification.requestPermission().then(()=>render())}catch(e){}}
 else if(q.sg){gp=gp===q.sg?null:q.sg}
 else if(q.sgo){shareGroup(q.sgo)}
 else if(q.sgu){const x=S.gsh&&S.gsh[q.sgu];if(x){if(subs['g'+x.c]){subs['g'+x.c]();delete subs['g'+x.c]}delete S.gsh[q.sgu];save()}}
 else if(q.sh){shareList(q.sh)}
 else if(q.su){const l=S.lists.find(x=>x.id===q.su);if(l){delete l.sh;if(subs[l.id]){subs[l.id]();delete subs[l.id]}if(S.shb)delete S.shb[l.id];shxSet(l.id,true);save()}}
 else if(q.mo){mo=!mo;mmsg=''}
 else if(q.ms2){sendMail();return}
 else if(q.go){sel=q.go;const g=par(q.go);view=new Date(g.getFullYear(),g.getMonth(),1);setTimeout(()=>$('dt').scrollIntoView({behavior:'smooth',block:'center'}),50)}
 else if(q.bo){bo=!bo}
 else if(q.gdf){gdQ=($('gdq')||{}).value||'';gdSearchFolders();return}
 else if(q.gdn){gdQ=($('gdq')||{}).value||'';gdNewFolder();gdPick=false;return}
 else if(q.gds!==undefined){const f=gdFolders&&gdFolders[+q.gds];if(f){gdSet({id:f.id,name:f.name});gdFolders=null;gdPick=false;gdMsg='Pasta selecionada.'}}
 else if(q.gdx){gdPick=true;gdFolders=null;gdFiles=null;gdMsg=''}
 else if(q.gdb){gdBackup();return}
 else if(q.gdl){gdListBk();return}
 else if(q.gdr!==undefined){gdRestore(+q.gdr);return}
 else if(q.bx){doExport({app:'lista-tarefas',versao:1,tipo:'completo',exportadoEm:new Date().toISOString(),dados:S},'tarefas-backup-'+todayS+'.json');return}
 else if(q.bl){const l=S.lists.find(x=>x.id===$('bls').value);if(!l)return;const ts=S.tasks.filter(x=>x.list===l.id),ids=new Set(ts.map(x=>x.id));const sub=o=>{const r={};Object.keys(S[o]||{}).forEach(k=>{if(ids.has(k.split('|')[0]))r[k]=S[o][k]});return r};const sl=l.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-|-$/g,'').toLowerCase()||'lista';doExport({app:'lista-tarefas',versao:1,tipo:'lista',exportadoEm:new Date().toISOString(),lista:l,oculta:!!S.hidden[l.id],tarefas:ts,concluidas:sub('done'),justificativas:sub('jus'),justificadasEm:sub('jt')},'lista-'+sl+'-'+todayS+'.json');return}
 else if(q.bi){bexp='';pend=null;startImport($('imt').value)}
 else if(q.by){if(pend){bmsg=impMsg(applyImport(pend.p),pend.u);pend=null}}
 else if(q.bn){pend=null;bmsg='Importação cancelada.'}
 else if(q.tv){tv=!tv}
 else if(q.tr){const e=(S.trash||[]).find(x=>x.id===q.tr);if(e){restore(e);S.trash=S.trash.filter(x=>x!==e);save()}}
 else if(q.tp){S.trash=(S.trash||[]).filter(x=>x.id!==q.tp);save()}
 else if(q.me){me=true}
 else if(q.ms){S.msg=$('mt2').value.trim();me=false;save()}
 else if(q.mx){me=false}
 else if(q.jt){jq=jq===q.jt?null:q.jt}
 else if(q.js){const el=document.querySelector('[data-jf="'+q.js+'"]');const v=el?el.value.trim():'';if(v){if(!S.jus[q.js])S.jt[q.js]=Date.now();S.jus[q.js]=v;delete S.done[q.js]}else{delete S.jus[q.js];delete S.jt[q.js]}jq=null;save()}
 else if(q.jx){jq=null}
 else if(q.et){eq=eq===q.et?null:q.et}
 else if(q.es){const box=document.querySelector('[data-ep="'+q.es+'"]');const t0=S.tasks.find(x=>x.id===q.es);if(t0&&box){const g=k=>box.querySelector('[data-ef="'+k+'"]').value;const v=g('title').trim();if(v)t0.title=v;t0.list=g('list');t0.time=g('time');t0.dl=g('dl');t0.dh=g('dh');t0.ug=g('ug');t0.desc=g('desc').trim();t0.addr=g('addr').trim();t0.rm=rmRead(box.querySelector('[data-ef="rm"]'));t0.rd=rmRead(box.querySelector('[data-ef="rd"]'))}eq=null;save()}
 else if(q.ex2){eq=null}
 else if(q.dt){const t0=S.tasks.find(x=>x.id===q.dt);if(t0&&t0.rec!=='none')dq=dq===q.dt?null:q.dt;else{if(t0)toTrash({k:'t',task:t0});S.tasks=S.tasks.filter(x=>x.id!==q.dt);save()}}
 else if(q.d1){const t0=S.tasks.find(x=>x.id===q.d1);if(t0){toTrash({k:'o',tid:t0.id,title:t0.title,od:q.od||sel});(t0.ex=t0.ex||[]).push(q.od||sel);delete S.done[t0.id+'|'+(q.od||sel)]}dq=null;save()}
 else if(q.dn){const t0=S.tasks.find(x=>x.id===q.dn);if(t0){const p=par(q.od||sel);p.setDate(p.getDate()-1);const u=fmt(p);if(u<t0.date){toTrash({k:'t',task:t0});S.tasks=S.tasks.filter(x=>x!==t0)}else{toTrash({k:'f',tid:t0.id,title:t0.title,od:q.od||sel,pu:t0.until||''});t0.until=u}}dq=null;save()}
 else if(q.dx){dq=null}
 else if(t.id==='jb'){joinList();return}
 else if(t.id==='sc'){$('sn').value='';$('sd').value=''}
 else if(t.id==='pm')view=new Date(view.getFullYear(),view.getMonth()-1,1);
 else if(t.id==='nm')view=new Date(view.getFullYear(),view.getMonth()+1,1);
 else if(t.id==='td'){sel=todayS;view=par(todayS);view.setDate(1)}
 else if(t.id==='fv'){const a=$('tad').value.trim();if(!a)return;const i=S.fav.indexOf(a);if(i>=0)S.fav.splice(i,1);else S.fav.push(a);save()}
 else if(t.id==='al'){const v=$('nl').value.trim();if(v){S.lists.push({id:'l'+Date.now(),name:v,g:$('ng').value.trim()});$('nl').value='';$('ng').value='';save()}}
 else if(t.id==='at'){const v=$('ti').value.trim();if(!v)return;
  S.tasks.push({id:'t'+Date.now(),title:v,list:$('tl').value,date:$('tdt').value||sel,time:$('thr').value,rec:$('tr').value,n:Math.max(2,+$('tn').value||2),until:$('tu').value||'',dl:$('tp').value,dh:$('tph').value,ug:$('tg').value,desc:$('tds').value.trim(),addr:$('tad').value.trim(),rm:rmRead($('trm')),rd:rmRead($('trd'))});
  $('ti').value='';$('thr').value='';$('tp').value='';$('tph').value='';$('tds').value='';$('tad').value='';$('trm').innerHTML=rmField('');$('trd').innerHTML=rmField('');save()}
 else return;render()});
$('tgf').onchange=fillTl;
$('tr').onchange=()=>{const r=$('tr').value;$('lbn').style.display=r==='custom'?'':'none';$('lbu').style.display=r==='none'?'none':''};
document.addEventListener('change',e=>{const i=e.target.dataset&&e.target.dataset.col;if(i){const l=S.lists.find(x=>x.id===i);if(l){l.c=e.target.value;pk=null;save();render()}}});
document.addEventListener('keydown',e=>{const r=e.target.dataset&&(e.target.dataset.rn||e.target.dataset.rg);if(e.key==='Enter'&&r){const b=document.querySelector('[data-sv="'+r+'"]');if(b)b.click()}});
document.addEventListener('change',e=>{if(e.target.id==='imf'){const f=e.target.files&&e.target.files[0];if(f){bexp='';pend=null;f.text().then(t=>{startImport(t);render()}).catch(()=>{bmsg='Não foi possível ler o arquivo.';render()})}}});
$('sn').oninput=renderSearch;$('sd').oninput=renderSearch;$('sd').onchange=renderSearch;
document.addEventListener('keydown',e=>{if(e.key!=='Enter')return;const i=e.target.id;if(i==='pn'||i==='pw1')createProfile();else if(i==='pwi')unlock();else if(i==='en'||i==='ep')saveEdit()});
document.addEventListener('change',e=>{const t=e.target;if(t.id&&t.id.indexOf('avf-')===0&&t.files&&t.files[0]){const k=t.id.slice(4);capForm();readPhoto(t.files[0],u=>{if(u){if(k==='n')npAv=u;else edAv=u}else if(k==='n')npErr='Não foi possível ler essa foto.';showPicker()})}});
if(!CUR)showPicker();
$('trm').innerHTML=rmField('');$('trd').innerHTML=rmField('');
document.addEventListener('click',e=>{const a=e.target.closest('.rmadd'),d=e.target.closest('.rmdel');
 if(a){const tmp=document.createElement('div');tmp.innerHTML=rmRow(0);a.before(tmp.firstElementChild)}
 else if(d){const w=d.closest('.rmrow'),box=w.parentNode;if(box.querySelectorAll('.rmrow').length>1)w.remove();else{w.querySelector('.rmsel').value='';w.querySelector('.rmc').style.display='none'}}});
document.addEventListener('change',e=>{const t=e.target;if(t.classList&&t.classList.contains('rmsel')){const c=t.closest('.rmrow').querySelector('.rmc');if(c){c.style.display=t.value==='custom'?'flex':'none';if(t.value==='custom'){const i=c.querySelector('.rmn');if(i)i.focus()}}}});
document.addEventListener('change',e=>{const t=e.target,d=t.dataset||{};if(d.ml){if(t.checked)delete S.mx[d.ml];else S.mx[d.ml]=true;save();render()}else if(d.mg){S.lists.filter(l=>(l.g||'')===d.mg).forEach(l=>{if(t.checked)delete S.mx[l.id];else S.mx[l.id]=true});save();render()}});
try{if(window.APP&&APP.use)APP.use('db').then(d=>{DB=d;if(d){S.lists.filter(l=>l.sh).forEach(subscribe);Object.keys(S.gsh||{}).forEach(g=>{subscribeG(S.gsh[g].c,g)});schedPush()}render();if(d)cloudInit()}).catch(()=>{})}catch(e){}
document.addEventListener('input',e=>{if(e.target.id==='mem'){S.email=e.target.value.trim();save()}});
$('ti').onkeydown=e=>{if(e.key==='Enter')$('at').click()};
$('ms').innerHTML=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'].map((m,i)=>`<option value="${i}">${m}</option>`).join('');
const Y0=new Date().getFullYear();$('yl').innerHTML=Array.from({length:21},(_,i)=>`<option value="${Y0-10+i}">`).join('');
$('ms').onchange=()=>{view=new Date(view.getFullYear(),+$('ms').value,1);render()};
$('ys').onchange=()=>{const y=parseInt($('ys').value);if(y>=1900&&y<=2200)view=new Date(y,view.getMonth(),1);render()};
$('ys').onfocus=()=>$('ys').select();
let grpL=[],grpI=-1;
function grpShow(){const dd=$('grpdd'),q=$('ng').value.trim().toLowerCase(),all=[...new Set(S.lists.map(l=>l.g||'').filter(Boolean))];grpL=all.filter(x=>!q||x.toLowerCase().includes(q));grpI=-1;
 if(!all.length){dd.style.display='none';return}
 dd.innerHTML=grpL.length?grpL.map((x,i)=>{const n=S.lists.filter(l=>(l.g||'')===x).length;return `<div class="it" data-i="${i}"><span class="st" style="color:var(--acc)">▸</span><span class="tx">${esc(x)}</span><small style="color:var(--mut);flex:none">${n} lista${n===1?'':'s'}</small></div>`}).join(''):'<div class="em">Grupo novo: será criado ao adicionar a lista.</div>';
 dd.style.display='block'}
const grpHide=()=>{$('grpdd').style.display='none'};
$('ng').addEventListener('focus',grpShow);
$('ng').addEventListener('input',grpShow);
$('ng').addEventListener('blur',grpHide);
$('ng').addEventListener('keydown',e=>{const dd=$('grpdd');if(dd.style.display==='none')return;const its=dd.querySelectorAll('.it');
 if(e.key==='Escape'){grpHide();return}
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!its.length)return;grpI=(grpI+(e.key==='ArrowDown'?1:-1)+its.length)%its.length;its.forEach((x,i)=>x.classList.toggle('act',i===grpI));its[grpI].scrollIntoView({block:'nearest'})}
 else if(e.key==='Enter'&&grpI>=0){e.preventDefault();$('ng').value=grpL[grpI];grpHide()}});
$('grpdd').addEventListener('mousedown',e=>{e.preventDefault();const it=e.target.closest('.it');if(!it)return;$('ng').value=grpL[+it.dataset.i];grpHide()});
let favL=[],favI=-1;
function favShow(){const dd=$('favdd'),q=$('tad').value.trim().toLowerCase();favL=(S.fav||[]).filter(x=>!q||x.toLowerCase().includes(q));favI=-1;
 if(!(S.fav||[]).length){dd.style.display='none';return}
 dd.innerHTML=favL.length?favL.map((x,i)=>`<div class="it" data-i="${i}"><span class="st">★</span><span class="tx">${esc(x)}</span><span class="rm" data-rm="${i}" title="Remover dos favoritos">✕</span></div>`).join(''):'<div class="em">Nenhum favorito com esse texto.</div>';
 dd.style.display='block'}
const favHide=()=>{$('favdd').style.display='none'};
const favStar=()=>$('fv').classList.toggle('on',S.fav.includes($('tad').value.trim()));
$('tad').addEventListener('focus',favShow);
$('tad').addEventListener('input',()=>{favStar();favShow()});
$('tad').addEventListener('blur',favHide);
$('tad').addEventListener('keydown',e=>{const dd=$('favdd');if(dd.style.display==='none')return;const its=dd.querySelectorAll('.it');
 if(e.key==='Escape'){favHide();return}
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!its.length)return;favI=(favI+(e.key==='ArrowDown'?1:-1)+its.length)%its.length;its.forEach((x,i)=>x.classList.toggle('act',i===favI));its[favI].scrollIntoView({block:'nearest'})}
 else if(e.key==='Enter'&&favI>=0){e.preventDefault();$('tad').value=favL[favI];favStar();favHide()}});
$('favdd').addEventListener('mousedown',e=>{e.preventDefault();const r=e.target.closest('[data-rm]'),it=e.target.closest('.it');if(!it)return;
 if(r){const v=favL[+r.dataset.rm];S.fav=S.fav.filter(x=>x!==v);save();favStar();favShow()}
 else{$('tad').value=favL[+it.dataset.i];favStar();favHide()}});
purge();$('tdt').value=todayS;render();checkReminders();
let hid=0;
const tick=()=>{const n=recNow().d;if(n===todayS)return;const old=todayS,was=sel===old;todayS=n;if($('tdt').value===old)$('tdt').value=n;if(was){sel=n;view=par(n);view.setDate(1)}render()};
setInterval(()=>{if(purge())render();tick();checkReminders()},30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();checkReminders()}});
const goToday=()=>{todayS=fmt(new Date());sel=todayS;view=par(todayS);view.setDate(1);$('tdt').value=todayS;render()};



/* ===== LAYOUT CELULAR (abas) ===== */
(()=>{const tag=(el,s)=>{const c=el&&el.closest&&el.closest('.card');if(c)c.dataset.sec=s};
 tag($('msgc'),'hoje');tag($('rmc'),'hoje');tag($('prog'),'hoje');tag($('tasks'),'hoje cal');tag($('cal'),'cal');tag($('lists'),'listas');tag($('ti'),'nova');tag($('sn'),'cal');tag($('trashc'),'mais');tag($('bkc'),'mais');tag($('mlc'),'mais');tag($('appc'),'mais');
 const mq=window.matchMedia('(max-width:760px), (pointer:coarse) and (max-width:1000px)');
 let tab='hoje';try{tab=sessionStorage.getItem('lt-tab')||'hoje'}catch(e){}
 const apply=()=>{document.body.classList.toggle('m',mq.matches);document.body.dataset.tab=tab;document.querySelectorAll('.tb').forEach(b=>b.classList.toggle('on',b.dataset.tab===tab))};
 const setTab=t=>{tab=t;try{sessionStorage.setItem('lt-tab',t)}catch(e){}apply();window.scrollTo(0,0)};
 if(mq.addEventListener)mq.addEventListener('change',apply);else mq.addListener(apply);
 let pre='';document.addEventListener('click',e=>{pre=e.target.closest&&e.target.closest('#at')?$('ti').value.trim():''},true);
 document.addEventListener('click',e=>{if(!mq.matches)return;const T=e.target.closest('.tb');
  if(T){if(T.dataset.tab==='hoje'){sel=todayS;view=par(todayS);view.setDate(1);render()}setTab(T.dataset.tab);return}
  if(e.target.closest('#fab')){$('tdt').value=sel;setTab('nova');setTimeout(()=>$('ti').focus(),60);return}
  if(e.target.closest('.nm')){setTab('hoje');return}
  if(e.target.closest('[data-go]')){setTab('cal');return}
  if(pre&&e.target.closest('#at')){const d=$('tdt').value||sel;sel=d;const g=par(d);view=new Date(g.getFullYear(),g.getMonth(),1);render();setTab(d===todayS?'hoje':'cal')}});
 apply()})();
