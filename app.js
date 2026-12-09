(function(){
const $=(i)=>document.getElementById(i);let last=null,lastName='page',baseline=null;
const el=(t,txt,c)=>{const e=document.createElement(t);if(txt!==undefined)e.textContent=txt;if(c)e.className=c;return e;};
function dl(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
function ups(){if(!last)return;const u=PDP.upside(last,{visits:+$('visits').value||0,cr:+$('cr').value||0,aov:+$('aov').value||0,liftPerPoint:+$('lpp').value||0,cap:+$('cap').value||0});const box=$('up');box.textContent='';
box.append(el('p','Baseline revenue per month at these inputs: '+u.baseRevenue.toLocaleString('en-IN')));
box.append(el('p','Quick wins (effort 1-2): '+u.quickWins.points+' audit points → ~'+u.quickWins.relLiftPct+'% relative lift → ~'+u.quickWins.extraOrders+' extra orders, ~'+u.quickWins.extraRevenue.toLocaleString('en-IN')+' revenue.'));
box.append(el('p','All fixes: '+u.allFixes.points+' points → ~'+u.allFixes.relLiftPct+'% → ~'+u.allFixes.extraOrders+' orders, ~'+u.allFixes.extraRevenue.toLocaleString('en-IN')+' revenue.'));last.u=u;}
function run(){const src=$('html').value;if(!src.trim()){alert('Paste some HTML or load a sample first.');return;}
last=PDP.audit(src);$('out').hidden=false;$('upcard').hidden=false;$('score').textContent=last.score+'/100 · grade '+last.grade;
$('delta').textContent=baseline?('Baseline '+baseline.score+' → now '+last.score+' ('+(last.score-baseline.score>=0?'+':'')+(last.score-baseline.score)+' points)'):'Save a baseline, edit the page, and re-run to see the change.';
const cats=$('cats');cats.textContent='';last.categories.forEach(c=>{const d=el('div',undefined,'bar');d.append(el('b',c.category));const s=el('span');const i=el('i');i.style.width=c.score+'%';s.append(i);d.append(s,el('em',String(c.score)));cats.append(d);});
const f=$('fixes');f.textContent='';last.fixes.slice(0,10).forEach(x=>{const li=el('li');li.append(el('strong',x.name),el('span',' (+'+x.gain+' pts, effort '+x.effort+'/5): '+x.fix));f.append(li);});
const tb=$('tbl').tBodies[0];tb.textContent='';last.results.forEach(r=>{const tr=el('tr');tr.append(el('td',r.name),el('td',r.cat),el('td',r.status,r.status),el('td',r.detail));tb.append(tr);});ups();}
document.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{$('html').value=PDP_SAMPLES[b.dataset.s];lastName=b.dataset.s+' sample';run();});
$('run').onclick=()=>run();$('base').onclick=()=>{if(!last)return run();baseline=last;$('delta').textContent='Baseline saved at '+baseline.score+'. Edit the page and re-run.';};
$('md').onclick=()=>{if(!last)return;dl('pdp-audit.md',PDP.toMarkdown(lastName,last,last.u),'text/markdown');};
$('csv').onclick=()=>{if(!last)return;const q=(s)=>'"'+String(s).replace(/"/g,'""')+'"';dl('pdp-audit.csv',['check,category,status,score,detail'].concat(last.results.map(r=>[q(r.name),q(r.cat),r.status,r.score,q(r.detail)].join(','))).join('\n'),'text/csv');};
['visits','cr','aov','lpp','cap'].forEach(i=>$(i).oninput=ups);
const q=new URLSearchParams(location.search).get('demo');if(q&&PDP_SAMPLES[q]){$('html').value=PDP_SAMPLES[q];lastName=q+' sample';run();}
})();