const modulePath = /\/(?:modules|private-modules)\/(\d+)(?:\/|$)/;
const moduleMatch = globalThis.location?.pathname.match(modulePath) ??
  globalThis.document?.querySelector('base[href]')?.href.match(modulePath);
if (!moduleMatch) throw new Error('The lesson route is required to select its QR code.');
export const seminarSchoolsUrl = `https://seminarschools.com/modules/${moduleMatch[1]}/`;
const qrUrl = new URL(`qr/module-${moduleMatch[1]}.png`, import.meta.url);

export async function loadSeminarQr() {
  const response = await fetch(qrUrl);
  if (!response.ok) throw new Error('The Seminar Schools QR could not be loaded.');
  return response.blob();
}

export async function appendClipboardQr(container) {
  const qr = await loadSeminarQr();
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(qr);
  });
  const image = document.createElement('img');
  image.src = dataUrl;
  image.width = 72;
  image.height = 72;
  image.alt = `Open lesson ${moduleMatch[1]}`;
  const link = document.createElement('a');
  link.href = seminarSchoolsUrl;
  link.textContent = seminarSchoolsUrl;
  const footer = document.createElement('p');
  footer.append(image, document.createElement('br'), link);
  container.append(footer);
}
