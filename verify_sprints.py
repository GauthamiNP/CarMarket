"""Run Sprint 3–4 browser scenarios against an isolated temporary database."""
import json
import os
import socket
import sqlite3
import subprocess
import sys
import tempfile
from datetime import datetime
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parent
SCREENSHOTS = ROOT / 'screenshots' / 'sprints-3-4'
PASSWORD = 'CarMarketDemo26!'
RESULTS = []


def passed(story, scenario):
    RESULTS.append(f'PASS {story} — {scenario}')


def capture(page, file):
    page.screenshot(path=SCREENSHOTS / file, full_page=True, animations='disabled')


def login(page, url, user):
    page.goto(url)
    page.get_by_role('button', name='Sign in', exact=True).click()
    page.get_by_label('Username').fill(user)
    page.get_by_label('Password').fill(PASSWORD)
    page.locator('form button[type=submit]').click()
    expect(page.get_by_role('heading', name='Explore available cars')).to_be_visible()


def detail(page, model):
    page.locator('.card').filter(has_text=model).get_by_role('button', name='View Details').click()


def verify(browser, url, database):
    buyer = browser.new_page(viewport={'width': 1280, 'height': 900})
    buyer.goto(url)
    buyer.get_by_role('button', name='Sign in', exact=True).click()
    buyer.get_by_role('button', name='Create Account').click()
    buyer.get_by_label('Display name').fill('Jordan')
    buyer.get_by_label('Username').fill('jordan')
    buyer.get_by_label('Password').fill(PASSWORD)
    buyer.locator('button[type=submit]').click()
    expect(buyer.locator('#identity')).to_have_text('Jordan')
    buyer.reload()
    expect(buyer.locator('#identity')).to_have_text('Jordan')
    buyer.locator('#identity').click()
    buyer.get_by_role('button', name='Sign Out').click()
    expect(buyer.locator('#identity')).to_have_text('Sign in')
    assert buyer.request.post(url + 'api/action/sold', data={'id': 101}).status == 403
    assert buyer.request.post(url + 'api/login', data={'username': 'jordan', 'password': 'wrong'}).status == 403
    login(buyer, url, 'jordan')
    with sqlite3.connect(database) as db:
        db.execute("UPDATE sessions SET expires = 0 WHERE user = 'jordan'")
    buyer.reload()
    expect(buyer.locator('#identity')).to_have_text('Sign in')
    login(buyer, url, 'jordan')
    passed('US18', 'Registered, signed in and out, retained identity on reload, and rejected invalid or expired credentials')

    seller = browser.new_page(viewport={'width': 1280, 'height': 900})
    login(seller, url, 'alex')
    seller.get_by_role('button', name='My Listings', exact=True).click()
    seller.locator('.mine-row').filter(has_text='Honda Civic').get_by_role('button', name='Edit').click()
    field = seller.get_by_label('Replace vehicle photo')
    field.set_input_files({'name': 'bad.txt', 'mimeType': 'text/plain', 'buffer': b'Invalid'})
    expect(seller.get_by_role('alert')).to_contain_text('Choose a JPEG')
    field.set_input_files({'name': 'large.jpg', 'mimeType': 'image/jpeg', 'buffer': b'0' * 750001})
    expect(seller.get_by_role('alert')).to_contain_text('750 KB')
    field.set_input_files(ROOT / 'assets' / 'demo-civic.jpg')
    expect(seller.get_by_role('img', name='Selected vehicle photo')).to_be_visible()
    seller.route('**/api/action/edit', lambda route: route.abort())
    seller.get_by_role('button', name='Save Changes').click()
    expect(seller.get_by_role('alert')).to_contain_text('CarMarket is unavailable')
    seller.unroute('**/api/action/edit')
    seller.get_by_role('button', name='Save Changes').click()
    expect(seller.get_by_text('Listing updated')).to_be_visible()
    buyer.reload()
    detail(buyer, 'Honda Civic')
    image = buyer.get_by_role('img', name='2018 Honda Civic EX')
    expect(image).to_be_visible()
    assert image.evaluate("(img) => img.complete && img.naturalWidth > 0 && img.src.startsWith('data:image/jpeg')")
    capture(buyer, '01_uploaded_vehicle_photo.png')
    buyer.get_by_role('button', name='Save to Favorites').click()
    expect(buyer.get_by_role('button', name='Remove from Favorites')).to_be_visible()
    passed('US10', 'Uploaded a real JPEG as seller and loaded it from SQLite in a separate browser session')

    buyer.get_by_role('button', name='Contact Seller').click()
    buyer.get_by_label('Message to seller').fill('Hi Alex, is the Civic available for a test drive this weekend?')
    buyer.get_by_role('button', name='Send Inquiry').click()
    expect(buyer.get_by_text('Sent to Alex')).to_be_visible()
    seller.reload()
    seller.get_by_role('button', name='Inquiries').click()
    expect(seller.get_by_text('Received from Jordan')).to_be_visible()
    expect(seller.get_by_text('Hi Alex, is the Civic available for a test drive this weekend?')).to_be_visible()
    capture(seller, '02_seller_inquiry_inbox.png')
    unrelated = browser.new_page()
    login(unrelated, url, 'sam')
    unrelated.get_by_role('button', name='Inquiries').click()
    expect(unrelated.get_by_text('No inquiries yet.')).to_be_visible()
    assert unrelated.request.post(url + 'api/action/sold', data={'id': 101}).status == 403
    assert unrelated.request.post(url + 'api/action/moderate', data={}).status == 403
    passed('US09', 'Inquiry reached Alex and was absent from Sam’s account')

    buyer.get_by_role('button', name='Browse Cars', exact=True).click()
    detail(buyer, 'Honda Civic')
    buyer.get_by_role('button', name='Seller Profile').click()
    expect(buyer.get_by_role('heading', name='Alex')).to_be_visible()
    expect(buyer.locator('.card')).to_have_count(3)
    capture(buyer, '03_seller_profile.png')
    guest = browser.new_page()
    guest.goto(url)
    public_market = guest.request.get(url + 'api/market').json()
    assert public_market['profiles'] == {} and public_market['user'] is None
    assert all(not {'salt', 'digest', 'password', 'token'} & car.keys() for car in public_market['cars'])
    passed('US13', 'Seller profile showed the correct public inventory without exposing private account data')

    buyer.set_viewport_size({'width': 390, 'height': 844})
    buyer.get_by_role('button', name='Browse Cars', exact=True).click()
    expect(buyer.get_by_role('heading', name='Explore available cars')).to_be_visible()
    assert buyer.evaluate('document.documentElement.scrollWidth <= innerWidth')
    buyer.get_by_label('Search make or model').fill('Honda')
    buyer.get_by_role('button', name='Apply Filters').click()
    expect(buyer.locator('.card')).to_have_count(1)
    capture(buyer, '04_mobile_filters.png')
    detail(buyer, 'Honda Civic')
    expect(buyer.get_by_role('heading', name='2018 Honda Civic EX')).to_be_visible()
    assert buyer.evaluate('document.documentElement.scrollWidth <= innerWidth')
    buyer.get_by_role('button', name='Post a Car').click()
    expect(buyer.get_by_label('Make', exact=True)).to_be_visible()
    assert buyer.evaluate('document.documentElement.scrollWidth <= innerWidth')
    buyer.get_by_role('button', name='Browse Cars', exact=True).click()
    buyer.get_by_role('button', name='Clear Filters').click()
    buyer.set_viewport_size({'width': 1280, 'height': 900})
    passed('US14', 'Used navigation, labeled filters, details and seller form at 390 px without horizontal overflow')

    seller.get_by_role('button', name='My Listings', exact=True).click()
    seller.locator('.mine-row').filter(has_text='Honda Civic').get_by_role('button', name='Mark as Sold').click()
    expect(seller.get_by_text('Listing marked sold')).to_be_visible()
    buyer.reload()
    expect(buyer.locator('.card').filter(has_text='Honda Civic')).to_have_count(0)
    buyer.locator('nav button').filter(has_text='Favorites').click()
    detail(buyer, 'Honda Civic')
    expect(buyer.get_by_text('Sold', exact=True)).to_be_visible()
    expect(buyer.get_by_role('button', name='Contact Seller')).to_have_count(0)
    assert buyer.request.post(url + 'api/action/inquire', data={'id': 101, 'message': 'Still available?'}).status == 400
    capture(buyer, '05_sold_listing.png')
    passed('US12', 'Owner marked vehicle sold and server rejected subsequent inquiries')

    buyer.get_by_role('button', name='Report Listing').click()
    buyer.get_by_label('Why are you reporting this listing?').fill('Demo report: the listing description may be misleading.')
    buyer.get_by_role('button', name='Submit Report').click()
    expect(buyer.get_by_text('Report submitted')).to_be_visible()
    assert buyer.request.post(url + 'api/action/report', data={'id': 101, 'reason': 'Duplicate'}).status == 400
    passed('US15', 'Submitted a report and rejected a duplicate pending report')

    moderator = browser.new_page(viewport={'width': 1280, 'height': 900})
    login(moderator, url, 'moderator')
    moderator.get_by_role('button', name='Moderation', exact=True).click()
    expect(moderator.get_by_text('Pending · Reported by Jordan')).to_be_visible()
    capture(moderator, '06_moderation_queue.png')
    moderator.get_by_role('button', name='Remove Listing').click()
    expect(moderator.get_by_text('Removed · Reported by Jordan')).to_be_visible()
    buyer.reload()
    expect(buyer.locator('.card').filter(has_text='Honda Civic')).to_have_count(0)
    passed('US16', 'Moderator removed the listing and it disappeared from public results')

    seller.get_by_role('button', name='Post a Car').click()
    for name, value in [('Make', 'Hyundai'), ('Model', 'Elantra'), ('Year', '2022'),
                        ('Price (USD)', '18000'), ('Mileage', '22000'),
                        ('Location', 'Hoboken, NJ'), ('Description', 'Demo listing for pagination.')]:
        seller.get_by_label(name, exact=True).fill(value)
    seller.get_by_role('button', name='Publish Listing').click()
    expect(seller.get_by_text('Listing published')).to_be_visible()
    seller.get_by_role('button', name='Post a Car').click()
    for name, value in [('Make', 'Kia'), ('Model', 'Forte'), ('Year', '2021'),
                        ('Price (USD)', '15000'), ('Mileage', '30000'),
                        ('Location', 'Newark, NJ'), ('Description', 'Newest demo listing.')]:
        seller.get_by_label(name, exact=True).fill(value)
    seller.get_by_role('button', name='Publish Listing').click()
    expect(seller.get_by_text('Listing published')).to_be_visible()
    buyer.reload()
    buyer.get_by_label('Sort results').select_option('low')
    buyer.get_by_role('button', name='Apply Filters').click()
    expect(buyer.locator('.card').first).to_contain_text('Kia Forte')
    buyer.get_by_label('Sort results').select_option('high')
    buyer.get_by_role('button', name='Apply Filters').click()
    expect(buyer.locator('.card').first).to_contain_text('Mazda CX-5')
    buyer.get_by_label('Sort results').select_option('newest')
    buyer.get_by_role('button', name='Apply Filters').click()
    expect(buyer.locator('.card').first).to_contain_text('Kia Forte')
    passed('US11', 'Sorted by low price, high price, and newest')
    buyer.get_by_role('button', name='Next', exact=True).click()
    expect(buyer.get_by_text('Page 2 of 2')).to_be_visible()
    expect(buyer.locator('.card')).to_have_count(1)
    capture(buyer, '07_paginated_results.png')
    buyer.get_by_role('button', name='Previous', exact=True).click()
    expect(buyer.locator('.card')).to_have_count(6)
    passed('US17', 'Paged seven results forward and back')


def main():
    SCREENSHOTS.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as temp:
        with socket.socket() as available:
            available.bind(('127.0.0.1', 0))
            port = available.getsockname()[1]
        env = dict(os.environ, CARMARKET_DB=str(Path(temp) / 'verify.sqlite3'), CARMARKET_PORT=str(port))
        with subprocess.Popen([sys.executable, str(ROOT / 'server.py')], env=env,
                              stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True) as server:
            try:
                if 'CarMarket running' not in server.stdout.readline():
                    raise RuntimeError('The test server failed to start.')
                with sync_playwright() as playwright:
                    browser = playwright.chromium.launch(
                        executable_path=os.environ.get('CARMARKET_CHROME'), headless=True)
                    verify(browser, f'http://127.0.0.1:{port}/', env['CARMARKET_DB'])
                    browser.close()
            finally:
                server.terminate()
        with sqlite3.connect(env['CARMARKET_DB']) as db:
            record = json.loads(db.execute('SELECT data FROM market').fetchone()[0])
            assert db.execute("SELECT 1 FROM users WHERE id = 'jordan'").fetchone()
            assert any(item['buyer'] == 'jordan' and item['seller'] == 'alex' for item in record['inquiries'])
            civic = next(car for car in record['cars'] if car['id'] == 101)
            assert civic['owner'] == 'alex' and civic['photo'].startswith('data:image/jpeg')
        passed('US19', 'Verified persisted data and retried an interrupted save without losing form input')
    result = '\n'.join([f'Sprint 3–4 verification | {datetime.now().astimezone().isoformat(timespec="seconds")}',
                        *RESULTS, f'{len(RESULTS)}/11 stories verified']) + '\n'
    (ROOT / 'sprint_verification_results.txt').write_text(result)
    print(result, end='')


if __name__ == '__main__':
    main()
