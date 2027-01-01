const form = document.querySelector("fieldset");

chrome.storage.sync.get({ font: null, enabled: true }).then(({ font, enabled }) => {
  const current = font ?? (enabled ? "sans" : "marquee");
  form.querySelector(`input[value="${current}"]`).checked = true;
});

form.addEventListener("change", (event) => {
  chrome.storage.sync.set({ font: event.target.value });
});
