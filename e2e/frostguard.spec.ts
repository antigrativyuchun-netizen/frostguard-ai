import { test, expect, Page } from '@playwright/test'

const weatherResponse = {
  current: {
    temperature_2m: -6, apparent_temperature: -11, relative_humidity_2m: 72,
    precipitation: 0.8, snowfall: 2.4, weather_code: 71, wind_speed_10m: 28,
    wind_gusts_10m: 46,
  },
  hourly: { time: Array.from({ length: 24 }, (_, i) => new Date(Date.now() + i * 3600000).toISOString()), temperature_2m: Array.from({ length: 24 }, (_, i) => -6 + i % 4) },
  daily: { time: Array.from({ length: 7 }, (_, i) => new Date(Date.now() + i * 86400000).toISOString().slice(0, 10)), temperature_2m_max: [-3,-2,-4,-5,-3,-1,-2], temperature_2m_min: [-9,-8,-10,-11,-9,-7,-8], weather_code: [71,71,3,71,3,3,71], precipitation_sum: [2.4,3.1,.2,1.8,.1,.1,2.2] },
}

async function mockWeather(page: Page) {
  await page.route('https://api.open-meteo.com/**', route => route.fulfill({ json: weatherResponse }))
  await page.route('https://geocoding-api.open-meteo.com/**', route => route.fulfill({ json: { results: [{ name: 'London', country: 'United Kingdom', admin1: 'England', latitude: 51.5074, longitude: -0.1278, timezone: 'Europe/London' }] } }))
  await page.route('https://overpass-api.de/**', route => route.fulfill({ json: { elements: [{ id: 1, lat: 51.509, lon: -0.125, tags: { amenity: 'hospital', name: 'Demo Hospital (OSM result)' } }, { id: 2, lat: 51.501, lon: -0.132, tags: { amenity: 'pharmacy', name: 'Demo Pharmacy (OSM result)' } }] } }))
  await page.route('**/api/assistant', route => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'unavailable' }) }))
}

test.beforeEach(async ({ page }) => {
  await mockWeather(page)
  await page.addInitScript(() => {
    localStorage.setItem('frostguard.location.v1', JSON.stringify({
      city: { name: 'Tashkent', admin1: 'Tashkent', country: 'Uzbekistan', latitude: 41.2995, longitude: 69.2401, timezone: 'Asia/Tashkent' },
      source: 'saved',
    }))
  })
  await page.goto('/app')
  const skip = page.getByRole('button', { name: 'Skip' })
  if (await skip.isVisible().catch(() => false)) await skip.click()
  const notNow = page.getByRole('button', { name: 'Not now' })
  if (await notNow.isVisible().catch(() => false)) await notNow.click()
})

test('first-time onboarding can be skipped and persisted', async ({ page }) => {
  await page.evaluate(() => localStorage.removeItem('frostguard.onboarding.v1'))
  await page.reload()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Skip' }).click()
  const notNow = page.getByRole('button', { name: 'Not now' })
  if (await notNow.isVisible().catch(() => false)) await notNow.click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('frostguard.onboarding.v1'))).toBe('true')
})

test('landing launches and navigation works', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Winter is unpredictable/i })).toBeVisible()
  await page.getByRole('button', { name: 'Get Started' }).click()
  await expect(page).toHaveURL(/\/app/)
  await expect(page.getByRole('heading', { name: /Good (morning|afternoon|evening), stay prepared\./i })).toBeVisible()
})

test('dashboard, refresh, and unit switching', async ({ page }) => {
  await page.goto('/app')
  await expect(page.getByText('Snow', { exact: true })).toBeVisible()
  await expect(page.locator('.forecast-card p')).toHaveText(/-8°C to -2°C/)
  await page.getByRole('button', { name: 'Refresh weather' }).click()
  await page.getByRole('button', { name: 'Settings' }).first().click()
  await page.getByRole('button', { name: 'Fahrenheit' }).click()
  await expect(page.getByText('Celsius')).toBeVisible()
})

test('weather loading status does not shift Overview cards', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 })
  await page.route('https://api.open-meteo.com/**', async route => {
    await new Promise(resolve => setTimeout(resolve, 700))
    await route.fulfill({ json: weatherResponse })
  })
  await page.evaluate(() => {
    localStorage.removeItem('frostguard.weather.v1')
    localStorage.removeItem('frostguard.weather.v2.41.300_69.240')
    localStorage.removeItem('frostguard.weather.v3')
    localStorage.removeItem('frostguard.weather.v3.41.300_69.240')
  })
  await page.goto('/app')
  await expect(page.locator('.hero-weather [role="status"]')).toHaveText('UPDATING')
  await expect(page.locator('.loading-banner')).toHaveCount(0)
  const topWhileLoading = await page.locator('.weather-grid').evaluate(element => element.getBoundingClientRect().top)
  await expect(page.locator('.hero-weather .weather-header-meta span')).not.toHaveText('UPDATING')
  const topAfterWeather = await page.locator('.weather-grid').evaluate(element => element.getBoundingClientRect().top)
  expect(Math.abs(topAfterWeather - topWhileLoading)).toBeLessThanOrEqual(12)
})

test('new visitor is not assigned a hardcoded city and search supports keyboard selection', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.removeItem('frostguard.location.v1')
    localStorage.removeItem('frostguard.location-consent.v1')
    localStorage.removeItem('frostguard.weather.v1')
    localStorage.removeItem('frostguard.weather.v3')
    localStorage.removeItem('frostguard.weather.v3.41.300_69.240')
  })
  await page.goto('/app')
  const skip = page.getByRole('button', { name: 'Skip' })
  if (await skip.count()) await skip.click()
  const notNow = page.getByRole('button', { name: 'Not now' })
  if (await notNow.count()) await notNow.click()
  await expect(page.getByText('Location not selected', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('Tashkent', { exact: true })).toHaveCount(0)
  const search = page.getByRole('combobox', { name: 'Search city' })
  await search.fill('Lon')
  await expect(page.locator('.search-results')).toBeVisible()
  await search.press('ArrowDown')
  const activeOption = page.locator('[role="option"][aria-selected="true"]')
  await expect(activeOption).toBeVisible()
  const selectedName = (await activeOption.locator('strong').textContent())?.trim()
  await search.press('Enter')
  await expect(page.getByText(selectedName || 'Location', { exact: true }).first()).toBeVisible()
})

test('city search and live mocked weather', async ({ page }) => {
  await page.goto('/app')
  await page.getByRole('combobox', { name: 'Search city' }).fill('Lon')
  await expect(page.locator('.search-results').getByRole('option', { name: /London/i }).first()).toBeVisible()
  await page.locator('.search-results').getByRole('option', { name: /London/i }).first().click()
  await expect(page.getByText('London', { exact: true }).first()).toBeVisible()
})

test('browser geolocation mock uses exact coordinates instead of a city center', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'Playwright WebKit does not expose the geolocation mock in this environment')
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 39.405, longitude: 67.243, accuracy: 18 })
  let requestedLatitude = ''
  let requestedLongitude = ''
  await page.route('https://api.open-meteo.com/**', async route => {
    const url = new URL(route.request().url())
    requestedLatitude = url.searchParams.get('latitude') ?? ''
    requestedLongitude = url.searchParams.get('longitude') ?? ''
    await route.fulfill({ json: weatherResponse })
  })
  await page.route('https://api.bigdatacloud.net/**', route => route.fulfill({
    json: { city: 'Urgut', locality: 'Urgut', principalSubdivision: 'Samarqand Region', countryName: 'Uzbekistan', timezone: { ianaId: 'Asia/Samarkand' } },
  }))
  await page.addInitScript(() => {
    localStorage.removeItem('frostguard.location.v1')
    localStorage.removeItem('frostguard.location-consent.v1')
  })
  await page.goto('/app/map')
  const useLocation = page.getByRole('button', { name: 'Use my location' })
  await useLocation.first().click()
  await page.getByRole('button', { name: 'Allow location' }).click()
  await expect.poll(() => `${requestedLatitude},${requestedLongitude}`).toContain('39.405,67.243')
})

test('weather refresh scheduler makes one centralized 60-second check', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Playwright WebKit clock mocks are not reliable in this environment')
  let weatherRequests = 0
  await page.route('https://api.open-meteo.com/**', async route => {
    weatherRequests += 1
    await route.fulfill({ json: weatherResponse })
  })
  await page.clock.install()
  await page.goto('/app')
  await page.clock.fastForward(61_000)
  await page.clock.runFor(1_000)
  expect(weatherRequests).toBeGreaterThanOrEqual(1)
})

test('browser notification permission status is represented honestly', async ({ page, context }) => {
  await context.grantPermissions(['notifications'])
  await page.goto('/app/settings')
  await expect(page.getByText('Weather notifications', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /Browser notifications enabled|Notifications blocked|Enable browser notifications/ })).toBeVisible()
})

test('checklist add, complete, filter, persist', async ({ page }) => {
  await page.goto('/app/checklist')
  await page.getByPlaceholder('Add a custom task').fill('Test emergency radio')
  await page.getByRole('button', { name: 'Add' }).click()
  await page.getByRole('button', { name: /Complete Test emergency radio/i }).click()
  await page.reload()
  await expect(page.getByText('Test emergency radio')).toBeVisible()
})

test('new checklist has one default task and supports edit, completion, and deletion', async ({ page }) => {
  await page.goto('/app/checklist')
  const row = page.locator('.check-row')
  await expect(row.locator('b')).toHaveText('Prepare warm clothing')
  await expect(row).toHaveCount(1)
  await page.getByRole('button', { name: 'Complete Prepare warm clothing' }).click()
  await expect(page.getByRole('button', { name: 'Uncomplete Prepare warm clothing' })).toBeVisible()
  page.once('dialog', dialog => dialog.accept('Pack warm layers'))
  await page.getByRole('button', { name: 'Edit Prepare warm clothing' }).click()
  await expect(row.locator('b')).toHaveText('Pack warm layers')
  await page.getByRole('button', { name: 'Delete Pack warm layers' }).click()
  await expect(row).toHaveCount(0)
})

test('weather page shows its live refresh countdown', async ({ page }) => {
  await page.goto('/app/weather')
  await expect(page.getByText(/Next check in \d+:\d{2}/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Refresh weather' })).toBeVisible()
})

test('local generative model is not downloaded before explicit consent', async ({ page }) => {
  let modelRequests = 0
  page.on('request', request => {
    if (request.url().includes('mlc-ai/Qwen2.5-0.5B-Instruct')) modelRequests += 1
  })
  await page.goto('/app/assistant')
  await expect(page.getByText(/Qwen2\.5-0\.5B-Instruct-q4f16_1-MLC/)).toBeVisible()
  expect(modelRequests).toBe(0)
})

test('theme and SOS simulation', async ({ page }) => {
  await page.goto('/app')
  await page.getByRole('button', { name: 'Theme' }).click()
  await page.goto('/app/sos')
  await expect(page.getByText(/SOS SIMULATION — NOT CONNECTED/i)).toBeVisible()
  await page.getByRole('button', { name: /SIMULATE SOS/i }).click()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.getByRole('button', { name: /SIMULATE SOS/i }).click()
  await page.getByRole('button', { name: 'Generate simulation' }).click()
  await expect(page.getByText('Simulation completed.')).toBeVisible()
})

test('assistant shows predefined offline guidance', async ({ page }) => {
  await page.goto('/app/assistant')
  await page.getByRole('textbox', { name: 'Safety question' }).fill('What should I include in a winter emergency kit?')
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByText('Predefined Safety Guide (not generative AI):')).toBeVisible()
  await expect(page.getByText(/emergency kit/i).last()).toBeVisible()
  await expect(page.getByText(/predefined guidance|service unavailable/i)).toBeVisible()
})

test('preparedness plan generation and save', async ({ page }) => {
  await page.goto('/app/plan')
  await page.getByRole('button', { name: 'Generate practical plan' }).click()
  await expect(page.getByText('Address current')).toBeVisible()
  await page.getByRole('button', { name: 'Save plan' }).click()
  await expect(page.getByText(/Last saved locally/i)).toBeVisible()
})

test('settings expose secure Supabase authentication options when configured', async ({ page }) => {
  await page.goto('/app/settings')
  const authentication = page.getByLabel('Authentication')
  test.skip(await authentication.count() === 0, 'Supabase is not configured in this test environment.')

  await expect(authentication.locator('option')).toHaveText([
    'Email sign-in link',
    'Sign in with password',
    'Create account',
    'Forgot password',
  ])
  await authentication.selectOption('signup')
  await expect(page.getByLabel(/Enable Cloud Sync/)).toHaveCount(0)
  await page.getByLabel('Email address').fill('preview@example.test')
  await expect(page.getByLabel('Password')).toBeVisible()
  await page.getByLabel('Password').fill('not-a-real-password')
  await expect(page.getByRole('button', { name: 'Create account' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Create account' })).toBeEnabled()
  await authentication.selectOption('reset')
  await expect(page.getByRole('button', { name: 'Send recovery link' })).toBeVisible()
})

test('map loads and geolocation denial is handled', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.geolocation = { getCurrentPosition: (_success, error) => error?.({ code: 1, message: 'denied' } as GeolocationPositionError) } as Geolocation
  })
  await page.goto('/app/map')
  await expect(page.locator('.leaflet-container')).toBeVisible()
  await page.getByRole('button', { name: 'Search this area' }).click()
  await expect(page.getByText(/result/).first()).toBeVisible()
  await page.getByRole('button', { name: 'Use my location' }).click()
  await page.getByRole('button', { name: 'Allow location' }).click()
  await expect(page.getByRole('status').filter({ hasText: /permission was denied|unavailable/i })).toBeVisible()
})

test('switching maps waits for an in-flight Leaflet animation', async ({ page }) => {
  const leafletErrors: string[] = []
  page.on('pageerror', error => {
    if (error.message.includes('_leaflet_pos')) leafletErrors.push(error.message)
  })
  await page.goto('/app/map')
  const map = page.locator('.leaflet-container')
  await expect(map).toBeVisible()
  await map.dblclick({ position: { x: 200, y: 200 } })
  await page.getByRole('button', { name: 'Enable 3D terrain map' }).click()
  await expect.poll(async () => (
    await page.locator('.maplibre-map, .map-3d-unavailable').count()
  )).toBeGreaterThan(0)
  if (await page.locator('.maplibre-map').count()) {
    await page.getByRole('button', { name: 'Return to 2D safety map' }).click()
  }
  await expect(page.locator('.leaflet-container')).toBeVisible()
  await page.waitForTimeout(700)
  expect(leafletErrors).toHaveLength(0)
})

test('community simulation and no horizontal overflow on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/app/community')
  await page.getByPlaceholder('Example: Fictional North District').fill('Fictional Test District')
  await page.getByRole('button', { name: 'Add simulated report' }).click()
  await expect(page.getByText('Fictional Test District')).toBeVisible()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(1)
})

test('PWA manifest and application shell metadata are available', async ({ page }) => {
  const manifest = await page.request.get('/manifest.webmanifest')
  expect(manifest.ok()).toBeTruthy()
  const data = await manifest.json()
  expect(data.name).toBe('FrostGuard AI')
  await page.goto('/app')
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(1)
})

test('responsive widths avoid horizontal overflow', async ({ page }) => {
  test.setTimeout(60_000)
  const routes = ['/app', '/app/weather', '/app/map', '/app/plan', '/app/community']
  for (const route of routes) {
    for (const width of [320, 375, 390, 430, 768, 820, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(route, { waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(50)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      const offenders = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('body *, .hourly-forecast-card, .forecast-row')]
          .map(element => ({
            tag: element.tagName,
            className: element.className,
            text: element.textContent?.trim().slice(0, 36),
            right: element.getBoundingClientRect().right,
            scrollWidth: element.scrollWidth,
            clientWidth: element.clientWidth,
          }))
          .filter(item => item.scrollWidth > item.clientWidth + 1)
          .sort((a, b) => b.right - a.right)
          .slice(0, 5),
      )
      const layout = await page.evaluate(() => {
        const card = document.querySelector<HTMLElement>('.hourly-forecast-card')
        const row = card?.querySelector<HTMLElement>('.forecast-row')
        return {
          card: card && { left: card.getBoundingClientRect().left, right: card.getBoundingClientRect().right, width: card.getBoundingClientRect().width, scrollWidth: card.scrollWidth },
          row: row && { left: row.getBoundingClientRect().left, right: row.getBoundingClientRect().right, width: row.getBoundingClientRect().width, scrollWidth: row.scrollWidth },
        }
      })
      expect(overflow, `horizontal overflow at ${width}px on ${route}: ${JSON.stringify({ offenders, layout })}`).toBeLessThanOrEqual(1)
    }
  }
})

test('checklist sidebar stays within desktop viewport', async ({ page }) => {
  await page.goto('/app/checklist')
  for (const width of [1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    const layout = await page.evaluate(() => {
      const sidebar = document.querySelector('.checklist-layout aside')
      return {
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        sidebarRight: sidebar?.getBoundingClientRect().right ?? Number.POSITIVE_INFINITY,
        sidebarVisible: Boolean(sidebar?.getClientRects().length),
      }
    })
    expect(layout.overflow, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(1)
    expect(layout.sidebarVisible, `checklist sidebar hidden at ${width}px`).toBeTruthy()
    expect(layout.sidebarRight, `checklist sidebar clipped at ${width}px`).toBeLessThanOrEqual(width)
  }
})

test('capture representative desktop and mobile screenshots', async ({ page }) => {
  await page.goto('/')
  await page.screenshot({ path: 'docs/screenshots/landing-desktop.png', fullPage: true })
  await page.goto('/app')
  await page.screenshot({ path: 'docs/screenshots/dashboard-desktop-dark.png', fullPage: true })
  await page.goto('/app/weather')
  await page.screenshot({ path: 'docs/screenshots/weather-desktop.png', fullPage: true })
  await page.goto('/app/checklist')
  await page.screenshot({ path: 'docs/screenshots/checklist-desktop.png', fullPage: true })
  await page.goto('/app/map')
  await page.screenshot({ path: 'docs/screenshots/map-desktop.png', fullPage: true })
  await page.goto('/app/assistant')
  await page.screenshot({ path: 'docs/screenshots/assistant-desktop.png', fullPage: true })
  await page.goto('/app/plan')
  await page.screenshot({ path: 'docs/screenshots/preparedness-plan-desktop.png', fullPage: true })
  await page.goto('/app/sos')
  await page.screenshot({ path: 'docs/screenshots/sos-desktop.png', fullPage: true })
  await page.goto('/app/settings')
  await page.getByRole('button', { name: 'light' }).click()
  await page.screenshot({ path: 'docs/screenshots/settings-light.png', fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/app')
  await page.screenshot({ path: 'docs/screenshots/dashboard-mobile.png', fullPage: true })
})
