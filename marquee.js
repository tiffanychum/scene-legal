// Auto-scrolling screenshot strip: drifts left on a loop and never stops for
// a hovering mouse. Drag it to move it by hand; flick it and it runs ahead,
// then eases back to the normal drift. Driven by `transform` (not
// `scrollLeft`), which stays smooth on iOS Safari. The image set is
// duplicated in the HTML so the loop point is seamless.
(function () {
  var viewport = document.getElementById("shots");
  var track = document.getElementById("shotsTrack");
  if (!viewport || !track) return;

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var DRIFT = reduceMotion ? 0 : 34; // px per second when left alone
  var MAX_FLICK = 3000; // px per second
  var EASE = 0.9; // seconds; how slowly a flick settles back to the drift

  var offset = 0; // current position; track sits at translateX(-offset)
  var loop = 0; // distance from one image to its copy in the second set
  var velocity = DRIFT;
  var pointerId = null; // set while dragging
  var lastX = 0;
  var lastMove = 0;
  var lastTs = null;

  function measure() {
    var images = track.querySelectorAll("img");
    var middle = images.length / 2;
    loop = images.length > 1 ? images[middle].offsetLeft - images[0].offsetLeft : 0;
  }

  function moveBy(px) {
    offset += px;
    if (loop > 0) offset = ((offset % loop) + loop) % loop;
    track.style.transform = "translateX(" + -offset + "px)";
  }

  viewport.addEventListener("pointerdown", function (e) {
    if (pointerId !== null || (e.pointerType === "mouse" && e.button !== 0)) return;
    pointerId = e.pointerId;
    lastX = e.clientX;
    lastMove = e.timeStamp;
    velocity = 0;
    try { viewport.setPointerCapture(e.pointerId); } catch (_) {}
  });

  viewport.addEventListener("pointermove", function (e) {
    if (e.pointerId !== pointerId) return;
    var dx = lastX - e.clientX;
    var dt = Math.max(e.timeStamp - lastMove, 1) / 1000;
    lastX = e.clientX;
    lastMove = e.timeStamp;
    moveBy(dx);
    // Smoothed, so one jittery event doesn't decide the flick.
    velocity = velocity * 0.6 + (dx / dt) * 0.4;
  });

  function release(e) {
    if (e.pointerId !== pointerId) return;
    pointerId = null;
    // Held still before letting go, or no motion wanted: no flick.
    if (reduceMotion || e.type === "pointercancel" || e.timeStamp - lastMove > 100) velocity = DRIFT;
    velocity = Math.max(-MAX_FLICK, Math.min(MAX_FLICK, velocity));
  }
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (name) {
    viewport.addEventListener(name, release);
  });

  // Sideways swipe on a trackpad. Up and down still scrolls the page.
  viewport.addEventListener("wheel", function (e) {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    moveBy(e.deltaX);
  }, { passive: false });

  window.addEventListener("resize", measure);
  window.addEventListener("load", measure);
  track.querySelectorAll("img").forEach(function (img) {
    img.addEventListener("load", measure);
  });
  measure();

  function frame(ts) {
    if (lastTs !== null && pointerId === null && loop > 0) {
      var dt = Math.min((ts - lastTs) / 1000, 0.1);
      velocity = DRIFT + (velocity - DRIFT) * Math.exp(-dt / EASE);
      moveBy(velocity * dt);
    }
    lastTs = ts;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
