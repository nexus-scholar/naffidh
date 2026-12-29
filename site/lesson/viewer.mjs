import {icon} from '../icons.mjs';
export const viewerMarkup=`    <div class="viewer">
      <div class="scene-head"><strong id="phase"></strong><span id="position"></span>
        <button id="motion" aria-pressed="true">الْحَرَكَةُ</button>
        <button id="restart" aria-label="أعد الدرس" title="أعد الدرس">${icon('reset')}</button>
        <button id="expand" aria-label="ملء الشاشة" title="ملء الشاشة"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 10V4h6m4 0h6v6M4 14v6h6m4 0h6v-6"/></svg></button>
      </div>
      <progress aria-label="موضعك في الدرس"></progress>
      <iframe title="تَجْرِبَةٌ تَفَاعُلِيَّةٌ لِتَتَبُّعِ الْخَوَارِزْمِيَّةِ" allowfullscreen src="scene/"></iframe>
      <div class="coach" aria-live="polite">
        <strong>فَكِّرْ قَلِيلًا</strong>
        <p id="cue"></p>
        <form id="guess" hidden><label><span>تَوَقُّعُكَ</span> <input type="text" inputmode="decimal" maxlength="8" required dir="ltr"></label>
        <button class="button">تَحَقَّقْ</button><p role="status"></p></form>
      </div>
      <div class="stepbar">
        <button id="back">${icon('arrow')} السَّابِقُ</button>
        <button id="next" class="button primary"><span>التَّالِي</span> ${icon('arrow')}</button>
      </div>
    </div>
`;
