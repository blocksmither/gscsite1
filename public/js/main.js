/* Thimar Foods — scroll orchestration, nav, forms */
(function () {
  "use strict";

  var prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReduced) document.documentElement.classList.add("no-motion");

  document.getElementById("year").textContent = new Date().getFullYear();

  /* ---------- Loader ---------- */
  var loader = document.getElementById("loader");
  function hideLoader() {
    if (loader && !loader.classList.contains("done")) loader.classList.add("done");
  }
  window.addEventListener("load", function () { setTimeout(hideLoader, 350); });
  setTimeout(hideLoader, 4000); // never trap the user

  /* ---------- Header state ---------- */
  var header = document.getElementById("siteHeader");
  var stickyCta = document.getElementById("stickyCta");
  function onScrollState() {
    var y = window.scrollY;
    header.classList.toggle("scrolled", y > 40);
    if (stickyCta) stickyCta.classList.toggle("show", y > window.innerHeight * 0.7);
  }
  window.addEventListener("scroll", onScrollState, { passive: true });
  onScrollState();

  /* ---------- Mobile nav ---------- */
  var navToggle = document.getElementById("navToggle");
  navToggle.addEventListener("click", function () {
    var open = document.body.classList.toggle("nav-open");
    navToggle.setAttribute("aria-expanded", open ? "true" : "false");
  });

  /* ---------- GSAP setup ---------- */
  var hasGsap = typeof gsap !== "undefined" && typeof ScrollTrigger !== "undefined";
  if (hasGsap) {
    gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);
    document.documentElement.classList.add("gsap-scroll");
  }

  /* ---------- Anchor scrolling ---------- */
  document.querySelectorAll("[data-scroll]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      var id = a.getAttribute("href");
      if (!id || id.charAt(0) !== "#") return;
      var target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      document.body.classList.remove("nav-open");
      navToggle.setAttribute("aria-expanded", "false");
      if (hasGsap && !prefersReduced) {
        gsap.to(window, { duration: 1.1, ease: "power3.inOut", scrollTo: { y: target, offsetY: 70 } });
      } else {
        target.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth" });
      }
    });
  });

  /* ---------- Scene bridge ---------- */
  var noopScene = { setSpotlight: function () {}, setScroll: function () {}, setFieldVisible: function () {} };
  function sceneApi() { var s = window.THIMAR_SCENE; return (s && s.setFieldVisible) ? s : noopScene; }
  var lastY = window.scrollY;
  window.addEventListener("scroll", function () {
    var y = window.scrollY;
    sceneApi().setScroll(y, y - lastY);
    lastY = y;
  }, { passive: true });

  if (!hasGsap || prefersReduced) {
    // graceful fallback: show everything, no pinned scenes
    document.querySelectorAll(".reveal").forEach(function (el) { el.style.opacity = 1; el.style.transform = "none"; });
    document.querySelectorAll(".hero-title .line > span").forEach(function (el) { el.style.transform = "none"; });
    document.querySelectorAll("[data-count]").forEach(function (el) { el.textContent = el.getAttribute("data-count"); });
    document.querySelectorAll(".sig-step").forEach(function (el) { el.classList.add("is-active"); });
  } else {
    /* ---------- Hero intro ---------- */
    var intro = gsap.timeline({ delay: 0.35 });
    intro
      .to(".hero-title .line > span", { y: 0, duration: 1.05, ease: "power4.out", stagger: 0.12 })
      .to(".hero .reveal", { opacity: 1, y: 0, duration: 0.8, ease: "power3.out", stagger: 0.12 }, "-=0.6")
      .from(".floater", { opacity: 0, scale: 0.6, rotation: -20, duration: 1.2, ease: "back.out(1.6)", stagger: 0.15 }, "-=0.9");

    /* Floaters: idle bob + scroll parallax + mouse drift */
    document.querySelectorAll(".floater").forEach(function (el, i) {
      gsap.to(el, { y: "+=26", rotation: i % 2 ? 7 : -7, duration: 3 + i, ease: "sine.inOut", yoyo: true, repeat: -1 });
      gsap.to(el, {
        yPercent: -40 * parseFloat(el.dataset.depth || 1),
        ease: "none",
        scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: 0.6 },
      });
    });
    window.addEventListener("pointermove", function (e) {
      var dx = (e.clientX / window.innerWidth - 0.5);
      var dy = (e.clientY / window.innerHeight - 0.5);
      document.querySelectorAll(".floater").forEach(function (el) {
        var d = parseFloat(el.dataset.depth || 1);
        gsap.to(el, { x: dx * 30 * d, rotationY: dx * 14 * d, rotationX: -dy * 10 * d, duration: 1.2, ease: "power2.out" });
      });
    }, { passive: true });

    /* ---------- Generic reveals ---------- */
    gsap.utils.toArray(".section-head, .story-copy > *, .channel-card, .contact-line, .panel, .craft-badges .badge, .map-wrap").forEach(function (el) {
      gsap.from(el, {
        opacity: 0, y: 44, duration: 0.9, ease: "power3.out",
        scrollTrigger: { trigger: el, start: "top 88%" },
      });
    });

    /* ---------- Story tilt frame ---------- */
    var tiltFrame = document.getElementById("storyTilt");
    if (tiltFrame) {
      gsap.fromTo(tiltFrame,
        { rotationY: -22, rotationX: 6, y: 60 },
        { rotationY: 14, rotationX: -4, y: -30, ease: "none",
          scrollTrigger: { trigger: ".story", start: "top bottom", end: "bottom top", scrub: 0.8 } });
    }

    /* ---------- Stat counters ---------- */
    gsap.utils.toArray("[data-count]").forEach(function (el) {
      var target = parseInt(el.getAttribute("data-count"), 10);
      var obj = { v: 0 };
      gsap.to(obj, {
        v: target, duration: 1.6, ease: "power2.out",
        scrollTrigger: { trigger: el, start: "top 90%" },
        onUpdate: function () { el.textContent = Math.round(obj.v); },
      });
    });

    /* ---------- Products: pinned horizontal scroll (desktop) ---------- */
    ScrollTrigger.matchMedia({
      "(min-width: 821px)": function () {
        var track = document.getElementById("productsTrack");
        var pin = document.getElementById("productsPin");
        var getDist = function () { return Math.max(track.scrollWidth - window.innerWidth + 120, 0); };
        var horiz = gsap.to(track, {
          x: function () { return -getDist(); },
          ease: "none",
          scrollTrigger: {
            trigger: "#products",
            pin: pin,
            scrub: 0.7,
            start: "top top",
            end: function () { return "+=" + (getDist() + window.innerHeight * 0.3); },
            invalidateOnRefresh: true,
          },
        });
        // cards swing in 3D as they travel
        gsap.utils.toArray(".product-card").forEach(function (card) {
          gsap.fromTo(card,
            { rotationY: 32, scale: 0.92, transformPerspective: 900 },
            { rotationY: -6, scale: 1, ease: "none",
              scrollTrigger: { trigger: card, containerAnimation: horiz, start: "left 105%", end: "right 10%", scrub: true } });
        });
      },
    });

    /* ---------- Signature: pinned 360° tub ---------- */
    var steps = document.querySelectorAll(".sig-step");
    ScrollTrigger.create({
      trigger: "#signature",
      pin: "#signaturePin",
      scrub: true,
      start: "top top",
      end: "+=220%",
      onUpdate: function (self) {
        sceneApi().setSpotlight(self.progress);
        var idx = Math.min(Math.floor(self.progress * 3), 2);
        steps.forEach(function (s, i) { s.classList.toggle("is-active", i === idx); });
      },
      onLeave: function () { sceneApi().setSpotlight(1); },
      onLeaveBack: function () { sceneApi().setSpotlight(0); },
    });

    /* ---------- Craft video: subtle scale ---------- */
    gsap.fromTo("#craftVideo", { scale: 1.18 }, {
      scale: 1, ease: "none",
      scrollTrigger: { trigger: "#craft", start: "top bottom", end: "bottom top", scrub: 0.6 },
    });

    /* ---------- Ambient 3D field: hide over copy-heavy light sections ---------- */
    var lightZones = 0;
    [".story", ".partner", ".contact"].forEach(function (sel) {
      ScrollTrigger.create({
        trigger: sel,
        start: "top 45%",
        end: "bottom 55%",
        onToggle: function (self) {
          lightZones += self.isActive ? 1 : -1;
          sceneApi().setFieldVisible(lightZones <= 0);
        },
      });
    });

    /* ---------- Active nav link ---------- */
    ["story", "products", "signature", "partner", "contact"].forEach(function (id) {
      ScrollTrigger.create({
        trigger: "#" + id,
        start: "top 55%",
        end: "bottom 45%",
        onToggle: function (self) {
          var link = document.querySelector('.site-nav a[href="#' + id + '"]');
          if (link) link.classList.toggle("active", self.isActive);
        },
      });
    });
  }

  /* ---------- Product card mouse tilt ---------- */
  if (window.matchMedia("(hover: hover)").matches && !prefersReduced) {
    document.querySelectorAll(".product-card").forEach(function (card) {
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5;
        var py = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = "perspective(900px) rotateY(" + px * 10 + "deg) rotateX(" + -py * 8 + "deg) translateZ(6px)";
      });
      card.addEventListener("pointerleave", function () { card.style.transform = ""; });
    });
  }

  /* ---------- "Add to quote" ---------- */
  var quoteProducts = document.getElementById("quoteProducts");
  document.querySelectorAll(".add-quote").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var name = btn.closest(".product-card").getAttribute("data-product");
      var current = quoteProducts.value.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
      if (current.indexOf(name) === -1) current.push(name);
      quoteProducts.value = current.join(", ");
      btn.textContent = "Added ✓";
      setTimeout(function () { btn.textContent = "Add to quote"; }, 1800);
      var partner = document.getElementById("partner");
      if (hasGsap && !prefersReduced) {
        gsap.to(window, { duration: 1.2, ease: "power3.inOut", scrollTo: { y: partner, offsetY: 60 } });
      } else {
        partner.scrollIntoView({ behavior: "smooth" });
      }
    });
  });

  /* ---------- Forms ---------- */
  function wireForm(form, type) {
    if (!form) return;
    var status = form.querySelector(".form-status");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      var data = { formType: type };
      new FormData(form).forEach(function (v, k) { data[k] = v; });
      var btn = form.querySelector('button[type="submit"]');
      var label = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Sending…";
      status.className = "form-status";
      status.textContent = "";
      fetch("/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
        .then(function (r) { if (!r.ok) throw new Error("bad status"); return r.json(); })
        .then(function () {
          status.textContent = type === "quote"
            ? "Thank you! Our sales team will reply within one working day."
            : "Message sent — we’ll get back to you shortly.";
          status.classList.add("ok");
          form.reset();
        })
        .catch(function () {
          status.textContent = "Something went wrong. Please email us directly at info@Thimar-foods.com.";
          status.classList.add("err");
        })
        .then(function () {
          btn.disabled = false;
          btn.textContent = label;
        });
    });
  }
  wireForm(document.getElementById("quoteForm"), "quote");
  wireForm(document.getElementById("contactForm"), "contact");
})();
