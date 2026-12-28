import { eventBus } from '@core/EventBus.js';
import { domObserver } from '@core/DOMObserver';
import { componentLoader } from '@core/ComponentLoader.js';
import { viewManager } from '@core/ViewManager.js';
import { initSearchFields } from '@common/SearchField.js';
import {
  deselectAllTabs,
  toggleCheckBox,
  setCheckBox
} from '@common/UIUtils.js';

export function registerGlobalEvents() {
  _registerStateEvents();
  _registerComponentInit();
  _registerClickDelegation();
  initSearchFields();
}

function _registerStateEvents() {
  eventBus.on('session:change:activeProjectId', () => {
    document.querySelector('.doc-editor-area-preview-pane')?.removeAttribute('style');
  });

  // new UI language: build the title bar, the navbar and the shown view again
  eventBus.on('i18n:change', () => _rebuildForLanguage());

  eventBus.on('zoom:changed', factor => {
    eventBus.emit('toast:show', {
      message: `Zoom: ${Math.round(factor * 100)}%`,
      type: 'info',
    });
  });
}

async function _rebuildForLanguage() {
  const reload = (name, slotId) => {
    const slot = document.getElementById(slotId);
    return slot?.dataset.instanceId ? componentLoader.load(name, slot) : null;
  };
  await Promise.all([
    reload('Titlebar', 'titlebar'),
    reload('Navbar', 'app-navbar'),
  ]);

  const route = viewManager.getCurrentRoute();
  if (route)
    await viewManager.show(route.event, route.props, { force: true });
}

function _registerComponentInit() {
  domObserver.register({
    type: 'added',
    selector: '.checkbox-element',
    callback: el => {
      _initCheckbox(el);
    }
  });
}

function _registerClickDelegation() {
  document.addEventListener('click', event => {
    _handleTabs(event);
    _handleCheckbox(event);
  });
}

function _handleTabs(event) {
  const tab = event.target.closest('.tab-element');
  if (!tab)
    return;

  event.stopPropagation();

  deselectAllTabs({ 
    element: tab,
    isParent: false, 
  });
  tab.classList.add('active');
}

function _handleCheckbox(event) {
  const checkbox = event.target.closest('.checkbox-element');
  if (!checkbox)
    return;

  event.stopPropagation();
  toggleCheckBox(checkbox);
}

function _initCheckbox(el) {
   if (el._checkboxInit)
    return;

  el._checkboxInit = true;
  if (!el.querySelector('.checkbox-box')) {
    const box = document.createElement('div');
    box.className = 'checkbox-box';
    box.innerHTML = `
    <svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M20 6L9 17L4 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
    el.appendChild(box);
  }

  const isChecked = el.dataset.checkbox === 'true';
  setCheckBox(el, isChecked);
}