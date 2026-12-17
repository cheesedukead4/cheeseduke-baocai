const KEY='campaign_material_system_v1';
let db={"materials":[{"id":"mat1","code":"","name":"金鑽盒","category":"盒子","unit":"個","safety":0},{"id":"mat2","code":"","name":"金鑽蓋","category":"盒子","unit":"個","safety":0},{"id":"mat3","code":"","name":"袖套盒","category":"盒子","unit":"個","safety":0},{"id":"mat4","code":"","name":"袖套","category":"盒子","unit":"個","safety":0},{"id":"mat5","code":"","name":"濃蛋捲盒","category":"盒子","unit":"個","safety":0},{"id":"mat6","code":"","name":"濃蛋捲袖套","category":"盒子","unit":"個","safety":0}],"products":[{"id":"dbprod1","code":"","name":"乳酪費","category":"單條"},{"id":"dbprod2","code":"","name":"鳳費","category":"單條"},{"id":"dbprod3","code":"","name":"草費","category":"單條"},{"id":"dbprod4","code":"","name":"乳酪蛋捲","category":"單條"},{"id":"dbprod5","code":"","name":"花生蛋捲","category":"單條"},{"id":"dbprod6","code":"","name":"鳳費5入","category":"禮盒"},{"id":"dbprod7","code":"","name":"草費5入","category":"禮盒"},{"id":"dbprod8","code":"","name":"乳酪費5入","category":"禮盒"},{"id":"dbprod9","code":"","name":"鳳費8入","category":"禮盒"},{"id":"dbprod10","code":"","name":"草費+乳酪費8入","category":"禮盒"},{"id":"dbprod11","code":"","name":"草費8入","category":"禮盒"},{"id":"dbprod12","code":"","name":"鳳費+草費8入","category":"禮盒"},{"id":"dbprod13","code":"","name":"柑費8入","category":"禮盒"},{"id":"dbprod14","code":"","name":"鳳費+乳酪費8入","category":"禮盒"},{"id":"dbprod15","code":"","name":"鳳費+乳酪費8入|客製腰封","category":"禮盒"},{"id":"dbprod16","code":"","name":"乳酪費8入","category":"禮盒"},{"id":"dbprod17","code":"","name":"乳酪蛋捲10入","category":"禮盒"},{"id":"dbprod18","code":"","name":"花生蛋捲10入","category":"禮盒"},{"id":"dbprod19","code":"","name":"蛋捲乳5+花5","category":"禮盒"},{"id":"dbprod20","code":"","name":"鳳+乳+草費3入","category":"禮盒"},{"id":"dbprod21","code":"","name":"鳳費+乳費4入","category":"禮盒"}],"recipes":[{"id":"rec1","productId":"dbprod6","materialId":"mat1","qty":1.0},{"id":"rec2","productId":"dbprod6","materialId":"mat2","qty":1.0},{"id":"rec3","productId":"dbprod7","materialId":"mat1","qty":1.0},{"id":"rec4","productId":"dbprod7","materialId":"mat2","qty":1.0},{"id":"rec5","productId":"dbprod8","materialId":"mat1","qty":1.0},{"id":"rec6","productId":"dbprod8","materialId":"mat2","qty":1.0},{"id":"rec7","productId":"dbprod9","materialId":"mat3","qty":1.0},{"id":"rec8","productId":"dbprod9","materialId":"mat4","qty":1.0},{"id":"rec9","productId":"dbprod10","materialId":"mat3","qty":1.0},{"id":"rec10","productId":"dbprod10","materialId":"mat4","qty":1.0},{"id":"rec11","productId":"dbprod11","materialId":"mat3","qty":1.0},{"id":"rec12","productId":"dbprod11","materialId":"mat4","qty":1.0},{"id":"rec13","productId":"dbprod12","materialId":"mat3","qty":1.0},{"id":"rec14","productId":"dbprod12","materialId":"mat4","qty":1.0},{"id":"rec15","productId":"dbprod13","materialId":"mat3","qty":1.0},{"id":"rec16","productId":"dbprod13","materialId":"mat4","qty":1.0},{"id":"rec17","productId":"dbprod14","materialId":"mat3","qty":1.0},{"id":"rec18","productId":"dbprod14","materialId":"mat4","qty":1.0},{"id":"rec19","productId":"dbprod15","materialId":"mat3","qty":1.0},{"id":"rec20","productId":"dbprod16","materialId":"mat3","qty":1.0},{"id":"rec21","productId":"dbprod16","materialId":"mat4","qty":1.0},{"id":"rec22","productId":"dbprod17","materialId":"mat5","qty":1.0},{"id":"rec23","productId":"dbprod17","materialId":"mat6","qty":1.0},{"id":"rec24","productId":"dbprod18","materialId":"mat5","qty":1.0},{"id":"rec25","productId":"dbprod18","materialId":"mat6","qty":1.0},{"id":"rec26","productId":"dbprod19","materialId":"mat5","qty":1.0},{"id":"rec27","productId":"dbprod19","materialId":"mat6","qty":1.0}],"campaigns":[],"stock":[],"components":[{"id":"comp1","productId":"dbprod6","componentProductId":"dbprod2","qty":5.0},{"id":"comp2","productId":"dbprod7","componentProductId":"dbprod3","qty":5.0},{"id":"comp3","productId":"dbprod8","componentProductId":"dbprod1","qty":5.0},{"id":"comp4","productId":"dbprod9","componentProductId":"dbprod2","qty":8.0},{"id":"comp5","productId":"dbprod10","componentProductId":"dbprod1","qty":4.0},{"id":"comp6","productId":"dbprod10","componentProductId":"dbprod3","qty":4.0},{"id":"comp7","productId":"dbprod11","componentProductId":"dbprod3","qty":8.0},{"id":"comp8","productId":"dbprod12","componentProductId":"dbprod2","qty":4.0},{"id":"comp9","productId":"dbprod12","componentProductId":"dbprod3","qty":4.0},{"id":"comp10","productId":"dbprod14","componentProductId":"dbprod2","qty":4.0},{"id":"comp11","productId":"dbprod14","componentProductId":"dbprod1","qty":4.0},{"id":"comp12","productId":"dbprod15","componentProductId":"dbprod2","qty":4.0},{"id":"comp13","productId":"dbprod15","componentProductId":"dbprod1","qty":4.0},{"id":"comp14","productId":"dbprod16","componentProductId":"dbprod1","qty":8.0},{"id":"comp15","productId":"dbprod17","componentProductId":"dbprod4","qty":10.0},{"id":"comp16","productId":"dbprod18","componentProductId":"dbprod5","qty":10.0},{"id":"comp17","productId":"dbprod19","componentProductId":"dbprod4","qty":5.0},{"id":"comp18","productId":"dbprod19","componentProductId":"dbprod5","qty":5.0},{"id":"comp19","productId":"dbprod20","componentProductId":"dbprod2","qty":1.0},{"id":"comp20","productId":"dbprod20","componentProductId":"dbprod1","qty":1.0},{"id":"comp21","productId":"dbprod20","componentProductId":"dbprod3","qty":1.0},{"id":"comp22","productId":"dbprod21","componentProductId":"dbprod2","qty":2.0},{"id":"comp23","productId":"dbprod21","componentProductId":"dbprod1","qty":2.0}],
 homeOrder:{material:[],single:[],gift:[]}
};
let editMaterial=null,editProduct=null;
const id=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const n=v=>Number(v)||0;

let currentGenericEdit=null;
function openGenericEdit(kind,recordId){
 currentGenericEdit={kind,recordId};
 let title='',fields=[];
 if(kind==='single'||kind==='gift'){
   let x=db.products.find(x=>x.id===recordId);if(!x)return;
   title=kind==='single'?'編輯單條資料':'編輯禮盒資料';
   fields=[
    ['code',kind==='single'?'單條編號':'禮盒編號','text',x.code||''],
    ['name',kind==='single'?'單條名稱':'禮盒名稱','text',x.name||'']
   ];
 }else if(kind==='formulaProduct'){
   let x=(db.components||[]).find(x=>x.id===recordId);if(!x)return;
   title='編輯單條內容物配方';
   fields=[['productId','禮盒','selectGift',x.productId],['componentProductId','單條內容物','selectSingle',x.componentProductId],['qty','每份用量','number',x.qty]];
 }else if(kind==='formulaMaterial'){
   let x=(db.recipes||[]).find(x=>x.id===recordId);if(!x)return;
   title='編輯包材配方';
   fields=[['productId','禮盒','selectGift',x.productId],['materialId','包材','selectMaterial',x.materialId],['qty','每份用量','number',x.qty]];
 }else if(kind==='campaign'){
   let x=db.campaigns.find(x=>x.id===recordId);if(!x)return;
   title='編輯檔期需求';
   fields=[['name','檔期名稱','text',x.name],['date','日期','date',x.date||''],['productId','禮盒','selectGift',x.productId],['qty','需求數量','number',x.qty]];
 }else if(kind==='stock'){
   let x=db.stock.find(x=>x.id===recordId);if(!x)return;
   title='編輯庫存異動';
   fields=[['date','日期','date',x.date||''],['materialId','包材','selectMaterial',x.materialId],['type','類型','selectStockType',x.type],['qty','數量','number',x.qty]];
 }else return;
 genericEditTitle.textContent=title;
 genericEditFields.innerHTML=fields.map(f=>editFieldHTML(...f)).join('');
 genericEditMask.classList.add('show');
}
function editFieldHTML(key,label,type,value){
 let control='';
 if(type==='selectGift'){
   control=`<select data-key="${key}">${db.products.filter(x=>x.category!=='單條').map(x=>`<option value="${x.id}" ${x.id===value?'selected':''}>${x.name}</option>`).join('')}</select>`;
 }else if(type==='selectSingle'){
   control=`<select data-key="${key}">${db.products.filter(x=>x.category==='單條').map(x=>`<option value="${x.id}" ${x.id===value?'selected':''}>${x.name}</option>`).join('')}</select>`;
 }else if(type==='selectMaterial'){
   control=`<select data-key="${key}">${db.materials.filter(x=>matActive(x)||x.id===value).map(x=>`<option value="${x.id}" ${x.id===value?'selected':''}>${x.name}</option>`).join('')}</select>`;
 }else if(type==='selectStockType'){
   control=`<select data-key="${key}"><option value="in" ${value==='in'?'selected':''}>進貨</option><option value="out" ${value==='out'?'selected':''}>領用／出庫</option><option value="adjust" ${value==='adjust'?'selected':''}>盤點調整</option></select>`;
 }else control=`<input data-key="${key}" type="${type}" ${type==='number'?'step="0.01"':''} value="${String(value??'').replace(/"/g,'&quot;')}">`;
 return `<label>${label}${control}</label>`;
}
function closeGenericEdit(){genericEditMask.classList.remove('show');currentGenericEdit=null}
// 改品號（禮盒、單條共用）：品號不能空白、不能和別的禮盒／單條重複；業績預估的資料是用品號存的，所以一併搬到新品號（異動紀錄的品號也跟著改）。
// 回傳 { ok, msg }。其他以品項 id 存的資料（配方、叫貨、折扣、上架…）不受影響；訂單、入口網站現貨／訂單是用「品號」對的，新品號要和它們一致才對得到。
function renameProductCode(p, newCode){
 newCode=String(newCode==null?'':newCode).trim();
 const old=String(p.code||'').trim();
 if(newCode===old)return {ok:true,same:true};
 if(!newCode)return {ok:false,msg:'品號不能空白'};
 const clash=db.products.find(x=>x!==p&&String(x.code||'').trim().toLowerCase()===newCode.toLowerCase());
 if(clash)return {ok:false,msg:'品號「'+newCode+'」已經有「'+(clash.name||'')+'」在用了'};
 const oldKey=String(old||p.id),newKey=newCode,sf=db.salesForecastV5;
 if(sf&&sf.rows){
   if(oldKey!==newKey&&sf.rows[newKey])return {ok:false,msg:'業績預估裡已經有品號「'+newKey+'」的資料，不能改成這個品號'};
   if(sf.rows[oldKey]&&oldKey!==newKey){sf.rows[newKey]=sf.rows[oldKey];delete sf.rows[oldKey];}
 }
 if(Array.isArray(db.forecastChanges))db.forecastChanges.forEach(e=>{if(e&&String(e.code)===oldKey)e.code=newKey;});
 p.code=newCode;
 return {ok:true,old:old,moved:!!(sf&&sf.rows&&sf.rows[newKey])};
}
// 列表上直接改品號
function updateProductCode(pid, input){
 const p=db.products.find(x=>x.id===pid);if(!p)return;
 const old=String(p.code||'').trim(),nv=String(input.value||'').trim();
 if(nv===old)return;
 if(!nv){alert('品號不能空白');input.value=old;return;}
 if(!confirm('要把品號「'+(old||'（無）')+'」改成「'+nv+'」嗎？\n\n• 業績預估這個品項的資料會一起搬到新品號。\n• 過去訂單、入口網站的現貨與訂單是用「品號」對應的，新品號要和它們一致才對得到；已經匯入的過去訂單不會跟著改。')){input.value=old;return;}
 const r=renameProductCode(p,nv);
 if(!r.ok){alert(r.msg);input.value=old;return;}
 persist();
 try{render();}catch(e){console.warn(e);}
 try{if(typeof renderSalesForecast==='function')renderSalesForecast();}catch(e){}
 if(window.cmsToast)window.cmsToast('品號已改成 '+nv);
}
// 列表上直接改名稱（禮盒、單條共用）：名稱不能空白；其他資料都是用品項本身（id）存的，不受影響。
// 但系統會看名稱判斷：有「蛋捲」算蛋捲（進貨比例、費雪／蛋捲分開）、「5入」「8入」「10入」判斷規格、名稱和單條一樣的禮盒當成單條——改名時要留意。
function attrEsc(t){return String(t==null?'':t).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');}
function updateProductName(pid, input){
 const p=db.products.find(x=>x.id===pid);if(!p)return;
 const old=String(p.name||''),nv=String(input.value||'').trim();
 if(nv===old)return;
 if(!nv){alert('名稱不能空白');input.value=old;return;}
 const warn=(/蛋捲/.test(old)!==/蛋捲/.test(nv))||(/(\d+)\s*入/.exec(old)||[])[1]!==(/(\d+)\s*入/.exec(nv)||[])[1];
 if(warn&&!confirm('名稱裡的「蛋捲」或「入」數和原本不一樣。\n\n系統會看名稱判斷蛋捲／費雪、5入／8入／10入規格（進貨比例、業績預估的費雪蛋捲拆分、規格篩選都會跟著變）。\n\n確定要把「'+old+'」改成「'+nv+'」嗎？')){input.value=old;return;}
 p.name=nv;
 persist();
 try{render();}catch(e){console.warn(e);}
 if(window.cmsToast)window.cmsToast('名稱已改成 '+nv);
}
function saveGenericEdit(){
 if(!currentGenericEdit)return;
 let vals={};genericEditFields.querySelectorAll('[data-key]').forEach(el=>vals[el.dataset.key]=el.type==='number'?n(el.value):el.value.trim());
 let {kind,recordId}=currentGenericEdit;
 if((kind==='single'||kind==='gift')&&!vals.name)return alert('名稱不可空白');
 if(kind==='single'||kind==='gift'){
   let x=db.products.find(x=>x.id===recordId);
   if(String(vals.code||'').trim()!==String(x.code||'').trim()){const rr=renameProductCode(x,vals.code);if(!rr.ok)return alert(rr.msg);}
   Object.assign(x,{name:vals.name,category:kind==='single'?'單條':'禮盒'});
 }else if(kind==='formulaProduct'){
   let x=db.components.find(x=>x.id===recordId);Object.assign(x,{productId:vals.productId,componentProductId:vals.componentProductId,qty:vals.qty});
 }else if(kind==='formulaMaterial'){
   let x=db.recipes.find(x=>x.id===recordId);Object.assign(x,{productId:vals.productId,materialId:vals.materialId,qty:vals.qty});
 }else if(kind==='campaign'){
   let x=db.campaigns.find(x=>x.id===recordId);Object.assign(x,{name:vals.name,date:vals.date,productId:vals.productId,qty:vals.qty});
 }else if(kind==='stock'){
   let x=db.stock.find(x=>x.id===recordId);Object.assign(x,{date:vals.date,materialId:vals.materialId,type:vals.type,qty:vals.qty});
 }
 closeGenericEdit();persist();
}


function applyGiftCodeMigration(){
 if(db.giftCodeMigrationOnce==='v1')return; // 只在第一次搬資料時執行，之後保留使用者修改的編號
 const codeMap={"鳳費5入": "CO-43", "鳳費8入": "CO-42", "草費+乳酪費8入": "CO-67", "乳酪費5入": "CO-80", "草費5入": "CO-83", "草費8入": "CO-84", "鳳費+草費8入": "CO-89", "柑費8入": "CO-73", "鳳費+乳酪費8入": "CO-99", "乳酪蛋捲10入": "CO-A2", "花生蛋捲10入": "CO-A3", "蛋捲乳5+花5": "CO-A4", "鳳+乳+草費3入": "CO-A5", "乳酪費8入": "CO-A6", "鳳費+乳費4入": "CO-A7"};
 let changed=false;
 db.products.forEach(p=>{
   if(p.category!=='單條' && codeMap[p.name] && p.code!==codeMap[p.name]){
     p.code=codeMap[p.name]; changed=true;
   }
 });
 db.giftCodeMigrationOnce='v1';
 try{localStorage.setItem(KEY,JSON.stringify(db));}catch(e){}
}


function ensureInitialStock(){
 if(!Array.isArray(db.initialStock))db.initialStock=[];
 // 舊版 qty 自動轉為 total；保留相容性
 db.initialStock.forEach(x=>{
   if(x.total==null && x.qty!=null)x.total=Number(x.qty)||0;
   if(x.unfolded==null)x.unfolded=0;
   if(x.folded==null)x.folded=0;
 });
}
function initialRecord(itemId){
 ensureInitialStock();
 return db.initialStock.find(x=>String(x.itemType||'material')==='material'&&String(x.itemId)===String(itemId));
}
function initialQty(itemType,itemId){
 if(itemType!=='material')return 0;
 const x=initialRecord(itemId);
 return x?Number(x.total!=null?x.total:x.qty)||0:0;
}
function movementQty(itemType,itemId){
 return (db.stock||[]).reduce((sum,x)=>{
   const xt=x.itemType||'material', xid=x.itemId||x.materialId;
   if(xt!==itemType||String(xid)!==String(itemId))return sum;
   const q=Number(x.qty)||0;
   return sum+(x.type==='out'?-q:q);
 },0);
}
function currentItemStock(itemType,itemId){
 return initialQty(itemType,itemId)+movementQty(itemType,itemId);
}
function renderInitialStock(){
 ensureInitialStock();
 const body=document.getElementById('initialStockBody');
 if(!body)return;
 const mats=Array.isArray(db.materials)?db.materials:[];
 body.innerHTML=mats.length?mats.map(m=>{
   const x=initialRecord(m.id)||{};
   const unfolded=Number(x.unfolded)||0, folded=Number(x.folded)||0;
   return `<tr><td class="initial-name">${m.name||''}</td>
    <td class="initial-total" data-total-id="${m.id}">${unfolded+folded}</td>
    <td><input class="initial-num" type="number" min="0" step="1" data-id="${m.id}" data-field="unfolded" value="${unfolded}" oninput="updateInitialTotal('${m.id}')" disabled></td>
    <td><input class="initial-num" type="number" min="0" step="1" data-id="${m.id}" data-field="folded" value="${folded}" oninput="updateInitialTotal('${m.id}')" disabled></td></tr>`;
 }).join(''):'<tr><td colspan="4" class="empty">尚無包材資料，請先至「包材資料」新增品項</td></tr>';
 initialStockEditing=false;
 const eb=document.getElementById('initialEditBtn'),sb=document.getElementById('initialSaveBtn'),st=document.getElementById('initialLockStatus');
 if(eb)eb.style.display=mats.length?'inline-flex':'none';
 if(sb)sb.style.display='none';
 if(st)st.textContent=mats.length?'🔒 數字已鎖定':'';
}
let initialStockEditing=false;
function setInitialStockEdit(editing){
 const body=document.getElementById('initialStockBody');
 if(!body)return;
 if(!body.querySelector('.initial-num'))renderInitialStock();
 initialStockEditing=!!editing;
 document.querySelectorAll('#initialStockBody .initial-num').forEach(inp=>inp.disabled=!initialStockEditing);
 const eb=document.getElementById('initialEditBtn'),sb=document.getElementById('initialSaveBtn'),st=document.getElementById('initialLockStatus');
 if(eb)eb.style.display=initialStockEditing?'none':'inline-flex';
 if(sb)sb.style.display=initialStockEditing?'inline-flex':'none';
 if(st)st.textContent=initialStockEditing?'✏️ 編輯中':'🔒 數字已鎖定';
}
function updateInitialTotal(itemId){
 const inputs=[...document.querySelectorAll(`#initialStockBody .initial-num[data-id="${itemId}"]`)];
 let unfolded=0,folded=0;
 inputs.forEach(inp=>{
   if(inp.dataset.field==='unfolded')unfolded=Math.max(0,Number(inp.value)||0);
   if(inp.dataset.field==='folded')folded=Math.max(0,Number(inp.value)||0);
 });
 const cell=document.querySelector(`#initialStockBody [data-total-id="${itemId}"]`);
 if(cell)cell.textContent=unfolded+folded;
}
function saveAllInitialStock(){
 const inputs=[...document.querySelectorAll('#initialStockBody .initial-num')];
 if(!inputs.length){renderInitialStock();return;}
 const grouped={};
 inputs.forEach(inp=>{const id=String(inp.dataset.id),f=inp.dataset.field;if(!grouped[id])grouped[id]={itemType:'material',itemId:id,total:0,unfolded:0,folded:0,qty:0};grouped[id][f]=Math.max(0,Number(inp.value)||0);});
 Object.values(grouped).forEach(x=>{x.total=(Number(x.unfolded)||0)+(Number(x.folded)||0);x.qty=x.total;});
 db.initialStock=Object.values(grouped);
 try{localStorage.setItem(KEY,JSON.stringify(db));}catch(e){console.error(e);}
 renderInitialStock();
 try{renderDashboard();}catch(e){}
 const st=document.getElementById('initialLockStatus');if(st)st.textContent='✓ 已儲存並鎖定';
}

function load(){
 ensureInitialStock();
 try{
   let saved=JSON.parse(localStorage.getItem(KEY));
   if(saved&&!saved.components)saved.components=db.components||[];
   if(saved&&((saved.products||[]).length||(saved.materials||[]).length||(saved.campaigns||[]).length||(saved.stock||[]).length)){
     db=saved;
   }else{
     localStorage.setItem(KEY,JSON.stringify(db));
   }
 }catch(e){}
 ensureHomeOrder();
 applyGiftCodeMigration();
 render();
}
function persist(){localStorage.setItem(KEY,JSON.stringify(db));render()}
function del(arr,i){if(confirm('確定刪除這筆資料嗎？')){db[arr]=db[arr].filter(x=>x.id!==i);if(arr==='materials')db.recipes=db.recipes.filter(x=>x.materialId!==i);if(arr==='products'){db.recipes=db.recipes.filter(x=>x.productId!==i);db.campaigns=db.campaigns.filter(x=>x.productId!==i);db.components=(db.components||[]).filter(x=>x.productId!==i&&x.componentProductId!==i)}persist()}}

// ---- 包材上架／下架／封存 ----
// 沒有 status＝上架。下架（off）：停用，不出現在配方等選單、快速輸入、盤點；封存（archived）：關閉，也不列在首頁，只在包材資料的「已封存」看得到。
// 封存前要檢查：還被現有（進行中）或未來（規劃中）檔期的禮盒配方用到就不能封存，要先從那些配方移除或換成別的包材。
function matActive(m){return !!m&&(!m.status||m.status==='active');}
function materialUsage(mid){
 const out=[],ids=String(mid),prods=db.products||[],pname=id=>(prods.find(p=>String(p.id)===String(id))||{}).name||'（已刪除的禮盒）';
 (db.seasons||[]).filter(s=>s&&(s.status==='active'||s.status==='planning')).forEach(s=>{
   let rows,set=null;
   if(s.status==='active'){rows=db.recipes||[];set=new Set(prods.filter(p=>p.isListedCurrent===true).map(p=>String(p.id)));}
   else{rows=(db.seasonRecipes&&db.seasonRecipes[s.id])||[];set=Array.isArray(s.items)&&s.items.length?new Set(s.items.map(String)):null;}
   rows.forEach(r=>{if(r&&String(r.materialId)===ids&&(!set||set.has(String(r.productId))))out.push({season:s.name||'（未命名檔期）',status:s.status,product:pname(r.productId)});});
 });
 return out;
}
function usageText(use){
 const by={};use.forEach(u=>{(by[u.season]=by[u.season]||{status:u.status,list:[]}).list.push(u.product);});
 return Object.keys(by).map(k=>'・'+k+'（'+(by[k].status==='active'?'進行中':'規劃中')+'）：'+Array.from(new Set(by[k].list)).slice(0,6).join('、')+(by[k].list.length>6?' 等':'')).join('\n');
}
function toggleMaterialStatus(id,input){
 const m=db.materials.find(x=>x.id===id);if(!m)return;
 const turnOff=!input.checked;
 if(turnOff){
   const use=materialUsage(id);
   if(use.length&&!confirm('「'+m.name+'」還在這些現有或未來檔期的禮盒配方使用：\n'+usageText(use)+'\n\n下架後，這些配方照常計算，但新增配方、快速輸入、盤點的選單不會再出現這個包材。確定要下架嗎？')){input.checked=true;return;}
 }
 m.status=turnOff?'off':'active';
 persist();
}
function archiveMaterial(id){
 const m=db.materials.find(x=>x.id===id);if(!m)return;
 const use=materialUsage(id);
 if(use.length){alert('「'+m.name+'」還在這些現有或未來檔期的禮盒配方使用，不能封存：\n'+usageText(use)+'\n\n請先從這些檔期的配方移除，或換成別的包材，再回來封存。');return;}
 if(!confirm('要把「'+m.name+'」封存（關閉）嗎？\n封存後不會再出現在選單、快速輸入、盤點與首頁的日常操作清單，資料與庫存紀錄都保留，之後可以在「已封存」找到並還原。'))return;
 m.status='archived';m.archivedAt=Date.now();
 persist();
}
function restoreMaterial(id){
 const m=db.materials.find(x=>x.id===id);if(!m)return;
 m.status='active';delete m.archivedAt;
 persist();
}
function renderMatList(){
 const body=document.getElementById('matBody');if(!body)return;
 const f=(document.getElementById('matStatusFilter')||{}).value||'live';
 const st=x=>x.status||'active';
 const list=db.materials.filter(x=>f==='all'?true:f==='live'?st(x)!=='archived':f==='active'?st(x)==='active':f==='off'?st(x)==='off':st(x)==='archived');
 body.innerHTML=list.length?list.map(x=>{
   const s=st(x),arch=s==='archived';
   const cell=arch?'<span class="pill">已封存</span> <button onclick="restoreMaterial(\''+x.id+'\')">還原</button>':'<label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer"><input type="checkbox" '+(s==='active'?'checked':'')+' onchange="toggleMaterialStatus(\''+x.id+'\',this)"><span>'+(s==='active'?'上架':'下架')+'</span></label>';
   return `<tr${arch?' style="opacity:.65"':''}><td>${x.code||''}</td><td>${x.name}</td><td>${x.category||'單條'}</td><td>${x.unit||''}</td><td class=num>${x.safety}</td><td>${cell}</td><td><button onclick="editMat('${x.id}')">編輯</button> ${arch?'':`<button onclick="archiveMaterial('${x.id}')">封存</button> `}<button onclick="del('materials','${x.id}')">刪除</button></td></tr>`;
 }).join(''):'<tr><td colspan=7 class=empty>'+(db.materials.length?'這個狀態沒有包材':'尚無包材資料')+'</td></tr>';
}
function saveMaterial(){let code=mCode.value.trim(),name=mName.value.trim();if(!name)return alert('請輸入包材名稱');if(editMaterial){let x=db.materials.find(x=>x.id===editMaterial);Object.assign(x,{code,name,category:mCategory.value,unit:mUnit.value.trim(),safety:n(mSafety.value)})}else db.materials.push({id:id(),code,name,category:mCategory.value,unit:mUnit.value.trim(),safety:n(mSafety.value)});clearMaterialForm();persist()}
function clearMaterialForm(){editMaterial=null;mCode.value=mName.value=mUnit.value='';mCategory.value='單條';mSafety.value=0}
function editMat(i){
 let x=db.materials.find(x=>x.id===i);if(!x)return;
 editMaterial=i;
 emCode.value=x.code||'';emName.value=x.name||'';emCategory.value=x.category||'單條';emUnit.value=x.unit||'';emSafety.value=x.safety||0;
 materialEditMask.classList.add('show');
}
function closeMaterialModal(){materialEditMask.classList.remove('show');editMaterial=null}
function saveMaterialModal(){
 if(!editMaterial)return;
 let x=db.materials.find(x=>x.id===editMaterial);if(!x)return;
 let name=emName.value.trim();if(!name)return alert('請輸入包材名稱');
 Object.assign(x,{code:emCode.value.trim(),name,category:emCategory.value,unit:emUnit.value.trim(),safety:n(emSafety.value)});
 materialEditMask.classList.remove('show');editMaterial=null;persist();
}

let editSingle=null;
function saveSingle(){
 let code=sgCode.value.trim(),name=sgName.value.trim();
 if(!name)return alert('請輸入單條名稱');
 if(editSingle){
   let x=db.products.find(x=>x.id===editSingle);
   if(x)Object.assign(x,{code,name,category:'單條'});
 }else db.products.push({id:id(),code,name,category:'單條'});
 clearSingleForm();persist();
}
function clearSingleForm(){editSingle=null;sgCode.value='';sgName.value=''}
function editSingleItem(i){openGenericEdit('single',i)}
function deleteSingleItem(i){
 if(!confirm('確定刪除這筆單條資料嗎？相關禮盒內容物配方也會一併刪除。'))return;
 db.products=db.products.filter(x=>x.id!==i);
 db.components=(db.components||[]).filter(x=>x.productId!==i&&x.componentProductId!==i);
 db.campaigns=db.campaigns.filter(x=>x.productId!==i);
 db.recipes=db.recipes.filter(x=>x.productId!==i);
 persist();
}



// 折扣成數的初始值（8.5＝8.5 折）：新增禮盒時帶入表單；2026/11/04 統一改成這組數字（見 applyDefaultGiftDiscountsOnce）。之後都可以在禮盒資料自行修改
var GIFT_DISCOUNT_DEFAULTS={discount:9,discountWeb:8.5,discountCeo:8.5,discountChannel:7.5};
function renderGiftListTables(){
 const body=document.getElementById('prodBody'),other=document.getElementById('prodBodyOther');if(!body||!other)return;
 const all=db.products.filter(x=>(x.category||'禮盒')!=='單條')
  .sort((a,b)=>(a.code||'').localeCompare((b.code||''),'zh-TW',{numeric:true,sensitivity:'base'}));
 const row=x=>{
   let comps=(db.components||[]).filter(r=>r.productId===x.id);
   let mats=(db.recipes||[]).filter(r=>r.productId===x.id);
   let ctext=comps.length?comps.map(r=>`${prodName(r.componentProductId)} ×${r.qty}`).join('、'):'尚未設定';
   let mtext=mats.length?mats.map(r=>`${matName(r.materialId)} ×${r.qty}`).join('、'):'尚未設定';
   return `<tr><td><input class="gift-inline-price" type="text" style="width:92px;text-align:left" aria-label="${x.name}品號" value="${String(x.code||'').replace(/"/g,'&quot;')}" onchange="updateProductCode('${x.id}',this)" placeholder="品號"></td><td><input class="gift-inline-price" type="text" style="width:100%;min-width:150px;text-align:left;font-weight:700" aria-label="${attrEsc(x.name)}名稱" value="${attrEsc(x.name)}" onchange="updateProductName('${x.id}',this)" placeholder="名稱"></td><td><input class="gift-inline-price" type="number" min="0" step="1" aria-label="${x.name}售價" value="${x.price==null?'':Number(x.price)}" onchange="updateGiftListPrice('${x.id}',this)" placeholder="售價"></td><td><div class="gift-disc-grid">${GIFT_DISCOUNTS.map(f=>`<label class="gift-disc-item"><span>${f[1]}</span><input class="gift-inline-price" type="number" min="0.1" max="10" step="0.1" aria-label="${x.name}${f[1]}折扣成數" value="${x[f[0]]==null?'':Number(x[f[0]])}" onchange="updateGiftListDiscount('${x.id}','${f[0]}',this)" placeholder="不打折"></label>`).join('')}</div><div class="small" data-disc-note="${x.id}">${giftDiscountNote(x)}</div></td><td><label class="gift-inline-listed"><input type="checkbox" ${x.isListedCurrent===true?'checked':''} onchange="updateGiftListPublished('${x.id}',this)"> 本期上架</label></td><td>${ctext}</td><td>${mtext}</td><td><button onclick="toggleInlineGiftRecipe('${x.id}')">配方編輯</button> <button onclick="copyGiftFull('${x.id}')">複製</button> <button onclick="deleteGiftFull('${x.id}')">刪除</button></td></tr><tr class="inline-gift-recipe-row" id="inline-gift-${x.id}" style="display:none"><td colspan="8"><div class="inline-gift-recipe-wrap"></div></td></tr>`;
 };
 const on=all.filter(x=>x.isListedCurrent===true),off=all.filter(x=>x.isListedCurrent!==true);
 body.innerHTML=on.length?on.map(row).join(''):'<tr><td colspan="8" class="empty">目前沒有上架的禮盒（到下方勾選「本期上架」）</td></tr>';
 other.innerHTML=off.length?off.map(row).join(''):'<tr><td colspan="8" class="empty">沒有未上架的禮盒</td></tr>';
 const c1=document.getElementById('giftListedCount'),c2=document.getElementById('giftOtherCount');
 if(c1)c1.textContent='（'+on.length+' 個）';if(c2)c2.textContent='（'+off.length+' 個）';
}
function togglePanel(panelId,btn){
 const panel=document.getElementById(panelId);if(!panel)return;
 panel.classList.toggle('collapsed');
 const closed=panel.classList.contains('collapsed');
 if(btn)btn.textContent=closed?'展開':'收合';
}
function expandPanel(panelId){
 const panel=document.getElementById(panelId);if(!panel)return;
 panel.classList.remove('collapsed');
 const btn=panel.querySelector('.collapse-btn');if(btn)btn.textContent='收合';
}

let editGiftWithFormula=null;

function updateGiftFormulaItem(row,selected){
 const t=document.getElementById('gfType'+row), el=document.getElementById('gfItem'+row);
 if(!t||!el)return;
 const keep=selected!==undefined?selected:el.value;
 const data=t.value==='material'?db.materials.filter(x=>matActive(x)||String(x.id)===String(keep)):db.products.filter(x=>x.category==='單條');
 el.innerHTML='<option value="">請選擇</option>'+data.map(x=>`<option value="${x.id}">${x.name}</option>`).join('');
 if(keep&&[...el.options].some(o=>o.value===keep))el.value=keep;
}
let giftVisibleFormulaRows=1;
function setGiftFormulaRowCount(count){
 giftVisibleFormulaRows=Math.max(1,Math.min(8,Number(count)||1));
 for(let i=1;i<=8;i++){
  const row=document.querySelector('[data-gift-formula-row="'+i+'"]');
  if(row)row.style.display=i<=giftVisibleFormulaRows?'':'none';
 }
 const add=document.getElementById('giftAddFormulaBtn');
 if(add)add.disabled=giftVisibleFormulaRows>=8;
 const countLabel=document.getElementById('giftFormulaCount');
 if(countLabel)countLabel.textContent='目前 '+giftVisibleFormulaRows+' 項（最多 8 項）';
}
function addGiftFormulaRow(){
 if(giftVisibleFormulaRows>=8)return;
 setGiftFormulaRowCount(giftVisibleFormulaRows+1);
 updateGiftFormulaItem(giftVisibleFormulaRows);
}
function initGiftFormulaRows(){
 for(let i=1;i<=8;i++)updateGiftFormulaItem(i);
 setGiftFormulaRowCount(giftVisibleFormulaRows);
}
function clearGiftWithFormula(){
 editGiftWithFormula=null;
 setGiftFormulaRowCount(1);
 pCode.value='';pName.value='';document.getElementById('pPrice').value='';GIFT_DISCOUNTS.forEach(f=>{document.getElementById(f[2]).value=GIFT_DISCOUNT_DEFAULTS[f[0]];}); document.getElementById('giftCurrentListed').checked=false;
 for(let i=1;i<=8;i++){
   document.getElementById('gfType'+i).value='product';
   updateGiftFormulaItem(i,'');
   document.getElementById('gfQty'+i).value='';
 }
}
function collectGiftFormula(){
 const rows=[];
 for(let i=1;i<=8;i++){
   const type=document.getElementById('gfType'+i).value;
   const item=document.getElementById('gfItem'+i).value;
   const raw=document.getElementById('gfQty'+i).value;
   const qty=Number(raw);
   if(!item && raw!=='')throw new Error(`第 ${i} 組尚未選擇品項`);
   if(item && (!Number.isFinite(qty)||qty<=0))throw new Error(`第 ${i} 組請輸入大於 0 的數量`);
   if(item&&qty>0)rows.push({type,item,qty});
 }
 return rows;
}
function saveGiftWithFormula(){
 const code=pCode.value.trim(),name=pName.value.trim();
 if(!name)return alert('請輸入禮盒名稱');
 if(code&&db.products.some(x=>x.id!==editGiftWithFormula&&(x.category||'禮盒')!=='單條'&&String(x.code||'').trim()===code))return alert(`禮盒編號「${code}」已經有了，請換一個編號（複製禮盒時要改成新的編號）`);
 let rows;
 try{rows=collectGiftFormula()}catch(e){return alert(e.message)}
 if(!rows.length && !editGiftWithFormula)return alert('請至少建立一組禮盒配方');
 const priceRaw=document.getElementById('pPrice').value;
 const price=priceRaw===''?null:Number(priceRaw);
 if(price!==null && (!Number.isFinite(price)||price<0))return alert('售價請輸入有效的非負數');
 const disc={};
 for(const f of GIFT_DISCOUNTS){const r=parseGiftDiscount(document.getElementById(f[2]).value);if(!r.ok)return alert(f[1]+'折扣成數請輸入 0.1～10 之間的數字（例：8.5 代表 8.5 折，空白＝不打折）');disc[f[0]]=r.value;}
 const isListedCurrent=document.getElementById('giftCurrentListed').checked;

 let pid=editGiftWithFormula;
 if(pid){
   const p=db.products.find(x=>x.id===pid);
   if(!p)return alert('找不到此禮盒資料');
   Object.assign(p,{code,name,category:'禮盒',price,...disc,isListedCurrent});
 }else{
   pid=id();
   db.products.push({id:pid,code,name,category:'禮盒',price,...disc,isListedCurrent});
 }
 db.components=(db.components||[]).filter(x=>x.productId!==pid);
 db.recipes=(db.recipes||[]).filter(x=>x.productId!==pid);
 rows.forEach(v=>{
   if(v.type==='material')db.recipes.push({id:id(),productId:pid,materialId:v.item,qty:v.qty});
   else db.components.push({id:id(),productId:pid,componentProductId:v.item,qty:v.qty});
 });
 localStorage.setItem(KEY,JSON.stringify(db));
 clearGiftWithFormula();
 render();
 alert(`「${name}」禮盒與配方已儲存，共 ${rows.length} 項配方`);
}
function editGiftFull(pid){
 expandPanel('giftEditorPanel');
 const p=db.products.find(x=>x.id===pid);if(!p)return;
 editGiftWithFormula=pid;
 pCode.value=p.code||'';pName.value=p.name||'';document.getElementById('pPrice').value=p.price??'';GIFT_DISCOUNTS.forEach(f=>{document.getElementById(f[2]).value=p[f[0]]??'';});document.getElementById('giftCurrentListed').checked=(p.isListedCurrent===true);
 for(let i=1;i<=8;i++){
   document.getElementById('gfType'+i).value='product';
   updateGiftFormulaItem(i,'');
   document.getElementById('gfQty'+i).value='';
 }
 const rows=[
   ...(db.components||[]).filter(x=>x.productId===pid).map(x=>({type:'product',item:x.componentProductId,qty:x.qty})),
   ...(db.recipes||[]).filter(x=>x.productId===pid).map(x=>({type:'material',item:x.materialId,qty:x.qty}))
 ].slice(0,8);
 setGiftFormulaRowCount(Math.max(1,rows.length));
 rows.forEach((v,k)=>{
   const i=k+1;
   document.getElementById('gfType'+i).value=v.type;
   updateGiftFormulaItem(i,v.item);
   document.getElementById('gfQty'+i).value=v.qty;
 });
 pCode.scrollIntoView({behavior:'smooth',block:'center'});
}
// 複製禮盒：把品名、售價與配方帶進上方「新增／編輯」表單當新禮盒（編號留空、預設不上架），改完編號按儲存才會建立
function copyGiftFull(pid){
 const src=db.products.find(x=>x.id===pid);if(!src)return;
 editGiftFull(pid);
 editGiftWithFormula=null;
 pCode.value='';
 pName.value=(src.name||'')+'（複製）';
 document.getElementById('giftCurrentListed').checked=false;
 pCode.focus();
}
function deleteGiftFull(pid){
 const p=db.products.find(x=>x.id===pid);
 if(!confirm(`確定刪除「${p?p.name:'此禮盒'}」及其全部配方嗎？`))return;
 db.products=db.products.filter(x=>x.id!==pid);
 db.components=(db.components||[]).filter(x=>x.productId!==pid);
 db.recipes=(db.recipes||[]).filter(x=>x.productId!==pid);
 db.campaigns=db.campaigns.filter(x=>x.productId!==pid);
 localStorage.setItem(KEY,JSON.stringify(db));
 render();
}

function saveProduct(){
 let code=pCode.value.trim(),name=pName.value.trim();
 if(!name)return alert('請輸入禮盒名稱');
 if(editProduct){
   let x=db.products.find(x=>x.id===editProduct);
   Object.assign(x,{code,name,category:'禮盒'});
 }else db.products.push({id:id(),code,name,category:'禮盒'});
 clearProductForm();persist()
}
function clearProductForm(){editProduct=null;pCode.value=pName.value='';pCategory.value='單條'}
function editProd(i){openGenericEdit('gift',i)}
function saveRecipe(){if(!rProduct.value||!rMaterial.value)return alert('請先建立產品及包材');let old=db.recipes.find(x=>x.productId===rProduct.value&&x.materialId===rMaterial.value);if(old)old.qty=n(rQty.value);else db.recipes.push({id:id(),productId:rProduct.value,materialId:rMaterial.value,qty:n(rQty.value)});persist()}

function saveComponent(){
 if(!cpParent.value||!cpChild.value)return alert('請選擇產品與內容物');
 if(cpParent.value===cpChild.value)return alert('產品與內容物不可相同');
 db.components=db.components||[];
 let old=db.components.find(x=>x.productId===cpParent.value&&x.componentProductId===cpChild.value);
 if(old)old.qty=n(cpQty.value);else db.components.push({id:id(),productId:cpParent.value,componentProductId:cpChild.value,qty:n(cpQty.value)});
 persist()
}
function componentDemand(pid){
 let total=0;
 (db.campaigns||[]).forEach(c=>{
   if(c.productId===pid) total+=c.qty;
   (db.components||[]).filter(x=>x.productId===c.productId&&x.componentProductId===pid).forEach(x=>total+=c.qty*x.qty);
 });
 return total;
}




function updateUnifiedItemOptions(row, selectedValue){
 const typeEl=document.getElementById('ufType'+row);
 const itemEl=document.getElementById('ufItem'+row);
 if(!typeEl||!itemEl)return;
 const keep=selectedValue!==undefined ? selectedValue : itemEl.value;
 const data=typeEl.value==='material'
   ? db.materials.filter(x=>matActive(x)||String(x.id)===String(keep))
   : db.products.filter(x=>x.category==='單條');
 itemEl.innerHTML='<option value="">請選擇</option>'+
   data.map(x=>`<option value="${x.id}">${x.name}</option>`).join('');
 if(keep && [...itemEl.options].some(o=>o.value===keep)) itemEl.value=keep;
}
function clearFormulaRows(){
 for(let i=1;i<=6;i++){
   const t=document.getElementById('ufType'+i);
   const q=document.getElementById('ufQty'+i);
   if(t)t.value='product';
   updateUnifiedItemOptions(i,'');
   if(q)q.value='';
 }
}
function loadFormulaEditor(){
 if(!document.getElementById('ufProduct'))return;
 clearFormulaRows();
 const pid=ufProduct.value;
 if(!pid)return;
 const existing=[
   ...(db.components||[]).filter(x=>x.productId===pid).map(x=>({type:'product',item:x.componentProductId,qty:x.qty})),
   ...(db.recipes||[]).filter(x=>x.productId===pid).map(x=>({type:'material',item:x.materialId,qty:x.qty}))
 ].slice(0,6);
 existing.forEach((v,idx)=>{
   const row=idx+1;
   document.getElementById('ufType'+row).value=v.type;
   updateUnifiedItemOptions(row,v.item);
   document.getElementById('ufQty'+row).value=v.qty;
 });
}

function saveUnifiedFormula(){
 const pid=ufProduct && ufProduct.value;
 if(!pid)return alert('請先選擇禮盒');

 const entries=[];
 for(let i=1;i<=6;i++){
   const typeEl=document.getElementById('ufType'+i);
   const itemEl=document.getElementById('ufItem'+i);
   const qtyEl=document.getElementById('ufQty'+i);
   if(!typeEl||!itemEl||!qtyEl)continue;
   const item=itemEl.value;
   const qty=Number(qtyEl.value);
   if(!item && qty>0)return alert(`第 ${i} 組尚未選擇品項`);
   if(item && (!Number.isFinite(qty)||qty<=0))return alert(`第 ${i} 組請輸入大於 0 的數量`);
   if(item&&qty>0)entries.push({type:typeEl.value,item,qty});
 }
 if(!entries.length)return alert('請至少填寫一組配方');

 db.components=(db.components||[]).filter(x=>x.productId!==pid);
 db.recipes=(db.recipes||[]).filter(x=>x.productId!==pid);

 entries.forEach(v=>{
   if(v.type==='material')
     db.recipes.push({id:id(),productId:pid,materialId:v.item,qty:v.qty});
   else
     db.components.push({id:id(),productId:pid,componentProductId:v.item,qty:v.qty});
 });

 localStorage.setItem(KEY,JSON.stringify(db));

 // Render lower list first; it now displays all saved gift formulas.
 try{render();}catch(err){console.error(err);}

 // Restore the edited gift after render rebuilt select options.
 if(window.ufProduct && [...ufProduct.options].some(o=>o.value===pid))ufProduct.value=pid;
 loadFormulaEditor();

 alert(`「${prodName(pid)}」配方已儲存，共 ${entries.length} 項`);
}

function selectGiftFormula(pid){
 if(!window.ufProduct)return;
 if([...ufProduct.options].some(o=>o.value===pid)){
   ufProduct.value=pid;
   loadFormulaEditor();
   ufProduct.scrollIntoView({behavior:'smooth',block:'start'});
 }
}

function deleteUnifiedFormula(type,fid){
 if(!confirm('確定刪除這筆配方嗎？'))return;
 if(type==='material')db.recipes=db.recipes.filter(x=>x.id!==fid);
 else db.components=(db.components||[]).filter(x=>x.id!==fid);
 localStorage.setItem(KEY,JSON.stringify(db));
 try{render();}catch(err){console.error(err);}
 loadFormulaEditor();
}

function saveCampaign(){if(!cName.value.trim()||!cProduct.value)return alert('請輸入檔期名稱並選擇產品');db.campaigns.push({id:id(),name:cName.value.trim(),date:cDate.value,productId:cProduct.value,qty:n(cQty.value)});persist()}

function updateStockItemOptions(selected){
 const type=document.getElementById('sItemType')?.value||'material';
 const el=document.getElementById('sMaterial');if(!el)return;
 const keep=selected!==undefined?selected:el.value;
 const data=type==='single'?db.products.filter(x=>x.category==='單條'):db.materials.filter(x=>matActive(x)||String(x.id)===String(keep));
 el.innerHTML='<option value="">請選擇</option>'+data.map(x=>`<option value="${x.id}">${x.code?x.code+'｜':''}${x.name}</option>`).join('');
 if(keep&&[...el.options].some(o=>o.value===keep))el.value=keep;
}
function stockItemName(x){
 if((x.itemType||'material')==='single'){
   const p=db.products.find(v=>v.id===(x.itemId||x.materialId));
   return p?p.name:'';
 }
 return matName(x.itemId||x.materialId);
}

function saveStock(){
 const date=sDate.value||new Date().toISOString().slice(0,10);
 const itemType=sItemType.value;
 const itemId=sMaterial.value;
 const type=sType.value;
 const qty=Number(sQty.value);
 if(!itemId)return alert('請選擇品項');
 if(!Number.isFinite(qty)||qty<=0)return alert('請輸入正確數量');
 db.stock.push({id:id(),date,itemType,itemId,materialId:itemType==='material'?itemId:'',type,qty});
 persist();
 sQty.value='';
 render();
}
function matName(i){return db.materials.find(x=>x.id===i)?.name||'已刪除'}
function prodName(i){return db.products.find(x=>x.id===i)?.name||'已刪除'}
function stockOf(mid){return currentItemStock('material',mid)}
function demandOf(mid){let total=0;db.campaigns.forEach(c=>{db.recipes.filter(r=>r.productId===c.productId&&r.materialId===mid).forEach(r=>total+=c.qty*r.qty)});return total}
function opts(sel,data,label){let v=sel.value;sel.innerHTML='<option value="">請選擇</option>'+data.map(x=>`<option value="${x.id}">${x[label]}</option>`).join('');sel.value=v}

function goPage(page){
 const btn=document.querySelector(`.navbtn[data-page="${page}"]`);
 if(btn)btn.click();
}
function dashboardMaterialDemand(mid){
 return (db.campaigns||[]).reduce((sum,c)=>{
   const qty=Number(c.qty)||0;
   const direct=(db.recipes||[]).filter(r=>r.productId===c.productId&&r.materialId===mid)
     .reduce((s,r)=>s+(Number(r.qty)||0),0);
   return sum+direct*qty;
 },0);
}

function switchHomeTable(tab,btn){
 try{renderDashboard();}catch(e){console.warn('首頁刷新異常',e);}
 document.querySelectorAll('.home-table-panel').forEach(p=>p.classList.toggle('active',p.dataset.homePanel===tab));
 document.querySelectorAll('.home-switch-btn').forEach(b=>b.classList.toggle('active',b.dataset.homeTab===tab));

 if(tab==='salesForecast')renderSalesForecast();
}

function ensureHomeOrder(){
 if(!db.homeOrder||typeof db.homeOrder!=='object'){
   db.homeOrder={material:[],single:[],gift:[]};
 }
 ['material','single','gift'].forEach(k=>{
   if(!Array.isArray(db.homeOrder[k])) db.homeOrder[k]=[];
 });
}
function orderedHomeItems(type,items){
 ensureHomeOrder();
 const ids=items.map(x=>String(x.id));
 let order=db.homeOrder[type].map(String).filter(id=>ids.includes(id));
 ids.forEach(id=>{if(!order.includes(id))order.push(id);});
 db.homeOrder[type]=order;
 const map=new Map(items.map(x=>[String(x.id),x]));
 return order.map(id=>map.get(id)).filter(Boolean);
}
function dragHandle(type,id){
 return `<span class="drag-handle" data-drag-type="${type}" data-drag-id="${id}" title="按住拖曳調整順序">☰</span>`;
}
let homeDragState=null;

function saveHomeOrder(type, ids){
 ensureHomeOrder();
 let newIds=ids.map(String);
 if(type==='single'){
   // 首頁只列上架的單條：拖曳只重排看得到的，沒上架（隱藏）的單條留在原本的位置
   const visible=new Set(newIds);let k=0;
   newIds=db.homeOrder.single.map(String).map(id=>visible.has(id)?newIds[k++]:id);
   while(k<ids.length)newIds.push(String(ids[k++]));
 }
 db.homeOrder[type]=newIds;

 // 直接寫入本系統原本使用的主資料 localStorage KEY
 try{
   localStorage.setItem(KEY,JSON.stringify(db));

   // 寫入後立即讀回驗證；若成功，保持讀回的排序
   const check=JSON.parse(localStorage.getItem(KEY)||'null');
   if(check && check.homeOrder && Array.isArray(check.homeOrder[type])){
     db.homeOrder[type]=check.homeOrder[type].map(String);
   }
   showHomeOrderSaved();
 }catch(e){
   console.error('首頁排序儲存失敗：',e);
 }
}

function bindHomeDrag(){
 const bodies=[
   {el:document.getElementById('homeMaterialBody'),type:'material'},
   {el:document.getElementById('homeSingleBody'),type:'single'},
   {el:document.getElementById('homeGiftBody'),type:'gift'}
 ];
 bodies.forEach(({el,type})=>{
   if(!el)return;
   const rows=[...el.querySelectorAll('tr')].filter(r=>r.querySelector('.drag-handle'));
   rows.forEach(row=>{
     const h=row.querySelector('.drag-handle');
     row.dataset.itemId=String(h.dataset.dragId);
     row.dataset.itemType=type;
     row.draggable=false;

     h.addEventListener('mousedown',()=>{
       row.draggable=true;
     });
     h.addEventListener('mouseup',()=>{
       if(!homeDragState)row.draggable=false;
     });

     row.addEventListener('dragstart',e=>{
       if(!row.draggable){e.preventDefault();return;}
       homeDragState={type,id:String(row.dataset.itemId),row};
       row.classList.add('dragging-row');
       if(e.dataTransfer){
         e.dataTransfer.effectAllowed='move';
         e.dataTransfer.setData('text/plain',String(row.dataset.itemId));
       }
     });

     row.addEventListener('dragover',e=>{
       if(!homeDragState||homeDragState.type!==type||homeDragState.row===row)return;
       e.preventDefault();
       if(e.dataTransfer)e.dataTransfer.dropEffect='move';
       const rect=row.getBoundingClientRect();
       const before=e.clientY < rect.top + rect.height/2;
       row.classList.toggle('drop-before',before);
       row.classList.toggle('drop-after',!before);
     });

     row.addEventListener('dragleave',()=>{
       row.classList.remove('drop-before','drop-after');
     });

     row.addEventListener('drop',e=>{
       if(!homeDragState||homeDragState.type!==type||homeDragState.row===row)return;
       e.preventDefault();
       const rect=row.getBoundingClientRect();
       const before=e.clientY < rect.top + rect.height/2;
       const dragged=homeDragState.row;
       if(before) el.insertBefore(dragged,row);
       else el.insertBefore(dragged,row.nextSibling);

       const ids=[...el.querySelectorAll('tr')]
         .map(r=>r.dataset.itemId)
         .filter(Boolean);
       saveHomeOrder(type,ids);
       cleanupHomeDrag();
       renderDashboard();
     });

     row.addEventListener('dragend',()=>{
       if(homeDragState&&homeDragState.type===type){
         // Even when the browser fires dragend without drop, preserve current DOM order.
         const ids=[...el.querySelectorAll('tr')].map(r=>r.dataset.itemId).filter(Boolean);
         saveHomeOrder(type,ids);
       }
       cleanupHomeDrag();
       row.draggable=false;
     });
   });
 });
}

function cleanupHomeDrag(){
 document.querySelectorAll('.dragging-row,.drop-before,.drop-after').forEach(x=>{
   x.classList.remove('dragging-row','drop-before','drop-after');
   x.draggable=false;
 });
 homeDragState=null;
}

function showHomeOrderSaved(){
 let el=document.getElementById('homeOrderSaved');
 if(!el){
   const sw=document.querySelector('.home-switch');
   if(!sw)return;
   el=document.createElement('span');
   el.id='homeOrderSaved';
   el.className='home-order-saved';
   sw.appendChild(el);
 }
 el.textContent='✓ 排序已儲存';
 clearTimeout(window.__homeOrderSavedTimer);
 window.__homeOrderSavedTimer=setTimeout(()=>{if(el)el.textContent='';},1500);
}

function localDateKey(d=new Date()){
 const y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,'0'),day=String(d.getDate()).padStart(2,'0');
 return `${y}-${m}-${day}`;
}
function ensureFoldingRecords(){
 if(!Array.isArray(db.foldingRecords))db.foldingRecords=[];
 if(!Array.isArray(db.foldingArchive))db.foldingArchive=[];
}
function saveMainDb(){
 try{localStorage.setItem(KEY,JSON.stringify(db));}catch(e){console.error('資料儲存失敗',e);}
}
function makeDailyFoldingRows(date){
 return (db.materials||[]).map(m=>({
   id:`FD_${date}_${m.id}`,date,materialId:String(m.id),
   category:m.category||'',incoming:0,usage:0,folded:0,ng:0,otherNg:0
 }));
}
function syncTodayFoldingRows(){
 if(window.CMSStock)return; // 2026-10-14 起首頁折盒統計已取消（改用快速輸入），不再每天建立折盒列
 ensureFoldingRecords();
 const today=localDateKey();

 // 將所有非今日的工作列移入封存區，只封存一次
 const old=db.foldingRecords.filter(r=>r.date!==today);
 if(old.length){
   const existing=new Set(db.foldingArchive.map(r=>String(r.id)));
   old.forEach(r=>{if(!existing.has(String(r.id)))db.foldingArchive.push({...r,archived:true});});
   db.foldingRecords=db.foldingRecords.filter(r=>r.date===today);
 }

 // 今天每個包材一定有一列；新增包材也會自動補入
 const todayIds=new Set(db.foldingRecords.filter(r=>r.date===today).map(r=>String(r.materialId)));
 (db.materials||[]).forEach(m=>{
   if(!todayIds.has(String(m.id))){
     db.foldingRecords.push({
       id:`FD_${today}_${m.id}`,date:today,materialId:String(m.id),
       category:m.category||'',incoming:0,usage:0,folded:0,ng:0,otherNg:0
     });
   }
 });
 saveMainDb();
}
let foldPendingSaveTimer=null;
let foldSaveCountdownTimer=null;
let foldSaveSeconds=0;

function updateDailyFolding(id,field,value){
 ensureFoldingRecords();

 const r=db.foldingRecords.find(x=>String(x.id)===String(id));
 if(!r)return;

 r[field]=Math.max(0,Number(value)||0);

 const tr=document.querySelectorAll('[data-fold-row]');
 for(const row of tr){
   if(String(row.getAttribute('data-fold-row'))===String(id)){
     const net=(Number(r.incoming)||0)-(Number(r.usage)||0)-(Number(r.ng)||0)-(Number(r.otherNg)||0);
     const netCell=row.querySelector('.fold-net');
     if(netCell)netCell.textContent=net;
     break;
   }
 }

 // 關鍵：每次輸入立即依該包材 materialId 重算首頁庫存
 refreshMaterialInventoryCells(r.materialId);

 // localStorage 仍維持停止輸入 5 秒後才儲存
 scheduleFoldingSave();
}

function scheduleFoldingSave(){
 clearTimeout(foldPendingSaveTimer);
 clearInterval(foldSaveCountdownTimer);

 foldSaveSeconds=5;
 updateFoldSaveNote();

 foldSaveCountdownTimer=setInterval(()=>{
   foldSaveSeconds--;
   updateFoldSaveNote();
   if(foldSaveSeconds<=0)clearInterval(foldSaveCountdownTimer);
 },1000);

 foldPendingSaveTimer=setTimeout(()=>{
   clearInterval(foldSaveCountdownTimer);
   saveMainDb();

   // 真正儲存後才同步重算首頁包材庫存
   try{refreshMaterialInventoryCells();}catch(e){console.error(e);}

   const note=document.getElementById('foldSaveNote');
   if(note)note.textContent='✓ 已儲存';
   setTimeout(()=>{
     const n=document.getElementById('foldSaveNote');
     if(n)n.textContent='修改後自動儲存';
   },1500);
 },5000);
}

function updateFoldSaveNote(){
 const note=document.getElementById('foldSaveNote');
 if(note)note.textContent='修改後自動儲存';
}
function renderFoldingRecords(){
 if(window.CMSStock)return; // 折盒統計已取消
 syncTodayFoldingRows();
 const today=localDateKey();
 const label=document.getElementById('foldTodayLabel');
 if(label)label.textContent=today;
 const body=document.getElementById('homeFoldingBody');
 if(!body)return;

 const order=(db.materials||[]).map(m=>String(m.id));
 const rows=db.foldingRecords.filter(r=>r.date===today).sort((a,b)=>order.indexOf(String(a.materialId))-order.indexOf(String(b.materialId)));
 body.innerHTML=rows.length?rows.map(r=>{
   const m=(db.materials||[]).find(x=>String(x.id)===String(r.materialId));
   const net=(Number(r.incoming)||0)-(Number(r.usage)||0)-(Number(r.ng)||0)-(Number(r.otherNg)||0);
   const inp=(field,val,cls='')=>`<input class="fold-num ${cls}" type="number" min="0" step="1" value="${Number(val)||0}" oninput="updateDailyFolding('${r.id}','${field}',this.value)">`;
   return `<tr data-fold-row="${r.id}">
    <td>${today}</td><td>${r.category||((m&&m.category)||'')}</td><td class="name-cell">${(m&&m.name)||''}</td>
    <td class="fold-in-cell">${inp('incoming',r.incoming)}</td>
    <td class="fold-use-cell">${inp('usage',r.usage)}</td>
    <td class="fold-folded-cell">${inp('folded',r.folded)}</td>
    <td class="fold-ng-cell">${inp('ng',r.ng)}</td>
    <td class="fold-other-cell">${inp('otherNg',r.otherNg)}</td>
    <td class="fold-net">${net}</td>
   </tr>`;
 }).join(''):'<tr><td colspan="9" class="empty">尚無包材資料</td></tr>';
 renderFoldingHistory();
}
function renderFoldingHistory(){
 ensureFoldingRecords();
 const sel=document.getElementById('foldHistoryDate');
 const body=document.getElementById('foldHistoryBody');
 if(!sel||!body)return;
 const dates=[...new Set(db.foldingArchive.map(r=>r.date).filter(Boolean))].sort().reverse();
 const current=sel.value;
 sel.innerHTML=dates.length?dates.map(d=>`<option value="${d}">${d}</option>`).join(''):'<option value="">尚無封存</option>';
 if(current&&dates.includes(current))sel.value=current;
 const date=sel.value;
 const order=(db.materials||[]).map(m=>String(m.id));
 const rows=db.foldingArchive.filter(r=>r.date===date).sort((a,b)=>order.indexOf(String(a.materialId))-order.indexOf(String(b.materialId)));
 body.innerHTML=rows.length?rows.map(r=>{
   const m=(db.materials||[]).find(x=>String(x.id)===String(r.materialId));
   const net=(Number(r.incoming)||0)-(Number(r.usage)||0)-(Number(r.ng)||0)-(Number(r.otherNg)||0);
   return `<tr>
    <td>${r.date||''}</td><td>${r.category||((m&&m.category)||'')}</td><td class="name-cell">${(m&&m.name)||''}</td>
    <td>${Number(r.incoming)||0}</td><td>${Number(r.usage)||0}</td><td>${Number(r.folded)||0}</td>
    <td>${Number(r.ng)||0}</td><td>${Number(r.otherNg)||0}</td><td>${net}</td>
   </tr>`;
 }).join(''):'<tr><td colspan="9" class="empty">尚無歷史封存紀錄</td></tr>';
}
function scheduleFoldingMidnight(){
 if(window.__foldMidnightTimer)clearTimeout(window.__foldMidnightTimer);
 const now=new Date(),next=new Date(now);
 next.setHours(24,0,1,0);
 window.__foldMidnightTimer=setTimeout(()=>{
   syncTodayFoldingRows();
   renderFoldingRecords();
   scheduleFoldingMidnight();
 },Math.max(1000,next-now));
}

function foldingTotalsForMaterial(materialId){
 const all=[
   ...(Array.isArray(db.foldingArchive)?db.foldingArchive:[]),
   ...(Array.isArray(db.foldingRecords)?db.foldingRecords:[])
 ];
 return all
   .filter(r=>String(r.materialId||r.itemId||'')===String(materialId))
   .reduce((a,r)=>{
     a.incoming += Number(r.incoming)||0;
     a.usage += Number(r.usage)||0;
     a.folded += Number(r.folded)||0;
     a.ng += Number(r.ng)||0;
     a.otherNg += Number(r.otherNg)||0;
     return a;
   },{incoming:0,usage:0,folded:0,ng:0,otherNg:0});
}
function materialLiveInventory(materialId){
 // 2026-10-14 起改用「初始庫存＋快速輸入」計算（見 js/stock-calc.js）；以下是舊的折盒統計算法，只在新算法沒載入時使用
 if(window.CMSStock)return CMSStock.material(materialId);
 const init=(Array.isArray(db.initialStock)?db.initialStock:[])
   .find(x=>String(x.itemId)===String(materialId) && (!x.itemType || x.itemType==='material')) || {};
 const baseUnfolded=Number(init.unfolded)||0;
 const baseFolded=Number(init.folded)||0;
 const f=foldingTotalsForMaterial(materialId);

 const unfolded=baseUnfolded + f.incoming - f.folded - f.ng;
 const folded=baseFolded + f.folded - f.usage - f.otherNg;
 const total=unfolded + folded;

 return {total,unfolded,folded};
}


// 首頁包材庫存「還需折盒」格子：待裝盒－已折盒（最少 0）；比未折盒多的缺口標紅（共用袖套盒的未折盒只在總包材身上，費雪、蛋捲兩筆不顯示缺口）
function homeFoldHtml(id,live){
 if(!window.CMSStock||!CMSStock.materialToFold)return '—';
 const need=CMSStock.materialToFold(id);
 if(!(need>0))return '0';
 let h='<b>'+need+'</b>';
 if(!live.hideUnfolded&&need>live.unfolded+1e-9)h+=' <span class="small" style="color:var(--bad)">缺 '+(Math.round((need-live.unfolded)*100)/100)+'</span>';
 return h;
}
function refreshMaterialInventoryCells(materialId){
 const mats=Array.isArray(db.materials)?db.materials:[];
 const targets=materialId==null?mats:mats.filter(m=>String(m.id)===String(materialId));

 function setByData(attr,id,value){
   document.querySelectorAll('['+attr+']').forEach(el=>{
     if(String(el.getAttribute(attr))===String(id)) el.textContent=value;
   });
 }

 targets.forEach(m=>{
   const live=materialLiveInventory(m.id);
   // 待裝盒：2026-10-15 起＝各禮盒還要再裝的盒數 × 配方（見 js/stock-calc.js materialToPack）；以下是舊算法（檔期需求 × 配方）
   const demand=window.CMSStock?CMSStock.materialToPack(m.id):(db.campaigns||[]).reduce((sum,c)=>{
     const q=Number(c.qty)||0;
     const per=(db.recipes||[]).filter(r=>
       String(r.productId)===String(c.productId) &&
       String(r.materialId)===String(m.id)
     ).reduce((s,r)=>s+(Number(r.qty)||0),0);
     return sum+q*per;
   },0);

   const remain=live.total-demand;
   const safety=Number(m.safety)||0;

   setByData('data-home-total-id',m.id,live.total);
   setByData('data-home-unfolded-id',m.id,live.hideUnfolded?'—':live.unfolded);
   setByData('data-home-folded-id',m.id,live.folded);
   setByData('data-home-remain-id',m.id,remain);
   document.querySelectorAll('[data-home-fold-id]').forEach(el=>{if(String(el.getAttribute('data-home-fold-id'))===String(m.id))el.innerHTML=homeFoldHtml(m.id,live);});

   const low=window.CMSRules?CMSRules.isLow(remain,safety):remain<safety; // 水位判斷：見「計算規則」
   document.querySelectorAll('[data-home-status-id]').forEach(el=>{
     if(String(el.getAttribute('data-home-status-id'))===String(m.id)){
       el.textContent=low?'不足':'正常';
       el.className=`sheet-status ${low?'bad':'good'}`;
     }
   });
 });
}
// 首頁禮盒表的「時間區間」：預購單、銷售預估兩欄各自在表頭裡選（都不填＝照原本的算法；包裝需求跟著這兩欄算）；存在這台裝置
// cms_gift_range＝{ pre:{from,to}, fc:{from,to} }（舊版是共用一個 {from,to}，讀到就當兩欄都用它）
function giftRanges(){try{const o=JSON.parse(localStorage.getItem('cms_gift_range')||'null');if(!o)return null;const mk=x=>x&&(x.from||x.to)?{from:x.from||'',to:x.to||''}:null;const r=(o.pre||o.fc)?{pre:mk(o.pre),fc:mk(o.fc)}:{pre:mk(o),fc:mk(o)};return (r.pre||r.fc)?r:null;}catch(e){}return null;}
function setGiftRange(which,from,to){const r=giftRanges()||{pre:null,fc:null};r[which]=(from||to)?{from:from||'',to:to||''}:null;try{if(r.pre||r.fc)localStorage.setItem('cms_gift_range',JSON.stringify(r));else localStorage.removeItem('cms_gift_range');}catch(e){}renderDashboard();}
function renderGiftRangeCtl(){
 // 日期選擇直接做在表頭「預購單」「銷售預估」兩格裡（#gift-th-pre、#gift-th-fc）；說明文字放在表的上方（#home-gift-range）
 const box=document.getElementById('home-gift-range');if(!box)return;
 const R=giftRanges()||{pre:null,fc:null};
 const inp='style="padding:2px;border:1px solid #fff;border-radius:6px;font:inherit;font-size:12px;width:118px;max-width:100%;color:#222;background:#fff"';
 [['pre','gift-th-pre','預購單'],['fc','gift-th-fc','銷售預估']].forEach(([w,id,name])=>{
  const th=document.getElementById(id);if(!th)return;const g=R[w]||{from:'',to:''};
  th.innerHTML='<div style="font-weight:700">'+name+'</div><div style="display:flex;flex-direction:column;gap:3px;align-items:center;margin-top:4px;font-weight:400;font-size:12px">'
   +'<label style="display:inline-flex;gap:3px;align-items:center;white-space:nowrap">起<input type="date" data-gr="'+w+'" data-k="from" aria-label="'+name+'的區間起" value="'+g.from+'" '+inp+'></label>'
   +'<label style="display:inline-flex;gap:3px;align-items:center;white-space:nowrap">迄<input type="date" data-gr="'+w+'" data-k="to" aria-label="'+name+'的區間迄" value="'+g.to+'" '+inp+'></label>'
   +((g.from||g.to)?'<button type="button" data-gr-clear="'+w+'" style="border:0;background:rgba(255,255,255,.25);color:#fff;border-radius:6px;font:inherit;font-size:12px;padding:1px 8px;cursor:pointer">清除</button>':'')+'</div>';
  th.querySelectorAll('input[data-gr]').forEach(i=>i.onchange=()=>{const f=th.querySelector('[data-k="from"]'),t=th.querySelector('[data-k="to"]');if(f.value&&t.value&&f.value>t.value){alert('「起」不能晚於「迄」。');t.value=f.value;}setGiftRange(w,f.value,t.value);});
  const c=th.querySelector('[data-gr-clear]');if(c)c.onclick=()=>setGiftRange(w,'','');
 });
 const tx=g=>g?(g.from||'最早')+' ～ '+(g.to||'最晚'):'全部';
 box.innerHTML='<p class="small" style="margin:0 0 8px">'+((R.pre||R.fc)?'時間區間（在表頭「預購單」「銷售預估」下面選）：預購單 <b>'+tx(R.pre)+'</b>、銷售預估 <b>'+tx(R.fc)+'</b>。預購單＝入口網站訂單預訂交貨日在這段的數量（含已出貨）；銷售預估＝業績預估裡週區間和這段有重疊的週（整週都算）；包裝需求跟著這兩個數字算。':'時間區間：在表頭「預購單」「銷售預估」下面各選起、迄日期。沒選＝預購單是排單4週累計訂單量－今天實際揀貨，銷售預估是業績預估全部日期。')+'</p>';
}
function renderDashboard(){
 ensureHomeOrder();
 try{renderGiftRangeCtl();}catch(e){console.warn('禮盒時間區間顯示失敗',e);}
 const matBody=document.getElementById('homeMaterialBody');
 const singleHome=document.getElementById('homeSingleBody');
 const giftHome=document.getElementById('homeGiftBody');
 if(!matBody||!singleHome||!giftHome)return;

 ensureHomeOrder();
 const materials=orderedHomeItems('material',Array.isArray(db.materials)?db.materials.filter(m=>m.status!=='archived'):[]); // 已封存的包材不列在首頁
 const products=Array.isArray(db.products)?db.products.slice():[];
 // 首頁只列「單條資料」勾了「本期上架」的單條（2026-10-16 起，和禮盒品項一樣）
 const singleAll=products.filter(p=>String(p.category||'').trim()==='單條');
 // 排序以全部單條為準、顯示時才過濾，沒上架的單條不會被從排序裡刪掉（之後勾回來位置還在）
 const singles=orderedHomeItems('single',singleAll).filter(p=>p.isListedCurrent===true);
 const gifts=orderedHomeItems('gift',products.filter(p=>String(p.category||'').trim()!=='單條' && p.isListedCurrent===true));

 // 待裝盒：2026-10-15 起＝各禮盒還要再裝的盒數 × 配方（見 js/stock-calc.js materialToPack）；以下是舊算法（檔期需求 × 配方）
 const matDemand=(mid)=>window.CMSStock?CMSStock.materialToPack(mid):(db.campaigns||[]).reduce((sum,c)=>{
   const q=Number(c.qty)||0;
   const per=(db.recipes||[]).filter(r=>String(r.productId)===String(c.productId)&&String(r.materialId)===String(mid))
     .reduce((s,r)=>s+(Number(r.qty)||0),0);
   return sum+q*per;
 },0);

 // 預計進貨：取「採購叫貨」裡還沒到貨的叫貨紀錄（最近的預計到貨日與數量），單條、包材都有；沒有叫貨就顯示「—」
 let etaAll={product:{},material:{}};try{if(typeof window.cmsPurchaseEta==='function')etaAll=window.cmsPurchaseEta()||etaAll;}catch(e){}
 const etaCell=(id,kind)=>{const e=(etaAll[kind]||{})[String(id)];if(!e)return '<td class="manual-cell eta-td" title="'+(kind==='gift'?'採購叫貨交貨表「實際量備註」沒有填這個禮盒的實際盒數（或到貨日都已經過了）':'採購叫貨裡沒有還沒到貨的叫貨')+'">—</td>';
   // 日期一律「月/日(星期)」，數量靠右對齊；多個到貨日先收起，點一下展開成小表格
   const WD=['日','一','二','三','四','五','六'];
   const fd=x=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(x||'');return m?Number(m[2])+'/'+Number(m[3])+'('+WD[new Date(Date.UTC(+m[1],+m[2]-1,+m[3])).getUTCDay()]+')':(x||'');};
   const fq=n=>Number(n).toLocaleString();
   const list=(e.list&&e.list.length)?e.list:[{date:e.date,qty:e.qty,overdue:e.overdue}];
   const tag=x=>x.overdue?'<span class="eta-late">逾期</span>':'';
   const head=x=>'<span class="eta-d">'+fd(x.date)+'</span><span class="eta-q">'+fq(x.qty)+'</span>'+tag(x);
   const tip=kind==='gift'?'採購叫貨「實際量備註」填的實際盒數，到貨日同交貨表':'採購叫貨：預計到貨日與叫貨量';
   if(list.length<2)return '<td class="eta-td" title="'+tip+'"><div class="eta-row">'+head(list[0])+'</div></td>';
   const total=e.total!=null?e.total:list.reduce((t,x)=>t+x.qty,0);
   return '<td class="eta-td"><details class="eta-details"><summary class="eta-sum" title="點一下展開全部到貨日（'+tip+'）"><span class="eta-row">'+head(list[0])+'</span><span class="eta-more">＋'+(list.length-1)+'</span></summary>'+
     '<table class="eta-table"><thead><tr><th>到貨日</th><th>數量</th></tr></thead><tbody>'+list.map(x=>'<tr'+(x.overdue?' class="late"':'')+'><td class="d">'+fd(x.date)+(x.overdue?' <span class="eta-late">逾期</span>':'')+'</td><td class="q">'+fq(x.qty)+'</td></tr>').join('')+'</tbody><tfoot><tr><td>合計（'+list.length+' 批）</td><td class="q">'+fq(total)+'</td></tr></tfoot></table></details></td>';};
 matBody.innerHTML=materials.length?materials.map((m,i)=>{
   const live=materialLiveInventory(m.id);
   const stock=live.total, demand=matDemand(m.id), safety=Number(m.safety)||0;
   const remain=window.CMSStock?Math.round((stock-demand)*100)/100:stock-demand;
   const low=window.CMSRules?CMSRules.isLow(remain,safety):remain<safety; // 水位判斷：見「計算規則」
   const unfolded=live.unfolded;
   const folded=live.folded;
   // 已裝盒＝各禮盒現貨 × 配方用量（沒有任何禮盒有現貨資料時顯示「—」）
   const packed=window.CMSStock?CMSStock.materialPacked(m.id):null;
   return `<tr><td class="sort-action-col">${dragHandle('material',m.id)}</td>
    <td class="code-col">${m.code||''}</td><td class="name-cell">${m.name||''}</td>
    <td data-home-total-id="${m.id}">${stock}</td><td class="linked-stock-cell" data-home-unfolded-id="${m.id}"${live.hideUnfolded?' title="未折盒只算在「共用袖套盒」身上；這一筆折盒會扣它的未折盒"':''}>${live.hideUnfolded?'—':unfolded}</td><td class="linked-stock-cell" data-home-folded-id="${m.id}">${folded}</td><td class="${packed==null?'manual-cell':''}">${packed==null?'—':packed}</td>
    <td>${demand}</td><td data-home-fold-id="${m.id}" style="white-space:nowrap" title="行事曆的尚須折盒：全檔期要用 － 原本已折 － 實際已折（沒排進行事曆的包材才用 待裝盒－已折盒）">${homeFoldHtml(m.id,live)}</td><td data-home-remain-id="${m.id}" class="${remain<0?'neg':''}">${remain}</td><td>${safety}</td>
    <td><span data-home-status-id="${m.id}" class="sheet-status ${low?'bad':'good'}">${low?'不足':'正常'}</span></td>${etaCell(m.id,'material')}</tr>`;
 }).join(''):'<tr><td colspan="13" class="empty">尚無包材資料</td></tr>';

 singleHome.innerHTML=singles.length?singles.map((p,i)=>{
   const demand=(db.campaigns||[]).reduce((sum,c)=>{
     const q=Number(c.qty)||0;
     const per=(db.components||[]).filter(x=>String(x.productId)===String(c.productId)&&String(x.componentProductId)===String(p.id))
       .reduce((s,x)=>s+(Number(x.qty)||0),0);
     return sum+q*per;
   },0);
   return `<tr><td class="sort-action-col">${dragHandle('single',p.id)}</td>
    <td class="code-col">${p.code||''}</td><td class="name-cell">${p.name||''}</td><td>${demand}</td>
    ${(()=>{const sg=window.CMSStock?CMSStock.stockByCode(p.code):null;return `<td class="${sg==null?'manual-cell':''}" title="${sg==null?'總表沒有這個品號，或還沒同步現貨':'入口網站總表的剩餘庫存現貨'}">${sg==null?'—':sg}</td>`;})()}${(()=>{const sp=window.CMSStock?CMSStock.singlePacked(p.id):null;return `<td class="${sp==null?'manual-cell':''}" title="${sp==null?'含這個單條的禮盒都還沒有現貨資料':'各禮盒現貨 × 配方裡這個單條的用量'}">${sp==null?'—':sp}</td>`;})()}${(()=>{const po=window.CMSStock?CMSStock.preorderByCode(p.code):null;return `<td class="${po==null?'manual-cell':''}" title="${po==null?'還沒同步預購單資料':'排單的4週累計訂單量 − 今天實際揀貨'}">${po==null?'—':po}</td>`;})()}
    <td>${demand}</td><td class="manual-cell">—</td><td class="manual-cell">—</td>${etaCell(p.id,'product')}</tr>`;
 }).join(''):'<tr><td colspan="11" class="empty">'+(singleAll.length?'沒有單條勾選「本期上架」，請到「單條資料」勾選':'尚無單條資料')+'</td></tr>';

 let soldMap=null;try{if(window.CMSX&&CMSX.giftSoldMap)soldMap=CMSX.giftSoldMap();}catch(e){}
 giftHome.innerHTML=gifts.length?gifts.map((p,i)=>{
   const preorder=(db.campaigns||[]).filter(c=>String(c.productId)===String(p.id)).reduce((s,c)=>s+(Number(c.qty)||0),0);
   if(window.CMSStock){
     // 包裝需求＝現貨＋待進貨－預購單－銷售預估（見 js/stock-calc.js）；負數＝還要再裝這麼多盒
     const grs=giftRanges()||{pre:null,fc:null},gr=grs.pre;
     const stockG=CMSStock.giftStock(p.id), incoming=CMSStock.giftIncoming(p.id), fc=CMSStock.giftForecast(p.id,grs.fc), need=CMSStock.giftPackNeed(p.id,grs), preo=CMSStock.giftPreorder(p.id,grs.pre);
     const adj=(!grs.fc&&CMSStock.giftAdjustOf)?CMSStock.giftAdjustOf(p.id):null, soldQ=(!grs.fc&&soldMap)?(soldMap[String(p.id)]||0):0;
     const baseFc=CMSStock.giftForecastBase(p.id), dsh=adj?0:(CMSStock.giftDirectShare?CMSStock.giftDirectShare(p.id,grs.fc):0), isAuto=!grs.fc&&!adj&&CMSStock.giftAutoOn&&CMSStock.giftAutoOn()&&Math.abs((fc+dsh)-baseFc)>1e-9;
     const fcTitle=adj?'已調整：業績預估原本是 '+baseFc+'（在底下「銷售預估調整」改）':(isAuto?'自動計算（進單量＋預估量＋去年同一區間販售成效）：業績預估原本是 '+baseFc+'；算法和各品項明細在底下「銷售預估調整」，也可以改回業績預估原數字':'');
     const fcCell=`<td${fcTitle?' title="'+fcTitle+'"':''}>${adj?'✎ ':(isAuto?'≈ ':'')}${fc}${dsh>0?'<div class="small" style="white-space:nowrap" title="蛋捲由代工廠協助折盒、裝盒，直接送到台北門市（京站、A11）的量不用我們折、裝，已從銷售預估扣掉（設定在「折盒裝盒行事曆」）">已扣直送 '+dsh+'</div>':''}${(!grs.fc&&soldQ>0)?'<div class="small" style="white-space:nowrap" title="已販售＝檔期開始到今天的訂單量">已售 '+soldQ+'｜剩 '+Math.max(0,Math.round((fc-soldQ)*100)/100)+'</div>':''}</td>`;
     return `<tr><td class="sort-action-col">${dragHandle('gift',p.id)}</td>
    <td class="code-col">${p.code||''}</td><td class="name-cell">${p.name||''}</td>
    <td class="${stockG==null?'manual-cell':''}" title="${stockG==null?'總表沒有這個品號，或還沒同步現貨，先當 0':'入口網站總表的剩餘庫存現貨'}">${stockG==null?'—':stockG}</td><td>${incoming}</td><td class="${preo==null?'manual-cell':''}" title="${preo==null?'還沒同步入口網站訂單，沒辦法依時間區間算':(gr?'入口網站訂單，預訂交貨日在選的區間內':'')}">${preo==null?'—':preo}</td>
    ${fcCell}<td class="manual-cell">—</td><td class="${need<0?'neg':''}">${need}</td><td class="manual-cell">—</td>${etaCell(p.id,'gift')}</tr>`;
   }
   return `<tr><td class="sort-action-col">${dragHandle('gift',p.id)}</td>
    <td class="code-col">${p.code||''}</td><td class="name-cell">${p.name||''}</td>
    <td class="manual-cell">—</td><td class="manual-cell">—</td><td>${preorder}</td>
    <td class="manual-cell">—</td><td class="manual-cell">—</td><td>${preorder}</td><td class="manual-cell">—</td>${etaCell(p.id,'gift')}</tr>`;
 }).join(''):'<tr><td colspan="11" class="empty">尚無禮盒資料</td></tr>';
 try{if(typeof window.renderGiftAdjust==='function')window.renderGiftAdjust();}catch(e){console.warn('銷售預估調整顯示失敗',e);}

 renderFoldingRecords();
 bindHomeDrag();
}

function render(){
 // 每次顯示禮盒列表前核對舊版包材配方，避免 localStorage 覆蓋造成空白。
 restoreMissingPackagingRecipesOnce();
 if(typeof applyDefaultGiftDiscountsOnce==='function')applyDefaultGiftDiscountsOnce();
 if(typeof migrateSingleForecastOnce==='function')migrateSingleForecastOnce();
 if(typeof fixForecastRangesOnce==='function')fixForecastRangesOnce();
 if(typeof fixBlankOrderDepartments==='function')fixBlankOrderDepartments(false);

 if(!editGiftWithFormula)document.getElementById('giftCurrentListed').checked=false;
 if(!editGiftWithFormula&&!window.__giftDiscFormInit){window.__giftDiscFormInit=true;GIFT_DISCOUNTS.forEach(f=>{const el=document.getElementById(f[2]);if(el&&el.value==='')el.value=GIFT_DISCOUNT_DEFAULTS[f[0]];});}
  renderMatList();
 prodBody.innerHTML=db.products.length?db.products.map(x=>`<tr><td>${x.code||''}</td><td>${x.name}</td><td>${x.category||''}</td><td>${db.recipes.filter(r=>r.productId===x.id).length} 項</td><td><button onclick="openGenericEdit('gift','${x.id}')">編輯</button> <button onclick="del('products','${x.id}')">刪除</button></td></tr>`).join(''):'<tr><td colspan=5 class=empty>尚無產品資料</td></tr>';
 if(window.rProduct)opts(rProduct,db.products,'name');let giftProducts=db.products
 .filter(x=>(x.category||'禮盒')!=='單條')
 .sort((a,b)=>(a.code||'').localeCompare((b.code||''),'zh-TW',{numeric:true,sensitivity:'base'}));
 renderGiftListTables();
 let singleProducts=db.products.filter(x=>x.category==='單條');
 // 單條也有售價（業績儀表板算金額用）與本期上架，存法和禮盒一樣（updateGiftListPrice／updateGiftListPublished 依品項 id 存）
 singleBody.innerHTML=singleProducts.length?singleProducts.map(x=>`<tr><td><input class="gift-inline-price" type="text" style="width:92px;text-align:left" aria-label="${x.name}品號" value="${String(x.code||'').replace(/"/g,'&quot;')}" onchange="updateProductCode('${x.id}',this)" placeholder="品號"></td><td><input class="gift-inline-price" type="text" style="width:100%;min-width:120px;text-align:left" aria-label="${attrEsc(x.name)}名稱" value="${attrEsc(x.name)}" onchange="updateProductName('${x.id}',this)" placeholder="名稱"></td><td><input class="gift-inline-price" type="number" min="0" step="1" aria-label="${x.name}售價" value="${x.price==null?'':Number(x.price)}" onchange="updateGiftListPrice('${x.id}',this)" placeholder="售價"></td><td><div class="gift-disc-grid">${GIFT_DISCOUNTS.map(f=>`<label class="gift-disc-item"><span>${f[1]}</span><input class="gift-inline-price" type="number" min="0.1" max="10" step="0.1" aria-label="${x.name}${f[1]}折扣成數" value="${x[f[0]]==null?'':Number(x[f[0]])}" onchange="updateGiftListDiscount('${x.id}','${f[0]}',this)" placeholder="不打折"></label>`).join('')}</div><div class="small" data-disc-note="${x.id}">${giftDiscountNote(x)}</div></td><td><label class="gift-inline-listed"><input type="checkbox" ${x.isListedCurrent===true?'checked':''} onchange="updateGiftListPublished('${x.id}',this)"> 本期上架</label></td><td><button onclick="openGenericEdit('single','${x.id}')">編輯</button> <button onclick="deleteSingleItem('${x.id}')">刪除</button></td></tr>`).join(''):'<tr><td colspan=6 class=empty>尚無單條資料</td></tr>';
 initGiftFormulaRows();
 opts(cProduct,db.products.filter(x=>x.category!=='單條'),'name');if(window.rMaterial)opts(rMaterial,db.materials.filter(matActive),'name');if(document.getElementById('sMaterial'))updateStockItemOptions();
(document.getElementById('recipeBody')||{innerHTML:''}).innerHTML=db.recipes.length?db.recipes.map(x=>`<tr><td>${prodName(x.productId)}</td><td>${matName(x.materialId)}</td><td class=num>${x.qty}</td><td><button onclick="del('recipes','${x.id}')">刪除</button></td></tr>`).join(''):'<tr><td colspan=4 class=empty>尚無配方</td></tr>';
 
 



campBody.innerHTML=db.campaigns.length?db.campaigns.map(x=>`<tr><td>${x.name}</td><td>${x.date||''}</td><td>${prodName(x.productId)}</td><td class=num>${x.qty}</td><td><button onclick="openGenericEdit('campaign','${x.id}')">編輯</button> <button onclick="del('campaigns','${x.id}')">刪除</button></td></tr>`).join(''):'<tr><td colspan=5 class=empty>尚無檔期需求</td></tr>';
 if(window.stockBody)stockBody.innerHTML=db.stock.length?db.stock.slice().reverse().map(x=>`<tr><td>${x.date}</td><td>${(x.itemType||'material')==='single'?'單條內容物':'包材'}</td><td>${stockItemName(x)}</td><td>${x.type}</td><td>${x.qty}</td><td><button onclick="openGenericEdit('${x.id}')">刪除</button></td></tr>`).join(''):'<tr><td colspan="6" class="empty">尚無庫存異動紀錄</td></tr>';
 // Legacy statistics widgets were removed from this layout; skip when absent.
 if(document.getElementById('catSingle') && document.getElementById('categoryTables')){
 let reps=db.materials.map(x=>{let stock=stockOf(x.id),dem=demandOf(x.id),order=Math.max(dem+x.safety-stock,0);return{x,stock,dem,after:stock-dem,order}});
let cats=['單條','禮盒','盒子'];
let sums={};
cats.forEach(c=>sums[c]=reps.filter(z=>(z.x.category||'單條')===c).reduce((a,z)=>a+z.stock,0));
catSingle.textContent=sums['單條'];
catGift.textContent=sums['禮盒'];
catBox.textContent=sums['盒子'];
catShort.textContent=reps.filter(z=>cats.includes(z.x.category||'單條')&&z.order>0).length;
categoryTables.innerHTML=cats.map(c=>{
 let rr=reps.filter(z=>(z.x.category||'單條')===c);
 return `<div style="margin-top:18px"><h3>${c}</h3><div class="tablewrap"><table><thead><tr><th>品項</th><th class=num>目前庫存</th><th class=num>檔期需求</th><th class=num>需求後庫存</th><th class=num>建議補貨</th><th>狀態</th></tr></thead><tbody>${
 rr.length?rr.map(z=>`<tr class="${z.order>0?'dangerrow':'okrow'}"><td>${z.x.name}</td><td class=num>${z.stock}</td><td class=num>${z.dem}</td><td class=num>${z.after}</td><td class=num><b>${z.order}</b></td><td><span class="badge ${z.order>0?'bad':'good'}">${z.order>0?'需補貨':'足夠'}</span></td></tr>`).join(''):`<tr><td colspan=6 class=empty>尚無${c}資料</td></tr>`
 }</tbody></table></div></div>`;
}).join('');

 repBody2.innerHTML=reps.length?reps.map(z=>`<tr class="${z.order>0?'dangerrow':'okrow'}"><td>${z.x.name}</td><td class=num>${z.stock}</td><td class=num>${z.dem}</td><td class=num>${z.x.safety}</td><td class=num>${z.after}</td><td class=num><b>${z.order}</b></td><td><span class="badge ${z.order>0?'bad':'good'}">${z.order>0?'需補貨':'足夠'}</span></td></tr>`).join(''):'<tr><td colspan=7 class=empty>建立包材、產品配方及檔期需求後，系統會自動計算</td></tr>';
 dMat.textContent=db.materials.length;dProd.textContent=db.products.length;dCamp.textContent=new Set(db.campaigns.map(x=>x.name)).size;dShort.textContent=reps.filter(x=>x.order>0).length;
 let singles=db.products.filter(x=>x.category==='單條').map(x=>({x,qty:componentDemand(x.id)})).filter(z=>z.qty>0);
 singleDemandProduct.innerHTML=singles.length?`<div class="tablewrap"><table><thead><tr><th>單條品項</th><th class=num>展開需求量</th></tr></thead><tbody>${singles.map(z=>`<tr><td>${z.x.name}</td><td class=num><b>${z.qty}</b></td></tr>`).join('')}</tbody></table></div>`:'<div class=empty>建立檔期需求後，這裡會自動顯示禮盒展開後的單條需求</div>';

 let sh=reps.filter(x=>x.order>0);dashShort.innerHTML=sh.length?`<table><thead><tr><th>包材</th><th class=num>建議補貨</th></tr></thead><tbody>${sh.map(z=>`<tr><td>${z.x.name}</td><td class=num><b>${z.order}</b></td></tr>`).join('')}</tbody></table>`:'<div class=empty>目前沒有缺料資料</div>';


 }
 renderInitialStock();

 

 renderDashboard();
}
function exportData(){let blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='檔期管理系統_資料備份.json';a.click();URL.revokeObjectURL(a.href)}
function importData(el){let f=el.files[0];if(!f)return;let r=new FileReader();r.onload=()=>{try{db=JSON.parse(r.result);ensureHomeOrder();
persist();alert('匯入完成')}catch(e){alert('檔案格式錯誤')}};r.readAsText(f)}
function wipeAll(){if(confirm('確定清空全部資料？此動作無法復原，建議先匯出備份。')){db={materials:[],products:[],recipes:[],campaigns:[],stock:[]};persist()}}
/* 啟動程序移至所有預載常數完成定義之後，避免資料載入時序錯誤。 */

function updateGiftListPrice(pid, input){
 const p=db.products.find(x=>x.id===pid);if(!p)return;
 const raw=input.value.trim();const value=raw===''?null:Number(raw);
 if(value!==null&&(!Number.isFinite(value)||value<0)){
   alert('售價請輸入有效的非負數');input.value=p.price==null?'':p.price;return;
 }
 p.price=value;
 try{localStorage.setItem(KEY,JSON.stringify(db));}catch(e){alert('儲存失敗：'+e.message);return;}
 // 編輯表單正好顯示同一個禮盒時同步數值
 if(editGiftWithFormula===pid){const el=document.getElementById('pPrice');if(el)el.value=value??'';}
 {const note=document.querySelector('[data-disc-note="'+pid+'"]');if(note)note.textContent=giftDiscountNote(p);}
 if(typeof recalcSalesForecast==='function')recalcSalesForecast();
}
// 折扣成數：8.5 ＝ 8.5 折（售價 × 0.85），空白＝不打折；分成門市（東橋、A11、京站）、官網、執行長、通路四種，只用在業績預估的金額
const GIFT_DISCOUNTS=[['discount','門市','pDiscount'],['discountWeb','官網','pDiscountWeb'],['discountCeo','執行長','pDiscountCeo'],['discountChannel','通路','pDiscountChannel']];
function parseGiftDiscount(raw){
 raw=String(raw==null?'':raw).trim();
 if(raw==='')return {ok:true,value:null};
 const v=Number(raw);
 if(!Number.isFinite(v)||v<=0||v>10)return {ok:false,value:null};
 return {ok:true,value:v};
}
function giftDiscountNote(p){
 const price=Number(p&&p.price);
 const parts=GIFT_DISCOUNTS.filter(f=>Number(p&&p[f[0]])>0&&Number(p[f[0]])<=10).map(f=>f[1]+' '+(price>0?Math.round(price*Number(p[f[0]])/10).toLocaleString():'—'));
 return parts.length?'折後：'+parts.join('、'):'';
}
function updateGiftListDiscount(pid, field, input){
 const p=db.products.find(x=>x.id===pid);if(!p)return;
 const f=GIFT_DISCOUNTS.find(x=>x[0]===field);if(!f)return;
 const r=parseGiftDiscount(input.value);
 if(!r.ok){alert('折扣成數請輸入 0.1～10 之間的數字（例：8.5 代表 8.5 折，空白＝不打折）');input.value=p[field]==null?'':p[field];return;}
 p[field]=r.value;
 try{localStorage.setItem(KEY,JSON.stringify(db));}catch(e){alert('儲存失敗：'+e.message);return;}
 if(editGiftWithFormula===pid){const el=document.getElementById(f[2]);if(el)el.value=r.value??'';}
 const note=document.querySelector('[data-disc-note="'+pid+'"]');if(note)note.textContent=giftDiscountNote(p);
 if(typeof recalcSalesForecast==='function')recalcSalesForecast();
}
function updateGiftListPublished(pid, input){
 const p=db.products.find(x=>x.id===pid);if(!p)return;
 const previous=p.isListedCurrent===true;
 p.isListedCurrent=input.checked;
 try{localStorage.setItem(KEY,JSON.stringify(db));}catch(e){p.isListedCurrent=previous;input.checked=previous;alert('儲存失敗：'+e.message);return;}
 if(editGiftWithFormula===pid){const el=document.getElementById('giftCurrentListed');if(el)el.checked=input.checked;}
 // 即時刷新首頁禮盒表，不重新繪製後台表單；禮盒在「上架／已建立過」兩張表之間移動
 if((p.category||'禮盒')!=='單條')renderGiftListTables();
 renderDashboard();
 if(typeof renderSalesForecast==='function')renderSalesForecast();
}
