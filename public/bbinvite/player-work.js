/* Shared rendering for the player's own drawing. Nothing is sent off this device. */
(() => {
  'use strict';
  function canvasFor(sketch, picture) {
    const canvas = document.createElement('canvas');
    canvas.width = 1000;
    canvas.height = 650;
    const brush = canvas.getContext('2d');
    brush.fillStyle = '#fff';
    brush.fillRect(0, 0, canvas.width, canvas.height);
    if (picture) {
      const scale = Math.min(canvas.width / picture.width, canvas.height / picture.height);
      const width = picture.width * scale;
      const height = picture.height * scale;
      brush.drawImage(picture, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
    }
    for (const stroke of sketch.strokes) {
      if (!stroke.points.length) continue;
      brush.strokeStyle = brush.fillStyle = stroke.color;
      brush.lineWidth = stroke.width;
      brush.lineCap = brush.lineJoin = 'round';
      const [[x, y], ...rest] = stroke.points;
      brush.beginPath();
      if (rest.length) {
        brush.moveTo(x, y);
        for (const point of rest) brush.lineTo(...point);
        brush.stroke();
      } else {
        brush.arc(x, y, stroke.width / 2, 0, Math.PI * 2);
        brush.fill();
      }
    }
    return canvas;
  }

  async function renderSketch(sketch) {
    if (!sketch?.image && !sketch?.strokes?.some(stroke => stroke.points.length)) return null;
    let picture = null;
    if (sketch.image) {
      picture = new Image();
      picture.src = sketch.image;
      await picture.decode();
    }
    return canvasFor(sketch, picture).toDataURL('image/png');
  }

  window.BBPlayerWork = { renderSketch };
})();
