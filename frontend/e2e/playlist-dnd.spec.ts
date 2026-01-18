import { test, expect } from '@playwright/test'

test.describe('Playlist Drag and Drop', () => {
  test.beforeEach(async ({ page }) => {
    // Clear localStorage to avoid stale persisted state
    await page.addInitScript(() => {
      window.localStorage.clear()
    })

    // Mock the API responses
    await page.route('**/api/system/status', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ tracks: 100, albums: 10, artists: 5, scanning: false }),
      })
    })

    await page.route('**/api/views/recent*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          tracks: [
            { id: 1, file_path: '/music/track1.mp3', file_name: 'track1.mp3', title: 'Test Track 1', artist: 'Artist 1', album: 'Album 1', duration_ms: 180000, play_count: 0, date_added: Date.now() },
            { id: 2, file_path: '/music/track2.mp3', file_name: 'track2.mp3', title: 'Test Track 2', artist: 'Artist 2', album: 'Album 2', duration_ms: 200000, play_count: 0, date_added: Date.now() },
            { id: 3, file_path: '/music/track3.mp3', file_name: 'track3.mp3', title: 'Test Track 3', artist: 'Artist 3', album: 'Album 3', duration_ms: 220000, play_count: 0, date_added: Date.now() },
          ],
        }),
      })
    })

    await page.route('**/api/views/unplayed*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ tracks: [] }),
      })
    })

    await page.route('**/api/browse*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: [], path: '/' }),
      })
    })

    await page.route('**/api/genres', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ genres: [] }),
      })
    })

    await page.goto('/')
  })

  test('should load the app with panes', async ({ page }) => {
    // Check that the app loads
    await expect(page.locator('text=tunes')).toBeVisible()

    // Check that we have the Recently Added pane with tracks
    await expect(page.locator('text=Recently Added')).toBeVisible()
    await expect(page.locator('text=Test Track 1')).toBeVisible()
    await expect(page.locator('text=Test Track 2')).toBeVisible()
  })

  test('should create a playlist and drag first track into it', async ({ page }) => {
    // Capture console logs
    const logs: string[] = []
    page.on('console', msg => logs.push(`[${msg.type()}] ${msg.text()}`))

    // Click the "Playlist" button to create a new playlist
    await page.click('button:has-text("Playlist")')

    // Should see "New Playlist" pane
    await expect(page.locator('text=This playlist is empty')).toBeVisible()

    // Use data-testid to find elements
    const dragHandle = page.locator('[data-testid="drag-handle-1"]')
    const playlistDropZone = page.locator('[data-testid^="playlist-drop-"]').first()

    // Hover to reveal the drag handle
    await dragHandle.locator('..').hover()
    await page.waitForTimeout(100)

    await page.screenshot({ path: 'test-results/before-drag.png' })

    // Get bounding boxes
    const dragBox = await dragHandle.boundingBox()
    const dropBox = await playlistDropZone.boundingBox()

    console.log('Drag handle bounding box:', dragBox)
    console.log('Drop zone bounding box:', dropBox)

    if (!dragBox || !dropBox) {
      throw new Error('Could not get bounding boxes')
    }

    // Use Playwright's native drag and drop which handles pointer events
    await dragHandle.hover()
    await page.mouse.down()

    // Move in steps to trigger dnd-kit's distance threshold (8px)
    const startX = dragBox.x + dragBox.width / 2
    const startY = dragBox.y + dragBox.height / 2
    const endX = dropBox.x + dropBox.width / 2
    const endY = dropBox.y + dropBox.height / 2

    // First move enough to activate the drag (past the 8px threshold)
    await page.mouse.move(startX + 20, startY + 20)
    await page.waitForTimeout(50)

    // Move to target
    for (let i = 1; i <= 10; i++) {
      const x = startX + 20 + ((endX - startX - 20) * i) / 10
      const y = startY + 20 + ((endY - startY - 20) * i) / 10
      await page.mouse.move(x, y)
      await page.waitForTimeout(20)
    }

    await page.screenshot({ path: 'test-results/during-drag.png' })
    await page.mouse.up()

    await page.waitForTimeout(1000)
    await page.screenshot({ path: 'test-results/after-drag.png' })

    // Log console output
    console.log('Console logs:', logs.join('\n'))

    // Verify the "empty" message is gone (track was added)
    await expect(page.locator('text=This playlist is empty')).not.toBeVisible({ timeout: 5000 })

    // Verify the track title appears in the playlist pane
    // The playlist pane should now show the track
    const playlistPane = page.locator('[data-testid^="playlist-drop-"]').first().locator('..')

    // Look for the track title within the playlist area (not in the original pane)
    // The playlist content should contain the track info
    await expect(page.locator('text=Play all')).toBeVisible({ timeout: 5000 })
  })

  test('should drag second track into playlist', async ({ page }) => {
    // Create a playlist
    await page.click('button:has-text("Playlist")')
    await expect(page.locator('text=This playlist is empty')).toBeVisible()

    // Use the tested drag method for first track
    const dragHandle1 = page.locator('[data-testid="drag-handle-1"]')
    const playlistDropZone = page.locator('[data-testid^="playlist-drop-"]').first()

    // Hover to reveal the drag handle
    await dragHandle1.locator('..').hover()
    await page.waitForTimeout(100)

    // Perform the drag
    await dragHandle1.hover()
    await page.mouse.down()

    const dragBox1 = await dragHandle1.boundingBox()
    const dropBox = await playlistDropZone.boundingBox()

    if (!dragBox1 || !dropBox) {
      throw new Error('Could not get bounding boxes')
    }

    const startX1 = dragBox1.x + dragBox1.width / 2
    const startY1 = dragBox1.y + dragBox1.height / 2
    const endX = dropBox.x + dropBox.width / 2
    const endY = dropBox.y + dropBox.height / 2

    // Move past threshold and to target
    await page.mouse.move(startX1 + 20, startY1 + 20)
    await page.waitForTimeout(50)
    for (let i = 1; i <= 10; i++) {
      const x = startX1 + 20 + ((endX - startX1 - 20) * i) / 10
      const y = startY1 + 20 + ((endY - startY1 - 20) * i) / 10
      await page.mouse.move(x, y)
      await page.waitForTimeout(20)
    }
    await page.mouse.up()

    // Wait for the first track to be added - look for "Play all" button
    await expect(page.locator('text=Play all')).toBeVisible({ timeout: 5000 })
    await page.waitForTimeout(500)

    // Now drag second track
    const dragHandle2 = page.locator('[data-testid="drag-handle-2"]')
    await dragHandle2.locator('..').hover()
    await page.waitForTimeout(100)

    await dragHandle2.hover()
    await page.mouse.down()

    const dragBox2 = await dragHandle2.boundingBox()
    const dropBox2 = await playlistDropZone.boundingBox()

    if (!dragBox2 || !dropBox2) {
      throw new Error('Could not get bounding boxes for second drag')
    }

    const startX2 = dragBox2.x + dragBox2.width / 2
    const startY2 = dragBox2.y + dragBox2.height / 2
    const endX2 = dropBox2.x + dropBox2.width / 2
    const endY2 = dropBox2.y + dropBox2.height / 2

    await page.mouse.move(startX2 + 20, startY2 + 20)
    await page.waitForTimeout(50)
    for (let i = 1; i <= 10; i++) {
      const x = startX2 + 20 + ((endX2 - startX2 - 20) * i) / 10
      const y = startY2 + 20 + ((endY2 - startY2 - 20) * i) / 10
      await page.mouse.move(x, y)
      await page.waitForTimeout(20)
    }
    await page.mouse.up()

    // Wait a bit for state to update
    await page.waitForTimeout(500)

    // Verify we now have 2 tracks in the playlist
    // Click the check button to save playlist and see the count
    await page.click('button:has(.lucide-check)')
    await expect(page.locator('text=2 tracks')).toBeVisible({ timeout: 5000 })
  })
})
