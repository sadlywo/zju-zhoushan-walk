// Fishing game balance, not a species survey. Length in cm, mass in kg.
// Each bait and habitat pairing has two preferred catches.
function fish(id, name, difficulty, length, weight, bait, zone) {
  return { id, name, difficulty, length, weight, bait, zone }
}

export const fishSpecies = [
  fish('bleak', '白条', 1, [9, 23], [0.01, 0.11], '蚯蚓', '浅滩'),
  fish('sleeper', '沙塘鳢', 2, [11, 25], [0.02, 0.26], '蚯蚓', '浅滩'),
  fish('bream', '团头鲂', 2, [20, 44], [0.18, 1.9], '玉米', '浅滩'),
  fish('carp', '鲤鱼', 3, [28, 78], [0.4, 8.1], '玉米', '浅滩'),
  fish('chub', '马口鱼', 2, [12, 28], [0.02, 0.25], '活虾', '浅滩'),
  fish('culter', '翘嘴鲌', 4, [36, 91], [0.38, 6.2], '活虾', '浅滩'),
  fish('bitterling', '鳑鲏', 1, [6, 13], [0.005, 0.048], '面饵', '浅滩'),
  fish('gudgeon', '麦穗鱼', 1, [7, 14], [0.005, 0.038], '面饵', '浅滩'),
  fish('crucian', '鲫鱼', 1, [13, 36], [0.04, 1.05], '蚯蚓', '草湾'),
  fish('yellowCat', '黄颡鱼', 2, [14, 33], [0.04, 0.59], '蚯蚓', '草湾'),
  fish('koi', '锦鲤', 3, [25, 75], [0.25, 6.2], '玉米', '草湾'),
  fish('grass', '草鱼', 4, [42, 103], [0.92, 13.5], '玉米', '草湾'),
  fish('bass', '大口黑鲈', 3, [23, 58], [0.19, 3.6], '活虾', '草湾'),
  fish('snakehead', '乌鳢', 4, [30, 79], [0.25, 5.6], '活虾', '草湾'),
  fish('tilapia', '罗非鱼', 2, [16, 40], [0.08, 1.68], '面饵', '草湾'),
  fish('redeye', '赤眼鳟', 2, [17, 45], [0.06, 1.2], '面饵', '草湾'),
  fish('catfish', '鲇鱼', 4, [30, 96], [0.21, 7.9], '蚯蚓', '深水'),
  fish('riverCat', '长吻鮠', 4, [29, 78], [0.2, 4.9], '蚯蚓', '深水'),
  fish('mudCarp', '鲮鱼', 3, [20, 49], [0.09, 1.52], '玉米', '深水'),
  fish('blackCarp', '青鱼', 5, [61, 128], [2.6, 25], '玉米', '深水'),
  fish('mandarin', '鳜鱼', 4, [23, 61], [0.18, 3.7], '活虾', '深水'),
  fish('predator', '鳡鱼', 5, [58, 134], [1.5, 17], '活虾', '深水'),
  fish('silver', '鲢鱼', 3, [38, 91], [0.56, 8.3], '面饵', '深水'),
  fish('bighead', '鳙鱼', 5, [46, 117], [1.3, 19.8], '面饵', '深水'),
]
