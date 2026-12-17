function installLongPressReorder(root, selector, canMove, onDrop) {
  let drag;
  let suppressClickUntil = 0;

  function finish(commit = false) {
    if (!drag) return;
    const { timer, frame, ghost, rows, from, to } = drag;
    drag = null;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    if (!ghost) return;
    ghost.remove();
    rows.forEach(row => row.classList.remove('drag-source', 'drag-target', 'drag-after'));
    suppressClickUntil = performance.now() + 400;
    if (commit && from !== to && rows[from].isConnected && rows[to].isConnected) {
      onDrop(rows[from], from, to);
    }
  }

  function position() {
    const { ghost, rows, offset, y, from } = drag;
    ghost.style.top = `${y - offset}px`;
    const center = y - offset + ghost.offsetHeight / 2;
    let closest = Infinity;
    rows.forEach((row, index) => {
      if (!canMove(rows[from], row)) return;
      const rect = row.getBoundingClientRect();
      const distance = Math.abs(center - (rect.top + rect.height / 2));
      if (distance < closest) {
        closest = distance;
        drag.to = index;
      }
    });
    rows.forEach((row, index) => {
      row.classList.toggle('drag-target', index === drag.to && index !== from);
      row.classList.toggle('drag-after', index === drag.to && index > from);
    });
  }

  function scrollAtEdge() {
    if (!drag?.ghost) return;
    if (!drag.rows[drag.from].isConnected) {
      finish();
      return;
    }
    const edge = 56;
    if (drag.y < edge || drag.y > window.innerHeight - edge) {
      window.scrollBy(0, drag.y < edge ? -9 : 9);
      position();
    }
    drag.frame = requestAnimationFrame(scrollAtEdge);
  }

  function begin(target, x, y, id, touch) {
    if (drag) return;
    suppressClickUntil = 0;
    const row = target.closest(selector);
    if (!row || target.closest('button,input,textarea,select,a,summary')) return;
    const rows = [...row.parentElement.children].filter(child => child.matches(selector));
    if (!rows.some(candidate => candidate !== row && canMove(row, candidate))) return;
    const from = rows.indexOf(row);
    const start = { rows, from, to: from, x, y, id, touch };
    drag = start;
    start.timer = setTimeout(() => {
      if (drag !== start || !row.isConnected) return;
      const rect = row.getBoundingClientRect();
      start.offset = y - rect.top;
      start.ghost = row.cloneNode(true);
      start.ghost.classList.add('task-ghost');
      start.ghost.setAttribute('aria-hidden', 'true');
      start.ghost.inert = true;
      Object.assign(start.ghost.style, {
        left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`
      });
      document.body.append(start.ghost);
      row.classList.add('drag-source');
    }, 350);
  }

  function move(x, y, event) {
    if (!drag.ghost) {
      if (Math.hypot(x - drag.x, y - drag.y) > 8) finish();
      return;
    }
    if (event.cancelable) event.preventDefault();
    drag.y = y;
    position();
    if (!drag.frame) drag.frame = requestAnimationFrame(scrollAtEdge);
  }

  root.addEventListener('touchstart', event => {
    if (event.touches.length !== 1) {
      finish();
      return;
    }
    if (!event.target.closest(selector)) return;
    const touch = event.changedTouches[0];
    begin(event.target, touch.clientX, touch.clientY, touch.identifier, true);
  }, { passive: true });
  root.addEventListener('touchmove', event => {
    if (!drag?.touch) return;
    const touch = Array.from(event.changedTouches).find(touch => touch.identifier === drag.id);
    if (touch) move(touch.clientX, touch.clientY, event);
  }, { passive: false });
  root.addEventListener('touchend', event => {
    if (!drag?.touch || !Array.from(event.changedTouches).some(touch => touch.identifier === drag.id)) return;
    if (drag.ghost && event.cancelable) event.preventDefault();
    finish(true);
  }, { passive: false });
  root.addEventListener('touchcancel', () => { if (drag?.touch) finish(); });
  root.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' && event.isPrimary && event.button === 0) {
      begin(event.target, event.clientX, event.clientY, event.pointerId, false);
    }
  });
  window.addEventListener('pointermove', event => {
    if (drag && !drag.touch && event.pointerId === drag.id) move(event.clientX, event.clientY, event);
  });
  window.addEventListener('pointerup', event => {
    if (drag && !drag.touch && event.pointerId === drag.id) finish(true);
  });
  window.addEventListener('pointercancel', event => {
    if (drag && !drag.touch && event.pointerId === drag.id) finish();
  });
  window.addEventListener('blur', () => finish());
  root.addEventListener('contextmenu', event => {
    if (event.target.closest(selector) && !event.target.closest('button,input')) event.preventDefault();
  });
  root.addEventListener('click', event => {
    if (event.target.closest(selector) && performance.now() < suppressClickUntil) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
}
