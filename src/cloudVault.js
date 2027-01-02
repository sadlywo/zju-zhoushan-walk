// Only portable game progress. Never include this site's other apps, keys,
// multiplayer messages, player names, cached photos or server settings.
const gameKey =
  /^(?:zhoushan\.(?:(?:angling|coast|expeditions|dorm|missions|m4|services|friendships|circle|student|world|wardrobe|errands|contracts|tournament|orders)\.1|choir\.best|gym\.\w+|paddle\.[\w-]+\.1|(?:sprint|cup)\.1\.[\w.-]+)|zju-zhoushan-life-v1|zju\.(?:(?:tennis|table-tennis)\.difficulty\.1|explorer\.outfit\.1|(?:xixi|huajiachi|zhijiang)\.adventure\.1)|(?:zhoushan|xixi|huajiachi|zhijiang)\.explorer\.3)$/
const enc = new TextEncoder()
export function capture(store) {
  const items = {}
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i)
    if (gameKey.test(key)) items[key] = store.getItem(key)
  }
  return { version: 1, items }
}
export function validSnapshot(v) {
  let card
  try {
    card = JSON.parse(v.items['zhoushan.student.1'])
  } catch {
    return false
  }
  return (
    Number.isSafeInteger(card?.cash) &&
    Number.isSafeInteger(card?.day) &&
    v?.version === 1 &&
    v.items &&
    typeof v.items === 'object' &&
    !Array.isArray(v.items) &&
    Object.entries(v.items).every(([key, value]) => gameKey.test(key) && typeof value === 'string') &&
    typeof v.items['zhoushan.student.1'] === 'string'
  )
}
export function install(store, v) {
  if (!validSnapshot(v)) throw Error('存档格式不兼容。')
  const current = capture(store).items
  const replace = (items) => {
    for (const key of Object.keys(capture(store).items)) if (!Object.hasOwn(items, key)) store.removeItem(key)
    for (const [key, value] of Object.entries(items)) store.setItem(key, value)
  }
  try {
    replace(v.items)
  } catch (err) {
    replace(current)
    throw err
  }
}
function encode(data) {
  let raw = ''
  for (let i = 0; i < data.length; i += 16384) raw += String.fromCharCode(...data.subarray(i, i + 16384))
  return btoa(raw).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}
function decode(text) {
  return Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
}
export const freshKey = () => encode(crypto.getRandomValues(new Uint8Array(32)))
export async function vault(secret) {
  if (!crypto.subtle) throw Error('请通过 HTTPS 或本机地址访问。')
  if (!/^[A-Za-z0-9_-]{43}$/.test(secret) || encode(decode(secret)) !== secret)
    throw Error('请填写完整的 43 位恢复码。')
  const key = await crypto.subtle.importKey('raw', decode(secret), 'AES-GCM', false, ['encrypt', 'decrypt'])
  const token = encode(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('campus/save/v1:' + secret))))
  return {
    token,
    async seal(snapshot) {
      const iv = crypto.getRandomValues(new Uint8Array(12))
      const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(snapshot)))
      const out = new Uint8Array(12 + data.byteLength)
      out.set(iv)
      out.set(new Uint8Array(data), 12)
      return encode(out)
    },
    async read(data) {
      const raw = decode(data)
      const result = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, key, raw.slice(12))
      const value = JSON.parse(new TextDecoder().decode(result))
      if (!validSnapshot(value)) throw Error('云存档版本不兼容。')
      return value
    },
  }
}
export async function transfer(url, secret, upload) {
  const box = await vault(secret)
  const headers = { Authorization: 'Bearer ' + box.token }
  const req = { headers, redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(18000) }
  if (upload) {
    headers['Content-Type'] = 'application/json'
    req.method = 'PUT'
    req.body = JSON.stringify({ revision: upload.revision, data: await box.seal(upload.snapshot) })
  }
  const res = await fetch(url + '/v1/save', req)
  if (res.status === 409) throw Error('云端有较新的进度，已停止上传。请先预览，再选择保留哪一份。')
  if (res.status === 404) throw Error('没有找到这份云存档，请检查恢复码和服务地址。')
  if (res.status === 413) throw Error('存档过大，请导出到本机。')
  if (!res.ok) throw Error('服务器暂时无法保存，请稍后再试。')
  const { data, revision, updated } = await res.json()
  if (!Number.isSafeInteger(revision) || revision < 1 || !Number.isSafeInteger(updated)) throw Error('服务响应有误。')
  return { snapshot: upload ? null : await box.read(data), revision, updated }
}
