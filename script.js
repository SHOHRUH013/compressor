const state = {
  file: null,
  image: null,
  originalUrl: null,
  compressedUrl: null,
  compressedBlob: null,
  compressedMime: null,
  compressedPreviewDataUrl: null,
};

const fileInput = document.getElementById('fileInput');
const dropZone = document.getElementById('dropZone');
const pickFileBtn = document.getElementById('pickFileBtn');
const targetKbInput = document.getElementById('targetKb');
const outputFormatSelect = document.getElementById('outputFormat');
const maxWidthInput = document.getElementById('maxWidth');
const backgroundColorSelect = document.getElementById('backgroundColor');
const compressBtn = document.getElementById('compressBtn');
const resetBtn = document.getElementById('resetBtn');
const statusBox = document.getElementById('statusBox');
const downloadBtn = document.getElementById('downloadBtn');

const originalSizeEl = document.getElementById('originalSize');
const targetSizeStatEl = document.getElementById('targetSizeStat');
const compressedSizeEl = document.getElementById('compressedSize');
const originalMetaEl = document.getElementById('originalMeta');
const compressedMetaEl = document.getElementById('compressedMeta');
const originalPreviewEl = document.getElementById('originalPreview');
const compressedPreviewEl = document.getElementById('compressedPreview');
const originalInfoEl = document.getElementById('originalInfo');
const compressedInfoEl = document.getElementById('compressedInfo');

targetKbInput.addEventListener('input', () => {
  targetSizeStatEl.textContent = `${Math.max(1, Number(targetKbInput.value) || 0)} KB`;
});

pickFileBtn.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', (e) => handleFile(e.target.files?.[0]));

['dragenter', 'dragover'].forEach(evt => {
  dropZone.addEventListener(evt, (e) => {
    e.preventDefault();
    e.stopPropagation();
    dropZone.classList.add('dragover');
  });
});

['dragleave', 'drop'].forEach(evt => {
  dropZone.addEventListener(evt, (e) => {
    e.preventDefault();
    e.stopPropagation();
    dropZone.classList.remove('dragover');
  });
});

dropZone.addEventListener('drop', (e) => {
  const file = e.dataTransfer?.files?.[0];
  handleFile(file);
});

compressBtn.addEventListener('click', compressImage);
resetBtn.addEventListener('click', resetApp);
downloadBtn.addEventListener('click', downloadCompressedFile);

function setStatus(message, type = '') {
  statusBox.className = `status ${type}`.trim();
  statusBox.textContent = message;
}

function formatKB(bytes) {
  return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
}

function formatDimensions(w, h) {
  return `${w} × ${h}px`;
}

function createPill(text) {
  const span = document.createElement('span');
  span.className = 'pill';
  span.textContent = text;
  return span;
}

function clearNode(node) {
  node.innerHTML = '';
}

function renderPreview(container, url, alt) {
  clearNode(container);
  if (!url) {
    container.innerHTML = '<div class="placeholder">Preview mavjud emas</div>';
    return;
  }
  const img = document.createElement('img');
  img.alt = alt;
  img.decoding = 'async';
  img.loading = 'eager';
  img.onload = () => {
    container.appendChild(img);
  };
  img.onerror = () => {
    container.innerHTML = '<div class="placeholder">Preview ochilmadi</div>';
  };
  img.src = url;
}

async function handleFile(file) {
  if (!file) return;
  if (!/^(image\/png|image\/jpeg|image\/jpg|image\/webp)$/i.test(file.type)) {
    setStatus('Faqat PNG, JPG, JPEG, WEBP fayllar qo‘llanadi.', 'error');
    return;
  }

  cleanupUrls();
  state.file = file;
  state.image = null;
  state.compressedBlob = null;
  state.compressedMime = null;
  state.compressedPreviewDataUrl = null;

  compressedSizeEl.textContent = '—';
  compressedMetaEl.textContent = 'Waiting...';
  downloadBtn.hidden = true;
  clearNode(compressedInfoEl);
  renderPreview(compressedPreviewEl, null);

  try {
    const { img, dataUrl } = await loadImageFromFile(file);
    state.image = img;
    state.originalUrl = dataUrl;

    renderPreview(originalPreviewEl, state.originalUrl, file.name);
    originalSizeEl.textContent = formatKB(file.size);
    originalMetaEl.textContent = file.type || 'image/*';

    clearNode(originalInfoEl);
    originalInfoEl.appendChild(createPill(file.name));
    originalInfoEl.appendChild(createPill(formatDimensions(img.naturalWidth, img.naturalHeight)));
    originalInfoEl.appendChild(createPill(formatKB(file.size)));
    originalInfoEl.appendChild(createPill(file.type || 'unknown'));

    compressBtn.disabled = false;
    setStatus('Rasm tayyor. Endi target KB kiriting va compress bosing.');
  } catch (err) {
    console.error(err);
    setStatus('Rasmni o‘qishda xatolik bo‘ldi.', 'error');
  }
}

function cleanupUrls() {
  if (state.compressedUrl && state.compressedUrl.startsWith('blob:')) {
    URL.revokeObjectURL(state.compressedUrl);
  }
  state.originalUrl = null;
  state.compressedUrl = null;
  state.compressedPreviewDataUrl = null;
}

function resetApp() {
  cleanupUrls();
  state.file = null;
  state.image = null;
  state.compressedBlob = null;
  state.compressedMime = null;
  fileInput.value = '';
  compressBtn.disabled = true;

  originalSizeEl.textContent = '—';
  compressedSizeEl.textContent = '—';
  originalMetaEl.textContent = 'No file';
  compressedMetaEl.textContent = 'Waiting...';
  targetSizeStatEl.textContent = `${Math.max(1, Number(targetKbInput.value) || 55)} KB`;

  renderPreview(originalPreviewEl, null);
  renderPreview(compressedPreviewEl, null);
  clearNode(originalInfoEl);
  clearNode(compressedInfoEl);
  downloadBtn.hidden = true;

  setStatus('Hammasi tozalandi. Yangi rasm yuklang.');
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      const img = new Image();
      img.onload = () => resolve({ img, dataUrl });
      img.onerror = reject;
      img.src = dataUrl;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function chooseOutputMime(originalMime, selected) {
  if (selected !== 'auto') return selected;
  if (originalMime === 'image/png') return 'image/jpeg';
  if (originalMime === 'image/webp') return 'image/webp';
  return 'image/jpeg';
}

function computeScaledSize(width, height, maxWidth, shrinkFactor = 1) {
  let w = width;
  let h = height;

  if (w > maxWidth) {
    const ratio = maxWidth / w;
    w = Math.round(w * ratio);
    h = Math.round(h * ratio);
  }

  if (shrinkFactor < 1) {
    w = Math.max(1, Math.round(w * shrinkFactor));
    h = Math.max(1, Math.round(h * shrinkFactor));
  }

  return { width: w, height: h };
}

function drawToCanvas(image, width, height, backgroundColor, forceSolidBackground) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { alpha: true });
  canvas.width = width;
  canvas.height = height;

  const isTransparentRequested = backgroundColor === 'transparent';
  if (forceSolidBackground || !isTransparentRequested) {
    ctx.fillStyle = isTransparentRequested ? '#ffffff' : backgroundColor;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, width, height);

  return canvas;
}

function canvasToBlob(canvas, mime, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Blob yaratilmadi'));
    }, mime, quality);
  });
}

async function compressWithSearch({ image, targetBytes, mime, maxWidth, backgroundColor }) {
  const forceSolidBackground = mime !== 'image/png';
  let bestBlob = null;
  let bestWidth = image.naturalWidth;
  let bestHeight = image.naturalHeight;
  let bestQuality = 0.92;
  let bestDiff = Infinity;

  const shrinkSteps = [1, 0.95, 0.9, 0.85, 0.8, 0.74, 0.68, 0.62, 0.56, 0.5, 0.44, 0.38, 0.32];

  for (const shrinkFactor of shrinkSteps) {
    const { width, height } = computeScaledSize(image.naturalWidth, image.naturalHeight, maxWidth, shrinkFactor);
    const canvas = drawToCanvas(image, width, height, backgroundColor, forceSolidBackground);

    if (mime === 'image/png') {
      const pngBlob = await canvasToBlob(canvas, mime, 1);
      const diff = Math.abs(pngBlob.size - targetBytes);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestBlob = pngBlob;
        bestWidth = width;
        bestHeight = height;
      }
      if (pngBlob.size <= targetBytes * 1.05) break;
      continue;
    }

    let low = 0.08;
    let high = 0.98;
    let candidateBlob = null;
    let candidateQuality = 0.92;

    for (let i = 0; i < 12; i++) {
      const mid = Number(((low + high) / 2).toFixed(4));
      const blob = await canvasToBlob(canvas, mime, mid);
      const diff = Math.abs(blob.size - targetBytes);

      if (diff < bestDiff) {
        bestDiff = diff;
        bestBlob = blob;
        bestWidth = width;
        bestHeight = height;
        bestQuality = mid;
      }

      if (blob.size > targetBytes) {
        high = mid;
      } else {
        low = mid;
        candidateBlob = blob;
        candidateQuality = mid;
      }
    }

    if (candidateBlob) {
      const candidateDiff = Math.abs(candidateBlob.size - targetBytes);
      if (candidateDiff < bestDiff) {
        bestDiff = candidateDiff;
        bestBlob = candidateBlob;
        bestWidth = width;
        bestHeight = height;
        bestQuality = candidateQuality;
      }
      if (candidateBlob.size <= targetBytes * 1.03) break;
    }
  }

  if (!bestBlob) throw new Error('Kompress qilish imkoni bo‘lmadi');

  return {
    blob: bestBlob,
    width: bestWidth,
    height: bestHeight,
    quality: bestQuality,
  };
}

async function compressImage() {
  if (!state.file || !state.image) {
    setStatus('Avval rasm yuklang.', 'error');
    return;
  }

  const targetKb = Math.max(1, Number(targetKbInput.value) || 0);
  const targetBytes = targetKb * 1024;
  const maxWidth = Math.max(100, Number(maxWidthInput.value) || 2000);
  const chosenMime = chooseOutputMime(state.file.type, outputFormatSelect.value);
  const backgroundColor = backgroundColorSelect.value;

  compressBtn.disabled = true;
  downloadBtn.hidden = true;
  setStatus('Kompress qilinmoqda... quality va o‘lcham orasida eng yaxshi nuqta qidirilyapti.');

  try {
    const result = await compressWithSearch({
      image: state.image,
      targetBytes,
      mime: chosenMime,
      maxWidth,
      backgroundColor,
    });

    state.compressedBlob = result.blob;
    state.compressedMime = chosenMime;

    if (state.compressedUrl) URL.revokeObjectURL(state.compressedUrl);
    state.compressedUrl = URL.createObjectURL(result.blob);
    state.compressedPreviewDataUrl = await blobToDataUrl(result.blob);

    renderPreview(compressedPreviewEl, state.compressedPreviewDataUrl, 'compressed');
    compressedSizeEl.textContent = formatKB(result.blob.size);
    compressedMetaEl.textContent = chosenMime.replace('image/', '').toUpperCase();

    clearNode(compressedInfoEl);
    compressedInfoEl.appendChild(createPill(formatDimensions(result.width, result.height)));
    compressedInfoEl.appendChild(createPill(formatKB(result.blob.size)));
    compressedInfoEl.appendChild(createPill(chosenMime));

    if (chosenMime !== 'image/png') {
      compressedInfoEl.appendChild(createPill(`Quality ~ ${Math.round(result.quality * 100)}%`));
    } else {
      compressedInfoEl.appendChild(createPill('PNG exact-size mode cheklangan'));
    }

    const extension = chosenMime === 'image/jpeg'
      ? 'jpg'
      : chosenMime === 'image/png'
      ? 'png'
      : 'webp';

    downloadBtn.hidden = false;
    downloadBtn.dataset.filename = `${stripExt(state.file.name)}-${targetKb}kb.${extension}`;

    const diffPercent = Math.abs(result.blob.size - targetBytes) / targetBytes * 100;
    const message = chosenMime === 'image/png'
      ? `PNG formatda natija tayyor. Eng yaqin variant olindi: ${formatKB(result.blob.size)}.`
      : `Tayyor. Maqsad ${targetKb} KB edi, natija ${formatKB(result.blob.size)} bo‘ldi. Farq taxminan ${diffPercent.toFixed(1)}%.`;

    setStatus(message, 'success');
  } catch (err) {
    console.error(err);
    setStatus('Kompress jarayonida xatolik bo‘ldi. Boshqa format tanlab ko‘ring yoki target KB ni biroz kattaroq qiling.', 'error');
  } finally {
    compressBtn.disabled = false;
  }
}

function stripExt(name) {
  return name.replace(/\.[^.]+$/, '');
}

function downloadCompressedFile() {
  if (!state.compressedBlob) {
    setStatus('Hali yuklab olinadigan natija tayyor emas.', 'error');
    return;
  }

  const url = URL.createObjectURL(state.compressedBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = downloadBtn.dataset.filename || 'compressed-image.jpg';
  a.style.display = 'none';
  document.body.appendChild(a);

  setTimeout(() => {
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 1200);
  }, 50);

  setStatus('Fayl yuklab olish boshlandi.', 'success');
}
