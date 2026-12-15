import { submitReport } from './submit-report.js';

const MAX_FILE_SIZE = 10 * 1024 * 1024;

export function setupReport() {
  const dialog = document.querySelector('#report-dialog');
  const form = document.querySelector('#report-form');
  const place = document.querySelector('#report-place');
  const description = document.querySelector('#report-description');
  const status = document.querySelector('#report-status');
  const consent = document.querySelector('#report-consent');
  const credit = document.querySelector('#report-credit');
  const github = document.querySelector('#report-github');
  const saveView = document.querySelector('#report-save-view');
  const ownAccount = () => form.elements.author.value === 'github';
  function showAuthor() {
    const own = ownAccount();
    document.querySelector('#report-by-tour').hidden = own;
    document.querySelector('#report-by-github').hidden = !own;
    github.hidden = own;
    form.querySelector('.report-submit span').textContent = own ? 'Continue to GitHub' : 'Submit report';
    status.textContent = '';
  }
  for (const option of form.querySelectorAll('[name=author]')) option.addEventListener('change', showAuthor);

  const screenshotInput = document.querySelector('#report-screenshot');
  const photosInput = document.querySelector('#report-photos');
  const view = document.querySelector('#report-view');
  const include = document.querySelector('#report-include');
  const photoAction = document.querySelector('.report-drop strong');
  saveView.addEventListener('click', () => {
    saveView.href = view.toDataURL('image/jpeg', .9);
  });
  let needsView = false;
  let screenshot = [];
  let photos = [];
  let submitting = false;

  function showFiles(files, container, remove) {
    container.replaceChildren();
    files.forEach((file, index) => {
      const item = document.createElement('div');
      item.className = 'report-preview';
      const image = document.createElement('img');
      const url = URL.createObjectURL(file);
      image.src = url;
      image.onload = image.onerror = () => URL.revokeObjectURL(url);
      image.alt = file.name;
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = '\u00d7';
      button.setAttribute('aria-label', `Remove ${file.name}`);
      button.addEventListener('click', () => remove(index));
      item.append(image, button);
      container.append(item);
    });
  }

  function renderFiles() {
    view.hidden = screenshot.length > 0;
    photoAction.textContent = photos.length === 3 ? 'Replace photos' : 'Add photos';
    showFiles(screenshot, document.querySelector('#report-screenshot-preview'), () => {
      screenshot = [];
      renderFiles();
    });
    showFiles(photos, document.querySelector('#report-photos-preview'), (index) => {
      photos.splice(index, 1);
      renderFiles();
    });
  }

  function selectFiles(input, limit, setFiles) {
    const files = Array.from(input.files);
    input.value = '';
    if (!files.length) return;
    if (files.length > limit || files.some((file) => !['image/jpeg', 'image/png'].includes(file.type) || file.size > MAX_FILE_SIZE)) {
      status.textContent = `Choose up to ${limit} JPG or PNG ${limit === 1 ? 'file' : 'files'}, each no larger than 10 MB.`;
      return;
    }
    status.textContent = '';
    setFiles(files);
    renderFiles();
  }

  screenshotInput.addEventListener('change', () => {
    selectFiles(screenshotInput, 1, files => {
      include.checked = false;
      screenshot = files;
    });
  });
  photosInput.addEventListener('change', () => {
    const keep = photos.length === 3 ? [] : photos;
    selectFiles(photosInput, 3 - keep.length, files => { photos = [...keep, ...files]; });
  });

  function open() {
    const selected = document.querySelector('#places').selectedOptions[0];
    if (!submitting && !description.value && !include.checked && !photos.length && !screenshot.length) {
      needsView = true;
      include.parentElement.hidden = true;
      status.textContent = '';
      place.value = (selected && selected.value ? selected.textContent : document.querySelector('#title').textContent).trim().slice(0, 100);
    }
    dialog.showModal();
  }
  document.querySelector('#report-open').addEventListener('click', open);
  document.querySelector('#report-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', (event) => event.stopPropagation());
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (!place.value.trim() || !description.value.trim()) {
      status.textContent = 'Please enter a place and describe what looks different.';
      return;
    }
    if (ownAccount()) {
      const url = new URL(github.href);
      url.searchParams.set('title', 'Tour report: ' + place.value.trim());
      url.searchParams.set('difference', place.value.trim() + '\n\n' + description.value.trim());
      window.open(url.href, '_blank', 'noopener,noreferrer');
      status.textContent = 'Finish on GitHub. Your images stay here until you attach them there.';
      return;
    }
    submitting = true;
    for (const control of form.elements) control.disabled = true;
    status.textContent = 'Submitting your report…';
    try {
      let tourImage = screenshot[0] || null;
      if (include.checked && !tourImage) {
        const blob = await new Promise(resolve => view.toBlob(resolve, 'image/jpeg', .9));
        if (!blob) throw new Error('Could not capture this view. Try attaching a screenshot.');
        tourImage = new File([blob], 'tour.jpg', { type: blob.type });
      }
      const url = await submitReport({
        place: place.value.trim(), description: description.value.trim(), consent: consent.checked,
        screenshot: tourImage, photos: [...photos], credit: credit.value.trim(),
      });
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'View your public report on GitHub';
      form.reset();
      showAuthor();
      status.replaceChildren('Issue created. ', link, ' to check your attachments.');
      needsView = true;
      screenshot = [];
      photos = [];
      renderFiles();
    } catch (error) {
      status.textContent = error.message || 'Could not submit the report. Please try again or use the GitHub form below.';
    } finally {
      submitting = false;
      for (const control of form.elements) control.disabled = false;
    }
  });
  let openOnLoad = new URLSearchParams(location.search).get('report') === '1';

  // Copy one rendered frame before WebGL discards it. Only the checkbox opts into sending it.
  return function captureReportView(scene) {
    if (openOnLoad) {
      openOnLoad = false;
      open();
    }
    if (!needsView || !dialog.open || !scene.width || !scene.height) return;
    needsView = false;
    const scale = Math.min(1, 1600 / Math.max(scene.width, scene.height));
    view.width = Math.max(1, Math.round(scene.width * scale));
    view.height = Math.max(1, Math.round(scene.height * scale));
    view.getContext('2d').drawImage(scene, 0, 0, view.width, view.height);
    include.parentElement.hidden = false;
  };
}
