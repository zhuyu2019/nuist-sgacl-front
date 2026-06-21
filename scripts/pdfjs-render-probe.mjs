import { app, BrowserWindow } from 'electron'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)))
const outputDir = join(rootDir, 'tmp', 'pdfjs-probe')
const pdfPath =
  process.argv[2] ||
  'E:/project/teamProject/MultiModal-TS-Pred/docs/presentation/freqproto_paper_draft_en.pdf'

const toFileUrl = (value) => pathToFileURL(value).href

mkdirSync(outputDir, { recursive: true })

const html = `
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      html,
      body {
        margin: 0;
        background: #e8e8e8;
      }
    </style>
  </head>
  <body></body>
</html>
`

function decodeDataUrl(dataUrl) {
  return Buffer.from(dataUrl.split(',', 2)[1], 'base64')
}

async function runProbe() {
  const win = new BrowserWindow({
    show: false,
    width: 1600,
    height: 1200,
    webPreferences: {
      sandbox: false,
      webSecurity: false,
      contextIsolation: false
    }
  })

  await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)

  const result = await win.webContents.executeJavaScript(`
    (async () => {
      if (!Math.sumPrecise) {
        Math.sumPrecise = values => Array.from(values).reduce((sum, value) => sum + value, 0)
      }
      if (!Map.prototype.getOrInsertComputed) {
        Map.prototype.getOrInsertComputed = function (key, callback) {
          if (!this.has(key)) this.set(key, callback(key))
          return this.get(key)
        }
      }
      if (!Map.prototype.getOrInsert) {
        Map.prototype.getOrInsert = function (key, value) {
          if (!this.has(key)) this.set(key, value)
          return this.get(key)
        }
      }
      if (!WeakMap.prototype.getOrInsertComputed) {
        WeakMap.prototype.getOrInsertComputed = function (key, callback) {
          if (!this.has(key)) this.set(key, callback(key))
          return this.get(key)
        }
      }
      if (!WeakMap.prototype.getOrInsert) {
        WeakMap.prototype.getOrInsert = function (key, value) {
          if (!this.has(key)) this.set(key, value)
          return this.get(key)
        }
      }

      const pdfjs = await import(${JSON.stringify(
        toFileUrl(join(rootDir, 'node_modules', 'pdfjs-dist', 'build', 'pdf.mjs'))
      )})
      const viewerModule = await import(${JSON.stringify(
        toFileUrl(join(rootDir, 'node_modules', 'pdfjs-dist', 'web', 'pdf_viewer.mjs'))
      )})
      const viewerCss = document.createElement('link')
      viewerCss.rel = 'stylesheet'
      viewerCss.href = ${JSON.stringify(
        toFileUrl(join(rootDir, 'node_modules', 'pdfjs-dist', 'web', 'pdf_viewer.css'))
      )}
      document.head.append(viewerCss)
      pdfjs.GlobalWorkerOptions.workerSrc = ${JSON.stringify(
        toFileUrl(join(rootDir, 'node_modules', 'pdfjs-dist', 'build', 'pdf.worker.mjs'))
      )}

      const pdfBytes = await fetch(${JSON.stringify(toFileUrl(pdfPath))}).then(response => {
        if (!response.ok) throw new Error('PDF fetch failed: ' + response.status)
        return response.arrayBuffer()
      })
      const modes = [
        {
          name: 'fontface',
          params: {
            disableFontFace: false,
            useSystemFonts: false,
            isOffscreenCanvasSupported: false,
            enableHWA: false,
            enableWebGPU: false
          }
        },
        {
          name: 'path',
          params: {
            disableFontFace: true,
            useSystemFonts: false,
            isOffscreenCanvasSupported: false,
            enableHWA: false,
            enableWebGPU: false
          }
        }
      ]
      const output = []

      function cropEq7(canvas) {
        const crop = document.createElement('canvas')
        crop.width = 1050
        crop.height = 360
        crop
          .getContext('2d')
          .drawImage(canvas, 780, 210, crop.width, crop.height, 0, 0, crop.width, crop.height)
        return crop
      }

      for (const mode of modes) {
        const task = pdfjs.getDocument({
          data: new Uint8Array(pdfBytes.slice(0)),
          verbosity: 1,
          ...mode.params
        })
        const doc = await task.promise
        const page = await doc.getPage(3)
        const scale = 3
        const viewport = page.getViewport({ scale })
        const canvas = document.createElement('canvas')
        canvas.width = Math.ceil(viewport.width)
        canvas.height = Math.ceil(viewport.height)
        canvas.style.width = viewport.width + 'px'
        canvas.style.height = viewport.height + 'px'
        const ctx = canvas.getContext('2d')
        await page.render({ canvas, canvasContext: ctx, viewport }).promise

        const crop = cropEq7(canvas)

        output.push({
          mode: 'raw-' + mode.name,
          full: canvas.toDataURL('image/png'),
          crop: crop.toDataURL('image/png')
        })
        await task.destroy()
      }

      const container = document.createElement('div')
      container.style.cssText = 'position:absolute;left:0;top:0;width:1600px;height:1200px;overflow:auto;background:#e8e8e8;'
      const viewer = document.createElement('div')
      viewer.className = 'pdfViewer'
      container.append(viewer)
      document.body.innerHTML = ''
      document.body.append(container)

      const eventBus = new viewerModule.EventBus()
      const linkService = new viewerModule.PDFLinkService({ eventBus })
      const pdfViewer = new viewerModule.PDFViewer({
        container,
        viewer,
        eventBus,
        linkService,
        textLayerMode: 0,
        enableDetailCanvas: false,
        enableOptimizedPartialRendering: false,
        removePageBorders: true
      })
      linkService.setViewer(pdfViewer)
      const viewerTask = pdfjs.getDocument({
        data: new Uint8Array(pdfBytes.slice(0)),
        verbosity: 1,
        disableFontFace: true,
        useSystemFonts: false,
        isOffscreenCanvasSupported: false,
        enableHWA: false,
        enableWebGPU: false
      })
      const viewerDoc = await viewerTask.promise
      linkService.setDocument(viewerDoc)
      const page3Rendered = new Promise(resolve => {
        eventBus.on('pagerendered', event => {
          if (event.pageNumber === 3) resolve()
        })
      })
      const initialized = new Promise(resolve => eventBus.on('pagesinit', resolve))
      pdfViewer.setDocument(viewerDoc)
      await initialized
      pdfViewer.currentScale = 3
      pdfViewer.currentPageNumber = 3
      await page3Rendered
      const page3Canvas = viewer.querySelector('.page[data-page-number="3"] canvas')
      const viewerCrop = cropEq7(page3Canvas)
      output.push({
        mode: 'pdfviewer-path',
        full: page3Canvas.toDataURL('image/png'),
        crop: viewerCrop.toDataURL('image/png')
      })
      await viewerTask.destroy()
      return output
    })()
  `)

  for (const item of result) {
    writeFileSync(join(outputDir, `${item.mode}-page3.png`), decodeDataUrl(item.full))
    writeFileSync(join(outputDir, `${item.mode}-eq7-crop.png`), decodeDataUrl(item.crop))
  }

  win.destroy()
  app.quit()
}

app.whenReady().then(runProbe).catch((error) => {
  console.error(error)
  app.exit(1)
})
