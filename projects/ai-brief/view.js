'use strict';
const field = document.getElementById('input');
const result = document.getElementById('output');
const show = () => {
  const rows = organize(field.value);
  result.textContent = rows.map(([label, text]) => label + '\n' + text).join('\n\n') || '请先输入材料。';
};
document.getElementById('go').onclick = show;
document.getElementById('demo').onclick = () => { field.value = field.defaultValue; show(); };
document.getElementById('clear').onclick = () => { field.value = ''; show(); field.focus(); };
field.oninput = () => { result.textContent = '材料已修改，点击“整理”更新结果。'; };
show();
