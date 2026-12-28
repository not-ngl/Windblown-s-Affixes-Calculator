const dropdownControllers = new Set();
let dropdownGlobalListenersInitialized = false;

function setDropdownOpen(button, dropdown, open) {
  dropdown.hidden = !open;
  button.setAttribute('aria-expanded', String(open));
}

function initializeDropdownGlobalListeners() {
  if (dropdownGlobalListenersInitialized) return;
  dropdownGlobalListenersInitialized = true;

  document.addEventListener('click', event => {
    dropdownControllers.forEach(controller => {
      if (controller.isOpen() && !controller.contains(event.target)) {
        controller.setOpen(false);
      }
    });
  });

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    dropdownControllers.forEach(controller => {
      if (controller.isOpen()) controller.close(true);
    });
  });
}

function createDropdownController(button, dropdown, options = {}) {
  const container = options.container || button.parentElement;
  const isDisabled = options.isDisabled || (() => false);

  const controller = {
    isOpen: () => !dropdown.hidden,
    contains: target => container.contains(target),
    setOpen(open) {
      setDropdownOpen(button, dropdown, open);
    },
    close(focus = false) {
      controller.setOpen(false);
      if (focus) button.focus();
    },
    toggle() {
      if (!isDisabled()) controller.setOpen(dropdown.hidden);
    }
  };

  dropdownControllers.add(controller);
  initializeDropdownGlobalListeners();

  button.addEventListener('click', () => controller.toggle());
  button.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      controller.toggle();
    }
  });

  return controller;
}
