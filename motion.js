/* Three projections of the same set of particles. All positions are calculated
   on the GPU, with one draw for the particles and one for the lens. */
(() => {
  'use strict';

  const particles = `#version 300 es
    precision highp float;
    layout(location=0) in vec4 seed;
    layout(location=1) in vec4 variation;
    uniform vec3 shape;
    uniform vec2 tilt;
    uniform vec2 viewport;
    uniform float scale;
    uniform float density;
    uniform float time;
    uniform float arrive;
    uniform float drift;
    out vec3 tint;
    out float sparkle;
    const float TAU = 6.2831853;
    mat2 rotate(float a) {
      float c = cos(a), s = sin(a);
      return mat2(c, s, -s, c);
    }

    // A rotating sphere with a family of inclined rings. The trails sit
    // just outside the larger cloud.
    vec3 orbit(float u, float v, float strand, float kind) {
      float a = TAU*u + time*(0.17 + 0.052*strand + 0.084*v);
      float spin = time*0.26;
      float theta = asin(clamp(v,-1.0,1.0));
      float r = 0.655+0.006*cos(a*3.0+spin+theta*6.0);
      vec3 p = r*vec3(cos(theta)*cos(a),cos(theta)*sin(a),sin(theta));
      p.yz = rotate(1.12 + 0.17*sin(time*0.35)) * p.yz;
      if(kind<0.30 || kind>0.69) {
        float o = v*0.87 + strand*0.08;
        if(kind>0.16 && kind<0.30) o = sign(v)*0.9+strand*0.026;
        float radius = 0.82+0.23*o+0.014*cos(a*3.0+time*0.3);
        p = vec3(radius*cos(a),radius*sin(a),0.04*sin(2.0*a-spin+o*2.0));
        p.yz = rotate(1.28+0.38*sin(o*2.4+spin))*p.yz;
      }
      p.xy = rotate(0.44 + 0.09*sin(time*0.23)) * p.xy;
      return p;
    }

    // Two spiral rails, with discrete crosslinks running between them.
    vec3 helix(float u, float v, float strand, float kind) {
      float x = 2.0*u - 1.0;
      float r = sign(strand)*(0.32 + v*0.062);
      if(kind < 0.22 && gl_VertexID >= 14400) {
        x = floor(21.0*x + 0.5)/21.0 + v*0.004;
        r = 0.32*strand;
      }
      float phase = 5.55*x + 0.52*time + 0.145*v;
      vec3 p = vec3(x*0.99, r*cos(phase), r*sin(phase));
      p.y += 0.08*sin(3.9*x+time*0.41) - 0.05*x;
      p.xz = rotate(0.29*sin(time*0.47)) * p.xz;
      p.xy = rotate(0.92 + 0.11*sin(time*0.32)) * p.xy;
      return p;
    }

    // A travelling surface that curls over itself.
    vec3 wave(float u, float v, float strand, float kind) {
      float x = 2.0*u - 1.0;
      float t = time*0.67;
      float h = sin(4.5*x + v*1.5 - t)*0.24 + 0.14*cos(2.2*x - v*2.0+t*0.87);
      float y = h + 0.34*v + 0.048*strand + 0.13*sin(x*6.0 + 2.0*v - t*0.7);
      vec3 p = vec3(1.08*x, y, 0.52*v + 0.19*cos(x*4.0-t));
      p.yz = rotate(0.42*sin(t*0.56)) * p.yz;
      p.xy = rotate(0.24) * p.xy;
      return p;
    }

    void main() {
      float u = seed.x;
      float v = seed.y;
      float strand = seed.z;
      float kind = seed.w;
      float power = variation.w;
      // A few particles leave long, fine trails around the surface.
      bool trail = gl_VertexID < 14400;
      bool beacon = gl_VertexID < 3;
      float path = 0.0;
      if(trail) {
        float lane = float(gl_VertexID%6);
        path = float(gl_VertexID/6)/2400.0;
        kind = 0.11;
        v = cos(lane*2.44);
        strand = v;
        u = fract(0.415 + lane*0.356 + time*0.024 - path*0.84);
        power = 0.67;
      }
      vec3 scatter = trail ? vec3(0.0) : variation.xyz;
      bool field = kind > 0.965;
      float haze = smoothstep(0.63, 0.965, kind);
      float angle = time*0.2 + u*TAU;
      float falloff = 1.0;
      vec3 p;
      if(field) {
        p = vec3(strand*1.7,v*1.5,2.0*u-1.0);
        p.xy += vec2(sin(angle + v),cos(angle + strand))*0.065;
      } else {
        p = vec3(0.0);
        if(shape.x>0.0) p += shape.x*orbit(u,v,strand,kind);
        if(shape.y>0.0) p += shape.y*helix(u,v,strand,kind);
        if(shape.z>0.0) p += shape.z*wave(u,v,strand,kind);
        // Curl the particles out of their paths during a change of scene.
        float changing = 1.0 - dot(shape,shape);
        float loose = 0.003 + 0.17*haze*haze + 0.023*changing;
        p += scatter * loose;
        p.xy = rotate(changing*(0.68 + 0.46*strand)) * p.xy;
        p *= 1.0 + changing*0.79;
        p.z += changing*sin(angle+v)*0.4;
        p.z += 0.16*haze*sin(time*0.5 + strand*13.0);
        falloff = 1.0 - (shape.y+shape.z)*smoothstep(0.73,1.0,abs(u*2.0-1.0));
        p = mix(vec3((u-0.5)*2.4, v*0.034, strand*0.2),p,arrive);
        p.xy = rotate((1.0-arrive)*(-0.42)) * p.xy;
      }
      p.xz = rotate(tilt.x) * p.xz;
      p.yz = rotate(tilt.y) * p.yz;
      float distanceScale = 3.9/(3.9-p.z);
      vec2 pos = p.xy*scale*distanceScale*(1.0+0.18*drift);
      gl_Position = vec4(pos*2.0/viewport,0.0,1.0);
      float focus = smoothstep(0.15,1.15,abs(p.z-0.18));
      float px = clamp(scale/355.0,0.68,2.2);
      float star = pow(power,29.0);
      float flash = pow(max(0.0,cos(time*1.6+seed.y*148.0+strand*130.0)),9.0);
      float size = 0.58 + power*0.89 + star*1.44;
      float alpha = (0.065+0.30*power*power+star*0.41)*(1.0+0.45*p.z);
      alpha *= 0.84+0.21*cos(angle*4.0+1.7*time) + flash*0.37;
      alpha *= mix(1.0,0.85,haze);
      if(field) {
        alpha = (0.05+0.43*power*power+0.25*flash)*(0.82+0.18*p.z);
        size *= 1.12;
      }
      sparkle = smoothstep(0.994,1.0,power)*(0.2+0.8*flash);
      if(!field && kind>0.30 && kind<0.69) {
        alpha *= mix(1.0,0.33+(1.0-smoothstep(0.0,0.33,abs(p.z)))*1.74,shape.x);
      }
      if(trail) {
        alpha = 0.34*pow(1.0-path,2.0)*(0.9+0.45*p.z);
        size = 1.24;
        focus = 0.0;
      }
      float blur = (1.0 + focus*focus*(3.2+haze*2.0));
      float diameter = size * px * distanceScale * blur;
      alpha = alpha * min(1.0,diameter*diameter) / pow(blur,1.52);
      gl_PointSize = max(diameter,1.0) * (1.0 + sparkle*5.0);
      vec3 color = mix(vec3(1.0,0.46,0.18),vec3(1.0,0.94,0.79),0.47+strand*0.41+star*0.12);
      if(field) color=mix(color,vec3(0.68,0.83,0.98),0.44);
      tint = color * alpha * falloff * density;
      if(beacon) {
        float brightness = gl_VertexID==0 ? 0.86 : 0.56;
        gl_PointSize = 166.0*px*brightness;
        sparkle = 2.0;
        tint = vec3(1.0,0.69,0.34) * brightness * falloff * (1.0+0.19*sin(time*3.0));
      }
    }`;

  const light = `#version 300 es
    precision highp float;
    in vec3 tint;
    in float sparkle;
    out vec4 color;
    void main() {
      vec2 p = abs(gl_PointCoord*2.0-1.0);
      float r = dot(p,p);
      if(sparkle>1.5) {
        float light = 0.024/(0.002+r*2.5);
        light += 0.76*exp(-p.y*120.0-p.x*3.3) + 0.68*exp(-p.x*110.0-p.y*9.5);
        color = vec4(tint*light*max(0.0,1.0-r),1.0);
        return;
      }
      float s = 1.0 + sparkle*5.0;
      float luminosity = 1.0-smoothstep(0.03,1.02,r*s*s);
      if (sparkle>0.0) {
        luminosity += sparkle*max(0.0,1.0-r) * (0.68*exp(-14.0*r) +
          0.61*exp(-min(p.x,p.y)*25.0));
      }
      color = vec4(tint*luminosity,1.0);
    }`;

  const screen = `#version 300 es
    out vec2 uv;
    void main() {
      uv = vec2(gl_VertexID == 1 ? 2.0 : 0.0,gl_VertexID == 2 ? 2.0 : 0.0);
      gl_Position = vec4(uv*2.0-1.0,0.0,1.0);
    }`;

  const lens = `#version 300 es
    precision highp float;
    in vec2 uv;
    out vec4 color;
    uniform sampler2D source;
    void main(){
      vec3 point = textureLod(source,uv,0.0).rgb;
      vec3 nearLight = textureLod(source,uv,1.8).rgb;
      vec3 bloom = textureLod(source,uv,3.9).rgb;
      vec3 air = textureLod(source,uv,5.9).rgb;
      vec3 soft = nearLight*0.46+bloom*0.94+air*0.92;
      vec3 rgb = point*1.49+soft*vec3(1.27,0.93,0.61);
      color = vec4(rgb,1.0);
    }`;

  function createRenderer(canvas) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: 'low-power',
    });
    if (!gl) return null;
    function compile(type, code) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      return shader;
    }
    function link(vs, fs) {
      const program = gl.createProgram();
      const vertex = compile(gl.VERTEX_SHADER, vs);
      const fragment = compile(gl.FRAGMENT_SHADER, fs);
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
      return program;
    }

    const points = link(particles, light);
    const finish = link(screen, lens);
    const uniform = {};
    for (const name of ['shape', 'tilt', 'viewport', 'scale', 'density', 'time', 'arrive', 'drift']) {
      uniform[name] = gl.getUniformLocation(points, name);
    }
    const count = 112000;
    const seeds = new Float32Array(count * 8);
    // Repeatable seeds keep the initial composition and the poster in sync.
    let state = 7817;
    function random() {
      state = (Math.imul(state, 1664525) + 1013904223) | 0;
      return (state >>> 0) / 4294967296;
    }
    const normal = () => (random() + random() + random() - 1.5) * 2;
    for (let i = 0; i < seeds.length; i += 8) {
      const kind = random();
      let v = random() * 2 - 1;
      let line = random() * 2 - 1;
      if (kind > 0.22 && kind < 0.63) {
        v = Math.round(v * 32) / 32;
        line = Math.sin(v * 41);
      }
      seeds[i] = random();
      seeds[i + 1] = v;
      seeds[i + 2] = line;
      seeds[i + 3] = kind;
      seeds[i + 4] = normal();
      seeds[i + 5] = normal();
      seeds[i + 6] = normal();
      seeds[i + 7] = random();
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
    for (let i = 0; i < 2; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
    }
    const target = gl.createFramebuffer();
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.blendFunc(gl.ONE, gl.ONE);
    let scale, population;
    function resize(width, height, radius) {
      canvas.width = width;
      canvas.height = height;
      scale = radius;
      population = Math.round(count * Math.min(1, Math.max(0.47, radius / 355)));
      gl.viewport(0, 0, width, height);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
        throw Error('Framebuffer unavailable');
    }
    function draw(time, shape, arrive, x = 0, y = 0, drift = 0) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.useProgram(points);
      gl.uniform1f(uniform.time, time);
      gl.uniform1f(uniform.arrive, arrive);
      gl.uniform1f(uniform.scale, scale);
      gl.uniform1f(uniform.drift, drift);
      gl.uniform1f(uniform.density, Math.pow(count / population, 0.56));
      gl.uniform2f(uniform.viewport, canvas.width, canvas.height);
      gl.uniform2f(uniform.tilt, x, y);
      gl.uniform3fv(uniform.shape, shape);
      gl.drawArrays(gl.POINTS, 0, population);
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.useProgram(finish);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    return { resize, draw };
  }

  // Playback is driven by visible time. Scrolling past the scene, changing
  // tabs or pausing stops the render loop, including the progress meter.
  const canvas = document.querySelector('#sculpture');
  const scene = canvas.parentElement;
  const hero = document.querySelector('.hero');
  const controls = document.querySelector('.player');
  const toggle = controls.querySelector('.playback');
  const steps = [...controls.querySelectorAll('.track button')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const names = ['Orbit', 'Helix', 'Wave'];
  const duration = 11;
  const morphTime = 2.1;
  const weights = [1, 0, 0];
  const start = weights.slice();
  const posters = [scene.querySelector('.poster')];
  let renderer;
  let playing = !reduced.matches;
  let visible = hero.getBoundingClientRect().bottom > 0;
  let sceneIndex = 0;
  let elapsed = 0;
  let age = playing ? 0 : 1.75;
  let time = 0.85;
  let transition = 1;
  let targetX = 0,
    targetY = 0,
    x = 0,
    y = 0;
  let request = 0,
    lastFrame = 0;
  let quality = 1;
  let slowFrames = 0;

  // Keep a small amount of depth and travelling light even on browsers
  // without WebGL. The CSS posters remain usable without canvas support.
  let lights;
  function makeLights() {
    const layer = document.createElement('canvas');
    const ctx = layer.getContext('2d');
    if (!ctx) return;
    layer.className = 'lights';
    scene.append(layer);
    const spark = document.createElement('canvas');
    spark.width = spark.height = 64;
    const pen = spark.getContext('2d');
    const halo = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
    halo.addColorStop(0, '#fffceb');
    halo.addColorStop(0.1, '#fff1bb');
    halo.addColorStop(0.22, '#ffb455a6');
    halo.addColorStop(1, '#fb873400');
    pen.fillStyle = halo;
    pen.fillRect(0, 0, 64, 64);

    function place() {
      layer.width = Math.min(1080, scene.clientWidth * devicePixelRatio);
      layer.height = Math.round((layer.width * scene.clientHeight) / scene.clientWidth);
      ctx.translate(layer.width / 2, layer.height / 2);
      ctx.globalCompositeOperation = 'lighter';
    }
    function draw() {
      const w = layer.width,
        h = layer.height;
      ctx.clearRect(-w / 2, -h / 2, w, h);
      const radius = Math.min(w / 3, h * 0.47);
      const [ring, coil, surface] = weights;
      for (let i = 0; i < 760; i++) {
        const v = Math.sin(i * 67.41);
        const a = time * (0.33 + 0.11 * v) + i * 3.73;
        const u = Math.cos(a);
        const z = Math.sin(a);
        const d = 0.89 + v * 0.15;
        const r = Math.sin(5.5 * u + time * 0.5 + (i % 2) * Math.PI) * 0.28;
        const px = (u * 0.89 - z * 0.17) * d * ring + (u * 0.64 - r * 0.77) * coil + u * surface;
        const py =
          (-u * 0.45 - z * (0.35 + v * 0.13)) * d * ring -
          (u * 0.77 + r * 0.64) * coil +
          (Math.sin(u * 4.2 - 0.8 + v) * 0.31 + v * 0.22 - u * 0.27) * surface;
        const size = (i < 3 ? 0.105 : 0.014 + 0.008 * v) * radius;
        ctx.globalAlpha = (0.48 + 0.44 * Math.sin(3.7 * a + i)) * (ring + (1 - ring) * Math.abs(z));
        ctx.drawImage(spark, px * radius - size / 2, py * radius - size / 2, size, size);
      }
    }
    place();
    return { layer, draw, place };
  }

  function showPosters() {
    renderer = null;
    canvas.hidden = true;
    if (posters.length === 1) {
      for (const name of names.slice(1)) {
        const layer = document.createElement('div');
        layer.className = 'poster';
        layer.style.backgroundImage = 'url("assets/' + name.toLowerCase() + '.webp")';
        scene.append(layer);
        posters.push(layer);
      }
      lights = makeLights();
    }
  }

  function resize() {
    if (renderer) {
      const { clientWidth: w, clientHeight: h } = scene;
      const ratio = Math.min(2, devicePixelRatio, 1220 / w, 1090 / h) * quality;
      const radius = Math.min(w / 3, h * 0.47);
      try {
        renderer.resize(
          Math.max(1, Math.round(w * ratio)),
          Math.max(1, Math.round(h * ratio)),
          radius * ratio
        );
      } catch {
        showPosters();
      }
    }
    lights?.place();
    if (visible) paint();
  }

  function prepare() {
    if (renderer !== undefined) return;
    try {
      renderer = createRenderer(canvas);
    } catch {
      renderer = null;
    }
    if (!renderer) showPosters();
    resize();
  }

  function paint() {
    if (renderer) {
      const arrive = 1 - Math.pow(1 - Math.min(1, age / 1.75), 3.6);
      const drift = Math.max(0, Math.min(1, scrollY / hero.offsetHeight));
      renderer.draw(time, weights, arrive, x + drift * 0.45, y + drift * 0.1, drift);
      posters[0].hidden = true;
      canvas.hidden = false;
    } else {
      // On systems without 3D acceleration, dissolve between still renders
      // of the same geometry. Skip the drift for reduced motion.
      lights?.draw();
      posters.forEach((layer, i) => {
        layer.hidden = false;
        layer.style.opacity = weights[i];
        layer.style.transform = 'scale(' + (1 + (1 - weights[i]) * 0.14 + 0.035 * Math.sin(time * 0.4)) + ')';
      });
    }
    controls.style.setProperty('--progress', elapsed / duration);
  }

  function select(index) {
    if (playing && index === sceneIndex && transition < 1) return;
    sceneIndex = index;
    transition = playing ? 0 : 1;
    age = 1.75;
    elapsed = 0;
    steps.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(i === index));
      start[i] = weights[i];
      if (!playing) weights[i] = Number(i === index);
    });
    controls.querySelector('.scene-name b').textContent = '0' + (index + 1);
    controls.querySelector('.scene-name span').textContent = names[index];
    if (!playing) paint();
  }

  function frame(now) {
    request = 0;
    if (!playing || !visible || document.hidden) return;
    const gap = lastFrame ? now - lastFrame : 0;
    // Bound the pixel budget on high refresh rate and low power displays.
    if (gap === 0 || gap >= (renderer ? 15 : 32)) {
      if (renderer && gap > 39 && quality > 0.66) {
        if (++slowFrames === 16) {
          quality *= 0.8;
          slowFrames = 0;
          resize();
        }
      } else slowFrames = Math.max(0, slowFrames - 1);
      lastFrame = now;
      const dt = Math.min(0.1, gap / 1000);
      elapsed += dt;
      age += dt;
      time += dt;
      if (elapsed >= duration) select((sceneIndex + 1) % steps.length);
      if (transition < 1) {
        transition = Math.min(1, transition + dt / morphTime);
        const t = transition * transition * (3 - 2 * transition);
        for (let i = 0; i < weights.length; i++)
          weights[i] = start[i] * (1 - t) + Number(i === sceneIndex) * t;
      }
      const damping = 1 - Math.exp(-dt * 4.5);
      x += (targetX - x) * damping;
      y += (targetY - y) * damping;
      paint();
    }
    request = requestAnimationFrame(frame);
  }

  function sync() {
    cancelAnimationFrame(request);
    lastFrame = 0;
    controls.classList.toggle('is-paused', !playing);
    toggle.title = playing ? 'Pause animation' : 'Play animation';
    toggle.setAttribute('aria-label', toggle.title);
    if (visible && !document.hidden) {
      prepare();
      if (!playing) paint();
      if (playing) request = requestAnimationFrame(frame);
    }
  }

  steps.forEach((button, i) => {
    button.title = button.getAttribute('aria-label');
    button.addEventListener('click', () => select(i));
  });
  toggle.addEventListener('click', () => {
    playing = !playing;
    sync();
  });
  reduced.addEventListener('change', () => {
    playing = !reduced.matches;
    if (!playing) select(sceneIndex);
    sync();
  });
  hero.addEventListener('pointermove', (e) => {
    if (!playing || e.pointerType === 'touch') return;
    targetX = (e.clientX / innerWidth - 0.6) * 0.46;
    targetY = (e.clientY / innerHeight - 0.5) * 0.36;
  });
  hero.addEventListener('pointerleave', () => {
    targetX = targetY = 0;
  });
  let startTouch;
  const sky = scene.parentElement;
  sky.addEventListener(
    'touchstart',
    (e) => {
      startTouch = e.touches.length === 1 ? e.touches[0] : null;
    },
    { passive: true }
  );
  sky.addEventListener(
    'touchend',
    (e) => {
      if (!startTouch) return;
      const dx = e.changedTouches[0].clientX - startTouch.clientX;
      const dy = e.changedTouches[0].clientY - startTouch.clientY;
      if (Math.abs(dx) > Math.max(54, 1.5 * Math.abs(dy))) {
        select((sceneIndex + (dx < 0 ? 1 : -1) + names.length) % names.length);
      }
      startTouch = null;
    },
    { passive: true }
  );
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    showPosters();
    paint();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    renderer = undefined;
    posters.slice(1).forEach((layer) => layer.remove());
    posters.length = 1;
    lights?.layer.remove();
    lights = null;
    prepare();
  });
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(scene);
  else window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(hero);
  }
  document.addEventListener('visibilitychange', sync);
  controls.hidden = false;
  sync();
})();
