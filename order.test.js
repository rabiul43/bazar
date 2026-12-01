// Run: node tests/order.test.js  (pulls the real order engine out of index.html)
const fs=require("fs"),vm=require("vm"),path=require("path");
const src=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const grab=(re,w)=>{const m=src.match(re);if(!m)throw new Error("not found: "+w);return m[0]};
const code=[grab(/var BN=.*\n/,"BN"),grab(/function num\(s\).*\n/,"num"),grab(/var CATS=\[\n[\s\S]*?\]\]\];\n/,"CATS"),
 grab(/function pn\(s\).*\n/,"pn"),grab(/function lev\(a,b\)[\s\S]*?return p\[n\]\}\n/,"lev"),grab(/var SUF=.*\n/,"SUF"),
 grab(/function tokEq\(a,b\)[\s\S]*?return false\}\n/,"tokEq"),
 grab(/var NUMW=\{\};[\s\S]*?\nfunction numVal\(tok\)/,"consts").replace(/\nfunction numVal\(tok\)$/,""),
 grab(/function numVal\(tok\)[\s\S]*?\n\/\* ===== "today only" box/,"order").replace(/\n\/\* ===== "today only" box/,"")].join("\n");
const ctx={S:{freq:{}}};vm.createContext(ctx);
try{vm.runInContext(code,ctx)}catch(e){console.log("load error",e.message);process.exit(1)}
const items=[];ctx.CATS.forEach((c,ci)=>c[1].forEach(x=>items.push({id:"b"+x[0],n:x[1],u:x[2],g:ci})));
let bad=0;const chk=(ok,m)=>{if(!ok){bad++;console.log("FAIL",m)}};
const run=t=>ctx.parseOrder(t,items).map(r=>({n:r.it?r.it.n:r.spoken,st:r.status,q:r.q}));
const names=t=>run(t).map(r=>r.n);
let r=run("আলু পেঁয়াজ রসুন আদা");chk(r.length===4,"4 names in one breath -> 4 rows: "+JSON.stringify(r));
chk(["আলু","পেঁয়াজ","রসুন","আদা"].every(n=>names("আলু পেঁয়াজ রসুন আদা").includes(n)),"all four recognised");
chk(run("আলু, পেঁয়াজ").length===2,"comma still works");
chk(names("মিষ্টি আলু পেঁয়াজ").join()==="মিষ্টি আলু,পেঁয়াজ","two-word item kept whole: "+names("মিষ্টি আলু পেঁয়াজ"));
r=run("দুই কেজি আলু আধা কেজি পেঁয়াজ রসুন");chk(r.length===3&&r[0].q===2&&r[1].q===.5,"quantities: "+JSON.stringify(r));
chk(run("আলু পেঁয়াজ রসুন আদা কাঁচা মরিচ টমেটো বেগুন").filter(x=>x.st==="ok").length===7,"seven in one breath");
r=run("সানসিল্ক শ্যাম্পু");chk(r.length===1,"unknown brand + known word stays one row: "+JSON.stringify(r));
r=run("আলু পেঁয়াজ সানসিল্ক");chk(r.length===3&&r[2].st==="new","unknown word becomes its own row: "+JSON.stringify(r));
console.log(bad?bad+" FAILED":"all "+"checks passed");process.exit(bad?1:0)
