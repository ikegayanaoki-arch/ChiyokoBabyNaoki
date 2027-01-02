'use strict';
const preview = document.getElementById('certificates');
const template = preview.querySelector('.frame').cloneNode(true);
const list = document.getElementById('selected-names');
const printButton = document.getElementById('print');
preview.replaceChildren();
let candidates = [];
try {
  const value = JSON.parse(decodeURIComponent(location.hash.slice(1)) || '[]');
  candidates = (Array.isArray(value) ? value : [value]).filter(candidate => candidate && typeof candidate.name === 'string' && candidate.name.trim());
} catch { /* Use the sample when selection data is unavailable. */ }
const usingSample = candidates.length === 0;
if (usingSample) {
  candidates = [{ surname: '池谷', name: '美月', reading: 'みづき', message: '月の光のように、やさしく輝く人生を。' }];
  document.getElementById('selection-status').textContent = 'サンプルの名前を表示しています。前のページから選択した場合は、その名前に切り替わります。';
}
const birthForm = document.getElementById('birth-form');
const fields = birthForm.elements;
const certificates = [];

for (const [index, candidate] of candidates.entries()) {
  const frame = template.cloneNode(true);
  frame.id = `certificate-${index + 1}`;
  const nameNode = frame.querySelector('#certificate-name');
  nameNode.textContent = candidate.name;
  nameNode.style.setProperty('--name-scale', Math.max(1, [...candidate.name].length / 2));
  const kanaReading = typeof candidate.reading === 'string' ? candidate.reading.normalize('NFKC').replace(/[ァ-ヶ]/g, character => String.fromCharCode(character.charCodeAt(0) - 0x60)) : '';
  frame.querySelector('#certificate-reading').textContent = kanaReading;
  const message = frame.querySelector('#certificate-message');
  message.textContent = typeof candidate.message === 'string' ? candidate.message : '';
  message.hidden = !message.textContent;
  certificates.push({
    birth: frame.querySelector('#certificate-birth'),
    size: frame.querySelector('#certificate-size'),
    flowers: frame.querySelector('.botanical')
  });
  // IDs are only needed to locate elements in the template, not repeated certificates.
  frame.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
  nameNode.classList.add('certificate-name');
  preview.append(frame);
  const item = document.createElement('div');
  item.className = 'selected-name';
  const title = document.createElement('strong');
  title.textContent = [candidate.surname, candidate.name].filter(value => typeof value === 'string').join(' ');
  item.append(title);
  for (const value of [candidate.reading]) {
    if (typeof value !== 'string' || !value) continue;
    const paragraph = document.createElement('p');
    paragraph.textContent = value;
    item.append(paragraph);
  }
  const meaningLabel = document.createElement('label');
  meaningLabel.textContent = '命名の意味・想い';
  const meaningInput = document.createElement('textarea');
  meaningInput.rows = 3;
  meaningInput.value = message.textContent;
  meaningInput.placeholder = '名前に込めた意味や願い';
  meaningInput.setAttribute('aria-label', `${candidate.name}の命名の意味・想い`);
  meaningInput.addEventListener('input', () => {
    message.textContent = meaningInput.value.trim();
    message.hidden = !message.textContent;
  });
  meaningLabel.append(meaningInput);
  item.append(meaningLabel);
  list.append(item);
}
function normalizeBirthInput(value) {
  return value.normalize('NFKC').trim();
}
function parseBirthday(value) {
  const text = normalizeBirthInput(value);
  const match = /^(\d{4})(\d{2})(\d{2})$/.exec(text) || /^(\d{4})[/.\-](\d{1,2})[/.\-](\d{1,2})$/.exec(text);
  if (!match) return null;
  const [, y, m, d] = match;
  const date = new Date(0);
  date.setFullYear(Number(y), Number(m) - 1, Number(d));
  if (date.getFullYear() !== Number(y) || date.getMonth() !== Number(m) - 1 || date.getDate() !== Number(d)) return null;
  return [y, m.padStart(2, '0'), d.padStart(2, '0')];
}
function parseBirthTime(value) {
  const text = normalizeBirthInput(value);
  const digits = /^\d{3,4}$/.test(text) ? text.padStart(4, '0') : null;
  const match = digits ? [null, digits.slice(0, 2), digits.slice(2)] : /^(\d{1,2}):(\d{2})$/.exec(text);
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return null;
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}
const birthInputStatus = document.getElementById('birth-input-status');
function validateBirthInputs() {
  const errors = [];
  const birthday = fields.namedItem('birthday');
  const time = fields.namedItem('time');
  if (birthday.value.trim() && !parseBirthday(birthday.value)) errors.push('生年月日は20270102のように、正しい年月日を入力してください。');
  if (time.value.trim() && !parseBirthTime(time.value)) errors.push('出生時刻は0930のように、24時間表記で入力してください。');
  birthday.setAttribute('aria-invalid', String(Boolean(birthday.value.trim() && !parseBirthday(birthday.value))));
  time.setAttribute('aria-invalid', String(Boolean(time.value.trim() && !parseBirthTime(time.value))));
  birthInputStatus.textContent = errors.join(' ');
  birthInputStatus.hidden = errors.length === 0;
  return errors.length === 0;
}
for (const name of ['birthday', 'time']) {
  const input = fields.namedItem(name);
  input.addEventListener('blur', () => {
    const parsed = name === 'birthday' ? parseBirthday(input.value) : parseBirthTime(input.value);
    if (parsed) input.value = Array.isArray(parsed) ? parsed.join('/') : parsed;
    validateBirthInputs();
    renderBirthDetails();
  });
}
function renderBirthDetails() {
  const value = name => fields.namedItem(name).value;
  const birthday = parseBirthday(value('birthday'))?.join('.') || '';
  const time = parseBirthTime(value('time')) || '';
  const weight = value('weight');
  const height = value('height');
  for (const certificate of certificates) {
    certificate.birth.textContent = [birthday, time].filter(Boolean).join('  ');
    certificate.size.textContent = [weight ? `${weight} g` : '', height ? `${height} cm` : ''].filter(Boolean).join('  /  ');
    certificate.flowers.toggleAttribute('hidden', !fields.namedItem('flowers').checked);
  }
}
birthForm.addEventListener('input', renderBirthDetails);
birthForm.addEventListener('submit', event => event.preventDefault());
renderBirthDetails();
document.title = candidates.length === 1 ? `${candidates[0].name}の命名証書` : '命名証書｜名づけの手帖';
printButton.disabled = true;
async function prepareFont() {
  const status = document.getElementById('font-status');
  try {
    await Promise.all([
      document.fonts.load('110px "Yuji Boku"', '命名' + candidates.map(candidate => candidate.name + (candidate.reading || '')).join('')),
      document.fonts.load('19px "Caveat"', '0123456789.:/gcm')
    ]);
    await document.fonts.ready;
    status.textContent = '';
    status.hidden = true;
  } catch {
    status.textContent = '筆文字を読み込めませんでした。ページを再読み込みしてください。';
  }
  printButton.disabled = candidates.length === 0;
}
let certificatePdfUrl;
async function saveCertificatePdf() {
  if (!validateBirthInputs()) {
    birthInputStatus.scrollIntoView({ block: 'nearest' });
    return;
  }
  const status = document.getElementById('pdf-status');
  const originalLabel = printButton.textContent;
  printButton.disabled = true;
  printButton.textContent = 'PDFを作成中…';
  status.hidden = false;
  status.textContent = 'PDFを準備中…';
  let stage = '準備';
  try {
    if (!window.modernScreenshot || !window.jspdf) throw new Error('PDFライブラリを読み込めませんでした。再読み込みしてください。');
    stage = 'フォント読み込み';
    await document.fonts.ready;
    const pdf = new window.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    pdf.setProperties({ title: '命名証書', creator: '名づけの手帖' });
    const sheets = [...preview.querySelectorAll('.certificate')];
    // Load the exact weights and characters displayed on every sheet before capture.
    await Promise.all(sheets.flatMap(sheet => [...sheet.querySelectorAll('.certificate-title, .certificate-name, .reading, .birth-details p, .message')].map(node => {
      const style = getComputedStyle(node);
      return document.fonts.load(`${style.fontWeight} ${style.fontSize} ${style.fontFamily}`, node.textContent || '命名');
    })));
    await document.fonts.ready;
    const fontEmbedCSS = window.certificateFontCSS;
    if (!fontEmbedCSS) throw new Error('フォントデータを読み込めませんでした。');
    for (const [index, sheet] of sheets.entries()) {
      status.textContent = `${index + 1} / ${sheets.length} ページを作成中…`;
      // Capture the live preview without PDF-specific typography or layout overrides.
      stage = `${index + 1}ページ目の画像変換`;
      let canvas;
      try {
        canvas = await window.modernScreenshot.domToCanvas(sheet, { scale: 3, backgroundColor: '#fffef9', font: { cssText: fontEmbedCSS }, workerNumber: 0 });
      } catch {
        // Reduce memory usage on older Safari and mobile devices.
        canvas = await window.modernScreenshot.domToCanvas(sheet, { scale: 2, backgroundColor: '#fffef9', font: { cssText: fontEmbedCSS }, workerNumber: 0 });
      }
      if (!canvas.width || !canvas.height) throw new Error('画像を作成できませんでした。');
      stage = `${index + 1}ページ目のPDF作成`;
      if (index > 0) pdf.addPage('a4', 'portrait');
      pdf.addImage(canvas, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
      canvas.width = canvas.height = 0;
    }
    stage = 'ダウンロード準備';
    const name = candidates.length === 1 ? candidates[0].name.replace(/[\\/:*?"<>|]/g, '') : `${candidates.length}名`;
    // Use a downloadable Blob URL: Safari can block jsPDF/FileSaver's async popup.
    if (certificatePdfUrl) URL.revokeObjectURL(certificatePdfUrl);
    certificatePdfUrl = URL.createObjectURL(pdf.output('blob'));
    const download = document.createElement('a');
    download.href = certificatePdfUrl;
    download.download = `命名証書_${name}_A4.pdf`;
    download.textContent = 'PDFをダウンロード';
    status.replaceChildren('PDFができました。', download);
    download.click();
  } catch (error) {
    console.error('Certificate PDF export failed', error);
    const detail = error instanceof Error ? error.message : String(error);
    status.textContent = `PDFを保存できませんでした（${stage}）：${detail}`;
  } finally {
    printButton.disabled = false;
    printButton.textContent = originalLabel;
  }
}
printButton.addEventListener('click', saveCertificatePdf);
prepareFont();
