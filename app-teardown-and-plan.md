# 健身饮食 App 拆解 + 两个人的 App 方案

> 日期：2026-12-05
> 方法：功能级拆解（functional teardown）。资料来自各家公开的官方文档、帮助中心、博客、论文和 App Store 描述，**没有反编译 App**：那样违反各家服务条款，而且看懂核心机制也用不着。
> 核心算法细节各家都没完全公开，文中标 **[推断]** 的是根据公开信息和行业常规做法推出来的。

---

## 0. 每个功能参考谁

| 我们要的功能 | 最佳参考 App | 它最值得学的地方 |
|---|---|---|
| 热量和宏量目标（增肌、减脂） | **MacroFactor** | 用"体重趋势 + 实际摄入"反推真实消耗（TDEE），每周自动调整目标 |
| 拍照记录 | **MacroFactor AI**（结构），**SnapCalorie**（份量） | 识别结果先对到食物库再给数字（不让 LLM 直接报热量）；拍照 + 文字补充；参照物估份量 |
| 中餐食物库 | **薄荷健康** | 100 万条以上、以中国食物为主的营养数据 |
| 食谱推荐 | **Eat This Much** | 按每日宏量目标反推食谱和精确份量，再生成购物清单 |
| 力量训练记录 | **Hevy** | 每组旁边显示"上次做了多少"，记录飞快 |
| 渐进超负荷 | **Alpha Progression** | 双重渐进（double progression）+ RIR，每组推荐重量和次数 |
| 恢复和准备度 | **WHOOP / Bevel** | HRV、静息心率、睡眠 → 恢复分 → 决定今天练多狠 |

---

## 1. MacroFactor：自适应热量算法（整个 App 的核心）

### 它怎么做的（官方公开的部分）
- **两个输入**：你记录的摄入，加上**趋势体重**（不是每天的秤上读数）。
- **趋势体重**：把真实变化（信号）和每天的水分波动（噪声）分开；漏称的日子用插补法补上。
- **核心等式**：消耗 = 摄入 − 体重变化对应的能量。官方的例子：每天吃 3000 kcal，体重变化折合每天盈余 200 kcal，那么消耗 ≈ 2800 kcal。
- **冷启动**：刚开始用公式（类似 Mifflin-St Jeor × 活动系数）估一个 TDEE，记录 14–30 天后，估计值逐渐被真实数据接管。
- **"不评判依从性"（adherence-neutral）**：只看你**实际**吃了多少、体重**实际**怎么变。哪怕你没按计划吃，算出来的消耗也是对的。
- **每周调整目标**：目标速率按"每周体重的百分比"设定，比如增肌 +0.25%/周。掉得比设定快，就自动加热量。
- **宏量分配顺序**：先定**蛋白质**（随体重和目标缩放），再保证**脂肪下限**，剩下的给碳水；还有**热量下限**，防止进入节食模式。
- V3 算法：识别真实趋势比 V2 快 1–5 天，受水重波动的影响更小（具体数学是专有的，没公开）。

### 我们怎么复刻 [推断：可以直接用的版本]
```
# 1) 趋势体重：指数加权移动平均（Hacker's Diet 做法）
trend[t] = trend[t-1] + α × (weight[t] − trend[t-1])      # α ≈ 0.1
漏称的那天：weight[t] 用线性插值补

# 2) 观测到的 TDEE（滚动窗口 N = 14~21 天）
TDEE_obs = mean(intake[窗口]) − (trend[end] − trend[start]) × 7700 / N   # 7700 kcal ≈ 1kg 体重

# 3) 和先验融合（冷启动时先验占主导，数据越多越信观测值）
w = min(1, 记录天数 / 21) × 记录完整度
TDEE = w × TDEE_obs + (1 − w) × TDEE_prev
TDEE 每周最多变动 ±150 kcal（防抖）

# 4) 每周的目标
目标日差额 = 目标速率(%/周) × 体重 × 7700 / 7
目标热量 = TDEE + 目标日差额           # 增肌为正，减脂为负
```
细节：增肌时长的组织里瘦体重比例高，每 kg 的能量密度低于 7700。可以给增肌一方用 ~5500–6500 的系数修正 [推断]。

### 两个人的具体参数（起点，App 里可调）
| | 增肌的人 | 减脂的人 |
|---|---|---|
| 目标速率 | +0.25 ~ +0.5% 体重/周 | −0.5 ~ −1% 体重/周 |
| 蛋白质 | 1.6–2.2 g/kg | 1.6–2.2 g/kg（减脂时取高值，保肌肉） |
| 脂肪下限 | ≥ 0.6 g/kg | ≥ 0.6 g/kg |
| 热量下限 | — | 不低于估算的 BMR |
| 碳水 | 剩余热量全给碳水 | 剩余热量全给碳水 |

---

## 2. 拍照识别热量：四种技术路线

| 路线 | 代表 | 原理 | 优点 | 缺点 |
|---|---|---|---|---|
| A. 传统 CV + 食物库 | 薄荷健康（早期）[推断] | 目标检测（如 Faster R-CNN）识别是什么菜 → 对到食物库 → 用户选份量 | 数据可控，中餐库强 | 混合菜、自家菜识别差；份量靠用户 |
| B. 纯多模态 LLM | Cal AI 一类 [推断] | 照片丢给视觉大模型，直接输出热量和宏量 | 开发最快，什么都能"认" | 数字是"编"出来的，误差大且不稳定 |
| C. **LLM 识别 + 食物库落地** | **MacroFactor AI** | LLM 只负责拆出**食材 + 克数**，营养数据从研究级食物库取；结果可以展开逐项修改 | 数字有出处，可编辑，可审计 | 要维护食物库和匹配逻辑 |
| D. 深度、3D 估份量 | SnapCalorie / 学术界 | 用深度信息（LiDAR 或单目深度）估体积 → 换算重量 | 份量最准 | 实现难；反光、透明的东西（汤、餐具）会失效 |

### 关键数据（为什么份量才是核心难点）
- 一篇 2025 年的研究：GPT-4o 只看图片时，热量误差约 **51%**；把每种食材的重量告诉它，误差降到约 **29%**。油、酱汁这些看不见的东西始终估不准。
- Nutrition5k 数据集的论文也说明，深度信息能显著提高份量估计。
- **结论：认出"是什么"已经不难，难的是"有多少"。**

### 我们的方案：路线 C，再加上两个只有自用才做得到的增强
```
拍照（可附一句话："少油，饭吃了一半"）
  → 多模态 LLM 输出结构化 JSON: [{食材, 估计克数, 烹饪方式, 置信度}]
  → 每个食材对到食物库（中国食物成分表 / USDA FoodData Central / Open Food Facts）
  → 烹饪方式补偿：炒菜自动加油（如 +5~10 g/份，可调）
  → "餐盘"页面：逐项改克数 → 保存
  → 修改记录 → 个人记忆
```
**两个自用增强（商业 App 很难做到）：**
1. **个人份量记忆**：记住"我家的碗盛满米饭 = 230 g"、"常点的那家轻食沙拉 = 420 kcal"。拍到同一个碗、同一家店，直接套用。
2. **常吃菜模板**：自己家做的菜，按"一锅的总食材 ÷ 分的份数"记一次，以后拍照只用确认份数。这在路线 A–D 里都是最准的。

可选：做饭时用厨房秤称一次，以后长期复用。

---

## 3. 食谱推荐：Eat This Much 的思路，加上我们的差异点

### Eat This Much 怎么做的
- 输入：热量和宏量目标、偏好和忌口、预算、作息；可以给不同日子设不同目标。
- 输出：一天或一周的餐单，附**精确份量**和购物清单；精选食谱库约 5000 道。
- 算法没有公开。业界通常把它看成**背包或整数规划问题**：在热量约束下选菜，让宏量偏差最小 [推断]。它的开发博客提到过用"菜谱复杂度"去匹配用户偏好。
- **明显的短板**：宏量是按**一个人**算的，一家人一起用不方便。我们正好是共用一个厨房的两个人、目标相反。

### 我们的核心差异："一锅两吃"
同一道菜一起做，但**按各自目标分成不同份量**。比如番茄牛肉饭：增肌的人那份多饭、多肉；减脂的人那份多菜、少饭、少油。

### 推荐算法 [设计]
```
1. 算出今天每人这一餐的剩余宏量预算 = 当日目标 − 已吃 − 后面餐次的预留

2. 候选生成（硬过滤）
   食谱库 → 过滤掉：忌口、过敏、超时（工作日 ≤ 30 分钟）、最近 7 天吃过的、
           冰箱里没有关键食材的（可选"冰箱模式"）

3. 份量求解（这一步是确定性的数学，不交给 LLM）
   每道菜拆成"可调组件"：主食 / 蛋白 / 蔬菜 / 油
   对每个人分别解一个带上下限的小最小二乘或线性规划：
       min  Σ w_k × (宏量_k − 目标_k)²      k ∈ {蛋白, 碳水, 脂肪, 热量}
       s.t. 每个组件克数在合理范围内（饭 0~300 g，油 ≥ 3 g …）
   → 得到两个人各自每个组件的克数

4. 打分排序
   score = 宏量贴合度 × 0.4 + 偏好分 × 0.35 + 多样性 × 0.15 + 省时省钱 × 0.1
   偏好分：从两人的 👍/👎、"真的做了吗"、"吃完了吗" 学出来（先用简单的加权平均，数据多了再上模型）

5. 每餐给 3 个选项，必须照顾"两人都能接受"：
   双人偏好取较小值（避免一个人很爱、另一个人很讨厌）
   "换一个"按钮；也可以单人模式（各吃各的）

6. 食谱库不够用时：让 LLM 按约束生成新食谱 →
   必须输出"食材 + 克数 + 步骤" → 对到食物库算营养 → 入库
   LLM 负责创意，营养数字由食物库算
```

### "让我们有选项"的交互
- 早上推送当日餐单：每餐 3 选 1，可锁定、可替换。
- 周末生成下周菜单和**合并后的购物清单**（两人份量相加）。
- 吃之前：选了菜 → 自动生成两人的份量卡片（"增肌的人：饭 220 g，牛肉 150 g；减脂的人：饭 80 g，牛肉 100 g，多加西兰花"）。
- 吃之后：一键"按计划吃了"，或者拍照记录偏差。

---

## 4. 训练记录：Hevy + Alpha Progression

### Hevy 值得学的地方（记录体验）
- 每组旁边有一列 **PREVIOUS**，显示上次的重量、次数、RPE，不用回忆。
- "上次"可以选两种口径：这个动作的上一次，或者**本计划内**的上一次。
- 训练计划（routine）可以同步到 Apple Watch；有组间休息计时。
- 付费版 Hevy Trainer：自动生成计划，并调整工作重量。

### Alpha Progression 的进阶逻辑（公开部分）
- **双重渐进**：先在次数区间里加次数，到顶以后加重量。
- 每组的推荐综合了：历史表现、本次已完成的组、计划目标、器械能用的重量档位；RIR 作为输入。

### 我们的实现规则 [设计，可直接写成代码]
```
每个动作设定：次数区间 [lo, hi]（如 8–12），目标 RIR（如 1–2）
下次训练的推荐：
  所有工作组都达到 hi 且 RIR ≥ 目标   → 加重（上肢 +2.5 kg，下肢 +5 kg），次数回到 lo
  达到 lo~hi 之间                      → 同重量，目标次数 +1
  连续 2 次有组低于 lo                 → 减重 10%（deload）
  恢复分低（见第 5 节）                 → 本次目标 RIR +1，组数 −1
```
- **增肌的人**：增肌优先，容量（每个肌群每周 10–20 组）是主要变量。
- **减脂的人**：减脂期**保留力量训练**来保肌肉，容量适中；再加每日步数目标，比加有氧更容易坚持。

---

## 5. 恢复和穿戴设备：WHOOP / Garmin 读数怎么接

### 数据通道（截至 2026 年底的公开信息，会变，用前再核实）
| 来源 | 怎么接 | 能拿到什么 | 注意 |
|---|---|---|---|
| **WHOOP** | 官方 Developer API（OAuth 2.0；scope 如 `read:recovery`、`read:sleep`、`read:workout`，加 `offline` 才有 refresh token） | 恢复分、HRV、静息心率、SpO2、皮温、睡眠、Strain | 账号需要**有效会员**，否则授权成功但返回空数据；自用的 App 可以一直停在测试模式 |
| **Garmin** | ① Personal API Key（在 Garmin Connect 里生成，只读自己的数据，pull 模式）；② 或者 Garmin → Apple 健康 → 我们的 App | 活动、睡眠、心率、健康数据（JSON / FIT） | 开发者计划 2026 年状态反复变化，以官网为准；中国区账号可能不适用 |
| **Apple 健康（HealthKit）** | iOS 原生读取 | 体重、步数、活动能量、心率、HRV（Apple Watch）、训练 | **最稳的中枢**，建议作为默认通道 |

### 读数怎么用（关键设计决策）
1. **不把"运动消耗"加回饮食预算**（MacroFactor 的做法）。手表估算的消耗误差很大，而且自适应 TDEE 已经通过体重变化把运动消耗算进去了。加回去会重复计算。
2. **读数用来调训练强度**：
   ```
   准备度 = f(今日 HRV vs 个人 7 天/30 天基线, 静息心率偏离, 睡眠时长)
   WHOOP 用户直接用它的恢复分；Garmin 用 HRV 状态或 Body Battery
   绿 → 按计划；黄 → RIR +1；红 → 减组数或换成轻松日
   ```
3. **可选**：增肌的人在训练日和休息日做碳水循环（训练日 +碳水、休息日 −碳水，周总量不变）。

---

## 6. 技术方案（两个人自用，越简单越好）

| 层 | 建议 | 理由 |
|---|---|---|
| 客户端 | **iOS 原生 SwiftUI**（如果两人都用 iPhone） | HealthKit、相机、Apple Watch 都是原生最好；只给两个人用，用 TestFlight 或个人签名安装 |
| 备选 | Expo / React Native | 只有在有人用 Android 时才选 |
| 后端 | **Supabase**（Postgres + Auth + Storage + Edge Functions） | 免运维；Edge Functions 放 LLM 调用和 WHOOP OAuth 回调 |
| AI | 多模态 LLM API，强制结构化 JSON 输出 | 识别照片、生成食谱；营养数字一律由食物库计算 |
| 食物库 | USDA FoodData Central（公有领域）+ Open Food Facts（ODbL）+ 中国食物成分表（用前确认授权）+ 自建常吃菜 | 中餐覆盖是关键 |

### 数据模型（初稿）
```
users(id, name, sex, birth_year, height_cm, goal: bulk|cut|maintain, rate_pct_per_week)
weigh_ins(user_id, date, kg)
foods(id, name, source, per100g: kcal/protein/carb/fat/fiber)
user_portions(user_id, label, food_id|recipe_id, grams)        -- 个人份量记忆
meal_logs(id, user_id, ts, meal_type, photo_url, note)
meal_items(meal_log_id, food_id, grams, confidence, edited)
recipes(id, name, components[{food_id, role: staple|protein|veg|oil, min_g, max_g}], steps, minutes, tags)
recipe_feedback(user_id, recipe_id, rating, cooked, finished, ts)
meal_plans(date, meal_type, recipe_id, portions_json{user_id: {food_id: grams}})
daily_targets(user_id, week_start, kcal, protein, carb, fat, tdee_est)
exercises(id, name, muscle_group, increment_kg)
workouts(id, user_id, ts, routine_id) / sets(workout_id, exercise_id, kg, reps, rir)
wearable_daily(user_id, date, source, hrv, rhr, sleep_min, recovery_score)
```

---

## 7. 开发路线（按价值排序）

| 阶段 | 内容 | 完成标准 |
|---|---|---|
| **P1 地基**（约 2 周） | 两个账号、手动记饮食（搜索食物库）、称体重、趋势体重、自适应 TDEE、每周目标 | 连续用 2 周，TDEE 曲线开始收敛 |
| **P2 拍照** | 拍照 → LLM 拆食材 → 对到食物库 → 餐盘可编辑 → 个人份量记忆 | 一次记录 ≤ 15 秒；常吃的菜不用改 |
| **P3 一锅两吃** | 食谱库、份量求解器、每餐 3 选 1、购物清单、反馈学习 | 一周里大部分晚餐用推荐，而且两人都打 👍 |
| **P4 训练** | Hevy 式记录 + PREVIOUS 列 + 双重渐进推荐 | 训练中不用想"上次做了多少" |
| **P5 穿戴设备** | HealthKit → WHOOP API → Garmin；准备度调节训练 | 恢复低的日子自动降强度 |

---

## 来源
- MacroFactor：[消耗算法](https://help.macrofactorapp.com/dashboard/expenditure)、[V3 算法](https://macrofactor.com/expenditure-v3/)、[算法与理念](https://macrofactor.com/macrofactors-algorithms-and-core-philosophy/)、[准确度](https://macrofactor.com/algorithm-accuracy/)、[增减重调整](https://help.macrofactorapp.com/en/articles/222-how-does-macrofactor-make-adjustments-for-a-weight-gain-or-weight-loss-goal)、[Coached 模式](https://help.macrofactorapp.com/en/articles/34-what-are-the-different-program-options-in-coached-mode)、[AI 拍照记录](https://macrofactor.com/ai-food-logging/)、[AI 记录帮助页](https://help.macrofactorapp.com/en/articles/258-ai-food-logging)
- 拍照估算研究：[Nutrition5k](https://arxiv.org/pdf/2103.03375)、[3D 物体缩放估份量](https://arxiv.org/html/2404.12257v2)、[份量估计综述](https://arxiv.org/html/2602.05078)、[多模态 LLM 营养评估（Virginia Tech）](https://vtechworks.lib.vt.edu/items/b67c2a61-f283-41ba-9602-9798306b9529)、[LMM 营养基准](https://arxiv.org/html/2507.07048v2)、[SnappyMeal](https://arxiv.org/pdf/2511.03907)
- 薄荷健康：[App Store（香港）](https://apps.apple.com/hk/app/id457856023)、[拍照识热量原理科普（第三方）](https://aicoding.csdn.net/6a69c3ce10ee7a33f2940886.html)
- Cal AI：[App Store](https://apps.apple.com/us/app/-/id6480417616)
- Eat This Much：[App Store](https://apps.apple.com/us/app/eat-this-much-meal-planner/id981637806)、[开发博客](https://devblog.eatthismuch.com/tagged/meal%20planning)、[第三方评测](https://plantoeat.com/?p=38866)
- Hevy：[上次数值功能](https://help.hevyapp.com/hc/en-us/articles/36011896355479-How-to-Use-Previous-Workout-Values-to-Improve-Performance-in-Hevy)、[训练记录](https://www.hevyapp.com/features/track-workouts/)
- Alpha Progression：[双重渐进](https://alphaprogression.com/en/glossary/double-progression)、[使用指南](https://alphaprogression.com/en/blog/alpha-progression-guide)
- Bevel：[App Store](https://apps.apple.com/us/app/6456176249)、[Yahoo 评测](https://tech.yahoo.com/wearables/articles/bevel-sort-makes-apple-watch-230000160.html)
- WHOOP API：[开发者文档](https://developer.whoop.com/docs/introduction)、[OAuth](https://developer.whoop.com/docs/developing/oauth)、[API 参考](https://developer.whoop.com/api/)、[会员限制说明（第三方）](https://openwearables.io/blog/whoop-api-recovery-strain-sleep-data-for-developers)
- Garmin：[开发者计划概览](https://developer.garmin.com/gc-developer-program/overview)、[Health API](https://developer.garmin.com/gc-developer-program/health-api)、[Personal API（第三方）](https://the5krunner.com/2026/10/22/garmin-personal-api/)、[计划暂停的报道（第三方）](https://tryterra.co/blog/garmin-connect-developer-program-pause)
