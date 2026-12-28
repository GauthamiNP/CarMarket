# 🚗 CarMarket

**A used-car marketplace website built for SSW 555 (Agile Methods for Software Development) at Stevens Institute of Technology, Group 8.**

CarMarket lets buyers browse, search and save used cars and message sellers. Sellers can post listings with photos, keep them up to date and mark cars as sold. Moderators review listings that buyers report. The site is plain HTML, CSS and JavaScript backed by a small Python server and a SQLite database. The server uses only the Python standard library, so there's nothing to install to run it.

**[Open the live demo](https://carmarket-demo.onrender.com)** and sign in with one of the [demo accounts](#demo-accounts). The first visit can take about a minute to load, because the free hosting sleeps when nobody is using it.

![Browse marketplace](screenshots/01_browse_marketplace.png)

## 📱 On a phone

The same site works in a phone browser. Here, a buyer searches for a car, saves one and messages the seller. The seller then reads the message and marks the car as sold.

<p align="center">
  <a href="media/phone-demo.mp4"><img src="media/phone-demo.gif" width="300" alt="CarMarket used at phone size: browsing and filtering cars, saving a Honda Civic, messaging the seller, and marking the car as sold"></a>
</p>

<p align="center"><a href="media/phone-demo.mp4">Watch the full-quality video</a> (54 seconds)</p>

---

## ✨ What it does

| Area | Features |
| --- | --- |
| **Browse and search** | Browse active listings, search by make, model or location, filter by price, year and mileage, sort by price or newest, and page through results |
| **Listings** | Post, edit, deactivate and mark cars as sold. Upload one photo per listing (JPEG, PNG or WebP, up to 750 KB) |
| **Buyers** | Save favorites, contact sellers through in-app inquiries, view seller profiles and report suspicious listings |
| **Accounts** | Register, sign in and sign out. Each user can only change their own listings, and the server enforces this |
| **Moderation** | A moderator account reviews reported listings and can dismiss a report or remove the listing |
| **Phones** | Navigation, filters, listing details and the seller form all fit a phone screen |

## 🛠 Built with

- **Front end:** HTML, CSS and vanilla JavaScript
- **Back end:** Python 3 (`http.server`) serving a JSON API
- **Database:** SQLite, created automatically on first run
- **Security:** scrypt password hashing, hashed session tokens, and `HttpOnly`, `SameSite=Strict` session cookies
- **Testing:** end-to-end browser tests with Playwright

## 🚀 How to run it

You need **Python 3.8 or later**.

```bash
git clone https://github.com/GauthamiNP/CarMarket.git
cd CarMarket
python3 server.py
```

Then open **http://127.0.0.1:8765/** in your browser.

When the server starts for the first time, it creates `carmarket.sqlite3` and fills it with sample cars and demo accounts.

### Demo accounts

All of these accounts use the password **`CarMarketDemo26!`**. You can also register a new account from the sign-in screen.

| Username | Role |
| --- | --- |
| `alex` | Member, with sample listings |
| `sam` | Member, with sample listings |
| `moderator` | Moderator |

> 💡 To try buyer and seller together, sign in as one user in a normal window and as another in a private window.

### Settings (optional)

| Environment variable | What it does | Default |
| --- | --- | --- |
| `CARMARKET_HOST` | The address the server listens on. Use `0.0.0.0` when hosting it | `127.0.0.1` |
| `CARMARKET_PORT` | The port the server listens on. Falls back to `PORT`, which hosting platforms set | `8765` |
| `CARMARKET_DB` | The database file. Point it at a new path to start with a fresh demo | `carmarket.sqlite3` |
| `CARMARKET_SECURE_COOKIE` | Set to `1` to add the `Secure` flag to the session cookie | off |

### Deploy the demo

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/GauthamiNP/CarMarket)

The live demo runs on Render's free plan, set up by [`render.yaml`](render.yaml). To host your own copy, use the button above. Storage is temporary, so the site goes back to the sample cars and demo accounts whenever the service restarts. The demo passwords above are public, so don't enter real personal information.

### Without a server

You can also open `index.html` directly in a browser. It then runs entirely in the browser with two demo profiles and saves data in `localStorage`. Signing in, inquiries, photo uploads and moderation need the server.

## 🎬 Try it out

1. **Message a seller:** sign in as **sam**, open Alex's Honda Civic, save it to favorites and click **Contact seller**. In a second window, sign in as **alex** and open **Inquiries**.
2. **Change a photo:** as alex, edit the Civic in **My Listings** and upload another car photo. Refresh Sam's window to see it.
3. **Seller profiles and sorting:** as sam, open a car, choose **Seller profile**, then go back to **Browse Cars** and try the sort options. Post a few more cars to see the pages of results.
4. **Mark as sold:** as alex, mark the Civic sold. It leaves the search results but stays in Sam's favorites labeled **Sold**, and new inquiries are blocked.
5. **Moderation:** as sam, report a listing. Then sign in as **moderator**, open **Moderation**, and dismiss the report or remove the listing.

## 📸 Screenshots

| Seller inquiry inbox | Seller profile | Moderation queue |
| --- | --- | --- |
| ![Inquiries](screenshots/sprints-3-4/02_seller_inquiry_inbox.png) | ![Seller profile](screenshots/sprints-3-4/03_seller_profile.png) | ![Moderation](screenshots/sprints-3-4/06_moderation_queue.png) |

| Vehicle details | Search filters | Mobile view |
| --- | --- | --- |
| ![Details](screenshots/02_vehicle_details.png) | ![Filters](screenshots/04_search_filters.png) | ![Mobile](screenshots/07_mobile_view.png) |

## 📁 Project structure

```
CarMarket/
├── server.py                       # Web server, JSON API, sign-in and SQLite storage
├── render.yaml                     # Hosting settings for the public demo
├── index.html                      # Page layout and styles
├── app.js                          # Catalog, search, filters and seller dashboard
├── sprints.js                      # Accounts, inquiries, photo uploads, reports and moderation
├── inventory.json                  # Sample cars loaded on first run
├── assets/                         # Sample car photos
├── media/                          # Phone demo video and its preview
├── screenshots/                    # Screenshots from the automated test runs
├── verify_prototype.py             # Browser tests for the core features
├── verify_sprints.py               # Browser tests for accounts, inquiries, photos and moderation
├── sprint_verification_results.txt # Latest test results
└── prototype/                      # First version of the site (single file, browser-only)
    ├── index.html
    ├── verify_prototype.py
    └── verification_results.txt
```

## 🔌 API

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/market` | Listings, favorites and inquiries for the signed-in user (moderators also get reports) |
| `POST` | `/api/register` | Create an account |
| `POST` | `/api/login` | Sign in |
| `POST` | `/api/logout` | Sign out |
| `POST` | `/api/action/<name>` | Signed-in actions: `create`, `edit`, `sold`, `favorite`, `inquire`, `report`, `moderate` (moderators only) |

## ✅ Running the tests

```bash
python3 -m pip install playwright
python3 -m playwright install chromium

python3 verify_prototype.py   # core features
python3 verify_sprints.py     # accounts, inquiries, photos and moderation
```

`verify_sprints.py` starts its own server with a separate database, so it won't change your demo data. Set `CARMARKET_CHROME` to the path of a Chrome browser if you want the tests to use one you already have installed.

The latest run passed all 11 feature scenarios and all 11 core-feature scenarios (see `sprint_verification_results.txt`).

## 🧪 The first prototype

The `prototype/` folder holds the first version of CarMarket from Sprints 1–2. It's a single HTML file that runs entirely in the browser. You can switch between two demo profiles, post, edit and deactivate listings, search and filter, and save favorites. Open `prototype/index.html` to try it. Its test script, `prototype/verify_prototype.py`, expects Chromium at `/usr/bin/chromium`.

## ⚠️ Limitations

CarMarket is a class project, not a live marketplace. The cars are sample data, the demo accounts share one public password, and the live demo erases anything visitors add whenever it sleeps or restarts. When you run the server on your own computer, it uses plain HTTP. Inquiries only appear in the in-app inbox and are not sent by email.

## 👥 Team

SSW 555, Group 8, Stevens Institute of Technology, Fall 2026.

## 📷 Photo credits

These sample photos come from Wikimedia Commons. They were resized, and listings may show them cropped.

- Honda Civic EX: [photo](https://commons.wikimedia.org/wiki/File:2018_Honda_Civic_EX,_Front_Left,_05-09-2021.jpg) by SsmIntrigue, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)
- Toyota Camry SE: [photo](https://commons.wikimedia.org/wiki/File:Toyota_Camry_SE_P4160499.jpg) by Alexander-93, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)
- Subaru Outback: [photo](https://commons.wikimedia.org/wiki/File:Subaru_Outback_3.6R_Premium_2017_(25960903457).jpg) by RL GNZLZ from Chile, [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0)
- Mazda CX-5: [photo](https://commons.wikimedia.org/wiki/File:2021_Mazda_CX-5_Sport_Black_Auto.jpg) by Calreyn88, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)
- Ford Mustang EcoBoost: [photo](https://commons.wikimedia.org/wiki/File:2018_Ford_Mustang_2.3L_EcoBoost_Coupe_Performance_Pack.jpg) by Chanokchon, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)
- Lexus ES 350: [photo](https://commons.wikimedia.org/wiki/File:Lexus_ES_350_2016.jpg) by Ethan Llamas, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)
