'use strict';
const DATA=window.uciRetailII;
const policies=[
 {id:'SAMPLE-INV-01 §2',title:'Zero-price dispatch',body:'Complimentary promotional samples, replacement shipments and warranty replacements may carry unit price zero. The items affect physical inventory but generate no sales revenue. Do not count their units in the denominator for average paid selling price.'},
 {id:'SAMPLE-INV-01 §3',title:'Repeated invoice lines',body:'Matching product, quantity and unit price in an invoice may reflect a legitimate repeated order line. Flag duplicates for staff review; retain the original record and do not silently delete rows.'},
 {id:'SAMPLE-RET-02 §1',title:'Returns and cancellations',body:'Negative quantities are return or cancellation candidates. Check invoice reference and original sale before classifying. Signed quantity times unit price contributes to net revenue. Report returns separately; do not treat all negative quantities as confirmed refunds.'},
 {id:'SAMPLE-FIN-03 §1',title:'Revenue versus profit',body:'Net transaction revenue is the sum of signed quantity multiplied by unit price. Profit and gross margin require actual cost data. If purchase cost is missing, report revenue only and explicitly state that margin cannot be computed.'},
 {id:'SAMPLE-INV-01 §4',title:'Inventory planning',body:'Seasonal stock planning should combine monthly demand, known returns, supplier lead time and available inventory. Revenue trends are signals, not sufficient evidence of causality.'}
];
const concepts=[['free','complimentary','zero','replacement','promotional','warranty','sample'],['returns','returned','refund','cancellation','cancelled','negative'],['duplicate','repeated','matching','identical'],['profit','margin','cost','expenses'],['seasonal','inventory','stock','lead','demand'],['revenue','sales','turnover','price','paid']];
const stop=new Set('a an the and or for of in to is are it how do i can should what when why with towards show count by from as this'.split(' '));
const tokens=s=>(s.toLowerCase().match(/[a-z0-9]+/g)||[]).filter(x=>!stop.has(x));
const unique=a=>[...new Set(a)];
const term=(s,q)=>tokens(s).filter(x=>x===q).length;
const conceptsOf=s=>concepts.map(list=>list.filter(w=>tokens(s).includes(w)).length);
function hybrid(query){
 const q=unique(tokens(query)),n=policies.length,avg=policies.reduce((t,p)=>t+tokens(p.title+' '+p.body).length,0)/n,qv=conceptsOf(query);
 const scored=policies.map(p=>{const text=p.title+' '+p.body,len=tokens(text).length;
 let bm25=0;for(const t of q){const f=term(text,t),df=policies.filter(x=>term(x.title+' '+x.body,t)>0).length;if(f)bm25+=Math.log(1+(n-df+.5)/(df+.5))*f*2.5/(f+1.5*(.25+.75*len/avg));}
 const pv=conceptsOf(text),dot=pv.reduce((s,v,i)=>s+v*qv[i],0),den=Math.hypot(...qv)*Math.hypot(...pv);return {...p,bm25,semantic:den?dot/den:0};});
 const b=scored.filter(x=>x.bm25>0).sort((a,b)=>b.bm25-a.bm25),s=scored.filter(x=>x.semantic>0).sort((a,b)=>b.semantic-a.semantic);
 return scored.map(p=>{const bi=b.findIndex(x=>x.id===p.id),si=s.findIndex(x=>x.id===p.id);return {...p,fusion:(bi<0?0:1/(60+bi+1))+(si<0?0:1/(60+si+1))}}).filter(p=>p.fusion>0).sort((a,b)=>b.fusion-a.fusion).slice(0,4);
}
const money=n=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP',maximumFractionDigits:2}).format(n);
function analytics(q){
 let op='revenue_summary',rows=[],formula='SUM(signed quantity × unit price) across all 1,067,371 raw worksheet rows under KEEP_ALL; raw transaction value, not audited net revenue.';
 if(/profit|margin|forecast|cost of goods/i.test(q)){return {op:'unsupported',rows:[],formula:'Cost, profit, margin and forecasting are unsupported by this source.'};}
 if(/month|trend|quarter|change/i.test(q)){op='monthly_sales';rows=DATA.monthly;formula+=' Grouped by invoice month.';}
 else if(/product/i.test(q)){if(/quantity|unit/i.test(q)){op='top_products_quantity';formula='SUM(signed quantity), grouped by stock code (top 10).';rows=DATA.products_quantity;}else{op='top_products_revenue';rows=DATA.products_revenue;}}
 else if(/countr|region/i.test(q)){op='top_countries_revenue';rows=DATA.countries;}
 else if(/customer/i.test(q)){op='top_customers_revenue';rows=DATA.customers;formula+=' Customer ranking excludes missing customer IDs; raw IDs not displayed.';}
 else if(/return|cancel|negative|refund/i.test(q)){op='cancellation_summary';formula='Independent counts: negative-quantity candidates, C-prefixed invoice rows, and zero-price rows. These groups may overlap; not confirmed refunds.';rows=[{key:'Negative quantity',value:DATA.negative_quantity},{key:'C-prefixed invoice',value:DATA.c_invoice_rows},{key:'Zero-price rows',value:DATA.zero_price}];}
 else if(!/revenue|sale|total|summary|turnover/i.test(q)){return {op:'unsupported',rows:[],formula:'No supported analytic operation for this question.'};}
 else rows=[{key:'Raw signed total',value:DATA.raw_signed_value},{key:'Nonnegative qty value',value:DATA.positive_quantity_value},{key:'Negative qty value',value:DATA.negative_quantity_value}];
 return {op,formula,rows};
}
window.opsDemo={data:DATA,analytics,hybrid};
const $=id=>document.getElementById(id),make=(tag,text,cls)=>{let e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;};
$('count').textContent=DATA.rows.toLocaleString('en-GB');$('revenue').textContent=money(DATA.raw_signed_value);$('returns').textContent=DATA.negative_quantity.toLocaleString('en-GB');$('zero').textContent=DATA.zero_price.toLocaleString('en-GB');
let last=null;
function run(query,mode){
 const host=$('result'),trace=$('trace');host.replaceChildren();trace.replaceChildren();last=null;
 const route=mode==='auto'?(/policy|should|complimentary|rule|free|exemption|duplicate/i.test(query)?'policy':'analytics'):mode;
 function step(t,d){const li=make('li','');li.append(make('strong',t),make('small',d));trace.append(li);}
 step('01 / Route',route==='analytics'?'Deterministic analytics':route==='policy'?'Hybrid sample policy search':'Public procurement lexical search');
 if(route==='analytics'){
 const result=analytics(query);step('02 / Execute',result.op);step('03 / Verify','Aggregated independently over 1,067,371 public rows; both worksheet counts reconciled.');step('04 / Present','Read-only precomputed aggregates, no live query or model call.');
 host.append(make('h3',result.op==='unsupported'?'Unsupported question':result.op.replaceAll('_',' ')));host.append(make('p',result.formula));
 const max=Math.max(1,...result.rows.map(x=>Math.abs(x.value))),units=/quantity|cancellation/.test(result.op);
 for(const row of result.rows){const div=make('div','','barrow'),b=make('div','','bar'),i=make('i','');i.style.width=(Math.abs(row.value)/max*100)+'%';b.append(i);div.append(make('span',row.key),b,make('span',units?row.value.toLocaleString('en-GB'):money(row.value)));host.append(div);}
 host.append(make('small','Raw source aggregates preserve duplicates and adjustments. They are not audited recognized revenue; no causal explanation or profit calculation is inferred.','muted'));
 last={question:query,route,result,dataset:DATA.source,sourceRows:DATA.rows,policy:DATA.policy,workbookSha256:DATA.workbook_sha256};
 } else {
 const results=route==='policy'?hybrid(query):window.citySearch(query);
 step('02 / Rank',route==='policy'?'BM25 + concept-vector similarity, reciprocal rank fusion (demo)':'BM25, question-aware chunks and transparent expansion');
 step('03 / Check','Candidate passages are not verified answers. A human must inspect the source.');step('04 / Present','Exact source passages shown below; no generative answer claimed.');
 host.append(make('h3',results.length?'Candidate source evidence':'No matching evidence'));
 for(const p of results){
 const h=make('div','','hit');
 if(route==='policy'){h.append(make('strong',p.title+' · '+p.id),make('p',p.body),make('small','BM25 '+p.bm25.toFixed(2)+' / concept '+p.semantic.toFixed(2)+' / fused '+p.fusion.toFixed(4),'muted'));}
 else{h.append(make('strong',window.cityIdentifier(p)),make('p',p.body.slice(0,1600)+(p.body.length>1600?' … (excerpt; consult original PDF)':'')),make('small','Ranked public source; physical page and Q&A number.','muted'));}
 host.append(h);}
 last={question:query,route,results:results.map(p=>({source:p.source||p.id,page:p.page||null,label:p.label||p.title,passage:p.body,score:p.score??p.fusion})),warning:'Candidate evidence, not a verified answer'};
 }
 $('export').disabled=false;
}
$('form').addEventListener('submit',e=>{e.preventDefault();const q=$('prompt').value.trim();if(q)run(q,$('mode').value);});
document.querySelectorAll('[data-q]').forEach(b=>b.addEventListener('click',()=>{$('prompt').value=b.dataset.q;$('mode').value=b.dataset.mode;run(b.dataset.q,b.dataset.mode)}));
$('export').addEventListener('click',()=>{if(!last)return;const url=URL.createObjectURL(new Blob([JSON.stringify(last,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='opspilot-demo-evidence.json';a.click();URL.revokeObjectURL(url);});
