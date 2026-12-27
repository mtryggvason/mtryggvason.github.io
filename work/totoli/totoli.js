(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (id) => document.getElementById(id);
  const load = (container, name, opts = {}) => lottie.loadAnimation({
    container, path: `assets/lottie/${name}.json`, renderer: 'svg', loop: false, autoplay: false, ...opts,
  });

  // One sound at a time, fetched on first use.
  let current;
  const stopSound = () => { if (current) { current.pause(); current = null; } };
  const videos = [...document.querySelectorAll('video')];
  const sound = (file) => {
    stopSound();
    videos.forEach((v) => v.pause());
    current = new Audio(`assets/audio/${file}`);
    current.play().catch(() => {});
    return current;
  };
  const effect = (file) => new Audio(`assets/audio/${file}`).play().catch(() => {});

  // Load things shortly before they scroll in.
  const near = (el, fn) => new IntersectionObserver((entries, io) => {
    if (entries.some((e) => e.isIntersecting)) { io.disconnect(); fn(); }
  }, { rootMargin: '600px' }).observe(el);

  // Looping animations run only while they are on screen.
  const loopWhileVisible = (el, anim) => {
    if (calm) return;
    new IntersectionObserver((entries) => {
      entries[entries.length - 1].isIntersecting ? anim.play() : anim.pause();
    }).observe(el);
  };

  document.querySelectorAll('[data-lottie]').forEach((el) => {
    loopWhileVisible(el, load(el, el.dataset.lottie, { loop: true }));
  });

  // Playing a video silences everything else. Videos pause when scrolled away.
  videos.forEach((v) => {
    v.addEventListener('play', () => {
      reset();
      videos.forEach((other) => { if (other !== v) other.pause(); });
    });
    new IntersectionObserver((entries) => {
      if (!entries[entries.length - 1].isIntersecting && !document.fullscreenElement) v.pause();
    }).observe(v);
  });

  // --- Map ---
  const map = $('map');
  const scroller = map.parentElement;
  scroller.scrollLeft = (scroller.scrollWidth - scroller.clientWidth) / 2;
  near(map, () => {
    window.TOTOLI_MAP.forEach((item) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', item.label);
      b.style.cssText = `left:${item.x / 52.64}%;top:${item.y / 32.9}%;width:${item.w / 52.64}%;height:${item.h / 32.9}%`;
      map.append(b);
      let anim;
      if (item.img) {
        const img = new Image();
        img.src = `assets/img/${item.img}`;
        img.alt = '';
        b.append(img);
        b.addEventListener('animationend', () => b.classList.remove('wiggle'));
      } else {
        const loops = item.k === 'character';
        anim = load(b, item.lottie, { loop: loops });
        if (loops) loopWhileVisible(b, anim);
      }
      b.addEventListener('click', () => {
        if (anim) anim.goToAndPlay(0, true); else b.classList.add('wiggle');
        if (item.audio) sound(item.audio);
      });
    });
  });

  // --- Dancing game ---
  const DANCES = [
    { id: 'flamengo', label: 'Flamenco', color: '#FCB6B0' },
    { id: 'ballet', label: 'Ballet', color: '#C6E1EC' },
    { id: 'austro', label: 'Folk dance', color: '#D5F2A7' },
    { id: 'disco', label: 'Disco', color: '#F5BFDC' },
    { id: 'fitness', label: 'Fitness', color: '#FFB68D' },
    { id: 'hiphop', label: 'Hip hop', color: '#F9D083' },
  ];
  const LENGTH = 4;
  const stage = $('stage');
  const dancer = $('dancer');
  const slots = $('slots');
  const moves = $('moves');
  const stop = $('stop');
  const status = $('dance-status');
  let sequence = [];
  let run = 0; // bumped to cancel whatever is in progress
  let dancerAnims = [];

  const showDancer = (names, loop) => {
    dancerAnims.forEach((a) => a.destroy());
    dancer.replaceChildren();
    dancerAnims = names.map((name) => {
      const layer = document.createElement('div');
      dancer.append(layer);
      return load(layer, name, { loop, autoplay: loop ? !calm : true });
    });
  };
  const drawSlots = (active = -1) => {
    slots.replaceChildren(...Array.from({ length: LENGTH }, (_, i) => {
      const li = document.createElement('li');
      const dance = sequence[i];
      li.className = i === active ? 'on' : '';
      const img = new Image();
      img.src = `assets/img/${dance ? `dance_${dance.id}` : 'empty_slot'}.svg`;
      img.alt = dance ? dance.label : 'Empty';
      li.append(img);
      return li;
    }));
  };
  const puff = () => {
    effect('puff.mp3');
    if (calm) return;
    const a = load($('puff'), 'dance_transition', { autoplay: true });
    a.addEventListener('complete', () => a.destroy());
  };
  const reset = () => {
    const wasDancing = stage.classList.contains('dancing');
    run++;
    stopSound();
    sequence = [];
    stage.classList.remove('dancing');
    $('stage-bg').replaceChildren();
    drawSlots();
    const hadFocus = document.activeElement === stop;
    stop.hidden = true;
    showDancer(['dance_waiting_body', 'dance_waiting_arms'], true);
    if (wasDancing) status.textContent = 'Pick four moves.';
    if (hadFocus) moves.firstElementChild.focus({ preventScroll: true });
  };
  const perform = (i, id) => {
    if (id !== run) return;
    if (i === sequence.length) { reset(); return; }
    const dance = sequence[i];
    const bg = document.createElement('i');
    bg.style.background = dance.color;
    $('stage-bg').append(bg);
    drawSlots(i);
    status.textContent = `Now dancing: ${dance.label}`;
    showDancer([`dance_${dance.id}`], true);
    puff();
    const audio = sound(`dance_${dance.id}.mp3`);
    let done = false;
    const next = () => { if (!done) { done = true; perform(i + 1, id); } };
    audio.addEventListener('ended', next);
    setTimeout(next, 11000); // in case the browser blocks or drops the sound
  };
  DANCES.forEach((dance) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', dance.label);
    b.innerHTML = `<img src="assets/img/dance_${dance.id}.svg" alt="">`;
    b.addEventListener('click', () => {
      if (sequence.length >= LENGTH) return;
      sequence.push(dance);
      effect('pop.mp3');
      drawSlots();
      status.textContent = `${dance.label} added, ${sequence.length} of ${LENGTH}`;
      if (sequence.length === LENGTH) {
        const id = ++run;
        const hadFocus = moves.contains(document.activeElement);
        stage.classList.add('dancing');
        stop.hidden = false;
        if (hadFocus) stop.focus({ preventScroll: true });
        setTimeout(() => perform(0, id), 600);
      }
    });
    moves.append(b);
  });
  stop.addEventListener('click', reset);
  drawSlots();
  near(stage, reset);

  // --- Moon. Frame ranges are the ones the app used. ---
  const FRAMES = { laugh: [0, 43], sleep: [43, 90], snore: [90, 188] };
  const sky = $('sky');
  const moonEl = $('moon');
  const hat = $('hat');
  const wake = $('wake');
  let moon;
  let worn = false;
  let snoring = false;

  near(sky, () => {
    moon = load(moonEl, 'moon');
    moon.addEventListener('complete', () => {
      if (!worn) return;
      if (!snoring) { snoring = true; moon.setDirection(1); moon.playSegments(FRAMES.snore, true); if (calm) moon.pause(); return; }
      // Breathe back and forth, as in the app.
      moon.setDirection(-moon.playDirection);
      moon.play();
    });
  });

  const wearHat = () => {
    if (worn || !moon) return;
    worn = true;
    hat.classList.add('flying', 'worn');
    hat.style.left = `${moonEl.offsetLeft - moonEl.offsetWidth / 2 - hat.offsetWidth / 7}px`;
    hat.style.top = `${moonEl.offsetTop - moonEl.offsetHeight / 2 - hat.offsetHeight / 4}px`;
    setTimeout(() => {
      if (!worn) return;
      sound('moon_yawn.mp3');
      moon.playSegments(FRAMES.sleep, true);
      const hadFocus = document.activeElement === hat;
      hat.disabled = true;
      wake.hidden = false;
      if (hadFocus) wake.focus({ preventScroll: true });
    }, 800);
  };
  wake.addEventListener('click', () => {
    const hadFocus = document.activeElement === wake;
    worn = snoring = false;
    wake.hidden = true;
    hat.disabled = false;
    hat.classList.remove('worn');
    hat.style.left = hat.style.top = '';
    moon.setDirection(1);
    moon.playSegments(FRAMES.laugh, true);
    sound('moon_laugh.mp3');
    if (hadFocus) hat.focus({ preventScroll: true });
  });

  let drag = null;
  hat.addEventListener('pointerdown', (e) => {
    if (worn) return;
    hat.setPointerCapture(e.pointerId);
    hat.classList.remove('flying');
    drag = { x: e.clientX - hat.offsetLeft, y: e.clientY - hat.offsetTop };
  });
  hat.addEventListener('pointermove', (e) => {
    if (!drag) return;
    hat.style.left = `${e.clientX - drag.x}px`;
    hat.style.top = `${e.clientY - drag.y}px`;
  });
  const drop = () => {
    if (!drag) return;
    drag = null;
    const h = hat.getBoundingClientRect();
    const m = moonEl.getBoundingClientRect();
    if (h.left < m.right && h.right > m.left && h.top < m.bottom && h.bottom > m.top) wearHat();
    else { hat.classList.add('flying'); hat.style.left = hat.style.top = ''; }
  };
  hat.addEventListener('pointerup', drop);
  hat.addEventListener('pointercancel', drop);
  // Keyboard users press the hat instead of dragging it.
  hat.addEventListener('click', (e) => { if (e.detail === 0) wearHat(); });
  addEventListener('resize', () => {
    if (!worn) return;
    hat.classList.remove('flying');
    hat.style.left = `${moonEl.offsetLeft - moonEl.offsetWidth / 2 - hat.offsetWidth / 7}px`;
    hat.style.top = `${moonEl.offsetTop - moonEl.offsetHeight / 2 - hat.offsetHeight / 4}px`;
  });
})();
