(() => {
  'use strict';

  const speedNodes = [
    ['terminal', 'بِدَايَةٌ'],
    ['io', 'Read(D)'],
    ['io', 'Read(T)'],
    ['process', 'V ← D / T'],
    ['io', 'Write(V)'],
    ['terminal', 'نِهَايَةٌ']
  ];

  const speedText = [
    'اِبْدَأْ.',
    'اِقْرَأِ الْمَسَافَةَ.',
    'اِقْرَأِ الزَّمَنَ.',
    'اِقْسِمِ الْمَسَافَةَ عَلَى الزَّمَنِ وَاحْفَظِ النَّاتِجَ.',
    'اِعْرِضِ السُّرْعَةَ.',
    'تَوَقَّفْ.'
  ];

  const buildPauses = [
    ['chart-text', 'النَّصُّ'],
    ['chart-start', 'رَسْمُ الْبِدَايَةِ', 'الْبِدَايَةُ: شَكْلٌ بَيْضَوِيٌّ.'],
    ['chart-distance', 'رَسْمُ قِرَاءَةِ الْمَسَافَةِ', 'الْقِرَاءَةُ: مُتَوَازِي الْأَضْلَاعِ.'],
    ['chart-time', 'رَسْمُ قِرَاءَةِ الزَّمَنِ'],
    ['chart-calculate', 'رَسْمُ الْحِسَابِ', 'الْحِسَابُ وَالْحِفْظُ: مُسْتَطِيلٌ.'],
    ['chart-display', 'رَسْمُ الْعَرْضِ'],
    ['chart-end', 'الْمُخَطَّطُ الْكَامِلُ']
  ];

  const symbols = [
    ['terminal', 'شَكْلٌ بَيْضَوِيٌّ', 'تَحْدِيدُ الْبِدَايَةِ أَوِ النِّهَايَةِ.'],
    ['io', 'مُتَوَازِي الْأَضْلَاعِ', 'إِدْخَالُ مُعْطًى أَوْ إِظْهَارُ نَتِيجَةٍ.'],
    ['process', 'مُسْتَطِيلٌ', 'إِجْرَاءُ عَمَلِيَّةٍ وَحِفْظُ نَتِيجَتِهَا.'],
    ['arrow', 'سَهْمٌ', 'تَحْدِيدُ اتِّجَاهِ السَّيْرِ مِنْ رَمْزٍ إِلَى آخَرَ.']
  ];

  const tracePauses = [
    ['trace-start', 'قَبْلَ التَّنْفِيذِ'],
    ['trace-distance', 'بَعْدَ قِرَاءَةِ الْمَسَافَةِ'],
    ['trace-time', 'بَعْدَ قِرَاءَةِ الزَّمَنِ'],
    ['trace-calculation', 'بَعْدَ الْحِسَابِ'],
    ['trace-output', 'بَعْدَ الْعَرْضِ']
  ];

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function code(text) {
    const node = element('code', 'chart-code', text);
    node.dir = 'ltr';
    return node;
  }

  function paragraph(...parts) {
    const node = element('p');
    node.append(...parts);
    return node;
  }

  function arrow() {
    const node = element('span', 'chart-arrow');
    node.setAttribute('aria-hidden', 'true');
    return node;
  }

  function drawFlow(nodes, activeIndex = -1) {
    const flow = element('ol', 'chart-flow');
    flow.dir = 'rtl';
    flow.setAttribute('aria-label', 'الْمُخَطَّطُ الِانْسِيَابِيُّ');
    nodes.forEach(([type, text], index) => {
      const item = element('li', 'chart-flow-step');
      const shape = element('div', `chart-shape chart-shape--${type}`);
      if (index === activeIndex) {
        shape.setAttribute('aria-current', 'step');
      }
      if (/\p{Script=Arabic}/u.test(text)) {
        shape.append(element('bdi', null, text));
      } else {
        shape.append(code(text));
      }
      if (index > 0) item.append(arrow());
      item.append(shape);
      flow.append(item);
    });
    return flow;
  }

  function board(host, overline, title, variant) {
    const scene = element('section', `chart-scene ${variant}`);
    scene.dir = 'rtl';
    const header = element('header', 'chart-header');
    header.append(element('p', 'chart-kicker', overline), element('h1', null, title));
    scene.append(header);
    host.replaceChildren(scene);
    return scene;
  }

  function panel(title, className = '') {
    const section = element('section', `chart-panel ${className}`);
    section.append(element('h2', 'chart-panel-title', title));
    return section;
  }

  function renderBuild(host, count, fact) {
    const scene = board(host, 'الْمَسَارُ الْمُتَسَلْسِلُ', 'مِنَ النَّصِّ إِلَى الْمُخَطَّطِ', 'chart-build');
    const columns = element('div', 'chart-columns');
    const textPanel = panel('التَّعْلِيمَاتُ', 'chart-text-panel');
    const diagram = panel('الرَّسْمُ', 'chart-diagram');
    const instructions = element('ol', 'chart-instructions');
    speedText.forEach((text, index) => {
      const item = element('li', null, text);
      if (count < speedNodes.length && index === count - 1) item.setAttribute('aria-current', 'step');
      instructions.append(item);
    });
    textPanel.append(instructions);
    diagram.append(drawFlow(speedNodes.slice(0, count), count < speedNodes.length ? count - 1 : -1));
    if (count === 0) diagram.append(element('p', 'chart-empty', 'مَسَارُ حِسَابِ السُّرْعَةِ'));
    if (fact) diagram.append(element('p', 'chart-fact', fact));
    columns.append(textPanel, diagram);
    scene.append(columns);
  }

  function renderSymbols(host) {
    const scene = board(host, 'تَدْوِينٌ · ٣', '٣. الْمُخَطَّطُ الِانْسِيَابِيُّ', 'chart-notebook');
    scene.append(
      element('p', 'chart-notebook-definition', 'هُوَ تَمْثِيلٌ بَيَانِيٌّ لِخُطُوَاتِ الْخَوَارِزْمِيَّةِ بِرُمُوزٍ تَرْبِطُ بَيْنَهَا أَسْهُمٌ. يُسَاعِدُنَا عَلَى تَتَبُّعِ التَّنْفِيذِ وَاكْتِشَافِ الْأَخْطَاءِ.'),
      element('h2', 'chart-notebook-heading', 'رُمُوزُ الْمَسَارِ الْمُتَسَلْسِلِ')
    );
    const table = element('table', 'chart-symbols');
    const head = table.createTHead().insertRow();
    for (const name of ['الشَّكْلُ', 'وَظِيفَتُهُ']) {
      const cell = element('th', null, name);
      cell.scope = 'col';
      head.append(cell);
    }
    const body = table.createTBody();
    for (const [type, shapeName, role] of symbols) {
      const row = body.insertRow();
      const shape = element('th');
      shape.scope = 'row';
      const icon = type === 'arrow' ? arrow() : element('span', `chart-shape chart-shape--${type}`);
      icon.setAttribute('aria-hidden', 'true');
      shape.append(icon, element('span', null, shapeName));
      row.append(shape);
      row.insertCell().textContent = role;
    }
    scene.append(table);
  }

  const speedActions = [
    'نَسْتَعِدُّ لِقِرَاءَةِ الْمَسَافَةِ.',
    'قَرَأْنَا الْمَسَافَةَ.',
    'قَرَأْنَا الزَّمَنَ.',
    'حَسَبْنَا السُّرْعَةَ وَحَفِظْنَاهَا.',
    'أَظْهَرْنَا السُّرْعَةَ عَلَى الشَّاشَةِ.'
  ];
  function speedState(frames, step) {
    const { memory, output } = frames[step];
    return studioState({
      values: memory, before: frames[step - 1]?.memory,
      output: output === null ? [] : [output], lines: 1,
      writing: output !== null, action: speedActions[step]
    });
  }

  function renderTrace(host, step, label) {
    const frames = window.LessonRun.speed(120, 15);
    const scene = board(host, 'تَتَبُّعُ التَّنْفِيذِ', label, 'chart-trace');
    const columns = element('div', 'chart-columns');
    const diagram = panel('الْمُخَطَّطُ', 'chart-diagram');
    diagram.append(drawFlow(speedNodes, step));

    const state = element('div', 'chart-state');
    const trial = panel('مُعْطَيَاتُ الِاخْتِبَارِ', 'chart-trial');
    trial.append(element('p', null, 'الْمَسَافَةُ: ١٢٠ مِتْرًا · الزَّمَنُ: ١٥ ثَانِيَةً'));
    state.append(trial, speedState(frames, step));
    columns.append(diagram, state);
    scene.append(columns);
  }

  function renderExample(host) {
    const scene = board(host, 'تَدْوِينٌ · ٤', '٤. مِثَالٌ مَحْلُولٌ: حِسَابُ السُّرْعَةِ الْمُتَوَسِّطَةِ', 'chart-notebook chart-example');
    const columns = element('div', 'chart-columns');
    const notes = element('div', 'chart-example-notes');
    const diagram = panel('الرَّسْمُ', 'chart-diagram');
    diagram.append(drawFlow(speedNodes));
    const test = element('p', 'chart-test');
    test.append(
      element('strong', null, 'اِخْتِبَارٌ:'),
      ' قَطَعَ الْجِسْمُ ١٢٠ مِتْرًا فِي ١٥ ثَانِيَةً. نَحْسِبُ ',
      code('120 / 15 = 8'),
      ' وَنَحْفَظُ النَّاتِجَ فِي ',
      code('V'),
      '. عِنْدَ تَنْفِيذِ ',
      code('Write(V)'),
      ' يَظْهَرُ الْعَدَدُ ٨، أَيْ إِنَّ السُّرْعَةَ الْمُتَوَسِّطَةَ هِيَ ',
      code('8 m/s'),
      '.'
    );
    notes.append(
      paragraph('أَرْسُمُ الْأَشْكَالَ مِنَ الْأَعْلَى إِلَى الْأَسْفَلِ، وَأَصِلُ كُلَّ شَكْلٍ بِالَّذِي يَلِيهِ بِسَهْمٍ.'),
      paragraph('تَعْنِي ', code('Read(D)'), ' قِرَاءَةَ الْمَسَافَةِ، وَتَعْنِي ', code('Read(T)'), ' قِرَاءَةَ الزَّمَنِ. يَدُلُّ الرَّمْزُ ', code('/'), ' عَلَى الْقِسْمَةِ، وَالسَّهْمُ ', code('←'), ' عَلَى حِفْظِ النَّاتِجِ فِي ', code('V'), '.'),
      test
    );
    columns.append(notes, diagram);
    scene.append(columns);
  }

  window.drawFlow = drawFlow;
  window.speedState = speedState;
  window.chartScenes = [
    ...buildPauses.map(([id, label, fact], count) => ({
      id, label, render: host => renderBuild(host, count, fact)
    })),
    { id: 'chart-symbols', label: 'تَدْوِينُ الرُّمُوزِ', render: renderSymbols },
    ...tracePauses.map(([id, label], step) => ({
      id, label, render: host => renderTrace(host, step, label)
    })),
    { id: 'chart-example', label: 'تَدْوِينُ الْمِثَالِ', render: renderExample }
  ];
})();
