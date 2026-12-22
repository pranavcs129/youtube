/**
 * YouTube Studio-style Upload Video modal.
 * Lets users drop a local video file or save a draft directly to "Your videos".
 */

import { icons } from './icons.js';
import { storage } from './storage.js';
import { showToast } from './toast.js';

export function openUploadModal({ onUploaded } = {}) {
  document.getElementById('yt-upload-dialog')?.remove();

  const dlg = document.createElement('dialog');
  dlg.id = 'yt-upload-dialog';
  dlg.className = 'yt-modal-dialog yt-upload-dialog';
  dlg.innerHTML = `
    <div class="yt-modal-head">
      <h2>Upload videos</h2>
      <button type="button" class="icon-btn yt-modal-close" aria-label="Close">${icons.close}</button>
    </div>
    <div class="yt-modal-body yt-upload-body">
      <div class="yt-upload-dropzone" id="yt-upload-dropzone">
        <span class="yt-upload-circle">${icons.uploadArrow}</span>
        <p class="yt-upload-lead">Drag and drop video files to upload</p>
        <p class="yt-upload-sub">Your videos will be private until you publish them.</p>
        <label class="yt-upload-select-btn">
          Select files
          <input type="file" id="yt-upload-file" accept="video/mp4,video/webm,video/quicktime" hidden />
        </label>
        <div class="yt-upload-picked" id="yt-upload-picked" hidden></div>
      </div>
      <form class="yt-upload-form" id="yt-upload-form">
        <label class="yt-modal-field">
          <span>Title (required)</span>
          <input type="text" id="yt-upload-title" placeholder="Add a title that describes your video" required maxlength="100" />
        </label>
        <label class="yt-modal-field">
          <span>Description</span>
          <textarea id="yt-upload-desc" rows="2" placeholder="Tell viewers about your video"></textarea>
        </label>
        <label class="yt-modal-field">
          <span>Visibility</span>
          <select id="yt-upload-vis">
            <option value="Private">Private</option>
            <option value="Unlisted">Unlisted</option>
            <option value="Public">Public</option>
          </select>
        </label>
        <div class="yt-modal-actions">
          <button type="button" class="yt-pill-btn secondary" id="yt-upload-cancel">Cancel</button>
          <button type="submit" class="yt-pill-btn primary">Save video</button>
        </div>
      </form>
    </div>
  `;

  document.body.append(dlg);

  let pickedFileName = '';
  let pickedSizeMb = '';
  const dropzone = dlg.querySelector('#yt-upload-dropzone');
  const fileInput = dlg.querySelector('#yt-upload-file');
  const pickedEl = dlg.querySelector('#yt-upload-picked');
  const titleInput = dlg.querySelector('#yt-upload-title');

  const handleFile = (file) => {
    if (!file) return;
    pickedFileName = file.name;
    pickedSizeMb = `${(file.size / (1024 * 1024)).toFixed(1)} MB`;
    pickedEl.hidden = false;
    pickedEl.textContent = `Selected: ${pickedFileName} (${pickedSizeMb})`;
    if (!titleInput.value.trim()) {
      titleInput.value = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
    }
  };

  fileInput.addEventListener('change', () => handleFile(fileInput.files?.[0]));
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('is-dragover');
  });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('is-dragover');
    handleFile(e.dataTransfer?.files?.[0]);
  });

  dlg.querySelector('.yt-modal-close').addEventListener('click', () => dlg.close());
  dlg.querySelector('#yt-upload-cancel').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
  dlg.addEventListener('close', () => dlg.remove());

  dlg.querySelector('#yt-upload-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = titleInput.value.trim();
    if (!title) return;
    const visibility = dlg.querySelector('#yt-upload-vis').value;
    const desc = dlg.querySelector('#yt-upload-desc').value.trim();
    const draft = {
      id: `draft-${Date.now()}`,
      title,
      description: desc,
      visibility,
      fileName: pickedFileName || '',
      sizeLabel: pickedSizeMb || '',
      createdAt: Date.now(),
    };
    storage.addUploadedDraft(draft);
    dlg.close();
    showToast(`Saved "${title}" to Your videos`);
    onUploaded?.(draft);
  });

  dlg.showModal();
}

