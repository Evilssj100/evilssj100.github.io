/* Mensajero owner dashboard. Small touches only: every page and every form works without this file.
   Loaded as a file (never inline) because the dashboard runs under a strict content policy. */
(function () {
  "use strict";
  var doc = document;
  var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var each = function (sel, fn, root) { Array.prototype.forEach.call((root || doc).querySelectorAll(sel), fn); };
  var fmt = function (n) { return Math.round(n).toLocaleString("en-US"); };

  /* Numbers on Home count up once, the first time they are seen. The page already shows the final
     number, so nothing is lost if this never runs. */
  function countUp(el) {
    var end = parseInt(el.getAttribute("data-count"), 10);
    var prefix = el.getAttribute("data-prefix") || "";
    if (!(end > 0) || calm) return;
    var start = null, ms = Math.min(1500, 700 + end * 2);
    el.textContent = prefix + "0";
    function frame(t) {
      if (start === null) start = t;
      var p = Math.min(1, (t - start) / ms);
      var eased = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
      el.textContent = prefix + fmt(end * eased);
      if (p < 1) window.requestAnimationFrame(frame);
    }
    window.requestAnimationFrame(frame);
  }
  if ("IntersectionObserver" in window) {
    var seen = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { seen.unobserve(e.target); countUp(e.target); }
      });
    }, { threshold: 0.4 });
    each("[data-count]", function (el) { seen.observe(el); });
  }

  /* Text boxes grow with what is typed, up to the height set in the stylesheet. */
  function grow(el) {
    el.style.height = "auto";
    el.style.height = el.scrollHeight + 2 + "px";
  }
  each("textarea[data-grow]", function (el) {
    grow(el);
    el.addEventListener("input", function () { grow(el); });
  });

  /* The reply box shows how long the text is once it gets long. */
  each("textarea[data-count-chars]", function (el) {
    var out = el.form && el.form.parentNode.querySelector("[data-chars]");
    var max = parseInt(el.getAttribute("maxlength"), 10) || 0;
    if (!out || !max) return;
    var show = function () {
      var n = el.value.length;
      out.textContent = n > 140 ? n + " / " + max : "";
    };
    el.addEventListener("input", show);
    show();
    /* Enter sends on a computer keyboard; Shift+Enter starts a new line. Phones keep Enter as a new line. */
    el.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
        e.preventDefault();
        if (el.value.trim() && el.form.requestSubmit) el.form.requestSubmit();
      }
    });
  });

  /* A form is sent once, even if the button is pressed twice. */
  doc.addEventListener("submit", function (e) {
    var form = e.target;
    if (!form || (form.method || "").toLowerCase() !== "post") return;
    if (form.getAttribute("aria-busy") === "true") { e.preventDefault(); return; }
    form.setAttribute("aria-busy", "true");
    window.setTimeout(function () {
      each("button[type=submit]", function (b) { b.disabled = true; }, form);
    }, 0);
  });
  /* Coming back with the Back button shows the page as it was left: make its forms usable again. */
  window.addEventListener("pageshow", function (e) {
    if (!e.persisted) return;
    each("form[aria-busy]", function (form) {
      form.removeAttribute("aria-busy");
      each("button[type=submit]", function (b) { b.disabled = false; }, form);
    });
  });

  /* A conversation opens at its latest message. */
  var thread = doc.querySelector("[data-thread]");
  if (thread && !window.location.hash) {
    var last = thread.lastElementChild;
    if (last && last.getBoundingClientRect().bottom > window.innerHeight) {
      window.scrollTo(0, doc.documentElement.scrollHeight);
    }
  }

  /* Settings: the preview shows the first text in the tone that is picked. */
  each("[data-tone]", function (set) {
    set.addEventListener("change", function (e) {
      if (e.target.name !== "tone") return;
      each("[data-tone-preview]", function (p) {
        p.hidden = p.getAttribute("data-tone-preview") !== e.target.value;
      }, set);
    });
  });

  /* Admin: copy the sign-in link. */
  each("[data-copy]", function (btn) {
    var target = doc.querySelector(btn.getAttribute("data-copy"));
    var label = btn.querySelector("[data-copy-label]");
    if (!target) return;
    btn.addEventListener("click", function () {
      var text = target.textContent.trim();
      var done = function () {
        if (label) {
          label.textContent = "Copied";
          window.setTimeout(function () { label.textContent = "Copy"; }, 2400);
        }
      };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(done, function () { selectText(target); });
      } else {
        selectText(target);
      }
    });
  });
  function selectText(el) {
    var range = doc.createRange();
    range.selectNodeContents(el);
    var sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }
})();
