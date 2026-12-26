import type { Expression, Program } from '../core/model.ts';

export interface Example {
  id: string;
  category: 'geometry' | 'daily';
  title: string;
  prompt: string;
  program: Program;
  labels: readonly string[];
  inputs: readonly number[];
  expected: number;
  unit: string;
  inputUnit?: string;
  partOfWhole?: boolean;
}

const name = (value: string) => ({ kind: 'name' as const, name: value });
const integer = (value: number) => ({ kind: 'integer' as const, value });
const binary = (op: '+' | '-' | '*', left: Expression, right: Expression) =>
  ({ kind: 'binary' as const, op, left, right });

function example(
  id: string, category: Example['category'], title: string, prompt: string,
  labels: readonly string[], inputs: readonly number[], expression: Expression,
  expected: number, unit: string, rules: Pick<Example, 'inputUnit' | 'partOfWhole'> = {},
): Example {
  return { id, category, title, prompt, labels, inputs, expected, unit,
    inputUnit: category === 'geometry' ? 'سْم' : undefined, ...rules,
    program: {
      name: id.toUpperCase().replaceAll('-', '_'),
      variables: [
        { name: 'A', type: 'INTEGER' },
        ...(inputs.length === 2 ? [{ name: 'B', type: 'INTEGER' as const }] : []),
        { name: 'Y', type: 'INTEGER' },
      ],
      body: [
        { id: `${id}-read-a`, kind: 'read', target: 'A' },
        ...(inputs.length === 2 ? [{ id: `${id}-read-b`, kind: 'read' as const, target: 'B' }] : []),
        { id: `${id}-assign-y`, kind: 'assign', target: 'Y', expression },
        { id: `${id}-write-y`, kind: 'write', expression: name('Y') },
      ],
    },
  };
}

export const library: readonly Example[] = [
  example('rectangle-perimeter', 'geometry', 'مُحِيطُ مُسْتَطِيلٍ',
    'اِحْسُبْ مُحِيطَ مُسْتَطِيلٍ عِنْدَ مَعْرِفَةِ طُولِهِ وَعَرْضِهِ.',
    ['الطُّولُ', 'الْعَرْضُ'], [8, 3],
    binary('*', binary('+', name('A'), name('B')), integer(2)),
    22, 'سَنْتِيمِتْرًا'),
  example('triangle-perimeter', 'geometry', 'مُحِيطُ مُثَلَّثٍ مُتَسَاوِي الْأَضْلَاعِ',
    'اِحْسُبْ مُحِيطَ مُثَلَّثٍ أَضْلَاعُهُ الثَّلَاثَةُ مُتَسَاوِيَةٌ.',
    ['طُولُ الضِّلْعِ'], [5],
    binary('*', name('A'), integer(3)),
    15, 'سَنْتِيمِتْرًا'),
  example('square-area', 'geometry', 'مِسَاحَةُ مُرَبَّعٍ',
    'اِحْسُبْ مِسَاحَةَ مُرَبَّعٍ مِنْ طُولِ ضِلْعِهِ.',
    ['طُولُ الضِّلْعِ'], [6],
    binary('*', name('A'), name('A')),
    36, 'سَنْتِيمِتْرًا مُرَبَّعًا'),
  example('rectangle-area', 'geometry', 'مِسَاحَةُ مُسْتَطِيلٍ',
    'اِحْسُبْ مِسَاحَةَ مُسْتَطِيلٍ مِنْ طُولِهِ وَعَرْضِهِ.',
    ['الطُّولُ', 'الْعَرْضُ'], [9, 4],
    binary('*', name('A'), name('B')),
    36, 'سَنْتِيمِتْرًا مُرَبَّعًا'),
  example('square-perimeter', 'geometry', 'مُحِيطُ مُرَبَّعٍ',
    'اِحْسُبْ مُحِيطَ مُرَبَّعٍ مِنْ طُولِ ضِلْعِهِ.',
    ['طُولُ الضِّلْعِ'], [7],
    binary('*', name('A'), integer(4)),
    28, 'سَنْتِيمِتْرًا'),
  example('remaining-length', 'geometry', 'الطُّولُ الْمُتَبَقِّي',
    'اِحْسُبْ طُولَ الْجُزْءِ الْمُتَبَقِّي بَعْدَ قَطْعِ جُزْءٍ مِنْ حَبْلٍ.',
    ['طُولُ الْحَبْلِ', 'طُولُ الْجُزْءِ الْمَقْطُوعِ'], [15, 6],
    binary('-', name('A'), name('B')),
    9, 'مِتْرًا', {inputUnit:'م',partOfWhole:true}),
  example('shopping-cost', 'daily', 'ثَمَنُ الْمُشْتَرَيَاتِ',
    'اِحْسُبْ ثَمَنَ مُشْتَرَيَاتٍ مُتَطَابِقَةٍ فِي السِّعْرِ.',
    ['عَدَدُ الْقِطَعِ', 'ثَمَنُ الْقِطْعَةِ'], [4, 3],
    binary('*', name('A'), name('B')),
    12, 'دِينَارًا'),
  example('book-pages-left', 'daily', 'صَفَحَاتُ الْكِتَابِ الْمُتَبَقِّيَةُ',
    'اِحْسُبْ عَدَدَ صَفَحَاتِ الْكِتَابِ الَّتِي لَمْ تُقْرَأْ بَعْدُ.',
    ['صَفَحَاتُ الْكِتَابِ', 'الصَّفَحَاتُ الْمَقْرُوءَةُ'], [120, 35],
    binary('-', name('A'), name('B')),
    85, 'صَفْحَةً', {partOfWhole:true}),
  example('combined-time', 'daily', 'مُدَّةُ النَّشَاطَيْنِ',
    'اِحْسُبْ مُدَّةَ نَشَاطَيْنِ مُتَتَالِيَيْنِ.',
    ['مُدَّةُ النَّشَاطِ الْأَوَّلِ', 'مُدَّةُ النَّشَاطِ الثَّانِي'], [25, 40],
    binary('+', name('A'), name('B')),
    65, 'دَقِيقَةً'),
  example('daily-steps', 'daily', 'خُطُوَاتُ الْمَشْيِ',
    'اِحْسُبْ مَجْمُوعَ الْخُطُوَاتِ فِي فَتْرَتَيْ مَشْيٍ.',
    ['خُطُوَاتُ الْفَتْرَةِ الْأُولَى', 'خُطُوَاتُ الْفَتْرَةِ الثَّانِيَةِ'], [1200, 800],
    binary('+', name('A'), name('B')),
    2000, 'خُطْوَةً'),
  example('boxes-items', 'daily', 'عَدَدُ الْكُتُبِ فِي الصَّنَادِيقِ',
    'اِحْسُبْ عَدَدَ الْكُتُبِ فِي صَنَادِيقَ مُتَسَاوِيَةِ الْمُحْتَوَى.',
    ['عَدَدُ الصَّنَادِيقِ', 'كُتُبُ الصُّنْدُوقِ'], [5, 8],
    binary('*', name('A'), name('B')),
    40, 'كِتَابًا'),
  example('saving-target-left', 'daily', 'الْمَبْلَغُ الْمُتَبَقِّي لِلِادِّخَارِ',
    'اِحْسُبْ الْمَبْلَغَ اللَّازِمَ لِبُلُوغِ هَدَفِ الِادِّخَارِ.',
    ['هَدَفُ الِادِّخَارِ', 'الْمَبْلَغُ الْمُدَّخَرُ'], [100, 65],
    binary('-', name('A'), name('B')),
    35, 'دِينَارًا', {partOfWhole:true}),
];
