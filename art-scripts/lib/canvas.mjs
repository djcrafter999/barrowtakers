/**
 * A small drawing surface that saves as PNG, for the scripts in art-scripts/.
 * Written for this game; no dependencies. The same drawing gives the same
 * file on every run.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';

/** One PNG chunk: length, type, content, checksum. */
function chunk(type, content) {
  const head = Buffer.alloc(4);
  head.writeUInt32BE(content.length);
  const typed = Buffer.concat([Buffer.from(type, 'latin1'), content]);
  const sum = Buffer.alloc(4);
  sum.writeUInt32BE(crc32(typed));
  return Buffer.concat([head, typed, sum]);
}

export class Canvas {
  constructor(width, height) {
    Object.assign(this, { width, height, data: new Uint8Array(4 * width * height) });
  }

  /** Where a pixel starts in `data`, or -1 outside the canvas. */
  #at(x, y) {
    return x >= 0 && x < this.width && y >= 0 && y < this.height ? 4 * (this.width * y + x) : -1;
  }

  /** Paint one pixel: `#rrggbb`, or `#rrggbbaa` to see through it. Outside the canvas nothing happens. */
  set(x, y, color) {
    const at = this.#at(x, y);
    if (at >= 0) this.data.set(Buffer.from(color.slice(1).padEnd(8, 'f'), 'hex'), at);
  }

  /** A pixel's [red, green, blue, alpha]; empty outside the canvas. */
  get(x, y) {
    const at = this.#at(x, y);
    return at < 0 ? [0, 0, 0, 0] : Array.from(this.data.slice(at, at + 4));
  }

  /** Put the w x h part of `source` at sx, sy here at x, y. Its empty pixels replace what was there. */
  blit(source, sx, sy, w, h, x, y) {
    for (let n = 0; n < w * h; n++) {
      const [dx, dy] = [n % w, Math.floor(n / w)];
      const at = this.#at(x + dx, y + dy);
      if (at >= 0) this.data.set(source.get(sx + dx, sy + dy), at);
    }
  }

  /** Write the canvas to `file` as a PNG of its own size, making the folder. */
  save(file) {
    const stride = 4 * this.width;
    // Each row starts with its filter, 0 for none.
    const rows = Array.from({ length: this.height }, (_, y) => [Buffer.of(0), this.data.subarray(stride * y, stride * (y + 1))]);
    const size = Buffer.alloc(8);
    size.writeUInt32BE(this.width, 0);
    size.writeUInt32BE(this.height, 4);
    const png = [
      Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'),
      chunk('IHDR', Buffer.concat([size, Buffer.of(8, 6, 0, 0, 0)])), // 8 bits a channel, RGBA
      chunk('IDAT', deflateSync(Buffer.concat(rows.flat()))),
      chunk('IEND', Buffer.alloc(0)),
    ];
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, Buffer.concat(png));
    console.log(`${file}: ${this.width}x${this.height}`);
  }
}
