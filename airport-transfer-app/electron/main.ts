import { app, BrowserWindow, ipcMain } from 'electron'
import path from 'path'
import { initDatabase, getDatabase } from './database'

let mainWindow: BrowserWindow | null = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    },
    title: '机场接送派单系统'
  })

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

app.whenReady().then(() => {
  initDatabase()
  setupIpcHandlers()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

function setupIpcHandlers() {
  const db = getDatabase()

  ipcMain.handle('order:create', (_event, data) => {
    return db.createOrder(data)
  })

  ipcMain.handle('order:list', (_event, filters) => {
    return db.getOrders(filters)
  })

  ipcMain.handle('order:get', (_event, id) => {
    return db.getOrderById(id)
  })

  ipcMain.handle('order:updateStatus', (_event, id, status) => {
    return db.updateOrderStatus(id, status)
  })

  ipcMain.handle('order:match', (_event, orderId, driverId) => {
    return db.matchOrderWithDriver(orderId, driverId)
  })

  ipcMain.handle('order:releaseLock', (_event, orderId) => {
    return db.releaseDriverLock(orderId)
  })

  ipcMain.handle('driver:create', (_event, data) => {
    return db.createDriver(data)
  })

  ipcMain.handle('driver:list', (_event, filters) => {
    return db.getDrivers(filters)
  })

  ipcMain.handle('driver:available', () => {
    return db.getAvailableDrivers()
  })

  ipcMain.handle('driver:updateStatus', (_event, id, status) => {
    return db.updateDriverStatus(id, status)
  })

  ipcMain.handle('passenger:create', (_event, data) => {
    return db.createPassenger(data)
  })

  ipcMain.handle('passenger:list', () => {
    return db.getPassengers()
  })

  ipcMain.handle('flight:create', (_event, data) => {
    return db.createFlight(data)
  })

  ipcMain.handle('flight:list', () => {
    return db.getFlights()
  })

  ipcMain.handle('flight:updateStatus', (_event, flightNo, status, actualArrivalTime) => {
    return db.updateFlightStatus(flightNo, status, actualArrivalTime)
  })

  ipcMain.handle('flight:get', (_event, flightNo) => {
    return db.getFlightByNo(flightNo)
  })

  ipcMain.handle('billing:calculate', (_event, orderId) => {
    return db.calculateBilling(orderId)
  })

  ipcMain.handle('billing:generate', (_event, orderId) => {
    return db.generateBill(orderId)
  })

  ipcMain.handle('billing:list', (_event, filters) => {
    return db.getBills(filters)
  })

  ipcMain.handle('matching:checkConflict', (_event, driverId, orderId) => {
    return db.checkMatchingConflict(driverId, orderId)
  })

  ipcMain.handle('matching:getActiveLocks', () => {
    return db.getActiveLocks()
  })
}
