from playwright.sync_api import sync_playwright
from pathlib import Path
from datetime import datetime
out=Path(__file__).parent/'screenshots'; out.mkdir(exist_ok=True)
results=[]
def check(name,fn):
 try:
  fn();results.append((name,'PASS'))
 except Exception as e:
  results.append((name,'FAIL '+repr(e))); print(name,'FAILED',e)
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page(viewport={'width':1440,'height':970},device_scale_factor=1)
 page.evaluate("""() => {window.__store={};Object.defineProperty(window,'localStorage',{value:{getItem:k=>window.__store[k]||null,setItem:(k,v)=>{window.__store[k]=v},removeItem:k=>{delete window.__store[k]},clear:()=>{window.__store={}}},configurable:true})}""")
 page.set_content((Path(__file__).parent/'index.html').read_text())
 def restore():
  page.evaluate('state=JSON.parse(localStorage.getItem(storageKey)); redraw()')
 def browse(): assert page.get_by_text('Explore available cars').is_visible() and page.locator('article.card').count()==6
 check('Browse six seeded listings',browse)
 page.screenshot(path=str(out/'01_browse_marketplace.png'),full_page=True)
 def detail():
  page.locator('article.card').first.get_by_role('button',name='View Details').click()
  assert page.get_by_text('2018 Honda Civic EX').is_visible()
  assert page.get_by_text('61,200 mi').is_visible()
 check('Vehicle detail navigation and fields',detail)
 page.screenshot(path=str(out/'02_vehicle_details.png'),full_page=True)
 def fav():
  page.get_by_role('button',name='Save to Favorites').click()
  page.locator('nav button').filter(has_text='Favorites').click()
  assert page.locator('article.card').count()==1
  restore()
  assert page.locator('article.card').count()==1
 check('Favorites save and survive reload',fav)
 page.screenshot(path=str(out/'03_saved_favorites.png'),full_page=True)
 def filter_test():
  page.get_by_role('button',name='Browse Cars').first.click()
  page.locator('#q').fill('Toyota')
  page.locator('#maxPrice').select_option('25000')
  page.get_by_role('button',name='Apply Filters').click()
  assert page.locator('article.card').count()==1
  assert page.get_by_text('2020 Toyota Camry SE').is_visible()
 check('Keyword and price filters compose',filter_test)
 page.screenshot(path=str(out/'04_search_filters.png'),full_page=True)
 def clear():
  page.get_by_role('button',name='Clear Filters').click()
  assert page.locator('article.card').count()==6
 check('Clear filters resets results',clear)
 def create():
  page.get_by_role('button',name='Post a Car').click()
  for name,val in [('make','Hyundai'),('model','Elantra SEL'),('year','2022'),('price','18750'),('miles','23800'),('location','Hoboken, NJ'),('description','One-owner compact sedan with updated tires.')]:
   page.locator(f'[name={name}]').fill(val)
  page.get_by_role('button',name='Publish Listing').click()
  assert page.get_by_text('2022 Hyundai Elantra SEL').is_visible()
 check('Publish new vehicle from required fields',create)
 page.screenshot(path=str(out/'05_seller_dashboard.png'),full_page=True)
 def edit():
  row=page.locator('.mine-row').filter(has_text='2022 Hyundai Elantra SEL')
  row.get_by_role('button',name='Edit').click()
  page.locator('[name=price]').fill('17950')
  page.get_by_role('button',name='Save Changes').click()
  assert page.get_by_text('$17,950').is_visible()
 check('Edit a listing owned by active profile',edit)
 def owner():
  page.get_by_role('button',name='Demo Seller: Alex').click()
  assert page.get_by_text('Manage the cars posted by Sam.').is_visible()
  assert page.get_by_text('2022 Hyundai Elantra SEL').count()==0
 check('Seller dashboard separates demo profiles',owner)
 def switchback():
  page.get_by_role('button',name='Demo Buyer: Sam').click()
  page.locator('.mine-row').filter(has_text='2022 Hyundai Elantra SEL').get_by_role('button',name='Deactivate').click()
  assert page.get_by_text('2022 Hyundai Elantra SEL').count()==0
  page.get_by_role('button',name='Browse Cars').first.click()
  assert page.locator('article.card').count()==6
 check('Deactivate listing removes it from public catalog',switchback)
 page.screenshot(path=str(out/'06_post_deactivation_browse.png'),full_page=True)
 def persistence():
  restore()
  assert page.locator('article.card').count()==6
  page.locator('nav button').filter(has_text='Favorites').click()
  assert page.locator('article.card').count()==1
 check('Listings and favorites persist after reload',persistence)
 def mobile():
  page.set_viewport_size({'width':390,'height':844});page.get_by_role('button',name='Browse Cars').first.click()
  assert page.locator('article.card').count()==6
 check('Mobile viewport renders catalog',mobile)
 page.screenshot(path=str(out/'07_mobile_view.png'),full_page=True)
 b.close()
with open(Path(__file__).parent/'verification_results.txt','w') as f:
 f.write('CarMarket browser verification | executed '+datetime.now().isoformat(timespec='seconds')+'\n')
 for n,s in results:f.write(f'{s}: {n}\n')
 f.write(f'{sum(s=="PASS" for _,s in results)}/{len(results)} scenarios passed\n')
print('\n'.join(f'{n}: {s}' for n,s in results))
if any(s!='PASS' for _,s in results): raise SystemExit(1)
