(function () {
  const page = document.body.dataset.page;
  const params = new URLSearchParams(location.search);
  const people = window.PARASOCIALS_CREATORS;
  const slug = decodeURIComponent(location.pathname.replace(/^\/+|\/+$/g, '').replace(/\.html$/, ''));
  const wanted = params.get('id') || ({ bhagyashree: 'bhagyashree-mote', vaishnavi: 'vaishnavi-chaitanya', hebah: 'hebah-patel' })[slug] || slug;
  const id = Object.hasOwn(people, wanted) ? wanted : Object.keys(people)[0];
  const navigate = url => { const target = new URL(url, location.href); target.searchParams.set('theme', document.documentElement.dataset.themePreference || 'auto'); location.href = target.href; };

  if (page === 'home' && document.querySelector('.story-visual')) {
    const steps = [...document.querySelectorAll('.story-step')];
    const visual = document.querySelector('.story-visual');
    const captions = ['Find someone who feels like your kind of company.', 'A little time. A conversation that’s entirely yours.', 'You bring yourself. Let the conversation do the rest.'];
    const scenes = ['.scene-people', '.scene-minutes', '.scene-conversation'];
    steps.forEach((step,index)=>{
      const container=document.createElement('div');container.className='mobile-scene';container.setAttribute('aria-hidden','true');
      container.append(visual.querySelector(scenes[index]).cloneNode(true));step.append(container);
    });
    let scheduled = false;
    function update() {
      scheduled = false;
      const target = innerHeight * .55;
      let active = 0, distance = Infinity;
      steps.forEach((step, index) => {
        const box = step.getBoundingClientRect();
        const next = Math.abs((box.top + box.height * .5) - target);
        if (next < distance) {distance = next; active = index;}
      });
      visual.dataset.activeScene = String(active);
      visual.querySelectorAll('.scene-progress span').forEach((item,index)=>item.classList.toggle('active',index===active));
      visual.querySelector('.scene-progress').setAttribute('aria-label',`Step ${active + 1} of 3`);
      visual.querySelector('.scene-caption-bottom').textContent = captions[active];
      visual.querySelector('canvas').dataset.morph = active === 2 ? '0' : active === 1 ? '.5' : '1';
      steps.forEach((step,index)=>step.classList.toggle('active',index===active));
    }
    function onScroll() {if(!scheduled){scheduled=true;requestAnimationFrame(update);}}
    addEventListener('scroll',onScroll,{passive:true});addEventListener('resize',onScroll);update();
    const object = document.querySelector('.intro-object');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      object.addEventListener('pointermove',event=>{
        if(event.pointerType==='touch')return;
        const box=object.getBoundingClientRect();
        const x=((event.clientX-box.left)/box.width-.5)*2;
        object.querySelector('.object-word').style.transform=`perspective(600px) rotateY(${x*7}deg) rotate(-5deg)`;
      });
      object.addEventListener('pointerleave',()=>{object.querySelector('.object-word').style.transform='rotate(-5deg)';});
    }
  }

  if (page === 'checkout') {
    const prices = {5:49,10:89,20:149};
    let rememberedMinutes = 5;
    try { rememberedMinutes = Number(sessionStorage.getItem('parasocials-selected-minutes')) || 5; } catch (_) {}
    const requested = Number(params.get('minutes') || rememberedMinutes);
    let minutes = Object.hasOwn(prices,requested) ? requested : 5;
    const dialog = document.querySelector('.payment-dialog');
    const result = document.querySelector('#payment-result');
    document.querySelector('#checkout-back').href = `./person.html?id=${id}`;
    function update() {
      document.querySelectorAll('[data-duration]').forEach(button=>{
        const selected = Number(button.dataset.duration) === minutes;
        button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected));
      });
      document.querySelector('#order-total').textContent = `₹${prices[minutes]}`;
      document.querySelector('#payment-minutes').textContent = `${minutes} minutes`;
      document.querySelector('#payment-amount').textContent = `₹${prices[minutes]}`;
    }
    document.querySelectorAll('[data-duration]').forEach(button=>button.addEventListener('click',()=>{minutes=Number(button.dataset.duration);result.hidden=true;update();}));
    document.querySelector('#open-payment').addEventListener('click',()=>{result.hidden=true;dialog.showModal();});
    document.querySelectorAll('.dialog-dismiss,#cancel-payment').forEach(button=>button.addEventListener('click',()=>dialog.close()));
    document.querySelector('#fail-payment').addEventListener('click',()=>{
      dialog.close();result.hidden=false;
      result.textContent='That payment didn’t go through. Your time is still selected. You can try again.';
    });
    document.querySelector('#simulate-payment').addEventListener('click',event=>{
      event.currentTarget.disabled=true;event.currentTarget.textContent='Opening your conversation…';
      navigate(`./call.html?id=${id}&minutes=${minutes}&preview=1`);
    });
    update();
  }
})();
