import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('api', {
  order: {
    create: (data: any) => ipcRenderer.invoke('order:create', data),
    list: (filters?: any) => ipcRenderer.invoke('order:list', filters),
    get: (id: string) => ipcRenderer.invoke('order:get', id),
    updateStatus: (id: string, status: string) => ipcRenderer.invoke('order:updateStatus', id, status),
    match: (orderId: string, driverId: string) => ipcRenderer.invoke('order:match', orderId, driverId),
    releaseLock: (orderId: string) => ipcRenderer.invoke('order:releaseLock', orderId)
  },
  driver: {
    create: (data: any) => ipcRenderer.invoke('driver:create', data),
    list: (filters?: any) => ipcRenderer.invoke('driver:list', filters),
    available: () => ipcRenderer.invoke('driver:available'),
    updateStatus: (id: string, status: string) => ipcRenderer.invoke('driver:updateStatus', id, status)
  },
  passenger: {
    create: (data: any) => ipcRenderer.invoke('passenger:create', data),
    list: () => ipcRenderer.invoke('passenger:list')
  },
  flight: {
    create: (data: any) => ipcRenderer.invoke('flight:create', data),
    list: () => ipcRenderer.invoke('flight:list'),
    get: (flightNo: string) => ipcRenderer.invoke('flight:get', flightNo),
    updateStatus: (flightNo: string, status: string, actualArrivalTime?: string) => 
      ipcRenderer.invoke('flight:updateStatus', flightNo, status, actualArrivalTime)
  },
  billing: {
    calculate: (orderId: string) => ipcRenderer.invoke('billing:calculate', orderId),
    generate: (orderId: string) => ipcRenderer.invoke('billing:generate', orderId),
    list: (filters?: any) => ipcRenderer.invoke('billing:list', filters)
  },
  matching: {
    checkConflict: (driverId: string, orderId: string) => 
      ipcRenderer.invoke('matching:checkConflict', driverId, orderId),
    getActiveLocks: () => ipcRenderer.invoke('matching:getActiveLocks')
  }
})
