/**
 * Recipe library. Quantities are for ONE serving each (two people = 2 servings);
 * the portion solver rescales per person. Steps are short summaries in our own
 * words — follow the source link for the full method.
 * Sources come from recipes/recipe-research.md (researched 2026-12-05).
 */
export type Role = "protein" | "carb" | "veg" | "fat" | "sauce";
export type Equipment = "pot" | "rice_cooker" | "oven" | "pan" | "slow_cooker" | "pressure_cooker" | "none";
/** Which meals a recipe suits. Missing = dinner. */
export type Slot = "breakfast" | "lunch" | "dinner";
export type Tag = "short_ribs" | "italian" | "one_pot" | "rice_cooker" | "fat_loss" | "batch" | "quick";

export type Ingredient = { food: string; grams: number; role: Role };

export type Recipe = {
  id: string;
  name: string;
  /** One short line shown under the name. */
  meta: string;
  minutes: number;
  activeMinutes: number;
  equipment: Equipment;
  tags: Tag[];
  meals?: Slot[];
  ingredients: Ingredient[];
  /** Spices and things most kitchens have; listed as "家里有吗？" in the shopping list. */
  pantry: string[];
  steps: string[];
  keepsDays: number;
  /** A person with salmon as a solo extra can add a fillet in the same oven / pan. */
  salmonAddon?: boolean;
  tip?: string;
  source: { label: string; url?: string; access: "full" | "snippet" | "own" };
};

export const EQUIPMENT_ZH: Record<Equipment, string> = {
  pot: "一口锅", rice_cooker: "电饭锅", oven: "烤箱", pan: "炒锅", slow_cooker: "慢炖锅", pressure_cooker: "高压锅", none: "不用开火",
};

import { BREAKFASTS, LUNCHES } from "./daytime";

const R = (r: Recipe) => r;

const DINNERS: Recipe[] = [
  // ── 牛小排 ──────────────────────────────────────────────────────────
  R({
    id: "tomato-potato-short-ribs", name: "番茄土豆炖牛小排", meta: "高压锅 45 分钟，一锅出",
    minutes: 45, activeMinutes: 15, equipment: "pressure_cooker", tags: ["short_ribs", "one_pot"],
    ingredients: [
      { food: "beef_short_ribs", grams: 500, role: "protein" },
      { food: "tomato", grams: 300, role: "veg" },
      { food: "onion", grams: 100, role: "veg" },
      { food: "potato", grams: 350, role: "carb" },
      { food: "tomato_puree", grams: 20, role: "sauce" },
      { food: "soy_sauce", grams: 15, role: "sauce" },
      { food: "rice_cooked", grams: 300, role: "carb" },
    ],
    pantry: ["盐", "黑胡椒", "月桂叶"],
    steps: ["牛小排切块，用高压锅炒菜档煎到两面上色", "放洋葱和一半番茄炒软，加番茄膏和生抽", "放土豆、剩下的番茄和一碗水，压 35 分钟", "自然泄压，开盖收一下汁，撇掉表面的油（清淡的那份先盛）"],
    keepsDays: 3, source: { label: "我们自己的做法", access: "own" },
    tip: "汁冷藏后把凝固的油刮掉，清淡的那份更清爽。",
  }),
  R({
    id: "red-wine-short-ribs", name: "红酒炖牛小排", meta: "烤箱 3 小时，周末开炖能吃 3 顿",
    minutes: 200, activeMinutes: 25, equipment: "oven", tags: ["short_ribs", "one_pot", "batch"],
    ingredients: [
      { food: "beef_short_ribs", grams: 650, role: "protein" },
      { food: "onion", grams: 100, role: "veg" },
      { food: "carrot", grams: 120, role: "veg" },
      { food: "celery", grams: 60, role: "veg" },
      { food: "garlic", grams: 10, role: "sauce" },
      { food: "tomato_puree", grams: 15, role: "sauce" },
      { food: "red_wine", grams: 250, role: "sauce" },
      { food: "beef_stock", grams: 250, role: "sauce" },
      { food: "potato", grams: 450, role: "carb" },
    ],
    pantry: ["百里香", "月桂叶", "盐", "黑胡椒"],
    steps: ["牛小排调味，煎到每面上色后取出", "同一口锅炒洋葱、胡萝卜、芹菜和蒜，加番茄膏", "倒红酒和高汤，把牛小排放回去泡在汁里", "盖盖进烤箱 160°C 约 3 小时，到一戳就散", "取出肉，汁收浓后浇上；多的那份配土豆泥，清淡的那份多配蔬菜"],
    keepsDays: 3, salmonAddon: false,
    source: { label: "RecipeTin Eats", url: "https://www.recipetineats.com/braised-beef-short-ribs-in-red-wine-sauce/", access: "full" },
    tip: "隔夜更好吃。慢炖锅低档 8 小时、高压锅 1 小时也行。",
  }),
  R({
    id: "short-rib-ragu", name: "牛小排肉酱宽面", meta: "Waitrose 的菜谱，一次做多份冷冻",
    minutes: 210, activeMinutes: 30, equipment: "pot", tags: ["short_ribs", "italian", "batch", "one_pot"],
    ingredients: [
      { food: "beef_short_ribs", grams: 550, role: "protein" },
      { food: "onion", grams: 80, role: "veg" },
      { food: "carrot", grams: 80, role: "veg" },
      { food: "celery", grams: 60, role: "veg" },
      { food: "garlic", grams: 10, role: "sauce" },
      { food: "tomatoes_tin", grams: 400, role: "veg" },
      { food: "red_wine", grams: 150, role: "sauce" },
      { food: "pasta_dry", grams: 170, role: "carb" },
      { food: "parmesan", grams: 15, role: "fat" },
    ],
    pantry: ["迷迭香", "月桂叶", "面粉一勺"],
    steps: ["牛小排裹一点面粉，煎上色", "加蔬菜、红酒和番茄罐头，小火炖约 3 小时", "肉拆下来撕碎放回酱里，收浓", "煮宽面，拌酱，撒帕玛森"],
    keepsDays: 4,
    source: { label: "Waitrose", url: "https://www.waitrose.com/ecom/recipe/slow-cooked-beef-rib-ragu", access: "snippet" },
    tip: "按原方 8 人份做，分装冷冻，一个月能吃好几顿。",
  }),
  R({
    id: "sticky-soy-short-ribs", name: "酱香焖牛小排", meta: "Waitrose 原版，配米饭和小白菜",
    minutes: 260, activeMinutes: 20, equipment: "pot", tags: ["short_ribs", "one_pot", "batch"],
    ingredients: [
      { food: "beef_short_ribs", grams: 550, role: "protein" },
      { food: "shallot", grams: 200, role: "veg" },
      { food: "garlic", grams: 10, role: "sauce" },
      { food: "ginger", grams: 15, role: "sauce" },
      { food: "dark_soy", grams: 20, role: "sauce" },
      { food: "soy_sauce", grams: 15, role: "sauce" },
      { food: "beef_stock", grams: 300, role: "sauce" },
      { food: "lime", grams: 30, role: "sauce" },
      { food: "pak_choi", grams: 250, role: "veg" },
      { food: "rice_cooked", grams: 380, role: "carb" },
    ],
    pantry: ["八角"],
    steps: ["牛小排煎上色", "炒小洋葱、蒜、姜，倒入两种酱油和高汤", "盖盖小火炖 2–3 小时，再开盖收汁 40 分钟", "挤青柠汁；小白菜焯一下，配米饭"],
    keepsDays: 3,
    source: { label: "Waitrose", url: "https://www.waitrose.com/ecom/recipe/sticky-soy-braised-beef-short-ribs", access: "snippet" },
    tip: "高压锅 50–60 分钟，慢炖锅低档 6–8 小时。",
  }),
  R({
    id: "instant-pot-short-rib-ragu", name: "高压锅牛小排肉酱面", meta: "高压锅 55 分钟，最快的牛小排",
    minutes: 55, activeMinutes: 15, equipment: "pressure_cooker", tags: ["short_ribs", "italian", "one_pot"],
    ingredients: [
      { food: "beef_short_ribs", grams: 450, role: "protein" },
      { food: "onion", grams: 80, role: "veg" },
      { food: "garlic", grams: 6, role: "sauce" },
      { food: "red_wine", grams: 30, role: "sauce" },
      { food: "passata", grams: 350, role: "veg" },
      { food: "spinach", grams: 120, role: "veg" },
      { food: "pasta_dry", grams: 160, role: "carb" },
    ],
    pantry: ["辣椒碎"],
    steps: ["炒菜档把牛小排煎上色", "炒洋葱和蒜，倒红酒刮起锅底", "加番茄泥和少量水，压 35 分钟，自然泄压", "拆肉去骨，收汁撇油；拌意面和菠菜"],
    keepsDays: 3,
    source: { label: "Pinch of Yum", url: "https://pinchofyum.com/instant-pot-short-rib-ragu", access: "full" },
    tip: "现成番茄酱要看配料表，有的含凤尾鱼，不吃海鲜的人要注意。",
  }),
  R({
    id: "galbi-jjim", name: "韩式炖牛小排", meta: "一锅 70 分钟，萝卜和菇吸满汁",
    minutes: 90, activeMinutes: 25, equipment: "pot", tags: ["short_ribs", "one_pot"],
    ingredients: [
      { food: "beef_short_ribs", grams: 650, role: "protein" },
      { food: "mooli", grams: 250, role: "veg" },
      { food: "mushroom", grams: 150, role: "veg" },
      { food: "carrot", grams: 120, role: "veg" },
      { food: "pear", grams: 80, role: "sauce" },
      { food: "soy_sauce", grams: 45, role: "sauce" },
      { food: "garlic", grams: 15, role: "sauce" },
      { food: "ginger", grams: 10, role: "sauce" },
      { food: "sugar", grams: 10, role: "sauce" },
      { food: "rice_cooked", grams: 380, role: "carb" },
    ],
    pantry: ["芝麻油", "芝麻"],
    steps: ["牛小排泡水 30 分钟去血，焯 10 分钟", "梨、蒜、姜打碎，和生抽、糖拌成酱汁", "牛小排加酱汁和水煮 25 分钟", "放萝卜、菇、胡萝卜再煮 20 分钟，开盖收汁，淋芝麻油"],
    keepsDays: 3,
    source: { label: "Korean Bapsang", url: "https://www.koreanbapsang.com/galbijjim-korean-braised-beef-short/", access: "full" },
    tip: "请 Waitrose 肉柜把牛小排切成 5 厘米小段。",
  }),
  R({
    id: "short-rib-mooli-soup", name: "白萝卜清炖牛小排汤", meta: "牛小排里最适合减脂的做法",
    minutes: 120, activeMinutes: 15, equipment: "pot", tags: ["short_ribs", "fat_loss", "one_pot"],
    ingredients: [
      { food: "beef_short_ribs", grams: 450, role: "protein" },
      { food: "mooli", grams: 400, role: "veg" },
      { food: "ginger", grams: 15, role: "sauce" },
      { food: "spring_onion", grams: 20, role: "veg" },
      { food: "rice_cooked", grams: 300, role: "carb" },
    ],
    pantry: ["盐", "白胡椒"],
    steps: ["牛小排冷水下锅焯水，洗净", "加姜片和水，小火炖 1.5 小时", "放萝卜块再炖 30 分钟，撒葱花", "汤放凉后把表面的油刮掉再热"],
    keepsDays: 3,
    source: { label: "小红书（问答聚合页，只看到摘要）", url: "https://www.xiaohongshu.com/mobile/question/7891", access: "snippet" },
  }),
  R({
    id: "rice-cooker-short-rib-rice", name: "电饭锅牛小排焖饭", meta: "按一次键，饭和肉一起熟",
    minutes: 60, activeMinutes: 15, equipment: "rice_cooker", tags: ["short_ribs", "rice_cooker", "one_pot"],
    ingredients: [
      { food: "beef_short_ribs", grams: 350, role: "protein" },
      { food: "rice_raw", grams: 150, role: "carb" },
      { food: "carrot", grams: 100, role: "veg" },
      { food: "mushroom", grams: 100, role: "veg" },
      { food: "peas", grams: 80, role: "veg" },
      { food: "soy_sauce", grams: 25, role: "sauce" },
      { food: "dark_soy", grams: 10, role: "sauce" },
    ],
    pantry: [],
    steps: ["牛小排去骨切小块，用酱油腌 15 分钟（时间够可以先煎一下）", "米洗好放进电饭锅，水比平时少一点", "铺上牛肉、胡萝卜、蘑菇，按煮饭键", "跳到保温后放豌豆，再焖 10 分钟拌匀"],
    keepsDays: 2,
    source: { label: "改编自小红书和下厨房的焖饭做法", access: "own" },
    tip: "饭和肉混在一起，只能按盛的多少分；清淡的那份旁边多配一盘菜。",
  }),
  // ── 意大利菜 ────────────────────────────────────────────────────────
  R({
    id: "marcella-bolognese", name: "Marcella 牛肉肉酱面", meta: "原方只用牛肉，适合周末批量做",
    minutes: 240, activeMinutes: 25, equipment: "pot", tags: ["italian", "batch"],
    ingredients: [
      { food: "beef_mince_5", grams: 300, role: "protein" },
      { food: "onion", grams: 80, role: "veg" },
      { food: "carrot", grams: 60, role: "veg" },
      { food: "celery", grams: 60, role: "veg" },
      { food: "milk_semi", grams: 60, role: "sauce" },
      { food: "tomatoes_tin", grams: 400, role: "veg" },
      { food: "butter", grams: 10, role: "fat" },
      { food: "olive_oil", grams: 10, role: "fat" },
      { food: "pasta_dry", grams: 170, role: "carb" },
      { food: "parmesan", grams: 15, role: "fat" },
    ],
    pantry: ["肉豆蔻", "白葡萄酒（可选）"],
    steps: ["黄油加油炒洋葱、胡萝卜、芹菜", "放牛肉末炒散，倒牛奶煮到收干", "加番茄，最小火炖 3 小时以上", "拌意面，撒帕玛森"],
    keepsDays: 4,
    source: { label: "Marcella Hazan（Seattle Times 转载）", url: "https://archive.seattletimes.com/archive/20060510/bolognese10/recipe-marcella-hazans-bolognese-sauce", access: "full" },
  }),
  R({
    id: "cacciatore-orzo", name: "猎人烩鸡配米粒面", meta: "一个烤盘进烤箱，50 分钟",
    minutes: 50, activeMinutes: 15, equipment: "oven", tags: ["italian", "one_pot"],
    ingredients: [
      { food: "chicken_thigh", grams: 350, role: "protein" },
      { food: "onion", grams: 100, role: "veg" },
      { food: "red_pepper", grams: 160, role: "veg" },
      { food: "mushroom", grams: 100, role: "veg" },
      { food: "garlic", grams: 6, role: "sauce" },
      { food: "tomatoes_tin", grams: 400, role: "veg" },
      { food: "chicken_stock", grams: 300, role: "sauce" },
      { food: "orzo", grams: 140, role: "carb" },
      { food: "olive_oil", grams: 10, role: "fat" },
    ],
    pantry: ["干牛至", "迷迭香"],
    steps: ["鸡腿肉在深烤盘里煎上色", "加洋葱、甜椒、蘑菇、蒜，炒一下", "倒番茄、高汤和米粒面，拌匀", "进烤箱 200°C 烤 25–30 分钟，米粒面吸饱汤"],
    keepsDays: 3, salmonAddon: true,
    source: { label: "BBC Good Food（中东站）", url: "https://www.bbcgoodfoodme.com/recipes/chicken-cacciatore-one-pot-orzo/", access: "full" },
  }),
  R({
    id: "peposo", name: "托斯卡纳黑胡椒红酒炖牛肉", meta: "7 种材料，倒进慢炖锅就行",
    minutes: 360, activeMinutes: 10, equipment: "slow_cooker", tags: ["italian", "one_pot", "fat_loss", "batch"],
    ingredients: [
      { food: "beef_braising", grams: 450, role: "protein" },
      { food: "red_wine", grams: 250, role: "sauce" },
      { food: "garlic", grams: 15, role: "sauce" },
      { food: "potato", grams: 400, role: "carb" },
      { food: "green_beans", grams: 200, role: "veg" },
    ],
    pantry: ["整粒黑胡椒一大勺", "盐"],
    steps: ["牛肉块、蒜、黑胡椒、红酒全部放进慢炖锅，不用煎", "低档炖 6 小时，到肉能拆开", "煮土豆和四季豆，多的那份多拿土豆"],
    keepsDays: 4,
    source: { label: "By Andrea Janssen", url: "https://www.byandreajanssen.com/peposo-italian-slow-cooked-beef-in-red-wine/", access: "full" },
    tip: "早上放进去，晚上就能吃。",
  }),
  R({
    id: "one-pan-lasagne", name: "一锅牛肉千层面", meta: "瘦牛肉末加扁豆，想吃千层面又要清淡时首选",
    minutes: 45, activeMinutes: 20, equipment: "pot", tags: ["italian", "one_pot", "fat_loss"],
    ingredients: [
      { food: "beef_mince_5", grams: 300, role: "protein" },
      { food: "red_lentils", grams: 40, role: "protein" },
      { food: "onion", grams: 80, role: "veg" },
      { food: "passata", grams: 400, role: "veg" },
      { food: "spinach", grams: 100, role: "veg" },
      { food: "pasta_dry", grams: 120, role: "carb" },
      { food: "ricotta", grams: 80, role: "fat" },
      { food: "mozzarella_light", grams: 60, role: "fat" },
    ],
    pantry: ["罗勒", "干牛至"],
    steps: ["一口宽锅炒洋葱和牛肉末", "加番茄泥、扁豆和一杯水，煮开", "千层面皮掰开插进酱里，盖盖煮 15 分钟", "放菠菜，点上里科塔和马苏里拉，盖盖焖到化"],
    keepsDays: 3,
    source: { label: "Waitrose", url: "https://www.waitrose.com/ecom/recipe/one-pan-beef-lasagne-with-ricotta-basil", access: "snippet" },
  }),
  R({
    id: "meatball-cannellini", name: "牛肉丸白豆一锅炖", meta: "30 分钟，配一片酸种面包",
    minutes: 30, activeMinutes: 10, equipment: "pot", tags: ["italian", "one_pot", "quick"],
    ingredients: [
      { food: "beef_meatballs", grams: 300, role: "protein" },
      { food: "cannellini", grams: 240, role: "protein" },
      { food: "tomatoes_tin", grams: 400, role: "veg" },
      { food: "spinach", grams: 100, role: "veg" },
      { food: "garlic", grams: 6, role: "sauce" },
      { food: "sourdough", grams: 100, role: "carb" },
    ],
    pantry: ["辣椒碎"],
    steps: ["肉丸煎上色", "加蒜、番茄和白豆，小火煮 15 分钟", "最后放菠菜，配面包"],
    keepsDays: 3,
    source: { label: "Waitrose", url: "https://www.waitrose.com/ecom/recipe/meatball-and-cannellini-bean-one-pot", access: "snippet" },
    tip: "买肉丸时确认是纯牛肉的。",
  }),
  R({
    id: "oven-risotto", name: "烤箱鸡腿蘑菇烩饭", meta: "不用一直搅，进烤箱 30 分钟",
    minutes: 40, activeMinutes: 10, equipment: "oven", tags: ["italian", "one_pot"],
    ingredients: [
      { food: "chicken_thigh", grams: 300, role: "protein" },
      { food: "mushroom", grams: 200, role: "veg" },
      { food: "onion", grams: 80, role: "veg" },
      { food: "arborio", grams: 150, role: "carb" },
      { food: "chicken_stock", grams: 600, role: "sauce" },
      { food: "parmesan", grams: 20, role: "fat" },
      { food: "butter", grams: 10, role: "fat" },
    ],
    pantry: ["百里香"],
    steps: ["鸡腿肉、洋葱、蘑菇在耐热锅里炒一下", "放米翻炒，倒热高汤", "盖盖进烤箱 180°C 25 分钟", "拌进帕玛森和黄油"],
    keepsDays: 2, salmonAddon: true,
    source: { label: "Waitrose（原方用培根，这里换成鸡腿肉）", url: "https://www.waitrose.com/ecom/content/inspiration/at-home-with-us/more-stories/silvana-makes-no1-risotto", access: "snippet" },
  }),
  // ── 一锅出 / 电饭锅 ─────────────────────────────────────────────────
  R({
    id: "rice-cooker-chicken-rice", name: "电饭锅鸡腿饭", meta: "米和鸡一起按一次键",
    minutes: 45, activeMinutes: 10, equipment: "rice_cooker", tags: ["rice_cooker", "one_pot", "quick"],
    ingredients: [
      { food: "chicken_thigh", grams: 350, role: "protein" },
      { food: "rice_raw", grams: 160, role: "carb" },
      { food: "ginger", grams: 15, role: "sauce" },
      { food: "garlic", grams: 10, role: "sauce" },
      { food: "spring_onion", grams: 20, role: "veg" },
      { food: "soy_sauce", grams: 20, role: "sauce" },
      { food: "pak_choi", grams: 200, role: "veg" },
    ],
    pantry: ["芝麻油"],
    steps: ["米洗好，加水，放姜片和蒜", "鸡腿肉抹盐铺在米上，按煮饭键", "跳到保温后焖 10 分钟", "小白菜焯一下，淋生抽和葱"],
    keepsDays: 3,
    source: { label: "Andy Cooks", url: "https://www.andy-cooks.com/es/blogs/recipes/rice-cooker-chicken-rice", access: "full" },
    tip: "加了肉和菜，水要比平时少一点。",
  }),
  R({
    id: "one-pot-chinese-chicken-rice", name: "一锅中式鸡腿饭", meta: "一口锅 35 分钟，配西兰花",
    minutes: 35, activeMinutes: 10, equipment: "pot", tags: ["one_pot", "quick"],
    ingredients: [
      { food: "chicken_thigh", grams: 350, role: "protein" },
      { food: "rice_raw", grams: 160, role: "carb" },
      { food: "soy_sauce", grams: 20, role: "sauce" },
      { food: "hoisin", grams: 20, role: "sauce" },
      { food: "garlic", grams: 6, role: "sauce" },
      { food: "broccoli", grams: 200, role: "veg" },
    ],
    pantry: ["芝麻油"],
    steps: ["鸡腿肉用生抽和 hoisin 腌一下，煎上色", "放米和水（或鸡汤），盖盖小火 15 分钟", "放西兰花再焖 5 分钟"],
    keepsDays: 3,
    source: { label: "RecipeTin Eats（蚝油换成 hoisin）", url: "https://www.recipetineats.com/one-pot-chinese-chicken-and-rice/", access: "full" },
  }),
  R({
    id: "rice-cooker-beef-curry", name: "电饭锅咖喱牛肉", meta: "牛肉、土豆、咖喱块一锅出",
    minutes: 90, activeMinutes: 15, equipment: "rice_cooker", tags: ["rice_cooker", "one_pot", "batch"],
    ingredients: [
      { food: "beef_braising", grams: 400, role: "protein" },
      { food: "potato", grams: 250, role: "carb" },
      { food: "carrot", grams: 120, role: "veg" },
      { food: "onion", grams: 100, role: "veg" },
      { food: "curry_roux", grams: 40, role: "sauce" },
      { food: "rice_cooked", grams: 300, role: "carb" },
    ],
    pantry: [],
    steps: ["牛肉块焯水", "牛肉、土豆、胡萝卜、洋葱放进电饭锅，加水没过", "用煮汤或煲汤档 1 小时", "关火放咖喱块，搅到化开再焖 10 分钟"],
    keepsDays: 3,
    source: { label: "小红书（只看到摘要）", url: "https://www.xiaohongshu.com/discovery/item/5b2c70bb672e146562ad9585", access: "snippet" },
  }),
  R({
    id: "tomato-beef-brisket", name: "番茄炖牛腩", meta: "高压锅 40 分钟，减脂期换牛腱更瘦",
    minutes: 50, activeMinutes: 15, equipment: "pressure_cooker", tags: ["one_pot", "fat_loss"],
    ingredients: [
      { food: "beef_braising", grams: 450, role: "protein" },
      { food: "tomato", grams: 400, role: "veg" },
      { food: "tomato_puree", grams: 20, role: "sauce" },
      { food: "onion", grams: 80, role: "veg" },
      { food: "potato", grams: 200, role: "carb" },
      { food: "rice_cooked", grams: 300, role: "carb" },
    ],
    pantry: ["八角", "冰糖一小块"],
    steps: ["牛肉焯水", "番茄炒出汁，加番茄膏", "放牛肉、洋葱、土豆和水，压 30 分钟", "开盖收汁"],
    keepsDays: 3,
    source: { label: "小红书（问答聚合页，只看到摘要）", url: "https://www.xiaohongshu.com/mobile/question/2137289", access: "snippet" },
  }),
  R({
    id: "slow-cooker-stroganoff", name: "慢炖锅酸奶油牛肉", meta: "早上放，晚上配饭",
    minutes: 420, activeMinutes: 15, equipment: "slow_cooker", tags: ["one_pot", "batch"],
    ingredients: [
      { food: "beef_braising", grams: 450, role: "protein" },
      { food: "mushroom", grams: 250, role: "veg" },
      { food: "onion", grams: 100, role: "veg" },
      { food: "beef_stock", grams: 250, role: "sauce" },
      { food: "creme_fraiche_light", grams: 100, role: "fat" },
      { food: "rice_cooked", grams: 300, role: "carb" },
    ],
    pantry: ["烟熏红椒粉", "第戎芥末"],
    steps: ["牛肉、蘑菇、洋葱、高汤放进慢炖锅", "低档 7 小时", "关火拌进半脂酸奶油", "配米饭"],
    keepsDays: 3,
    source: { label: "RecipeTin Eats", url: "https://www.recipetineats.com/slow-cooker-beef-stroganoff/", access: "full" },
    tip: "减脂可以把酸奶油换成希腊酸奶，关火后再拌，不然会结块。",
  }),
  // ── 减脂高蛋白 ──────────────────────────────────────────────────────
  R({
    id: "shawarma-sheet-pan", name: "烤盘沙威玛鸡", meta: "切好拌好进烤箱，中间不用管",
    minutes: 40, activeMinutes: 15, equipment: "oven", tags: ["fat_loss", "one_pot"],
    ingredients: [
      { food: "chicken_breast", grams: 350, role: "protein" },
      { food: "chickpeas", grams: 120, role: "protein" },
      { food: "red_onion", grams: 150, role: "veg" },
      { food: "red_pepper", grams: 160, role: "veg" },
      { food: "courgette", grams: 200, role: "veg" },
      { food: "olive_oil", grams: 15, role: "fat" },
      { food: "greek_yogurt_0", grams: 100, role: "sauce" },
      { food: "wrap", grams: 124, role: "carb" },
    ],
    pantry: ["孜然", "红椒粉", "姜黄", "肉桂"],
    steps: ["鸡肉切块，用香料、油、柠檬汁拌匀", "和洋葱、甜椒、西葫芦、鹰嘴豆一起铺在烤盘上", "220°C 烤 25 分钟", "酸奶加蒜做酱；多的那份配卷饼，清淡的那份配沙拉"],
    keepsDays: 3, salmonAddon: true,
    source: { label: "Skinnytaste", url: "https://www.skinnytaste.com/chicken-shawarma-sheet-pan-dinner/", access: "full" },
  }),
  R({
    id: "bulgogi-bowl", name: "韩式牛肉末盖饭", meta: "20 分钟，清淡的那份换成生菜碗",
    minutes: 20, activeMinutes: 15, equipment: "pan", tags: ["fat_loss", "quick"],
    ingredients: [
      { food: "beef_mince_5", grams: 350, role: "protein" },
      { food: "soy_sauce", grams: 30, role: "sauce" },
      { food: "sugar", grams: 10, role: "sauce" },
      { food: "garlic", grams: 6, role: "sauce" },
      { food: "ginger", grams: 6, role: "sauce" },
      { food: "spring_onion", grams: 20, role: "veg" },
      { food: "cucumber", grams: 150, role: "veg" },
      { food: "carrot", grams: 80, role: "veg" },
      { food: "lettuce", grams: 100, role: "veg" },
      { food: "rice_cooked", grams: 300, role: "carb" },
    ],
    pantry: ["芝麻油", "芝麻"],
    steps: ["生抽、糖、蒜、姜调成酱汁", "牛肉末炒散到焦香，倒酱汁收干", "黄瓜、胡萝卜切丝", "多的那份盖在饭上，清淡的那份包生菜"],
    keepsDays: 2,
    source: { label: "RecipeTin Eats", url: "https://www.recipetineats.com/korean-beef-bulgogi-rice-bowls-the-easy-way/", access: "full" },
  }),
  R({
    id: "beef-mapo-tofu", name: "牛肉麻婆豆腐", meta: "20 分钟，牛肉加倍蛋白够",
    minutes: 20, activeMinutes: 15, equipment: "pan", tags: ["fat_loss", "quick"],
    ingredients: [
      { food: "tofu_firm", grams: 300, role: "protein" },
      { food: "beef_mince_5", grams: 200, role: "protein" },
      { food: "doubanjiang", grams: 25, role: "sauce" },
      { food: "garlic", grams: 6, role: "sauce" },
      { food: "ginger", grams: 6, role: "sauce" },
      { food: "chicken_stock", grams: 200, role: "sauce" },
      { food: "spring_onion", grams: 20, role: "veg" },
      { food: "rice_cooked", grams: 300, role: "carb" },
    ],
    pantry: ["花椒", "玉米淀粉"],
    steps: ["牛肉末炒散", "放豆瓣酱、蒜、姜炒出红油", "加高汤和豆腐块，煮 5 分钟", "勾芡，撒花椒粉和葱"],
    keepsDays: 2,
    source: { label: "RecipeTin Eats", url: "https://www.recipetineats.com/mapo-tofu/", access: "full" },
  }),
  R({
    id: "chicken-broccoli", name: "西兰花炒鸡胸", meta: "15 分钟，最省事的高蛋白",
    minutes: 15, activeMinutes: 15, equipment: "pan", tags: ["fat_loss", "quick"],
    ingredients: [
      { food: "chicken_breast", grams: 350, role: "protein" },
      { food: "broccoli", grams: 300, role: "veg" },
      { food: "garlic", grams: 10, role: "sauce" },
      { food: "soy_sauce", grams: 20, role: "sauce" },
      { food: "olive_oil", grams: 10, role: "fat" },
      { food: "rice_cooked", grams: 300, role: "carb" },
    ],
    pantry: ["玉米淀粉", "黑胡椒"],
    steps: ["鸡胸切片，用生抽和一点淀粉抓匀", "西兰花焯水 1 分钟", "鸡胸炒到变白，放蒜和西兰花翻炒"],
    keepsDays: 2,
    source: { label: "什么值得买", url: "https://post.smzdm.com/p/a3mgp7gk/", access: "full" },
  }),
  R({
    id: "steak-roast-veg", name: "牛排烤时蔬", meta: "烤盘一次出，多的那份多一块牛排",
    minutes: 40, activeMinutes: 15, equipment: "oven", tags: ["fat_loss"],
    ingredients: [
      { food: "beef_sirloin", grams: 400, role: "protein" },
      { food: "potato", grams: 300, role: "carb" },
      { food: "courgette", grams: 200, role: "veg" },
      { food: "red_pepper", grams: 160, role: "veg" },
      { food: "red_onion", grams: 100, role: "veg" },
      { food: "olive_oil", grams: 15, role: "fat" },
    ],
    pantry: ["迷迭香", "盐", "黑胡椒"],
    steps: ["土豆切块先烤 15 分钟", "放西葫芦、甜椒、洋葱再烤 15 分钟", "牛排煎 2–3 分钟一面，静置 5 分钟切片"],
    keepsDays: 1, salmonAddon: true,
    source: { label: "小红书（只看到摘要）", url: "https://www.xiaohongshu.com/explore/69fc29b2000000001a0365ec", access: "snippet" },
  }),
  R({
    id: "pot-roast-beef", name: "锅烤牛肉配根茎菜", meta: "一口锅，冷了切片做午饭",
    minutes: 180, activeMinutes: 20, equipment: "pot", tags: ["fat_loss", "one_pot", "batch"],
    ingredients: [
      { food: "beef_braising", grams: 500, role: "protein" },
      { food: "potato", grams: 400, role: "carb" },
      { food: "carrot", grams: 200, role: "veg" },
      { food: "onion", grams: 100, role: "veg" },
      { food: "beef_stock", grams: 300, role: "sauce" },
    ],
    pantry: ["百里香", "月桂叶"],
    steps: ["整块牛肉煎上色", "放蔬菜和高汤，盖盖进烤箱 160°C 2.5 小时", "切片，汁收浓"],
    keepsDays: 3,
    source: { label: "Waitrose", url: "https://www.waitrose.com/ecom/recipe/the-best-pot-roast-beef", access: "snippet" },
  }),
  R({
    id: "egg-roll-bowl", name: "火鸡肉末卷心菜碗", meta: "20 分钟，一锅高蛋白低碳水",
    minutes: 20, activeMinutes: 15, equipment: "pan", tags: ["fat_loss", "quick"],
    ingredients: [
      { food: "turkey_mince", grams: 400, role: "protein" },
      { food: "cabbage", grams: 300, role: "veg" },
      { food: "carrot", grams: 120, role: "veg" },
      { food: "soy_sauce", grams: 25, role: "sauce" },
      { food: "ginger", grams: 6, role: "sauce" },
      { food: "garlic", grams: 6, role: "sauce" },
      { food: "spring_onion", grams: 20, role: "veg" },
      { food: "rice_cooked", grams: 250, role: "carb" },
    ],
    pantry: ["芝麻油", "米醋"],
    steps: ["火鸡肉末炒散", "放蒜、姜，再放卷心菜丝和胡萝卜丝", "生抽调味，炒到菜软", "多的那份配米饭，清淡的那份直接吃"],
    keepsDays: 2,
    source: { label: "Eating Bird Food（原方多用猪肉，这里用火鸡）", url: "https://www.eatingbirdfood.com/egg-roll-in-a-bowl/", access: "snippet" },
  }),
  R({
    id: "black-pepper-beef-broccoli", name: "黑椒牛肉炒西兰花", meta: "20 分钟，最快",
    minutes: 20, activeMinutes: 20, equipment: "pan", tags: ["quick", "fat_loss"],
    ingredients: [
      { food: "beef_rump_strips", grams: 350, role: "protein" },
      { food: "broccoli", grams: 300, role: "veg" },
      { food: "onion", grams: 80, role: "veg" },
      { food: "soy_sauce", grams: 20, role: "sauce" },
      { food: "olive_oil", grams: 10, role: "fat" },
      { food: "rice_cooked", grams: 300, role: "carb" },
    ],
    pantry: ["黑胡椒碎", "玉米淀粉"],
    steps: ["牛肉片用生抽、黑胡椒、一点淀粉抓匀", "西兰花焯水", "大火快炒牛肉到变色盛出", "炒洋葱，放回牛肉和西兰花翻匀"],
    keepsDays: 2,
    source: { label: "我们自己的做法", access: "own" },
  }),
  R({
    id: "lemon-chicken-potatoes", name: "柠檬烤鸡腿配土豆", meta: "45 分钟，放进烤箱就不用管",
    minutes: 45, activeMinutes: 10, equipment: "oven", tags: ["one_pot"],
    ingredients: [
      { food: "chicken_thigh", grams: 400, role: "protein" },
      { food: "potato", grams: 450, role: "carb" },
      { food: "lemon", grams: 60, role: "sauce" },
      { food: "garlic", grams: 10, role: "sauce" },
      { food: "olive_oil", grams: 15, role: "fat" },
      { food: "green_beans", grams: 200, role: "veg" },
    ],
    pantry: ["牛至", "盐"],
    steps: ["土豆切块，和鸡腿肉、蒜、柠檬片、油、牛至拌匀", "铺在烤盘上 200°C 烤 40 分钟", "最后 10 分钟放四季豆"],
    keepsDays: 3, salmonAddon: true,
    source: { label: "我们自己的做法", access: "own" },
  }),
  R({
    id: "chicken-cannellini-tray", name: "一盘烤鸡配香草白豆", meta: "Waitrose 的一盘菜，高纤维",
    minutes: 40, activeMinutes: 10, equipment: "oven", tags: ["fat_loss", "one_pot"],
    ingredients: [
      { food: "chicken_thigh", grams: 350, role: "protein" },
      { food: "cannellini", grams: 240, role: "protein" },
      { food: "tomato", grams: 200, role: "veg" },
      { food: "spinach", grams: 80, role: "veg" },
      { food: "olive_oil", grams: 10, role: "fat" },
      { food: "rice_cooked", grams: 250, role: "carb" },
    ],
    pantry: ["欧芹", "柠檬皮"],
    steps: ["鸡腿肉和番茄铺在烤盘上，200°C 烤 25 分钟", "倒入白豆和菠菜，再烤 10 分钟", "撒香草；多的那份配米饭"],
    keepsDays: 3, salmonAddon: true,
    source: { label: "Waitrose", url: "https://www.waitrose.com/ecom/recipe/one-tray-chicken-with-herby-cannellini-beans", access: "snippet" },
  }),
];

export const RECIPES: Recipe[] = [...DINNERS, ...BREAKFASTS, ...LUNCHES];

export function mealsOf(r: Recipe): Slot[] {
  return r.meals ?? ["dinner"];
}

export const SLOT_ZH: Record<Slot, string> = { breakfast: "早饭", lunch: "午饭", dinner: "晚饭" };

export const RECIPE_BY_ID: Record<string, Recipe> = Object.fromEntries(RECIPES.map((r) => [r.id, r]));
