// put a patch of fire out with little or much water: does it light again, and how long is the player warned?   node relight.js
require('./player.js');
(async()=>{const E=await require('./load.js')();
for(const type of [2,3,4])for(const extra of [0,1,3]){let back=0,warm=0,wait=0,n=14;for(let k=0;k<n;k++){E.fireBegin(0,1,1.5,1);E.fuel(type,30,48,9,9,0,1,0);
E.ignite(30,48,1.6);for(let i=0;i<60*2;i++)E.step(1/60);let i=0;const spray=(s)=>{for(let q=0;q<s*60;q++){for(let j=0;j<3;j++){const a=Math.random()*6.283,r=Math.sqrt(Math.random())*4;E.jet(30+Math.cos(a)*r,3,58,30+Math.cos(a)*r,E.groundAt(30,48),48+Math.sin(a)*r,12,1/60,2)}E.step(1/60)}};
let t=0;while(E.fireInfo(0)>0&&t++<40)spray(.25);spray(extra);let w=0,b=0,T=0;for(let q=0;q<60*45&&!b;q++){E.step(1/60);if(!w&&E.warms())w=q/60;if(q>5&&E.fireInfo(0)){b=1;T=q/60}}back+=b;warm+=!!w;if(b)wait+=T-w}
console.log(['','','tall grass','brush','woods'][type].padEnd(11),'extra spray',extra,'s: warmed up',warm+'/'+n,'relit',back+'/'+n,'warning',back?(wait/back).toFixed(1)+' s':'-')}})()
