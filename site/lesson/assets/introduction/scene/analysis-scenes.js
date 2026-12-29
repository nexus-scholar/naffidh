(() => {
  "use strict";

  const plans = [
    ["أ", "اِحْسِبْ قِيمَةً مُنَاسِبَةً وَاعْرِضْهَا."],
    ["ب", "اِجْمَعِ الْقِيَاسَيْنِ، وَاقْسِمِ الْمَجْمُوعَ عَلَى ٢، ثُمَّ تَوَقَّفْ."],
    ["ج", "اِجْمَعِ الْقِيَاسَيْنِ، وَاقْسِمِ الْمَجْمُوعَ عَلَى ٢، وَاعْرِضِ النَّاتِجَ، ثُمَّ تَوَقَّفْ."],
    ["د", "اِجْمَعِ الْقِيَاسَيْنِ، وَاقْسِمِ الْمَجْمُوعَ عَلَى ٢، ثُمَّ كَرِّرْ عَرْضَ النَّاتِجِ دُونَ تَوَقُّفٍ."]
  ];

  const elements = [
    ["الْمُدْخَلَاتُ", "مَا الْمُعْطَيَاتُ؟",
      ["الْمَسَافَةُ ", "D", " بِالْمِتْرِ، وَالزَّمَنُ ", "T", " بِالثَّانِيَةِ، حَيْثُ ", "T > 0", "."]],
    ["الْمُعَالَجَةُ", "مَاذَا نَفْعَلُ بِهَا؟",
      ["نَقْسِمُ الْمَسَافَةَ عَلَى الزَّمَنِ وَنَحْفَظُ النَّاتِجَ فِي ", "V", "."]],
    ["الْمُخْرَجَاتُ", "مَا النَّتِيجَةُ الْمَطْلُوبَةُ؟",
      ["السُّرْعَةُ الْمُتَوَسِّطَةُ ", "V", " بِالْمِتْرِ فِي الثَّانِيَةِ."]]
  ];

  const arabicNumber = new Intl.NumberFormat("ar-u-nu-arab");

  function add(parent, tag, text, className) {
    const node = parent.ownerDocument.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    parent.append(node);
    return node;
  }

  function scene(host, title, kind) {
    const section = add(host, "section", undefined, `analysis-scene analysis-scene--${kind}`);
    section.dir = "rtl";
    section.lang = "ar";
    add(section, "h2", title);
    return section;
  }

  function planCards(section, entries, className) {
    const list = add(section, "ul", undefined, `analysis-cards ${className}`);
    for (const [letter, text] of entries) {
      const card = add(list, "li");
      add(card, "b", letter, "analysis-plan-letter");
      add(card, "p", text);
    }
  }

  function readingCards(section, times, showResults = false) {
    const list = add(section, "ul", undefined, "analysis-cards analysis-readings");
    for (const time of times) {
      const card = add(list, "li");
      add(card, "p", "الْمَسَافَةُ: ١٢٠ مِتْرًا");
      add(card, "p", `الزَّمَنُ: ${arabicNumber.format(time)} ثَانِيَةً`);
      if (showResults) {
        const speed = window.LessonRun.speed(120, time).at(-1).output;
        const formula = add(card, "bdi", `120 ÷ ${time} = ${speed} m/s`, "analysis-equation");
        formula.dir = "ltr";
      }
    }
  }

  window.analysisScenes = [
    {
      id: "mean-challenge",
      label: "أَيُّ حَلٍّ يُحَقِّقُ الْمَطْلُوبَ؟",
      render(host) {
        const section = scene(host, this.label, "plans");
        add(section, "p", "نُرِيدُ حِسَابَ الْمُتَوَسِّطِ الْحِسَابِيِّ لِقِيَاسَيْنِ وَعَرْضَهُ. نَقْرَأُ ٨ وَ١٢ أَوَّلًا فِي كُلِّ حَلٍّ.");
        planCards(section, plans, "analysis-options");
        add(section, "p", "اُكْتُبْ اخْتِيَارَكَ وَبَرِّرْهُ. صَحِّحْ حَلًّا آخَرَ بِأَقَلِّ تَعْدِيلٍ مُمْكِنٍ.", "analysis-prompt");
      }
    },
    {
      id: "mean-correction",
      label: "مَاذَا يَحْدُثُ عِنْدَ التَّنْفِيذِ؟",
      render(host) {
        const section = scene(host, this.label, "plans");
        const mean = arabicNumber.format(window.LessonRun.mean(8, 12));
        planCards(section, [
          ["أ", "«قِيمَةً مُنَاسِبَةً» تَعْلِيمَةٌ غَامِضَةٌ: كَيْفَ نَحْسِبُهَا؟"],
          ["ب", `يَحْسِبُ ${mean} وَيَتَوَقَّفُ دُونَ عَرْضِهَا. نُضِيفُ الْعَرْضَ قَبْلَ التَّوَقُّفِ.`],
          ["ج", `يَحْسِبُ ${mean} وَيَعْرِضُهَا، ثُمَّ يَتَوَقَّفُ. هَذَا هُوَ الْحَلُّ الْمَطْلُوبُ.`],
          ["د", `يَعْرِضُ ${mean} مِرَارًا دُونَ تَوَقُّفٍ. نَحْذِفُ تَكْرَارَ الْعَرْضِ.`]
        ], "analysis-corrections");

      }
    },
    {
      id: "speed-challenge",
      label: "مِنَ الْقِيَاسِ إِلَى السُّرْعَةِ",
      render(host) {
        const section = scene(host, this.label, "speed");
        add(section, "p", "نُرِيدُ عَرْضَ السُّرْعَةِ الْمُتَوَسِّطَةِ لِجِسْمٍ مُتَحَرِّكٍ.");
        readingCards(section, [15]);
        add(section, "p", "نَقْسِمُ الْمَسَافَةَ عَلَى الزَّمَنِ، وَنَفْتَرِضُ أَنَّ الزَّمَنَ مُوجَبٌ.");
        add(section, "p", "اُحْسُبِ السُّرْعَةَ الْمُتَوَسِّطَةَ وَاُكْتُبْ وَحْدَتَهَا.", "analysis-prompt");
      }
    },
    {
      id: "speed-change-time",
      label: "مَاذَا لَوْ غَيَّرْنَا الزَّمَنَ وَحْدَهُ؟",
      render(host) {
        const section = scene(host, this.label, "speed");
        readingCards(section, [15, 20]);
        add(section, "p", "اُكْتُبْ تَوَقُّعَكَ لِلسُّرْعَةِ عِنْدَ ٢٠ ثَانِيَةً.", "analysis-prompt");
      }
    },
    {
      id: "speed-reveal",
      label: "مَا الَّذِي تَغَيَّرَ؟",
      render(host) {
        const section = scene(host, this.label, "speed");
        readingCards(section, [15, 20], true);
        add(section, "p", "تَغَيَّرَ الزَّمَنُ فَتَغَيَّرَتِ السُّرْعَةُ. بَقِيَتِ الْمَسَافَةُ وَوَحْدَاتُ الْقِيَاسِ وَطَرِيقَةُ الْحِسَابِ ثَابِتَةً.", "analysis-prompt");
        add(section, "p", "نَشْتَرِطُ زَمَنًا مُوجَبًا؛ فَالْقِسْمَةُ عَلَى صِفْرٍ غَيْرُ مُمْكِنَةٍ.");
      }
    },
    {
      id: "analysis-notebook",
      label: "٢. عَنَاصِرُ الْمُشْكِلَةِ",
      render(host) {
        const section = scene(host, this.label, "notebook");
        const example = add(section, "p");
        add(example, "strong", "مِثَالٌ:");
        example.append(" نُرِيدُ حِسَابَ السُّرْعَةِ الْمُتَوَسِّطَةِ لِجِسْمٍ مُتَحَرِّكٍ وَإِظْهَارَهَا.");

        const table = add(section, "table");
        const headings = add(add(table, "thead"), "tr");
        for (const heading of ["الْعُنْصُرُ", "السُّؤَالُ", "الْمِثَالُ"]) {
          add(headings, "th", heading).scope = "col";
        }
        const body = add(table, "tbody");
        for (const [name, question, exampleParts] of elements) {
          const row = add(body, "tr");
          add(row, "th", name).scope = "row";
          add(row, "td", question);
          const cell = add(row, "td");
          for (const [index, part] of exampleParts.entries()) {
            if (index % 2 === 0) cell.append(part);
            else add(cell, "code", part).dir = "ltr";
          }
        }

        const properties = add(section, "p", undefined, "analysis-prompt");
        add(properties, "strong", "خَصَائِصُ الْخَوَارِزْمِيَّةِ السَّلِيمَةِ:");
        properties.append(" خُطُوَاتُهَا وَاضِحَةٌ وَقَابِلَةٌ لِلتَّنْفِيذِ، وَتَنْتَهِي بَعْدَ عَدَدٍ مَحْدُودٍ مِنَ الْخُطُوَاتِ، وَتُوصِلُنَا مِنَ الْمُعْطَيَاتِ إِلَى النَّتِيجَةِ الْمَطْلُوبَةِ.");
      }
    }
  ];
})();
