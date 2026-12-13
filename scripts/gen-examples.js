const crypto=require('crypto'),fs=require('fs');const A=require('./examples.js'),B=require('./examples2.js');const X={people:{...A.people,...B.people},stories:[...A.stories,...B.stories],comments:[...A.comments,...B.comments],replies:[...A.replies,...B.replies]};
const uuid=s=>{const h=crypto.createHash('md5').update('career-stories:'+s).digest('hex');return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`};
const q=v=>v==null?'null':"'"+String(v).replace(/'/g,"''")+"'";
const sa=k=>JSON.stringify({key:k,...X.people[k],example:true});
let o=`-- More fictional example writers and stories, so the app feels populated for testing.\n-- Every person here is invented and labeled "Example" in the app. Safe to run more than once.\n\n`;
for(const s of X.stories){let hl=null;const chapters=s.ch.map((c,ci)=>{if(c[2]===1)hl={chapter:ci,paragraph:c[1].length-1};return {title:c[0],paragraphs:c[1]}});
 o+=`insert into public.stories (id,seed_author,title,dek,tags,chapters,highlight,visibility,moment,is_seed,created_at) values (${q(uuid(s.id))},${q(sa(s.by))}::jsonb,${q(s.title)},${q(s.dek)},${q('{'+s.tags.map(t=>'"'+t+'"').join(',')+'}')}::text[],${q(JSON.stringify(chapters))}::jsonb,${hl?q(JSON.stringify(hl))+'::jsonb':'null'},'description',${q(s.moment||null)},true, now() - interval '${Math.floor(Math.random()*20)+1} days') on conflict (id) do nothing;\n`;}
o+='\n';
X.comments.forEach(([sid,who,t],i)=>{o+=`insert into public.comments (id,story_id,passage,seed_author,body,created_at) values (${q(uuid('ec:'+i))},${q(uuid(sid))},'main',${q(sa(who))}::jsonb,${q(t)}, now() - interval '${i+2} hours') on conflict (id) do nothing;\n`});
X.replies.forEach(([sid,idx,who,t],i)=>{const parent=X.comments.map((c,k)=>[c,k]).filter(([c])=>c[0]===sid)[idx][1];o+=`insert into public.comments (id,story_id,passage,seed_author,parent_id,body) values (${q(uuid('er:'+i))},${q(uuid(sid))},'main',${q(sa(who))}::jsonb,${q(uuid('ec:'+parent))},${q(t)}) on conflict (id) do nothing;\n`});
fs.writeFileSync(process.argv[2],o);console.log('ok',X.stories.length,'stories');
