// Run: node tests/backup.test.js   (no dependencies; extracts the real backup code from index.html)
const fs=require("fs"),vm=require("vm"),path=require("path");
const src=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b);if(i<0||j<0)throw new Error("marker missing "+a);return src.slice(i,j)};
const code=[
  'var BN="০১২৩৪৫৬৭৮৯";function bn(n){return String(n).replace(/\\d/g,function(d){return BN[d]})}',
  'var SCHEMA=3;var S={sv:3,q:{},u:{},custom:[],cn:0,shop:[],freq:{},last:[],price:{},tmp:[],tn:0,hid:{}};var save=function(){};',
  'function migrateIds(){S.migrated=(S.migrated||0)+1;if(!(S.sv>=2))S.sv=2}function migrateCustom(){if(S.sv<SCHEMA)S.sv=SCHEMA}',   // stubs: the real ones need the catalog
  cut("var BK_FMT=","/*BK-PURE-END*/"),
  src.match(/function bkHas\(\)[\s\S]*?\nfunction bkDue\(\)[^\n]*\n[^\n]*\n/)[0],
].join("\n");
const ctx={Date,JSON,Math,Object,Array,isFinite,Number,String};vm.createContext(ctx);vm.runInContext(code,ctx);
const run=s=>vm.runInContext(s,ctx);
let bad=0,n=0;const t=(ok,m)=>{n++;if(!ok){bad++;console.log("FAIL",m)}};
const eq=(a,b,m)=>t(JSON.stringify(a)===JSON.stringify(b),m+" got "+JSON.stringify(a)+" want "+JSON.stringify(b));

// --- dates
eq(run("fmtD(new Date(2026,10,29).getTime())"),"২৯ নভেম্বর ২০২৬","fmtD");
eq(run("bkStamp(new Date(2026,0,5).getTime())"),"2026-01-05","bkStamp");

// --- round trip
const phone={sv:3,q:{b6:1.5,c0:2},u:{c0:"কেজি"},custom:[{id:"c0",name:"ঢেঁড়স",unit:"কেজি",cat:2}],cn:1,shop:[{id:"b6",n:"আলু",q:2,u:"কেজি",done:true,p:"40"}],
  freq:{b6:4,c0:1},last:[{id:"b6",n:"আলু",q:1,u:"কেজি",t:0}],lastAt:1764000000000,price:{b6:"40"},tmp:[{k:1,n:"মোমবাতি"}],tn:2,hid:{b9:1},tab:2,cat:"সব",ws:3,bkAt:5};
const file=run("bkPayload")(phone,1764500000000);
const f=JSON.parse(file);
eq([f.app,f.fmt,f.at,f.data.sv],["bazar",1,1764500000000,3],"wrapper");
t(f.data.tab===undefined&&f.data.cat===undefined&&f.data.ws===undefined&&f.data.bkAt===undefined,"UI state not exported");
const r=run("bkParse")(file);
t(r.ok&&r.at===1764500000000,"parse ok");
eq(r.data.q,phone.q,"q");eq(r.data.custom,phone.custom,"custom");eq(r.data.lastAt,phone.lastAt,"lastAt");eq(r.data.sv,3,"sv");
eq(run("bkStats")(r.data),{list:2,own:1,trip:1,trips:0,freq:2,hid:1,lastAt:1764000000000,lastN:1},"stats");

// --- rejects
const P=run("bkParse");
const wrap=(o)=>JSON.stringify(o);
[["not json","{{{"],["wrong app",wrap({app:"x",fmt:1,data:{}})],["no fmt",wrap({app:"bazar",data:{}})],["array",wrap([1])],["data missing",wrap({app:"bazar",fmt:1})],
 ["q string",wrap({app:"bazar",fmt:1,data:{sv:3,q:{b1:"x"}}})],["q negative",wrap({app:"bazar",fmt:1,data:{sv:3,q:{b1:-1}}})],["shop not array",wrap({app:"bazar",fmt:1,data:{sv:3,shop:{}}})],
 ["custom bad id",wrap({app:"bazar",fmt:1,data:{sv:3,custom:[{id:"zz",name:"a"}]}})],["sv string",wrap({app:"bazar",fmt:1,data:{sv:"3"}})],["empty",""],["null",null]]
 .forEach(([m,x])=>t(P(x).err&&!P(x).ok,"reject: "+m));
t(/আপডেট/.test(P(wrap({app:"bazar",fmt:2,data:{sv:3}})).err),"newer fmt -> update message");
t(/আপডেট/.test(P(wrap({app:"bazar",fmt:1,data:{sv:4}})).err),"newer schema -> update message");
// prototype pollution / unknown keys
const evil=P('{"app":"bazar","fmt":1,"data":{"sv":3,"q":{"__proto__":1,"b1":1},"hack":{"x":1},"evil":1}}');
t(evil.ok&&evil.data.hack===undefined&&Object.keys(evil.data.q).join()==="b1"&&({}).x===undefined,"unknown keys & __proto__ dropped");
// old schema goes through migrations (stubbed)
const old=P(wrap({app:"bazar",fmt:1,data:{sv:1,q:{i0:1}}}));
t(old.ok&&old.data.sv===3,"old schema migrated, sv bumped");
eq(run("S.migrated||0"),0,"migration did not touch live S");

// --- merge
const cur={sv:3,q:{b6:3},u:{},custom:[{id:"c0",name:"পুদিনা",unit:"আঁটি",cat:-1},{id:"c1",name:"ঢেঁড়স",unit:"কেজি",cat:2}],cn:2,shop:[],freq:{b6:2},last:[],lastAt:0,price:{b6:"35"},tmp:[{k:4,n:"আজকের"}],tn:5,hid:{b1:1},tab:1};
const bk=JSON.parse(JSON.stringify(phone));bk.custom=[{id:"c0",name:"ঢেঁড়স",unit:"কেজি",cat:2},{id:"c1",name:"নতুন",unit:"পিস",cat:-1}];bk.cn=2;
bk.q={b6:1.5,b7:2,c0:2,c1:1,t1:1,c9:1};bk.u={c0:"কেজি",c1:"হালি"};bk.freq={b6:4,c0:1,c1:3};bk.price={b6:"40",b7:"10"};bk.hid={b9:1,c0:1};
bk.shop=[{id:"c1",n:"নতুন",q:1,u:"পিস"},{id:"t1",n:"মোমবাতি",q:1,u:"পিস"},{n:"কাস্টম",q:1,u:"পিস"}];bk.last=[{id:"c1",n:"নতুন",q:1,u:"পিস",t:0}];
const inc=P(wrap({app:"bazar",fmt:1,at:1,data:bk})).data;
const m=run("bkMerge")(cur,inc);
eq(m.custom.map(c=>[c.id,c.name]),[["c0","পুদিনা"],["c1","ঢেঁড়স"],["c2","নতুন"]],"merge custom by name, new id c2");
eq(m.cn,3,"cn advanced");
eq(m.q,{b6:3,b7:2,c1:2,c2:1},"merge q: phone wins, backup adds, c0->c1, c1->c2, t1/c9 dropped");
eq(m.u,{c1:"কেজি",c2:"হালি"},"merge u remapped");
eq(m.freq,{b6:4,c1:1,c2:3},"merge freq: max, remapped");
eq(m.price,{b6:"35",b7:"10"},"merge price: phone wins");
eq(m.hid,{b1:1,b9:1,c1:1},"merge hid: union, remapped (c0 'ঢেঁড়স' -> c1)");
eq(m.tmp,cur.tmp,"merge keeps phone's today-items");
eq(m.shop.map(x=>x.id),["c2",undefined,undefined],"empty phone trip takes backup trip; t-id/orphan ids dropped, name kept");
eq(m.shop.map(x=>x.n),["নতুন","মোমবাতি","কাস্টম"],"shop names kept");
eq(m.last.map(x=>x.id),["c2"],"last taken when phone has none, remapped");
eq(cur.custom.length,2,"merge did not mutate input");
// merge when the phone has a trip in progress: it is kept
const cur2=JSON.parse(JSON.stringify(cur));cur2.shop=[{id:"b1",n:"চাল",q:1,u:"কেজি"}];
eq(run("bkMerge")(cur2,inc).shop.map(x=>x.n),["চাল"],"phone trip in progress wins");
// newer lastAt wins
const cur3=JSON.parse(JSON.stringify(cur));cur3.last=[{id:"b2",n:"x",q:1,u:"পিস"}];cur3.lastAt=5;
eq(run("bkMerge")(cur3,inc).lastAt,phone.lastAt,"newer last trip wins");
// merging a backup into an empty phone == the backup's content
const empty={sv:3,q:{},u:{},custom:[],cn:0,shop:[],freq:{},last:[],price:{},tmp:[],tn:0,hid:{}};
eq(run("bkMerge")(empty,r.data).custom.map(c=>c.name),["ঢেঁড়স"],"merge into empty phone");


// --- trips & budget travel with the backup
const trip=(d,tot,items)=>({date:d,total:tot,items:items||[{id:"b6",name:"আলু",qty:2,unit:"কেজি",price:tot}]});
const withTrips={sv:3,trips:[trip(1000,80),trip(2000,120,[{id:"c0",name:"ঢেঁড়স",qty:1,unit:"কেজি",price:120},{id:"t3",name:"মোমবাতি",qty:1,unit:"পিস",price:0}])],budget:15000};
const tp=P(wrap({app:"bazar",fmt:1,at:1,data:withTrips}));
t(tp.ok&&tp.data.trips.length===2&&tp.data.budget===15000,"trips + budget parsed");
t(P(wrap({app:"bazar",fmt:1,data:{sv:3,trips:[{date:"x",total:1,items:[]}]}})).err,"reject trip with bad date");
t(P(wrap({app:"bazar",fmt:1,data:{sv:3,trips:[{date:1,total:1}]}})).err,"reject trip without items");
t(P(wrap({app:"bazar",fmt:1,data:{sv:3,budget:-5}})).err,"reject negative budget");
const junk=P(wrap({app:"bazar",fmt:1,data:{sv:3,trips:[{date:1,total:5,evil:1,items:[{name:"a",price:5,evil:1}]}]}}));
eq(junk.data.trips,[{date:1,total:5,items:[{id:"",name:"a",qty:0,unit:"",price:5}]}],"trip fields sanitised");
const many=[];for(let i=0;i<250;i++)many.push(trip(i+1,1));
eq(P(wrap({app:"bazar",fmt:1,data:{sv:3,trips:many}})).data.trips.length,200,"more than 200 trips -> newest 200");
eq(P(wrap({app:"bazar",fmt:1,data:{sv:3}})).data.trips,[],"missing trips -> []");
// merge trips
const curT=JSON.parse(JSON.stringify(cur));curT.trips=[trip(2000,120),trip(3000,50)];curT.budget=0;
const mt=run("bkMerge")(curT,tp.data);
eq(mt.trips.map(x=>x.date),[1000,2000,3000],"merge trips: union, de-duplicated by date+total, sorted");
eq(mt.trips[0].items[0].id,"b6","catalog id kept");
t(mt.budget===15000,"phone has no budget -> take backup's");
curT.budget=9000;eq(run("bkMerge")(curT,tp.data).budget,9000,"phone budget wins");
// custom id inside backup trips is renumbered by name match (backup c0 'ঢেঁড়স' is c1 on this phone? here custom list differs)
const incT=JSON.parse(JSON.stringify(tp.data));incT.custom=[{id:"c0",name:"ঢেঁড়স",unit:"কেজি",cat:2}];
const curC=JSON.parse(JSON.stringify(cur));curC.trips=[];
const mc=run("bkMerge")(curC,incT);
eq(mc.trips[1].items.map(x=>x.id),["c1",""],"trip item custom id remapped (c0->c1), today-only id dropped");
const over=[];for(let i=0;i<150;i++)over.push(trip(10000+i,1));const curO=JSON.parse(JSON.stringify(cur));curO.trips=over;
const incO=JSON.parse(JSON.stringify(tp.data));incO.trips=[];for(let i=0;i<150;i++)incO.trips.push(trip(20000+i,2));
const mo=run("bkMerge")(curO,incO);t(mo.trips.length===200&&mo.trips[199].date===20149,"merge keeps newest 200");

// --- reminder
const DAY=864e5,now=Date.now();
const due=(st)=>{ctx.S=Object.assign({},empty,st);return run("bkDue()")};
t(due({freq:{b1:1},bkAt:now-31*DAY})===true,"due: backup 31 days old");
t(due({freq:{b1:1},bkAt:now-29*DAY})===false,"not due: 29 days");
t(due({freq:{b1:1},born:now-40*DAY})===true,"due: never backed up, app used 40 days");
t(due({freq:{b1:1},born:now-3*DAY})===false,"not due: new install");
t(due({bkAt:now-90*DAY})===false,"not due: nothing to lose");
t(due({freq:{b1:1},bkAt:now-90*DAY,bkSnooze:now+DAY})===false,"snoozed");
t(due({freq:{b1:1},bkAt:now-90*DAY,bkSnooze:now-DAY})===true,"snooze over");
console.log(bad?bad+" of "+n+" FAILED":"all "+n+" checks passed");process.exit(bad?1:0)
