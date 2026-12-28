import { eventBus } from '@core/EventBus.js';
import { componentLoader } from '@core/ComponentLoader.js';
import { BaseView } from '@core/BaseView.js';
import { session } from '@core/SessionState.js';
import { VIEW_ROUTES } from '@core/Navigation.js';
import { setHistoryRouteProvider } from '@data/ProjectHistory.js';
import { showAppLoading, waitForAppLoadingPaint } from '@common/AppLoading.js';

const VIEW_FADE_DURATION = '220ms';
const VIEW_FADE_EASING = 'ease-in-out';
// how long a rebuilt view may take to get its content back to the old scroll positions
const SCROLL_RESTORE_MS = 1500;

/**
 * Scroll positions of the scrolled elements below `root`, by their child index path.
 * @param {HTMLElement} root
 * @returns {{ path: number[], className: string, top: number, left: number }[]}
 */
function _captureScroll(root) {
  const entries = [];
  const walk = (el, path) => {
    if (el.scrollTop || el.scrollLeft)
      entries.push({ path, className: el.className, top: el.scrollTop, left: el.scrollLeft });
    Array.from(el.children).forEach((child, i) => walk(child, [...path, i]));
  };
  walk(root, []);
  return entries;
}

/**
 * Puts the captured positions back (same path and class). Content that comes later
 * (async components, highlighting) is waited for; a scroll or click by the user ends it.
 * @param {HTMLElement} root
 * @param {ReturnType<typeof _captureScroll>} entries
 */
function _restoreScroll(root, entries) {
  let open = [...entries];
  const end = Date.now() + SCROLL_RESTORE_MS;
  const stop = () => { open = []; };
  root.addEventListener('wheel', stop, { once: true, passive: true });
  root.addEventListener('pointerdown', stop, { once: true });

  const step = () => {
    open = open.filter(entry => {
      const el = entry.path.reduce((node, i) => node?.children[i], root);
      if (!el || el.className !== entry.className)
        return true;
      el.scrollTop = entry.top;
      el.scrollLeft = entry.left;
      return Math.abs(el.scrollTop - entry.top) > 1 || Math.abs(el.scrollLeft - entry.left) > 1;
    });
    if (open.length && Date.now() < end)
      requestAnimationFrame(step);
    else {
      root.removeEventListener('wheel', stop);
      root.removeEventListener('pointerdown', stop);
    }
  };
  step();
}

class ViewManager {
  constructor() {
    this._current = null;
    this._container = null;
    this._transitioning = false;
    // Only ever one item deep — last call wins, intermediates are dropped
    this._pending = null; // { ViewClass, props }
    this._navigationGuard = null;
    this._currentRoute = null; // { event, props } of the shown view
    this._pendingScroll = null; // scroll positions for the view built again by show(force)
  }

  /**
   * @brief Sets a function that runs before every navigation event.
   * Returning false (or a promise resolving to false) cancels the navigation.
   * @param {((event: string, props: Object) => boolean|Promise<boolean>)|null} guard
   */
  setNavigationGuard(guard) {
    this._navigationGuard = guard;
  }

  init(container) {
    this._currentViewClass = null;
    this._container = container;
    this._registerViewRoutes();
    setHistoryRouteProvider(() => this.getCurrentRoute());
  }

  /**
   * @brief Requests a transition to the given view.
   *
   * Acts as the public entry point and concurrency gate. If no transition is
   * currently running, the view is rendered immediately via _run. If a
   * transition is already in progress, the request is stored as the pending
   * view, overwriting any previously queued one and executed automatically
   * once the active transition finishes (last-wins queue).
   *
   * @param {typeof BaseView} ViewClass  View class to instantiate; must extend BaseView.
   * @param {Object}          [props={}] Props forwarded to the view constructor.
   *
   * @throws {Error} If ViewClass does not extend BaseView.
   *
   * @see _run
   */
  switchTo(ViewClass, props = {}, event = null) {
    if (!(ViewClass.prototype instanceof BaseView)) {
      throw new Error(`[ViewManager] ViewClass must extend BaseView, got: ${ViewClass.name}`);
    }

    if(this._currentViewClass === (ViewClass.viewId ?? ViewClass.name))
      return;

    this._currentViewClass = ViewClass.viewId ?? ViewClass.name;
    if (event) {
      // building the same view again (show with force) keeps the route before it
      if (this._currentRoute?.event !== event)
        this._previousRoute = this._currentRoute;
      this._currentRoute = { event, props };
    }
    if (this._transitioning) {
      // Overwrite whatever was waiting — we only care about the final destination
      this._pending = { ViewClass, props };
      return;
    }

    this._run(ViewClass, props);
  }

  /**
   * @brief Executes a full crossfade transition to the given view.
   *
   * Internal implementation called exclusively by switchTo. Mounts the
   * incoming view while the outgoing one is still visible, then fades both
   * simultaneously. Resolves only after the outgoing element has been removed
   * from the DOM, so the transitioning flag stays set for the full duration and
   * prevents overlapping transitions.
   *
   * Transition behaviour:
   * - **With outgoing view** — both elements crossfade over VIEW_FADE_DURATION.
   *   A transitionend listener triggers cleanup; a setTimeout fires
   *   100 ms later as a fallback in case the event is suppressed (e.g. hidden tab).
   *   A cleaned guard ensures cleanup runs exactly once regardless of which
   *   path fires first.
   * - **First view** — incoming element fades in over 180 ms; no outgoing element.
   *
   * After the transition completes, session is updated and _pending is
   * drained: if switchTo was called during the transition, _run is
   * invoked immediately with the latest queued request.
   *
   * @param {typeof BaseView} ViewClass  View class to instantiate.
   * @param {Object}          props      Props forwarded to the view constructor.
   *
   * @returns {Promise<void>} Resolves once the outgoing view has been destroyed
   *                          and the incoming view is fully visible.
   *
   * @see switchTo
   */
  async _run(ViewClass, props) {
    this._transitioning = true;
    // views that can take long to build (static appLoadingLabel) show the app overlay until onLoad is done
    const hideLoading = ViewClass.appLoadingLabel ? showAppLoading({ label: ViewClass.appLoadingLabel() }) : null;
    try {
      // building the view blocks the main thread: draw the overlay first
      if (hideLoading)
        await waitForAppLoadingPaint();
      await this._runView(ViewClass, props);
    } finally {
      hideLoading?.();
    }

    this._transitioning = false;
    // If something was queued while, run it now
    if (this._pending) {
      const { ViewClass: nextClass, props: nextProps } = this._pending;
      this._pending = null;
      this._run(nextClass, nextProps);
    }
  }

  async _runView(ViewClass, props) {

    const durationMs = parseFloat(VIEW_FADE_DURATION) * 1000;

    const incomingEl = document.createElement('div');
    incomingEl.className = 'view';
    incomingEl.style.opacity = '0';
    this._container.appendChild(incomingEl);

    const incoming = new ViewClass(incomingEl, props);
    await incoming.initialize(componentLoader);

    await new Promise(resolve => {
      if (this._current) {
        const outgoing = { ...this._current };
        const outgoingEl = outgoing.el;

        outgoingEl.style.transition = `opacity ${VIEW_FADE_DURATION} ${VIEW_FADE_EASING}`;
        incomingEl.style.transition = `opacity ${VIEW_FADE_DURATION} ${VIEW_FADE_EASING}`;

        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            outgoingEl.style.opacity = '0';
            incomingEl.style.opacity = '1';
          });
        });

        let cleaned = false;
      
        const cleanup = () => {
          if (cleaned)
            return;
        
          cleaned = true;
          outgoing.instance.destroy();
          outgoingEl.remove();
        
          incomingEl.style.opacity = '1';
          resolve();
        };

        outgoingEl.addEventListener('transitionend', cleanup, { once: true });
        setTimeout(cleanup, durationMs + 100);
      } else {
        incomingEl.style.opacity = '1';
        resolve();
      }
    });

    session.set('activeView', ViewClass.viewId ?? ViewClass.name);
    this._current = { instance: incoming, el: incomingEl };
    // onLoad is called after the incoming view is visible.
    await this._current.instance.onLoad(componentLoader);
    if (this._pendingScroll) {
      _restoreScroll(incomingEl, this._pendingScroll);
      this._pendingScroll = null;
    }
  }

  _registerViewRoutes() {
    for (const [event, loadView] of Object.entries(VIEW_ROUTES)) {
      eventBus.on(event, async (props = {}) => {
        if (this._navigationGuard && !(await this._navigationGuard(event, props)))
          return;

        const ViewClass = await loadView();
        viewManager.switchTo(ViewClass, props, event);
      });
    }
  }

  /**
   * @brief Route of the shown view (the navigate event and its props), e.g. for the undo history.
   * @returns {{ event: string, props: Object }|null}
   */
  getCurrentRoute() {
    return this._currentRoute ?? null;
  }

  /**
   * @brief True while a view is built and faded in (the old one may still be in the DOM).
   * @returns {boolean}
   */
  isTransitioning() {
    return Boolean(this._transitioning);
  }

  /**
   * @brief Route of the view shown before the current one (e.g. for a back button).
   * @returns {{ event: string, props: Object }|null}
   */
  getPreviousRoute() {
    return this._previousRoute ?? null;
  }

  /**
   * @brief Opens a view without the navigation guard.
   * @param {string} event - 'navigate:<view>' (see Navigation.js)
   * @param {Object} [props]
   * @param {object} [options]
   * @param {boolean} [options.force=false] - also builds the view again if it is already shown;
   *   the same view built again keeps its scroll positions (e.g. undo)
   */
  async show(event, props = {}, { force = false } = {}) {
    const loadView = VIEW_ROUTES[event];
    if (!loadView)
      return;
    const ViewClass = await loadView();
    if (force) {
      const sameView = this._current && this._currentRoute?.event === event && !this._transitioning;
      this._pendingScroll = sameView ? _captureScroll(this._current.el) : null;
      this._currentViewClass = null;
    }
    this.switchTo(ViewClass, props, event);
  }
}

export const viewManager = new ViewManager();