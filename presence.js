/* A real-time ray-marched 3D voice sculpture. No image files or external libraries. */
(function () {
  const vertex = 'attribute vec2 aPosition; varying vec2 vUv; void main(){vUv=aPosition*.5+.5;gl_Position=vec4(aPosition,0.,1.);}';
  const fragment = `precision highp float;
  varying vec2 vUv;uniform vec2 uSize;uniform float uTime;uniform vec2 uPointer;uniform float uActivity;uniform float uMorph;
  mat2 rotation(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
  float shape(vec3 p){p.xz=rotation(uPointer.x*.35+mix(uTime*.08,.12+sin(uTime*.4)*.06,uMorph))*p.xz;p.yz=rotation(uPointer.y*.25)*p.yz;
    float a=atan(p.z,p.x);float lobes=.045*sin(a*6.+p.y*3.+uTime*.45)*cos(p.y*3.)*smoothstep(0.,.45,length(p.xz));
    float breath=.018*sin(uTime*1.7)+uActivity*.025*sin(uTime*5.);
    float sphere=length(p)-(.85+lobes+breath);
    vec3 q=abs(p)-vec3(.63,.40,.18);
    float body=length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-.20;
    vec3 tail=p-vec3(-.30,-.53,0.);tail.xy=rotation(-.5)*tail.xy;
    vec3 t=abs(tail)-vec3(.12,.19,.15);
    float tip=length(max(t,0.))+min(max(t.x,max(t.y,t.z)),0.)-.035;
    return mix(sphere,min(body,tip),uMorph);
  }
  vec3 normalAt(vec3 p){vec2 e=vec2(.002,0.);return normalize(vec3(shape(p+e.xyy)-shape(p-e.xyy),shape(p+e.yxy)-shape(p-e.yxy),shape(p+e.yyx)-shape(p-e.yyx)));}
  void main(){vec2 uv=(vUv-.5)*2.;uv.x*=uSize.x/uSize.y;vec3 ro=vec3(0.,0.,3.3);vec3 rd=normalize(vec3(uv*1.25,-3.));float distance=0.;bool hit=false;
    for(int i=0;i<80;i++){vec3 p=ro+rd*distance;float d=shape(p);if(d<.0015){hit=true;break;}distance+=d*.8;if(distance>6.)break;}
    if(!hit){gl_FragColor=vec4(0.);return;}
    vec3 p=ro+rd*distance,n=normalAt(p);vec3 light=normalize(vec3(-.65,1.,1.2));float diffuse=max(dot(n,light),0.);float rim=pow(1.-max(dot(n,-rd),0.),3.);
    vec3 base=vec3(.64,.75,.24);vec3 color=base*(.25+.7*diffuse);color+=vec3(.8,.91,.51)*pow(max(dot(reflect(-light,n),-rd),0.),45.)*.85;
    color+=vec3(.62,.78,.4)*rim*.45;float shade=.5+.5*sin(atan(p.z,p.x)*25.+p.y*4.);color*=.89+.11*shade;
    color=mix(color,vec3(.88,.97,.67),pow(diffuse,9.)*.28);gl_FragColor=vec4(pow(color,vec3(.82)),1.);
  }`;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  document.querySelectorAll('canvas.presence').forEach(canvas => {
    let gl;
    try { gl = canvas.getContext('webgl', { alpha: true, antialias: true, powerPreference: 'low-power' }); } catch (_) {}
    const fallback = () => { canvas.style.background = 'radial-gradient(circle at 35% 30%, #e5f5a4, #a7b97a 40%, #4c6331 72%, transparent 73%) center / 65% 65% no-repeat'; };
    if (!gl) { fallback(); return; }
    function shader(type, source) { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { gl.deleteShader(s); return null; } return s; }
    const vs = shader(gl.VERTEX_SHADER, vertex), fs = shader(gl.FRAGMENT_SHADER, fragment);
    if (!vs || !fs) { fallback(); return; }
    const program = gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) { fallback(); return; }
    gl.useProgram(program);const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
    const position=gl.getAttribLocation(program,'aPosition');gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
    const size=gl.getUniformLocation(program,'uSize'), time=gl.getUniformLocation(program,'uTime'), pointer=gl.getUniformLocation(program,'uPointer'), activity=gl.getUniformLocation(program,'uActivity'), morphUniform=gl.getUniformLocation(program,'uMorph');
    let x=0,y=0,targetX=0,targetY=0,visible=true,lost=false,request=0,last=0,morph=canvas.dataset.shape==='bubble'?1:0;
    canvas.addEventListener('pointermove',event=>{if(event.pointerType==='touch')return;const rect=canvas.getBoundingClientRect();targetX=((event.clientX-rect.left)/rect.width-.5)*2;targetY=((event.clientY-rect.top)/rect.height-.5)*2;});
    canvas.addEventListener('pointerleave',()=>{targetX=0;targetY=0;});
    const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;});observer.observe(canvas);
    canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();lost=true;cancelAnimationFrame(request);fallback();});
    function render(now){if(lost)return;request=requestAnimationFrame(render);if(!visible||document.hidden||now-last<22)return;last=now;
      const ratio=Math.min(devicePixelRatio||1,1.5);const w=Math.max(1,Math.round(canvas.clientWidth*ratio)),h=Math.max(1,Math.round(canvas.clientHeight*ratio));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);}
      const targetMorph=canvas.dataset.shape==='bubble'?1:canvas.dataset.shape==='story'?Number(canvas.dataset.morph||1):0;
      morph=reduced.matches?targetMorph:morph+(targetMorph-morph)*.1;
      x=reduced.matches?0:x+(targetX-x)*.1;y=reduced.matches?0:y+(targetY-y)*.1;
      gl.uniform1f(morphUniform,morph);gl.uniform2f(size,w,h);gl.uniform1f(time,reduced.matches?0:now*.001);gl.uniform2f(pointer,reduced.matches?0:x,reduced.matches?0:y);gl.uniform1f(activity,document.documentElement.dataset.voiceActive==='true'?1:0);gl.drawArrays(gl.TRIANGLES,0,6);
    }
    request=requestAnimationFrame(render);window.addEventListener('pagehide',()=>{cancelAnimationFrame(request);observer.disconnect();});
    window.addEventListener('pageshow',event=>{if(event.persisted&&!lost){observer.observe(canvas);request=requestAnimationFrame(render);}});
  });
})();
