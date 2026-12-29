// A static SVG vocabulary for paper diagrams and projector traces.
window.PanelDiagram = (() => {
  const ns = 'http://www.w3.org/2000/svg';

  function svg(tag, attributes, text) {
    const item = document.createElementNS(ns, tag);
    for (const [name, value] of Object.entries(attributes)) item.setAttribute(name, value);
    if (text !== undefined) item.textContent = text;
    return item;
  }

  function drawing(label) {
    const root = svg('svg', {
      viewBox: '0 0 500 380', role: 'img', 'aria-label': label, class: 'diagram'
    });
    const marker = svg('marker', {
      id: 'tip', markerWidth: 6, markerHeight: 6, refX: 5, refY: 3, orient: 'auto'
    });
    marker.append(svg('path', { d: 'M0 0 L6 3 L0 6 Z', fill: '#366b63' }));
    root.append(marker);

    function arrow(d, active = false) {
      root.append(svg('path', { d, class: active ? 'wire travel' : 'wire', 'marker-end': 'url(#tip)' }));
    }

    function text(x, y, content) {
      const latin = /[A-Z]/.test(content);
      root.append(svg('text', {
        x, y: y + 7, 'text-anchor': 'middle', direction: latin ? 'ltr' : 'rtl',
        class: latin ? 'formula' : 'caption'
      }, content));
    }

    function node(x, y, kind, label, active = false) {
      const group = svg('g', {
        transform: `translate(${x} ${y})`, class: `${kind}${active ? ' selected' : ''}`
      });
      const shapes = {
        terminal: ['rect', { x: -70, y: -20, width: 140, height: 40, rx: 20 }],
        io: ['path', { d: 'M-88 -20 H100 L88 20 H-100 Z' }],
        process: ['rect', { x: -98, y: -20, width: 196, height: 40 }],
        decision: ['path', { d: 'M0 -44 L116 0 L0 44 L-116 0 Z' }],
        connector: ['circle', { r: 20 }]
      };
      group.append(svg(...shapes[kind]));
      root.append(group);
      text(x, y, label);
    }
    function badge(x,y,title,active) {
      root.append(svg('rect',{x:x-35,y:y-14,width:70,height:28,rx:14,class:active?'badge taken':'badge'}));
      text(x,y,title);
      root.lastChild.setAttribute('class','branch');
    }
    return { root, arrow, text, node, badge };
  }

  function panel({ secondColumn = true, first = 'S', last = 'P', active, link = '1', samples = false } = {}) {
    const { root, arrow, node } = drawing(samples ? 'مُخَطَّطُ الْكُتْلَتَيْنِ' : 'مُخَطَّطُ الْمِسَاحَةِ وَالْمُحِيطِ');
    const columns = [
      [['terminal', 'بِدَايَةٌ'], ['io', 'Read(A)'], ['io', 'Read(B)'],
        ['process', samples ? 'S ← A + B' : 'S ← A × B'],
        ['process', samples ? 'D ← A − B' : 'P ← 2 × (A + B)'], ['connector', '1']],
      [['connector', link], ['io', `Write(${first})`], ['io', `Write(${last})`], ['terminal', 'نِهَايَةٌ']]
    ];
    columns.forEach((items, column) => {
      if (column && !secondColumn) return;
      const x = column ? 122 : 378;
      items.forEach(([kind, label], i) => {
        if (!secondColumn && kind === 'connector') return;
        const y = 28 + i * 64;
        if (i) arrow(`M${x} ${y - 44} v22`);
        node(x, y, kind, label, active === `${column}:${i}`);
      });
    });
    if (active === '1:0') {
      const dot = svg('circle', { r: 7, fill: '#986117', class: 'jump' });
      root.append(dot);
    }
    return root;
  }

  function sequential() {
    const { root, node, arrow } = drawing('مَسَارٌ وَاحِدٌ');
    const labels = ['بِدَايَةٌ', 'Read(M)', 'اِعْرِضْ: نَاجِحٌ', 'اِعْرِضْ: غَيْرُ نَاجِحٍ', 'نِهَايَةٌ'];
    labels.forEach((label, i) => {
      const y = 30 + i * 80;
      if (i) arrow(`M250 ${y - 60} v38`);
      node(250, y, i === 0 || i === 4 ? 'terminal' : 'io', label);
    });
    return root;
  }

  function decision({ capacity = false, blank = false, active } = {}) {
    const { root, arrow, node, badge } = drawing('مُخَطَّطُ قَرَارٍ بِفَرْعَيْنِ');
    node(250, 23, 'terminal', 'بِدَايَةٌ');
    arrow('M250 43 V65');
    node(250, 87, 'io', capacity ? 'Read(V)' : 'Read(M)');
    arrow('M250 107 V120');
    node(250, 165, 'decision', blank ? '؟' : capacity ? 'V ≤ 20' : 'M ≥ 10');
    for (const yes of [true, false]) {
      const x = yes ? 115 : 385;
      arrow('M250 209V221H'+x+'V257', active === yes);
      badge(yes ? 176 : 324,221, yes ? 'نَعَمْ' : 'لَا', active === yes);
      const result = capacity ? (yes ? 'تَكْفِي' : 'لَا تَكْفِي') : (yes ? 'نَاجِحٌ' : 'غَيْرُ نَاجِحٍ');
      node(x, 279, 'io', `اِعْرِضْ: ${result}`, active === yes);
      arrow(`M${x} 299 V315 H250 V328`);
    }
    node(250, 350, 'terminal', 'نِهَايَةٌ');
    return root;
  }

  function loop(active) {
    const { root, arrow, node, badge } = drawing('تَتَبُّعُ السَّهْمِ الرَّاجِعِ');
    node(226, 24, 'terminal', 'بِدَايَةٌ');
    arrow('M226 44 V62');
    node(226, 84, 'process', 'N ← 2');
    arrow('M226 104 V132');
    node(226, 178, 'decision', 'N < 6', active === 'check');
    arrow('M226 222 V252',active === 'display');
    badge(172,236,'نَعَمْ',active === 'display');
    node(226, 274, 'io', 'Write(N)', active === 'display');
    arrow('M226 294 V324',active === 'increase');
    node(226, 346, 'process', 'N ← N + 2', active === 'increase');
    arrow('M128 346 H44 V118 H223', active === 'increase');
    arrow('M342 178 H412 V252', active === 'end');
    badge(412,209,'لَا',active === 'end');
    node(412, 274, 'terminal', 'نِهَايَةٌ', active === 'end');
    return root;
  }

  return { panel, decision, loop, sequential };
})();
