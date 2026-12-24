// Paintings are stored larger than they appear. Shrinking one well is the
// slowest thing a frame can do, and a crowd repeats it hundreds of times. So a
// painting is shrunk once for each size it has on screen, and that copy is
// stamped from then on. Small marks that every enemy wears, like the shadow at
// its feet, are kept the same way.
function shrink(source, width, height) {
  const copy = document.createElement('canvas'); copy.width = width; copy.height = height;
  const ink = copy.getContext('2d'); ink.imageSmoothingQuality = 'high';
  ink.drawImage(source, 0, 0, width, height);
  return copy;
}
export function createShelf() {
  const copies = new Map(), marks = new Map();
  let density = 1;
  function fitted(source, wide) {
    // Within a tenth of its own size there is nothing worth shrinking.
    const width = Math.max(1, Math.round(wide * density));
    if (width > source.width * .9) return null;
    let sizes = copies.get(source); if (!sizes) copies.set(source, sizes = new Map());
    let copy = sizes.get(width);
    if (!copy) sizes.set(width, copy = shrink(source, width, Math.max(1, Math.round(source.height * width / source.width))));
    return copy;
  }
  return {
    // Screen pixels per world unit. A new window size starts a new shelf.
    fit(pixels) { if (pixels !== density) { density = pixels; copies.clear(); marks.clear(); } },
    // One mark, painted around its own centre the first time `name` is asked for.
    mark(ctx, name, x, y, width, height, paint) {
      let copy = marks.get(name);
      if (!copy) {
        marks.set(name, copy = document.createElement('canvas'));
        copy.width = Math.ceil(width * density) + 2; copy.height = Math.ceil(height * density) + 2;
        const ink = copy.getContext('2d'); ink.translate(copy.width / 2, copy.height / 2); ink.scale(density, density); paint(ink);
      }
      const m = ctx.getTransform(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(copy, Math.round(m.a * x + m.e - copy.width / 2), Math.round(m.d * y + m.f - copy.height / 2));
      ctx.setTransform(m);
    },
    // `grown` is any scale already applied to the context for this drawing.
    stamp(ctx, source, x, y, width, height, grown = 1) {
      const copy = fitted(source, width * grown), m = ctx.getTransform();
      if (!copy || m.b || m.c || Math.abs(Math.abs(m.a) * width - copy.width) > 1 || Math.abs(m.d * height - copy.height) > 1) {
        // Leaning or squashed for a moment: bend a copy twice the size, so the
        // drawn lines survive it. The quick filter is exact up to a halving.
        ctx.imageSmoothingQuality = 'low';
        ctx.drawImage(copy && fitted(source, width * grown * 2) || source, x, y, width, height); return;
      }
      // Standing straight: land on whole pixels, so nothing is blended away.
      // The foot is placed first; the painting then keeps one offset from it.
      ctx.setTransform(Math.sign(m.a), 0, 0, 1, Math.round(m.e), Math.round(m.f));
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(copy, Math.round(x * Math.abs(m.a)), Math.round(y * m.d));
      ctx.imageSmoothingEnabled = true; ctx.setTransform(m);
    }
  };
}
