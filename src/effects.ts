import puff from "./effects/hearth-puff.png";
import glint from "./effects/brook-glint.png";
import dust from "./effects/road-dust.png";

// Native 30 fps sheets. The pivot is the contact point, in source pixels.
function strip(url: string, width: number, height: number, ox: number, oy: number, count: number) {
  const image = new Image();
  image.src = url;
  return (pen: CanvasRenderingContext2D, age: number, x: number, y: number, mirror = false) => {
    if (!image.naturalWidth) return;
    const frame = Math.floor(age * 30) % count,
      columns = image.naturalWidth / width;
    if (mirror) {
      pen.save();
      pen.translate(x, y);
      pen.scale(-1, 1);
      x = y = 0;
    }
    pen.drawImage(
      image,
      (frame % columns) * width,
      Math.floor(frame / columns) * height,
      width,
      height,
      x - ox,
      y - oy,
      width,
      height,
    );
    if (mirror) pen.restore();
  };
}

export const chimney = strip(puff, 32, 40, 9, 38, 90);
export const ripple = strip(glint, 16, 12, 8, 6, 60);
export const scuff = strip(dust, 22, 12, 16, 9, 12);
