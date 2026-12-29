// Match the projector's RTL controls without changing Studio's keyboard bindings.
document.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
  const root = document.querySelector('main.projector:dir(rtl)');
  if (!root) return;
  const nav = root.querySelector('nav.studio-controls[data-mode="interactive"]');
  if (!nav || (event.target !== document.body && event.target !== root && !nav.contains(event.target))) return;
  const action = event.key === 'ArrowLeft' ? 'next' : 'previous';
  const button = nav.querySelector('[data-action="' + action + '"]');
  if (!button) return;
  event.preventDefault();
  button.click();
}, true);

// Magnify the current drawing without running or resetting the demonstration.
(() => {
  const phone = matchMedia('(max-width:720px), (pointer:coarse) and (max-width:959px) and (max-height:500px)');
  const lesson = document.querySelector('main.projector > .lesson');
  const drawing = 'svg.diagram,svg.illustration,.chart-flow,.flow:has(.chart-shape)';
  const zoom = document.createElement('button');
  zoom.type = 'button';
  zoom.className = 'diagram-zoom';
  zoom.setAttribute('aria-label','تَكْبِيرُ الرَّسْمِ');
  zoom.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="M15 15L22 22M6 10H14M10 6V14"/></svg>';

  function current() {
    return [...lesson.querySelectorAll(drawing)].find(chart=>!chart.closest('[hidden]'));
  }
  function refresh() {
    const hide = !current();
    if (zoom.hidden !== hide) zoom.hidden = hide;
  }
  const observer = new MutationObserver(refresh);
  function connect() {
    observer.disconnect();
    document.querySelector('.diagram-viewer')?.close();
    if (!phone.matches) {
      zoom.remove();
      return;
    }
    lesson.querySelector('header').append(zoom);
    refresh();
    observer.observe(lesson,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});
  }
  function enlarge(chart) {
    if (!chart || !phone.matches) return;
    const dialog = document.createElement('dialog');
    dialog.className = 'diagram-viewer';
    dialog.setAttribute('aria-label',chart.getAttribute('aria-label') || zoom.getAttribute('aria-label'));
    const bar = document.createElement('div');
    const pane = document.createElement('figure');
    const copy = chart.cloneNode(true);
    pane.classList.toggle('chart-trace',!!chart.closest('.chart-trace'));
    // Isolate arrowheads from the live execution path.
    for (const marker of copy.querySelectorAll('marker[id]')) {
      const old = marker.id;
      marker.id = 'zoom-'+old;
      for (const path of copy.querySelectorAll('[marker-end="url(#'+old+')"]'))
        path.setAttribute('marker-end','url(#'+marker.id+')');
    }
    pane.append(copy);
    dialog.append(bar,pane);
    function button(label,text,click) {
      const b = document.createElement('button');
      b.setAttribute('aria-label',label);
      b.textContent = text;
      b.onclick = click;
      bar.append(b);
      return b;
    }
    button('إِغْلَاقُ الرَّسْمِ','إِغْلَاقٌ',()=>dialog.close());
    const hint = document.createElement('small');
    hint.textContent = 'اِسْحَبْ لِلتَّنَقُّلِ';
    bar.append(hint);
    const plus = button('تَكْبِيرٌ','+',()=>scale(level+1));
    const minus = button('تَصْغِيرٌ','−',()=>scale(level-1));
    let level;
    function scale(n) {
      level = n;
      plus.disabled = n===4;
      minus.disabled = n===0;
      if (copy instanceof SVGElement) {
        copy.style.width = Math.round(pane.clientWidth * (1+n*.5))+'px';
      } else {
        copy.style.fontSize = (18+n*4)+'px';
        copy.style.width = '15em';
      }
      pane.scrollLeft = (pane.scrollWidth-pane.clientWidth)/2;
      hint.hidden = pane.scrollWidth<=pane.clientWidth && pane.scrollHeight<=pane.clientHeight;
    }
    dialog.onclose = ()=>dialog.remove();
    dialog.onkeydown = e=>e.stopPropagation();
    document.body.append(dialog);
    dialog.showModal();
    scale(2);
  }
  zoom.onclick = ()=>enlarge(current());
  lesson.addEventListener('click',event=>{
    if (!phone.matches) return;
    const chart = event.target.closest(drawing);
    if (chart) enlarge(chart);
    // Show what changed below the inputs, keeping the step controls within reach.
    const actions = event.target.closest('.actions button')?.parentElement;
    if (!actions) return;
    // A submit button runs the experiment after the click handler.
    requestAnimationFrame(()=>{
      if (!actions.isConnected) return;
      const area = lesson.parentElement;
      const devices = actions.closest('form').querySelector('.devices');
      if (devices.getBoundingClientRect().bottom > area.clientHeight)
        area.scrollTop += Math.max(0,actions.getBoundingClientRect().top-10);
    });
  });
  phone.addEventListener('change',connect);
  connect();
})();
