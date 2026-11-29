// Run: node tests/qtxt.test.js   (no dependencies; pulls the real functions out of index.html)
const fs=require("fs"),vm=require("vm"),path=require("path");
const src=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const grab=(re,what)=>{const m=src.match(re);if(!m)throw new Error("not found: "+what);return m[0]};
const code=[
  grab(/var BN="[^"]+";/,"BN"),
  grab(/function bn\(n\)\{return String\(n\)\.replace\(\/\\d\/g.*\n/,"bn"),
  grab(/function num\(s\).*\n/,"num"),
  grab(/var W_DER=.*\n/,"W_DER"),
  grab(/function qtxt\(q\)[\s\S]*?return bn\(\+q\.toFixed\(2\)\)\}\n/,"qtxt"),
  grab(/function pn\(s\).*\n/,"pn"),
  grab(/var NUMW=\{\};[\s\S]*?\}\)\(\);\n/,"NUMW"),
  grab(/var MODS=.*\n/,"MODS"),
  grab(/var UW=\{\};[\s\S]*?\}\)\(\);\n/,"UW"),
  grab(/function numVal\(tok\)[\s\S]*?\n  return\/.*\n/,"numVal"),
  grab(/function qtyAt\(tk,i\)[\s\S]*?\n  return null\}\n/,"qtyAt"),
  grab(/function parse\(t\)[\s\S]*?\n  return o\}\n/,"parse"),
].join("\n");
const ctx={};vm.createContext(ctx);vm.runInContext(code,ctx);
const {qtxt,parse}=ctx,B=s=>s.replace(/\d/g,d=>"০১২৩৪৫৬৭৮৯"[d]);
const D="দেড়",A="আড়াই";
const cases=[ // [input, expected qtxt]
 [0,"০"],[0.25,"¼"],[0.5,"½"],[0.75,"¾"],[1,"১"],[1.25,"সোয়া ১"],[1.5,D],[1.75,"পৌনে ২"],
 [2,"২"],[2.25,"সোয়া ২"],[2.5,A],[2.75,"পৌনে ৩"],[3.5,"সাড়ে ৩"],[4.5,"সাড়ে ৪"],[9.75,"পৌনে ১০"],
 [0.1+0.2+0.2,"½"],[1.3333,"১.৩৩"],[0.3,"০.৩"],[2.6,"২.৬"],[250,"২৫০"],[1500,"১৫০০"],[100.5,"১০০.৫"],[12.5,"সাড়ে ১২"],
];
let bad=0;
const chk=(ok,msg)=>{if(!ok){bad++;console.log("FAIL",msg)}};
cases.forEach(([i,e])=>{const g=qtxt(i);const norm=x=>x.normalize("NFC");chk(norm(g)===norm(e),`qtxt(${i}) = "${g}" expected "${e}"`)});
// round trip: WhatsApp line -> parse -> same quantity & unit
[0.25,0.5,0.75,1,1.25,1.5,1.75,2,2.25,2.5,2.75,3.5,5,10,12.5,0.1,1.3,2.6,250,1500].forEach(q=>{
  ["কেজি","পিস","হালি","গ্রাম"].forEach(u=>{
    const line="☐ চিনি-বাদাম — "+qtxt(q)+" "+u, r=parse(line)[0];
    chk(r&&Math.abs(r.q-q)<0.005&&r.u===u&&r.n==="চিনি-বাদাম",`round-trip ${q} ${u}: "${line}" -> ${JSON.stringify(r)}`)})});
// legacy / hand-typed forms
[["আলু — ১½ কেজি",1.5],["আলু — ২.৫ কেজি",2.5],["আলু - 2.5 kg",2.5],["আলু — ¾ কেজি",0.75],["আলু — সাড়ে ৩ লিটার",3.5],["আলু — দেড় কেজি",1.5],["আলু — আড়াই কেজি",2.5],["আলু — সোয়া ১ কেজি",1.25],["আলু — পৌনে ২ কেজি",1.75],["• আলু — ৩",3]]
 .forEach(([l,q])=>{const r=parse(l)[0];chk(r&&Math.abs(r.q-q)<1e-9,`parse("${l}") -> ${JSON.stringify(r)}`)});
chk(parse("👉 অ্যাপে খুলুন:\nhttps://x.y/#l2=abc").length===0,"links skipped");
console.log(bad?bad+" failed":"all checks passed");process.exit(bad?1:0)
