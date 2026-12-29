import {viewerMarkup} from './viewer.mjs';
import {icon} from '../icons.mjs';
export const lesson=`
<article class="learn wrap">
  <div class="intro">
    <div class="eyebrow"><i></i> تَعَلَّمْ مَعَ نَفِّذْ <span> / </span> الدَّرْسُ الْأَوَّلُ</div>
    <h1>كَيْفَ تَعْمَلُ <span>الْخَوَارِزْمِيَّةُ؟</span></h1>
    <p>اِكْتَشِفْ قَاعِدَةَ الصُّنْدُوقِ، ثُمَّ تَتَبَّعْ رِحْلَةَ الْعَدَدِ مِنَ الْإِدْخَالِ إِلَى الْعَرْضِ.</p>
  </div>
  <div class="workspace">
    <aside class="path">
      <h2>مَسَارُ الدَّرْسِ</h2>
      <select class="mobile-path" aria-label="مسار الدرس"></select><div class="chapters">
        <button data-pause="observe"><b>١</b>اِكْتَشِفِ الْقَاعِدَةَ</button>
        <button data-pause="open"><b>٢</b>اِفْتَحِ الصُّنْدُوقَ</button>
        <button data-pause="mean-challenge"><b>٣</b>حَلِّلِ الْمُشْكِلَةَ</button>
        <button data-pause="chart-start"><b>٤</b>اِبْنِ الْمُخَطَّطَ</button>
        <button data-pause="trace-start"><b>٥</b>تَتَبَّعِ التَّنْفِيذَ</button>
        <a href="#practice"><b>٦</b>جَرِّبْ بِنَفْسِكَ</a>
      </div>
      <a class="shortcut" href="#studio-task">${icon('flow')} تَمْرِينُ السُّرْعَةِ <bdi>Speed.flow</bdi></a>
    </aside>
${viewerMarkup}
  </div>
  <section id="practice">
    <div>
      <div class="eyebrow"><i></i> التَّطْبِيقُ الْفَرْدِيُّ</div>
      <h2 tabindex="-1">مَتَى تَظْهَرُ السُّرْعَةُ؟</h2>
      <p>قَطَعَ دَرَّاجٌ ٩٠ مِتْرًا فِي ١٥ ثَانِيَةً. نَفَّذَ الْحَاسُوبُ تَعْلِيمَةَ الْحِسَابِ وَتَوَقَّفَ قَبْلَ الْعَرْضِ. مَاذَا تَرَى عَلَى شَاشَةِ الْإِخْرَاجِ؟</p>
      <div class="answers"><button class="button" data-answer="number">الْعَدَدُ ٦</button><button class="button" data-answer="empty">الشَّاشَةُ فَارِغَةٌ</button></div>
      <p id="feedback" role="status"></p>
    </div>
    <div class="machine" data-pending="true">
      <div class="machineTitle">${icon('flow')} <bdi>Speed.flow</bdi></div>
      <pre dir="ltr"></pre>
      <div class="registers" aria-live="polite"><div>الذَّاكِرَةُ <output dir="ltr" id="memory"></output></div><div>الْإِخْرَاجُ <output dir="ltr" id="display"></output></div></div>
      <button class="button primary" id="execute">نَفِّذْ تَعْلِيمَةَ الْعَرْضِ</button>
    </div>
  </section>
  <section class="continue" id="studio-task">
    <h2>مَاذَا لَوْ تَضَاعَفَ الزَّمَنُ؟</h2>
    <p>اِفْتَحِ التَّمْرِينَ وَاضْغَطْ «تَنْفِيذ». أَدْخِلْ ٩٠ لِلْمَسَافَةِ ثُمَّ ٣٠ لِلزَّمَنِ. تَوَقَّعِ السُّرْعَةَ وَتَتَبَّعْ تَغَيُّرَ الْقِيَمِ خُطْوَةً خُطْوَةً.</p>
    <div class="actions">
      <a class="button primary" data-studio href="../../studio/#exercise=speed" target="_blank" rel="noopener">${icon('play')} اِفْتَحِ التَّمْرِينَ فِي نَفِّذْ</a>
      <a class="file" download href="Speed.flow">${icon('download')} حَمِّلْ <bdi>Speed.flow</bdi></a>
    </div>
    <details><summary>رَاجِعْ حَلَّكَ</summary><p>السُّرْعَةُ <bdi>90 ÷ 30 = 3 m/s</bdi>. تَضَاعَفَ الزَّمَنُ لِلْمَسَافَةِ نَفْسِهَا فَصَارَتِ السُّرْعَةُ نِصْفَ مَا كَانَتْ عَلَيْهِ.</p></details>
  </section>
<a class="button primary" href="../flowcharts/">الدَّرْسُ الثَّانِي · اِخْتِبَارُ الْمُخَطَّطِ ←</a></article>`;
