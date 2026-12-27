/* Locally drawn lettering, hardware, and game controls. */
(() => {
  const svg = (v, body) => '<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="'+v+'" fill="none" stroke-linecap="round" stroke-linejoin="round">'+body+'</svg>';
  const cocoa = '#643414';
  // Round brush glyphs in an original, slightly bouncing wordmark.
  const baa = 'M8 20L8 49M9 20H22V47H10M35 8L39 15M55 7L51 15M31 22H59M32 35H58M29 48H62M45 23V60';
  const pasture = 'M9 15L5 29M9 22H28M19 9V59M5 45L28 37M43 8Q40 23 31 31M40 20H60M55 22Q51 47 31 59M36 32Q45 51 61 58';
  const yard = 'M6 25H23M15 10V47M5 52L23 44M30 13H55L30 30H60L57 51Q56 61 46 58M40 31Q36 42 27 47M51 31Q44 50 30 58';
  const letters = (width,color,dy=0) => '<g stroke-width="'+width+'" transform="translate(0 '+dy+')">'+[baa,baa,pasture,yard].map((d,i)=>'<path transform="translate('+(i*72+13)+' '+[17,10,13,16][i]+') rotate('+[-8,2,-4,5][i]+' 34 34)" stroke="'+(color || (i<2?'#fffdef':'#ffdf55'))+'" d="'+d+'"/>').join('')+'</g>';
  const sprig = '<path fill="#8ac737" stroke="#43621b" stroke-width="3" d="M33 40C27 14 11 17 3 18Q6 36 33 40Z"/><path fill="#b9df41" stroke="#43621b" stroke-width="3" d="M32 39C29 19 36 7 57 3Q58 30 32 39Z"/><path d="M16 26Q30 31 33 42L46 18" stroke="#5e8c22" stroke-width="3"/>';
  const logo=svg('0 0 315 102', letters(28,'#fffbe2',3)+letters(23,'#713813',5)+letters(21,'#713813')+letters(10,'#e38c27',1.4)+letters(9.2)+
    '<g transform="translate(133 2) scale(.59) rotate(-10 16 14)">'+sprig+'</g><path stroke="#fff" stroke-width="3" d="M172 37h10M246 41h9"/>');
  const daisy = (x,y,scale,rot)=>'<g transform="translate('+x+' '+y+') rotate('+rot+') scale('+scale+')"><path fill="#fffbea" stroke="#af7326" stroke-width="2.1" d="M-6-8C-12-26 12-26 6-8C24-20 28 4 10 3C27 17 5 26 0 10C-7 27-26 13-10 3C-29 3-19-20-6-8Z"/><circle r="7" fill="#ffbf25" stroke="#d58116" stroke-width="2.3"/><circle cx="-2" cy="-2" r="2" fill="#fff895"/></g>';
  const flowers=svg('0 0 102 80','<g transform="translate(0 15) rotate(-14 30 30) scale(1.36)">'+sprig+'</g><g transform="translate(70 26) rotate(50) scale(.92)">'+sprig+'</g>'+daisy(35,39,1.35,14)+daisy(66,56,.97,-14));
  const small=body=>svg('0 0 48 48','<g fill="'+cocoa+'" stroke="'+cocoa+'" stroke-width="4">'+body+'</g>');
  const undo=svg('0 0 64 64','<path d="M27 7L5 27l22 18V34c15-2 23 5 22 20C68 27 49 17 27 19Z" fill="#349cdb" stroke="#205484" stroke-width="4.4"/><path fill="#6dd8ff" d="M25 12L9 27l14 9v-8q23-2 30 10-2-20-28-17Z"/><path d="M14 26l8-7M31 24q9 0 12 3" stroke="#e1fbff" stroke-width="3.4"/>');
  const shuffle=svg('0 0 64 64','<g stroke="#32622a" stroke-width="4"><path d="M9 14Q22 12 35 34Q41 43 46 41V34L60 46L46 58V51C30 51 28 34 15 26L8 24Q1 19 9 14Z" fill="#78c741"/><path d="M8 41Q18 42 26 31L36 19Q39 15 46 14V7L60 19L46 31V24Q43 24 39 29L28 43Q20 52 8 51Q2 46 8 41Z" fill="#9ce349"/></g><path d="M10 18l6 2M10 45q9 0 17-11L38 21q3-4 10-4" stroke="#f0ffaa" stroke-width="3"/>');
  const hint=svg('0 0 64 64','<g stroke="#9e510f" stroke-width="4"><path fill="#ffef62" d="M22 42C22 36 13 34 13 24a18 18 0 0 1 36 0c0 10-8 13-8 18z"/><path d="M21 43h21l-2 10-6 5h-6l-5-5Z" fill="#94cad4"/></g><path d="M17 27Q23 35 44 30L39 40H24Z" fill="#ffbc1b"/><path d="M29 41l-3-13q5 6 11 0l-3 13" stroke="#ce7b12" stroke-width="3"/><path stroke="#fffbe0" stroke-width="5" d="M21 23q1-7 8-9"/><path stroke="#566c73" stroke-width="3.2" d="M23 50l17-2"/><path d="M5 13l3 2M54 12l4-3M54 30l4 2M7 32l-3 1" stroke="#e48a0f" stroke-width="4.4"/>');
  const star=svg('0 0 64 64','<path d="M29 6Q32 1 35 6L44 21L60 24Q64 25 60 30L48 42L50 56Q51 62 46 60L32 53L17 60Q12 62 13 56L15 41L4 30Q0 25 5 24L21 21Z" fill="#ffc730" stroke="#ae5913" stroke-width="4"/><path d="M10 28L23 25L32 10L33 33L15 37Z" fill="#ffe976"/><path d="M17 28L24 27L28 20" stroke="white" stroke-width="3.5"/>');
  const speaker='<path d="M6 19H14L24 10V38L14 29H6Z"/>';
  window.Ornaments = {logo, flowers, sprout:svg('0 0 62 46',sprig),undo,shuffle,hint,star,
    volume:small(speaker+'<path d="M31 17q6 7 0 14M37 11q11 13 0 26" fill="none"/>'),
    muted:small(speaker+'<path d="M32 19l10 10M32 29l10-10"/>'),
    help:small('<path d="M14 16C15 3 37 5 34 18C33 24 23 23 23 29" fill="none" stroke-width="6.8"/><circle cx="23" cy="38" r="2.1"/>'),
    pause:small('<rect x="12" y="10" width="6" height="28" rx="2"/><rect x="29" y="10" width="6" height="28" rx="2"/>'),
    close:small('<path d="M12 12l24 24M36 12L12 36" stroke-width="6"/>')
  };
})();
