(() => {
  const root = (window.YTSync = window.YTSync || {});

  const ALLOWED_HOSTS = ["www.youtube.com", "m.youtube.com"];
  const HOST_ID = "yt-sync-yt-touch-host";
  const STYLE_ID = "yt-sync-yt-quick-style";
  const ACTIVE_HTML_CLASS = "yt-sync-yt-quick-active";

  const WAKE_TAP_MS = 3800;
  const WAKE_MOUNT_MS = 2800;
  const WAKE_FULLSCREEN_MS = 3200;
  const WAKE_CONFLICT_MS = 6000;
  const DISCONNECT_CONFIRM_MS = 2400;
  const MINI_TOAST_MS = 1400;
  const MOUNT_RETRY_MS = 400;
  const MAX_MOUNT_RETRIES = 35;

  function findMoviePlayer(video) {
    return (
      document.querySelector("#player-container-id #movie_player") ||
      document.querySelector("#player-container #movie_player") ||
      video?.closest?.("#movie_player, .html5-video-player") ||
      document.querySelector("#movie_player") ||
      document.querySelector(".html5-video-player") ||
      null
    );
  }

  function findMountTarget(video) {
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement || null;
    if (fsEl && fsEl.tagName !== "VIDEO") {
      return fsEl;
    }
    const hostname = typeof location !== "undefined" ? String(location.hostname || "") : "";
    if (hostname === "m.youtube.com") {
      return (
        document.querySelector("#player-container-id") ||
        findMoviePlayer(video) ||
        video?.parentElement ||
        null
      );
    }
    return (
      document.querySelector("#player-container #movie_player") ||
      findMoviePlayer(video) ||
      video?.parentElement ||
      null
    );
  }

  function buildQuickGlobalCss() {
    return `
      html.${ACTIVE_HTML_CLASS} .ytp-chrome-top .ytp-chrome-top-buttons,
      html.${ACTIVE_HTML_CLASS} .player-controls-top,
      html.${ACTIVE_HTML_CLASS} #player-control-overlay .player-controls-top,
      html.${ACTIVE_HTML_CLASS} ytm-custom-control .player-controls-top {
        padding-right: 78px !important;
        box-sizing: border-box !important;
      }
    `;
  }

  function buildShadowCss() {
    return `
      :host {
        color-scheme: dark;
        forced-color-adjust: none;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif;
      }
      * {
        box-sizing: border-box;
      }
      .ytq-root {
        position: relative;
        width: 100%;
        height: 100%;
        pointer-events: none;
      }
      .ytq-sync-btn {
        position: absolute;
        top: 10px;
        right: 10px;
        height: 28px;
        padding: 0 9px;
        border-radius: 9999px;
        border: 1px solid rgba(255, 255, 255, 0.16);
        background: rgba(15, 15, 18, 0.80);
        color: rgba(255, 255, 255, 0.90);
        font-size: 11.5px;
        font-weight: 600;
        line-height: 1;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        white-space: nowrap;
        cursor: pointer;
        forced-color-adjust: none;
        opacity: 0;
        pointer-events: none;
        transform: translateY(-2px);
        transition: opacity 0.18s ease, transform 0.18s ease, background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
      }
      .ytq-sync-btn.is-awake {
        opacity: 1;
        pointer-events: auto;
        transform: translateY(0);
      }
      .ytq-sync-btn:active {
        transform: scale(0.96);
      }
      .ytq-sync-btn::before {
        content: "";
        width: 6px;
        height: 6px;
        border-radius: 50%;
        flex-shrink: 0;
        box-sizing: border-box;
      }
      .ytq-sync-btn[data-sync-state="idle"]::before {
        background: transparent;
        border: 1.5px solid rgba(255, 255, 255, 0.65);
      }
      .ytq-sync-btn[data-sync-state="waiting"],
      .ytq-sync-btn[data-sync-state="reconnecting"],
      .ytq-sync-btn[data-sync-state="conflict"] {
        background: rgba(245, 158, 11, 0.16);
        border-color: rgba(251, 191, 36, 0.42);
        color: #fde68a;
      }
      .ytq-sync-btn[data-sync-state="waiting"]::before,
      .ytq-sync-btn[data-sync-state="reconnecting"]::before,
      .ytq-sync-btn[data-sync-state="conflict"]::before {
        background: #fbbf24;
        animation: ytqDotPulse 1.4s ease-in-out infinite;
      }
      .ytq-sync-btn[data-sync-state="synced"] {
        background: rgba(16, 185, 129, 0.16);
        border-color: rgba(52, 211, 153, 0.45);
        color: #6ee7b7;
      }
      .ytq-sync-btn[data-sync-state="synced"]::before {
        background: #34d399;
      }
      .ytq-sync-btn[data-sync-state="solo"] {
        background: rgba(59, 130, 246, 0.18);
        border-color: rgba(147, 197, 253, 0.45);
        color: #bfdbfe;
      }
      .ytq-sync-btn[data-sync-state="solo"]::before {
        background: #93c5fd;
      }
      .ytq-sync-btn[data-sync-state="confirm"] {
        background: rgba(244, 63, 94, 0.28);
        border-color: rgba(251, 113, 133, 0.65);
        color: #ffe4e6;
      }
      .ytq-sync-btn[data-sync-state="confirm"]::before {
        background: #fb7185;
      }
      @keyframes ytqDotPulse {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.42; transform: scale(0.82); }
      }
      .ytq-mini-toast {
        position: absolute;
        left: 12px;
        bottom: 52px;
        z-index: 2;
        padding: 4px 10px;
        border-radius: 6px;
        background: rgba(16, 16, 20, 0.82);
        color: rgba(255, 255, 255, 0.96);
        font-size: 12px;
        font-weight: 600;
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.16s ease;
        white-space: nowrap;
      }
      .ytq-mini-toast.is-visible {
        opacity: 1;
      }
    `;
  }

  function createYtTouchPlayer({ adapter, engine, onToggleSync } = {}) {
    let enabled = false;
    let host = null;
    let shadow = null;
    let syncBtn = null;
    let miniToast = null;
    let currentContainer = null;
    let globalEventsBound = false;

    let syncUiState = null;
    let activeCount = 1;
    let disconnectConfirmArmed = false;
    let syncActionBusy = false;

    let wakeTimer = null;
    let wakeUntil = 0;
    let miniToastTimer = null;
    let mountRetryTimer = null;
    let disconnectConfirmTimer = null;
    let syncActionBusyTimer = null;

    function clearTimers() {
      clearTimeout(wakeTimer);
      wakeTimer = null;
      wakeUntil = 0;
      clearTimeout(miniToastTimer);
      miniToastTimer = null;
      clearTimeout(mountRetryTimer);
      mountRetryTimer = null;
      clearTimeout(disconnectConfirmTimer);
      disconnectConfirmTimer = null;
      disconnectConfirmArmed = false;
      clearTimeout(syncActionBusyTimer);
      syncActionBusyTimer = null;
      syncActionBusy = false;
    }

    function ensureGlobalStyle() {
      if (document.getElementById(STYLE_ID)) return;
      const style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = buildQuickGlobalCss();
      (document.head || document.documentElement)?.appendChild?.(style);
    }

    function syncHtmlClass() {
      const rootEl = document.documentElement;
      if (!rootEl) return;
      if (enabled) ensureGlobalStyle();
      rootEl.classList.toggle(ACTIVE_HTML_CLASS, Boolean(enabled));
    }

    function getEffectiveSyncState() {
      if (syncUiState !== null) {
        return syncUiState === "full" ? "idle" : syncUiState;
      }
      if (engine?.isSoloMode?.()) return "solo";
      if (engine?.isSynced?.()) return "synced";
      return "waiting";
    }

    function clearDisconnectConfirm() {
      clearTimeout(disconnectConfirmTimer);
      disconnectConfirmTimer = null;
      disconnectConfirmArmed = false;
    }

    function hidePill() {
      clearTimeout(wakeTimer);
      wakeTimer = null;
      wakeUntil = 0;
      syncBtn?.classList.remove("is-awake");
    }

    function wakePill(ms = WAKE_TAP_MS) {
      if (!enabled || !syncBtn) return;
      const dur = Math.max(400, Number(ms) || WAKE_TAP_MS);
      const nextUntil = Date.now() + dur;
      if (wakeUntil > nextUntil) {
        syncBtn.classList.add("is-awake");
        return;
      }
      wakeUntil = nextUntil;
      syncBtn.classList.add("is-awake");
      clearTimeout(wakeTimer);
      wakeTimer = setTimeout(() => {
        wakeTimer = null;
        wakeUntil = 0;
        syncBtn?.classList.remove("is-awake");
      }, dur);
    }

    function showMiniToast(text, ms = MINI_TOAST_MS) {
      if (!enabled || !miniToast) return;
      miniToast.textContent = String(text || "");
      miniToast.classList.add("is-visible");
      clearTimeout(miniToastTimer);
      miniToastTimer = setTimeout(() => {
        miniToastTimer = null;
        miniToast?.classList.remove("is-visible");
      }, Math.max(400, Number(ms) || MINI_TOAST_MS));
    }

    function syncBadgeUi() {
      if (!syncBtn) return;
      const st = getEffectiveSyncState();
      if (disconnectConfirmArmed && st !== "synced" && st !== "solo") {
        clearDisconnectConfirm();
      }

      let text = "同步";
      let dataState = st;
      let ariaLabel = "开始同步";

      if (disconnectConfirmArmed) {
        text = "再点断开";
        dataState = "confirm";
        ariaLabel = "再次点击断开同步";
      } else if (st === "idle") {
        text = "同步";
        dataState = "idle";
        ariaLabel = "开始同步";
      } else if (st === "waiting") {
        text = "等待";
        dataState = "waiting";
        ariaLabel = "等待对方加入，点击取消";
      } else if (st === "reconnecting") {
        text = "重连";
        dataState = "reconnecting";
        ariaLabel = "正在重连，点击取消";
      } else if (st === "conflict") {
        text = "冲突";
        dataState = "conflict";
        ariaLabel = "视频不一致，点击选择同步方向";
      } else if (st === "solo") {
        text = "先看";
        dataState = "solo";
        ariaLabel = "先看模式，点击两下断开";
      } else {
        const cnt = Math.max(1, activeCount);
        text = `${cnt}人`;
        dataState = "synced";
        ariaLabel = `已同步 ${cnt} 人，点击两下断开`;
      }

      syncBtn.textContent = text;
      if (syncBtn.dataset) syncBtn.dataset.syncState = dataState;
      syncBtn.setAttribute?.("data-sync-state", dataState);
      syncBtn.setAttribute?.("aria-label", ariaLabel);
    }

    function handleSyncButtonClick(e) {
      e.stopPropagation();
      e.preventDefault();
      if (!enabled || typeof onToggleSync !== "function" || syncActionBusy) return;

      const st = getEffectiveSyncState();
      if (st === "idle") {
        clearDisconnectConfirm();
        syncActionBusy = true;
        clearTimeout(syncActionBusyTimer);
        syncActionBusyTimer = setTimeout(() => {
          syncActionBusyTimer = null;
          syncActionBusy = false;
        }, 800);
        showMiniToast("正在开启同步...", 1100);
        wakePill(WAKE_TAP_MS);
        onToggleSync("connect");
        return;
      }

      if (st === "conflict") {
        clearDisconnectConfirm();
        wakePill(WAKE_CONFLICT_MS);
        onToggleSync("conflict");
        return;
      }

      if (st === "waiting" || st === "reconnecting") {
        clearDisconnectConfirm();
        syncActionBusy = true;
        clearTimeout(syncActionBusyTimer);
        syncActionBusyTimer = setTimeout(() => {
          syncActionBusyTimer = null;
          syncActionBusy = false;
        }, 600);
        showMiniToast("已取消同步", 1100);
        wakePill(WAKE_TAP_MS);
        onToggleSync("disconnect");
        return;
      }

      if (!disconnectConfirmArmed) {
        disconnectConfirmArmed = true;
        clearTimeout(disconnectConfirmTimer);
        disconnectConfirmTimer = setTimeout(() => {
          disconnectConfirmTimer = null;
          disconnectConfirmArmed = false;
          if (enabled) syncBadgeUi();
        }, DISCONNECT_CONFIRM_MS);
        syncBadgeUi();
        wakePill(2600);
      } else {
        clearDisconnectConfirm();
        syncActionBusy = true;
        clearTimeout(syncActionBusyTimer);
        syncActionBusyTimer = setTimeout(() => {
          syncActionBusyTimer = null;
          syncActionBusy = false;
        }, 600);
        showMiniToast("已断开同步", 1100);
        syncBadgeUi();
        wakePill(WAKE_TAP_MS);
        onToggleSync("disconnect");
      }
    }

    function createUiDom() {
      if (host && shadow && syncBtn) return;
      host = document.createElement("div");
      host.id = HOST_ID;
      shadow = host.attachShadow({ mode: "open" });
      shadow.innerHTML = `
        <style>${buildShadowCss()}</style>
        <div class="ytq-root">
          <button id="ytSyncYtQuickBtn" class="ytq-sync-btn" type="button" data-sync-state="idle">同步</button>
          <div id="ytSyncYtMiniToast" class="ytq-mini-toast" aria-live="polite"></div>
        </div>
      `;
      syncBtn = shadow.getElementById("ytSyncYtQuickBtn");
      miniToast = shadow.getElementById("ytSyncYtMiniToast");

      const stopOnly = (e) => {
        e.stopPropagation();
      };
      syncBtn?.addEventListener("pointerdown", stopOnly);
      syncBtn?.addEventListener("touchstart", stopOnly, { passive: true });
      syncBtn?.addEventListener("click", handleSyncButtonClick);
    }

    function isTargetInPlayer(target) {
      if (!target) return false;
      const rootTarget = currentContainer || findMountTarget(adapter?.getVideoElement?.());
      if (!rootTarget) return false;
      if (target === rootTarget) return true;
      if (typeof rootTarget.contains === "function" && rootTarget.contains(target)) {
        return true;
      }
      return false;
    }

    function isEventFromHost(e) {
      if (!host) return false;
      if (e.target === host) return true;
      if (typeof host.contains === "function" && e.target && host.contains(e.target)) {
        return true;
      }
      if (typeof e.composedPath === "function") {
        const path = e.composedPath();
        if (Array.isArray(path) && path.includes(host)) return true;
      }
      return false;
    }

    function onWindowPlayerTap(e) {
      if (!enabled) return;
      if (isEventFromHost(e)) return;
      let hitPlayer = isTargetInPlayer(e.target);
      if (!hitPlayer && typeof e.composedPath === "function") {
        const rootTarget = currentContainer || findMountTarget(adapter?.getVideoElement?.());
        const path = e.composedPath();
        if (rootTarget && Array.isArray(path) && path.includes(rootTarget)) {
          hitPlayer = true;
        }
      }
      if (hitPlayer) {
        wakePill(WAKE_TAP_MS);
      }
    }

    function onFullscreenChange() {
      if (!enabled) return;
      ensureMounted({ wakeMs: WAKE_FULLSCREEN_MS });
    }

    function bindGlobalEvents() {
      if (globalEventsBound) return;
      globalEventsBound = true;
      window.addEventListener("pointerdown", onWindowPlayerTap, { passive: true, capture: true });
      window.addEventListener("touchstart", onWindowPlayerTap, { passive: true, capture: true });
      document.addEventListener("fullscreenchange", onFullscreenChange);
      document.addEventListener("webkitfullscreenchange", onFullscreenChange);
    }

    function unbindGlobalEvents() {
      if (!globalEventsBound) return;
      globalEventsBound = false;
      window.removeEventListener("pointerdown", onWindowPlayerTap, { capture: true });
      window.removeEventListener("touchstart", onWindowPlayerTap, { capture: true });
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", onFullscreenChange);
    }

    function ensureMounted({ wakeMs = WAKE_MOUNT_MS } = {}) {
      if (!enabled) return false;
      const video = adapter?.getVideoElement?.() || null;
      const target = findMountTarget(video);
      if (!target) return false;

      clearTimeout(mountRetryTimer);
      mountRetryTimer = null;
      ensureGlobalStyle();
      createUiDom();

      const isRootTarget =
        target === document.documentElement || target === document.body;
      host.style.cssText = isRootTarget
        ? "position:fixed;inset:0;pointer-events:none;z-index:2147483640;"
        : "position:absolute;inset:0;pointer-events:none;z-index:2147483640;";

      const remounted = host.parentNode !== target || currentContainer !== target;
      currentContainer = target;
      if (host.parentNode !== target) {
        target.appendChild(host);
      }

      syncHtmlClass();
      syncBadgeUi();
      if (remounted && wakeMs > 0) {
        wakePill(wakeMs);
      }
      return true;
    }

    function scheduleMountRetry(attempt = 0) {
      clearTimeout(mountRetryTimer);
      mountRetryTimer = null;
      if (!enabled || (host && host.isConnected) || attempt >= MAX_MOUNT_RETRIES) return;
      mountRetryTimer = setTimeout(() => {
        mountRetryTimer = null;
        if (!enabled) return;
        if (!ensureMounted({ wakeMs: WAKE_MOUNT_MS })) {
          scheduleMountRetry(attempt + 1);
        }
      }, MOUNT_RETRY_MS);
    }

    function ensureAlive() {
      if (!enabled) return false;
      const video = adapter?.getVideoElement?.() || null;
      const nextTarget = findMountTarget(video);
      const detached =
        !host ||
        !host.isConnected ||
        !currentContainer ||
        (nextTarget && nextTarget !== currentContainer);
      if (!detached) return true;
      if (ensureMounted({ wakeMs: WAKE_MOUNT_MS })) return true;
      scheduleMountRetry(0);
      return false;
    }

    function refreshVideoContext() {
      if (!enabled) return;
      ensureAlive();
      syncBadgeUi();
    }

    function enable() {
      if (
        typeof location !== "undefined" &&
        location?.hostname &&
        !ALLOWED_HOSTS.includes(location.hostname)
      ) {
        return;
      }
      const wasEnabled = enabled;
      enabled = true;
      bindGlobalEvents();
      syncHtmlClass();
      const mounted = ensureMounted({ wakeMs: wasEnabled ? 0 : WAKE_MOUNT_MS });
      if (!mounted) {
        scheduleMountRetry(0);
      }
    }

    function disable() {
      enabled = false;
      clearTimers();
      hidePill();
      miniToast?.classList.remove("is-visible");
      unbindGlobalEvents();
      currentContainer = null;
      syncHtmlClass();
      if (host && host.parentNode) {
        host.parentNode.removeChild(host);
      }
    }

    function setActiveCount(count) {
      if (typeof count === "number" && Number.isFinite(count)) {
        const next = Math.max(1, Math.round(count));
        if (next !== activeCount) {
          activeCount = next;
          if (enabled) syncBadgeUi();
        }
      }
    }

    function setSyncState(nextState) {
      const normalized = nextState ? String(nextState) : null;
      const changed = normalized !== syncUiState;
      if (changed) {
        syncActionBusy = false;
        clearTimeout(syncActionBusyTimer);
        syncActionBusyTimer = null;
      }
      syncUiState = normalized;
      const st = getEffectiveSyncState();
      if (st !== "synced" && st !== "solo") {
        clearDisconnectConfirm();
      }
      if (enabled) {
        syncBadgeUi();
        if (changed) {
          wakePill(st === "conflict" ? WAKE_CONFLICT_MS : WAKE_TAP_MS);
        }
      }
    }

    return {
      enable,
      disable,
      isActive: () => enabled,
      ensureAlive,
      refreshVideoContext,
      updateRate: () => {},
      setActiveCount,
      setSyncState,
      showMiniToast,
      enterTouchMode: () => {},
      enterNativeMode: () => {},
      isNativeBarMode: () => true,
    };
  }

  root.createYtTouchPlayer = createYtTouchPlayer;
})();
