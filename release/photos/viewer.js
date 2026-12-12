(() => {
  const strip = document.getElementById('travel-photos');
  if (!strip) return;
  const items = Array.from(strip.querySelectorAll('a'));
  const viewer = strip.querySelector('dialog');
  const frame = viewer.querySelector('img');
  const caption = viewer.querySelector('strong');
  const titles = items.map(item => item.querySelector('span'));
  const buttons = Array.from(viewer.querySelectorAll('button'));
  const heading = strip.querySelector('h3');
  const credit = viewer.querySelector('small');
  const labels = {
    en: [heading.textContent, ...titles.map(t => t.textContent), ...buttons.map(b => b.getAttribute('aria-label')), credit.textContent],
    fr: ['Photographies de voyage', 'Une prairie alpine', 'Venise depuis le pont', 'Vue sur la vallée en hiver', 'Photographie précédente', 'Photographie suivante', 'Fermer', 'Photographies retouchées avec l’IA'],
    'zh-Hant': ['旅行照片', '高山草甸', '從橋上看威尼斯', '冬日山谷', '上一張照片', '下一張照片', '關閉', '照片經人工智慧修飾'],
    'zh-Hans': ['旅行照片', '高山草甸', '从桥上看威尼斯', '冬日山谷', '上一张照片', '下一张照片', '关闭', '照片经人工智能修饰'],
    fa: ['عکس‌های سفر', 'مرتع کوهستانی', 'ونیز از روی پل', 'چشم‌انداز زمستانی', 'عکس قبلی', 'عکس بعدی', 'بستن', 'عکس‌ها با کمک هوش مصنوعی ویرایش شده‌اند']
  };
  const originalAlts = items.map(item => item.querySelector('img').alt);
  const descriptions = {
    en: originalAlts,
    fr: ['Un groupe est assis en cercle près d’un sentier sous un chalet de montagne.', 'Un bateau passe devant les maisons aux toits de terre cuite sur un canal de Venise.', 'Saul tend le bras vers une vallée enneigée et des sommets éclairés par le soleil.'],
    'zh-Hant': ['一群人在山屋下方的小徑旁圍坐。', '客船沿著威尼斯的運河駛過紅瓦屋頂的房舍。', 'Saul 伸手指向白雪覆蓋的山谷和陽光下的山峰。'],
    'zh-Hans': ['一群人在山屋下方的小径旁围坐。', '客船沿着威尼斯的运河驶过红瓦屋顶的房舍。', 'Saul 伸手指向白雪覆盖的山谷和阳光下的山峰。'],
    fa: ['گروهی کنار راهی باریک، پایین‌تر از کلبه‌ای کوهستانی، حلقه زده‌اند.', 'قایقی مسافربری در یکی از کانال‌های ونیز از مقابل خانه‌هایی با بام‌های سفالی می‌گذرد.', 'سائول به دره‌ای برفی و قله‌های آفتاب‌گیر اشاره می‌کند.']
  };
  let index = 0;
  function language() {
    const lang = document.documentElement.lang;
    const label = labels[lang] || labels.en;
    heading.textContent = label[0];
    titles.forEach((title, i) => {
      title.textContent = label[i + 1];
      const image = items[i].querySelector('img');
      image.alt = (descriptions[lang] || originalAlts)[i];
    });
    buttons.forEach((btn, i) => btn.setAttribute('aria-label', label[i + 4]));
    credit.textContent = label[7];
    if (viewer.open) show(index);
  }
  function show(i) {
    index = (i + items.length) % items.length;
    const item = items[index];
    frame.alt = item.querySelector('img').alt || titles[index].textContent;
    frame.src = item.href;
    caption.textContent = titles[index].textContent;
  }
  language();
  new MutationObserver(language).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
  if (!viewer.showModal) return;
  items.forEach((item, i) => {
    item.setAttribute('aria-haspopup', 'dialog');
    item.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return;
      e.preventDefault();
      show(i);
      viewer.showModal();
    });
  });
  buttons[0].addEventListener('click', () => show(index - 1));
  buttons[1].addEventListener('click', () => show(index + 1));
  buttons[2].addEventListener('click', () => viewer.close());
  viewer.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    e.stopPropagation();
    show(index + (e.key === 'ArrowRight' ? 1 : -1) * (document.dir === 'rtl' ? -1 : 1));
  });
  viewer.addEventListener('click', e => {
    if (e.target !== viewer) return;
    const r = viewer.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) viewer.close();
  });
})();
