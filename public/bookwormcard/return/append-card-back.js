(function (root) {
  'use strict';

  async function appendCardBack(frontBytes, backBytes, pdfLib) {
    const front = await pdfLib.PDFDocument.load(frontBytes);
    const back = await pdfLib.PDFDocument.load(backBytes);
    if (front.getPageCount() !== 1 || back.getPageCount() !== 1) {
      throw Error('Choose one card front on a single page.');
    }
    const first = front.getPage(0);
    const size = first.getSize();
    if (Math.abs(size.width - 595.28) > 2 || Math.abs(size.height - 841.89) > 2
      || first.getRotation().angle % 360 !== 0) {
      throw Error('Choose a portrait A4 card front. You can print the blank back on its own for other cards.');
    }
    const [newPage] = await front.copyPages(back,[0]);
    front.addPage(newPage);
    // This download uses our own known blank Card Back with top-level text fields.
    // Page copying alone moves widgets without registering them in the form.
    const namedBackFields = back.getForm().getFields();
    if (namedBackFields.length) {
      const form = front.getForm();
      const used = new Set(form.getFields().map(field => field.getName()));
      const expected = new Set(namedBackFields.map(field => field.getName()));
      const annots = newPage.node.Annots();
      if (!annots) {
        throw Error('The card back fields do not match the blank template.');
      }
      const fields = [];
      for (let i = 0; i < annots.size(); i += 1) {
        const ref = annots.get(i);
        const widget = front.context.lookup(ref, pdfLib.PDFDict);
        if (String(widget.get(pdfLib.PDFName.of('Subtype'))) !== '/Widget') continue;
        const title = widget.get(pdfLib.PDFName.of('T'));
        const name = title && title.decodeText();
        if (widget.get(pdfLib.PDFName.of('Parent'))
          || !expected.delete(name) || used.has(name)) {
          throw Error('The card back fields would conflict with this front. Keep your original.');
        }
        fields.push([ref, widget]);
      }
      if (expected.size) throw Error('Some card back fields could not be preserved.');
      const name = key => pdfLib.PDFName.of(key);
      const ensureDict = (parent, key) => {
        const found = parent.lookupMaybe(name(key), pdfLib.PDFDict);
        if (found) return found;
        const made = front.context.obj({});
        parent.set(name(key), made);
        return made;
      };
      const fonts = ensureDict(ensureDict(form.acroForm.dict, 'DR'), 'Font');
      let fontKey = 'BBNotesFont';
      while (fonts.has(name(fontKey))) fontKey += 'X';
      fonts.set(name(fontKey), (await front.embedFont(pdfLib.StandardFonts.Helvetica)).ref);
      for (const [ref, widget] of fields) {
        const da = widget.get(name('DA'));
        if (!da || !/\/Helv(?=\s)/.test(da.decodeText())) throw Error('The card back text settings did not match the blank template.');
        widget.set(name('DA'), pdfLib.PDFString.of(da.decodeText().replace(/\/Helv(?=\s)/g, '/' + fontKey)));
        widget.set(name('P'), newPage.ref);
        form.acroForm.addField(ref);
      }
    }
    front.catalog.getOrCreateViewerPreferences().setDuplex(pdfLib.Duplex.DuplexFlipLongEdge);
    return front.save({updateFieldAppearances:false});
  }

  if (typeof module !== 'undefined') module.exports = {appendCardBack};
  root.BookwormCardBack = {appendCardBack};
  if (typeof document === 'undefined') return;
  const chooser = document.querySelector('#existing-front');
  const action = document.querySelector('#append-back');
  const status = document.querySelector('#append-status');
  if (!chooser || !action || !status) return;
  chooser.addEventListener('change', () => {
    action.disabled = !chooser.files.length;
    status.textContent = '';
  });
  action.addEventListener('click', async () => {
    const [file] = chooser.files;
    if (!file) return;
    action.disabled = true;
    status.textContent = 'Adding the reverse to your card…';
    try {
      const response = await fetch('card-back.pdf?v=20261128-r11');
      if (!response.ok) throw Error('The blank card back could not be opened.');
      const contents = await appendCardBack(await file.arrayBuffer(),await response.arrayBuffer(),root.PDFLib);
      const url = URL.createObjectURL(new Blob([contents],{type:'application/pdf'}));
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name.replace(/\.pdf$/i,'') + '-two-sided.pdf';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      status.textContent = 'The PDF has your existing front and a fillable Adventure Notes back.';
    } catch (error) {
      status.textContent = error.message || 'This PDF could not be opened. Keep your original.';
    } finally {
      action.disabled = !chooser.files.length;
    }
  });
})(typeof window === 'undefined' ? globalThis : window);
