export type BrowserLocation = {
  latitude: number
  longitude: number
  accuracy: number
}

export function getBrowserLocation(): Promise<BrowserLocation> {
  if (!navigator.geolocation) {
    return Promise.reject(new Error('Browser geolocation is unavailable.'))
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      position => resolve({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
      }),
      error => reject(error),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 },
    )
  })
}
