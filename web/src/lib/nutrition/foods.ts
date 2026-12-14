/**
 * Built-in food table. Values are per 100 g, edible part, in the state named
 * ("生" raw / "熟" cooked / as sold). They are generic UK values in the style of
 * the UK CoFID tables, rounded; the app shows totals as "约" (approximate).
 * Waitrose names are hints for the shopping list, not scraped data.
 *
 * Tags drive restrictions: each person's exclusions (for example seafood or pork) remove
 * every food with that tag. The seafood tag also marks hidden seafood such as oyster sauce,
 * fish sauce and Worcestershire sauce (anchovy).
 */
export type Section = "肉和鱼" | "蔬菜水果" | "冷藏" | "干货" | "冷冻" | "面包" | "调味和罐头";

export type Food = {
  id: string;
  zh: string;
  en: string;
  aliases: string[];
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  tags: string[];
  section: Section;
  /** Grams in one natural unit (一个/一片/一根), if it has one. */
  unit?: { name: string; grams: number };
  /** Grams in a typical single serving (一份/一碗). */
  portion: number;
  waitrose?: string;
  /** True for ready dishes / mixed meals (logging only, not recipe ingredients). */
  dish?: boolean;
};

type Row = [
  id: string, zh: string, en: string, aliases: string,
  kcal: number, p: number, c: number, f: number,
  tags: string, section: Section, portion: number,
  unit?: string, waitrose?: string,
];

// prettier-ignore
const ROWS: Row[] = [
  // ── Beef (their main meat) ───────────────────────────────────────────
  ["beef_short_ribs", "牛小排", "beef short ribs", "牛肋条,牛肋排,short rib,short ribs,牛小排骨", 290, 17, 0, 25, "beef,meat", "肉和鱼", 250, "", "Waitrose British Beef Short Ribs"],
  ["beef_short_ribs_braised", "炖牛小排（熟）", "braised short ribs", "红烧牛小排,炖牛肋条,braised short ribs", 330, 24, 0, 26, "beef,meat,cooked", "肉和鱼", 180],
  ["beef_mince_5", "牛肉末（5% 脂）", "beef mince 5%", "牛肉馅,牛绞肉,beef mince,lean mince,牛肉碎", 124, 21.5, 0, 4.5, "beef,meat", "肉和鱼", 125, "", "Essential British Beef Mince 5% Fat"],
  ["beef_mince_15", "牛肉末（15% 脂）", "beef mince 15%", "肥牛肉馅,15% mince", 217, 18.6, 0, 15.8, "beef,meat", "肉和鱼", 125, "", "Essential British Beef Mince 15% Fat"],
  ["beef_mince_cooked", "炒牛肉末（熟）", "cooked beef mince", "肉酱里的牛肉", 175, 26, 0, 7.8, "beef,meat,cooked", "肉和鱼", 100],
  ["beef_sirloin", "西冷牛排", "sirloin steak", "牛排,西冷,sirloin,steak", 165, 22, 0, 8.5, "beef,meat", "肉和鱼", 225, "块:225", "British Beef Sirloin Steak"],
  ["beef_steak_cooked", "牛排（熟）", "cooked steak", "煎牛排,牛扒,牛肉,beef", 205, 29, 0, 9.5, "beef,meat,cooked", "肉和鱼", 170],
  ["beef_rump_strips", "牛肉片（臀肉）", "beef rump strips", "牛柳,牛肉条,牛肉片,stir fry beef", 125, 22, 0, 4, "beef,meat", "肉和鱼", 150, "", "British Beef Rump Stir Fry Strips"],
  ["beef_braising", "炖牛肉块", "braising steak", "牛腩,牛肉块,stewing beef,炖牛肉", 138, 21, 0, 6, "beef,meat", "肉和鱼", 150, "", "British Beef Braising Steak"],
  ["beef_braised_cooked", "炖牛肉（熟）", "stewed beef", "红烧牛肉,土豆炖牛肉里的牛肉", 190, 29, 0, 8, "beef,meat,cooked", "肉和鱼", 150],
  ["beef_meatballs", "牛肉丸", "beef meatballs", "肉丸,meatballs", 220, 17, 5, 14.5, "beef,meat", "肉和鱼", 150, "个:30", "British Beef Meatballs"],
  // ── Poultry & eggs ───────────────────────────────────────────────────
  ["chicken_breast", "鸡胸肉", "chicken breast", "鸡胸,chicken breast,鸡肉", 106, 24, 0, 1.1, "chicken,meat", "肉和鱼", 150, "块:150", "Essential British Chicken Breast Fillets"],
  ["chicken_breast_cooked", "鸡胸肉（熟）", "cooked chicken breast", "烤鸡胸,煎鸡胸,水煮鸡胸,鸡肉,chicken", 160, 32, 0, 3.2, "chicken,meat,cooked", "肉和鱼", 120],
  ["chicken_thigh", "去骨鸡腿肉", "chicken thigh fillets", "鸡腿肉,鸡腿,chicken thigh,thighs", 145, 19, 0, 7.5, "chicken,meat", "肉和鱼", 160, "块:80", "British Chicken Thigh Fillets"],
  ["chicken_thigh_cooked", "鸡腿肉（熟）", "cooked chicken thigh", "烤鸡腿,炖鸡腿", 190, 25, 0, 10, "chicken,meat,cooked", "肉和鱼", 120],
  ["chicken_whole_roast", "烤鸡（带皮）", "roast chicken", "烤全鸡,roast chicken", 220, 24, 0, 13.5, "chicken,meat,cooked", "肉和鱼", 150],
  ["turkey_mince", "火鸡肉末", "turkey mince 2%", "火鸡肉馅,turkey mince", 105, 23, 0, 1.5, "turkey,meat", "肉和鱼", 125, "", "British Turkey Breast Mince 2% Fat"],
  ["egg", "鸡蛋", "egg", "蛋,鸡蛋,eggs,煎蛋,水煮蛋,蒸蛋", 131, 12.6, 0.3, 9, "egg", "冷藏", 100, "个:50", "British Free Range Eggs"],
  ["egg_white", "蛋清", "egg white", "蛋白", 50, 10.8, 0.7, 0.2, "egg", "冷藏", 100],
  // ── Fish & seafood ─────────────────────────────────────────────────
  ["salmon", "三文鱼", "salmon fillet", "三文鱼排,鲑鱼,salmon", 210, 20, 0, 14, "seafood,fish", "肉和鱼", 130, "块:120", "Scottish Salmon Fillets"],
  ["salmon_cooked", "三文鱼（熟）", "cooked salmon", "烤三文鱼,煎三文鱼", 220, 25, 0, 13, "seafood,fish,cooked", "肉和鱼", 120],
  ["prawns", "虾仁", "king prawns", "虾,大虾,prawns,shrimp", 70, 15, 0, 0.8, "seafood", "肉和鱼", 120],
  ["cod", "鳕鱼", "cod fillet", "鳕鱼排,cod", 80, 18, 0, 0.7, "seafood,fish", "肉和鱼", 140],
  ["tuna_tin", "金枪鱼罐头", "tuna in spring water", "金枪鱼,tuna", 105, 25, 0, 0.6, "seafood,fish", "调味和罐头", 110],
  // ── Pork / lamb ──────────────────────────────────────────────────────
  ["pork_loin", "猪里脊", "pork loin", "猪肉,里脊,pork", 157, 22, 0, 7.5, "pork,meat", "肉和鱼", 150],
  ["pork_mince", "猪肉末", "pork mince 5%", "猪肉馅,pork mince", 125, 21, 0, 4.5, "pork,meat", "肉和鱼", 125],
  ["pork_belly", "五花肉", "pork belly", "五花,红烧肉,pork belly", 518, 9.3, 0, 53, "pork,meat", "肉和鱼", 120],
  ["bacon", "培根", "back bacon", "bacon,煎培根", 215, 16.5, 0.5, 16.5, "pork,meat", "冷藏", 50, "片:25"],
  ["pancetta", "意式培根丁", "pancetta cubes", "pancetta,guanciale", 330, 15, 0.5, 30, "pork,meat", "冷藏", 70],
  ["lamb_mince", "羊肉末", "lamb mince", "羊肉,羊肉馅,lamb", 257, 19, 0, 20, "lamb,meat", "肉和鱼", 125],
  // ── Plant protein ────────────────────────────────────────────────────
  ["tofu_firm", "老豆腐", "firm tofu", "豆腐,tofu", 118, 12.5, 1, 7, "legume", "冷藏", 150, "块:280", "Cauldron Organic Original Tofu"],
  ["chickpeas", "鹰嘴豆（罐头沥干）", "chickpeas, drained", "鹰嘴豆,chickpeas", 120, 7, 14, 2.6, "legume", "调味和罐头", 120, "罐:240"],
  ["kidney_beans", "红芸豆（罐头沥干）", "red kidney beans, drained", "红腰豆,芸豆,kidney beans", 100, 7, 15, 0.5, "legume", "调味和罐头", 120, "罐:240"],
  ["cannellini", "白芸豆（罐头沥干）", "cannellini beans, drained", "白豆,cannellini", 95, 7, 13, 0.6, "legume", "调味和罐头", 120, "罐:240"],
  ["red_lentils", "红扁豆（干）", "red split lentils", "扁豆,小扁豆,lentils", 318, 24, 56, 1.3, "legume", "干货", 60],
  ["edamame", "毛豆", "edamame beans", "毛豆,edamame", 125, 11.5, 7, 5.5, "legume", "冷冻", 100],
  // ── Dairy ────────────────────────────────────────────────────────────
  ["greek_yogurt_0", "希腊酸奶（0% 脂）", "0% fat Greek yogurt", "希腊酸奶,酸奶,greek yogurt,yogurt", 54, 10, 3, 0, "dairy", "冷藏", 170, "", "Fage Total 0% Greek Yogurt"],
  ["greek_yogurt_full", "希腊酸奶（全脂）", "Greek-style yogurt", "全脂酸奶", 130, 5.5, 4.5, 10, "dairy", "冷藏", 150],
  ["skyr", "冰岛酸奶", "skyr", "skyr", 63, 11, 4, 0.2, "dairy", "冷藏", 150],
  ["milk_semi", "半脱脂牛奶", "semi-skimmed milk", "牛奶,milk,奶", 47, 3.6, 4.8, 1.7, "dairy", "冷藏", 250, "杯:250", "Essential British Semi-Skimmed Milk"],
  ["cheddar", "切达奶酪", "mature cheddar", "奶酪,芝士,cheddar,cheese", 416, 25, 0.1, 35, "dairy", "冷藏", 30],
  ["parmesan", "帕玛森奶酪", "Parmigiano Reggiano", "帕玛森,parmesan,帕马森", 400, 33, 0, 29, "dairy", "冷藏", 15],
  ["mozzarella", "马苏里拉", "mozzarella", "马苏里拉奶酪,mozzarella", 240, 18, 1.5, 18, "dairy", "冷藏", 60, "球:125"],
  ["mozzarella_light", "低脂马苏里拉", "light mozzarella", "light mozzarella", 165, 19, 1, 9.5, "dairy", "冷藏", 60, "球:125"],
  ["ricotta", "里科塔", "ricotta", "ricotta", 140, 9, 3.5, 10, "dairy", "冷藏", 60],
  ["cottage_cheese", "茅屋奶酪", "cottage cheese", "cottage cheese,农家奶酪", 98, 11, 3.5, 4.3, "dairy", "冷藏", 150],
  ["butter", "黄油", "butter", "黄油,butter", 744, 0.6, 0.6, 82, "dairy,fat", "冷藏", 10],
  ["single_cream", "淡奶油", "single cream", "奶油,cream", 193, 2.6, 4, 19, "dairy", "冷藏", 30],
  ["creme_fraiche_light", "低脂酸奶油", "half-fat crème fraîche", "creme fraiche", 165, 3, 5.5, 15, "dairy", "冷藏", 30],
  // ── Grains & starches ────────────────────────────────────────────────
  ["rice_raw", "大米（生）", "basmati rice, dry", "米,大米,basmati,jasmine rice", 355, 7.5, 78, 0.8, "grain", "干货", 75, "", "Waitrose Basmati Rice"],
  ["rice_cooked", "米饭", "cooked rice", "白米饭,米饭,饭,rice,白饭", 130, 2.7, 28.6, 0.3, "grain,cooked", "干货", 180, "碗:180"],
  ["brown_rice_cooked", "糙米饭", "cooked brown rice", "糙米,brown rice", 123, 2.7, 25.6, 1, "grain,cooked", "干货", 180, "碗:180"],
  ["arborio", "意大利烩饭米", "arborio risotto rice", "arborio,烩饭米,risotto rice", 350, 7, 78, 0.6, "grain", "干货", 75],
  ["pasta_dry", "意面（干）", "dried pasta", "意面,意大利面,pasta,spaghetti,penne,rigatoni,fusilli", 357, 12, 72, 1.5, "grain", "干货", 85, "", "Waitrose Durum Wheat Pasta"],
  ["pasta_cooked", "意面（熟）", "cooked pasta", "煮好的意面", 158, 5.8, 30.6, 0.9, "grain,cooked", "干货", 220],
  ["orzo", "米粒面", "orzo", "orzo", 355, 12, 72, 1.5, "grain", "干货", 75],
  ["gnocchi", "土豆团子", "potato gnocchi", "gnocchi,团子", 150, 3.5, 32, 0.5, "grain", "冷藏", 200],
  ["noodles_cooked", "面条", "cooked noodles", "面,面条,拉面,noodles,乌冬", 140, 4.5, 28, 1, "grain,cooked", "干货", 250, "碗:250"],
  ["oats", "燕麦", "porridge oats", "燕麦片,oats,porridge", 375, 11, 60, 8, "grain", "干货", 45, "", "Essential Scottish Porridge Oats"],
  ["bread_white", "白面包", "white bread", "面包,吐司,toast,bread", 240, 9, 46, 2, "grain", "面包", 80, "片:40"],
  ["bread_wholemeal", "全麦面包", "wholemeal bread", "全麦吐司,wholemeal", 233, 10, 39, 3, "grain", "面包", 80, "片:40"],
  ["sourdough", "酸种面包", "sourdough", "sourdough,欧包", 250, 9, 48, 1.5, "grain", "面包", 90, "片:50"],
  ["wrap", "卷饼皮", "tortilla wrap", "卷饼,墨西哥卷饼,wrap,tortilla", 310, 8.5, 52, 7, "grain", "面包", 62, "张:62"],
  ["potato", "土豆", "potatoes", "马铃薯,土豆,potato,Maris Piper", 77, 2, 17, 0.1, "veg,starch", "蔬菜水果", 200, "个:175", "Essential Maris Piper Potatoes"],
  ["potato_roast", "烤土豆", "roast potatoes", "烤土豆,roast potatoes", 150, 2.9, 26, 4.5, "veg,starch,cooked", "蔬菜水果", 180],
  ["chips_oven", "薯条", "oven chips", "薯条,chips,fries", 160, 2.7, 28, 4.5, "veg,starch", "冷冻", 150],
  ["sweet_potato", "红薯", "sweet potato", "地瓜,番薯,红薯,sweet potato", 86, 1.6, 20, 0.1, "veg,starch", "蔬菜水果", 200, "个:200"],
  ["couscous", "古斯米（干）", "couscous", "couscous,北非小米", 360, 13, 72, 1.5, "grain", "干货", 70],
  // ── Vegetables ───────────────────────────────────────────────────────
  ["tomato", "番茄", "tomatoes", "西红柿,番茄,tomato,小番茄,cherry tomatoes", 18, 0.9, 3.1, 0.2, "veg", "蔬菜水果", 150, "个:85", "Salad Tomatoes"],
  ["tomatoes_tin", "番茄罐头（切块）", "chopped tomatoes", "番茄罐头,chopped tomatoes", 22, 1.2, 3.5, 0.2, "veg", "调味和罐头", 200, "罐:400", "Essential Chopped Tomatoes"],
  ["passata", "番茄泥", "passata", "passata,番茄酱汁", 30, 1.3, 5, 0.2, "veg", "调味和罐头", 150, "瓶:500"],
  ["tomato_puree", "番茄膏", "tomato purée", "番茄膏,tomato puree", 76, 4.5, 13, 0.3, "veg", "调味和罐头", 20],
  ["onion", "洋葱", "onion", "洋葱,onion", 36, 1.2, 7.9, 0.2, "veg", "蔬菜水果", 80, "个:150"],
  ["red_onion", "红洋葱", "red onion", "紫洋葱,red onion", 37, 1.1, 8, 0.1, "veg", "蔬菜水果", 80, "个:150"],
  ["garlic", "大蒜", "garlic", "蒜,大蒜,garlic", 98, 7.9, 16, 0.6, "veg", "蔬菜水果", 6, "瓣:5"],
  ["ginger", "姜", "fresh ginger", "生姜,姜,ginger", 80, 1.8, 18, 0.8, "veg", "蔬菜水果", 10],
  ["spring_onion", "小葱", "spring onions", "葱,青葱,spring onion", 23, 1.8, 3, 0.5, "veg", "蔬菜水果", 20],
  ["carrot", "胡萝卜", "carrots", "红萝卜,胡萝卜,carrot", 34, 0.6, 7.9, 0.3, "veg", "蔬菜水果", 80, "根:80"],
  ["celery", "西芹", "celery", "芹菜,西芹,celery", 8, 0.5, 0.9, 0.2, "veg", "蔬菜水果", 40, "根:40"],
  ["broccoli", "西兰花", "broccoli", "西蓝花,花椰菜,broccoli", 32, 4.4, 1.8, 0.9, "veg", "蔬菜水果", 100, "颗:350"],
  ["tenderstem", "嫩茎西兰花", "Tenderstem broccoli", "tenderstem,芥蓝", 35, 3.5, 2.5, 0.6, "veg", "蔬菜水果", 100, "包:200", "Tenderstem Broccoli"],
  ["spinach", "菠菜", "spinach", "菠菜,spinach,baby spinach", 25, 2.8, 1.6, 0.8, "veg", "蔬菜水果", 80],
  ["red_pepper", "红甜椒", "red pepper", "甜椒,彩椒,青椒,pepper", 32, 1, 6.4, 0.4, "veg", "蔬菜水果", 120, "个:160"],
  ["courgette", "西葫芦", "courgette", "西葫芦,courgette,zucchini", 18, 1.8, 1.8, 0.4, "veg", "蔬菜水果", 150, "根:200"],
  ["mushroom", "蘑菇", "chestnut mushrooms", "口蘑,蘑菇,香菇,mushroom", 13, 1.8, 0.4, 0.5, "veg", "蔬菜水果", 100],
  ["green_beans", "四季豆", "green beans", "豆角,四季豆,green beans", 25, 1.9, 3.2, 0.5, "veg", "蔬菜水果", 100],
  ["peas", "豌豆", "garden peas", "青豆,豌豆,peas", 66, 6, 9.7, 1.5, "veg", "冷冻", 80],
  ["sweetcorn", "玉米粒", "sweetcorn", "玉米,sweetcorn,corn", 79, 2.7, 15, 1.2, "veg,starch", "调味和罐头", 80],
  ["cucumber", "黄瓜", "cucumber", "黄瓜,cucumber", 10, 0.7, 1.5, 0.1, "veg", "蔬菜水果", 100, "根:300"],
  ["lettuce", "生菜", "lettuce", "生菜,沙拉菜,lettuce,salad leaves", 14, 0.9, 1.7, 0.4, "veg", "蔬菜水果", 60],
  ["cabbage", "卷心菜", "white cabbage", "包菜,卷心菜,圆白菜,cabbage", 26, 1.4, 4.1, 0.2, "veg", "蔬菜水果", 100],
  ["pak_choi", "小白菜", "pak choi", "青菜,上海青,小白菜,pak choi,bok choy", 13, 1.5, 1.2, 0.2, "veg", "蔬菜水果", 120, "包:200"],
  ["aubergine", "茄子", "aubergine", "茄子,aubergine,eggplant", 15, 0.9, 2.2, 0.4, "veg", "蔬菜水果", 150, "个:250"],
  ["butternut", "南瓜", "butternut squash", "南瓜,butternut squash", 36, 1.1, 8.3, 0.1, "veg,starch", "蔬菜水果", 150],
  ["leek", "韭葱", "leek", "大葱,leek", 22, 1.6, 2.9, 0.5, "veg", "蔬菜水果", 80],
  ["kale", "羽衣甘蓝", "kale", "kale", 33, 3.4, 1.4, 1.6, "veg", "蔬菜水果", 80],
  ["shallot", "小洋葱", "shallots", "红葱头,shallot", 72, 2.5, 17, 0.1, "veg", "蔬菜水果", 60, "个:30"],
  ["mooli", "白萝卜", "mooli (daikon)", "萝卜,白萝卜,daikon,mooli", 18, 0.6, 4.1, 0.1, "veg", "蔬菜水果", 150],
  ["lime", "青柠", "lime", "青柠,lime", 30, 0.7, 10.5, 0.2, "fruit", "蔬菜水果", 30, "个:65"],
  ["avocado", "牛油果", "avocado", "鳄梨,牛油果,avocado", 190, 1.9, 1.9, 19.5, "veg,fat", "蔬菜水果", 70, "个:140"],
  ["mixed_salad", "混合沙拉", "mixed salad", "沙拉,蔬菜沙拉,salad", 20, 1.2, 2.5, 0.3, "veg", "蔬菜水果", 100],
  ["frozen_veg_mix", "冷冻混合蔬菜", "frozen mixed vegetables", "冷冻蔬菜,mixed veg", 50, 3, 7, 0.6, "veg", "冷冻", 100],
  // ── Fruit ────────────────────────────────────────────────────────────
  ["banana", "香蕉", "banana", "香蕉,banana", 95, 1.2, 20.9, 0.3, "fruit", "蔬菜水果", 120, "根:120", "Fairtrade Bananas"],
  ["apple", "苹果", "apple", "苹果,apple", 50, 0.4, 11.8, 0.1, "fruit", "蔬菜水果", 150, "个:150"],
  ["orange", "橙子", "orange", "橙,橙子,orange", 37, 1.1, 8.5, 0.1, "fruit", "蔬菜水果", 160, "个:160"],
  ["easy_peeler", "小橘子", "easy peelers", "橘子,砂糖橘,clementine,easy peeler", 39, 0.9, 8.7, 0.1, "fruit", "蔬菜水果", 70, "个:70"],
  ["strawberries", "草莓", "strawberries", "草莓,strawberry", 27, 0.6, 6, 0.1, "fruit", "蔬菜水果", 150],
  ["blueberries", "蓝莓", "blueberries", "蓝莓,blueberry", 57, 0.7, 14.5, 0.3, "fruit", "蔬菜水果", 125],
  ["raspberries", "树莓", "raspberries", "覆盆子,树莓,raspberry", 25, 1.4, 4.6, 0.3, "fruit", "蔬菜水果", 125],
  ["grapes", "葡萄", "grapes", "葡萄,grapes", 60, 0.4, 15.4, 0.1, "fruit", "蔬菜水果", 100],
  ["kiwi", "猕猴桃", "kiwi fruit", "奇异果,猕猴桃,kiwi", 50, 1.1, 10.6, 0.5, "fruit", "蔬菜水果", 75, "个:75"],
  ["pear", "梨", "pear", "梨,pear", 40, 0.3, 10, 0.1, "fruit", "蔬菜水果", 170, "个:170"],
  ["mango", "芒果", "mango", "芒果,mango", 60, 0.7, 14, 0.2, "fruit", "蔬菜水果", 150],
  ["melon", "哈密瓜", "melon", "甜瓜,哈密瓜,melon", 30, 0.6, 7, 0.1, "fruit", "蔬菜水果", 150],
  ["lemon", "柠檬", "unwaxed lemons", "柠檬,lemon", 20, 0.8, 3.2, 0.3, "fruit", "蔬菜水果", 30, "个:60", "Essential Unwaxed Lemons"],
  // ── Fats, sauces, store cupboard ─────────────────────────────────────
  ["olive_oil", "橄榄油", "olive oil", "橄榄油,olive oil", 900, 0, 0, 100, "fat", "调味和罐头", 10, "勺:10"],
  ["veg_oil", "食用油", "vegetable oil", "油,植物油,菜籽油,oil", 899, 0, 0, 100, "fat", "调味和罐头", 10, "勺:10"],
  ["soy_sauce", "生抽", "light soy sauce", "酱油,生抽,soy sauce", 55, 8, 5.5, 0, "sauce", "调味和罐头", 15, "勺:15"],
  ["dark_soy", "老抽", "dark soy sauce", "老抽", 100, 6, 18, 0, "sauce", "调味和罐头", 10],
  ["oyster_sauce", "蚝油", "oyster sauce", "蚝油", 110, 2, 24, 0.2, "sauce,seafood", "调味和罐头", 15],
  ["gochujang", "韩式辣酱", "gochujang", "辣酱,gochujang", 210, 4, 44, 1.5, "sauce", "调味和罐头", 20],
  ["hoisin", "海鲜酱（hoisin，不含海鲜）", "hoisin sauce", "hoisin,海鲜酱", 220, 3, 45, 3.5, "sauce", "调味和罐头", 20],
  ["doubanjiang", "豆瓣酱", "chilli bean paste", "豆瓣酱,doubanjiang", 180, 9, 18, 8, "sauce", "调味和罐头", 20],
  ["curry_roux", "日式咖喱块", "Japanese curry block", "咖喱块,curry roux,golden curry", 510, 6, 50, 33, "sauce", "调味和罐头", 25],
  ["fish_sauce", "鱼露", "fish sauce", "鱼露,fish sauce", 35, 5, 3.6, 0, "sauce,seafood", "调味和罐头", 10],
  ["worcestershire", "伍斯特酱（含凤尾鱼）", "Worcestershire sauce", "伍斯特酱,worcestershire,喼汁", 100, 1, 24, 0, "sauce,seafood", "调味和罐头", 10],
  ["kimchi", "韩式泡菜", "kimchi", "泡菜,kimchi", 30, 1.6, 4, 0.5, "veg,seafood", "冷藏", 80],
  ["polenta", "玉米糊粉", "polenta", "polenta,玉米粥", 360, 8, 78, 1.5, "grain", "干货", 60],
  ["honey", "蜂蜜", "honey", "蜂蜜,honey", 300, 0.4, 80, 0, "sweet", "调味和罐头", 15, "勺:15"],
  ["sugar", "糖", "sugar", "白糖,冰糖,红糖,sugar", 400, 0, 100, 0, "sweet", "调味和罐头", 10],
  ["red_wine", "红酒（做菜）", "red wine", "红酒,red wine", 70, 0.1, 2.6, 0, "alcohol", "调味和罐头", 150],
  ["beef_stock", "牛肉高汤", "beef stock", "高汤,stock,牛肉汤", 10, 1.5, 0.5, 0.2, "sauce", "调味和罐头", 250],
  ["chicken_stock", "鸡汤", "chicken stock", "鸡高汤,chicken stock", 8, 1.2, 0.5, 0.2, "sauce", "调味和罐头", 250],
  ["pesto", "青酱", "green pesto", "pesto,罗勒酱", 450, 5, 4, 45, "sauce,dairy", "调味和罐头", 30],
  ["balsamic", "黑醋", "balsamic vinegar", "意大利黑醋,balsamic", 90, 0.5, 17, 0, "sauce", "调味和罐头", 10],
  ["peanut_butter", "花生酱", "peanut butter", "花生酱,peanut butter", 600, 25, 13, 50, "nut,fat", "调味和罐头", 20, "勺:15"],
  ["almonds", "杏仁", "almonds", "杏仁,坚果,almonds,nuts", 600, 21, 7, 53, "nut,fat", "干货", 30],
  ["whey", "蛋白粉", "whey protein", "蛋白粉,whey,protein shake", 380, 75, 8, 6, "dairy,supplement", "干货", 30, "勺:30"],
  ["dark_chocolate", "黑巧克力", "dark chocolate", "巧克力,黑巧,chocolate", 550, 7, 45, 38, "sweet", "干货", 20],
  ["crisps", "薯片", "crisps", "薯片,crisps", 520, 6.5, 53, 31, "snack", "干货", 30, "包:25"],
  ["biscuits", "饼干", "biscuits", "饼干,biscuit,cookie", 480, 6, 66, 21, "sweet", "干货", 30, "块:12"],
  // ── Ready dishes for logging (as eaten) ──────────────────────────────
  ["dish_beef_rice", "牛肉饭", "beef rice bowl", "牛肉盖饭,牛丼,牛肉饭", 165, 8, 22, 5, "beef,dish", "干货", 400, "", undefined],
  ["dish_fried_rice", "炒饭", "fried rice", "蛋炒饭,炒饭,fried rice", 175, 5, 25, 6, "egg,dish", "干货", 350],
  ["dish_bolognese", "肉酱意面", "spaghetti bolognese", "肉酱面,bolognese,意面", 140, 8, 17, 4.5, "beef,dish", "干货", 400],
  ["dish_lasagne", "千层面", "beef lasagne", "lasagne,lasagna,千层面", 160, 8, 13, 8, "beef,dairy,dish", "干货", 350],
  ["dish_pizza", "披萨", "margherita pizza", "pizza,披萨,比萨", 250, 11, 30, 9, "dairy,dish", "面包", 300, "块:110"],
  ["dish_sandwich", "三明治", "chicken sandwich", "三明治,sandwich", 220, 11, 25, 8, "chicken,dish", "面包", 190, "个:190"],
  ["dish_soup", "汤", "vegetable soup", "汤,soup,蔬菜汤", 45, 1.5, 6.5, 1.5, "veg,dish", "冷藏", 300, "碗:300"],
  ["dish_curry_chicken", "咖喱鸡", "chicken curry", "咖喱,咖喱鸡,curry", 140, 12, 6, 7, "chicken,dish", "冷藏", 350],
  ["dish_stir_fry", "炒菜", "meat and veg stir fry", "小炒,炒肉,炒菜,家常菜,stir fry", 130, 10, 6, 7.5, "dish", "干货", 300],
  ["dish_tomato_egg", "番茄炒蛋", "tomato and egg stir fry", "西红柿炒鸡蛋,番茄炒蛋", 95, 5.5, 4, 6.5, "egg,veg,dish", "干货", 250],
  ["dish_braised_beef_potato", "土豆炖牛肉", "beef and potato stew", "番茄土豆炖牛肉,土豆炖牛肉,炖牛肉", 120, 9, 8, 5.5, "beef,dish", "干货", 400],
  ["dish_burger", "汉堡", "beef burger", "汉堡,burger", 250, 13, 24, 11, "beef,dish", "面包", 220, "个:220"],
  ["dish_sushi", "寿司", "sushi", "寿司,sushi", 150, 5.5, 28, 1.5, "seafood,dish", "冷藏", 200],
  ["dish_dumplings", "饺子", "dumplings", "饺子,水饺,dumplings,煎饺", 210, 9, 25, 8, "dish", "冷冻", 250, "个:25"],
  ["dish_porridge", "燕麦粥", "porridge with milk", "燕麦粥,porridge", 100, 4, 15, 2.5, "dairy,grain,dish", "干货", 250, "碗:250"],
  ["dish_croissant", "可颂", "croissant", "牛角包,可颂,croissant", 410, 8, 45, 21, "dairy,dish", "面包", 60, "个:60"],
  ["dish_cake", "蛋糕", "cake", "蛋糕,cake,甜点", 380, 5, 50, 18, "sweet,dish", "面包", 80, "块:80"],
  ["drink_latte", "拿铁", "latte", "拿铁,咖啡,latte,flat white", 45, 3, 4.5, 1.6, "dairy,drink", "冷藏", 300, "杯:300"],
  ["drink_juice", "果汁", "orange juice", "果汁,橙汁,juice", 45, 0.6, 10, 0, "drink", "冷藏", 250, "杯:250"],
  ["drink_beer", "啤酒", "beer", "啤酒,beer,lager", 43, 0.4, 3.5, 0, "alcohol,drink", "干货", 500, "瓶:330"],
  ["drink_wine", "葡萄酒", "wine", "红酒,白葡萄酒,wine", 83, 0.1, 2.6, 0, "alcohol,drink", "干货", 175, "杯:175"],
];

function parseUnit(u?: string): Food["unit"] {
  if (!u) return undefined;
  const [name, g] = u.split(":");
  return { name, grams: Number(g) };
}

export const FOODS: Food[] = ROWS.map(([id, zh, en, aliases, kcal, protein, carbs, fat, tags, section, portion, unit, waitrose]) => ({
  id, zh, en,
  aliases: aliases.split(",").map((s) => s.trim()).filter(Boolean),
  kcal, protein, carbs, fat,
  tags: tags.split(","),
  section, portion,
  unit: parseUnit(unit),
  waitrose,
  dish: tags.split(",").includes("dish") || tags.split(",").includes("drink") || undefined,
}));

export const FOOD_BY_ID: Record<string, Food> = Object.fromEntries(FOODS.map((f) => [f.id, f]));

/** Category fallbacks when an item cannot be matched — always shown as rough. */
export const GENERIC: Record<string, Omit<Food, "id" | "aliases" | "tags" | "section">> = {
  meat: { zh: "肉类", en: "meat", kcal: 200, protein: 25, carbs: 0, fat: 11, portion: 150 },
  veg: { zh: "蔬菜", en: "vegetables", kcal: 30, protein: 2, carbs: 5, fat: 0.4, portion: 120 },
  starch: { zh: "主食", en: "starch", kcal: 140, protein: 3.5, carbs: 29, fat: 1, portion: 200 },
  dish: { zh: "家常菜", en: "mixed dish", kcal: 140, protein: 8, carbs: 12, fat: 6.5, portion: 300 },
  sweet: { zh: "甜食", en: "sweets", kcal: 400, protein: 5, carbs: 55, fat: 18, portion: 60 },
  snack: { zh: "零食", en: "snack", kcal: 480, protein: 7, carbs: 55, fat: 25, portion: 40 },
  drink: { zh: "饮料", en: "drink", kcal: 40, protein: 0.5, carbs: 9, fat: 0.2, portion: 300 },
  fruit: { zh: "水果", en: "fruit", kcal: 50, protein: 0.7, carbs: 12, fat: 0.2, portion: 150 },
  dairy: { zh: "奶制品", en: "dairy", kcal: 80, protein: 6, carbs: 5, fat: 4, portion: 150 },
};

/** True if this food breaks one of the person's exclusions (seafood, pork, …). */
export function violates(food: Pick<Food, "tags">, excludes: string[]): boolean {
  return food.tags.some((t) => excludes.includes(t));
}
