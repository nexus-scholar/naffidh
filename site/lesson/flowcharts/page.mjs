import {viewerMarkup} from '../viewer.mjs';
import {icon} from '../../icons.mjs';
export const page=`
<article class="learn wrap flowcharts">
  <div class="intro">
    <div class="eyebrow"><i></i> تَعَلَّمْ مَعَ نَفِّذْ <span>/</span> الدَّرْسُ الثَّانِي</div>
    <h1>هَلْ تَكْفِي <span>تَجْرِبَةٌ وَاحِدَةٌ؟</span></h1>
    <p>قَدْ يُعْطِيكَ مُخَطَّطٌ خَاطِئٌ نَتِيجَةً صَحِيحَةً. اِخْتَرْ قِيَمًا تَكْشِفُ الْخَطَأَ، وَتَتَبَّعِ الْأَسْهُمَ لِتَعْرِفَ أَيْنَ وَقَعَ.</p>
  </div>
  <div class="workspace">
    <aside class="path">
      <h2>مَسَارُ الدَّرْسِ</h2>
      <select class="mobile-path" aria-label="مسار الدرس"></select>
      <div class="chapters">
        <button data-pause="panel"><b>١</b>اِخْتَبِرِ اللَّوْحَ</button>
        <button data-pause="inspect"><b>٢</b>أَصْلِحِ الْعَرْضَ</button>
        <button data-pause="link"><b>٣</b>تَتَبَّعِ الرَّبْطَ</button>
        <button data-pause="messages"><b>٤</b>اِخْتَرِ الْمَسَارَ</button>
        <button data-pause="repeat"><b>٥</b>اِتْبَعِ السَّهْمَ الرَّاجِعَ</button>
        <a href="#practice"><b>٦</b>جَرِّبْ بِنَفْسِكَ</a>
      </div>
      <a class="shortcut" href="#studio-task">${icon('flow')} تَمْرِينُ النَّجَاحِ <bdi>GradeTest.flow</bdi></a>
    </aside>
    ${viewerMarkup}
  </div>
  <section id="practice">
    <div>
      <div class="eyebrow"><i></i> اِخْتَبِرْ فَهْمَكَ</div>
      <h2 tabindex="-1">هَلْ تَكْفِي الْحَاوِيَةُ؟</h2>
      <p>سَعَةُ الْحَاوِيَةِ ٢٠ لِتْرًا. اِخْتَرْ شَرْطًا يَسْمَحُ بِمَلْئِهَا تَمَامًا دُونَ أَنْ يَفِيضَ الْمَاءُ، ثُمَّ جَرِّبْ أَحْجَامًا مُخْتَلِفَةً.</p>
      <div class="answers" id="conditions"><button class="button" dir="ltr" data-op="&lt;">V &lt; 20</button><button class="button" dir="ltr" data-op="&lt;=">V ≤ 20</button></div>
      <p role="status" id="feedback">أَيُّ حَجْمٍ يَكْشِفُ الْفَرْقَ بَيْنَ الشَّرْطَيْنِ؟</p>
    </div>
    <div class="machine">
      <div class="machineTitle">${icon('flow')} مَسَارُ الْقَرَارِ</div>
      <div id="tank"></div>
      <div class="answers" id="volumes">${[19,20,21].map(v=>`<button class="button" data-volume="${v}"><bdi>${v} L</bdi></button>`).join('')}</div>
    </div>
  </section>
  <section class="continue" id="studio-task">
    <h2>أَصْلِحْ مُخَطَّطَ النَّجَاحِ</h2>
    <p>فِي هَذَا التَّمْرِينِ يَنْجَحُ مَنْ يَبْلُغُ مُعَدَّلُهُ ١٠ أَوْ أَكْثَرَ. شَغِّلِ الْمُخَطَّطَ عِنْدَ ٩٫٥ وَ١٠ وَ١٤. مَتَى تَغِيبُ الرِّسَالَةُ؟ عَدِّلِ الشَّرْطَ وَأَضِفْ رِسَالَةً لِفَرْعِ «لَا»، ثُمَّ أَعِدِ الِاخْتِبَارَ.</p>
    <div class="actions"><a class="button primary" data-studio href="../../studio/#exercise=grade" target="_blank" rel="noopener">${icon('play')} اِفْتَحِ التَّمْرِينَ فِي نَفِّذْ</a>
      <a class="file" download href="GradeTest.flow">${icon('download')} حَمِّلْ <bdi>GradeTest.flow</bdi></a></div>
    <details><summary>تَحَقَّقْ مِنْ حَلِّكَ</summary><p>اِسْتَعْمِلْ <bdi dir="ltr">M &gt;= 10</bdi>. تَظْهَرُ «غَيْرُ نَاجِحٍ» عِنْدَ ٩٫٥، وَ«نَاجِحٌ» عِنْدَ ١٠ وَ١٤. تَظْهَرُ رِسَالَةٌ وَاحِدَةٌ فِي كُلِّ مَرَّةٍ.</p></details>
  </section>
  <a class="button" href="../introduction/">→ الدَّرْسُ الْأَوَّلُ</a>
</article>`;
