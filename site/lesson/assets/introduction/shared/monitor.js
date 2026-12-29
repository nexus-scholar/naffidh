// Offline DOM version of Studio's Monitor (src/components/execution-panels.tsx).
// See monitor.css for the MIT license. Keep teaching annotations outside output.
// Same value conventions as Studio's editors/runner.ts.
function studioValue(value) {
  if (value == null) return '—';
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  return value === '' ? '""' : String(value);
}
window.studioMonitor = function studioMonitor(values, lines = 2, writing = true) {
  const title = 'شَاشَةُ الْإِخْرَاجِ';
  const monitor = document.createElement('section');
  monitor.className = 'studio-monitor ' + (!values.length ? 'blank' : writing ? 'writing' : '');
  monitor.classList.toggle('long-output',values.some(v=>studioValue(v).length>9));
  monitor.style.setProperty('--lines', Math.max(lines,values.length));
  const caption = document.createElement('h2');
  caption.textContent = title;
  const result = document.createElement('output');
  result.setAttribute('aria-label', title);
  result.tabIndex = 0;
  result.dir = 'ltr';
  result.textContent = values.map(studioValue).join('\n');
  // Vowel marks belong to their base letter and occupy no extra column.
  const widths = values.map(v=>studioValue(v).replace(/\p{Mark}/gu,'').length);
  result.style.setProperty('--columns', Math.max(1,...widths));
  if (/\p{Script=Arabic}/u.test(result.textContent)) result.classList.add('arabic-output');
  monitor.append(caption,result);
  return monitor;
};

// Same rack, typed cell and changed-value marker as Studio's Memory component.
window.studioMemory = function studioMemory(values, types = {}, before = {}) {
  const panel = document.createElement('div');
  panel.className = 'studio-memory';
  const heading = document.createElement('h2');
  heading.textContent = 'الذَّاكِرَةُ';
  const rack = document.createElement('div');
  rack.className = 'studio-cells';
  rack.setAttribute('role','list');
  rack.setAttribute('aria-label',heading.textContent);
  rack.style.setProperty('--count', Object.keys(values).length);
  for (const [name,value] of Object.entries(values)) {
    const type = types[name] || 'REAL';
    const changed = Object.hasOwn(before,name) && before[name] !== value;
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.setAttribute('role','listitem');
    cell.classList.toggle('constant',type.startsWith('CONST '));
    const label = document.createElement('div');
    label.className = 'cell-label';
    const id = document.createElement('bdi');
    id.dir = 'ltr';
    id.textContent = name;
    const small = document.createElement('small');
    small.dir = 'ltr';
    small.textContent = type;
    label.append(id,small);
    const content = document.createElement('div');
    content.className = 'cell-value';
    if (changed) {
      const marker = document.createElement('span');
      marker.className = 'change-marker';
      marker.setAttribute('role','img');
      marker.setAttribute('aria-label','تَغَيَّرَتِ الْقِيمَةُ');
      marker.textContent = '★';
      cell.classList.add('changed');
      cell.title = 'تَغَيَّرَتِ الْقِيمَةُ  ⁦'+studioValue(before[name])+' → '+studioValue(value)+'⁩';
      content.append(marker);
    } else cell.title = type;
    const number = document.createElement('bdi');
    number.dir = 'auto';
    number.textContent = studioValue(value);
    number.style.setProperty('--columns', number.textContent.length);
    if (number.textContent.length>6) cell.classList.add('wide-value');
    if (value == null) number.setAttribute('aria-label','بِلَا قِيمَةٍ');
    content.append(number);
    cell.append(label,content);
    rack.append(cell);
  }
  panel.append(heading,rack);
  return panel;
};

window.studioState = function studioState({values,types,before,output,lines,writing,action}) {
  const state = document.createElement('div');
  state.className = 'studio-state';
  if (action) {
    const heading = document.createElement('div');
    heading.className = 'studio-action';
    heading.dir = 'rtl';
    heading.setAttribute('aria-live','polite');
    action.split(String.fromCharCode(96)).forEach((part,i)=>{
      if (i%2) {
        const code = document.createElement('bdi');
        code.dir = 'ltr';
        code.textContent = part;
        heading.append(code);
      } else heading.append(part);
    });
    state.append(heading);
  }
  if (values) state.append(studioMemory(values,types,before));
  if (output) state.append(studioMonitor(output,lines,writing));
  return state;
};
