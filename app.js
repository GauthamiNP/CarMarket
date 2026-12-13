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
    icon: '🚙'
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
    icon: '🚘'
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
    icon: '🚗'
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
    icon: '🚙'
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
    icon: '🏎️'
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
    icon: '🚘'
}];
const storageKey = 'carmarket-demo-20261028';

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

function art(c, cls = '') {
    return `<div class="car-art ${cls}" style="--a:${c.color[0]};--b:${c.color[1]}"><span class="badge">${c.sold ? "Sold" : h(c.condition)}</span>${c.photo ? `<img src="${h(c.photo)}" alt="${h(vehicleTitle(c))}">` : `<span class="car" aria-hidden="true">${c.icon}</span>`}</div>`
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
    return `<article class="card">${art(c)}<div class="card-body"><div class="car-title">${h(c.year + ' ' + c.make + ' ' + c.model)}</div><div class="price">${usd(c.price)}</div><div class="meta"><span>◉ ${Number(c.miles).toLocaleString()} mi</span><span>⌖ ${h(c.location)}</span></div><div class="card-foot"><span>Listed by ${h(sellerName(c))}</span><button class="small-btn" onclick="go('detail',${c.id})">View Details →</button></div></div></article>`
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
    let panel = favs ? '' : `<aside class="panel"><h3>Find the right car</h3><div class="field"><label for="q">Search make or model</label><input id="q" placeholder="e.g. Toyota Camry" value="${h(search.q)}"></div><div class="field"><label for="maxPrice">Maximum price</label><select id="maxPrice"><option value="">Any price</option>${[15000, 20000, 25000, 30000].map(x => `<option value="${x}" ${String(search.maxPrice) === String(x) ? 'selected' : ''}>${usd(x)}</option>`).join('')}</select></div><div class="field"><label for="minYear">Minimum year</label><select id="minYear"><option value="">Any year</option>${[2016, 2018, 2020, 2022].map(x => `<option ${String(search.minYear) === String(x) ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="field"><label for="maxMiles">Maximum mileage</label><select id="maxMiles"><option value="">Any mileage</option>${[40000, 60000, 80000, 100000].map(x => `<option value="${x}" ${String(search.maxMiles) === String(x) ? 'selected' : ''}>${Number(x).toLocaleString()} miles</option>`).join('')}</select></div>${sortField()}<button class="btn full" onclick="applyFilters()">Apply Filters</button><button class="btn ghost full" style="margin-top:9px" onclick="clearFilters()">Clear Filters</button></aside>`;
    return `<section class="hero"><div><div class="kicker" style="color:#a9ceff">YOUR NEXT DRIVE STARTS HERE</div><h1>Discover cars worth driving.</h1><p>Explore trusted-looking sample listings in our classroom marketplace.</p></div><div class="shape">🚘</div></section><div class="layout ${favs ? 'favorites-layout' : ''}">${panel}<section><div class="header-row"><div><h2>${favs ? 'Saved vehicles' : 'Explore available cars'}</h2><div class="sub">${total} ${total === 1 ? 'vehicle' : 'vehicles'} found · Northeast sample inventory</div></div>${favs ? '<button class="btn secondary" onclick="go(\'browse\')">Browse Cars</button>' : '<span class="pill">● Listings updated</span>'}</div>${cars.length ? `<div class="listing-grid">${cars.map(card).join('')}</div>` : `<div class="empty">No cars match your selection. Try changing your filters or saving a vehicle.</div>`}${favs ? "" : pagination(total)}</section></div>`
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
    return `<div class="toolbar"><button class="btn ghost" onclick="go('browse')">← Back to marketplace</button></div><div class="content-box detail">${art(c)}<div><div class="kicker">VEHICLE OVERVIEW</div><h2 style="font-size:30px;margin:0 0 7px">${h(c.year + ' ' + c.make + ' ' + c.model)}</h2><div class="price" style="font-size:30px">${usd(c.price)}</div><div class="statbar"><div class="stat"><span>Mileage</span><strong>${c.miles.toLocaleString()} mi</strong></div><div class="stat"><span>Model year</span><strong>${c.year}</strong></div><div class="stat"><span>Condition</span><strong>${h(c.condition)}</strong></div></div><p class="muted">⌖ ${h(c.location)} · Seller ${h(sellerName(c))}</p><p style="line-height:1.6">${h(c.description)}</p><button class="btn" onclick="favorite(${c.id})">${saved ? '♥ Remove from Favorites' : '♡ Save to Favorites'}</button>${listingActions(c)}</div></div>`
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
    return `<div class="toolbar"><button class="btn ghost" onclick="go('mine')">← My listings</button></div><div class="content-box" style="max-width:820px;margin:auto"><div class="kicker">SELLER PORTAL</div><h2>${c ? 'Edit vehicle listing' : 'Post a vehicle for sale'}</h2><p class="sub">Provide accurate vehicle details so buyers can find the right fit.</p><form id="vehicleform" onsubmit="submitForm(event,${editId || 'null'})"><div class="two-col"><div class="field"><label for="listing-make">Make</label><input id="listing-make" name="make" required maxlength="40" value="${h(x.make)}" placeholder="Toyota"></div><div class="field"><label for="listing-model">Model</label><input id="listing-model" name="model" required maxlength="50" value="${h(x.model)}" placeholder="Camry LE"></div><div class="field"><label for="listing-year">Year</label><input id="listing-year" name="year" type="number" min="1980" max="2027" required value="${x.year}"></div><div class="field"><label for="listing-price">Price (USD)</label><input id="listing-price" name="price" type="number" min="100" required value="${x.price}" placeholder="18000"></div><div class="field"><label for="listing-miles">Mileage</label><input id="listing-miles" name="miles" type="number" min="0" required value="${x.miles}" placeholder="45000"></div><div class="field"><label for="listing-location">Location</label><input id="listing-location" name="location" required maxlength="70" value="${h(x.location)}" placeholder="Hoboken, NJ"></div><div class="field"><label for="listing-condition">Condition</label><select id="listing-condition" name="condition">${['Excellent', 'Good', 'Fair'].map(y => `<option ${x.condition === y ? 'selected' : ''}>${y}</option>`).join('')}</select></div></div><div class="field"><label for="listing-description">Description</label><textarea id="listing-description" name="description" rows="4" required maxlength="400" placeholder="Service history, features, condition details...">${h(x.description)}</textarea></div>${photoField(x)}<button class="btn" type="submit">${c ? 'Save Changes' : 'Publish Listing'}</button></form></div>`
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
    return `<div class="content-box"><div class="header-row"><div><div class="kicker">SELLER DASHBOARD</div><h2>My vehicle listings</h2><div class="sub">Manage the cars posted by ${h(market?.user?.name || (state.user === 'alex' ? 'Alex' : 'Sam'))}.</div></div><button class="btn" onclick="go('create')">+ Add Listing</button></div><div class="divider"></div>${rows.map(c => `<div class="mine-row"><div><strong>${c.year} ${h(c.make)} ${h(c.model)}</strong><div class="sub">${usd(c.price)} · ${c.miles.toLocaleString()} mi · ${h(c.location)}</div></div><div>${soldButton(c)}<button class="btn secondary" onclick="go('edit',${c.id})">Edit</button> <button class="btn danger" onclick="deactivate(${c.id})">Deactivate</button></div></div>`).join('') || '<div class="empty">No active listings. Post your first car to get started.</div>'}</div>`
}

function render() {
    let app = document.getElementById('app');
    app.innerHTML = page === 'browse' ? browse() : page === 'favorites' ? browse(true) : page === 'detail' ? detail(window.selected) : page === 'create' ? form(null) : page === 'edit' ? form(window.selected) : page === 'mine' ? mine() : sprintView()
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