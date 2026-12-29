(() => {
  'use strict';

  const chapters = [
    ['الصُّنْدُوقُ الْأَسْوَدُ', window.openingFrames],
    ['تَحْلِيلُ الْمُشْكِلَةِ', window.analysisScenes],
    ['الْمُخَطَّطُ وَالتَّنْفِيذُ', window.chartScenes],

  ];
  const chapter = document.querySelector('#chapter');
  const frames = [];
  for (const [title, pages] of chapters) {
    const start = frames.length;
    chapter.add(new Option(title, start));
    frames.push(...pages.map(page => ({ ...page, start })));
  }
  chapter.onchange = () => show(Number(chapter.value), false);
  const board = document.querySelector('#board');
  const root = document.querySelector('main');
  const scene = document.querySelector('#scene');
  const notebook = document.querySelector('#definition');
  const machine = Apparatus.mount(document.querySelector('#machine'));
  const retry = document.querySelector('#retry');
  const motionButton = document.querySelector('#motion');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const choices = Array.from({ length: 40 }, (_, i) => i - 9);
  const defaultTrial = 12;
  let trial = defaultTrial;
  let position = 0;
  let player;

  function enableMotion(enabled) {
    window.LessonMotion?.cancel();
    motionButton.disabled = reducedMotion.matches || !window.LessonMotion;
    motionButton.setAttribute('aria-pressed', String(enabled && !motionButton.disabled));
  }

  // Do not even compute the chosen trial until the teacher reveals it.
  function machineState(frame) {
    const input = frame.input ?? trial;
    if (frame.id === 'predict') {
      return { mode: 'predictive', input, phase: 0, output: null };
    }

    const [empty, read, , written] = DoubleExperiment.trace(input);
    switch (frame.id) {
      case 'open':
        return { mode: 'transparent', input, phase: empty.phase, output: null };
      case 'read':
        return { mode: 'executable', input: read.x, phase: read.phase, output: null };
      case 'compute': {
        const stored = DoubleExperiment.withoutWrite(input);
        return { mode: 'executable', input, phase: stored.phase, output: stored.y };
      }
      case 'write':
        return { mode: 'executable', input, phase: written.phase, output: written.display };
      default:
        return { mode: 'opaque', input, phase: written.phase, output: written.display };
    }
  }

  function observationTable() {
    const readings = frames.slice(0, position)
      .filter(frame => frame.input !== undefined)
      .map(frame => DoubleExperiment.trace(frame.input).at(-1));
    if (!readings.length) return null;

    const table = document.createElement('table');
    table.setAttribute('aria-label', 'سِجِلُّ التَّجْرِبَةِ');
    function addRow(label, field) {
      const row = table.insertRow();
      const heading = document.createElement('th');
      heading.scope = 'row';
      heading.textContent = label;
      row.append(heading);
      for (const reading of readings) {
        const cell = row.insertCell();
        cell.dir = 'ltr';
        cell.textContent = reading[field];
      }
      row.lastElementChild.dataset.motion = 'record';
    }
    addRow('الْمُدْخَلُ', 'x');
    addRow('الْمُخْرَجُ', 'display');
    return table;
  }

  function renderExperiment(frame) {
    document.querySelector('#heading').textContent = frame.instruction
      ? 'مِنَ الْقَاعِدَةِ إِلَى التَّعْلِيمَاتِ'
      : 'تَجْرِبَةُ الصُّنْدُوقِ الْأَسْوَدِ';
    retry.hidden = frame.id !== 'reveal';
    machine.update({
      ...machineState(frame),
      trialChoices: choices,
      onTrial(value) { trial = Number(value); window.currentPause.trial = trial; window.dispatchEvent(new Event("pausechange")); }
    });

    const record = document.querySelector('#record');
    record.replaceChildren();
    if (frame.instruction) {
      const line = document.createElement('b');
      line.textContent = frame.instruction;
      record.append(line);
    } else {
      const table = observationTable();
      if (table) record.append(table);
    }
    if (frame.task) {
      const task = document.createElement('p');
      task.className = 'prediction-task';
      task.dataset.motion = 'prediction';
      task.textContent = frame.task;
      record.append(task);
    }
  }

  // Navigation always renders the final state first. Motion is optional.
  function show(index, animate = true) {
    window.LessonMotion?.cancel();
    position = index;
    const frame = frames[index];
    document.querySelector('#mode').textContent = frame.label;
    chapter.value = String(frame.start);
    scene.hidden = Boolean(frame.notebook || frame.render);
    notebook.hidden = !frame.notebook;
    board.hidden = !frame.render;
    board.replaceChildren();
    notebook.querySelector('aside').hidden = frame.id !== 'origin';
    if (frame.render) frame.render(board);
    else if (!frame.notebook) renderExperiment(frame);
    root.scrollTop = 0;
    window.scrollTo(0, 0);
    player?.updateNavigation();
    window.currentPause = {id:frame.id,index,total:frames.length,trial};
    window.dispatchEvent(new Event('pausechange'));

    if (animate && motionButton.getAttribute('aria-pressed') === 'true') {
      if (frame.render && board.animate) {
        board.animate([{ opacity: 0.5 }, { opacity: 1 }], { duration: 160 });
      } else if (frame.motion) {
        LessonMotion.play(frame.notebook ? notebook : scene, frame.motion);
      }
    }
  }

  window.goToPause = id => show(frames.findIndex(f => f.id === id),false); enableMotion(true);
  reducedMotion.addEventListener('change', () => enableMotion(false));
  motionButton.onclick = () => enableMotion(motionButton.getAttribute('aria-pressed') !== 'true');
  retry.onclick = () => {
    show(frames.findIndex(frame => frame.id === 'predict'), false);
    document.querySelector('#machine select')?.focus();
  };

  function reset() {
    trial = defaultTrial;
    show(0, false);
  }

  player = Studio.mount(root, { reset }, {
    mode: 'interactive',
    navigation: {
      getState: () => ({
        current: position + 1,
        total: frames.length,
        canPrevious: position > 0,
        canNext: position < frames.length - 1,
        previousLabel: 'رُجُوعٌ',
        nextLabel: 'التَّالِي'
      }),
      previous() { show(position - 1, false); },
      next() {
        if (position === frames.length - 1) return;
        else show(position + 1);
      }
    },
    labels: {
      reset: 'مِنَ الْبِدَايَةِ',
      fullscreen: 'مِلْءُ الشَّاشَةِ',
      exitFullscreen: 'خُرُوجٌ مِنْ مِلْءِ الشَّاشَةِ',
      controls: 'أَزْرَارُ التَّحَكُّمِ'
    }
  });
  show(0);
})();
