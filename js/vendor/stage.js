/* Parallax Studio · vanilla JS. Use a classic script so file:// works. */
(function (world) {
  'use strict';
  const clamp = v => Math.max(0, Math.min(1, v));
  const ease = v => (v = clamp(v), v * v * (3 - 2 * v));
  const mix = (a, b, f) => a + (b - a) * f;
  // A pure multi-channel curve. Keys are [progress, x, y, ...].
  // Freeze the first/last values outside the supplied interval.
  function track(keys, easing = ease) {
    if (!Array.isArray(keys) || keys.length < 2 || typeof easing !== 'function' ||
        keys.some((row,i) => !Array.isArray(row) || row.length < 2 ||
          row.length !== keys[0].length || !row.every(Number.isFinite) ||
          (i && row[0] <= keys[i-1][0]))) {
      throw TypeError('track: provide ordered [progress, ...values] rows of the same length');
    }
    const stops = keys.map(row => row.slice());
    return value => {
      if (!Number.isFinite(value)) throw TypeError('track: progress must be finite');
      const i = stops.findIndex(key => key[0] >= value);
      if (i < 1) return stops[i < 0 ? stops.length-1 : 0].slice(1);
      const a = stops[i-1], b = stops[i];
      const f = easing((value-a[0])/(b[0]-a[0]));
      return a.slice(1).map((x,j) => mix(x,b[j+1],f));
    };
  }
  world.ParallaxStudio = {track};
})(window);

