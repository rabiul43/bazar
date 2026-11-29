// Run: node tests/stats.test.js   (no dependencies; extracts the real pure stats code from index.html)
const fs=require("fs"),vm=require("vm"),path=require("path");
const src=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b);if(i<0||j<0)throw new Error("marker missing "+a);return src.slice(i,j)};
const code=['var BN="০১২৩৪৫৬৭৮৯";function bn(n){return String(n).replace(/\\d/g,function(d){return BN[d]})}',
  cut("var BK_FMT=","/*BK-PURE-START*/"),cut("var MSH=","/*ST-PURE-END*/")].join("\n");
const ctx={Date,JSON,Math,Object,Array,isFinite,Number,String};vm.createContext(ctx);vm.runInContext(code,ctx);
let bad=0,n=0;const t=(ok,m)=>{n++;if(!ok){bad++;console.log("FAIL",m)}};
const eq=(a,b,m)=>t(JSON.stringify(a)===JSON.stringify(b),m+" got "+JSON.stringify(a)+" want "+JSON.stringify(b));
const f=(name,...a)=>ctx[name](...a);
const D=(y,m,d)=>new Date(y,m,d,12).getTime();

// money
[[0,"০"],[999,"৯৯৯"],[1000,"১,০০০"],[12500,"১২,৫০০"],[125000,"১,২৫,০০০"],[1250000,"১২,৫০,০০০"],[-1500,"-১,৫০০"],[2.6,"৩"],[NaN,"০"]].forEach(([i,e])=>eq(f("mny",i),e,"mny("+i+")"));
eq(f("mnyd",42.5),"৪২.৫","mnyd small keeps decimals");eq(f("mnyd",216.4),"২১৬","mnyd large rounds");eq(f("mnyd",33.333),"৩৩.৩৩","mnyd 2dp");
// month keys across a year boundary
eq(f("mkey",D(2026,0,5))-f("mkey",D(2025,11,31)),1,"mkey Dec->Jan is +1");
eq(f("mlabel",f("mkey",D(2026,10,29))),"নভেম্বর ২০২৬","mlabel");
eq(f("dshort",D(2026,10,9)),"৯ নভে ২০২৬","dshort");

const tr=(d,items)=>({date:d,total:items.reduce((s,x)=>s+x.price,0),items});
const it=(id,name,qty,unit,price)=>({id,name,qty,unit,price});
const T=[
 tr(D(2025,11,20),[it("b6","আলু",1,"কেজি",40)]),
 tr(D(2026,9,3),[it("b6","আলু",2,"কেজি",80),it("b12","ডিম",1,"হালি",50)]),
 tr(D(2026,9,17),[it("b6","আলু",1,"কেজি",44),it("",  "ধনেপাতা",1,"পিস",10)]),
 tr(D(2026,10,2),[it("b6","আলু",2,"কেজি",100),it("b12","ডিম",2,"হালি",110),it("",  "ধনেপাতা",1,"পিস",0)]),
];
const nov=f("mkey",D(2026,10,1)),oct=nov-1,dec25=f("mkey",D(2025,11,1));
eq([f("monthSum",T,nov),f("monthSum",T,oct),f("monthSum",T,nov-2)],[210,184,0],"monthSum");
let c=f("cmpMonth",T,nov);eq([c.cur,c.prev,c.hasPrev,c.diff,c.pct],[210,184,true,26,14],"cmpMonth up");
c=f("cmpMonth",T,oct);eq([c.hasPrev,c.pct],[false,null],"cmpMonth: no data last month -> hasPrev false");
c=f("cmpMonth",T,dec25+1);eq(c.hasPrev,true,"cmpMonth Jan sees Dec of previous year");
// aggregation & top lists
const agg=f("aggItems",T);const by=k=>agg.filter(a=>a.key===k)[0];
eq([by("b6").total,by("b6").count,by("b12").total,by("ধনেপাতা").count],[264,4,160,2],"aggItems totals/counts; name-keyed rows merged");
eq(f("topBy",agg,"spend").map(a=>a.name),["আলু","ডিম","ধনেপাতা"],"top spend order");
eq(f("topBy",agg,"freq").map(a=>a.name),["আলু","ডিম","ধনেপাতা"],"top freq: ডিম and ধনেপাতা both 2x, tie broken by higher spend");
const many=[];for(let i=0;i<9;i++)many.push(tr(D(2026,10,1),[it("b"+(i+1),"জিনিস"+i,1,"পিস",10*(i+1))]));
eq(f("topBy",f("aggItems",many),"spend").length,5,"top 5 cap");
eq(f("aggItems",[tr(1,[it("","constructor",1,"পিস",5),it("","__proto__",1,"পিস",7)])]).map(a=>a.name).sort(),["__proto__","constructor"],"odd item names are safe keys");
// price trend
let p=f("priceTrend",by("b6").recs);
eq([p.unit,p.pts.length,p.last,p.prev,p.min,p.max],["কেজি",4,50,44,40,50],"priceTrend per-unit values");
eq([p.diff,p.pct],[6,14],"priceTrend change vs previous");
p=f("priceTrend",[{date:1,qty:1,unit:"কেজি",price:40},{date:2,qty:1,unit:"পিস",price:10},{date:3,qty:2,unit:"পিস",price:30}]);
eq([p.unit,p.pts.map(x=>x.pp),p.other],["পিস",[10,15],1],"priceTrend uses latest unit, counts others");
p=f("priceTrend",[{date:1,qty:1,unit:"কেজি",price:0}]);eq([p.pts.length],[0],"no priced purchases -> no points");
eq(f("priceTrend",[{date:1,qty:2,unit:"কেজি",price:80}]).diff,null,"single point has no change");
// budget
const now=D(2026,10,29);
let b=f("budgetInfo",T,0,now,0);eq([b.on,b.spent],[false,210],"no budget");
b=f("budgetInfo",T,300,now,0);eq([b.on,b.over,b.left,b.pct],[true,false,90,70],"under budget");
b=f("budgetInfo",T,300,now,100);eq([b.over,b.left,b.spent],[true,-10,310],"open trip pushes over budget");
b=f("budgetInfo",T,210,now,0);eq(b.over,false,"exactly on budget is not over");
// charts: valid, no NaN/Infinity, tappable months
const ms=[0,1,2,3,4,5].map(i=>({k:nov-5+i,total:[0,500,1200,0,3000,210][i]}));
let svg=f("barChart",ms,nov,2500);
t(!/NaN|Infinity|undefined/.test(svg),"barChart has no NaN/undefined");eq((svg.match(/data-m=/g)||[]).length,6,"barChart: 6 tappable months");
t(/class="sb on"/.test(svg)&&/class="sbl"/.test(svg),"barChart highlights selection and draws budget line");
t(!/NaN|Infinity/.test(f("barChart",ms.map(m=>({k:m.k,total:0})),nov,0)),"barChart all zero");
[[1],[1,2],[5,5,5],[10,20,15,40,35,30,25,50,45,60,55,70,65,80,75]].forEach(a=>{
  const s=f("lineChart",a.map((pp,i)=>({date:1700000000000+i*864e5,pp})));t(!/NaN|Infinity|undefined/.test(s)&&/<svg/.test(s),"lineChart n="+a.length)});
console.log(bad?bad+" of "+n+" FAILED":"all "+n+" checks passed");process.exit(bad?1:0)
