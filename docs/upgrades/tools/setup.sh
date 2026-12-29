# usage: setup.sh <base>: make ids.json, cred.json and the ordinary test account (dev database only)
B=$1; cd /vercel/shots
[ -f cred.json ] || node -e 'const c=require("crypto");require("fs").writeFileSync("cred.json",JSON.stringify({email:"next16-upgrade-test@example.com",password:c.randomBytes(18).toString("base64url")}),{mode:0o600})'
node - "$B" <<'N'
const fs=require("fs");const B=process.argv[2];const c=JSON.parse(fs.readFileSync("cred.json"));
const id=(s,re)=>((s.match(re)||[])[1]);const g=async p=>{const r=await fetch(B+p);return [r.status,await r.text()]};
(async()=>{
 let l=await fetch(B+"/api/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(c)});
 if(l.status!==200){const r=await fetch(B+"/api/user",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...c,name:"Next16 Upgrade Test",location:"Test"})});console.log("signup",r.status,(await r.text()).slice(0,150).replace(/"picture".*/,""));
 l=await fetch(B+"/api/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(c)});}
 console.log("login",l.status);const ck=(l.headers.getSetCookie()||[]).map(x=>x.split(";")[0]).join("; ");
 const ga=async p=>{const r=await fetch(B+p,{headers:{cookie:ck}});return [r.status,await r.text()]};
 const H="([0-9a-f]{24})";const o={};
 let [s,t]=await ga("/projects/Wildmile");o.section=[...t.matchAll(/sections\/([A-Za-z]+)\\?"/g)].map(m=>m[1]).find(x=>x!=="edit"&&x!=="new");console.log("project",s);
 [s,t]=await ga("/cameratrap/camera");o.camera=id(t,new RegExp("camera/"+H));
 [s,t]=await ga("/api/cameratrap/locations");o.location=id(t,new RegExp('"_id":"'+H));
 [s,t]=await ga("/api/cameratrap/getCameratrapImages?limit=1");o.media=id(t,/"mediaID":"([^"]+)"/);console.log("images",s);
 [s,t]=await ga("/api/cameratrap/getDeployments");o.deployment=id(t,new RegExp('"_id":"'+H));console.log("deployments",s);
 // the trash history table loads through a server action, so read the ids in a browser
 const br=await require("playwright").chromium.launch();const pg=await br.newPage();
 pg.on("response",async r=>{if(r.request().method()==="POST"&&r.url().includes("/trash/history")){const x=await r.text().catch(()=>"");o.trash=o.trash||id(x,new RegExp('"_id":"'+H));}});
 await pg.goto(B+"/trash/history",{waitUntil:"networkidle"}).catch(()=>{});
 o.trash=o.trash||id(await pg.content(),new RegExp("trash/log/"+H))||id(await pg.content(),new RegExp('_id\\\\?":\\\\?"'+H));await br.close();
 fs.writeFileSync("ids.json",JSON.stringify(o));console.log(JSON.stringify(o));
})()
N
