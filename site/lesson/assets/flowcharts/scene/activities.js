(() => {
  'use strict';
  const { panel, decision, loop } = PanelDiagram;
  const yesNo = value => value ? 'نَعَمْ' : 'لَا';
  function compareWrites(a,b,wrong) {
    const {memory:{S,P},output} = runPanel(a,b,false);
    const pair = document.createElement('div');
    pair.className = 'compare-writes';
    pair.append(studioMemory({S,P}),
      studioState({action:'قَبْلَ التَّصْحِيحِ',output:wrong==='S' ? [S,S] : [P,P]}),
      studioState({action:'بَعْدَ التَّصْحِيحِ',output}));
    return pair;
  }
  const trace = PanelRun.returningArrow();

  function table(headings, rows) {
    const grid = document.createElement('table');
    for (const [index, fields] of [headings, ...rows].entries()) {
      const line = grid.insertRow();
      for (const field of fields) {
        const cell = document.createElement(index ? 'td' : 'th');
        cell.dir = 'auto';
        cell.textContent = field;
        if (/^[\d—]/.test(field)) cell.dir = 'ltr';
        line.append(cell);
      }
    }
    return grid;
  }

  // Only mount the current pause. A return to the question removes the key.
  function page(mode, title, diagram, notes) {
    return {
      mode, title,
      render(host) {
        if (diagram) host.append(diagram());
        const text = document.createElement('div');
        text.className = 'notes';
        for (const entry of notes) {
          if (typeof entry === 'function') {
            text.append(entry());
            continue;
          }
          const paragraph = document.createElement('p');
          // Backticks isolate formulas and identifiers from Arabic prose.
          entry.split('`').forEach((part, i) => {
            if (i % 2 === 0) paragraph.append(part);
            else {
              const code = document.createElement('bdi');
              code.dir = 'ltr';
              code.textContent = part;
              paragraph.append(code);
            }
          });
          text.append(paragraph);
        }
        host.append(text);
      }
    };
  }

  function panelStep(step, active, title) {
    const { memory, output: screen } = runPanel(3, 5, false, step);
    return page('أَتَتَبَّعُ', title, () => panel({ active }), [
      'الْبُعْدَانِ: `A = 3 cm` وَ`B = 5 cm`.',
      () => studioState({
        values:{S:memory.S,P:memory.P},
        before:active === '0:4' ? {P:null} : {},
        output:screen,
        action:active === '0:4' ? 'خَزَّنَّا الْمُحِيطَ. لَمْ نَعْرِضْ شَيْئًا بَعْدُ.' :
          step === 4 ? 'اِنْتَقَلْنَا دُونَ تَغْيِيرِ الْقِيَمِ.' :
          step === 5 ? 'عَرَضْنَا الْمِسَاحَةَ فِي السَّطْرِ الْأَوَّلِ.' : 'عَرَضْنَا الْمُحِيطَ فِي السَّطْرِ الثَّانِي.'
      })
    ]);
  }

  const connector = [
    page('أُوَاصِلُ', 'تَتِمَّةُ الْمُخَطَّطِ',
      () => panel({ secondColumn: false }), [
        'حَسَبْنَا الْمِسَاحَةَ وَالْمُحِيطَ. بَقِيَ عَلَيْنَا عَرْضُهُمَا.',
        'لَا تَتَّسِعُ الصَّفْحَةُ لِإِكْمَالِ الرَّسْمِ تَحْتَ الْحِسَابِ.'
      ]),
    page('أُقَارِنُ', 'عَلَامَتَا الرَّبْطِ', () => panel({ link: '2' }), [
      'نَسْتَطِيعُ رَسْمَ سَهْمٍ طَوِيلٍ، أَوْ تَرْكَ الْعَمُودَيْنِ مُنْفَصِلَيْنِ، أَوْ وَضْعَ عَلَامَتَيْ رَبْطٍ.',
      'صَحِّحْ رَقْمَ إِحْدَى عَلَامَتَيِ الرَّبْطِ.'
    ]),
    page('أُدَوِّنُ', '١. نَتِيجَتَانِ لِمُعْطَيَيْنِ', panel, [
      '`A` وَ`B` بُعْدَانِ مُوجَبَانِ بِالسَّنْتِيمِتْرِ. الْمِسَاحَةُ `S` بِالسَّنْتِيمِتْرِ الْمُرَبَّعِ، وَالْمُحِيطُ `P` بِالسَّنْتِيمِتْرِ.',
      'سَهْمُ السَّيْرِ يَصِلُ بَيْنَ شَكْلَيْنِ. سَهْمُ الْإِسْنَادِ `←` يُبَيِّنُ أَيْنَ نَحْفَظُ النَّتِيجَةَ.',
      'دَائِرَتَا الرَّبْطِ تَحْمِلَانِ الْعَلَامَةَ نَفْسَهَا. أُوَاصِلُ مِنَ الثَّانِيَةِ دُونَ تَغْيِيرِ الْقِيَمِ.'
    ]),
    panelStep(4, '0:4', 'بَعْدَ الْحِسَابَيْنِ'),
    panelStep(4, '1:0', 'عِنْدَ دَائِرَةِ الرَّبْطِ الثَّانِيَةِ'),
    panelStep(5, '1:1', 'بَعْدَ الْعَرْضِ الْأَوَّلِ'),
    panelStep(6, '1:2', 'بَعْدَ الْعَرْضِ الثَّانِي')
  ];

  function gradeTable(values) {
    return table(['M', 'M > 10', 'M ≥ 10'], values.map(value => [
      value, yesNo(PanelRun.decision(value, '>', 10)), yesNo(PanelRun.decision(value, '>=', 10))
    ]));
  }

  const choices = [
    page('أَتَوَقَّعُ', 'مَسَارُ الرِّسَالَتَيْنِ', PanelDiagram.sequential, [
      'فِي هَذَا التَّمْرِينِ يَنْجَحُ مَنْ بَلَغَ مُعَدَّلُهُ ١٠ مِنْ ٢٠ أَوْ تَجَاوَزَهَا.',
      'نُرِيدُ رِسَالَةً وَاحِدَةً. أَدْخَلْنَا `M = 14`.'
    ]),
    page('أُفَسِّرُ', 'رِسَالَتَانِ لِمُعَدَّلٍ وَاحِدٍ', PanelDiagram.sequential, [
      'الشَّاشَةُ: نَاجِحٌ، ثُمَّ غَيْرُ نَاجِحٍ.'
    ]),
    page('أُقَارِنُ', 'مُقَارَنَةُ شَرْطَيْنِ', null, [
      'فِي هَذَا التَّمْرِينِ، يَنْجَحُ مَنْ يَحْصُلُ عَلَى ١٠ مِنْ ٢٠ أَوْ أَكْثَرَ.',
      'اِخْتَرْ مُعَدَّلًا يُمَيِّزُ بَيْنَ الْمُقَارَنَتَيْنِ.',
      () => gradeTable([9.5, 14])
    ]),
    page('أَتَحَقَّقُ', 'عِنْدَ حَدِّ النَّجَاحِ', null, [
      () => gradeTable([9.5, 10, 14]),
      'الْعَلَامَةُ `≥` تَعْنِي «أَكْبَرُ مِنْ أَوْ يُسَاوِي».'
    ]),
    page('أُدَوِّنُ', '٢. الْقَرَارُ', decision, [
      'نَكْتُبُ فِي الْمُعَيَّنِ سُؤَالًا لَهُ جَوَابَانِ: نَعَمْ أَوْ لَا. نَسْلُكُ فِي كُلِّ مَرَّةٍ طَرِيقًا وَاحِدًا حَسَبَ الْجَوَابِ.',
      'نَقْرَأُ الْمُعَدَّلَ `M`. هَلْ بَلَغَ ١٠ أَوْ تَجَاوَزَهَا؟'
    ]),
    ...[9.5, 10].map((value, i) => {
      const active = PanelRun.decision(value, '>=', 10);
      return page('أَتَتَبَّعُ', 'مَسَارٌ وَاحِدٌ لِكُلِّ تَنْفِيذٍ', () => decision({ active }), [
        () => studioState({
          action:'جَوَابُ السُّؤَالِ '+yesNo(active)+'، فَنَعْرِضُ رِسَالَةً وَاحِدَةً.',
          values:{M:value}, output:[active ? 'نَاجِحٌ' : 'غَيْرُ نَاجِحٍ'],lines:1
        })
      ]);
    })
  ];

  const loopTrace = [
    page('أَبْحَثُ', 'قِيَاسٌ كُلَّ ثَانِيَتَيْنِ', null, [
      'يَسْجُلُ جِهَازٌ قِيَاسًا كُلَّ ثَانِيَتَيْنِ، وَأَوَّلُ قِيَاسٍ عِنْدَ الثَّانِيَةِ ٢. نَعْرِضُ أَوْقَاتَ الْقِيَاسِ قَبْلَ نِهَايَةِ التَّجْرِبَةِ فَقَطْ.',
      'لِعَشْرِ ثَوَانٍ: `Write(2) → Write(4) → Write(6) → Write(8)`.'
    ]),
    page('أَتَوَقَّعُ', 'مَسَارُ الْقِيَاسِ الْمُتَكَرِّرِ', () => loop('check'), [
      'تَدُومُ التَّجْرِبَةُ ٦ ثَوَانٍ. يُمَثِّلُ `N` وَقْتَ الْقِيَاسِ بِالثَّوَانِي. نَبْدَأُ عِنْدَ ٢.',
      'إِذَا كَانَ الْجَوَابُ نَعَمْ، نَعْرِضُ الْعَدَدَ وَنَزِيدُهُ بِمِقْدَارِ ٢، ثُمَّ نَعُودُ إِلَى السُّؤَالِ.'
    ]),
    ...[3, 6, 7].map((end, i) => page('أُدَوِّنُ', '٣. تَتَبُّعُ سَهْمٍ رَاجِعٍ',
      () => loop(i === 2 ? 'end' : 'increase'), [
        () => table(['عِنْدَ الِاخْتِبَارِ','الْجَوَابُ','الْعَدَدُ الْمَطْبُوعُ'],
          [1,4,7].slice(0,i+1).map(test => {
            const n = trace[test].memory.N;
            return [n,yesNo(n<6),n<6 ? n : '—'];
          })),
        () => studioState({
          values:trace[end].memory,before:trace[end-1].memory,
          output:trace[end].output,writing:false,
          action:i===2 ? 'تَوَقَّفْنَا دُونَ عَرْضٍ جَدِيدٍ.' : 'زِدْنَا الْعَدَدَ بَعْدَ عَرْضِهِ.'
        })
      ]))
  ];

  window.panelActivities=[connector,choices,loopTrace].map(pages=>({pages}));
})();