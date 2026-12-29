// The wardrobe travels with the player. Anchors and custom coordinates only
// make sense on the map where they were saved.
const outfitKey = 'zju.explorer.outfit.1'
const campusKey = (id) => id + '.explorer.3'

function read(storage, key) {
  try {
    const value = JSON.parse(storage.getItem(key))
    return value && typeof value === 'object' ? value : null
  } catch {
    return null
  }
}

export function readProfile(storage, id, stops) {
  const local = read(storage, campusKey(id)) ?? {}
  const outfit = read(storage, outfitKey) ?? read(storage, campusKey('zhoushan')) ?? local
  const { look, face, build, pack } = outfit
  let anchor = String(local.anchor ?? 0)
  // v4.0 stored only the menu index. East Hall now occupies the former
  // tennis slot in Huajiachi. Prefer stable stop IDs for future additions.
  const stop = local.stopId ?? (id === 'huajiachi' && anchor === '10' ? 'tennis' : null)
  if (stop) anchor = String(Math.max(0, stops.findIndex((pt) => pt[6] === stop)))
  return { look, face, build, pack, anchor, custom: local.custom }
}

export function saveOutfit(storage, outfit) {
  storage.setItem(outfitKey, JSON.stringify(outfit))
}

export function saveProfile(storage, id, stops, outfit, anchor, custom) {
  saveOutfit(storage, outfit)
  const stopId = stops[anchor]?.[6]
  storage.setItem(campusKey(id), JSON.stringify({ ...outfit, anchor, stopId, custom }))
}
