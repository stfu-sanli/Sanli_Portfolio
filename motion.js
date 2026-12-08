/* ============================================================
   MOTION MODULE
   Loaded lazily by script.js only while data-theme="motion".
   Exposes window.MotionModule = { init, destroy }.
   ============================================================ */

(function () {
  "use strict";

  var state = null;

  function q(sel) {
    return document.querySelector(sel);
  }

  function qa(sel) {
    return Array.from(document.querySelectorAll(sel));
  }

  function make(tag, cls) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    return node;
  }

  function removeNode(node) {
    try {
      if (node && node.parentNode) node.parentNode.removeChild(node);
    } catch (error) {}
  }

  function trackNode(node) {
    if (node && state) state.nodes.push(node);
  }

  function on(target, type, handler, options) {
    if (!target) return;
    target.addEventListener(type, handler, options);
    if (state) state.listeners.push({ target: target, type: type, handler: handler, options: options });
  }

  function shouldPlayPreloader() {
    try {
      if (window.__motionPlayPreloader) {
        window.__motionPlayPreloader = false;
        return true;
      }
    } catch (error) {}

    try {
      var navEntry = performance.getEntriesByType("navigation")[0];
      if (navEntry && navEntry.type === "reload") {
        return true;
      }
    } catch (error) {}

    try {
      if (sessionStorage.getItem("motionPlayPreloader") === "1") {
        sessionStorage.removeItem("motionPlayPreloader");
        return document.documentElement.getAttribute("data-theme") === "motion";
      }
    } catch (error) {}

    try {
      if (document.documentElement.getAttribute("data-theme") !== "motion") {
        sessionStorage.removeItem("motionPlayPreloader");
      }
    } catch (error) {}

    return false;
  }

  function init() {
    if (state) return;
    var gsap = window.gsap;
    var ScrollTrigger = window.ScrollTrigger;
    if (!gsap || !ScrollTrigger) return;

    gsap.registerPlugin(ScrollTrigger);

    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    state = {
      ctx: null,
      mm: null,
      lenis: null,
      tick: null,
      listeners: [],
      nodes: [],
      splits: [],
      observer: null,
      marqueeTl: null,
      resizeTimer: null,
      resizeObserver: null,
      preloaderTl: null,
      preloaderTimer: null,
      preloaderNode: null,
      contentNode: null,
      progressRaf: 0,
      scheduleProgress: null,
      updateProgress: null,
      cursorRaf: 0,
      cursorMoveHandler: null,
      navbar: document.querySelector(".navbar"),
      reduced: reduce
    };

    if (reduce) {
      return;
    }

    var orbs = make("div", "motion-orbs");
    orbs.setAttribute("aria-hidden", "true");
    for (var i = 1; i <= 3; i++) {
      orbs.appendChild(make("span", "motion-orb motion-orb--" + i));
    }
    document.body.appendChild(orbs);
    trackNode(orbs);

    var progress = make("div", "motion-progress");
    progress.setAttribute("aria-hidden", "true");
    document.body.appendChild(progress);
    trackNode(progress);


    state.ctx = gsap.context(function () {
      state.mm = gsap.matchMedia();
      state.mm.add(
        {
          reduce: "(prefers-reduced-motion: reduce)",
          fine: "(hover: hover) and (pointer: fine)"
        },
        function (context) {
          var conditions = (context && context.conditions) || {};
          if (conditions.reduce) return;
          buildFull(!!conditions.fine);
        }
      );
    });

    function buildFull(isFine) {
      var navbar = state.navbar;
      var navLinks = document.querySelector(".nav-links");
      var indicator = null;

      if (navLinks) {
        indicator = make("span", "motion-nav-indicator");
        indicator.setAttribute("aria-hidden", "true");
        navLinks.appendChild(indicator);
        trackNode(indicator);

        var activeLink = navLinks.querySelector('.nav-link[aria-current="page"]');

        var moveIndicator = function (link) {
          if (!link || !indicator) return;
          gsap.to(indicator, {
            x: link.offsetLeft + 13,
            width: Math.max(12, link.offsetWidth - 26),
            opacity: 1,
            duration: 0.45,
            ease: "power3.out"
          });
        };

        gsap.set(indicator, { width: 20, opacity: 0 });
        moveIndicator(activeLink);

        qa(".nav-link").forEach(function (link) {
          on(link, "mouseenter", function () {
            moveIndicator(link);
          });
        });
        on(navLinks, "mouseleave", function () {
          moveIndicator(activeLink);
        });
        on(window, "resize", function () {
          moveIndicator(activeLink);
        });
      }

      var lastY = window.scrollY || 0;
      function onScrollY(y) {
        if (!navbar) return;
        navbar.classList.toggle("is-glass", y > 40);
        var goingDown = y > lastY;
        if (y > 160 && goingDown) {
          navbar.classList.add("is-hidden");
        } else if (!goingDown || y < 160) {
          navbar.classList.remove("is-hidden");
        }
        lastY = y;
      }

      on(window, "scroll", function () {
        onScrollY(window.scrollY);
      }, { passive: true });

      var progressBar = document.querySelector(".motion-progress");
      if (progressBar) {
        progressBar.style.transform = "scaleX(0)";
        var updateProgress = function () {
          var max = (document.documentElement.scrollHeight || 0) - window.innerHeight;
          var progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
          progressBar.style.transform = "scaleX(" + progress + ")";
        };
        var scheduleProgress = function () {
          if (state.progressRaf) return;
          state.progressRaf = window.requestAnimationFrame(function () {
            state.progressRaf = 0;
            updateProgress();
          });
        };
        on(window, "scroll", scheduleProgress, { passive: true });
        on(window, "resize", function () {
          updateProgress();
        });
        if (window.ResizeObserver) {
          var ro = new ResizeObserver(function () {
            updateProgress();
          });
          ro.observe(document.body);
          state.resizeObserver = ro;
        }
        state.scheduleProgress = scheduleProgress;
        state.updateProgress = updateProgress;
        updateProgress();
      }

      var heroEl = document.querySelector(".hero");
      var heroTitle = heroEl ? heroEl.querySelector("h1") : null;

      function pageEnter() {
        var curtain = make("div", "motion-curtain");
        curtain.setAttribute("aria-hidden", "true");
        document.body.appendChild(curtain);
        trackNode(curtain);
        gsap.set(curtain, { yPercent: 0 });
        gsap.to(curtain, {
          yPercent: -100,
          duration: 0.7,
          ease: "power3.inOut",
          onComplete: function () {
            removeNode(curtain);
          }
        });
      }

      function runPreloader(done) {
        var pre = make("div", "motion-preloader");
        pre.setAttribute("aria-hidden", "true");
        var inner = make("div", "motion-preloader-inner");
        var mark = make("div", "motion-preloader-mark");
        mark.textContent = "S";
        var count = make("div", "motion-preloader-count");
        count.textContent = "0%";
        var bar = make("div", "motion-preloader-bar");
        var fill = make("span");
        bar.appendChild(fill);
        inner.appendChild(mark);
        inner.appendChild(count);
        inner.appendChild(bar);
        pre.appendChild(inner);
        document.body.appendChild(pre);
        trackNode(pre);
        state.preloaderNode = pre;
        document.documentElement.classList.add("motion-loading");
        document.documentElement.style.overflow = "hidden";
        document.body.style.overflow = "hidden";

        var content = document.querySelector("main") || document.querySelector(".page");
        if (content) {
          content.style.opacity = "0";
          state.contentNode = content;
        }

        var counter = { v: 0 };
        var tl = gsap.timeline({
          onComplete: function () {
            if (state && state.preloaderTimer) {
              clearTimeout(state.preloaderTimer);
              state.preloaderTimer = null;
            }
            removeNode(pre);
            document.documentElement.classList.remove("motion-loading");
            document.documentElement.style.overflow = "";
            document.body.style.overflow = "";
            if (content) content.style.opacity = "";
            if (typeof done === "function") done();
          }
        });
        state.preloaderTl = tl;
        tl.to(counter, {
          v: 100,
          duration: 0.9,
          ease: "power2.inOut",
          onUpdate: function () {
            count.textContent = Math.round(counter.v) + "%";
            fill.style.transform = "scaleX(" + counter.v / 100 + ")";
          }
        })
          .to(pre, { yPercent: -100, duration: 0.6, ease: "power3.inOut" }, "+=0.05");

        state.preloaderTimer = setTimeout(function () {
          try {
            if (tl) tl.kill();
          } catch (error) {}
          removeNode(pre);
          document.documentElement.classList.remove("motion-loading");
          document.documentElement.style.overflow = "";
          document.body.style.overflow = "";
          if (content) content.style.opacity = "";
          if (typeof done === "function") done();
        }, 3000);
      }

      function heroReveal() {
        if (!heroTitle) return;
        var timeline = gsap.timeline({ defaults: { ease: "expo.out" } });

        if (window.SplitType) {
          var label = heroTitle.textContent.trim();
          heroTitle.setAttribute("aria-label", label);
          var split = new window.SplitType(heroTitle, { types: "lines,words,chars" });
          state.splits.push(split);

          heroTitle.querySelectorAll(".line").forEach(function (line) {
            line.style.overflow = "hidden";
          });
          heroTitle.querySelectorAll(".char").forEach(function (char) {
            char.setAttribute("aria-hidden", "true");
          });
          gsap.set(heroTitle.querySelectorAll(".char"), { yPercent: 110 });

          timeline.to(heroTitle.querySelectorAll(".char"), {
            yPercent: 0,
            duration: 1.2,
            stagger: 0.02,
            ease: "expo.out"
          }, 0.1);
        }

        var kicker = heroEl.querySelector(".hero-kicker");
        var lead = heroEl.querySelector(".hero-lead");
        var buttons = heroEl ? heroEl.querySelectorAll(".btn-row .btn") : [];
        var photo = heroEl ? heroEl.querySelector(".photo-frame") : null;

        if (kicker) timeline.from(kicker, { opacity: 0, y: 18, duration: 0.8 }, 0.1);
        if (lead) timeline.from(lead, { opacity: 0, y: 18, duration: 0.9 }, 0.7);
        if (buttons && buttons.length) timeline.from(buttons, { opacity: 0, y: 18, duration: 0.8, stagger: 0.08 }, 0.85);
        if (photo) {
          timeline.fromTo(
            photo,
            { clipPath: "inset(0% 0% 100% 0%)", scale: 1.15, opacity: 0.4 },
            { clipPath: "inset(0% 0% 0% 0%)", scale: 1, opacity: 1, duration: 1.2 },
            0.6
          );
        }

        var heroPhoto = document.querySelector(".hero-photo");
        if (heroPhoto) {
          gsap.to(heroPhoto, {
            y: -60,
            ease: "none",
            scrollTrigger: {
              trigger: ".hero",
              start: "top top",
              end: "bottom top",
              scrub: true
            }
          });
        }
      }

      if (shouldPlayPreloader()) {
        runPreloader(function () {
          heroReveal();
        });
      } else {
        heroReveal();
      }

      on(document, "click", function (event) {
        if (!(event.target instanceof Element)) return;

        var topButton = event.target.closest("#back-to-top");
        if (topButton) {
          event.preventDefault();
          event.stopImmediatePropagation();
          window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }

        var hashLink = event.target.closest('a[href^="#"]');
        if (hashLink) {
          var id = hashLink.getAttribute("href");
          if (id && id.length > 1) {
            var target = document.querySelector(id);
            if (target) {
              event.preventDefault();
              window.scrollTo({ top: Math.max(0, target.getBoundingClientRect().top + window.scrollY - 84), behavior: "smooth" });
            }
          }
          return;
        }

        var link = event.target.closest("a[href]");
        if (!link) return;
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;

        var href = link.getAttribute("href");
        if (!href || href.charAt(0) === "#" || href.indexOf("mailto:") === 0 || href.indexOf("tel:") === 0) return;
        if (link.target === "_blank" || link.hasAttribute("download")) return;

        var url;
        try {
          url = new URL(link.href, window.location.href);
        } catch (error) {
          return;
        }
        if (url.origin !== window.location.origin) return;

        var isLogo = !!link.closest(".logo");
        if (isLogo) {
          var currentFile = (window.location.pathname.split("/").pop() || "index.html");
          var isHome = currentFile === "" || currentFile === "index.html";
          if (isHome) {
            event.preventDefault();
            event.stopImmediatePropagation();
            window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
            if (!document.querySelector(".motion-preloader")) {
              runPreloader(function () {
                heroReveal();
              });
            }
            return;
          }
          try {
            sessionStorage.setItem("motionPlayPreloader", "1");
          } catch (error) {}
        }

        if (url.pathname === window.location.pathname && url.hash) return;

        event.preventDefault();
        var curtain = make("div", "motion-curtain");
        curtain.setAttribute("aria-hidden", "true");
        document.body.appendChild(curtain);
        trackNode(curtain);
        gsap.set(curtain, { yPercent: 100 });
        gsap.to(curtain, {
          yPercent: 0,
          duration: 0.55,
          ease: "power3.inOut",
          onComplete: function () {
            window.location.href = url.href;
          }
        });
      }, true);

      var revealTargets = qa(".page-head, .card, .project-card, .gallery-item, .timeline li, .info-item, .stack-card").filter(function (element) {
        return !element.closest("[hidden]");
      });
      gsap.set(revealTargets, { opacity: 0, y: 26 });
      ScrollTrigger.batch(revealTargets, {
        start: "top 88%",
        once: true,
        onEnter: function (batch) {
          gsap.to(batch, {
            opacity: 1,
            y: 0,
            duration: 0.9,
            ease: "expo.out",
            stagger: 0.08,
            overwrite: true
          });
        }
      });

      var bioTitle = document.getElementById("bio-title");
      var bioCard = bioTitle ? bioTitle.closest(".card") : null;
      if (bioCard && window.SplitType) {
        var bioWords = [];
        Array.from(bioCard.querySelectorAll("p")).forEach(function (paragraph) {
          if (paragraph.closest(".tags-row")) return;
          var split = new window.SplitType(paragraph, { types: "words" });
          state.splits.push(split);
          if (split.words) {
            split.words.forEach(function (word) {
              bioWords.push(word);
            });
          }
        });
        if (bioWords.length) {
          var styles = getComputedStyle(document.documentElement);
          var muted = (styles.getPropertyValue("--muted") || "#A09CA8").trim();
          var ink = (styles.getPropertyValue("--ink") || "#F5F2EA").trim();
          gsap.set(bioWords, { color: muted });
          gsap.to(bioWords, {
            color: ink,
            stagger: 0.1,
            ease: "none",
            scrollTrigger: {
              trigger: bioCard,
              start: "top 78%",
              end: "bottom 60%",
              scrub: true
            }
          });
        }
      }

      qa(".gallery-item").forEach(function (item) {
        gsap.to(item, {
          y: item.getBoundingClientRect ? (Array.prototype.indexOf.call(qa(".gallery-item"), item) % 2 ? -18 : 18) : 0,
          ease: "none",
          scrollTrigger: {
            trigger: item,
            start: "top bottom",
            end: "bottom top",
            scrub: true
          }
        });
      });

      var orbNodes = qa(".motion-orb");
      if (orbNodes.length) {
        gsap.to(orbNodes, {
          y: -90,
          stagger: 20,
          ease: "none",
          scrollTrigger: {
            trigger: document.body,
            start: 0,
            end: "max",
            scrub: true
          }
        });
      }

      if (isFine) {
        var cursor = make("div", "motion-cursor");
        cursor.setAttribute("aria-hidden", "true");
        var dot = make("div", "motion-cursor-dot");
        var ring = make("div", "motion-cursor-ring");
        var ringInner = make("div", "motion-cursor-ring-inner");
        var cursorLabel = make("span", "motion-cursor-label");
        cursorLabel.textContent = "View";
        ringInner.appendChild(cursorLabel);
        ring.appendChild(ringInner);
        cursor.appendChild(dot);
        cursor.appendChild(ring);
        document.body.appendChild(cursor);
        trackNode(cursor);

        var cursorX = 0;
        var cursorY = 0;
        var cursorVisible = false;

        var onPointerMove = function (event) {
          if (event.pointerType && event.pointerType !== "mouse" && event.pointerType !== "") return;
          cursorX = event.clientX;
          cursorY = event.clientY;
          if (!cursorVisible) {
            cursorVisible = true;
            dot.style.opacity = "1";
            ring.style.opacity = "1";
            document.documentElement.classList.add("motion-cursor-on");
          }
        };
        on(window, "pointermove", onPointerMove, { passive: true });
        state.cursorMoveHandler = onPointerMove;

        var cursorLoop = function () {
          if (cursorVisible) {
            var t = "translate3d(" + cursorX + "px, " + cursorY + "px, 0)";
            dot.style.transform = t;
            ring.style.transform = t;
          }
          state.cursorRaf = window.requestAnimationFrame(cursorLoop);
        };
        state.cursorRaf = window.requestAnimationFrame(cursorLoop);

        on(document, "pointerover", function (event) {
          if (!(event.target instanceof Element)) return;
          var card = event.target.closest(".project-card, .gallery-item");
          var input = event.target.closest("input, textarea");
          var interactive = event.target.closest("a, button, [role='button']");
          cursor.classList.remove("is-link", "is-card", "is-input");
          if (card) {
            cursor.classList.add("is-card");
          } else if (input) {
            cursor.classList.add("is-input");
          } else if (interactive) {
            cursor.classList.add("is-link");
          }
        });

        on(document, "pointerout", function (event) {
          if (!(event.target instanceof Element)) return;
          var card = event.target.closest(".project-card, .gallery-item");
          var input = event.target.closest("input, textarea");
          var interactive = event.target.closest("a, button, [role='button']");
          if (!card && !input && !interactive) return;
          var related = event.relatedTarget;
          if (related instanceof Element) {
            if (card && related.closest(".project-card, .gallery-item") === card) return;
            if (input && related.closest("input, textarea") === input) return;
            if (interactive && related.closest("a, button, [role='button']") === interactive) return;
          }
          cursor.classList.remove("is-link", "is-card", "is-input");
        });
      }

      if (isFine) {
        qa(".btn--blue, .btn--green, .btn-hire, .theme-switch-option").forEach(function (button) {
          var xTo = gsap.quickTo(button, "x", { duration: 0.4, ease: "power3" });
          var yTo = gsap.quickTo(button, "y", { duration: 0.4, ease: "power3" });
          on(button, "mousemove", function (event) {
            var rect = button.getBoundingClientRect();
            xTo((event.clientX - (rect.left + rect.width / 2)) * 0.22);
            yTo((event.clientY - (rect.top + rect.height / 2)) * 0.22);
          });
          on(button, "mouseleave", function () {
            gsap.to(button, { x: 0, y: 0, duration: 0.7, ease: "elastic.out(1, 0.4)" });
          });
        });
      }

      if (isFine) {
        qa(".project-card, .info-item").forEach(function (card) {
          var glow = make("span", "motion-tilt-glow");
          glow.setAttribute("aria-hidden", "true");
          card.appendChild(glow);
          trackNode(glow);
          card.classList.add("motion-tilt");
          gsap.set(card, { transformPerspective: 900 });

          var rotateX = gsap.quickTo(card, "rotationX", { duration: 0.5, ease: "power2.out" });
          var rotateY = gsap.quickTo(card, "rotationY", { duration: 0.5, ease: "power2.out" });

          on(card, "pointermove", function (event) {
            if (event.pointerType && event.pointerType !== "mouse") return;
            var rect = card.getBoundingClientRect();
            var px = (event.clientX - rect.left) / rect.width;
            var py = (event.clientY - rect.top) / rect.height;
            rotateY((px - 0.5) * 12);
            rotateX((0.5 - py) * 12);
            card.style.setProperty("--mx", (px * 100) + "%");
            card.style.setProperty("--my", (py * 100) + "%");
            card.classList.add("is-tilting");
          });

          on(card, "pointerleave", function () {
            card.classList.remove("is-tilting");
            gsap.to(card, { rotationX: 0, rotationY: 0, duration: 0.8, ease: "elastic.out(1, 0.5)" });
          });
        });
      }

      var tabs = document.querySelector(".tabs");
      if (tabs) {
        var badges = qa(".stack-card h3").map(function (heading) {
          return heading.textContent.trim();
        }).filter(Boolean);

        if (badges.length) {
          var marquee = make("div", "motion-marquee");
          marquee.setAttribute("aria-hidden", "true");
          var track = make("div", "motion-marquee-track");

          function buildSet() {
            var set = make("div", "motion-marquee-set");
            badges.forEach(function (name) {
              var item = make("span", "motion-marquee-item");
              item.textContent = name;
              set.appendChild(item);
            });
            return set;
          }

          track.appendChild(buildSet());
          track.appendChild(buildSet());
          marquee.appendChild(track);
          tabs.parentNode.insertBefore(marquee, tabs);
          trackNode(marquee);

          var loop = gsap.to(track, {
            xPercent: -50,
            duration: 24,
            ease: "none",
            repeat: -1
          });
          state.marqueeTl = loop;

          on(marquee, "mouseenter", function () {
            loop.pause();
          });
          on(marquee, "mouseleave", function () {
            loop.play();
          });

          ScrollTrigger.create({
            onUpdate: function (self) {
              var velocity = Math.min(Math.abs(self.getVelocity()) / 2500, 2.5);
              loop.timeScale(1 + velocity);
            }
          });
        }
      }

      qa(".tab").forEach(function (tab) {
        on(tab, "click", function () {
          var panelId = tab.getAttribute("aria-controls");
          var panel = panelId ? document.getElementById(panelId) : null;
          if (panel) {
            gsap.fromTo(
              panel,
              { opacity: 0, y: 14 },
              { opacity: 1, y: 0, duration: 0.55, ease: "expo.out", overwrite: true, clearProps: "opacity,transform" }
            );
          }
        });
      });

      var aboutGrid = document.querySelector(".about-grid");
      if (aboutGrid) {
        var statsData = [
          { value: 3, label: "Years learning" },
          { value: 12, label: "Projects built" },
          { value: 18, label: "Technologies" }
        ];
        var stats = make("div", "motion-stats");
        statsData.forEach(function (item) {
          var card = make("div", "motion-stat");
          var number = make("div", "motion-stat-number");
          number.textContent = "0";
          var label = make("span", "motion-stat-label");
          label.textContent = item.label;
          card.appendChild(number);
          card.appendChild(label);
          stats.appendChild(card);
          item.element = number;
        });
        aboutGrid.parentNode.insertBefore(stats, aboutGrid);
        trackNode(stats);

        statsData.forEach(function (item) {
          var counter = { v: 0 };
          gsap.to(counter, {
            v: item.value,
            duration: 1.2,
            ease: "power2.out",
            scrollTrigger: {
              trigger: stats,
              start: "top 85%",
              once: true
            },
            onUpdate: function () {
              item.element.textContent = Math.round(counter.v);
            }
          });
        });
      }

      qa(".timeline").forEach(function (list) {
        var line = make("span", "motion-timeline-line");
        line.setAttribute("aria-hidden", "true");
        list.appendChild(line);
        trackNode(line);
        gsap.fromTo(
          line,
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: "none",
            scrollTrigger: {
              trigger: list,
              start: "top 80%",
              end: "bottom 70%",
              scrub: true
            }
          }
        );
      });

      qa(".filter").forEach(function (button) {
        on(button, "click", function () {
          var cards = qa(".project-card").filter(function (card) {
            return !card.hidden;
          });
          gsap.fromTo(
            cards,
            { opacity: 0, scale: 0.96 },
            {
              opacity: 1,
              scale: 1,
              duration: 0.5,
              ease: "power3.out",
              stagger: 0.04,
              overwrite: true,
              clearProps: "scale"
            }
          );
        });
      });

      var lightbox = document.getElementById("lightbox");
      if (lightbox && window.MutationObserver) {
        var panel = lightbox.querySelector(".lightbox-panel");
        var observer = new MutationObserver(function () {
          if (lightbox.hidden) return;
          if (panel) {
            gsap.fromTo(
              panel,
              { opacity: 0, scale: 0.94, y: 14 },
              { opacity: 1, scale: 1, y: 0, duration: 0.55, ease: "expo.out" }
            );
          }
          gsap.fromTo(lightbox, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power2.out" });
        });
        observer.observe(lightbox, { attributes: true, attributeFilter: ["hidden"] });
        state.observer = observer;
      }

      on(document, "visibilitychange", function () {
        if (document.hidden) {
          gsap.ticker.sleep();
          if (state.marqueeTl) state.marqueeTl.pause();
        } else {
          gsap.ticker.wake();
          if (state.marqueeTl) state.marqueeTl.play();
          ScrollTrigger.refresh();
        }
      });

      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () {
          ScrollTrigger.refresh();
        });
      }
      on(window, "load", function () {
        ScrollTrigger.refresh();
      });

      on(window, "resize", function () {
        if (!state || !state.splits.length) return;
        clearTimeout(state.resizeTimer);
        state.resizeTimer = setTimeout(function () {
          state.splits.forEach(function (split) {
            try {
              split.revert();
            } catch (error) {}
          });
          state.splits.length = 0;
          if (heroTitle) {
            gsap.set(heroTitle, { clearProps: "all" });
            heroTitle.removeAttribute("aria-label");
          }
          ScrollTrigger.refresh();
        }, 250);
      });
    }
  }

  function destroy() {
    if (!state) return;
    var current = state;
    state = null;

    current.listeners.forEach(function (entry) {
      try {
        entry.target.removeEventListener(entry.type, entry.handler, entry.options);
      } catch (error) {}
    });

    if (current.observer) {
      try {
        current.observer.disconnect();
      } catch (error) {}
    }

    if (current.marqueeTl) {
      try {
        current.marqueeTl.kill();
      } catch (error) {}
    }

    if (current.preloaderTimer) {
      try {
        clearTimeout(current.preloaderTimer);
      } catch (error) {}
    }

    if (current.preloaderTl) {
      try {
        current.preloaderTl.kill();
      } catch (error) {}
    }

    if (current.preloaderNode) {
      removeNode(current.preloaderNode);
    }

    document.documentElement.style.overflow = "";
    document.body.style.overflow = "";
    document.documentElement.classList.remove("motion-loading");
    if (current.contentNode) {
      try {
        current.contentNode.style.opacity = "";
      } catch (error) {}
    }

    if (current.progressRaf) {
      try {
        window.cancelAnimationFrame(current.progressRaf);
      } catch (error) {}
    }

    if (current.cursorRaf) {
      try {
        window.cancelAnimationFrame(current.cursorRaf);
      } catch (error) {}
    }

    if (current.resizeObserver) {
      try {
        current.resizeObserver.disconnect();
      } catch (error) {}
    }

    current.splits.forEach(function (split) {
      try {
        split.revert();
      } catch (error) {}
    });

    if (current.lenis) {
      try {
        current.lenis.destroy();
      } catch (error) {}
    }

    if (current.tick && window.gsap) {
      try {
        window.gsap.ticker.remove(current.tick);
      } catch (error) {}
    }

    if (window.gsap) {
      try {
        window.gsap.ticker.wake();
      } catch (error) {}
    }

    if (current.mm) {
      try {
        current.mm.revert();
      } catch (error) {}
    }

    if (current.ctx) {
      try {
        current.ctx.revert();
      } catch (error) {}
    }

    if (window.ScrollTrigger) {
      try {
        window.ScrollTrigger.getAll().forEach(function (trigger) {
          trigger.kill();
        });
      } catch (error) {}
    }

    document.documentElement.classList.remove("motion-cursor-on", "motion-loading");
    document.body.classList.remove("motion-locked");

    var progressBar = document.querySelector(".motion-progress");
    if (progressBar) {
      try {
        progressBar.style.removeProperty("transform");
        progressBar.style.removeProperty("will-change");
      } catch (error) {}
    }

    current.nodes.forEach(function (node) {
      if (!node) return;
      if (Array.isArray(node)) {
        node.forEach(removeNode);
      } else {
        removeNode(node);
      }
    });

    qa(".project-card, .info-item").forEach(function (card) {
      card.style.removeProperty("--mx");
      card.style.removeProperty("--my");
      card.classList.remove("motion-tilt", "is-tilting");
    });
  }

  window.MotionModule = {
    init: init,
    destroy: destroy
  };
})();