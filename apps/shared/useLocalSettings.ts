import { useEffect, useState } from 'react'

export function useLocalSettings<T extends object>(key: string, schema: { parse: (value: unknown) => T }) {
  const [settings, setSettings] = useState<T>(() => {
    try {
      return schema.parse(JSON.parse(localStorage.getItem(key) ?? '{}'))
    } catch {
      return schema.parse({})
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(settings))
    } catch {
      // Keep preferences in memory when the browser blocks storage.
    }
  }, [key, settings])

  function updateSetting<K extends keyof T>(name: K, value: T[K]) {
    setSettings(previous => ({ ...previous, [name]: value }))
  }

  return { settings, updateSetting }
}
