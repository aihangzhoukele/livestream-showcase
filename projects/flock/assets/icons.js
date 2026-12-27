/* Original orchard illustrations. Every tile is self-contained, including when
   the same symbol appears many times on one board. */
(() => {
  'use strict';
  const names = ['红苹果', '胡萝卜', '蓝花', '麦穗', '草莓', '四叶草', '葡萄', '牛奶', '铃铛', '蜜蜂', '蘑菇', '毛线球'];
  const svg = content => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false" fill="none" stroke-linejoin="round" stroke-linecap="round">' + content + '</svg>';
  const p = (fill, d, stroke = 'none', width = 4) =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
  const line = (stroke, d, width = 4) => p('none', d, stroke, width);
  const oval = (fill, x, y, rx, ry, stroke = 'none', width = 4) =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
  const turn = (angle, content, x = 50, y = 50) =>
    `<g transform="rotate(${angle} ${x} ${y})">${content}</g>`;
  const radial = (n, make) => Array.from({ length: n }, (_, i) => turn(i * 360 / n, make(i))).join('');
  const shape = (edge, fill, d, paint = '', width = 4) => p(fill, d) + paint + line(edge, d, width);
  const leaf = '#275932', wood = '#70381d', white = '#fff';

  const apple =
    line(wood, 'M49 38Q48 20 38 12', 9) +
    line('#c47b38', 'M46 25Q44 19 38 13', 3) +
    shape(leaf, '#85dc3d', 'M50 27Q50 5 81 7Q76 30 50 27Z',
      p('#41b740', 'M50 27Q65 23 81 7Q76 30 50 27Z') +
      line('#d2fa70', 'M57 19Q61 14 69 13', 3), 3.8) +
    shape('#8f2623', '#ff4937', 'M48 34C17 14 0 44 12 70C19 87 29 96 43 91Q50 88 57 91C73 97 85 83 90 66C99 36 77 17 48 34Z',
      p('#d92531', 'M11 66Q17 75 30 79C53 86 82 73 85 34Q99 49 84 79Q71 97 57 91Q50 88 43 91Q22 97 11 66Z') +
      line('#ff7760', 'M18 54Q20 32 38 37', 11) +
      line('#fff9dc', 'M23 48Q25 40 33 40', 6) +
      oval('#ffdfc4', 21, 58, 2.7, 3.2) +
      line('#a62523', 'M38 32Q49 40 57 33', 3.5));

  const carrot =
    shape(leaf, '#89da30', 'M51 39C40 23 47 9 54 10Q61 10 61 25C70 3 83 2 85 10Q87 16 76 27Q95 20 95 30Q95 42 65 47Z',
      p('#46b638', 'M52 37Q68 34 83 26Q95 22 95 30Q95 42 65 47Z') +
      line('#347e2d', 'M60 42L72 24M65 44L82 35', 3.8)) +
    shape('#8c3c17', '#ff9216', 'M11 91C0 81 23 28 43 25C60 23 78 41 75 56C70 73 20 99 11 91Z',
      p('#f36519', 'M11 91C37 77 69 53 64 33Q81 48 72 62Q58 79 25 91Q14 94 11 91Z') +
      line('#ffcf42', 'M20 69Q30 40 44 35', 10) +
      line('#fff5a1', 'M32 49Q37 40 44 38', 5) +
      line('#a94a18', 'M23 44L32 50M17 59L24 63M48 81L43 73M62 71L54 59', 4));

  const flowerEdge = '#22488b';
  const flower =
    shape(flowerEdge, '#45bfff', 'M33 30C24-3 76-3 67 30C96 11 110 60 75 61C103 83 59 111 50 77C41 111-3 83 25 61C-10 60 4 11 33 30Z',
      p('#2885f4', 'M6 41Q10 59 32 55L39 60Q18 68 24 86Q4 76 25 61Q2 60 6 41ZM19 80Q38 91 46 67H55Q65 87 82 77Q77 94 62 90Q54 87 50 77Q40 103 19 80ZM63 52Q84 62 94 40Q100 58 75 61L66 64Z') +
      radial(5, () => p('#287be0', 'M42 44L50 29L58 44Z')) +
      line('#b7f6ff', 'M40 23Q41 13 51 14M15 44Q15 36 23 36M75 34Q83 32 85 40', 5)) +
    shape('#885018', '#ffdf38', 'M69 50A19 19 0 1 1 31 50A19 19 0 1 1 69 50Z',
      p('#ffad15', 'M33 56Q53 67 66 41Q75 65 52 69Q39 70 33 56Z') +
      line('#fff8b2', 'M41 46Q43 40 49 40', 5), 3.5);

  const grainEdge = '#96510e';
  const grain = (d, glint) => shape(grainEdge, '#ffcc20', d, line('#fff8a0', glint, 3.7), 3.6);
  const wheat =
    line(grainEdge, 'M12 91Q43 70 78 25', 10) +
    line('#ffb51c', 'M12 91Q43 70 78 25', 3.5) +
    grain('M62 40Q55 15 88 6Q94 38 62 40Z', 'M68 27Q71 21 80 16') +
    grain('M52 55Q24 40 44 11Q65 25 52 55Z', 'M43 37Q40 31 44 23') +
    grain('M50 57Q68 29 94 46Q80 68 50 57Z', 'M66 49Q73 46 82 48') +
    grain('M33 73Q6 65 20 31Q43 43 33 73Z', 'M22 58Q19 52 22 44') +
    grain('M31 74Q55 55 77 74Q50 94 31 74Z', 'M46 73Q54 70 62 73');

  const berryEdge = '#97213d';
  const strawberry =
    shape(berryEdge, '#ff4f77', 'M50 93C35 93 9 62 9 41C9 21 34 19 50 24C66 19 91 21 91 41C91 62 65 93 50 93Z',
      p('#e41e52', 'M11 53C29 82 72 71 81 26Q109 48 57 91Q50 95 43 91Q20 74 11 53Z') +
      line('#ffadc1', 'M17 47Q14 39 19 34', 5) +
      [[29,46],[50,49],[71,46],[40,65],[60,65],[50,80]].map(([x,y]) =>
        oval('#c71c44', x, y+1, 4.6, 6.1) + oval('#ffed89', x, y-1, 3.1, 4.3)).join('')) +
    shape(leaf, '#7adc39', 'M44 20Q41 11 49 6Q57 4 56 19Q71 11 83 19Q77 27 65 28Q71 32 74 40Q60 41 51 32Q46 41 35 41Q34 34 38 28Q26 31 17 21Q29 14 44 20Z',
      line('#c3fc65', 'M30 22L42 23M57 24L69 20', 3), 3.6);

  const clover =
    line(leaf, 'M52 48Q45 83 24 91', 10) + line('#7dd939', 'M52 48Q45 83 24 91', 3.5) +
    turn(35, radial(4, i => shape('#18633b', ['#72e343','#39ce68','#44ce49','#8be940'][i],
      'M50 51C43 45 17 26 29 13Q37 5 50 15Q63 5 71 13C83 26 57 45 50 51Z',
      p('#20b95c', 'M50 51Q54 35 65 27Q73 20 71 13C83 26 57 45 50 51Z') +
      line('#e3ffa4', 'M34 24Q32 17 40 18', 4) +
      line('#26964b', 'M50 49V33', 3), 3.5))) +
    oval('#e2fa64', 50, 50, 6, 6, leaf, 3);

  const grape = (x,y,color) => oval('#562d78', x,y,15.8,16) + oval(color,x,y,12.2,12.4) +
    p('#732cc3', `M${x-11} ${y+5}q15 4 22-10q4 16-11 17q-8 0-11-7`) +
    oval('#f6d9ff',x-4.7,y-5.5,3.4,2.8);
  const grapes =
    line(wood, 'M48 36Q51 17 68 10', 9) + line('#c78435', 'M51 25Q56 15 68 10', 3) +
    shape(leaf, '#7eda3c', 'M49 29Q27 33 17 8Q44 3 49 29Z', line('#4aaf30', 'M31 17L46 26', 3)) +
    grape(50,79,'#a554eb') + grape(36,59,'#bd76ff') + grape(64,59,'#a859ff') +
    grape(24,37,'#ac64fa') + grape(76,37,'#a653ef') + grape(50,38,'#be77ff');

  const milkEdge = '#30537c';
  const milk = turn(10,
    shape(milkEdge, '#fffef4', 'M33 18H67V30C67 38 81 41 81 54V81Q81 93 69 93H31Q19 93 19 81V54C19 41 33 38 33 30Z',
      p('#c9e8f9', 'M33 18H67V30C67 38 81 41 81 54V81Q81 93 69 93H31Q22 93 20 83H59Q70 83 70 73V54Q70 46 58 38L54 29H33Z') +
      line('#90cff4', 'M41 31Q41 35 36 39', 4) +
      shape('#2164b1', '#4fcaff', 'M20 50Q50 44 80 50V75Q50 81 20 75Z',
        p('#2388e7', 'M20 70Q57 76 80 54V75Q50 81 20 75Z'), 3) +
      p(white, 'M50 50C46 55 39 61 39 66C39 78 61 78 61 66C61 61 54 55 50 50Z')) +
    shape(milkEdge, '#238ee8', 'M32 7H68Q74 7 74 13V17Q74 23 68 23H32Q26 23 26 17V13Q26 7 32 7Z',
      line('#95eeff', 'M34 13H54', 4) + line('#1362b5', 'M64 13V20',3)), 50, 68);

  const gold = '#894116';
  const bell = turn(-16,
    oval('#ffb123',50,15,10,10,gold) + oval('#fffbcd',50,15,3.6,3.6) +
    oval('#ff7a16',50,78,14,14,gold) +
    shape(gold, '#ffcd26', 'M14 65C30 53 11 21 50 21C89 21 70 53 86 65V74H14Z',
      p('#ff9715', 'M32 67Q64 63 66 25C82 32 71 54 86 65L80 74H35Z') +
      line('#fffab1', 'M32 52Q33 36 44 34', 7)) +
    shape(gold, '#ffdd35', 'M17 62H83C95 62 95 78 83 78H17C5 78 5 62 17 62Z',
      p('#ffad16','M10 69Q68 76 87 63Q96 74 83 78H17Q10 78 10 69Z') + line('#ffffbe', 'M19 68H34', 4)), 49, 64);

  const beeEdge = '#532f2d';
  const bee = turn(-14,
    shape('#27678e', '#8ee8ff', 'M46 40C21 17 46 0 57 15Q61 21 59 31Q77 5 86 21C94 36 77 45 61 47Z',
      line(white,'M45 25Q44 18 50 19M74 26L78 24',4)) +
    p(beeEdge,'M77 49L96 63L76 67Z') +
    line(beeEdge, 'M25 43Q24 29 16 28M35 39Q37 29 32 24', 4) +
    oval(beeEdge,16,28,4,4) + oval(beeEdge,32,24,4,4) +
    shape(beeEdge, '#ffda27', 'M10 59C10 42 27 33 49 33C78 33 87 46 87 59C87 79 62 86 45 86C25 86 10 76 10 59Z',
      p('#ffab18','M10 59C23 81 72 78 85 49C96 82 59 86 45 86C25 86 10 76 10 59Z') +
      p(beeEdge,'M42 33H55Q70 58 55 85L42 86Q57 57 42 33ZM66 35Q78 39 82 46Q88 62 81 74L66 82Q80 60 66 35Z') +
      oval(beeEdge,29,55,4.7,6) + oval(white,28,53,1.7,2) + oval('#ff8157',34,67,6,3.8) +
      line(beeEdge,'M14 64Q18 69 23 65',3)));

  const mushroom =
    shape(wood, '#fff2c2','M30 49H70Q68 59 74 73C84 99 16 99 26 73Q32 59 30 49Z',
      p('#f9bd6b','M30 49H70Q68 59 74 73Q78 85 62 88Q70 82 58 64H29Z') + line('#fffdf2','M37 71L36 77',5)) +
    shape('#7b2925','#ff4b30','M7 46C9 29 26 8 50 8C74 8 91 29 93 46C97 66 61 57 50 57C39 57 3 66 7 46Z',
      p('#dc2930','M7 46Q14 55 44 48Q78 43 78 20Q92 32 93 46C97 66 61 57 50 57C39 57 3 66 7 46Z') +
      turn(28,oval('#fffae0',24,37,7.5,10.5),24,37) +
      oval('#fffbe5',49,25,11,9.5) + turn(-28,oval('#fff4d5',75,38,8,10),75,38));

  const yarnEdge = '#8a2150';
  const yarn =
    line(yarnEdge,'M40 71C73 104 91 88 92 78', 9) + line('#ff83ac','M40 71C73 104 91 88 92 78', 2.7) +
    line('#5a4056','M60 36L81 13',9) + line('#f7c078','M60 36L81 13',3.5) +
    oval('#4de2da',82,13,8,8,'#235262',3.5) +
    shape(yarnEdge,'#ff78ae','M84 55A38 38 0 1 1 8 55A38 38 0 1 1 84 55Z',
      p('#de3e84','M8 56C22 92 75 74 78 35Q93 63 69 85Q46 103 22 84Q10 74 8 56Z') +
      line('#b12664','M13 37Q63 33 68 85M23 26Q62 23 79 61M42 17Q75 21 84 51M9 53Q20 44 34 40M13 70Q27 51 47 47M22 84Q35 57 57 57M34 91Q44 69 63 68M48 93Q54 81 66 78',3.8) +
      line('#ffc0d3','M25 31Q30 30 36 32M17 58Q26 49 35 48M24 72Q32 62 38 60',4));

  const cocoa = '#633929';
  const ear = shape(cocoa,'#fff7df','M23 32C12 28 1 36 3 48C5 65 22 62 29 48Z',
    p('#ff988b','M20 37Q5 37 8 50Q11 56 20 53Z'),3.6);
  const eye = oval('#442520',35,59,4.3,5.8) + oval(white,33.9,57.1,1.6,1.8);
  const mirror = content => '<g transform="translate(100 0) scale(-1 1)">' + content + '</g>';
  const mascot = svg(
    ear + mirror(ear) +
    shape(cocoa, '#fffdf2', 'M20 42Q11 27 29 23Q32 9 51 16Q65 8 73 25Q91 26 81 43Q90 52 83 65Q88 80 74 83Q67 95 50 90Q34 96 26 84Q11 83 17 65Q10 52 20 42Z',
      p('#f8daad', 'M17 65Q21 74 28 70Q31 84 50 81Q68 84 75 70Q81 72 83 65Q88 80 74 83Q67 95 50 90Q34 96 26 84Q9 83 15 65Z'),3.8) +
    shape(cocoa, '#ffdeb0', 'M32 40Q38 32 50 36Q66 32 73 46C87 68 69 82 50 82C26 82 13 57 32 40Z',
      p('#ffbf8c', 'M24 54Q27 38 40 36L68 38L76 54Q72 47 64 49Q56 56 47 51Q34 54 31 47Z'),3.2) +
    p('#fffdf2', 'M28 33L68 30L77 36Q75 48 63 44Q54 52 45 45Q34 51 28 41Q23 41 28 33Z') +
    line(cocoa, 'M22 39Q24 42 28 41Q34 51 45 45Q54 52 63 44Q75 48 77 36',3.3) +
    line('#f3cd99', 'M40 31C40 22 56 20 56 30Q56 36 49 34', 3) +
    oval('#ff958d',31,68,6.5,3.7) + oval('#ff958d',69,68,6.5,3.7) +
    eye + mirror(eye) +
    p('#512c22', 'M46 61Q50 59 54 61Q55 64 50 66Q45 64 46 61Z') +
    shape('#512c22','#ff7262','M42 67Q50 70 58 67Q56 76 50 76Q44 76 42 67Z','',2.5) +
    shape(leaf,'#82db4b','M65 24Q61 8 50 6Q47 20 65 24Z', '', 3) +
    shape(leaf,'#8fe451','M65 24Q65 7 84 6Q84 25 65 24Z',p('#45bc4c','M65 24L84 6Q82 22 65 24Z'),3) +
    shape(gold,'#ffdc3a','M66 21Q69 11 76 19Q86 17 82 27Q88 35 78 36Q73 45 68 36Q58 36 62 28Q57 21 66 21Z',
      oval('#f18519',72,28,4.1,4.1), 2.5)
  );

  const symbols = [apple, carrot, flower, wheat, strawberry, clover, grapes, milk, bell, bee, mushroom, yarn].map(svg);
  window.FlockArt = { names, icon: kind => symbols[kind], sheep: () => mascot };
})();
