/**
 * Shared toast notification helper used across the persistent shell and all views.
 */

let toastTimer = null;

export function showToast(message, action = null) {
  const toast = document.getElementById('toast');
  if (!toast) return;

  clearTimeout(toastTimer);
  toast.innerHTML = '';

  const text = document.createElement('span');
  text.textContent = message;
  toast.append(text);

  if (action && typeof action.onClick === 'function') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'yt-toast-action';
    btn.textContent = action.label;
    btn.addEventListener('click', () => {
      toast.hidden = true;
      clearTimeout(toastTimer);
      action.onClick();
    });
    toast.append(btn);
  }

  toast.hidden = false;
  toastTimer = window.setTimeout(() => {
    toast.hidden = true;
  }, action ? 5200 : 3000);
}

