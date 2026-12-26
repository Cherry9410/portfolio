/* Invokes the scoped Daddy Yankee timeline module (timeline / sketch-border / parallax / split)
   on each experience timeline section of the homepage. */
(function () {
  function init() {
    document.querySelectorAll(".experience-source-timeline").forEach(function (scope) {
      // Word-by-word splitting treats Chinese phrases as indivisible blocks,
      // producing awkward line breaks. Let the browser wrap the copy naturally.
      scope.querySelectorAll(".tl_right .u-body-main[data-split]").forEach(function (text) {
        text.removeAttribute("data-split");
      });
      if (window.__daddyYankeeTimelineInit) window.__daddyYankeeTimelineInit(scope);
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
