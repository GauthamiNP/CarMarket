// Server-backed sessions, seller communication, and marketplace workflows.
let remote = false;
let market = null;
let sortOrder = '';
let resultPage = 1;
const pageSize = 6;

async function request(path, data) {
    let response;
    try {
        response = await fetch('/api/' + path, data === undefined ? {} : {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
    } catch {
        throw new Error('CarMarket is unavailable. Check the local server and try again.');
    }
    if (!response.headers.get('Content-Type')?.startsWith('application/json')) {
        throw new Error('Start CarMarket with python3 server.py to use this feature.');
    }
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    market = result;
    state = { cars: result.cars, user: result.user?.id };
}

function updateNavigation() {
    document.querySelector('#identity').textContent = remote
        ? (market.user?.name || 'Sign in')
        : 'Demo ' + (state.user === 'alex' ? 'Seller: Alex' : 'Buyer: Sam');
    document.querySelector('#mineNav').hidden = remote && !market.user;
    document.querySelector('#registerNav').hidden = !remote || Boolean(market.user);
    document.querySelector('#inboxNav').hidden = !market?.user;
    document.querySelector('#moderationNav').hidden = market?.user?.role !== 'admin';
}

async function boot() {
    if (location.protocol !== 'file:') {
        try {
            await request('market');
            remote = true;
        } catch (error) {
            console.info(error.message);
        }
    }
    redraw();
}

async function action(name, data, message, destination, form) {
    const buttons = form ? [...form.querySelectorAll('button[type=submit]')] : [];
    buttons.forEach(button => { button.disabled = true; });
    try {
        await request('action/' + name, data);
        toast(message);
        if (destination) go(destination);
        else redraw();
    } catch (error) {
        if (form) form.querySelector('.form-error').textContent = error.message;
        else toast(error.message);
    } finally {
        buttons.forEach(button => { button.disabled = false; });
    }
}

function sellerName(car) {
    return car.seller || (car.owner === 'alex' ? 'Alex' : 'Sam');
}

function vehicleTitle(car) {
    return [car.year, car.make, car.model].join(' ');
}

function sortField() {
    const options = { '': 'Default', low: 'Price low to high', high: 'Price high to low', newest: 'Newest listings' };
    return `<div class="field"><label for="sort">Sort results</label><select id="sort">
        ${Object.entries(options).map(([value, label]) =>
        `<option value="${value}" ${value === sortOrder ? 'selected' : ''}>${label}</option>`).join('')}
        </select></div>`;
}

function sortListings(cars) {
    if (sortOrder === 'low') return cars.sort((a, b) => a.price - b.price);
    if (sortOrder === 'high') return cars.sort((a, b) => b.price - a.price);
    if (sortOrder === 'newest') return cars.sort((a, b) => b.id - a.id);
    return cars;
}

function pageListings(cars) {
    resultPage = Math.min(resultPage, Math.max(1, Math.ceil(cars.length / pageSize)));
    const start = (resultPage - 1) * pageSize;
    return cars.slice(start, start + pageSize);
}

function pagination(total) {
    const pages = Math.ceil(total / pageSize);
    if (pages <= 1) return '';
    return `<div class="pagination" role="group" aria-label="Result pages">
        <button class="btn secondary" onclick="changePage(-1)" ${resultPage === 1 ? 'disabled' : ''}>Previous</button>
        <span>Page ${resultPage} of ${pages}</span>
        <button class="btn secondary" onclick="changePage(1)" ${resultPage === pages ? 'disabled' : ''}>Next</button>
    </div>`;
}

function changePage(step) {
    resultPage += step;
    redraw();
    document.querySelector('.page-head')?.scrollIntoView({ block: 'start' });
    document.querySelector('.pagination button:not(:disabled)')?.focus({ preventScroll: true });
}

function errorField() {
    return '<p class="form-error" role="alert"></p>';
}

function listingActions(car) {
    if (!remote) return '<p class="hint">Run python3 server.py to sign in, contact sellers, and report listings.</p>';
    const other = car.owner !== state.user;
    return `${other && !car.sold ? `<button class="btn" onclick="go('inquire',${car.id})">Contact seller</button>` : ''}
        <button class="btn text" onclick="go('seller',${car.id})">Seller profile</button>
        ${other ? `<button class="btn text" onclick="go('report',${car.id})">Report listing</button>` : ''}`;
}

function soldButton(car) {
    if (!remote) return '';
    if (car.sold) return '<span class="badge">Sold</span>';
    return `<button class="btn secondary" onclick="action('sold', { id: ${car.id} }, 'Listing marked sold')">Mark as sold</button>`;
}

function photoField(car) {
    if (!remote) return '';
    return `<div class="field">
        <label for="vehicle-photo">${car.photo ? 'Replace vehicle photo' : 'Upload vehicle photo'}</label>
        <input name="photo" id="vehicle-photo" type="file" accept="image/jpeg,image/png,image/webp"
            aria-describedby="photo-help" onchange="previewPhoto(this)">
        <img class="photo-preview" alt="Selected vehicle photo" hidden>
        <span class="hint" id="photo-help">Optional. JPEG, PNG, or WebP up to 750 KB.</span>
    </div>${errorField()}`;
}

function previewPhoto(input) {
    const file = input.files[0];
    const preview = input.form.querySelector('.photo-preview');
    if (preview.src) URL.revokeObjectURL(preview.src);
    preview.hidden = true;
    preview.removeAttribute('src');
    const error = input.form.querySelector('.form-error');
    error.textContent = '';
    if (!file) return;
    if (file.size > 750000 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        error.textContent = 'Choose a JPEG, PNG, or WebP image up to 750 KB.';
        input.value = '';
        return;
    }
    preview.onload = () => { preview.hidden = false; };
    preview.onerror = () => {
        error.textContent = 'The selected photo could not be displayed.';
        input.value = '';
    };
    preview.src = URL.createObjectURL(file);
}

async function saveListing(form, id) {
    const button = form.querySelector('button[type=submit]');
    button.disabled = true;
    try {
        const fields = Object.fromEntries(new FormData(form));
        const file = fields.photo;
        delete fields.photo;
        if (file.size > 750000) throw new Error('Choose an image up to 750 KB.');
        if (file.size) {
            fields.photo = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.onerror = () => reject(new Error('The selected photo could not be read.'));
                reader.readAsDataURL(file);
            });
        }
        for (const field of ['year', 'price', 'miles']) fields[field] = Number(fields[field]);
        await action(id ? 'edit' : 'create', { ...fields, id }, id ? 'Listing updated' : 'Listing published', 'mine', form);
    } catch (error) {
        form.querySelector('.form-error').textContent = error.message;
    } finally {
        button.disabled = false;
    }
}

function panel(title, content) {
    return `<section class="content-box narrow"><h1>${title}</h1>${content}</section>`;
}

function authView(register) {
    return panel(register ? 'Create an account' : 'Sign in', `
        <form onsubmit="authenticate(event, '${register ? 'register' : 'login'}')">
            ${register ? '<div class="field"><label for="display-name">Display name</label><input id="display-name" name="name" required maxlength="60" autocomplete="name"></div>' : ''}
            <div class="field"><label for="username">Username</label><input id="username" name="username" required minlength="3" maxlength="32" autocomplete="username"></div>
            <div class="field"><label for="password">Password</label><input type="password" id="password"
                name="password" required minlength="${register ? 12 : 1}" maxlength="128" autocomplete="${register ? 'new-password' : 'current-password'}"></div>
            <button class="btn" type="submit">${register ? 'Create account' : 'Sign in'}</button>
            <button class="btn text" type="button" onclick="go('${register ? 'login' : 'register'}')">${register ? 'Back to sign in' : 'Create account'}</button>
            ${errorField()}
        </form>`);
}

async function authenticate(event, mode) {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type=submit]');
    button.disabled = true;
    try {
        await request(mode, Object.fromEntries(new FormData(form)));
        go('browse');
    } catch (error) {
        form.querySelector('.form-error').textContent = error.message;
    } finally {
        button.disabled = false;
    }
}

async function logout() {
    try {
        await request('logout', {});
        go('browse');
    } catch (error) {
        toast(error.message);
    }
}

function communicationView(car, reporting) {
    if (!market.user) return authView(false);
    if (car.owner === state.user || (car.sold && !reporting)) return panel('Listing unavailable', '');
    const name = reporting ? 'reason' : 'message';
    return panel(reporting ? 'Report listing' : 'Contact seller', `<p>${h(vehicleTitle(car))} · Seller ${h(sellerName(car))}</p>
        <form onsubmit="sendCommunication(event, ${car.id}, ${reporting})">
            <div class="field"><label for="communication">${reporting ? 'Why are you reporting this listing?' : 'Message to seller'}</label>
                <textarea name="${name}" id="communication" rows="5" required maxlength="500"></textarea></div>
            <button class="btn" type="submit">${reporting ? 'Submit report' : 'Send inquiry'}</button>
            <button class="btn text" type="button" onclick="go('detail',${car.id})">Cancel</button>
            ${errorField()}
        </form>`);
}

function sendCommunication(event, id, reporting) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    return reporting
        ? action('report', { id, ...fields }, 'Report submitted', 'detail', form)
        : action('inquire', { id, ...fields }, 'Inquiry sent', 'inbox', form);
}

function inbox() {
    const items = [...market.inquiries].reverse().map(item => {
        const received = item.seller === state.user;
        const other = market.profiles[received ? item.buyer : item.seller];
        return `<article class="entry"><h2>${h(item.title)}</h2><div class="sub">${received ? 'Received from' : 'Sent to'} ${h(other)}</div>
            <p>${h(item.message)}</p></article>`;
    });
    return panel('Seller inquiries', items.join('') || '<p>No inquiries yet.</p>');
}

function moderation() {
    if (market.user?.role !== 'admin') return panel('Moderator access required', '');
    const reports = [...market.reports].reverse().map(report => `<article class="entry">
        <h2>${h(report.title)}</h2><div class="sub">${h(report.status)} · Reported by ${h(market.profiles[report.buyer])}</div>
        <p>${h(report.reason)}</p>
        ${report.status === 'Pending' ? `<button class="btn secondary" onclick="action('moderate', {report: '${report.id}', decision: 'Dismissed'}, 'Report dismissed')">Dismiss report</button>
        <button class="btn danger" onclick="action('moderate', {report: '${report.id}', decision: 'Removed'}, 'Listing removed')">Remove listing</button>` : ''}
    </article>`);
    return panel('Moderation queue', reports.join('') || '<p>No reports yet.</p>');
}

function sprintView() {
    if (page === 'login' || page === 'register') return authView(page === 'register');
    if (page === 'account') return panel(h(market.user.name), '<button class="btn secondary" onclick="logout()">Sign out</button>');
    if (page === 'inbox') return inbox();
    if (page === 'moderate') return moderation();
    const car = getCars().find(item => item.id === window.selected);
    if (!car) return panel('Listing unavailable', '');
    if (page === 'seller') {
        const listings = getCars().filter(item => item.owner === car.owner && !item.sold);
        return `<div class="page-head"><div><h1>${h(sellerName(car))}</h1><div class="sub">${listings.length} available ${listings.length === 1 ? 'vehicle' : 'vehicles'}</div></div></div>
            <div class="listing-grid">${listings.map(card).join('')}</div>`;
    }
    return communicationView(car, page === 'report');
}

boot();
