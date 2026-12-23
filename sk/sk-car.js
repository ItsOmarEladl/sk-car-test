/* Supa Koto: matte or gloss, on four real photos. No library, no outside request.
   const car = SKCar.mount(element, { lang:'ar', fin:'matte', film:'matte', col:'red', parts:true, title:true, base:'img/' });
   car.set({fin:'gloss'}) · car.set({film:'plus'}) · car.set({col:'blue'}) · car.setLang('en') · car.get() · car.destroy()
   Every choice fires a 'skcar' event on the element: event.detail = { fin, film, col, part }
   Matte has three really matte cars, one for each film; nothing on them is painted. Colours belong to gloss only. */
(()=>{'use strict';
/* ---- words the customer reads: [Arabic, English] ---- */
const TXT={
 title:['ماذا تريد أن يرى الناس؟','What do you want people to see?'],
 matte:['مطفي','Matte'],gloss:['لامع','Gloss'],
 sayMatte:['المطفي يريك شكل السيارة نفسها.','Matte shows you the car itself.'],
 sayGloss:['اللامع يريك الأضواء على غطاء المحرك.','Gloss shows you the lights on the bonnet.'],
 hint:['حرّك إصبعك، والضوء يتحرك معه','Move your finger and the light follows'],
 note:['سيارة حقيقية من صور Supa Koto. الضوء المتحرك ولون السيارة توضيحيان.','A real car from Supa Koto’s photos. The moving light and the colour are a preview.'],
 noteMatte:['سيارة مطفية حقيقية من صور Supa Koto، مثال على الشكل. نحدد معك الفيلم المناسب وقت الفحص. الضوء المتحرك توضيحي.','A real matte car from Supa Koto’s photos, as an example of the look. We settle the film for your car at the inspection. The moving light is a preview.'],
 film:['أي فيلم مطفي','Which matte film'],
 same:['بالعين، الثلاثة متقاربة جداً. الفرق في الفيلم نفسه.','To the eye the three are very close. The difference is in the film itself.'],
 finish:['مطفي أو لامع','Matte or gloss'],colour:['لون السيارة اللامعة','Colour of the gloss car'],
 carGloss:['سيارة Mercedes C-Class لامعة','A gloss Mercedes C-Class'],
 back:['السيارة كاملة','Back to the whole car'],next:['الجزء التالي','Next part']};
/* the three matte films: key, name, what the customer reads, car in the photo, its colour, where its nose points (1 right, -1 left) */
const FILMS=[
 ['matte','Matte',['ضمانه 10 سنوات.','10 year warranty.'],['سيارة Avatr سوداء مطفية','A matte black Avatr'],'black',1],
 ['plus','Matte Plus',['ضمان أطول: 15 سنة.','A longer warranty: 15 years.'],['سيارة XPeng P7 سوداء مطفية','A matte black XPeng P7'],'black',-1],
 ['satin','Satin Matte',['نصف مطفي. ضمانه 10 سنوات.','Half matte. 10 year warranty.'],['سيارة Mercedes C-Class رمادية مطفية','A matte grey Mercedes C-Class'],'grey',-1]];
const FI=k=>FILMS.find(x=>x[0]===k);
const COL=[['red',[150,6,12],'أحمر','Red'],['white',[240,241,241],'أبيض','White'],['black',[13,14,16],'أسود','Black'],['silver',[168,172,178],'فضي','Silver'],['grey',[82,86,92],'رمادي','Grey'],['blue',[16,48,140],'أزرق','Blue'],['green',[30,58,44],'أخضر','Green'],['sand',[186,162,124],'رملي','Sand']];
/* gloss car only: key, x, y on the photo (0 to 1), zoom, name, what happens there, what film does, the honest limit */
const PARTS=[];
/* ---- drawing ---- */
const VS='attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const HEAD=`precision highp float;varying vec2 v;
vec3 lin(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 srgb(vec3 c){return mix(c*12.92,1.055*pow(max(c,1e-6),vec3(1./2.4))-.055,step(.0031308,c));}
vec3 soft(vec3 o){vec3 h=vec3(.72);return mix(o,h+(1.-h)*(1.-exp(-(o-h)/(1.-h))),step(h,o));}
`;
/* matte: the photo is the paint. A long lamp is carried from the tail to the nose; the surface spreads it wide */
const FM=HEAD+`uniform sampler2D B,M,R;uniform float dim,p,t,sx;
void main(){vec3 b=texture2D(B,v).rgb,r=normalize(texture2D(R,v).rgb*2.-1.);float m=texture2D(M,v).g,l=0.;
 for(int i=0;i<4;i++){vec3 d=normalize(vec3((-1.5+3.*t)*sx,.75,-1.4+1.3*t+float(i)*.3333));l+=exp((dot(r,d)-1.)/.088);}
 vec3 o=lin(b)*dim+l*.425*p*m*.30*vec3(1.,.99,.97);
 o+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.0012;
 gl_FragColor=vec4(p>.001||dim<.999?srgb(clamp(soft(o),0.,1.)):b,1.);}`;
/* gloss: only the paint of the photo changes colour; the lamp stays a sharp line */
const FG=HEAD+`uniform sampler2D B,A,N,C;uniform vec2 ns;uniform vec3 k0,k1;uniform float w0,w1,go,la,lx;
float at(float i){return texture2D(A,vec2(v.x,(clamp(v.y,.002,.998)+i)/4.)).g;}
vec3 paint(vec3 k,float w,vec3 base,vec4 a,vec3 c,float l){float y=dot(k,vec3(.2126,.7152,.0722)),sc=1.-.55*min(1.,y/.8);
 vec3 o=(k*a.r*1.3*c+(a.a*a.a*1.6+l)*sc*(c*.5+.5))*(.12+.88*a.g);return mix(srgb(clamp(soft(o),0.,1.)),base+l*sc*.8,w);}
void main(){vec3 base=texture2D(B,v).rgb,c=texture2D(C,v).rgb*1.6;vec4 a=vec4(at(0.),at(1.),at(2.),at(3.));
 /* where each panel sends the light: a 16 bit angle read smoothly, so the line has no steps */
 vec2 q=v*ns-.5,b=floor(q),t=q-b,u=vec2(65280.,255.)/65535.;vec4 g=vec4((1.-t.x)*(1.-t.y),t.x*(1.-t.y),(1.-t.x)*t.y,t.x*t.y);
 vec3 m0=texture2D(N,(b+vec2(.5,.5))/ns).rgb,m1=texture2D(N,(b+vec2(1.5,.5))/ns).rgb,m2=texture2D(N,(b+vec2(.5,1.5))/ns).rgb,m3=texture2D(N,(b+vec2(1.5,1.5))/ns).rgb;
 float an=dot(g,vec4(dot(m0.xy,u),dot(m1.xy,u),dot(m2.xy,u),dot(m3.xy,u)))*6.4-3.2-lx,win=dot(g,vec4(m0.z,m1.z,m2.z,m3.z));
 float l=la*win*(smoothstep(.055,.03,abs(an))+.75*smoothstep(.022,.010,abs(an-.17))+.75*smoothstep(.022,.010,abs(an+.17)));
 float e=smoothstep(-.03,.03,go*1.3-.12-v.x+(v.y-.5)*.12);
 gl_FragColor=vec4(mix(base,mix(paint(k0,w0,base,a,c,l),paint(k1,w1,base,a,c,l),e),a.b),1.);}`;
const show=(u,x)=>new Promise((r,j)=>{const i=new Image;if(x)i.crossOrigin='anonymous';i.onload=()=>r(i);i.onerror=()=>j(Error(u));i.src=u});
const pic=u=>fetch(u).then(r=>{if(!r.ok)throw Error(u);return r.blob()}).then(b=>{const o=URL.createObjectURL(b);return show(o).finally(()=>URL.revokeObjectURL(o))}).catch(()=>show(u,1));
const kept={},maps=(b,f)=>kept[b+f]||(kept[b+f]=Promise.all((f!=='gloss'?['','_m','_r']:['','_m','_n','_c']).map(k=>pic(b+f+k+'.webp'))).catch(e=>{delete kept[b+f];throw e}));
const lin=c=>c.map(v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4);
function painter(cv,im,f){
 cv.width=im[0].naturalWidth;cv.height=im[0].naturalHeight;
 const g=cv.getContext('webgl',{alpha:false,antialias:false});if(!g)throw Error('webgl');
 const sh=(t,s)=>{const o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(o)||'shader');return o},p=g.createProgram();
 g.attachShader(p,sh(g.VERTEX_SHADER,VS));g.attachShader(p,sh(g.FRAGMENT_SHADER,f!=='gloss'?FM:FG));g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error('link');g.useProgram(p);
 g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);const l=g.getAttribLocation(p,'p');g.enableVertexAttribArray(l);g.vertexAttribPointer(l,2,g.FLOAT,false,0,0);
 g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL,g.NONE);const names=f!=='gloss'?'BMR':'BANC';
 im.forEach((m,i)=>{const z=names[i]==='N'?g.NEAREST:g.LINEAR;g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,g.createTexture());for(const[k,v]of[[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE],[g.TEXTURE_MIN_FILTER,z],[g.TEXTURE_MAG_FILTER,z]])g.texParameteri(g.TEXTURE_2D,k,v);g.texImage2D(g.TEXTURE_2D,0,g.RGB,g.RGB,g.UNSIGNED_BYTE,m);g.uniform1i(g.getUniformLocation(p,names[i]),i)});
 const U={},u=k=>U[k]||(U[k]=g.getUniformLocation(p,k)),n=(k,v)=>g.uniform1f(u(k),v);
 g.viewport(0,0,cv.width,cv.height);if(f==='gloss')g.uniform2f(u('ns'),im[2].naturalWidth,im[2].naturalHeight);
 return{draw(s){if(f!=='gloss'){const x=FI(f)[5];n('sx',x);n('dim',s.dim);n('p',s.p);n('t',x>0?s.t:1-s.t)}else{g.uniform3fv(u('k0'),s.a.k);n('w0',s.a.w);g.uniform3fv(u('k1'),s.b.k);n('w1',s.b.w);n('go',s.go);n('la',s.la);n('lx',s.lx)}g.drawArrays(g.TRIANGLES,0,3)},end(){g.getExtension('WEBGL_lose_context')?.loseContext()}}}
const el=(t,c,at={})=>{const e=document.createElement(t);if(c)e.className=c;for(const k in at)e.setAttribute(k,at[k]);return e};
const ss=(t,a,b)=>{const q=Math.max(0,Math.min(1,(t-a)/(b-a)));return q*q*(3-2*q)},X0=-1.15,X1=1.75;

function mount(host,opt={}){
 const o={lang:'ar',fin:'matte',film:'matte',col:'red',parts:true,title:true,base:'img/',...opt},still=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const st={fin:o.fin==='gloss'?'gloss':'matte',film:FI(o.film)?o.film:'matte',col:COL.some(c=>c[0]===o.col)?o.col:'red',part:-1};
 let lang=o.lang==='en'?'en':'ar',dead=false,failed=false,raf=0,held=0,io=null;const T=a=>a[lang==='ar'?0:1],K=()=>st.fin==='gloss'?'gloss':st.film,colour=()=>st.fin==='gloss'?st.col:FI(st.film)[4];
 const tone=()=>({k:lin(COL.find(x=>x[0]===st.col)[1]),w:+(st.col==='white')});
 const M={dim:1,p:0,t:.5,at:0},G={a:tone(),b:tone(),go:1,la:0,lx:.3,at:0};
 /* built once, then only what changed is changed, so keyboard focus is never lost */
 const root=el('div','skc'),stage=el('div','skc-stage'),zoom=el('div','skc-zoom'),pins=el('div','skc-pins'),hint=el('p','skc-hint');
 const V={};for(const f of[...FILMS.map(x=>x[0]),'gloss']){const w=el('div','skc-car'),im=el('img','',{alt:'',width:1280,height:883,decoding:'async'}),cv=el('canvas','',{role:'img'});cv.hidden=true;w.append(im,cv);zoom.append(w);V[f]={w,im,cv,d:null,src:f!=='gloss'?f+'.webp':'gloss_red.webp'};cv.addEventListener('webglcontextlost',e=>{e.preventDefault();if(!dead)fail()})}
 const still1=f=>{const v=V[f];if(!v.im.getAttribute('src'))v.im.src=o.base+v.src};
 zoom.append(pins);stage.append(zoom,hint);
 const ctl=el('div','skc-ctl'),pick=el('div'),h=el('h2','skc-title'),fins=el('div','skc-fins',{role:'group'}),say=el('p','skc-say',{'aria-live':'polite'}),films=el('div','skc-films',{role:'group'}),about=el('p','skc-about',{'aria-live':'polite'}),cols=el('div','skc-cols',{role:'group'}),note=el('p','skc-note'),card=el('div','skc-card',{'aria-live':'polite'});
 const fb=['matte','gloss'].map(f=>{const b=el('button','',{type:'button'}),s=el('span');b.append(el('i','skc-sw '+f),s);b.onclick=()=>set({fin:f});fins.append(b);return b});
 const mb=FILMS.map(x=>{const b=el('button','',{type:'button'}),s=el('span','',{dir:'ltr'});s.textContent=x[1];b.append(el('img','',{src:o.base+x[0]+'_s.webp',alt:'',width:256,height:128,decoding:'async'}),s);b.onclick=()=>set({film:x[0]});films.append(b);return b});
 const cb=COL.map(c=>{const b=el('button','skc-sw gloss',{type:'button'});b.style.setProperty('--c',`rgb(${c[1]})`);b.onclick=()=>set({col:c[0]});cols.append(b);return b});
 const pb=o.parts?PARTS.map((p,i)=>{const b=el('button','',{type:'button'});b.style.left=p[1]*100+'%';b.style.top=p[2]*100+'%';b.append(el('i'));b.onclick=()=>{part(i);nxt.focus({preventScroll:true})};pins.append(b);return b}):[];
 const back=el('button','skc-back',{type:'button'}),ch=el('h2','skc-title'),c1=el('p'),c2=el('p','skc-do'),c3=el('p','skc-lim'),nxt=el('button','skc-next',{type:'button'}),ns=el('span');nxt.append(ns);
 back.onclick=()=>{const i=st.part;part(-1);pb[i]?.focus({preventScroll:true})};nxt.onclick=()=>part((st.part+1)%PARTS.length);
 card.append(back,ch,c1,c2,c3,nxt);if(o.title)pick.append(h);pick.append(fins,say,films,about,cols,note);ctl.append(pick,card);root.append(stage,ctl);host.replaceChildren(root);
 function ui(){
  root.lang=lang;root.dir=lang==='ar'?'rtl':'ltr';h.textContent=T(TXT.title);hint.textContent=T(TXT.hint);back.textContent=T(TXT.back);ns.textContent=T(TXT.next);fins.setAttribute('aria-label',T(TXT.finish));cols.setAttribute('aria-label',T(TXT.colour));
  films.setAttribute('aria-label',T(TXT.film));for(const x of FILMS)V[x[0]].cv.setAttribute('aria-label',V[x[0]].im.alt=T(x[3]));V.gloss.cv.setAttribute('aria-label',V.gloss.im.alt=T(TXT.carGloss));
  const m=st.fin==='matte';root.classList.toggle('skc-g',!m);for(const f in V)V[f].w.classList.toggle('on',f===K());note.textContent=T(m?TXT.noteMatte:TXT.note);
  films.hidden=about.hidden=!m;FILMS.forEach((x,i)=>mb[i].setAttribute('aria-pressed',x[0]===st.film));const ab=T(FI(st.film)[2])+' '+T(TXT.same);if(about.textContent!==ab)about.textContent=ab;
  ['matte','gloss'].forEach((f,i)=>{fb[i].lastChild.textContent=T(TXT[f]);fb[i].setAttribute('aria-pressed',f===st.fin)});fb[1].firstChild.style.setProperty('--c',`rgb(${COL.find(x=>x[0]===st.col)[1]})`);
  COL.forEach((c,i)=>{cb[i].setAttribute('aria-label',T([c[2],c[3]]));cb[i].setAttribute('aria-pressed',c[0]===st.col)});cols.hidden=m||failed;pins.hidden=m;
  const line=T(m?TXT.sayMatte:TXT.sayGloss);if(say.textContent!==line)say.textContent=line;
  const p=PARTS[st.part],pc=v=>Math.max(0,Math.min(100,v*100))+'%';
  pb.forEach((b,i)=>{b.setAttribute('aria-label',T(PARTS[i][4]));b.setAttribute('aria-pressed',st.part===i)});
  root.classList.toggle('skc-in',!!p);card.hidden=!p;pick.hidden=!!p;zoom.style.transform=p?`scale(${p[3]})`:'';
  if(p){zoom.style.transformOrigin=`${pc((p[1]*p[3]-.5)/(p[3]-1))} ${pc((p[2]*p[3]-.42)/(p[3]-1))}`;ch.textContent=T(p[4]);c1.textContent=T(p[5]);c2.textContent=T(p[6]);c3.textContent=T(p[7])}
 }
 const kick=()=>{if(!raf&&!dead)raf=requestAnimationFrame(step)},near=(s,k,to,r)=>{const d=to-s[k];if(Math.abs(d)<.004){s[k]=to;return false}s[k]+=d*(still?1:r);return true};
 /* the opening: a dark room, one light passes over the car, then the room comes up */
 const pass=()=>{if(st.fin==='matte'){if(V[K()].d&&!still){M.at=performance.now();kick()}else kick()}else{G.at=performance.now();if(still)G.go=1;kick()}};
 function step(n){raf=0;if(dead)return;let more=false;const d=V[K()].d;if(!d)return;
  if(st.fin==='matte'){
   if(M.at&&!held){const t=(n-M.at)/1000;M.dim=.13+.19*ss(t,0,.5)+.68*ss(t,1.9,3);M.t=ss(t,.2,2.6);if(FI(st.film)[5]<0)M.t=1-M.t;M.p=ss(t,.1,.6)*(1-ss(t,2.1,2.8));if(t<3)more=true;else{M.at=0;M.dim=1;M.p=0}}
   else{M.at=0;more=near(M,'dim',held?.36:1,.12)|near(M,'p',held?1:0,.14)}
  }else{
   if(G.at){const t=Math.min(1,Math.max(0,(n-G.at)/(still?1:900))),e=t<.5?2*t*t:1-2*(1-t)*(1-t);G.go=e;if(!still&&!held){G.la=.95*Math.sin(Math.PI*t);G.lx=X0+(X1-X0)*e}if(t<1)more=true;else{G.at=0;G.go=1}}
   if(!G.at)more=near(G,'la',held?1:0,.16)||more}
  d.draw(st.fin==='matte'?M:G);if(more)kick()}
 function tell(){host.dispatchEvent(new CustomEvent('skcar',{bubbles:true,detail:{fin:st.fin,film:st.fin==='matte'?st.film:null,col:colour(),part:PARTS[st.part]?.[0]||null}}))}
 function set(q){if(dead)return;const m=FI(q.film)?q.film:st.film,f=q.fin==='matte'||q.fin==='gloss'?q.fin:m!==st.film?'matte':st.fin,c=q.col&&COL.some(x=>x[0]===q.col)&&!failed?q.col:st.col;if(f===st.fin&&c===st.col&&m===st.film)return;
  const swap=f!==st.fin;st.fin=f;st.film=m;const k=K();if(c!==st.col||swap){st.col=c;G.a=G.b;G.b=tone();if(swap)G.a=G.b}st.part=-1;held=0;
  if(!V[k].d)still1(k);root.classList.remove('skc-wait');if(f==='matte'&&!still&&!failed){M.dim=.13;M.p=0;if(V[k].d)V[k].d.draw(M);else root.classList.add('skc-wait')}ui();if(!failed)load(k);pass();tell()}
 function part(i){if(st.fin!=='gloss')return;st.part=i;ui();if(!still&&i>=0){G.a=G.b;pass()}tell()}
 let on=0;const mv=e=>{const b=stage.getBoundingClientRect(),x=Math.max(0,Math.min(1,(e.clientX-b.left)/b.width));M.t=x;G.lx=X0+(X1-X0)*x;held=1;hint.hidden=true;kick()},up=()=>{on=0;if(held){held=0;kick()}};
 stage.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;on=1;mv(e)});
 stage.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'?!e.target.closest('button'):on)mv(e)});
 for(const k of['pointerup','pointercancel','pointerleave'])stage.addEventListener(k,up);
 /* an old phone, or no WebGL: the two real still pictures, and the buttons still work */
 function fail(){if(dead||failed)return;failed=true;st.col='red';st.part=-1;for(const f in V){V[f].d=null;V[f].cv.hidden=true;V[f].im.hidden=false}still1(K());root.classList.remove('skc-wait');hint.hidden=true;for(const b of pb)b.hidden=false;ui()}
 function load(f){const v=V[f];if(v.d||v.busy)return;v.busy=1;maps(o.base,f).then(im=>{v.busy=0;if(dead||failed)return;v.d=painter(v.cv,im,f);
   const mine=f===K();if(mine&&f!=='gloss'&&!still){M.dim=.13;M.p=0}v.d.draw(f!=='gloss'?M:G);v.cv.hidden=false;v.im.hidden=true;if(mine){root.classList.remove('skc-wait');pass()}
   /* then the others, one at a time, when the phone is free */
   const more=Object.keys(V).find(k=>!V[k].d&&!V[k].busy);if(more)(window.requestIdleCallback||(c=>setTimeout(c,1500)))(()=>{if(!dead)load(more)},{timeout:6000})
  }).catch(e=>{v.busy=0;console.warn('SKCar shows still pictures:',e&&e.message);fail()})}
 still1(K());if(!still&&st.fin==='matte')root.classList.add('skc-wait');ui();
 if('IntersectionObserver'in window){io=new IntersectionObserver(v=>{if(v.some(x=>x.isIntersecting)){io.disconnect();load(K())}},{threshold:.25});io.observe(stage)}else load(K());
 return{set,setLang(l){lang=l==='en'?'en':'ar';ui()},get:()=>({fin:st.fin,film:st.fin==='matte'?st.film:null,col:colour(),part:PARTS[st.part]?.[0]||null,ready:!!V[K()].d,failed}),destroy(){if(dead)return;dead=true;io?.disconnect();cancelAnimationFrame(raf);for(const f in V)V[f].d?.end();root.remove()}}}
window.SKCar={mount,finishes:['matte','gloss'],films:FILMS.map(x=>x[0]),colours:COL.map(c=>c[0])};
})();
