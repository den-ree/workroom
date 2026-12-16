// An event opened from the map or music log occupies one history entry.
// Visiting its URL directly still works without loading the map first.
(() => {
    if (!window.TIMELINE_EVENTS || !window.HTMLDialogElement) return;
    const standalone = document.body.classList.contains('event-page');
    const pageTitle = document.title;
    const viewer = createEventDevice(close);
    const byPath = new Map(viewer.events.map(event => [event.link, event]));
    const lookup = path => byPath.get(path.replace(/\/(index\.html)?$/, ''));

    function close() {
        if (standalone) {
            const event = lookup(location.pathname);
            location.assign(event ? `/#event-${event.slug}` : '/');
        } else {
            history.back();
        }
    }

    function render() {
        const event = lookup(location.pathname);
        if (!event) {
            viewer.hide();
            document.title = pageTitle;
            return;
        }
        document.title = `${event.title} - Den Ree`;
        viewer.show(event);
        document.dispatchEvent(new CustomEvent('event-selected', { detail: event.link }));
    }

    document.addEventListener('click', e => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const link = e.target.closest('a[href]');
        if (!link || link.target || link.hasAttribute('download') || link.origin !== location.origin) return;
        const event = lookup(link.pathname);
        if (!event) return;
        e.preventDefault();
        if (lookup(location.pathname)) {
            history.replaceState(history.state, '', event.link);
        } else {
            history.pushState(null, '', event.link);
        }
        render();
    });
    window.addEventListener('popstate', render);
    if (standalone) render();
})();
