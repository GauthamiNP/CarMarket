const inventory = [{
    id: 101,
    year: 2018,
    make: 'Honda',
    model: 'Civic EX',
    price: 15900,
    miles: 61200,
    location: 'Jersey City, NJ',
    condition: 'Good',
    description: 'Reliable commuter with recent maintenance, backup camera, and clean interior.',
    owner: 'alex',
    color: ['#6aa2df', '#b5d7f9'],
    icon: '🚙',
    photo: 'assets/demo-civic.jpg'
}, {
    id: 102,
    year: 2020,
    make: 'Toyota',
    model: 'Camry SE',
    price: 22450,
    miles: 38500,
    location: 'Fort Lee, NJ',
    condition: 'Excellent',
    description: 'Well maintained sedan with sport trim, Bluetooth, and automatic transmission.',
    owner: 'sam',
    color: ['#586b85', '#afc8e5'],
    icon: '🚘',
    photo: 'assets/toyota-camry.jpg'
}, {
    id: 103,
    year: 2017,
    make: 'Subaru',
    model: 'Outback',
    price: 16990,
    miles: 77200,
    location: 'Hoboken, NJ',
    condition: 'Good',
    description: 'All-wheel drive wagon with roof rails and spacious cargo area.',
    owner: 'sam',
    color: ['#608b8b', '#b2d1c7'],
    icon: '🚗',
    photo: 'assets/subaru-outback.jpg'
}, {
    id: 104,
    year: 2021,
    make: 'Mazda',
    model: 'CX-5',
    price: 24500,
    miles: 31700,
    location: 'Newark, NJ',
    condition: 'Excellent',
    description: 'Comfortable crossover with blind spot monitoring and heated seats.',
    owner: 'alex',
    color: ['#9d6b82', '#e7b4cb'],
    icon: '🚙',
    photo: 'assets/mazda-cx5.jpg'
}, {
    id: 105,
    year: 2019,
    make: 'Ford',
    model: 'Mustang EcoBoost',
    price: 23900,
    miles: 48000,
    location: 'Brooklyn, NY',
    condition: 'Good',
    description: 'Fun coupe with turbo engine, reverse camera, and updated tires.',
    owner: 'sam',
    color: ['#ae8158', '#ebcda5'],
    icon: '🏎️',
    photo: 'assets/ford-mustang.jpg'
}, {
    id: 106,
    year: 2016,
    make: 'Lexus',
    model: 'ES 350',
    price: 18200,
    miles: 84900,
    location: 'Queens, NY',
    condition: 'Good',
    description: 'Comfortable V6 sedan with power seats and quiet ride.',
    owner: 'alex',
    color: ['#7f8db6', '#cad2ed'],
    icon: '🚘',
    photo: 'assets/lexus-es350.jpg'
}];
const storageKey = 'carmarket-demo-20261228';

function initial() {
    return {
        cars: structuredClone(inventory),
        user: 'alex',
        favorites: {
            alex: [],
            sam: []
        }
    }
}
let state;
try {
    state = JSON.parse(localStorage.getItem(storageKey)) || initial()
} catch (e) {
    state = initial()
}
let page = 'browse';
let search = {
    q: '',
    maxPrice: '',
    minYear: '',
    maxMiles: ''
};

function save() {
    if (remote) return;
    try {
        localStorage.setItem(storageKey, JSON.stringify(state))
    } catch (error) {
        console.info(error.message)
    }
}

function h(s) {
    return String(s).replace(/[&<>"']/g, c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    } [c]))
}

function usd(n) {
    return '$' + Number(n).toLocaleString('en-US')
}

function art(c) {
    const picture = c.photo
        ? `<img src="${h(c.photo)}" alt="${h(vehicleTitle(c))}">`
        : `<div class="no-photo"><svg viewBox="0 0 64 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M10 24H5v-8l9-3 8-8h20l9 8 8 3v8h-5M20 24h24M15 13h35M32 5v8"/><circle cx="15" cy="24" r="5"/><circle cx="49" cy="24" r="5"/></svg>No photo yet</div>`;
    return `<div class="car-art">${picture}${c.sold ? '<span class="badge">Sold</span>' : ''}</div>`
}

function getCars() {
    return state.cars.filter(c => c.active !== false)
}

function getFav() {
    return remote ? market.favorites : state.favorites[state.user] || []
}

function toast(s) {
    let t = document.querySelector('#toast');
    t.textContent = s;
    t.style.display = 'block';
    setTimeout(() => t.style.display = 'none', 2500)
}

function redraw() {
    updateNavigation();
    document.getElementById('favCount').textContent = getFav().length || '';
    save();
    render()
}

function go(x, arg) {
    if (remote && ['mine', 'create', 'edit', 'inbox', 'moderate'].includes(x) && !market.user) x = 'login';
    page = x;
    if (arg !== undefined) window.selected = arg;
    window.scrollTo(0, 0);
    redraw();
    const heading = document.querySelector('#app h1, #app h2');
    if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
    }
}

function switchUser() {
    if (remote) return go(market.user ? 'account' : 'login');
    state.user = state.user === 'alex' ? 'sam' : 'alex';
    toast('Switched to ' + (state.user === 'alex' ? 'Alex' : 'Sam') + ' demo profile');
    redraw()
}

function card(c) {
    return `<article class="card">${art(c)}<div class="card-body">
        <div class="car-title">${h(vehicleTitle(c))}</div>
        <div class="sub">${Number(c.miles).toLocaleString()} mi · ${h(c.location)}</div>
        <div class="card-foot"><span class="price">${usd(c.price)}</span><button class="small-btn" aria-label="View details for ${h(vehicleTitle(c))}" onclick="go('detail',${c.id})">View details →</button></div>
    </div></article>`
}

function filterSelect(id, label, any, values, format) {
    const options = values.map(value =>
        `<option value="${value}" ${String(search[id]) === String(value) ? 'selected' : ''}>${format(value)}</option>`);
    return `<div class="field"><label for="${id}">${label}</label><select id="${id}"><option value="">${any}</option>${options.join('')}</select></div>`
}

function filterPanel() {
    return `<aside class="panel"><h2>Filters</h2><div class="filter-fields">
        <div class="field"><label for="q">Search make or model</label><input id="q" placeholder="e.g. Toyota Camry" value="${h(search.q)}"></div>
        ${filterSelect('maxPrice', 'Maximum price', 'Any price', [15000, 20000, 25000, 30000], usd)}
        ${filterSelect('minYear', 'Minimum year', 'Any year', [2016, 2018, 2020, 2022], String)}
        ${filterSelect('maxMiles', 'Maximum mileage', 'Any mileage', [40000, 60000, 80000, 100000], x => x.toLocaleString() + ' miles')}
        ${sortField()}</div>
        <button class="btn full" onclick="applyFilters()">Apply filters</button>
        <button class="btn text full" onclick="clearFilters()">Clear filters</button></aside>`
}

function browse(favs = false) {
    let cars = getCars();
    if (favs) {
        cars = cars.filter(c => getFav().includes(c.id))
    } else {
        cars = cars.filter(c => !c.sold);
        cars = cars.filter(c => (!search.q || (c.year + ' ' + c.make + ' ' + c.model + ' ' + c.location).toLowerCase().includes(search.q.toLowerCase())) && (!search.maxPrice || c.price <= Number(search.maxPrice)) && (!search.minYear || c.year >= Number(search.minYear)) && (!search.maxMiles || c.miles <= Number(search.maxMiles)))
    }
    if (!favs) cars = sortListings(cars);
    const total = cars.length;
    if (!favs) cars = pageListings(cars);
    const heading = `<div class="page-head"><div><h1>${favs ? 'Saved cars' : 'Used cars'}</h1><div class="sub">${total} ${total === 1 ? 'vehicle' : 'vehicles'}</div></div></div>`;
    const results = cars.length
        ? `<div class="listing-grid">${cars.map(card).join('')}</div>`
        : `<div class="empty">${favs ? 'No saved cars yet. Open a listing to save it here.' : 'No cars match these filters.'}</div>`;
    if (favs) return heading + results;
    return `${heading}<div class="layout">${filterPanel()}<section aria-label="Results">${results}${pagination(total)}</section></div>`
}

function applyFilters() {
    resultPage = 1;
    sortOrder = document.getElementById('sort').value;
    for (const f of ['q', 'maxPrice', 'minYear', 'maxMiles']) search[f] = document.getElementById(f).value;
    redraw()
}

function clearFilters() {
    resultPage = 1;
    sortOrder = '';
    search = {
        q: '',
        maxPrice: '',
        minYear: '',
        maxMiles: ''
    };
    redraw()
}

function detail(id) {
    let c = state.cars.find(c => c.id === id);
    if (!c || c.active === false) return `<div class="empty">Listing not available.</div>`;
    let saved = getFav().includes(id);
    return `<button class="btn text back" onclick="go('browse')">← Back to used cars</button>
        <div class="content-box detail">${art(c)}<div>
            <h1>${h(vehicleTitle(c))}</h1>
            <div class="price">${usd(c.price)}</div>
            <dl class="statbar"><div><dt>Mileage</dt><dd>${c.miles.toLocaleString()} mi</dd></div><div><dt>Year</dt><dd>${c.year}</dd></div><div><dt>Condition</dt><dd>${h(c.condition)}</dd></div></dl>
            <p>${h(c.description)}</p>
            <p class="sub">${h(c.location)} · Seller ${h(sellerName(c))}</p>
            <div class="listing-actions"><button class="btn ${saved || !c.sold && c.owner !== state.user && remote ? 'secondary' : ''}" onclick="favorite(${c.id})">${saved ? 'Remove from favorites' : 'Save to favorites'}</button>${listingActions(c)}</div>
        </div></div>`
}

function favorite(id) {
    if (remote && !market.user) return go('login');
    if (remote) return action('favorite', {
        id
    }, 'Favorites updated');
    let fav = getFav();
    state.favorites[state.user] = fav.includes(id) ? fav.filter(x => x !== id) : [...fav, id];
    toast(fav.includes(id) ? 'Removed from favorites' : 'Added to favorites');
    redraw()
}

function form(editId) {
    let c = editId ? state.cars.find(x => x.id === editId) : null;
    if (c && c.owner !== state.user) return `<div class="empty">Only the owner can edit this listing.</div>`;
    let x = c || {
        year: 2020,
        make: '',
        model: '',
        price: '',
        miles: '',
        location: '',
        condition: 'Good',
        description: ''
    };
    return `<div class="narrow"><button class="btn text back" onclick="go('mine')">← Back to your listings</button><div class="content-box"><div class="page-head"><h1>${c ? 'Edit listing' : 'Post a car'}</h1></div><form id="vehicleform" onsubmit="submitForm(event,${editId || 'null'})"><div class="two-col"><div class="field"><label for="listing-make">Make</label><input id="listing-make" name="make" required maxlength="40" value="${h(x.make)}" placeholder="Toyota"></div><div class="field"><label for="listing-model">Model</label><input id="listing-model" name="model" required maxlength="50" value="${h(x.model)}" placeholder="Camry LE"></div><div class="field"><label for="listing-year">Year</label><input id="listing-year" name="year" type="number" min="1980" max="2027" required value="${x.year}"></div><div class="field"><label for="listing-price">Price (USD)</label><input id="listing-price" name="price" type="number" min="100" required value="${x.price}" placeholder="18000"></div><div class="field"><label for="listing-miles">Mileage</label><input id="listing-miles" name="miles" type="number" min="0" required value="${x.miles}" placeholder="45000"></div><div class="field"><label for="listing-location">Location</label><input id="listing-location" name="location" required maxlength="70" value="${h(x.location)}" placeholder="Hoboken, NJ"></div><div class="field"><label for="listing-condition">Condition</label><select id="listing-condition" name="condition">${['Excellent', 'Good', 'Fair'].map(y => `<option ${x.condition === y ? 'selected' : ''}>${y}</option>`).join('')}</select></div></div><div class="field"><label for="listing-description">Description</label><textarea id="listing-description" name="description" rows="4" required maxlength="400" placeholder="Service history, features, condition details...">${h(x.description)}</textarea></div>${photoField(x)}<button class="btn" type="submit">${c ? 'Save changes' : 'Publish listing'}</button></form></div></div>`
}

function submitForm(e, id) {
    e.preventDefault();
    if (remote) return saveListing(e.target, id);
    let d = Object.fromEntries(new FormData(e.target).entries());
    let c = {
        make: d.make.trim(),
        model: d.model.trim(),
        year: +d.year,
        price: +d.price,
        miles: +d.miles,
        location: d.location.trim(),
        condition: d.condition,
        description: d.description.trim()
    };
    if (!c.make || !c.model || !c.location || !c.description || c.price <= 0 || c.miles < 0 || c.year < 1980 || c.year > 2027) {
        toast('Please check required fields');
        return
    }
    if (id) {
        let old = state.cars.find(x => x.id === id);
        if (!old || old.owner !== state.user) {
            toast('Not authorized');
            return
        }
        Object.assign(old, c)
    } else {
        c.id = Math.max(...state.cars.map(x => x.id)) + 1;
        c.owner = state.user;
        c.color = ['#5d8aaa', '#9bc5dc'];
        c.icon = '🚗';
        state.cars.unshift(c)
    }
    toast(id ? 'Listing updated' : 'Listing published');
    go('mine')
}

function deactivate(id) {
    if (remote) return action('deactivate', {
        id
    }, 'Listing deactivated');
    let c = state.cars.find(x => x.id === id);
    if (!c || c.owner !== state.user) {
        toast('Not authorized');
        return
    }
    c.active = false;
    toast('Listing deactivated');
    go('mine')
}

function mine() {
    let rows = state.cars.filter(x => x.owner === state.user && x.active !== false);
    return `<div class="page-head"><div><h1>My listings</h1><div class="sub">Cars posted by ${h(market?.user?.name || (state.user === 'alex' ? 'Alex' : 'Sam'))}</div></div></div>
        ${rows.length ? `<div class="content-box listings">${rows.map(c => `<div class="mine-row"><div><strong>${h(vehicleTitle(c))}</strong><div class="sub">${usd(c.price)} · ${c.miles.toLocaleString()} mi · ${h(c.location)}</div></div>
            <div class="listing-actions">${soldButton(c)}<button class="btn secondary" onclick="go('edit',${c.id})">Edit</button><button class="btn danger" onclick="deactivate(${c.id})">Deactivate</button></div></div>`).join('')}</div>`
        : '<div class="empty">You have no active listings.</div>'}`
}

// Sample photos from Wikimedia Commons. The licenses require these credits.
const photoCredits = [
    ['Honda Civic EX', 'SsmIntrigue', 'https://commons.wikimedia.org/wiki/File:2018_Honda_Civic_EX,_Front_Left,_05-09-2021.jpg', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0'],
    ['Toyota Camry SE', 'Alexander-93', 'https://commons.wikimedia.org/wiki/File:Toyota_Camry_SE_P4160499.jpg', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0'],
    ['Subaru Outback', 'RL GNZLZ from Chile', 'https://commons.wikimedia.org/wiki/File:Subaru_Outback_3.6R_Premium_2017_(25960903457).jpg', 'CC BY-SA 2.0', 'https://creativecommons.org/licenses/by-sa/2.0'],
    ['Mazda CX-5', 'Calreyn88', 'https://commons.wikimedia.org/wiki/File:2021_Mazda_CX-5_Sport_Black_Auto.jpg', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0'],
    ['Ford Mustang EcoBoost', 'Chanokchon', 'https://commons.wikimedia.org/wiki/File:2018_Ford_Mustang_2.3L_EcoBoost_Coupe_Performance_Pack.jpg', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0'],
    ['Lexus ES 350', 'Ethan Llamas', 'https://commons.wikimedia.org/wiki/File:Lexus_ES_350_2016.jpg', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0']
];

function creditsView() {
    return panel('Photo credits', `<p>These sample photos come from Wikimedia Commons. They were resized, and listings may show them cropped.</p>
        ${photoCredits.map(([car, author, source, license, licenseUrl]) => `<div class="entry"><strong>${car}</strong>
            <div class="sub"><a href="${source}">Photo</a> by ${author}, <a href="${licenseUrl}">${license}</a></div></div>`).join('')}`)
}

function render() {
    let app = document.getElementById('app');
    app.innerHTML = page === 'browse' ? browse() : page === 'favorites' ? browse(true) : page === 'detail' ? detail(window.selected) : page === 'create' ? form(null) : page === 'edit' ? form(window.selected) : page === 'mine' ? mine() : page === 'credits' ? creditsView() : sprintView()
}

function resetDemo() {
    localStorage.removeItem(storageKey);
    state = initial();
    search = {
        q: '',
        maxPrice: '',
        minYear: '',
        maxMiles: ''
    };
    go('browse')
}