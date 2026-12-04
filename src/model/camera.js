// The camera: which part of a big area the screen shows. No p5 drawing calls, so Jasmine can
// test it without a canvas.
//
// x, y is the world pixel that sits at the top-left corner of the screen. The camera tries to
// keep the player in the middle of the screen, but it stops as soon as the edge of the area
// lines up with the edge of the screen, so the view never shows anything outside the area.
// An area smaller than the screen (on either axis) is centered on that axis instead.

// The view sits on whole screen pixels, so the art stays sharp: with a world drawn pixelsPerUnit
// times bigger than its pixels, that is a multiple of 1 / pixelsPerUnit of a world pixel. A target
// that moves in smaller steps than that (a player walking diagonally) would drift back and forth
// across the middle of the screen as the view snaps, so the camera also remembers how far the
// snapped view is from the exact one (gapX, gapY): draw whatever the camera follows shifted by
// that much and it stays perfectly still on the screen, while the world scrolls past it.

class Camera {
  constructor(viewWidth, viewHeight, pixelsPerUnit = 1) {
    this.viewWidth = viewWidth;
    this.viewHeight = viewHeight;
    this.pixelsPerUnit = pixelsPerUnit;
    this.x = 0;
    this.y = 0;
    this.gapX = 0; // snapped x minus the exact x, while the camera is following (else 0)
    this.gapY = 0;
  }

  // Centers the view on the pixel (targetX, targetY), then keeps it inside bounds, which is
  // anything with x, y, width and height (a Room works). Only whole screen pixels, so tiles never
  // land between two screen pixels.
  follow(targetX, targetY, bounds) {
    const across = Camera.placeAxis(targetX - this.viewWidth / 2, bounds.x, bounds.width, this.viewWidth, this.pixelsPerUnit);
    const down = Camera.placeAxis(targetY - this.viewHeight / 2, bounds.y, bounds.height, this.viewHeight, this.pixelsPerUnit);
    this.x = across.snapped;
    this.y = down.snapped;
    this.gapX = across.snapped - across.exact;
    this.gapY = down.snapped - down.exact;
  }

  // Back to the top-left of the screen, for areas that fit on one screen and don't scroll.
  reset() {
    this.x = 0;
    this.y = 0;
    this.gapX = 0;
    this.gapY = 0;
  }

  // Where the view's left (or top) edge goes on one axis. wanted is where it would go to center
  // on the target; start and size describe the area, and view is the screen's size.
  static clampAxis(wanted, start, size, view, pixelsPerUnit = 1) {
    return Camera.placeAxis(wanted, start, size, view, pixelsPerUnit).snapped;
  }

  // Like clampAxis, but also says where the edge would go without snapping: { snapped, exact }.
  // The two are the same unless the camera is following the target on this axis, because an area
  // that is stopped at its edge, or centered, does not move with the target.
  static placeAxis(wanted, start, size, view, pixelsPerUnit = 1) {
    const snap = (value) => Math.round(value * pixelsPerUnit) / pixelsPerUnit;
    if (size <= view) {
      const centered = snap(start + (size - view) / 2);
      return { snapped: centered, exact: centered };
    }
    const first = start;
    const last = start + size - view;
    if (wanted <= first || wanted >= last) {
      const stopped = snap(Math.min(Math.max(wanted, first), last));
      return { snapped: stopped, exact: stopped };
    }
    return { snapped: snap(wanted), exact: wanted };
  }
}
