/* ============================================================
   Sanlier Mahaguay — Portfolio
   Shared behaviour for every page. Each feature checks for its
   elements first, so it safely does nothing where they are absent.
   ============================================================ */

(function () {
  "use strict";

  /* ---------- Mobile navigation ---------- */

  const menuToggle = document.querySelector(".menu-toggle");
  const navMenu = document.querySelector(".nav-menu");

  function closeMenu(returnFocus) {
    if (!navMenu || !menuToggle || !navMenu.classList.contains("is-open")) {
      return;
    }

    navMenu.classList.remove("is-open");
    menuToggle.setAttribute("aria-expanded", "false");

    if (returnFocus) {
      menuToggle.focus();
    }
  }

  if (menuToggle && navMenu) {
    menuToggle.addEventListener("click", function () {
      const isOpen = navMenu.classList.toggle("is-open");
      menuToggle.setAttribute("aria-expanded", String(isOpen));
    });

    navMenu.addEventListener("click", function (event) {
      const link = event.target.closest("a");
      if (link && window.matchMedia("(max-width: 860px)").matches) {
        closeMenu(false);
      }
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        closeMenu(true);
      }
    });

    window.addEventListener("resize", function () {
      if (!window.matchMedia("(max-width: 860px)").matches) {
        closeMenu(false);
      }
    });
  }

  /* ---------- Theme switcher ---------- */

  const THEMES = ["brutal", "minimal", "motion"];
  const THEME_NAMES = { brutal: "Bold", minimal: "Minimal", motion: "Motion" };
  const rootElement = document.documentElement;

  function currentTheme() {
    const theme = rootElement.getAttribute("data-theme");
    return THEMES.indexOf(theme) !== -1 ? theme : "brutal";
  }

  function syncThemeSwitcher(theme) {
    const switcher = document.querySelector("[data-theme-switch]");
    const cycle = document.querySelector("[data-theme-cycle]");
    const cycleLabel = cycle ? cycle.querySelector(".theme-cycle-label") : null;
    const cycleIcons = cycle ? Array.from(cycle.querySelectorAll("svg")) : [];
    const name = THEME_NAMES[theme] || "Bold";

    if (switcher) {
      switcher.querySelectorAll("[data-theme-option]").forEach(function (option) {
        const active = option.getAttribute("data-theme-option") === theme;
        option.setAttribute("aria-checked", String(active));
        option.tabIndex = active ? 0 : -1;
      });
    }

    if (cycle) {
      cycle.setAttribute("aria-label", "Change theme, current: " + name);
      if (cycleLabel) cycleLabel.textContent = name;
      cycleIcons.forEach(function (icon) {
        const cls = (typeof icon.className === "string" ? icon.className : (icon.getAttribute("class") || ""));
        const iconTheme = cls.indexOf("--brutal") !== -1 ? "brutal"
          : cls.indexOf("--minimal") !== -1 ? "minimal"
          : cls.indexOf("--motion") !== -1 ? "motion" : "";
        icon.hidden = iconTheme !== theme;
      });
    }
  }

  function applyTheme(nextTheme) {
    if (THEMES.indexOf(nextTheme) === -1 || nextTheme === currentTheme()) {
      return;
    }
    rootElement.classList.add("is-theme-switching");
    rootElement.setAttribute("data-theme", nextTheme);
    syncThemeSwitcher(nextTheme);
    try {
      if (nextTheme === "motion") {
        window.__motionPlayPreloader = true;
      } else {
        sessionStorage.removeItem("motionPlayPreloader");
      }
    } catch (error) {}
    try {
      localStorage.setItem("theme", nextTheme);
    } catch (error) {
      /* Storage can be unavailable (private mode); the theme still applies. */
    }
    window.setTimeout(function () {
      rootElement.classList.remove("is-theme-switching");
    }, 300);
    document.dispatchEvent(new CustomEvent("themechange", { detail: { theme: nextTheme } }));
  }

  const themeSwitcher = document.querySelector("[data-theme-switch]");
  if (themeSwitcher) {
    syncThemeSwitcher(currentTheme());
    themeSwitcher.addEventListener("click", function (event) {
      const option = event.target.closest("[data-theme-option]");
      if (!option) return;
      applyTheme(option.getAttribute("data-theme-option"));
    });
    themeSwitcher.addEventListener("keydown", function (event) {
      const options = Array.from(themeSwitcher.querySelectorAll("[data-theme-option]"));
      const currentIndex = options.findIndex(function (option) {
        return option.getAttribute("aria-checked") === "true";
      });
      let nextIndex = currentIndex;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        nextIndex = Math.min(options.length - 1, currentIndex + 1);
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        nextIndex = Math.max(0, currentIndex - 1);
      } else if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = options.length - 1;
      } else if (event.key === "Enter" || event.key === " ") {
        return;
      } else {
        return;
      }
      event.preventDefault();
      const nextOption = options[nextIndex];
      if (nextOption) {
        nextOption.focus();
        applyTheme(nextOption.getAttribute("data-theme-option"));
      }
    });
  }

  const themeCycle = document.querySelector("[data-theme-cycle]");
  if (themeCycle) {
    syncThemeSwitcher(currentTheme());
    themeCycle.addEventListener("click", function () {
      const nextTheme = THEMES[(THEMES.indexOf(currentTheme()) + 1) % THEMES.length];
      applyTheme(nextTheme);
    });
  }

  /* ---------- Lazy motion module ---------- */

  const MOTION_LIBS = [
    { src: "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js", key: "gsap", global: "gsap" },
    { src: "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js", key: "scrolltrigger", global: "ScrollTrigger" },
    { src: "https://cdn.jsdelivr.net/npm/lenis@1.1.13/dist/lenis.min.js", key: "lenis", global: "Lenis" },
    { src: "https://cdn.jsdelivr.net/npm/split-type@0.3.4/umd/index.min.js", key: "splittype", global: "SplitType" }
  ];

  const motionState = { status: "idle", token: 0 };

  function loadScriptOnce(src, key, globalName) {
    return new Promise(function (resolve, reject) {
      if (globalName && window[globalName]) {
        resolve();
        return;
      }
      const existing = document.querySelector('script[data-motion-lib="' + key + '"]');
      if (existing) {
        if (existing.dataset.loaded === "true") {
          resolve();
          return;
        }
        existing.addEventListener("load", function () { resolve(); });
        existing.addEventListener("error", function () { reject(new Error(src)); });
        return;
      }
      const script = document.createElement("script");
      script.src = src;
      script.async = false;
      script.dataset.motionLib = key;
      script.addEventListener("load", function () {
        script.dataset.loaded = "true";
        resolve();
      });
      script.addEventListener("error", function () {
        script.remove();
        reject(new Error(src));
      });
      document.head.appendChild(script);
    });
  }

  function loadMotionModule() {
    if (window.MotionModule) {
      return Promise.resolve();
    }
    return loadScriptOnce("motion.js", "motionmodule", "MotionModule");
  }

  function loadMotion() {
    if (motionState.status === "ready" || motionState.status === "loading") {
      return;
    }
    const token = ++motionState.token;
    motionState.status = "loading";
    document.documentElement.classList.remove("motion-css-fallback");

    let chain = Promise.resolve();
    MOTION_LIBS.forEach(function (lib) {
      chain = chain.then(function () {
        return loadScriptOnce(lib.src, lib.key, lib.global);
      });
    });
    chain.then(function () {
      return loadMotionModule();
    }).then(function () {
      if (motionState.token !== token || currentTheme() !== "motion") {
        return;
      }
      if (window.MotionModule && typeof window.MotionModule.init === "function") {
        window.MotionModule.init();
        motionState.status = "ready";
      }
    }).catch(function () {
      if (motionState.token !== token) {
        return;
      }
      motionState.status = "failed";
      document.documentElement.classList.add("motion-css-fallback");
    });
  }

  function teardownMotion() {
    motionState.token++;
    if (motionState.status === "ready" && window.MotionModule && typeof window.MotionModule.destroy === "function") {
      window.MotionModule.destroy();
    }
    motionState.status = "idle";
    document.documentElement.classList.remove("motion-css-fallback");
  }

  document.addEventListener("themechange", function (event) {
    if (event.detail && event.detail.theme === "motion") {
      loadMotion();
    } else {
      teardownMotion();
    }
  });

  if (currentTheme() !== "motion") {
    try {
      sessionStorage.removeItem("motionPlayPreloader");
    } catch (error) {}
  }

  if (currentTheme() === "motion") {
    loadMotion();
  }

  /* ---------- Stack tabs ---------- */

  const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
  const panels = Array.from(document.querySelectorAll('[role="tabpanel"]'));

  if (tabs.length && panels.length === tabs.length) {
    function activateTab(index, focusTab) {
      tabs.forEach(function (tab, position) {
        const active = position === index;
        tab.setAttribute("aria-selected", String(active));
        tab.tabIndex = active ? 0 : -1;
        panels[position].hidden = !active;
      });

      if (focusTab) {
        tabs[index].focus();
      }
    }

    tabs.forEach(function (tab, index) {
      tab.addEventListener("click", function () {
        activateTab(index, false);
      });

      tab.addEventListener("keydown", function (event) {
        let target = null;

        if (event.key === "ArrowRight" || event.key === "ArrowDown") {
          target = (index + 1) % tabs.length;
        } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
          target = (index - 1 + tabs.length) % tabs.length;
        } else if (event.key === "Home") {
          target = 0;
        } else if (event.key === "End") {
          target = tabs.length - 1;
        }

        if (target !== null) {
          event.preventDefault();
          activateTab(target, true);
        }
      });
    });

    activateTab(Math.max(0, tabs.findIndex(function (tab) {
      return tab.getAttribute("aria-selected") === "true";
    })), false);
  }

  /* ---------- Project filters ---------- */

  const filterButtons = Array.from(document.querySelectorAll(".filter"));
  const projectCards = Array.from(document.querySelectorAll("[data-category]"));

  if (filterButtons.length && projectCards.length) {
    filterButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        const filter = button.dataset.filter;

        filterButtons.forEach(function (item) {
          item.setAttribute("aria-pressed", String(item === button));
        });

        projectCards.forEach(function (card) {
          const categories = (card.dataset.category || "").split(" ");
          const matches = filter === "all" || categories.indexOf(filter) !== -1;
          card.hidden = !matches;
        });
      });
    });
  }

  /* ---------- Gallery lightbox ---------- */

  const lightbox = document.getElementById("lightbox");
  const galleryItems = Array.from(document.querySelectorAll(".gallery-item"));

  if (lightbox && galleryItems.length) {
    const lightboxTitle = document.getElementById("lightbox-title");
    const lightboxCaption = document.getElementById("lightbox-caption");
    const closeButton = lightbox.querySelector(".lightbox-close");
    let lastFocused = null;

    const lightboxPhoto = document.getElementById("lightbox-photo");

    function openLightbox(item) {
      lastFocused = item;

      if (lightboxTitle) {
        lightboxTitle.textContent = item.dataset.title || "Photo";
      }

      if (lightboxCaption) {
        lightboxCaption.textContent = item.dataset.caption || "";
      }

      if (lightboxPhoto) {
        const img = item.querySelector("img.gallery-photo");
        if (img) {
          lightboxPhoto.innerHTML = "<img src=\"" + img.getAttribute("src") + "\" alt=\"" + (img.getAttribute("alt") || "") + "\">";
        } else {
          lightboxPhoto.textContent = "Your photo here";
        }
      }

      lightbox.hidden = false;
      document.body.classList.add("no-scroll");

      if (closeButton) {
        closeButton.focus();
      }
    }

    function closeLightbox() {
      if (lightbox.hidden) {
        return;
      }

      if (lightboxPhoto) {
        lightboxPhoto.textContent = "Your photo here";
      }

      lightbox.hidden = true;
      document.body.classList.remove("no-scroll");

      if (lastFocused) {
        lastFocused.focus();
        lastFocused = null;
      }
    }

    galleryItems.forEach(function (item) {
      item.addEventListener("click", function () {
        openLightbox(item);
      });
    });

    if (closeButton) {
      closeButton.addEventListener("click", closeLightbox);
    }

    lightbox.addEventListener("click", function (event) {
      if (event.target === lightbox) {
        closeLightbox();
      }
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !lightbox.hidden) {
        closeLightbox();
      }
    });
  }

  /* ---------- Contact form validation ---------- */

  const form = document.getElementById("contact-form");

  if (form) {
    const nameInput = document.getElementById("name");
    const emailInput = document.getElementById("email");
    const messageInput = document.getElementById("message");
    const status = document.getElementById("form-status");
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    function setFieldState(input, isValid, message) {
      if (!input) {
        return isValid;
      }

      const field = input.closest(".field");
      const error = field ? field.querySelector(".field-error") : null;

      if (field) {
        field.classList.toggle("has-error", !isValid);
      }

      if (error) {
        error.textContent = isValid ? "" : message;
      }

      input.setAttribute("aria-invalid", String(!isValid));
      return isValid;
    }

    function validateName() {
      const value = nameInput ? nameInput.value.trim() : "";
      return setFieldState(nameInput, value.length >= 2, "Please enter your name (at least 2 characters).");
    }

    function validateEmail() {
      const value = emailInput ? emailInput.value.trim() : "";
      if (!value) {
        return setFieldState(emailInput, false, "Please enter your email address.");
      }
      return setFieldState(emailInput, emailPattern.test(value), "Please enter a valid email, like name@example.com.");
    }

    function validateMessage() {
      const value = messageInput ? messageInput.value.trim() : "";
      return setFieldState(messageInput, value.length >= 10, "Please write at least 10 characters.");
    }

    if (nameInput) {
      nameInput.addEventListener("input", function () {
        if (nameInput.closest(".field").classList.contains("has-error")) {
          validateName();
        }
      });
    }

    if (emailInput) {
      emailInput.addEventListener("input", function () {
        if (emailInput.closest(".field").classList.contains("has-error")) {
          validateEmail();
        }
      });
    }

    if (messageInput) {
      messageInput.addEventListener("input", function () {
        if (messageInput.closest(".field").classList.contains("has-error")) {
          validateMessage();
        }
      });
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();

      const nameOk = validateName();
      const emailOk = validateEmail();
      const messageOk = validateMessage();

      if (!nameOk || !emailOk || !messageOk) {
        if (status) {
          status.textContent = "Almost there — please fix the highlighted fields.";
          status.classList.remove("is-success");
        }

        const firstInvalid = form.querySelector('[aria-invalid="true"]');
        if (firstInvalid) {
          firstInvalid.focus();
        }
        return;
      }

      if (status) {
        status.textContent =
          "Thanks, " + nameInput.value.trim().split(" ")[0] +
          "! This static demo can't send email, so please reach me at sanliermahaguay@gmail.com.";
        status.classList.add("is-success");
      }

      form.reset();

      [nameInput, emailInput, messageInput].forEach(function (input) {
        if (input) {
          input.removeAttribute("aria-invalid");
        }
      });
    });
  }

  /* ---------- Back to top ---------- */

  const topButton = document.getElementById("back-to-top");

  if (topButton) {
    topButton.addEventListener("click", function () {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    });
  }
})();
