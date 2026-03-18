/* ============================================
   POLAROID MAKER — App Logic
   ============================================ */

'use strict';

// ── State ──────────────────────────────────────
const state = {
  imageFile: null,
  imageURL: null,          // single layout
  imageURLs: [null, null, null, null],  // filmstrip layout (one per frame)
  layout: 'single',
  filter: 'original',
  frameColor: 'classic',
  grain: true,
  leak: true,
  tilt: true,
  vignette: true,
  captions: ['', '', '', ''],
  tilts: [0, 0, 0, 0],
  // Per-polaroid crop (translate + scale)
  crops: [
    { x: 0, y: 0, scale: 1 },
    { x: 0, y: 0, scale: 1 },
    { x: 0, y: 0, scale: 1 },
    { x: 0, y: 0, scale: 1 },
  ],
};

// Frame color map
const FRAME_COLORS = {
  classic: '#FDFAF3',
  cream:   '#F0E6C8',
  black:   '#1A1A1A',
  pink:    '#F2D6D6',
  green:   '#C8D9C8',
  navy:    '#C0C8D8',
};

// Layout config
const LAYOUTS = {
  single:     { count: 1 },
  filmstrip:  { count: 4 },
};

// CSS filter strings for each filter
const FILTER_CSS = {
  original:   'none',
  kodachrome: 'contrast(1.25) saturate(1.5) brightness(1.05)',
  noir:       'grayscale(1) contrast(1.5) brightness(0.88)',
  golden:     'sepia(0.35) saturate(1.2) brightness(1.08) contrast(1.05)',
  cool:       'hue-rotate(175deg) saturate(0.75) brightness(1.06) contrast(0.95)',
  faded:      'contrast(0.75) saturate(0.55) brightness(1.18)',
};

// Color tint per filter (applied as overlay on canvas export)
const FILTER_TINT = {
  original:   null,
  kodachrome: { r: 255, g: 180, b: 80,  a: 0.10 },
  noir:       null,
  golden:     { r: 255, g: 160, b: 40,  a: 0.14 },
  cool:       { r: 100, g: 160, b: 200, a: 0.12 },
  faded:      { r: 255, g: 240, b: 200, a: 0.18 },
};

// ── DOM References ──────────────────────────────
const $ = id => document.getElementById(id);
const uploadZone      = $('upload-zone');
const fileInput       = $('file-input');
const uploadInner     = $('upload-inner');
const uploadPreviewWrap = $('upload-preview-wrap');
const uploadThumb     = $('upload-thumb');
const changePhotoBtn  = $('change-photo-btn');
const uploadSingle    = $('upload-single');
const uploadFilmstrip = $('upload-filmstrip');
const polaroidsWrap   = $('polaroids-wrap');
const emptyState      = $('empty-state');
const previewStage    = $('preview-stage');
const downloadArea    = $('download-area');
const downloadBtn     = $('download-btn');
const cropHint        = $('crop-hint');
const captionInputs   = $('caption-inputs');
const shuffleTiltBtn  = $('shuffle-tilt-btn');

// ── Tilt helpers ─────────────────────────────────
function generateTilts() {
  return [0, 1, 2, 3].map(() => (Math.random() - 0.5) * 5.5);
}
state.tilts = generateTilts();

// ── Single Upload ────────────────────────────────
uploadZone.addEventListener('click', () => {
  if (!state.imageFile) fileInput.click();
});
changePhotoBtn.addEventListener('click', e => {
  e.stopPropagation();
  fileInput.click();
});
fileInput.addEventListener('change', e => {
  if (e.target.files && e.target.files[0]) loadImage(e.target.files[0]);
});
uploadZone.addEventListener('dragover', e => {
  e.preventDefault();
  uploadZone.classList.add('dragover');
});
uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('dragover'));
uploadZone.addEventListener('drop', e => {
  e.preventDefault();
  uploadZone.classList.remove('dragover');
  const file = e.dataTransfer.files[0];
  if (file && file.type.startsWith('image/')) loadImage(file);
});

function loadImage(file) {
  state.imageFile = file;
  if (state.imageURL) URL.revokeObjectURL(state.imageURL);
  const url = URL.createObjectURL(file);
  state.imageURL = url;
  uploadThumb.src = url;
  uploadInner.style.display = 'none';
  uploadPreviewWrap.style.display = 'block';
  state.crops[0] = { x: 0, y: 0, scale: 1 };
  render();
}

// ── Filmstrip Slot Uploads ───────────────────────
document.querySelectorAll('.fs-slot').forEach(slot => {
  const idx = parseInt(slot.dataset.slot);
  const fileInp = slot.querySelector('.fs-file-input');
  const emptyDiv = slot.querySelector('.fs-slot-empty');
  const previewDiv = slot.querySelector('.fs-slot-preview');
  const thumb = slot.querySelector('.fs-thumb');
  const clearBtn = slot.querySelector('.fs-clear-btn');

  slot.addEventListener('click', e => {
    if (e.target === clearBtn) return;
    fileInp.click();
  });

  fileInp.addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    if (state.imageURLs[idx]) URL.revokeObjectURL(state.imageURLs[idx]);
    const url = URL.createObjectURL(file);
    state.imageURLs[idx] = url;
    state.crops[idx] = { x: 0, y: 0, scale: 1 };
    thumb.src = url;
    emptyDiv.style.display = 'none';
    previewDiv.style.display = 'block';
    slot.classList.add('filled');
    if (state.imageURLs.some(u => u !== null)) render();
  });

  clearBtn.addEventListener('click', e => {
    e.stopPropagation();
    if (state.imageURLs[idx]) URL.revokeObjectURL(state.imageURLs[idx]);
    state.imageURLs[idx] = null;
    fileInp.value = '';
    thumb.src = '';
    emptyDiv.style.display = 'flex';
    previewDiv.style.display = 'none';
    slot.classList.remove('filled');
    render();
  });

  // Drag-and-drop on slots
  slot.addEventListener('dragover', e => { e.preventDefault(); slot.style.borderColor = 'var(--amber)'; });
  slot.addEventListener('dragleave', () => { slot.style.borderColor = ''; });
  slot.addEventListener('drop', e => {
    e.preventDefault();
    slot.style.borderColor = '';
    const file = e.dataTransfer.files[0];
    if (!file || !file.type.startsWith('image/')) return;
    if (state.imageURLs[idx]) URL.revokeObjectURL(state.imageURLs[idx]);
    const url = URL.createObjectURL(file);
    state.imageURLs[idx] = url;
    state.crops[idx] = { x: 0, y: 0, scale: 1 };
    thumb.src = url;
    emptyDiv.style.display = 'none';
    previewDiv.style.display = 'block';
    slot.classList.add('filled');
    if (state.imageURLs.some(u => u !== null)) render();
  });
});

// ── Layout ──────────────────────────────────────
document.querySelectorAll('.layout-option').forEach(opt => {
  opt.addEventListener('click', () => {
    document.querySelectorAll('.layout-option').forEach(o => o.classList.remove('active'));
    opt.classList.add('active');
    state.layout = opt.dataset.layout;

    // Swap upload UI
    if (state.layout === 'filmstrip') {
      uploadSingle.style.display = 'none';
      uploadFilmstrip.style.display = 'block';
    } else {
      uploadSingle.style.display = 'block';
      uploadFilmstrip.style.display = 'none';
    }

    updateCaptionInputs();
    render();
  });
});

// ── Filter ──────────────────────────────────────
document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.filter = btn.dataset.filter;
    applyFilterToAll();
  });
});

// ── Frame Color ──────────────────────────────────
document.querySelectorAll('.color-swatch').forEach(sw => {
  sw.addEventListener('click', () => {
    document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
    sw.classList.add('active');
    state.frameColor = sw.dataset.color;
    applyFrameColor();
  });
});

// ── Toggles ──────────────────────────────────────
$('toggle-grain').addEventListener('change', e => {
  state.grain = e.target.checked;
  applyEffectOverlays();
});
$('toggle-leak').addEventListener('change', e => {
  state.leak = e.target.checked;
  applyEffectOverlays();
});
$('toggle-tilt').addEventListener('change', e => {
  state.tilt = e.target.checked;
  applyTilts();
});
$('toggle-vignette').addEventListener('change', e => {
  state.vignette = e.target.checked;
  applyEffectOverlays();
});

// ── Shuffle tilt ─────────────────────────────────
shuffleTiltBtn.addEventListener('click', () => {
  state.tilts = generateTilts();
  applyTilts();
});

// ── Caption inputs ───────────────────────────────
function updateCaptionInputs() {
  const count = LAYOUTS[state.layout].count;
  captionInputs.innerHTML = '';
  for (let i = 0; i < count; i++) {
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.className = 'caption-field';
    inp.dataset.index = i;
    inp.placeholder = count > 1 ? `Frame ${i + 1} caption...` : 'Write something...';
    inp.maxLength = 40;
    inp.value = state.captions[i] || '';
    inp.addEventListener('input', e => {
      state.captions[i] = e.target.value;
      // Update single polaroid caption
      const captionEl = document.querySelector(`.polaroid-caption-text[data-index="${i}"]`);
      if (captionEl) captionEl.textContent = e.target.value;
      // Update filmstrip caption
      const filmCapEl = document.querySelector(`.film-frame-caption[data-index="${i}"]`);
      if (filmCapEl) filmCapEl.textContent = e.target.value;
    });
    captionInputs.appendChild(inp);
  }
}
updateCaptionInputs();

// ── MAIN RENDER ──────────────────────────────────
function render() {
  // For single: need imageURL. For filmstrip: need at least one imageURL slot filled.
  const hasContent = state.layout === 'filmstrip'
    ? state.imageURLs.some(u => u !== null)
    : !!state.imageURL;

  if (!hasContent) {
    emptyState.style.display = 'flex';
    polaroidsWrap.style.display = 'none';
    downloadArea.style.display = 'none';
    cropHint.style.display = 'none';
    return;
  }

  emptyState.style.display = 'none';
  polaroidsWrap.style.display = 'flex';
  downloadArea.style.display = 'flex';
  cropHint.style.display = 'block';

  polaroidsWrap.className = 'polaroids-wrap layout-' + state.layout;
  polaroidsWrap.innerHTML = '';

  if (state.layout === 'filmstrip') {
    renderFilmStrip();
  } else {
    // Single polaroid
    const polaroid = buildPolaroid(0);
    polaroidsWrap.appendChild(polaroid);
    setTimeout(() => polaroid.classList.add('just-added'), 0);
    setTimeout(() => polaroid.classList.remove('just-added'), 1200);
  }

  applyTilts();
  applyEffectOverlays();
  applyFilterToAll();
  applyFrameColor();
  updateCaptionInputs();
}

function renderFilmStrip() {
  const container = document.createElement('div');
  container.className = 'film-strip-container';
  container.id = 'film-strip-container';

  // Left rail
  container.appendChild(buildRail(4));

  // Frames area
  const framesArea = document.createElement('div');
  framesArea.className = 'film-frames-area';

  for (let i = 0; i < 4; i++) {
    const frameSlot = document.createElement('div');
    frameSlot.style.position = 'relative';

    const frame = document.createElement('div');
    frame.className = 'film-frame';
    frame.dataset.index = i;

    const url = state.imageURLs[i];

    if (url) {
      const img = document.createElement('img');
      img.className = `film-frame-img filter-${state.filter}`;
      img.src = url;
      img.draggable = false;
      img.style.filter = FILTER_CSS[state.filter];
      img.style.transform = `translate(${state.crops[i].x}px, ${state.crops[i].y}px) scale(${state.crops[i].scale})`;

      const grain = document.createElement('div');
      grain.className = 'polaroid-grain-overlay' + (state.grain ? ' active' : '');

      const vignette = document.createElement('div');
      vignette.className = 'polaroid-vignette' + (state.vignette ? ' active' : '');

      const leak = document.createElement('div');
      leak.className = 'polaroid-leak' + (state.leak ? ' active' : '');

      const frameNum = document.createElement('div');
      frameNum.className = 'film-frame-number';
      frameNum.textContent = String(i + 1).padStart(2, '0') + 'A';

      frame.appendChild(img);
      frame.appendChild(grain);
      frame.appendChild(vignette);
      frame.appendChild(leak);
      frame.appendChild(frameNum);

      initDragCrop(frame, img, i);
    } else {
      // Empty slot placeholder
      const placeholder = document.createElement('div');
      placeholder.className = 'film-frame-placeholder';
      placeholder.innerHTML = `<span class="fph-num">${String(i+1).padStart(2,'0')}</span><span class="fph-plus">+</span>`;
      placeholder.addEventListener('click', () => {
        // Trigger the matching slot file input in the sidebar
        const slotEl = document.querySelector(`.fs-slot[data-slot="${i}"] .fs-file-input`);
        if (slotEl) slotEl.click();
      });
      frame.appendChild(placeholder);
    }

    // Caption
    const caption = document.createElement('div');
    caption.className = 'film-frame-caption';
    caption.dataset.index = i;
    caption.textContent = state.captions[i] || '';

    frameSlot.appendChild(frame);
    frameSlot.appendChild(caption);
    framesArea.appendChild(frameSlot);
  }

  container.appendChild(framesArea);
  container.appendChild(buildRail(4));
  polaroidsWrap.appendChild(container);
}

function buildRail(holes) {
  const rail = document.createElement('div');
  rail.className = 'film-rail';
  // More holes than frames for aesthetic density
  for (let i = 0; i < holes * 3; i++) {
    const hole = document.createElement('div');
    hole.className = 'film-rail-hole';
    rail.appendChild(hole);
  }
  return rail;
}

function buildPolaroid(index) {
  const wrap = document.createElement('div');
  wrap.className = 'polaroid';
  wrap.dataset.index = index;

  const inner = document.createElement('div');
  inner.className = 'polaroid-inner';
  inner.style.background = FRAME_COLORS[state.frameColor];

  const imgWrap = document.createElement('div');
  imgWrap.className = 'polaroid-image-wrap';
  imgWrap.dataset.index = index;

  const img = document.createElement('img');
  img.className = `polaroid-img filter-${state.filter}`;
  img.src = state.imageURL;
  img.draggable = false;
  img.style.filter = FILTER_CSS[state.filter];
  img.style.transform = `translate(${state.crops[index].x}px, ${state.crops[index].y}px) scale(${state.crops[index].scale})`;

  // Grain overlay
  const grain = document.createElement('div');
  grain.className = 'polaroid-grain-overlay' + (state.grain ? ' active' : '');

  // Vignette
  const vignette = document.createElement('div');
  vignette.className = 'polaroid-vignette' + (state.vignette ? ' active' : '');

  // Light leak
  const leak = document.createElement('div');
  leak.className = 'polaroid-leak' + (state.leak ? ' active' : '');

  imgWrap.appendChild(img);
  imgWrap.appendChild(grain);
  imgWrap.appendChild(vignette);
  imgWrap.appendChild(leak);

  // Caption
  const captionArea = document.createElement('div');
  captionArea.className = 'polaroid-caption';
  const captionText = document.createElement('span');
  captionText.className = 'polaroid-caption-text';
  captionText.dataset.index = index;
  captionText.textContent = state.captions[index] || '';
  captionArea.appendChild(captionText);

  inner.appendChild(imgWrap);
  inner.appendChild(captionArea);
  wrap.appendChild(inner);

  // ── Drag-to-crop ──
  initDragCrop(imgWrap, img, index);

  return wrap;
}

// ── DRAG TO CROP ────────────────────────────────
function initDragCrop(container, img, index) {
  let dragging = false;
  let startX, startY, startTransX, startTransY;

  container.addEventListener('mousedown', e => {
    e.preventDefault();
    dragging = true;
    startX = e.clientX;
    startY = e.clientY;
    startTransX = state.crops[index].x;
    startTransY = state.crops[index].y;
    container.style.cursor = 'grabbing';
  });

  container.addEventListener('touchstart', e => {
    const t = e.touches[0];
    dragging = true;
    startX = t.clientX;
    startY = t.clientY;
    startTransX = state.crops[index].x;
    startTransY = state.crops[index].y;
  }, { passive: true });

  document.addEventListener('mousemove', e => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    const limit = 80;
    state.crops[index].x = Math.max(-limit, Math.min(limit, startTransX + dx));
    state.crops[index].y = Math.max(-limit, Math.min(limit, startTransY + dy));
    updateImgTransform(img, index);
  });

  document.addEventListener('touchmove', e => {
    if (!dragging) return;
    const t = e.touches[0];
    const dx = t.clientX - startX;
    const dy = t.clientY - startY;
    const limit = 80;
    state.crops[index].x = Math.max(-limit, Math.min(limit, startTransX + dx));
    state.crops[index].y = Math.max(-limit, Math.min(limit, startTransY + dy));
    updateImgTransform(img, index);
  }, { passive: true });

  document.addEventListener('mouseup', () => {
    dragging = false;
    container.style.cursor = 'crosshair';
  });
  document.addEventListener('touchend', () => { dragging = false; });

  // Scroll to zoom
  container.addEventListener('wheel', e => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.05 : 0.05;
    state.crops[index].scale = Math.max(0.9, Math.min(2.5, state.crops[index].scale + delta));
    updateImgTransform(img, index);
  }, { passive: false });
}

function updateImgTransform(img, index) {
  const c = state.crops[index];
  img.style.transform = `translate(${c.x}px, ${c.y}px) scale(${c.scale})`;
}

// ── APPLY HELPERS ────────────────────────────────
function applyFilterToAll() {
  document.querySelectorAll('.polaroid-img, .film-frame-img').forEach(img => {
    img.style.filter = FILTER_CSS[state.filter];
    img.className = img.className.replace(/filter-\w+/, `filter-${state.filter}`);
  });
}

function applyFrameColor() {
  // Only applies to single polaroid layout
  const color = FRAME_COLORS[state.frameColor];
  document.querySelectorAll('.polaroid-inner').forEach(inner => {
    inner.style.background = color;
  });
  document.querySelectorAll('.polaroid-caption-text').forEach(el => {
    el.style.color = state.frameColor === 'black' ? '#aaa' : '#333';
  });
}

function applyTilts() {
  // Tilt only applies to single polaroid
  document.querySelectorAll('.polaroid').forEach((el, i) => {
    const tilt = state.tilt ? state.tilts[i] || 0 : 0;
    el.style.transform = `rotate(${tilt}deg)`;
  });
}

function applyEffectOverlays() {
  document.querySelectorAll('.polaroid-grain-overlay').forEach(el => {
    el.classList.toggle('active', state.grain);
  });
  document.querySelectorAll('.polaroid-leak').forEach(el => {
    el.classList.toggle('active', state.leak);
  });
  document.querySelectorAll('.polaroid-vignette').forEach(el => {
    el.classList.toggle('active', state.vignette);
  });
}

// ── DOWNLOAD / EXPORT ────────────────────────────
downloadBtn.addEventListener('click', exportPolaroids);

async function exportPolaroids() {
  if (!state.imageURL) return;

  downloadBtn.textContent = '⏳ Developing...';
  downloadBtn.classList.add('loading');

  try {
    if (state.layout === 'filmstrip') {
      await exportFilmStrip();
    } else {
      await exportSinglePolaroid();
    }
  } catch (err) {
    console.error('Export error:', err);
    alert('Export failed. Please try again.');
  }

  downloadBtn.innerHTML = '<span class="download-icon">⬇</span> Download Polaroid';
  downloadBtn.classList.remove('loading');
}

async function exportSinglePolaroid() {
  const scale = 3;
  const imgW = 280, imgH = 280, padT = 12, padLR = 12, padB = 44;
  const frameW = imgW + padLR * 2;
  const frameH = padT + imgH + padB;

  const canvas = document.createElement('canvas');
  canvas.width  = frameW * scale;
  canvas.height = frameH * scale;
  const ctx = canvas.getContext('2d');

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = state.imageURL;
  await new Promise(res => { img.onload = res; img.onerror = res; });

  // Frame
  ctx.fillStyle = FRAME_COLORS[state.frameColor];
  roundRect(ctx, 0, 0, frameW * scale, frameH * scale, 4 * scale);
  ctx.fill();

  // Image
  const ix = padLR * scale, iy = padT * scale;
  const iw = imgW * scale, ih = imgH * scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(ix, iy, iw, ih);
  ctx.clip();

  const crop = state.crops[0];
  const cx = ix + iw / 2 + crop.x * scale;
  const cy = iy + ih / 2 + crop.y * scale;
  const nat = img.naturalWidth / img.naturalHeight;
  const fra = imgW / imgH;
  let dw, dh;
  if (nat > fra) { dh = ih * crop.scale; dw = dh * nat; }
  else           { dw = iw * crop.scale; dh = dw / nat; }
  ctx.drawImage(img, cx - dw/2, cy - dh/2, dw, dh);

  applyFilterCanvas(ctx, ix, iy, iw, ih, state.filter);
  if (state.grain)    applyGrainCanvas(ctx, ix, iy, iw, ih, 22);
  if (state.vignette) applyVignetteCanvas(ctx, ix, iy, iw, ih);
  if (state.leak)     applyLeakCanvas(ctx, ix, iy, iw, ih);
  ctx.restore();

  // Caption
  const capText = state.captions[0] || '';
  if (capText) {
    const capFontSize = padB * scale * 0.52;
    ctx.font = `${capFontSize}px Caveat, cursive`;
    ctx.fillStyle = state.frameColor === 'black' ? '#aaaaaa' : '#333333';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(capText, (frameW / 2) * scale, (padT + imgH + padB / 2) * scale, (imgW - 4) * scale);
  }

  downloadCanvas(canvas, `polaroid-single-${state.filter}-${Date.now()}.png`);
}

async function exportFilmStrip() {
  const scale = 3;

  // Film strip dimensions
  const railW    = 22;    // px each side
  const frameW   = 200;   // image frame width
  const frameH   = 152;   // image frame height
  const capH     = 22;    // caption below each frame
  const framePad = 6;     // gap between frames
  const stripPadY = 10;   // top/bottom padding inside strip

  const totalW = (railW * 2 + frameW) * scale;
  const totalH = (stripPadY * 2 + frameH * 4 + capH * 4 + framePad * 3) * scale;

  const canvas = document.createElement('canvas');
  canvas.width  = totalW;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d');

  // Strip background
  ctx.fillStyle = '#0d0d0d';
  ctx.fillRect(0, 0, totalW, totalH);

  // Rails
  ctx.fillStyle = '#111111';
  ctx.fillRect(0, 0, railW * scale, totalH);
  ctx.fillRect((railW + frameW) * scale, 0, railW * scale, totalH);

  // Sprocket holes
  const holeW = 12, holeH = 9;
  const totalFrameSlots = 4;
  const slotH = (frameH + capH + framePad);
  ctx.fillStyle = '#000000';
  ctx.strokeStyle = '#2a2a2a';
  ctx.lineWidth = 1;

  for (let rail = 0; rail < 2; rail++) {
    const rx = rail === 0 ? (railW / 2 - holeW / 2) * scale : (railW + frameW + railW / 2 - holeW / 2) * scale;
    // 3 holes per frame
    for (let f = 0; f < totalFrameSlots; f++) {
      for (let h = 0; h < 3; h++) {
        const ry = (stripPadY + f * slotH + (frameH / 3) * h + (frameH / 6)) * scale;
        ctx.beginPath();
        roundRect(ctx, rx, ry, holeW * scale, holeH * scale, 2 * scale);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  // Pre-load all 4 images (some may be null)
  const imgs = await Promise.all(state.imageURLs.map(url => {
    if (!url) return Promise.resolve(null);
    return new Promise(res => {
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = url;
    });
  }));

  for (let i = 0; i < 4; i++) {
    const ix = railW * scale;
    const iy = (stripPadY + i * (frameH + capH + framePad)) * scale;
    const iw = frameW * scale;
    const ih = frameH * scale;

    // Dark frame bg
    ctx.fillStyle = '#111111';
    ctx.fillRect(ix, iy, iw, ih);

    const img = imgs[i];
    if (img) {
      // Image with crop
      ctx.save();
      ctx.beginPath();
      ctx.rect(ix, iy, iw, ih);
      ctx.clip();

      const crop = state.crops[i];
      const cx = ix + iw / 2 + crop.x * scale;
      const cy = iy + ih / 2 + crop.y * scale;
      const nat = img.naturalWidth / img.naturalHeight;
      const fra = frameW / frameH;
      let dw, dh;
      if (nat > fra) { dh = ih * crop.scale; dw = dh * nat; }
      else           { dw = iw * crop.scale; dh = dw / nat; }
      ctx.drawImage(img, cx - dw/2, cy - dh/2, dw, dh);

      applyFilterCanvas(ctx, ix, iy, iw, ih, state.filter);
      if (state.grain)    applyGrainCanvas(ctx, ix, iy, iw, ih, 22);
      if (state.vignette) applyVignetteCanvas(ctx, ix, iy, iw, ih);
      if (state.leak)     applyLeakCanvas(ctx, ix, iy, iw, ih);
      ctx.restore();
    } else {
      // Empty frame: draw placeholder text
      ctx.fillStyle = 'rgba(255,200,80,0.12)';
      ctx.fillRect(ix, iy, iw, ih);
      ctx.font = `${11 * scale}px "IBM Plex Mono", monospace`;
      ctx.fillStyle = 'rgba(255,200,80,0.25)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('— UNEXPOSED —', ix + iw / 2, iy + ih / 2);
    }

    // Frame number
    ctx.font = `${9 * scale}px "IBM Plex Mono", monospace`;
    ctx.fillStyle = 'rgba(255, 200, 80, 0.5)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(`${String(i+1).padStart(2,'0')}A`, (ix + iw - 4 * scale), iy + 3 * scale);

    // Caption
    const capText = state.captions[i] || '';
    if (capText) {
      ctx.font = `${13 * scale}px Caveat, cursive`;
      ctx.fillStyle = 'rgba(255, 220, 120, 0.65)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(capText, ix + iw / 2, iy + ih + (capH / 2) * scale, iw - 8 * scale);
    }
  }

  downloadCanvas(canvas, `polaroid-filmstrip-${state.filter}-${Date.now()}.png`);
}

function downloadCanvas(canvas, filename) {
  const link = document.createElement('a');
  link.download = filename;
  link.href = canvas.toDataURL('image/png', 1.0);
  link.click();
}

// ── Canvas helpers ───────────────────────────────

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function applyFilterCanvas(ctx, x, y, w, h, filterName) {
  if (filterName === 'original') return;
  const imageData = ctx.getImageData(x, y, w, h);
  const d = imageData.data;

  for (let i = 0; i < d.length; i += 4) {
    let r = d[i], g = d[i+1], b = d[i+2];

    if (filterName === 'kodachrome') {
      // Boost reds/yellows, increase contrast + saturation
      r = clamp(r * 1.3 + 10);
      g = clamp(g * 1.1);
      b = clamp(b * 0.9);
      [r, g, b] = applySaturation(r, g, b, 1.4);
      [r, g, b] = applyContrast(r, g, b, 1.25);
    } else if (filterName === 'noir') {
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = g = b = clamp(lum);
      [r, g, b] = applyContrast(r, g, b, 1.5);
      r = g = b = clamp(r * 0.88);
    } else if (filterName === 'golden') {
      r = clamp(r * 1.15 + 20);
      g = clamp(g * 1.05 + 8);
      b = clamp(b * 0.8);
      [r, g, b] = applySaturation(r, g, b, 1.2);
      // Lifted shadows
      r = clamp(r * 0.9 + 20);
      g = clamp(g * 0.9 + 12);
      b = clamp(b * 0.9 + 5);
    } else if (filterName === 'cool') {
      r = clamp(r * 0.88);
      g = clamp(g * 0.97);
      b = clamp(b * 1.12 + 10);
      [r, g, b] = applySaturation(r, g, b, 0.75);
    } else if (filterName === 'faded') {
      // Low contrast, lifted blacks, warm wash
      [r, g, b] = applyContrast(r, g, b, 0.75);
      r = clamp(r * 0.88 + 35);
      g = clamp(g * 0.88 + 28);
      b = clamp(b * 0.88 + 20);
      [r, g, b] = applySaturation(r, g, b, 0.55);
    }

    d[i] = r; d[i+1] = g; d[i+2] = b;
  }
  ctx.putImageData(imageData, x, y);
}

function applyContrast(r, g, b, factor) {
  return [
    clamp((r - 128) * factor + 128),
    clamp((g - 128) * factor + 128),
    clamp((b - 128) * factor + 128),
  ];
}

function applySaturation(r, g, b, factor) {
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return [
    clamp(lum + (r - lum) * factor),
    clamp(lum + (g - lum) * factor),
    clamp(lum + (b - lum) * factor),
  ];
}

function clamp(v) { return Math.max(0, Math.min(255, Math.round(v))); }

function applyGrainCanvas(ctx, x, y, w, h, intensity) {
  const imageData = ctx.getImageData(x, y, w, h);
  const d = imageData.data;
  for (let i = 0; i < d.length; i += 4) {
    const noise = (Math.random() - 0.5) * intensity * 2;
    d[i]   = clamp(d[i]   + noise);
    d[i+1] = clamp(d[i+1] + noise);
    d[i+2] = clamp(d[i+2] + noise);
  }
  ctx.putImageData(imageData, x, y);
}

function applyVignetteCanvas(ctx, x, y, w, h) {
  const grad = ctx.createRadialGradient(
    x + w/2, y + h/2, Math.min(w,h) * 0.35,
    x + w/2, y + h/2, Math.max(w,h) * 0.72
  );
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
}

function applyLeakCanvas(ctx, x, y, w, h) {
  // Top-left warm orange
  const leak1 = ctx.createRadialGradient(x, y, 0, x, y, w * 0.65);
  leak1.addColorStop(0, 'rgba(255, 120, 20, 0.38)');
  leak1.addColorStop(1, 'rgba(255, 120, 20, 0)');
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = leak1;
  ctx.fillRect(x, y, w, h);

  // Bottom-right red
  const leak2 = ctx.createRadialGradient(x + w, y + h, 0, x + w, y + h, w * 0.5);
  leak2.addColorStop(0, 'rgba(200, 40, 20, 0.22)');
  leak2.addColorStop(1, 'rgba(200, 40, 20, 0)');
  ctx.fillStyle = leak2;
  ctx.fillRect(x, y, w, h);

  ctx.globalCompositeOperation = 'source-over';
}

// ── INIT ─────────────────────────────────────────
// Ensure no initial render until image is loaded
polaroidsWrap.style.display = 'none';
downloadArea.style.display = 'none';
cropHint.style.display = 'none';
emptyState.style.display = 'flex';
