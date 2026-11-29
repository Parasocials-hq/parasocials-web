/* Homepage story: one ribbon, six chapters, one forward-moving viewpoint. */
(() => {
  if (document.body.dataset.page !== 'home') return;
  const sheet=document.querySelector('link[data-journey-styles]')||(()=>{const link=document.createElement('link');link.rel='stylesheet';link.href='./connection-journey.css';document.head.append(link);return link;})();
  const scenes=[
    ['THE INVITATION','Their world.<br>Your conversation.','Talk one-to-one with AI personas of your favourite creators.','A familiar voice. A new connection.'],
    ['01 / CONNECT','From following<br><em>to talking.</em>','Choose a <span class="cj-accent-word">creator</span> you connect with.','From following to connecting.'],
    ['02 / YOUR TIME','A few minutes.<br><em>Just for you.</em>','Choose how long you’d like to talk.','A little time, at your pace.'],
    ['03 / CONVERSATION','You talk.<br><em>They respond.</em>','Ask a question. Share what’s on your mind.','A conversation goes both ways.'],
    ['04 / YOUR SPACE','Just you.<br><em>Just this moment.</em>','Your space to think out loud.','Room for your conversation.'],
    ['YOUR TURN','Who’s on<br><em>your mind?</em>','Find your person.','Conversations are with AI personas.']
  ];
  const main=document.querySelector('main');
  main.innerHTML=`<section class="cj-journey" aria-label="How Parasocials works"><div class="cj-stage"><div class="cj-composition"><div class="cj-story">${scenes.map((s,i)=>`<article class="cj-scene" id="connection-${i}" data-scene="${i}"><p class="cj-eyebrow">${s[0]}</p><${i?'h2':'h1'}>${s[1]}</${i?'h2':'h1'}><p class="cj-description">${s[2]}</p>${i===2?'<fieldset class="cj-duration"><legend>Your conversation length</legend><div>'+[5,10,20].map(m=>`<button type="button" data-minutes="${m}" aria-pressed="${m===5}">${m}<span> min</span></button>`).join('')+'</div><p class="cj-selection" aria-live="polite">5 minutes selected</p></fieldset>':''}${i===0||i===5?'<a class="button primary" href="./explore.html">Browse creators <span aria-hidden="true">↗</span></a>':''}${i===0?'<span class="cj-scroll-hint">Scroll to get a little closer <span aria-hidden="true">↓</span></span>':''}</article>`).join('')}</div><div class="cj-visual"><svg class="cj-signal" viewBox="0 0 720 440" role="img" aria-label="A sound ribbon bringing two voices into a conversation"><defs><linearGradient id="cj-ribbon" x1="0" y1="0" x2="1" y2="0"><stop stop-color="var(--sage)"/><stop offset=".5" stop-color="var(--lime)"/><stop offset="1" stop-color="var(--sage)"/></linearGradient></defs><path class="cj-ribbon-shadow"/><path class="cj-ribbon"/><path class="cj-your-voice"/><circle class="cj-traveler" r="7"/></svg><div class="cj-caption">${scenes.map((s,i)=>`<span data-caption="${i}">${s[3]}</span>`).join('')}</div></div></div><div class="cj-bottom"><nav class="cj-chapters" aria-label="Story chapters">${scenes.map((s,i)=>`<a href="#connection-${i}" aria-label="${s[0]}"><span>0${i+1}</span></a>`).join('')}</nav><span class="cj-position" aria-hidden="true">01 / 06</span></div></div></section><section class="cj-after"><p>For the people who inspire you.</p><a href="./creators.html">Become a Parasocials creator ↗</a></section>`;
  const articles=[...main.querySelectorAll('.cj-scene')],links=[...main.querySelectorAll('.cj-chapters a')];
  const journey=main.querySelector('.cj-journey'),stage=main.querySelector('.cj-stage'),visual=main.querySelector('.cj-visual');
  const ribbon=main.querySelector('.cj-ribbon'),shadow=main.querySelector('.cj-ribbon-shadow'),reply=main.querySelector('.cj-your-voice'),traveler=main.querySelector('.cj-traveler');
  const svgNS='http://www.w3.org/2000/svg';
  const band=document.createElementNS(svgNS,'path');band.classList.add('cj-ribbon-band');ribbon.before(band);
  const edge=document.createElementNS(svgNS,'path');edge.classList.add('cj-ribbon-edge');ribbon.after(edge);
  const svg=main.querySelector('.cj-signal');
  const material=document.createElementNS(svgNS,'linearGradient');material.id='cj-material';material.setAttribute('x1','0');material.setAttribute('y1','0');material.setAttribute('x2','0');material.setAttribute('y2','1');
  [['0','#eef9b5'],['.32','#c6e844'],['.65','#91a94e'],['1','#455c27']].forEach(([offset,color])=>{const stop=document.createElementNS(svgNS,'stop');stop.setAttribute('offset',offset);stop.setAttribute('stop-color',color);material.append(stop);});svg.querySelector('defs').append(material);
  const world=document.createElementNS(svgNS,'g');world.classList.add('cj-route-world');
  [shadow,band,ribbon,edge,reply,traveler].forEach(item=>world.append(item));svg.append(world);
  const routeY=x=>220+Math.cos((x-180)/420*Math.PI)*108;
  const compactLayout=matchMedia('(max-width:600px)');
  // Keep every scene in the same little coordinate system: copy at the origin,
  // ribbon anchor to its right, and the wave's high/low point on the vertical axis.
  const textWaveOffsets=scenes.map((_,i)=>({
    x:Math.sin(i*Math.PI/2)*18,
    y:(routeY(180+i*420)-220)*.58
  }));
  const milestones=scenes.map((scene,i)=>{
    const x=180+i*420,y=routeY(x),group=document.createElementNS(svgNS,'g');
    group.classList.add('cj-waypoint');group.setAttribute('transform',`translate(${x},${y})`);
    const ring=document.createElementNS(svgNS,'circle');ring.setAttribute('r','15');
    group.append(ring);world.insertBefore(group,traveler);return group;
  });
  const route=[],upper=[],lower=[],rim=[];
  for(let x=-900;x<=4000;x+=5){
    const y=routeY(x),width=compactLayout.matches?18+12*(.5+.5*Math.sin(x/210)):9+8*(.5+.5*Math.sin(x/210));
    route.push(`${x===-900?'M':'L'}${x},${y.toFixed(2)}`);upper.push([x,y-width]);lower.push([x,y+width]);rim.push(`${x===-900?'M':'L'}${x},${(y-width+1).toFixed(2)}`);
  }
  ribbon.setAttribute('d',route.join(' '));shadow.setAttribute('d',route.join(' '));
  band.setAttribute('d',upper.concat(lower.reverse()).map(([x,y],i)=>`${i?'L':'M'}${x},${y.toFixed(2)}`).join(' ')+' Z');edge.setAttribute('d',rim.join(' '));
  let minutes=5,progress=0,target=0,frame=0,active=-1;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const mix=(a,b,t)=>a+(b-a)*t;
  const states=[{amp:60,freq:1.1,gap:0,reply:0},{amp:95,freq:1.25,gap:44,reply:1},{amp:45,freq:1.5,gap:25,reply:.6},{amp:78,freq:2,gap:32,reply:1},{amp:32,freq:1,gap:13,reply:1},{amp:16,freq:1,gap:8,reply:.6}];
  function draw(p){
    const raw=p*5,index=Math.min(4,Math.floor(raw)),t=raw-index;
    // Pause at each stop, then travel along the actual ribbon to the next one.
    const travel=Math.min(1,Math.max(0,(t-.28)/.44));
    const eased=travel*travel*(3-2*travel),position=index+eased;
    const a=states[index],b=states[index+1],gap=mix(a.gap,b.gap,eased);
    const cameraX=180+position*420,cameraY=compactLayout.matches?220:routeY(cameraX),scale=compactLayout.matches?.95:1+position*.045;
    world.setAttribute('transform',`translate(${360-cameraX*scale},${220-cameraY*scale}) scale(${scale})`);
    traveler.setAttribute('cx',cameraX);traveler.setAttribute('cy',routeY(cameraX));traveler.setAttribute('r',compactLayout.matches?'11':'7');
    const response=[];
    for(let x=-900;x<=4000;x+=8)response.push(`${x===-900?'M':'L'}${x},${(routeY(x)+gap+Math.sin(x/35)*12*Math.max(0,1-Math.abs(position-3))).toFixed(2)}`);
    reply.setAttribute('d',response.join(' '));reply.style.opacity=mix(a.reply,b.reply,eased);
    visual.style.transform='none';visual.style.opacity=1;
    articles.forEach((article,i)=>{
      const d=i-position,opacity=Math.max(0,1-Math.abs(d)*2);
      article.style.opacity=opacity;article.style.visibility=opacity>0?'visible':'hidden';
      const offset=compactLayout.matches?{x:0,y:0}:textWaveOffsets[i];
      article.style.transform=`translate(${(d*28+offset.x).toFixed(1)}px,${(d*28+offset.y).toFixed(1)}px)`;
    });
    const next=Math.round(position);
    if(next!==active){active=next;milestones.forEach((node,i)=>node.classList.toggle('is-active',i===active));articles.forEach((article,i)=>{article.inert=i!==active;article.setAttribute('aria-hidden',String(i!==active));});links.forEach((link,i)=>link.setAttribute('aria-current',i===active?'step':'false'));main.querySelectorAll('[data-caption]').forEach((caption,i)=>caption.classList.toggle('is-active',i===active));main.querySelector('.cj-position').textContent=`0${active+1} / 06`;}
    stage.dataset.chapter=active;
    const story=main.querySelector('.cj-story');
    if(compactLayout.matches&&!motion.matches){
      const article=articles[next],box=article.getBoundingClientRect();
      const bottom=Math.max(0,...[...article.children].filter(node=>getComputedStyle(node).display!=='none').map(node=>node.getBoundingClientRect().bottom-box.top));
      story.style.height=`${Math.ceil(bottom)}px`;
      svg.setAttribute('viewBox','0 0 720 440');
      svg.setAttribute('preserveAspectRatio','xMidYMid slice');
    }else{story.style.removeProperty('height');svg.setAttribute('viewBox','0 0 720 440');svg.setAttribute('preserveAspectRatio','xMidYMid meet');}
  }
  function bounds(){const start=journey.getBoundingClientRect().top+scrollY;return {start,range:Math.max(1,journey.offsetHeight-stage.offsetHeight)};}
  function tick(){progress=mix(progress,target,.18);if(Math.abs(progress-target)<.0001)progress=target;draw(progress);if(progress!==target)frame=requestAnimationFrame(tick);else frame=0;}
  function onScroll(){if(motion.matches)return;const {start,range}=bounds();target=Math.min(1,Math.max(0,(scrollY-start)/range));if(!frame)frame=requestAnimationFrame(tick);}
  function configure(){
    main.classList.toggle('cj-static',motion.matches);
    if(motion.matches){cancelAnimationFrame(frame);frame=0;draw(0);articles.forEach(article=>{article.removeAttribute('style');article.inert=false;article.removeAttribute('aria-hidden');});}
    else onScroll();
  }
  main.querySelectorAll('[data-minutes]').forEach(button=>button.addEventListener('click',()=>{
    minutes=Number(button.dataset.minutes);main.querySelectorAll('[data-minutes]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));main.querySelector('.cj-selection').textContent=`${minutes} minutes selected`;
    try{sessionStorage.setItem('parasocials-selected-minutes',String(minutes));}catch{}
  }));
  links.forEach((link,i)=>link.addEventListener('click',event=>{if(motion.matches)return;event.preventDefault();const {start,range}=bounds();scrollTo({top:start+range*i/5,behavior:'smooth'});}));
  const reveal=()=>{configure();document.querySelector('.initial-ribbon')?.remove();main.classList.add('cj-ready');};
  addEventListener('scroll',onScroll,{passive:true});addEventListener('resize',onScroll);motion.addEventListener('change',configure);sheet.addEventListener('load',reveal,{once:true});sheet.addEventListener('error',reveal,{once:true});document.fonts?.ready.then(onScroll);configure();if(sheet.sheet)reveal();
})();
