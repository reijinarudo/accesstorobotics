

/* Scholarship launch switch. Shows the pre-launch copy until the cycle opens,
   then swaps in the open-cycle copy. Elements are marked data-launch="pre" and
   data-launch="post". Nothing to change by hand on launch day. */
(function () {
  var opensAt = new Date('2026-09-01T00:00:00-04:00');
  if (new Date() < opensAt) return;
  var pre = document.querySelectorAll('[data-launch="pre"]');
  var post = document.querySelectorAll('[data-launch="post"]');
  for (var i = 0; i < pre.length; i++) { pre[i].style.display = 'none'; }
  for (var j = 0; j < post.length; j++) { post[j].style.display = ''; }
})();
/* Access to Robotics — minimal interactions */
(function () {
  "use strict";

  /* ---------- Mobile nav toggle ---------- */
  var toggle = document.querySelector(".nav-toggle");
  var list = document.querySelector(".nav-list");
  if (toggle && list) {
    toggle.addEventListener("click", function () {
      var open = list.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    /* Close on link click (mobile) */
    list.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () {
        list.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* ---------- Mark current page in nav ---------- */
  var path = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  document.querySelectorAll(".nav-list a").forEach(function (a) {
    var href = (a.getAttribute("href") || "").toLowerCase();
    if (href === path || (path === "" && href === "index.html") || (path === "index.html" && href === "/")) {
      a.setAttribute("aria-current", "page");
    }
  });

  /* Highlight the group that holds the current page */
  document.querySelectorAll(".has-sub").forEach(function (li) {
    if (li.querySelector('a[aria-current="page"]')) li.querySelector("a").classList.add("is-section");
  });

  /* ---------- Submenus: hover with a mouse, arrow button for touch and keyboard ---------- */
  var subs = document.querySelectorAll(".has-sub");
  function setSub(li, open) {
    li.classList.toggle("is-open", open);
    li.querySelector(".sub-toggle").setAttribute("aria-expanded", open ? "true" : "false");
  }
  subs.forEach(function (li) {
    li.querySelector(".sub-toggle").addEventListener("click", function () {
      var open = !li.classList.contains("is-open");
      subs.forEach(function (x) { setSub(x, x === li && open); });
      li.classList.toggle("is-shut", !open);
    });
    li.addEventListener("mouseenter", function () {
      subs.forEach(function (x) { if (x !== li && window.innerWidth > 980) setSub(x, false); });
    });
    li.addEventListener("mouseleave", function () { li.classList.remove("is-shut"); });
    li.addEventListener("focusout", function (e) {
      if (window.innerWidth > 980 && e.relatedTarget && !li.contains(e.relatedTarget)) setSub(li, false);
    });
    li.querySelectorAll(".sub-list a").forEach(function (a) { a.addEventListener("click", function () { setSub(li, false); }); });
  });
  document.addEventListener("click", function (e) {
    if (!e.target.closest(".has-sub")) subs.forEach(function (li) { setSub(li, false); });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    subs.forEach(function (li) {
      if (li.classList.contains("is-open") && li.contains(document.activeElement)) li.querySelector(".sub-toggle").focus();
      setSub(li, false); if (li.matches(":hover")) li.classList.add("is-shut");
    });
  });

  /* ---------- Scroll reveal ---------- */
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add("is-visible");
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    document.querySelectorAll(".reveal").forEach(function (el) { io.observe(el); });
  } else {
    document.querySelectorAll(".reveal").forEach(function (el) { el.classList.add("is-visible"); });
  }

  /* ---------- Year in footer ---------- */
  var yr = document.querySelector("[data-year]");
  if (yr) yr.textContent = new Date().getFullYear();
})();
