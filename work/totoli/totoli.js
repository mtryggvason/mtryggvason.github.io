(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (id) => document.getElementById(id);
  const load = (container, name, opts = {}) => lottie.loadAnimation({
    container, path: `assets/lottie/${name}.json`, renderer: 'svg', loop: false, autoplay: false, ...opts,
  });

  // One sound at a time, fetched on first use.
  let current;
  const stopSound = () => { if (current) { current.pause(); current = null; } };
  const clips = [...document.querySelectorAll('.clip')];
  const setClipSound = (clip, on) => {
    clip.querySelector('video').muted = !on;
    clip.setAttribute('aria-pressed', on);
    clip.querySelector('.clip-label').textContent = on ? 'Mute' : 'Click for sound';
  };
  const muteClips = () => clips.forEach((c) => setClipSound(c, false));
  const sound = (file) => {
    stopSound();
    muteClips();
    current = new Audio(`assets/audio/${file}`);
    current.play().catch(() => {});
    return current;
  };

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

  // Clips loop silently while visible. A click restarts one with sound.
  clips.forEach((clip) => {
    const v = clip.querySelector('video');
    v.muted = true;
    clip.addEventListener('click', () => {
      const on = v.muted;
      muteClips();
      if (!on) { if (calm) v.pause(); return; }
      stopSound();
      setClipSound(clip, true);
      v.currentTime = 0;
      v.play().catch(() => {});
    });
    new IntersectionObserver((entries) => {
      if (entries[entries.length - 1].isIntersecting) {
        if (!calm) v.play().catch(() => {});
      } else {
        v.pause();
        setClipSound(clip, false);
      }
    }, { threshold: 0.25 }).observe(clip);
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
