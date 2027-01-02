// Neural network for the bots: one part picks the next goal, the other guesses the chance of winning (used only in training).
// makeNet(H): H is the number of neurons in each part.
var makeNet = function (H) {
const SN=66,GN=27;
function stateF(o){const f=[];for(let i=0;i<8;i++)f.push(Math.min(o.h[i],8)/4);for(let i=0;i<8;i++)f.push(o.rate[i]*3);for(let i=0;i<8;i++)f.push((4-o.ratio[i])/2);
 f.push(o.nset/3,o.ncity/3,o.meta,o.vp/o.goal,(o.goal-o.vp)/5,o.roads/10,o.ships/8,o.len/8,o.routeMine,o.routeOther);for(let i=0;i<3;i++)f.push(o.tr[i]/4);for(let i=0;i<3;i++)f.push(o.kn[i]/2);for(let i=0;i<3;i++)f.push(o.act[i]/2);
 const hs=o.h.reduce((a,b)=>a+b,0);f.push(o.walls/2,o.ncards/3,o.crane?1:0,o.medicine?1:0,hs/10,hs>7+2*o.walls?1:0,o.barb/7,o.def/4,o.cities/5,(o.def-o.cities)/3,o.robberOn?1:0);
 f.push(o.maxvp/o.goal,o.meanvp/o.goal,(o.vp-o.maxvp)/6);for(let i=0;i<3;i++)f.push(o.maxtr[i]/4);for(let i=0;i<3;i++)f.push(o.metro[i]);f.push(o.maxlen/8,Math.min(o.turn/(o.n*20),2),o.n>4?1:0);if(f.length!==SN)throw Error('SN '+f.length);return Float64Array.from(f)}
function goalF(g,top){const f=new Array(11).fill(0);f[g.k]=1;for(let i=0;i<8;i++)f.push(g.cost[i]/3);f.push(Math.min(g.w,20)/8,Math.log(g.s+.01)/2,Math.log((g.s+.01)/(top+.01)),g.can?1:0,g.win?1:0,g.pts/2,g.takes?1:0,Math.min(g.v,40)/20);if(f.length!==GN)throw Error('GN '+f.length);return Float64Array.from(f)}
// layout: actor Ws[H*SN] Wg[H*GN] b[H] o[H] | critic Ws[H*SN] b[H] o[H] c
const A0=0,A1=H*SN,A2=A1+H*GN,A3=A2+H,C0=A3+H,C1=C0+H*SN,C2=C1+H,C3=C2+H,NP=C3+1;
function init(rnd){const p=new Float64Array(NP),g=()=>Math.sqrt(-2*Math.log(1-rnd()))*Math.cos(6.283185*rnd());for(let i=0;i<A2;i++)p[i]=g()*.12;for(let i=C0;i<C1;i++)p[i]=g()*.12;p[C3]=-1.1;return p}
const SHARP=4; // higher: experiments less while practising. The bot's best choice is unchanged
const BETA=4; // how sharply the hand-made score steers the starting policy
function scores(p,s,G){const base=new Float64Array(H);for(let j=0;j<H;j++){let a=p[A2+j];const r=j*SN;for(let i=0;i<SN;i++)a+=p[r+i]*s[i];base[j]=a}
 const hid=[],z=[],ix=new Int32Array(GN);for(const g of G){let m=0,o=0;for(let i=0;i<GN;i++)if(g[i])ix[m++]=i;const h=new Float64Array(H);for(let j=0;j<H;j++){let a=base[j];const r=A1+j*GN;for(let q=0;q<m;q++)a+=p[r+ix[q]]*g[ix[q]];a=Math.tanh(a);h[j]=a;o+=a*p[A3+j]}hid.push(h);z.push(SHARP*(o+BETA*g[21]))}return{z,hid}}
function value(p,s){const h=new Float64Array(H);let o=p[C3];for(let j=0;j<H;j++){let a=p[C1+j];const r=C0+j*SN;for(let i=0;i<SN;i++)a+=p[r+i]*s[i];h[j]=Math.tanh(a);o+=h[j]*p[C2+j]}return{v:1/(1+Math.exp(-o)),h}}
function soft(z){const m=Math.max(...z),e=z.map(x=>Math.exp(x-m)),t=e.reduce((a,b)=>a+b,0);return e.map(x=>x/t)}
function grad(p,D,ent){const g=new Float64Array(NP),ix=new Int32Array(GN);let kl=0,cl=0;for(const d of D){const{z,hid}=scores(p,d.s,d.G),pi=soft(z),lr=Math.log(pi[d.a]+1e-12)-d.lp,ra=Math.exp(lr);kl-=lr;const clip=d.adv>0?ra>1.2:ra<.8;let H0=0;for(const q of pi)H0-=q*Math.log(q+1e-12);
  const sb=new Float64Array(H);for(let k=0;k<pi.length;k++){let dz=-ent*pi[k]*(Math.log(pi[k]+1e-12)+H0);if(!clip)dz+=ra*d.adv*((k===d.a?1:0)-pi[k]);if(!dz)continue;dz*=SHARP;const h=hid[k],G=d.G[k];let m=0;for(let i=0;i<GN;i++)if(G[i])ix[m++]=i;for(let j=0;j<H;j++){const hj=h[j];g[A3+j]+=dz*hj;const t=dz*p[A3+j]*(1-hj*hj);sb[j]+=t;const r=A1+j*GN;for(let q=0;q<m;q++)g[r+ix[q]]+=t*G[ix[q]]}}
  const s=d.s;for(let j=0;j<H;j++){const b=sb[j],r=j*SN;g[A2+j]+=b;for(let i=0;i<SN;i++)g[r+i]+=b*s[i]}
  const{v,h}=value(p,d.s),e=d.ret-v;cl-=d.ret*Math.log(v+1e-9)+(1-d.ret)*Math.log(1-v+1e-9);g[C3]+=e;for(let j=0;j<H;j++){g[C2+j]+=e*h[j];const t=e*p[C2+j]*(1-h[j]*h[j]);g[C1+j]+=t;const r=C0+j*SN;for(let i=0;i<SN;i++)g[r+i]+=t*d.s[i]}}
 return{g,n:D.length,kl,cl}}
// seat player for Catan.play's opt.net; rec collects decisions for training
const seat=(p,rec,rnd)=>(v,G)=>{const s=stateF(v),top=G[0].s,F=G.map(g=>goalF(g,top)),{z}=scores(p,s,F);let a=0;if(rec){const pi=soft(z);let u=rnd(),k=0;while(k<pi.length-1&&(u-=pi[k])>0)k++;a=k;rec.push({s,G:F,a,lp:Math.log(pi[a]+1e-12),v:value(p,s).v})}else for(let k=1;k<z.length;k++)if(z[k]>z[a])a=k;if(a){const[g]=G.splice(a,1);G.unshift(g)}};
// same play, more neurons: the new ones start with no say
function widen(q,h,rnd){const p=new Float64Array(NP),g=()=>Math.sqrt(-2*Math.log(1-rnd()))*Math.cos(6.283185*rnd())*.12,b=[h*SN,h*SN+h*GN,h*SN+h*GN+h,h*SN+h*GN+2*h],c0=b[3];
 const cp=(to,from,len,full,fill)=>{for(let i=0;i<full;i++)p[to+i]=i<len?q[from+i]:fill?g():0};cp(0,0,h*SN,H*SN,1);cp(A1,b[0],h*GN,H*GN,1);cp(A2,b[1],h,H,0);cp(A3,b[2],h,H,0);cp(C0,c0,h*SN,H*SN,1);cp(C1,c0+h*SN,h,H,0);cp(C2,c0+h*SN+h,h,H,0);p[C3]=q[q.length-1];return p}
return {H,SN,GN,NP,stateF,goalF,init,scores,value,soft,grad,seat,widen};
};
if (typeof module !== 'undefined') module.exports = makeNet;
