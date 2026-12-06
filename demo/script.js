// @ts-nocheck
import PositionObserver from "../src/index";

const querySelector = (selector, scope = document) => scope.querySelector(selector);
const querySelectorAll = (selector, scope = document) =>
  Array.from(scope.querySelectorAll(selector));

const inspectorState = {
  source: null,
  entries: [],
  top: "0px",
  left: "0px",
  rootWidth: 0,
  rootHeight: 0,
  intersecting: "false",
  updates: {
    tooltip: 0,
    "scroll-spy": 0,
    "root-scope": 0,
  },
};

const setText = (scope, key, value) => {
  const element = querySelector(`[data-inspector="${key}"]`, scope);
  if (element) element.textContent = value;
};

const emitDemoState = (event) => {
  const { source, entries, rootElement } = event;

  inspectorState.source = source;
  inspectorState.entries = entries;
  inspectorState.updates[source] += 1;

  const latest = entries[entries.length - 1];
  if (latest) {
    const { left, top, width, height } = latest.boundingClientRect;
    inspectorState.left = `${Math.round(left)}px`;
    inspectorState.top = `${Math.round(top)}px`;
    inspectorState.intersecting = latest.isIntersecting ? "true" : "false";
    // keep dimensions available for future readouts
    latest.demoWidth = width;
    latest.demoHeight = height;
  }

  if (rootElement) {
    inspectorState.rootWidth = rootElement.clientWidth;
    inspectorState.rootHeight = rootElement.clientHeight;
  }

  renderInspector();
};

const resetDemoState = (source) => {
  inspectorState.source = source;
  inspectorState.entries = [];
  inspectorState.top = "0px";
  inspectorState.left = "0px";
  inspectorState.intersecting = "false";
  inspectorState.updates[source] = 0;
  renderInspector();
};

const totalUpdates = () =>
  Object.values(inspectorState.updates).reduce((total, value) => total + value, 0);

const renderInspector = () => {
  setText(document, "source", inspectorState.source || "Waiting");
  setText(document, "entry-count", String(inspectorState.entries.length));
  setText(document, "top", inspectorState.top);
  setText(document, "left", inspectorState.left);
  setText(
    document,
    "root-size",
    `${Math.round(inspectorState.rootWidth)} × ${Math.round(inspectorState.rootHeight)}`,
  );
  setText(document, "intersecting", inspectorState.intersecting);
  setText(document, "updates", String(totalUpdates()));
};

/* Demo 01 — Tooltip positioning */

const initTooltipDemo = () => {
  const section = querySelector('[data-demo="tooltip"]');
  const target = querySelector("[data-tooltip-target]", section);
  const toggleTarget = querySelector("[data-tooltip-toggle-target]", section);
  const tooltip = querySelector("[data-tooltip]", section);
  const arrow = querySelector("[data-tooltip-arrow]", section);
  const documentRoot = document.documentElement;

  if (!(target && tooltip && arrow)) return;

  const hideTooltip = () => {
    tooltip.hidden = true;
    tooltip.classList.remove("show");
  };

  const showTooltip = () => {
    if (target.hidden) return;
    tooltip.hidden = false;
    positionTooltip();
  };

  const positionTooltip = () => {
    if (target.hidden || tooltip.hidden) {
      hideTooltip();
      return;
    }

    const rect = target.getBoundingClientRect();
    const isOutsideViewport =
      rect.bottom <= 0 ||
      rect.top >= window.innerHeight ||
      rect.right <= 0 ||
      rect.left >= window.innerWidth;

    if (isOutsideViewport) {
      hideTooltip();
      return;
    }

    // Unhide before measuring the tooltip; measuring while hidden returns 0×0 and causes an incorrect offset.
    tooltip.hidden = false;

    const tipRect = tooltip.getBoundingClientRect();
    const arrowRect = arrow.getBoundingClientRect();

    const viewportWidth = window.innerWidth;
    const margin = 10;
    const placement = rect.top - tipRect.height - arrowRect.height - margin < 8 ? "bottom" : "top";

    const left = Math.min(
      Math.max(rect.left + rect.width / 2 - tipRect.width / 2, margin),
      Math.max(viewportWidth - tipRect.width - margin, margin),
    );
    const top =
      placement === "bottom"
        ? rect.bottom + arrowRect.height + margin
        : rect.top - tipRect.height - arrowRect.height - margin;

    tooltip.dataset.placement = placement;
    tooltip.style.left = `${Math.round(left)}px`;
    tooltip.style.top = `${Math.round(top)}px`;
    tooltip.classList.add("show");
  };

  const observer = new PositionObserver((entries, currentObserver) => {
    positionTooltip();
    emitDemoState({
      source: "tooltip",
      entries,
      observer: currentObserver,
      rootElement: documentRoot,
    });
  });

  // PositionObserver callbacks only cover intersecting entries, so use a native
  // viewport check solely to auto-close the tooltip when the target scrolls away.
  const viewportObserver = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) hideTooltip();
  });

  return {
    positionTooltip,
    showTooltip,
    hideTooltip,
    prepare() {
      observer.observe(target);
      viewportObserver.observe(target);
      hideTooltip();
    },
    start() {
      observer.observe(target);
      viewportObserver.observe(target);

      if (target.hidden) {
        hideTooltip();
        return;
      }

      // Ensure the first Start click reveals the tooltip even when the target
      // is below the fold; the tooltip still hides automatically afterward.
      target.scrollIntoView({ block: "center", behavior: "instant" });
      showTooltip();
    },
    stop() {
      observer.disconnect();
      viewportObserver.disconnect();
      hideTooltip();
    },
    reset() {
      observer.disconnect();
      target.hidden = false;
      toggleTarget.textContent = "Hide target";
      toggleTarget.setAttribute("aria-pressed", "false");
      resetDemoState("tooltip");
      this.prepare();
    },
  };
};

/* Demo 02 — Sticky scroll-spy */

const initScrollSpyDemo = () => {
  const section = querySelector('[data-demo="scroll-spy"]');
  const targets = querySelectorAll("[data-scroll-spy-target]", section);
  const links = querySelectorAll("[data-scroll-spy-link]", section);
  const rail = querySelector(".scroll-spy-rail", section);
  const documentRoot = document.documentElement;

  if (!targets.length) return null;

  const updateActiveSection = () => {
    // On desktop, use a stable anchor just below the sticky rail offset.
    // On small screens, where the rail is static, place it just under the rail.
    const railRect = rail?.getBoundingClientRect();
    const railPosition = rail ? getComputedStyle(rail).position : "static";
    const anchor = railPosition === "sticky" ? 236 : rail ? railRect.bottom + 8 : 140;

    let activeId = null;
    let nextAvailableId = null;

    for (const target of targets) {
      const rect = target.getBoundingClientRect();

      if (rect.top <= anchor && rect.bottom >= anchor) {
        activeId = target.id;
        break;
      }

      if (!nextAvailableId && rect.bottom >= anchor) nextAvailableId = target.id;
    }

    activeId = activeId || nextAvailableId;
    if (!activeId && observer.entries.size) activeId = targets[0].id;

    links.forEach((link) => {
      const isActive = link.dataset.scrollSpyLink === activeId;
      if (isActive) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
      const matchingTarget = querySelector(`#${link.dataset.scrollSpyLink}`, section);
      matchingTarget?.classList.toggle("is-active", isActive);
    });
  };

  const observer = new PositionObserver((entries, currentObserver) => {
    updateActiveSection();
    emitDemoState({
      source: "scroll-spy",
      entries,
      observer: currentObserver,
      rootElement: documentRoot,
    });
  });

  return {
    start() {
      targets.forEach((target) => observer.observe(target));
      updateActiveSection();
    },
    stop() {
      observer.disconnect();
    },
    reset() {
      observer.disconnect();
      targets.forEach((target) => observer.observe(target));
      updateActiveSection();
      resetDemoState("scroll-spy");
    },
  };
};

/* Demo 03 — Custom root container */

const initRootScopeDemo = () => {
  const section = querySelector('[data-demo="root-scope"]');
  const rootElement = querySelector("[data-root-scope]", section);
  const targets = querySelectorAll("[data-root-target]", section);

  if (!(rootElement && targets.length)) return null;

  const readout = querySelector("[data-root-readout]", section);
  const setReadout = (key, value) => {
    const element = querySelector(`[data-root-readout="${key}"]`, readout);
    if (element) element.textContent = value;
  };

  const updateReadout = () => {
    const visibleTargets = targets.filter((target) => target.isConnected);
    const primary = visibleTargets[0];
    const entry = primary ? observer.getEntry(primary) : undefined;
    const rect = entry?.boundingClientRect || primary?.getBoundingClientRect();

    setReadout("scroll-top", `${Math.round(rootElement.scrollTop)}px`);
    setReadout("size", `${rootElement.clientWidth} × ${rootElement.clientHeight}`);
    setReadout("top", rect ? `${Math.round(rect.top)}px` : "0px");
    setReadout("left", rect ? `${Math.round(rect.left)}px` : "0px");
    setReadout("count", String(observer.entries.size));
  };

  const observer = new PositionObserver(
    (entries, currentObserver) => {
      updateReadout();
      emitDemoState({
        source: "root-scope",
        entries,
        observer: currentObserver,
        rootElement,
      });
    },
    { root: rootElement },
  );

  return {
    start() {
      targets.forEach((target) => observer.observe(target));
      updateReadout();
    },
    stop() {
      observer.disconnect();
    },
    reset() {
      observer.disconnect();
      targets.forEach((target) => observer.observe(target));
      updateReadout();
      resetDemoState("root-scope");
    },
  };
};

/* Install copy buttons */

const initInstallButtons = () => {
  const buttons = querySelectorAll("[data-cli]");
  const status = querySelector("[data-install-status]");

  buttons.forEach((button) => {
    button.addEventListener("click", async () => {
      const command = button.dataset.cli;
      try {
        await navigator.clipboard.writeText(command);
        if (status) status.textContent = `Copied: ${command}`;
      } catch {
        if (status) status.textContent = `Copy failed. Command: ${command}`;
      }
    });
  });
};

/* Demo controls */

const initDemoControls = (demos) => {
  querySelectorAll("[data-demo]").forEach((section) => {
    const source = section.dataset.demo;
    const controls = querySelectorAll("[data-control]", section);
    const demo = demos[source];

    controls.forEach((control) => {
      control.addEventListener("click", () => {
        const action = control.dataset.control;
        if (!demo || typeof demo[action] !== "function") return;
        demo[action]();
      });
    });
  });
};

const initTooltipTargetToggle = (tooltipDemo) => {
  const toggle = querySelector("[data-tooltip-toggle-target]");
  const target = querySelector("[data-tooltip-target]");

  if (!(toggle && target)) return;

  toggle.addEventListener("click", () => {
    target.hidden = !target.hidden;
    const hidden = target.hidden;
    toggle.textContent = hidden ? "Show target" : "Hide target";
    toggle.setAttribute("aria-pressed", String(hidden));

    if (hidden) tooltipDemo?.hideTooltip();
  });
};

const initTooltipInteractions = (tooltipDemo) => {
  const target = querySelector("[data-tooltip-target]");

  if (!(target && tooltipDemo)) return;

  target.addEventListener("mouseenter", () => tooltipDemo.showTooltip());
  target.addEventListener("focus", () => tooltipDemo.showTooltip());
  target.addEventListener("click", () => tooltipDemo.showTooltip());
  target.addEventListener("mouseleave", () => tooltipDemo.hideTooltip());
  target.addEventListener("blur", () => tooltipDemo.hideTooltip());

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") tooltipDemo.hideTooltip();
  });
};

const initDemo = () => {
  const tooltipDemo = initTooltipDemo();
  const scrollSpyDemo = initScrollSpyDemo();
  const rootScopeDemo = initRootScopeDemo();

  initDemoControls({
    tooltip: tooltipDemo,
    "scroll-spy": scrollSpyDemo,
    "root-scope": rootScopeDemo,
  });

  initTooltipTargetToggle(tooltipDemo);
  initTooltipInteractions(tooltipDemo);
  initInstallButtons();

  tooltipDemo?.prepare();
  scrollSpyDemo?.start();
  rootScopeDemo?.start();

  renderInspector();
};

initDemo();
