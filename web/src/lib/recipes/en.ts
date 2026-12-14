/**
 * English text for every recipe in data.ts and daytime.ts, keyed by recipe id.
 * Quantities, foods and sources stay in data.ts; only the words are here.
 * The steps must have the same number of entries as the Chinese ones, in the same order.
 * Steps and tips are neutral: they say "the larger portion" / "the lighter portion", never a person.
 */
import { EQUIPMENT_ZH, RECIPE_BY_ID, SLOT_ZH, type Equipment, type Recipe, type Slot } from "./data";
import type { Lang } from "../i18n";

export type RecipeEn = {
  name: string;
  meta: string;
  steps: string[];
  tip?: string;
  /** Same order as `pantry` in data.ts. */
  pantry: string[];
  /** Only when the Chinese source label has words to translate (e.g. "我们自己的做法"). */
  sourceLabel?: string;
};

export const RECIPE_EN: Record<string, RecipeEn> = {
  // ── Dinners (data.ts) ──
  "tomato-potato-short-ribs": {
    name: "Tomato and potato braised short ribs",
    meta: "Pressure cooker, 45 min, all in one pot",
    steps: [
      "Cut the short ribs into pieces and brown both sides on the pressure cooker's sauté setting",
      "Add the onion and half the tomatoes and cook until soft, then add the tomato puree and soy sauce",
      "Add the potatoes, the rest of the tomatoes and a bowl of water, then pressure cook for 35 min",
      "Let the pressure release naturally, open the lid, reduce the sauce a little and skim the fat off the top (serve the lighter portion first)",
    ],
    tip: "Chill the sauce and scrape off the set fat; the lighter portion comes out cleaner.",
    pantry: ["Salt", "Black pepper", "Bay leaves"],
    sourceLabel: "Our own method",
  },
  "red-wine-short-ribs": {
    name: "Red wine braised short ribs",
    meta: "Oven, 3 hours; start it at the weekend for 3 meals",
    steps: [
      "Season the short ribs, brown them on every side, then lift them out",
      "In the same pot, cook the onion, carrot, celery and garlic, then add the tomato puree",
      "Pour in the red wine and stock and put the ribs back so they sit in the liquid",
      "Cover and bake at 160°C for about 3 hours, until the meat falls apart when poked",
      "Lift out the meat, reduce the sauce and pour it over; serve the larger portion with mashed potato and the lighter portion with extra veg",
    ],
    tip: "Even better the next day. Slow cooker on low for 8 hours or pressure cooker for 1 hour also works.",
    pantry: ["Thyme", "Bay leaves", "Salt", "Black pepper"],
  },
  "short-rib-ragu": {
    name: "Short rib ragu with pappardelle",
    meta: "A Waitrose recipe; make a big batch to freeze",
    steps: [
      "Dust the short ribs with a little flour and brown them",
      "Add the veg, red wine and tinned tomatoes and simmer gently for about 3 hours",
      "Pull the meat off the bone, shred it, return it to the sauce and reduce",
      "Cook the pappardelle, toss with the sauce and finish with parmesan",
    ],
    tip: "Make the original 8-serving batch and freeze it in portions; it covers several meals over a month.",
    pantry: ["Rosemary", "Bay leaves", "A spoonful of flour"],
  },
  "sticky-soy-short-ribs": {
    name: "Sticky soy braised short ribs",
    meta: "The Waitrose original, with rice and pak choi",
    steps: [
      "Brown the short ribs",
      "Cook the shallots, garlic and ginger, then pour in both soy sauces and the stock",
      "Cover and simmer gently for 2–3 hours, then uncover and reduce for 40 min",
      "Squeeze over the lime; blanch the pak choi and serve with rice",
    ],
    tip: "Pressure cooker 50–60 min, or slow cooker on low for 6–8 hours.",
    pantry: ["Star anise"],
  },
  "instant-pot-short-rib-ragu": {
    name: "Pressure cooker short rib ragu",
    meta: "Pressure cooker, 55 min, the quickest short ribs",
    steps: [
      "Brown the short ribs on the sauté setting",
      "Cook the onion and garlic, then add the red wine and scrape up the bottom of the pot",
      "Add the passata and a little water, pressure cook for 35 min and let the pressure release naturally",
      "Pull the meat off the bones, reduce the sauce and skim the fat; toss with pasta and spinach",
    ],
    tip: "Check the label on ready-made tomato sauce: some contain anchovies, so watch out if avoiding seafood.",
    pantry: ["Chilli flakes"],
  },
  "galbi-jjim": {
    name: "Korean braised short ribs (galbi jjim)",
    meta: "One pot, 70 min; the mooli and mushrooms soak up the sauce",
    steps: [
      "Soak the short ribs in water for 30 min to draw out the blood, then blanch for 10 min",
      "Blitz the pear, garlic and ginger, then mix with the soy sauce and sugar to make the sauce",
      "Simmer the short ribs with the sauce and some water for 25 min",
      "Add the mooli, mushrooms and carrot and cook 20 min more, then uncover, reduce and drizzle with sesame oil",
    ],
    tip: "Ask the Waitrose meat counter to cut the short ribs into 5 cm pieces.",
    pantry: ["Sesame oil", "Sesame seeds"],
  },
  "short-rib-mooli-soup": {
    name: "Clear short rib and mooli soup",
    meta: "The most fat-loss-friendly way to cook short ribs",
    steps: [
      "Put the short ribs in cold water, bring to the boil to blanch, then rinse",
      "Add sliced ginger and water and simmer gently for 1.5 hours",
      "Add chunks of mooli and simmer 30 min more, then scatter with spring onion",
      "Let the soup cool, scrape the fat off the top, then reheat",
    ],
    pantry: ["Salt", "White pepper"],
    sourceLabel: "Xiaohongshu (Q&A roundup page, summary only)",
  },
  "rice-cooker-short-rib-rice": {
    name: "Rice cooker short rib rice",
    meta: "One press of a button; rice and meat cook together",
    steps: [
      "Take the short ribs off the bone, cut into small pieces and marinate in soy sauce for 15 min (brown them first if there is time)",
      "Rinse the rice, put it in the rice cooker and use a little less water than usual",
      "Lay the beef, carrot and mushrooms on top and press cook",
      "When it switches to keep-warm, add the peas, leave for 10 more min and stir through",
    ],
    tip: "Rice and meat are mixed, so portions can only be split by how much goes on each plate; give the lighter portion an extra plate of veg.",
    pantry: [],
    sourceLabel: "Adapted from rice cooker recipes on Xiaohongshu and Xiachufang",
  },
  "marcella-bolognese": {
    name: "Marcella Hazan's beef bolognese",
    meta: "The original uses only beef; good for a weekend batch",
    steps: [
      "Cook the onion, carrot and celery in butter and oil",
      "Add the beef mince and break it up, then pour in the milk and simmer until it is absorbed",
      "Add the tomatoes and simmer on the lowest heat for 3 hours or more",
      "Toss with pasta and finish with parmesan",
    ],
    pantry: ["Nutmeg", "White wine (optional)"],
    sourceLabel: "Marcella Hazan (reprinted in the Seattle Times)",
  },
  "cacciatore-orzo": {
    name: "Chicken cacciatore with orzo",
    meta: "One tray in the oven, 50 min",
    steps: [
      "Brown the chicken thighs in a deep roasting dish",
      "Add the onion, pepper, mushrooms and garlic and cook briefly",
      "Pour in the tomatoes, stock and orzo and stir",
      "Bake at 200°C for 25–30 min, until the orzo has soaked up the liquid",
    ],
    pantry: ["Dried oregano", "Rosemary"],
    sourceLabel: "BBC Good Food (Middle East edition)",
  },
  peposo: {
    name: "Tuscan peppered beef in red wine (peposo)",
    meta: "7 ingredients, just put them in the slow cooker",
    steps: [
      "Put the beef chunks, garlic, black pepper and red wine in the slow cooker; no browning needed",
      "Cook on low for 6 hours, until the meat pulls apart",
      "Boil the potatoes and green beans; the larger portion takes more potato",
    ],
    tip: "Put it on in the morning and it is ready for dinner.",
    pantry: ["A tablespoon of whole black peppercorns", "Salt"],
  },
  "one-pan-lasagne": {
    name: "One-pan beef lasagne",
    meta: "Lean beef mince with lentils; the pick when you want lasagne but lighter",
    steps: [
      "Cook the onion and beef mince in a wide pan",
      "Add the passata, lentils and a cup of water and bring to the boil",
      "Break the lasagne sheets into the sauce, cover and cook for 15 min",
      "Add the spinach, dot with ricotta and mozzarella, cover and leave until melted",
    ],
    pantry: ["Basil", "Dried oregano"],
  },
  "meatball-cannellini": {
    name: "Beef meatball and cannellini bean one-pot",
    meta: "30 min, with a slice of sourdough",
    steps: [
      "Brown the meatballs",
      "Add the garlic, tomatoes and beans and simmer for 15 min",
      "Stir in the spinach at the end and serve with bread",
    ],
    tip: "When buying meatballs, check they are pure beef.",
    pantry: ["Chilli flakes"],
  },
  "oven-risotto": {
    name: "Oven-baked chicken and mushroom risotto",
    meta: "No constant stirring, 30 min in the oven",
    steps: [
      "Cook the chicken thighs, onion and mushrooms briefly in an ovenproof pot",
      "Add the rice, stir to coat, then pour in the hot stock",
      "Cover and bake at 180°C for 25 min",
      "Stir in the parmesan and butter",
    ],
    pantry: ["Thyme"],
    sourceLabel: "Waitrose (the original uses bacon; this uses chicken thighs)",
  },
  "rice-cooker-chicken-rice": {
    name: "Rice cooker chicken rice",
    meta: "Rice and chicken with one press of a button",
    steps: [
      "Rinse the rice, add water, then add sliced ginger and garlic",
      "Rub the chicken thighs with salt, lay them on the rice and press cook",
      "When it switches to keep-warm, leave for 10 min",
      "Blanch the pak choi and dress with soy sauce and spring onion",
    ],
    tip: "With meat and veg added, use a little less water than usual.",
    pantry: ["Sesame oil"],
  },
  "one-pot-chinese-chicken-rice": {
    name: "One-pot Chinese chicken and rice",
    meta: "One pot, 35 min, with broccoli",
    steps: [
      "Marinate the chicken thighs briefly in soy sauce and hoisin, then brown them",
      "Add the rice and water (or chicken stock), cover and cook on low for 15 min",
      "Add the broccoli and leave covered for 5 more min",
    ],
    pantry: ["Sesame oil"],
    sourceLabel: "RecipeTin Eats (oyster sauce swapped for hoisin)",
  },
  "rice-cooker-beef-curry": {
    name: "Rice cooker beef curry",
    meta: "Beef, potatoes and curry roux in one pot",
    steps: [
      "Blanch the beef chunks",
      "Put the beef, potatoes, carrot and onion in the rice cooker and cover with water",
      "Cook on the soup or stew setting for 1 hour",
      "Switch off, add the curry roux, stir until melted and leave for 10 more min",
    ],
    pantry: [],
    sourceLabel: "Xiaohongshu (summary only)",
  },
  "tomato-beef-brisket": {
    name: "Tomato braised beef",
    meta: "Pressure cooker, 40 min; use shin for a leaner version when cutting",
    steps: [
      "Blanch the beef",
      "Cook the tomatoes until they release their juice, then add the tomato puree",
      "Add the beef, onion, potatoes and water and pressure cook for 30 min",
      "Open the lid and reduce the sauce",
    ],
    pantry: ["Star anise", "A small piece of rock sugar"],
    sourceLabel: "Xiaohongshu (Q&A roundup page, summary only)",
  },
  "slow-cooker-stroganoff": {
    name: "Slow cooker beef stroganoff",
    meta: "Put it on in the morning, eat with rice at night",
    steps: [
      "Put the beef, mushrooms, onion and stock in the slow cooker",
      "Cook on low for 7 hours",
      "Switch off and stir in the half-fat crème fraîche",
      "Serve with rice",
    ],
    tip: "For fat loss, swap the crème fraîche for Greek yoghurt, stirred in after switching off so it does not split.",
    pantry: ["Smoked paprika", "Dijon mustard"],
  },
  "shawarma-sheet-pan": {
    name: "Sheet pan chicken shawarma",
    meta: "Chop, toss, into the oven, no fuss in between",
    steps: [
      "Cut the chicken into pieces and toss with the spices, oil and lemon juice",
      "Spread on a tray with the onion, pepper, courgette and chickpeas",
      "Roast at 220°C for 25 min",
      "Mix the yoghurt with garlic for a sauce; serve the larger portion with wraps and the lighter portion with salad",
    ],
    pantry: ["Cumin", "Paprika", "Turmeric", "Cinnamon"],
  },
  "bulgogi-bowl": {
    name: "Korean beef mince rice bowl",
    meta: "20 min; the lighter portion becomes a lettuce bowl",
    steps: [
      "Mix the soy sauce, sugar, garlic and ginger into a sauce",
      "Fry the beef mince, breaking it up, until browned and crisp, then add the sauce and cook until dry",
      "Cut the cucumber and carrot into thin strips",
      "Serve the larger portion over rice and wrap the lighter portion in lettuce",
    ],
    pantry: ["Sesame oil", "Sesame seeds"],
  },
  "beef-mapo-tofu": {
    name: "Beef mapo tofu",
    meta: "20 min; double the beef for plenty of protein",
    steps: [
      "Fry the beef mince, breaking it up",
      "Add the doubanjiang, garlic and ginger and fry until the oil turns red",
      "Add the stock and tofu cubes and simmer for 5 min",
      "Thicken with cornflour, then sprinkle with Sichuan pepper and spring onion",
    ],
    pantry: ["Sichuan peppercorns", "Cornflour"],
  },
  "chicken-broccoli": {
    name: "Chicken breast and broccoli stir-fry",
    meta: "15 min, the easiest high protein",
    steps: [
      "Slice the chicken breast and mix with soy sauce and a little cornflour",
      "Blanch the broccoli for 1 min",
      "Stir-fry the chicken until white, then add the garlic and broccoli and toss",
    ],
    pantry: ["Cornflour", "Black pepper"],
    sourceLabel: "SMZDM",
  },
  "steak-roast-veg": {
    name: "Steak with roast vegetables",
    meta: "All from one tray; the larger portion gets an extra piece of steak",
    steps: [
      "Cut the potatoes into chunks and roast them first for 15 min",
      "Add the courgette, pepper and onion and roast 15 min more",
      "Fry the steak 2–3 min per side, rest for 5 min and slice",
    ],
    pantry: ["Rosemary", "Salt", "Black pepper"],
    sourceLabel: "Xiaohongshu (summary only)",
  },
  "pot-roast-beef": {
    name: "Pot roast beef with root vegetables",
    meta: "One pot; slice it cold for lunch",
    steps: [
      "Brown the whole joint of beef",
      "Add the veg and stock, cover and cook in the oven at 160°C for 2.5 hours",
      "Slice, and reduce the juices",
    ],
    pantry: ["Thyme", "Bay leaves"],
  },
  "egg-roll-bowl": {
    name: "Turkey mince and cabbage bowl",
    meta: "20 min, one pan, high protein and low carb",
    steps: [
      "Fry the turkey mince, breaking it up",
      "Add the garlic and ginger, then the shredded cabbage and carrot",
      "Season with soy sauce and cook until the veg is soft",
      "Serve the larger portion with rice; the lighter portion as it is",
    ],
    pantry: ["Sesame oil", "Rice vinegar"],
    sourceLabel: "Eating Bird Food (the original often uses pork; this uses turkey)",
  },
  "black-pepper-beef-broccoli": {
    name: "Black pepper beef with broccoli",
    meta: "20 min, the quickest",
    steps: [
      "Mix the beef slices with soy sauce, black pepper and a little cornflour",
      "Blanch the broccoli",
      "Stir-fry the beef over high heat until it changes colour, then lift out",
      "Fry the onion, then return the beef and broccoli and toss together",
    ],
    pantry: ["Cracked black pepper", "Cornflour"],
    sourceLabel: "Our own method",
  },
  "lemon-chicken-potatoes": {
    name: "Lemon roast chicken thighs with potatoes",
    meta: "45 min; once it is in the oven, leave it",
    steps: [
      "Cut the potatoes into chunks and toss with the chicken thighs, garlic, lemon slices, oil and oregano",
      "Spread on a tray and roast at 200°C for 40 min",
      "Add the green beans for the last 10 min",
    ],
    pantry: ["Oregano", "Salt"],
    sourceLabel: "Our own method",
  },
  "chicken-cannellini-tray": {
    name: "One-tray chicken with herby cannellini beans",
    meta: "A Waitrose traybake, high in fibre",
    steps: [
      "Spread the chicken thighs and tomatoes on a tray and roast at 200°C for 25 min",
      "Add the beans and spinach and roast 10 min more",
      "Scatter with herbs; serve the larger portion with rice",
    ],
    pantry: ["Parsley", "Lemon zest"],
  },
  // ── Breakfasts (daytime.ts) ──
  "overnight-oats": {
    name: "Overnight oats with yoghurt",
    meta: "5 min the night before, grab and go in the morning",
    steps: [
      "Mix the oats, milk and yoghurt in two jars",
      "Cover and leave in the fridge overnight",
      "In the morning, top with blueberries and a drizzle of honey",
    ],
    tip: "Make 3 jars at once and breakfast is sorted for three days.",
    pantry: ["Ground cinnamon"],
    sourceLabel: "Our own method",
  },
  "eggs-on-toast": {
    name: "Scrambled eggs on wholemeal toast",
    meta: "Frying pan, 8 min",
    steps: [
      "Put the toast on",
      "Melt the butter over low heat, pour in the beaten eggs and push them gently until just half set, then take off the heat",
      "Slice the tomatoes and put the eggs on the toast",
    ],
    pantry: ["Salt", "Black pepper"],
    sourceLabel: "Our own method",
  },
  "skyr-berry-bowl": {
    name: "Skyr and berry bowl",
    meta: "No cooking, 3 min",
    steps: [
      "Divide the skyr between two bowls",
      "Top with raspberries, oats and almonds",
    ],
    tip: "Give the larger portion more oats and add a banana.",
    pantry: [],
    sourceLabel: "Our own method",
  },
  "spinach-mushroom-omelette": {
    name: "Spinach and mushroom omelette",
    meta: "Frying pan, 10 min, with sourdough",
    steps: [
      "Fry the mushrooms until soft, then add the spinach and cook until wilted",
      "Pour in the beaten eggs and egg whites and cook over low heat until the bottom sets",
      "Sprinkle with cheese, fold in half and slide out; toast the bread",
    ],
    pantry: ["Salt", "Black pepper", "Oil"],
    sourceLabel: "Our own method",
  },
  "banana-protein-porridge": {
    name: "Banana protein porridge",
    meta: "Small pan, 6 min, keeps you full for ages",
    steps: [
      "Simmer the oats and milk over low heat for 4 min, stirring",
      "Take off the heat and stir in the protein powder (it goes lumpy if added while cooking)",
      "Top with sliced banana",
    ],
    pantry: ["Ground cinnamon"],
    sourceLabel: "Our own method",
  },
  "avocado-egg-toast": {
    name: "Avocado and egg toast",
    meta: "8 min, for a slow weekend breakfast",
    steps: [
      "Boil the eggs for 7 min once the water is boiling, then cool under cold water",
      "Toast the bread, mash the avocado and spread it on",
      "Add the tomatoes and halved eggs, then sprinkle with salt and chilli flakes",
    ],
    pantry: ["Salt", "Chilli flakes", "Lemon juice"],
    sourceLabel: "Our own method",
  },
  "breakfast-burrito": {
    name: "Breakfast burrito",
    meta: "Frying pan, 10 min, easy to eat on the go",
    steps: [
      "Fry the pepper until soft, then add the beans and spinach",
      "Pour in the beaten eggs and scramble until cooked",
      "Spoon onto the wraps, sprinkle with cheese and roll up",
    ],
    pantry: ["Salt", "Smoked paprika"],
    sourceLabel: "Our own method",
  },
  "cottage-cheese-toast": {
    name: "Cottage cheese and tomato toast",
    meta: "No cooking, 5 min, high protein",
    steps: [
      "Toast the bread and spread with cottage cheese",
      "Top with tomato and cucumber slices, drizzle with a little olive oil and grind over black pepper",
    ],
    pantry: ["Salt", "Black pepper"],
    sourceLabel: "Our own method",
  },
  "pb-banana-toast": {
    name: "Peanut butter and banana toast with milk",
    meta: "3 min, works even if you wake up late",
    steps: [
      "Toast the bread and spread with peanut butter",
      "Top with sliced banana",
      "Serve with a glass of milk",
    ],
    pantry: [],
    sourceLabel: "Our own method",
  },
  "tomato-egg-noodles": {
    name: "Tomato and egg noodles",
    meta: "One pot, 12 min, a winter breakfast",
    steps: [
      "Scramble the eggs until just set and lift out",
      "Cook the tomatoes until they release their juice, add water and bring to the boil",
      "Add the noodles and cook through, return the eggs and scatter with spring onion",
    ],
    pantry: ["Salt", "A pinch of sugar"],
    sourceLabel: "Our own method",
  },
  // ── Lunches (daytime.ts) ──
  "teriyaki-chicken-rice": {
    name: "Teriyaki chicken rice",
    meta: "Frying pan, 20 min, fine to eat cold from a lunchbox",
    steps: [
      "Fry the chicken thighs skin side down until golden, then turn and cook through",
      "Add the soy sauce, honey and chopped garlic and reduce until thick and glossy on the chicken",
      "Blanch the broccoli for 3 min and pack it with the rice",
    ],
    pantry: ["Sesame seeds"],
    sourceLabel: "Our own method",
  },
  "beef-burrito-bowl": {
    name: "Beef mince burrito bowl",
    meta: "Frying pan, 15 min",
    steps: [
      "Fry the beef mince, breaking it up, then add the cumin and smoked paprika",
      "Add the pepper, sweetcorn and beans and heat through",
      "Put the rice in the bowl and top with the beef and lettuce",
    ],
    pantry: ["Ground cumin", "Smoked paprika", "Salt"],
    sourceLabel: "Our own method",
  },
  "chicken-pesto-pasta": {
    name: "Chicken pesto pasta",
    meta: "One pot, 15 min, good cold too",
    steps: [
      "Cook the pasta",
      "Cut the chicken breast into pieces and fry until cooked",
      "Toss everything with the pesto, tomatoes and spinach",
    ],
    pantry: ["Salt", "Black pepper"],
    sourceLabel: "Our own method",
  },
  "beef-egg-fried-rice": {
    name: "Beef and egg fried rice",
    meta: "Wok, 12 min, best with leftover rice",
    steps: [
      "Stir-fry the beef strips over high heat until cooked, then lift out",
      "Scramble the eggs, then add the rice and stir-fry until loose",
      "Add the peas, beef and soy sauce, then scatter with spring onion",
    ],
    pantry: ["Salt", "White pepper"],
    sourceLabel: "Our own method",
  },
  "chicken-chickpea-couscous": {
    name: "Chicken and chickpea couscous",
    meta: "10 min, a fresh packed lunch",
    steps: [
      "Pour hot water over the couscous, cover for 5 min, then fluff with a fork",
      "Sprinkle the chicken breast with cumin, fry until cooked and cut into pieces",
      "Mix everything together, squeeze over lemon juice and drizzle with olive oil",
    ],
    pantry: ["Salt", "Ground cumin", "Parsley"],
    sourceLabel: "Our own method",
  },
  "turkey-wrap": {
    name: "Turkey mince wrap",
    meta: "Frying pan, 12 min",
    steps: [
      "Fry the turkey mince with the seasoning until cooked",
      "Slice the pepper into strips and fry briefly",
      "Lay lettuce, meat and pepper on the wraps, add a spoonful of yoghurt and roll up",
    ],
    pantry: ["Salt", "Chilli powder", "Garlic powder"],
    sourceLabel: "Our own method",
  },
  "hoisin-beef-noodles": {
    name: "Hoisin beef noodles",
    meta: "Wok, 15 min (no seafood in the sauce)",
    steps: [
      "Stir-fry the beef over high heat until it changes colour, then lift out",
      "Stir-fry the pepper and pak choi",
      "Add the noodles, beef and both sauces and toss together",
    ],
    pantry: ["Garlic", "Ginger"],
    sourceLabel: "Our own method",
  },
  "chicken-sweet-potato-tray": {
    name: "Chicken and sweet potato traybake",
    meta: "Oven, 30 min, one tray lasts two days",
    steps: [
      "Cut the sweet potato into chunks and toss with the onion, oil and seasoning",
      "Roast at 200°C for 15 min",
      "Add the chicken breast and broccoli and roast 15 min more",
    ],
    pantry: ["Salt", "Smoked paprika", "Black pepper"],
    sourceLabel: "Our own method",
  },
  "red-lentil-soup": {
    name: "Red lentil and tomato soup with bread",
    meta: "One pot, 25 min; take a flask of it on winter days",
    steps: [
      "Cook the onion and carrot until soft",
      "Add the lentils, tomatoes and chicken stock and simmer for 20 min",
      "Blend until smooth and add a spoonful of yoghurt; serve with bread",
    ],
    pantry: ["Ground cumin", "Salt"],
    sourceLabel: "Our own method",
  },
  "tomato-egg-rice": {
    name: "Tomato and egg stir-fry over rice",
    meta: "Wok, 10 min, simple home cooking",
    steps: [
      "Scramble the eggs until just set and lift out",
      "Cook the tomatoes until they release their juice, then add salt and a little sugar",
      "Return the eggs and spoon over the rice",
    ],
    pantry: ["Salt", "A pinch of sugar"],
    sourceLabel: "Our own method",
  },
};

export const EQUIPMENT_EN: Record<Equipment, string> = {
  pot: "One pot", rice_cooker: "Rice cooker", oven: "Oven", pan: "Frying pan", slow_cooker: "Slow cooker", pressure_cooker: "Pressure cooker", none: "No cooking",
};

export const SLOT_EN: Record<Slot, string> = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner" };

export type RecipeText = { name: string; meta: string; steps: string[]; tip: string | null; pantry: string[]; sourceLabel: string };

/** A recipe's words in one language. Falls back to Chinese only if the English entry is missing (a test forbids that). */
export function recipeText(r: Recipe, lang: Lang): RecipeText {
  const en = lang === "en" ? RECIPE_EN[r.id] : undefined;
  if (!en) return { name: r.name, meta: r.meta, steps: r.steps, tip: r.tip ?? null, pantry: r.pantry, sourceLabel: r.source.label };
  return { name: en.name, meta: en.meta, steps: en.steps, tip: en.tip ?? null, pantry: en.pantry, sourceLabel: en.sourceLabel ?? r.source.label };
}

export function recipeName(id: string, lang: Lang): string | null {
  const r = RECIPE_BY_ID[id];
  return r ? recipeText(r, lang).name : null;
}

export const equipmentLabel = (e: Equipment, lang: Lang) => (lang === "en" ? EQUIPMENT_EN[e] : EQUIPMENT_ZH[e]);
export const slotLabel = (s: Slot, lang: Lang) => (lang === "en" ? SLOT_EN[s] : SLOT_ZH[s]);
