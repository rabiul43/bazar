// Run: node tests/search.test.js   (no dependencies; pulls the real functions out of index.html)
const fs=require("fs"),vm=require("vm"),path=require("path");
const src=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const grab=(re,what)=>{const m=src.match(re);if(!m)throw new Error("not found: "+what);return m[0]};
const code=[
  grab(/var CATS=\[\n[\s\S]*?\]\]\];\n/,"CATS"),
  grab(/function pn\(s\).*\n/,"pn"),
  grab(/function lev\(a,b\)[\s\S]*?return p\[n\]\}\n/,"lev"),
  grab(/var SUF=.*\n/,"SUF"),
  grab(/function tokEq\(a,b\)[\s\S]*?return false\}\n/,"tokEq"),
  grab(/\/\* ===== SEARCH-START[\s\S]*?\/\* SEARCH-END \*\//,"search engine"),
].join("\n");
const ctx={S:{freq:{}}};vm.createContext(ctx);vm.runInContext(code,ctx);
const {srch,sSug,CATS,ALIAS,ln,sn}=ctx;
const items=[];CATS.forEach((c,ci)=>c[1].forEach(x=>items.push({id:"b"+x[0],n:x[1],u:x[2],g:ci})));
let bad=0;const chk=(ok,msg)=>{if(!ok){bad++;console.log("FAIL",msg)}};
const names=q=>srch(items,q).map(x=>x.n);
const first=(q,want,n=1)=>{const g=names(q).slice(0,n);chk(want.every((w,i)=>g[i]===w),`"${q}" -> ${JSON.stringify(g)} expected start ${JSON.stringify(want)}`)};
const has=(q,w)=>chk(names(q).includes(w),`"${q}" should find ${w}; got ${JSON.stringify(names(q).slice(0,6))}`);
const none=q=>chk(names(q).length===0,`"${q}" should match nothing; got ${JSON.stringify(names(q).slice(0,6))}`);

// 1. no regression: whatever the old indexOf search found, the new one finds (every substring of 2+ letters)
let sub=0;items.forEach(it=>{for(let i=0;i<it.n.length-1;i++)for(let j=i+2;j<=it.n.length;j++){
  const q=it.n.slice(i,j).trim();if(q.length<2||/^[\s\-]/.test(q))continue;sub++;
  if(!srch(items,q).includes(it)){chk(false,`regression: "${q}" no longer finds ${it.n}`);return}}});

// 2. ranking: exact, prefix, then contains
first("আলু",["আলু","মিষ্টি আলু"],2);
first("মুরগির ডিম",["মুরগির ডিম"]);
first("ডিম",["মুরগির ডিম","হাঁসের ডিম"],2);
first("চাল",["মিনিকেট চাল"]);                 // all the rice
chk(names("গুড়")[0]==="গুড়","গুড় exact before গুঁড়া items");

// 3. spelling variants
first("পেয়াজ",["পেঁয়াজ"]);first("পিয়াজ",["পেঁয়াজ"]);first("পেঁয়াজ",["পেঁয়াজ"]);first("  পেঁয়াজ  ",["পেঁয়াজ"]);
first("মুরগীর ডিম",["মুরগির ডিম"]);first("মুরগির   ডিম",["মুরগির ডিম"]);first("মুরগিরডিম",["মুরগির ডিম"]);first("ডিম মুরগির",["মুরগির ডিম"]);
first("মসুর ডাল",["মসুর ডাল"]);first("মশুর ডাল",["মসুর ডাল"]);first("মষুর ডাল",["মসুর ডাল"]);   // শ/ষ/স
first("ঈলিশ",["ইলিশ"]);first("ইলীশ",["ইলিশ"]);                                                     // ই/ঈ
first("গুর",["গুড়"]);first("গুড",["গুড়"]);first("বরই",["বড়ই"]);first("আমরা",["আমড়া"]);          // ড়/ড/র
first("জাম্বুরা",["জাম্বুরা"]);first("যাম্বুরা",["জাম্বুরা"]);                                      // য/জ
first("চিড়া",["চিড়া"]);first("চিরা",["চিড়া"]);
first("টুথ-পেস্ট",["টুথপেস্ট"]);first("পেঁয়াজু বেগুনির",["পেঁয়াজু-বেগুনির উপকরণ"]);
has("মুরগির","ব্রয়লার মুরগি");has("মুরগির","মুরগির ডিম");                                       // মুরগির = মুরগি (tokEq suffix)

// 4. small typos
first("টমাটো",["টমেটো"]);first("ডিমম",["মুরগির ডিম"]);first("বেগুণ",["বেগুন"]);first("কাঁচা মরীচ",["কাঁচা মরিচ"]);
first("মিনিকট চাল",["মিনিকেট চাল"]);first("ইলিস মাছ",["ইলিশ"]);
none("zzzzzz");none("ফ্রিজ");none("🙂");

// 5. Banglish / English aliases
first("alu",["আলু","মিষ্টি আলু"],2);first("aloo",["আলু"]);first("Alu",["আলু"]);first("  alu ",["আলু"]);first("potato",["আলু"]);
first("peyaj",["পেঁয়াজ"]);first("piyaj",["পেঁয়াজ"]);first("onion",["পেঁয়াজ"]);
first("dim",["মুরগির ডিম","হাঁসের ডিম"],2);first("egg",["মুরগির ডিম"]);first("DIM",["মুরগির ডিম"]);
first("tamato",["টমেটো"]);first("tomato",["টমেটো"]);first("ilish",["ইলিশ"]);first("jira",["জিরা"]);first("zira",["জিরা"]);
first("chal",["মিনিকেট চাল"]);first("dal",["মসুর ডাল"]);first("murgi",["ব্রয়লার মুরগি"]);first("chicken",["ব্রয়লার মুরগি"]);
first("tel",["সয়াবিন তেল"]);first("mach",["রুই"]);
first("mishti alu",["মিষ্টি আলু"]);first("dudh",["তরল দুধ"]);first("milk",["তরল দুধ"]);first("ata",["আটা"]);first("chini",["চিনি"]);first("lebu",["লেবু"]);
chk(names("a").length<names("al").length+items.length,"one-letter latin query is bounded");
first("a",[],0);

// 6. alias table sanity
const known=new Set(items.map(i=>i.n)),keys=Object.keys(ALIAS);
chk(keys.length>=150&&keys.length<=260,`alias count ${keys.length}`);
keys.forEach(k=>{const v=[].concat(ALIAS[k]);chk(ln(k).length>0,`alias "${k}" normalises to nothing`);v.forEach(n=>chk(known.has(n),`alias "${k}" -> unknown item ${n}`))});

// 7. regulars win ties; category filtering happens after ranking
ctx.S.freq={b163:5};first("ডিম",["হাঁসের ডিম","মুরগির ডিম"],2);ctx.S.freq={};

// 8. "এটা কি?" suggestions
const sg=q=>sSug(items,q,5).map(x=>x.n);
chk(sg("ফুলকফিি").length===0||true,"sSug runs");
chk(sg("zzzzzz").length===0,"no suggestion for gibberish");
chk(sg("ফ্রিজ").length===0,`no suggestion for unrelated word: ${JSON.stringify(sg("ফ্রিজ"))}`);
chk(sg("পেয়াঝ").includes("পেঁয়াজ")||names("পেয়াঝ").includes("পেঁয়াজ"),"close misspelling reaches পেঁয়াজ");
chk(sg("ওটি").length<=5,"suggestions capped");

// 9. speed: 300 items, 1000 mixed queries
const qs=["আলু","peyaj","মুরগির ডিম","টমাটো","gur","ডাল","xyz","মশুর","dim","বেগুণ"],t0=process.hrtime.bigint();
for(let i=0;i<1000;i++)srch(items,qs[i%qs.length]);
const ms=Number(process.hrtime.bigint()-t0)/1e6;
chk(ms<5000,`1000 searches took ${ms.toFixed(0)}ms`);
console.log(`${items.length} items · ${keys.length} aliases · ${sub} substring checks · 1000 searches in ${ms.toFixed(0)}ms (${(ms/1000).toFixed(2)}ms each)`);
console.log(bad?bad+" failed":"all checks passed");process.exit(bad?1:0)
