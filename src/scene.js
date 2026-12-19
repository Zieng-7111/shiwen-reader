function landscape(){
  const c=document.getElementById('scene'),g=c.getContext('2d');
  c.width=2400;c.height=504;g.scale(2.4,2.4);
  let seed=37852;
  const rnd=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  function wash(x,y,X,Y,stops) {let q=g.createLinearGradient(x,y,X,Y);stops.forEach((s,i)=>q.addColorStop(i/(stops.length-1),s));return q}
  function dot(x,y,w,h,a,t=0){g.fillStyle=a;g.beginPath();g.ellipse(x,y,w,h,t,0,Math.PI*2);g.fill()}
  function line(pts,col,w=1){g.lineWidth=w;g.strokeStyle=col;g.beginPath();pts.forEach(([x,y])=>g.lineTo(x,y));g.stroke()}
  var night=document.documentElement.dataset.color==='夜';
  g.fillStyle=wash(0,0,0,208,night?['#405758','#566a66','#283f40']:['#e3e6d95e','#f8f2e550','#cddad63a']);g.fillRect(0,0,1000,210);
  dot(766,53,23,23,'#cb6246bb');
  function ridge(knots,col,alpha,bot,rough) {
    let pts=[];
    const split=(x,y,X,Y,k)=>{
      if(X-x<1.4) {pts.push([x,y]);return}
      const m=(x+X)/2,n=(y+Y)/2+(rnd()-.5)*k;
      split(x,y,m,n,k*.59);split(m,n,X,Y,k*.59)
    }
    for(let i=0;i<knots.length-1;i++)split(...knots[i],...knots[i+1],rough);
    pts.push(knots.at(-1));let top=Math.min(...pts.map(p=>p[1]));
    g.save();g.globalAlpha=alpha;
    g.beginPath();pts.forEach(([x,y])=>g.lineTo(x,y));g.lineTo(pts.at(-1)[0],bot);g.lineTo(pts[0][0],bot);g.closePath();
    g.clip();g.fillStyle=wash(0,top,0,bot,[col,col+'b5',col+'0a']);g.fillRect(0,top,1000,bot-top);
    for(let i=0;i<pts.length;i++) {
      const [x,y]=pts[i];
      for(let j=0;j<3;j++){
        const Y=y+rnd()*(bot-y);
        dot(x,Y,rnd()*6,rnd()*22,col+'10',rnd()*.6+.12);
      }
      if(rnd()<.18){
        let a=x,b=y,steps=[];
        for(let j=0;j<11;j++){a+=rnd()*4-3;b+=rnd()*6;steps.push([a,b])}
        line(steps,col+'32',rnd()*3);
      }
    }
    g.restore();
  }
  ridge([[0,62],[95,85],[207,53],[247,68],[275,87],[354,118],[405,150]],'#98aba5',.42,170,19);
  ridge([[0,54],[36,38],[116,85],[150,65],[204,109],[282,126],[328,160]],'#819e9a',.54,177,19);
  ridge([[0,96],[80,104],[96,96],[205,145],[247,170]],'#54736b',.64,180,18);
  ridge([[570,167],[640,128],[670,118],[702,102],[725,111],[789,59],[821,76],[860,54],[957,94],[1000,51]],'#96aca8',.52,159,15);
  ridge([[684,159],[755,115],[780,101],[795,108],[841,69],[858,75],[902,36],[949,62],[1000,25]],'#74948f',.68,163,15);
  ridge([[764,171],[827,123],[841,124],[859,109],[903,81],[919,92],[969,43],[1000,44]],'#537872',.77,172,20);
  ridge([[785,173],[854,149],[888,126],[902,127],[923,111],[980,84],[1000,92]],'#41685d',.83,184,10);
  function pine(x,y,h) {
    let a=x+(rnd()-.5)*h*.32;line([[x,y],[a,y-h]],'#2f5049b5',h/20);
    for(let i=0;i<11;i++){let Y=y-h+i*h/14,X=a+i*(x-a)/14+(rnd()-.5)*h*i*.04;dot(X,Y,h*(rnd()+.7)*.112,h*.058,'#35534dc5',rnd()*.5-.25)}
  }
  for(let i=0;i<160;i++) {
    let x=rnd()*165+840;pine(x,170-(x-840)*.4+rnd()*12,4+rnd()*(x-808)*.12)
  }
  for(let i=0;i<150;i++){let x=rnd()*1000,y=155+rnd()*52;line([[x,y],[x+rnd()*65,y]],'#62827b27',.25+rnd()*.65)}
  for(let j=0;j<6;j++){
    let x=661+[0,16,25,43,58,61][j],y=[48,37,47,24,31,39][j],w=3.5+rnd()*4;
    line([[x-w,y-w*.22],[x-w*.4,y-w*.24],[x,y],[x+w*.28,y-w*.47],[x+w,y-w*.79]],'#293e38b3',1.08);
  }
  line([[713,169],[721,172],[755,172],[770,167],[761,172],[752,174],[722,174],[713,169]],'#485d57',1.35);
  dot(742,172,19,1.6,'#34473d');dot(738,168,9,4,'#48594fcc');dot(756,157,1.95,2.1,'#384b45');
  line([[753,170],[755,161],[757,160],[759,169]],'#394a46',2.4);line([[751,156],[756,154],[760,156],[751,156]],'#455851',1.1);line([[748,152],[772,176]],'#394a46',.83);
  function branch(x,y,len,angle,w,n) {
    let a=x,b=y;
    for(let i=0;i<5;i++) {
      angle+=(rnd()-.47)*.37;
      a=x+Math.cos(angle)*len/5;b=y+Math.sin(angle)*len/5;
      line([[x,y],[a,b]],w>2?'#503c31d9':'#493327b8',w*(1-i/11));
      if(i>0 && n<=2) {
        for(let j=0;j<6;j++) {
          const xx=a+(rnd()-.5)*19,yy=b+(rnd()-.5)*14;
          dot(xx,yy,2+rnd()*3,1.6+rnd()*2,'#d871672a',rnd()*3);
          dot(xx,yy,.68+rnd()*1.8,.7+rnd()*1.6,['#c96761b5','#c05654a2','#f2b7abcb','#f6cec1de','#d97e74be'][j%5],rnd()*3);
        }
      }
      x=a;y=b;
    }
    if(n>0){
      branch(x,y,len*(.59+rnd()*.22),angle+rnd()*.77-.13,w*.64,n-1);
      branch(x,y,len*(.47+rnd()*.33),angle-rnd()*.86-.15,w*.56,n-1);
      if(n>2)branch(x-len*.26,y+len*.04,len*.54,angle+(rnd()-.5)*2,w*.43,n-2);
    }
  }
  g.lineCap="round";
  branch(-33,152,85,-.94,12,5);
  branch(-24,118,104,-.23,8,5);
  branch(-28,73,80,-.82,6,4);
  for(let i=0;i<76;i++)dot(rnd()*285,18+rnd()*152,rnd()*2+.6,rnd()*.8+.5,'#cd6b6185',rnd()*3);
  let data=g.getImageData(0,0,c.width,c.height),p=data.data;
  for(let i=0;i<p.length;i+=4){let v=(rnd()-.5)*17;for(let k=0;k<3;k++)p[i+k]+=v}
  g.putImageData(data,0,0);
}
