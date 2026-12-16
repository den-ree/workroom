function createEventDevice(closeEvent, linkFor = event => event.link) {
    const events = window.TIMELINE_EVENTS.filter(event => event.link?.startsWith('/events/'))
        .map(event => ({ ...event, slug: event.link.split('/')[2], year: event.date.slice(0, 4) }));
    document.body.insertAdjacentHTML('beforeend', `
    <dialog id="event" aria-labelledby="event-title">
      <div class="device">
        <header class="rail">
            <span class="brand">@den_ree</span>
            <span class="mode">Event log</span>
            <i class="vent"></i>
            <button class="close" aria-label="Close event" title="Close event">×</button>
        </header>
        <div id="screen"></div>
        <div class="trim" aria-hidden="true"><i></i><i></i><i></i></div>
      </div>
    </dialog>
    <dialog id="lightbox" aria-label="Event photo">
        <img alt="">
        <form method="dialog"><button aria-label="Close photo" class="tool">×</button></form>
    </dialog>
    `);
    const screen = document.querySelector('#screen');
    const device = document.querySelector('#event');
    const dialog = document.querySelector('#lightbox');
    const pages = new Map();

    const initialPath = location.pathname.replace(/\/(index\.html)?$/, '');
    const icons = {
        calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2"/>',
        pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.7"/>',
        sound: '<path d="M2 10v4m4-8v12m4-15v18m4-14v10m4-12v14m4-9v4"/>',
        external: '<path d="M6 18 18 6M7 6h11v11"/>',
        expand: '<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>',
        left: '<path d="m15 5-7 7 7 7"/>',
        right: '<path d="m9 5 7 7-7 7"/>',
        book: '<path d="M12 6c-3-2-6-2-10-1v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1zm0 0v14"/>',
        link: '<path d="m9 15 6-6m-5 0 4-4a4 4 0 0 1 6 6l-4 4m-2 0-4 4a4 4 0 0 1-6-6l4-4"/>',
        check: '<path d="m4 12 5 5L20 6"/>',
    };
    const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24">${icons[name]}</svg>`;
    const text = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
    const city = event => (event.city || '').replace(/, [A-Z]{2}$/, '').split(', ').pop();
    const date = event => event.date.length === 4 ? event.date :
        new Date(event.date + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

    function target(event) {
        const mark = event.logo ? `<img class="tl-node__mark" src="${text(event.logo)}" alt="">`
            : `<span class="tl-node__cross">+</span>`;
        return `<span class="tl-node__marker" aria-hidden="true">${mark}</span>`;
    }

    // Decorative audio-inspired artwork for events that have no photographs.
    function signal(event) {
        const phase = events.indexOf(event) + 1;
        const bars = Array.from({ length: 92 }, (_, i) => {
            const height = 3 + Math.abs(Math.sin(i * phase * .17) * Math.cos(i * .09 + phase)) * 82;
            return `<path d="M${i * 4} ${100 - height}v${height * 2}"/>`;
        });
        return `<svg class="signal" viewBox="0 0 364 200" aria-hidden="true">${bars.join('')}</svg>`;
    }

    // The static event article is also the accessible, no-JS version of the device.
    async function readPage(event) {
        if (pages.has(event)) return pages.get(event);
        const base = new URL(event.link + '/', location.origin);
        let doc = document;
        if (initialPath !== event.link) {
            const response = await fetch(base);
            if (!response.ok) throw new Error(response.status);
            doc = new DOMParser().parseFromString(await response.text(), 'text/html');
        }
        const body = doc.querySelector('main .note-body');
        if (!body) throw new Error('Missing event article');
        const description = body.querySelector('p');
        const paragraphs = Array.from(body.children).filter(node => node !== description);
        const actions = paragraphs.filter(node => node.matches('p') && node.children.length === 1 &&
            node.firstElementChild.matches('a') && node.textContent.trim() === node.firstElementChild.textContent.trim());
        const notes = paragraphs.filter(node => !actions.includes(node) && node.matches('p, .field-notes'));
        const info = {
            photos: Array.from(body.querySelectorAll('img[src]'), image => new URL(image.getAttribute('src'), base).href),
            location: doc.querySelector('.note-meta__location')?.textContent.trim(),
            description: description?.textContent,
            actions: actions.map(node => ({
                url: new URL(node.firstElementChild.getAttribute('href'), base).href,
                label: node.textContent.trim(),
            })),
            notes,
            embed: body.querySelector('iframe'),
        };
        pages.set(event, info);
        return info;
    }

    function neighbour(event, newer) {
        const label = newer ? 'Newer event' : 'Older event';
        const direction = newer ? 'newer' : 'older';
        const arrow = `<span class="arrow">${icon(newer ? 'left' : 'right')}</span>`;
        if (!event) return `<span class="jump ${direction}" aria-hidden="true">${arrow}</span>`;
        return `<a class="jump ${direction}" href="${text(linkFor(event))}" aria-label="${label}: ${text(event.title)}">
            ${arrow}<span class="destination"><small>${label}</small><strong>${text(event.title)}</strong></span>
        </a>`;
    }

    function photoViewer(event, photos) {
        const viewer = screen.querySelector('.viewer');
        const image = viewer.querySelector('img');
        let index = 0;
        function update(step) {
            index = (index + step + photos.length) % photos.length;
            image.src = photos[index];
            image.alt = `${event.title}, ${date(event)} · Photo ${index + 1}`;
            if (photos.length > 1) viewer.querySelector('output').textContent = `${index + 1} / ${photos.length}`;
        }
        update(0);
        viewer.querySelectorAll('[data-step]').forEach(button => {
            button.onclick = () => update(Number(button.dataset.step));
        });
        viewer.querySelector('.expand').onclick = () => {
            const large = dialog.querySelector('img');
            large.src = image.src;
            large.alt = image.alt;
            dialog.showModal();
        };
    }

    async function copyLink(button) {
        try {
            await navigator.clipboard.writeText(location.href);
            button.innerHTML = `${icon('check')}<span role="status">Link copied</span>`;
            setTimeout(() => { button.innerHTML = icon('link'); }, 1800);
        } catch {
            prompt('Copy event link', location.href);
        }
    }

    let request = 0;
    async function showEvent(event) {
        const token = ++request;
        dialog.close();
        const i = events.indexOf(event);
        let page;
        try {
            page = await readPage(event);
        } catch {
            page = { actions: [{ url: event.link, label: 'Event details' }], notes: [] };
        }
        if (token !== request) return;
        const timelinePhotos = event.images || [];
        const photos = [...new Set([...(page.photos || []), ...timelinePhotos.map(src => new URL(src, location.href).href)])];
        const venue = page.location || event.city;
        const description = page.description || event.description;
        const category = event.badges?.join(' / ') || event.kind || 'Performance';
        screen.innerHTML = `
            <article class="arrival">
                <div class="details lcd">
                    <div class="category">${icon('sound')} ${text(category)}</div>
                    <h1 id="event-title" tabindex="-1">${text(event.title.replace(' - ', ' – '))}</h1>
                    <div class="facts">
                        <time datetime="${event.date}">${icon('calendar')}${date(event)}</time>
                        <span>${icon('pin')}${text(venue)}</span>
                    </div>
                    ${description ? `<p>${text(description)}</p>` : ''}
                    <div class="actions">
                        ${page.actions.map(action => `<a href="${text(action.url)}" target="_blank" rel="noopener">${text(action.label)} ${icon('external')}</a>`).join('')}
                        <button class="copy" aria-label="Copy event link" title="Copy event link">${icon('link')}</button>
                    </div>
                </div>
                <div class="media">
                    <div class="viewer">
                        ${photos.length ? `
                            <img class="photo" alt="">
                            <button class="expand" aria-label="Enlarge photo"><span class="tool">${icon('expand')}</span></button>
                            ${photos.length > 1 ? `<div class="gallery">
                                <button data-step="-1" aria-label="Previous photo">${icon('left')}</button>
                                <output></output>
                                <button data-step="1" aria-label="Next photo">${icon('right')}</button>
                            </div>` : ''}
                        ` : signal(event)}
                        <div class="coordinates">${target(event)}
                            <span>${text(city(event))}</span>
                        </div>
                    </div>
                    ${page.notes.length ? `<aside class="notes"><h2>${icon('book')} Field notes</h2></aside>` : ''}
                </div>
            </article>
            ${page.embed ? `<details class="slides"><summary>Preview ${text(page.embed.title)}</summary></details>` : ''}
            <nav class="controls" aria-label="Travel between events">
                ${neighbour(events[i - 1], true)}
                ${neighbour(events[i + 1], false)}
            </nav>`;
        if (photos.length) photoViewer(event, photos);
        const note = screen.querySelector('.notes');
        page.notes.forEach(node => note.append(node.cloneNode(true)));
        if (page.embed) {
            const slides = screen.querySelector('.slides');
            slides.addEventListener('toggle', () => slides.append(page.embed.cloneNode(true)), { once: true });
        }
        screen.querySelector('.copy').onclick = e => copyLink(e.currentTarget);
        if (!device.open) device.showModal();
        device.scrollTop = 0;
        screen.querySelector('h1').focus({ preventScroll: true });
    }

    device.querySelector('.close').onclick = closeEvent;
    device.oncancel = e => { e.preventDefault(); closeEvent(); };
    device.onclick = e => { if (e.target === device) closeEvent(); };
    dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
    function hide() {
        ++request;
        dialog.close();
        device.close();
    }

    return { events, show: showEvent, hide, icon, text, city, date, target };
}
