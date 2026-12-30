// RTDB mínimo para pruebas: listen, put, merge no, onDisconnect set. Reglas vía targaryen.
const {WebSocketServer}=require('ws'),T=require('targaryen');const rules=JSON.parse(require('fs').readFileSync(process.argv[2]));let root={},subs=[];
const parts=p=>p.split('/').filter(Boolean),get=p=>parts(p).reduce((o,k)=>o?.[k],root)??null;
const clean=o=>{if(o&&typeof o=='object'){for(const k in o){o[k]=clean(o[k]);if(o[k]==null)delete o[k]}return Object.keys(o).length?o:null}return o??null};
const set=(p,v)=>{const a=parts(p);if(!a.length){root=clean(v)||{};return}let o=root;for(const k of a.slice(0,-1))o=(o[k]&&typeof o[k]=='object')?o[k]:(o[k]={});if(v==null)delete o[a.at(-1)];else o[a.at(-1)]=v;root=clean(root)||{}};
const db=()=>T.database(rules,JSON.parse(JSON.stringify(root)),Date.now());
const can=(op,p,v)=>{try{return (op=='r'?db().read('/'+parts(p).join('/')):db().write('/'+parts(p).join('/'),v)).allowed}catch(e){console.log('rule',e.message);return false}};
const notify=p=>{const P='/'+parts(p).join('/')+'/';for(const s of subs){const Q='/'+parts(s.p).join('/')+'/';if(P.startsWith(Q))s.tx({t:'d',d:{a:'d',b:{p:parts(p).join('/'),d:get(p)}}});else if(Q.startsWith(P))s.tx({t:'d',d:{a:'d',b:{p:parts(s.p).join('/'),d:get(s.p)}}})}};
new WebSocketServer({port:5000,host:'127.0.0.1'}).on('connection',ws=>{const od=[];const tx=o=>ws.readyState==1&&ws.send(JSON.stringify(o));let buf='',left=0;
tx({t:'c',d:{t:'h',d:{ts:Date.now(),v:'5',h:'127.0.0.1:5000',s:'x'+Math.random()}}});
ws.on('message',r=>{r=r.toString();if(left){buf+=r;if(--left)return;r=buf;buf=''}else if(/^\d{1,6}$/.test(r)){if(r!=='0'){left=+r;buf=''}return}
const m=JSON.parse(r);if(m.t!='d')return;const {r:id,a,b}=m.d,ok=(s='ok',d='')=>tx({t:'d',d:{r:id,b:{s,d}}});const no=()=>ok('permission_denied','Permission denied');
if(a=='q'){if(!can('r',b.p))return no();subs.push({p:b.p,tx,ws});tx({t:'d',d:{a:'d',b:{p:parts(b.p).join('/'),d:get(b.p)}}});ok('ok',{})}
else if(a=='n'){subs=subs.filter(s=>!(s.ws==ws&&s.p==b.p));ok()}
else if(a=='p'){if(!can('w',b.p,b.d)){console.log('DENY',b.p);return no()}set(b.p,b.d);notify(b.p);ok()}
else if(a=='o'){od.push([b.p,b.d]);ok()}else ok()});
ws.on('close',()=>{subs=subs.filter(s=>s.ws!=ws);od.forEach(([p,d])=>{set(p,d);notify(p)})})});console.log('up');
