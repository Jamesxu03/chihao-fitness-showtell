# DESIGN.md：默认设计规则（v3）

> 所有界面（Figma 和代码）默认遵守这份文件。改规则先改这里。
> 来源：你给的 UI/UX 原则 + [design-review/REVIEW.md](design-review/REVIEW.md) 的四份评审结论 + [CHALLENGE_GOAL.md](CHALLENGE_GOAL.md) 的"克制"原则。
> 方向（v3，2026-12-14）：**灰色的框架，颜色只表达意思，每屏一个主按钮。**

## Version 3 in brief (English)

**The trade-off, plainly.** Version 2 was playful on purpose: chunky 3D buttons, a bright colour for every kind of thing, a flame streak, full-screen celebrations and confetti. It was built to keep two people logging every day, one of whom finds it hard to stay focused. Version 3 gives some of that up. It is built to make one decision (what two people with opposite goals eat tonight) and its evidence easy to read: where each number came from, how rough it is, and who or what changed it. Colour that does not mean anything competes with the colour that does, so it goes.

- **Frame:** neutral greys. **Meaning colours:** primary action, success, warning, danger. **People:** one fixed colour each. Nothing else gets colour.
- **One primary button per screen.** Secondary actions such as Undo, Not now and "Why these numbers?" are quiet text buttons.
- **No 3D buttons, no confetti, no full-screen celebration on the demo path.** The small flame and day count in the header stay, in grey.
- **One plain system sans, two weights (400, 600), tabular numbers for every number.**
- **Light by default.** Dark mode follows the system setting and keeps the same rules. Every text colour pair passes WCAG AA (table in section 6).
- **What it costs:** less pull to come back every day. The real app (not the demo) keeps the large streak card and the once-a-day celebration for the two real users, restyled to these tokens; whether to keep them is an open question in [QUESTIONS.md](QUESTIONS.md).

---

## 1. 产品层面的规则

两个使用者中有一人很难保持专注，所以界面必须保持极简。v3 在这之上加了一条：第一屏是一个决定（今晚吃什么），它的证据要一眼看得清。

- 第一屏是**今晚**（Tonight）：问题、两个人的输入、三个排好序的选项和理由。聊天、今日和记录（Activity）是另外三处。
- **每屏只有一个主按钮**（实心的 primary 色）。其余是次要按钮（细灰边）或安静的文字按钮。一个决定点最多 4 个选项。
- **便宜、可撤销的，先做再给撤销；影响两个人或好几天的，先提议**（见第 15 节）。
- 火苗：只留页眉里的小火苗和天数，灰色。演示里没有大火苗卡片、没有全屏庆祝、没有彩带，今日页对方那一行也不显示火苗。
- 主动提醒，但每件事只提醒一次（见第 10 节）。

## 2. 示能与指示（Affordances & Signifiers）

- **相关的东西放在一个容器里**：两人的份量放在同一张表，购物清单按超市区域分组。
- 可点的东西必须看得出来：整行可点 → 右侧 `›`；按钮有实心底或细边；文字按钮用 primary 色；不可用 → 降低不透明度。
- 当前页面在顶部切换器里是深色文字 + 下面一条 2px 的深色线；非当前页文字用次要色。不用胶囊描边。
- **按下状态**：向下 1px，90ms。没有"厚底下沉"。
- 键盘焦点：2px primary 色描边，永远看得见。
- 不用会误导的控件：单选圈表示"选了还要确认"，一点就生效的选项不要用圆圈。

## 3. 视觉层次

- 用**大小、位置、对比**拉开层次，不靠加框和加色。
- 最重要的在上面、最大；次要信息（时间、来源、范围）更小，用次要色。
- 小节标题用 13px 大写灰字（"OPTIONS""INPUTS"），只做分组，不压在大标题上。
- 同一个东西只说一次。

## 4. 网格与间距

- **4 点网格**：间距只用 4 / 8 / 12 / 16 / 20 / 24 / 32。
- 屏幕左右边距 20（1024px 以上 32）。
- **组内 8，组间 24**。
- 手机单列；1024px 以上今晚页三列（输入 / 选项 / 详情）。

## 5. 字体

- 系统无衬线字体（SF Pro / Segoe UI / Roboto，中文苹方）。不用圆体。
- 两个字重：Regular 400 和 Semibold 600。
- 四个字号：

| 角色 | 字号 / 行高 | 字重 | 字距 |
|---|---|---|---|
| Display（大数字） | 48 / 56 | Semibold | −2%（只用在数字上） |
| Title | 22 / 28 | Semibold | 0 |
| Body | 16 / 24 | Regular；强调用 Semibold | 0 |
| Caption | 13 / 18 | Regular | 0 |

- 页面主标题（"What should Alex and Sam eat tonight?"）可以用 26–30px。
- **所有数字都用等宽数字**：`body` 上直接设 `font-variant-numeric: tabular-nums`。
- 输入框文字不小于 16px，否则 iPhone 会自动放大页面。

## 6. 颜色

**灰色框架 + 四个意思颜色 + 两个人的颜色。其余什么都不上色。** Token 写在 `web/src/app/globals.css`，测试会检查只有这些。

| Token | 浅色 | 深色 | 用途 |
|---|---|---|---|
| `bg` / `surface` | #FFFFFF | #111113 | 页面和卡片 |
| `surface-2` | #F4F4F5 | #1C1C1F | 输入区底、选中的筛选、用户自己的消息 |
| `line` | #E4E4E7 | #2E2E33 | 分隔线（只做装饰，不单独标出控件） |
| `control` | #8A8A94 | #71717A | 输入框和次要按钮的边线 |
| `text` / `text-2` | #18181B / #5C5C66 | #F4F4F5 / #A1A1AA | 正文 / 次要 |
| `ink` | #18181B | #000000 | 提示条、遮罩 |
| `primary`（+ hover、soft、on-primary） | #4338CA | #A5A0FF | 每屏唯一的主按钮、文字按钮、焦点 |
| `success`（+ soft） | #157A3A | #4ADE80 | 完成、"+"理由、状态不错 |
| `warning`（+ soft） | #B45309 | #FBBF24 | "−"理由、吃超了、恢复一般 |
| `danger`（+ soft） | #C81E1E | #F87171 | 只用于出错和恢复差 |
| `him` / `her`（+ soft） | #2167C8 / #C2410C | #2F6FD0 / #C2410C | 两个人：头像和人的标记。色相和 v2 一样，加深到白字过 AA |

- 餐次、蛋白质、热量、火苗、冻结、购物、训练**都不再有自己的颜色**。
- 吃超了：数字用 warning，加一句"明天照常就好"，不用红色。
- 人的颜色只用在头像上，不用在文字或按钮上。

**对比度（WCAG AA，2026-12-14 用脚本按 WCAG 公式算过）**

| 组合 | 浅色 | 深色 | 要求 |
|---|---|---|---|
| text / bg | 17.7 | 17.2 | 4.5 |
| text-2 / bg | 6.6 | 7.4 | 4.5 |
| text-2 / surface-2 | 6.0 | 6.6 | 4.5 |
| on-primary / primary（主按钮） | 7.9 | 8.2 | 4.5 |
| primary / bg（文字按钮） | 7.9 | 8.2 | 4.5 |
| success / bg，success / success-soft | 5.4，4.9 | 10.8，9.1 | 4.5 |
| warning / bg，warning / warning-soft | 5.0，4.6 | 11.3，9.5 | 4.5 |
| danger / bg，danger / danger-soft | 5.7，5.0 | 6.8，6.2 | 4.5 |
| 白字 / him，白字 / her（头像） | 5.5，5.2 | 4.9，5.2 | 4.5 |
| control / bg（控件边线） | 3.4 | 3.9 | 3 |

- 改之前发现并改掉的：用 `opacity-60/70` 变淡的文字（已撤销的记录、已决定后的其他选项、撤销后的饮食卡）会掉到 3.3:1 左右，现在改成灰底或次要色加删除线；深色模式下"这组做完"的白勾在浅绿上只有 1.8:1，改成深色勾。

## 7. 深色模式

- 跟随系统设置（`prefers-color-scheme`），没有单独的开关。默认是浅色，所有截图都是浅色。
- 规则和浅色一样：灰框架、四个意思颜色、两个人的颜色；卡片和背景同色，靠 `line` 区分，不靠阴影。

## 8. 阴影、图标、按钮

- **卡片**：白底 + 1px `line` 边线，圆角 12（`tile`）。选中的卡片：深色边线。
- **阴影**：普通卡片不加阴影。只有**浮起来的东西**（提示条、底部面板）用柔和阴影。
- **图标**：24px，描边 2px；小处用 18 或 16。
- **按钮**（`web/src/components/ui.tsx`）：
  - **主按钮**：primary 实心、白字、圆角 8、高 44–48。每屏一个，类名带 `btn-primary`，测试会数。
  - **次要按钮**：白底 + 1px `control` 边线。
  - **文字按钮**：primary 色文字，没有边框和底色，触控区仍然 44 高。撤销、暂不、"Why these numbers?"、更正都是这一种。
  - 筛选和快捷回复：1px 边线的胶囊；选中 = 深色边线 + 灰底。
  - 没有立体厚底，没有彩色描边。
- 触控区域最小 44×44。

## 9. 反馈、状态、微交互

**每个操作都要有回应**，状态和 v2 一样要画全：

| 组件 | 状态 |
|---|---|
| 按钮 | 默认 / 按下 / 不可用 / 加载中 |
| 输入框 | 默认 / 聚焦（primary 描边） / 出错（danger 描边 + 一句提示） |
| 输入栏 | 空闲 / 打字中（麦克风变"发送"） / 录音中（红点、计时、实时文字、✕ / ✓） |
| 饮食卡 | AI 估算中 / 已记下 + 撤销 / 失败 + 重试 |
| 消息 | 发送中 / 已送达 / 没发出去 · 重试 |

- 动效克制：只用 ease-out，160–300ms；出现时上移 6px 淡入。不用弹簧回弹、不摇曳、不撒彩带。
- 记下后底部出现深色提示条"已记下 · 撤销"，10 秒后消失。
- 打开"减少动态效果"时，所有动画关掉。

## 10. 提醒（主动，但克制）

| 时间 | 提醒（推送 + 聊天里的一条消息） |
|---|---|
| 每顿饭点（可调，默认 8:30 / 12:30 / 18:30） | "该吃午饭啦，吃了什么？拍一张就行" |
| 饭点前 1 小时 | "今晚做番茄土豆炖牛肉？牛小排已经解冻了吗" |
| 去 Waitrose 前 3 天 | 提议接下来 3 天的计划；按"应用"后才有清单 |
| 去 Waitrose 当天早上 | 购物清单（按超市区域分组） |
| 每周一上午 | 目标规则：体重和计划对不上时，提议新的每日目标（见第 15 节） |
| 漏记的第二天早上 | "昨晚没记，一句话补上？"（补一下 / 跳过） |
| 21:00，今天还没点亮且火苗 > 0 | "连续 5 天的火苗还亮着，说一句今天吃了什么就能保住。"（4 句轮换） |

- 每件事最多提醒一次，不追着催。晚上 22:00 以后不推送。
- **没人理就退**：连续 3 天没记，只留午饭一条；连续 7 天没记，关于记录的提醒全停，等下一次记录再恢复。
- 演示里不发提醒。

## 11. 照片上的文字

- 文字不直接压在照片上：用线性渐变（底部 0 → 60% 墨黑）或渐进模糊垫底。
- 只用你们自己拍的照片：做过一次的菜会自动有缩略图；不用图库图和 AI 生成图。

## 12. 文案

- 用名字或首字母，不用"你/他/她"这类代词。
- 增肌的人看"还要吃"，减脂的人看"还能吃"。
- 写成一句话，少用"·"拼接；中文标点用全角。
- 来源不明的数字不显示；有来源的数字旁边写来源和粗略范围（第 14 节）。

## 13. 火苗（连续天数）

- 计算规则不变：当天记了任意一顿或练完一次就算点亮；每连续 7 天送 1 个冻结，最多 2 个；补记会把昨天也点亮；两个人都点亮的天数另算"一起 N 天"。
- **页眉**：小火苗 + 天数，灰色（点亮 = 深灰，没点亮 = 浅灰），不动。
- **演示里**：只有页眉的小火苗。没有大火苗卡片，没有全屏庆祝，没有彩带，今日页对方那一行没有火苗。
- **真实 app 里**（两位真实使用者）：保留今日页的大火苗卡片和每天第一次点亮时的全屏一屏，用 v3 的颜色和字体，没有星星；里程碑那天和练完训练时的彩带只在真实 app 里出现。是否也去掉，见 QUESTIONS.md 第 13 问。

## 历史（History）

**v2（2026-12-06，活泼版）**：白底，颜色放在按钮、图标、进度条和庆祝上；参考多邻国的活泼感但不用它的吉祥物和配色。规则要点：
- 圆体 Nunito，正文 Bold、标题和数字 Black；Display 56 / Title 24。
- 一组鲜亮颜色，每个实色配一个更深的 `shade` 做立体按钮的 4px 厚底：绿 = 主操作/完成，橙 = 火苗/热量，天蓝 = 导航/休息/冻结，葡萄紫 = 蛋白质/晚饭，莓红和阳光黄 = 忌口和早饭；用户消息是浅绿气泡，聊天卡片是更浅的绿底。
- 卡片 2px 边线、圆角 20，可点的卡片也带厚底；当前页面用天蓝描边 + 浅蓝底的胶囊；按下时按钮"沉下去"。
- 弹簧曲线 `cubic-bezier(.34,1.56,.64,1)`，列表逐个上滑，火苗摇曳，数字滚动，小勾画出。
- 每天第一次点亮时全屏庆祝；里程碑和练完训练时加星星和彩带。
- 为什么改：v2 是为了让两个人每天都愿意打开、愿意记；v3 要让一个决定和它的证据一眼看清（见上面的 "Version 3 in brief"）。

**v1**：纸色背景、绿色背景、深绿实色气泡都被否；背景始终是白的。

## 14. 数字的来源和粗略范围（rough range）

每个热量和蛋白质数字旁边用灰色小字写来源和粗略范围，例："photo estimate · rough range 430–820 kcal, 21–40 g protein"（中文："照片估算 · 粗略范围 …"）。

| 来源 | 英文标签 | 中文标签 | 粗略范围 |
|---|---|---|---|
| 包装上的营养标签 | product label | 包装标签 | ±5% |
| 菜谱（按菜谱的克数算） | recipe | 菜谱 | ±10% |
| 打字或语音说的 | typed | 手动输入 | ±20% |
| 照片估算 | photo estimate | 照片估算 | ±30% |
| 通用食物表里的笼统条目（如"一份米饭"） | generic table | 通用表 | ±40% |

- 这是按来源定的**经验规则**，不是测出来的准确度。界面上只写"rough range / 粗略范围"，不写"准确率""置信度"或百分比的把握。
- **合计**：把每一项的范围宽度相加（不是平方和开根号），所以合计的范围比任何一项都宽；来源不止一种时写"mixed sources / 多种来源"。
- **还剩多少** = 目标 − 已吃的范围，所以剩余也带范围。
- 显示时热量取整到 10，蛋白质取整到 1 g。已吃的范围下限不低于 0；"还剩多少"的下限可以是负数（可能已经吃超了），用真正的减号"−"显示。
- 规则写在 `web/src/lib/sources.ts` 的 `RANGE` 里，改这里就全局生效。
- 改过的一项（Why 面板里"更正"）来源变成"手动输入"，范围按 ±20% 算。

## 15. 两级自主

- **便宜、可撤销的：先做，再给撤销。** 记一顿饭、"今晚做这个"、分给对方、收藏、在购物清单上打勾。做完马上生效，提示条上有"撤销"，记录页里也能撤销。
- **影响两个人或好几天的：先提议，等一句"好"。** 这一周的计划、某人的每日目标、购物清单上加东西。提议卡写清楚"现在"和"之后"，两个按钮"Apply / 应用"和"Not now / 暂不"。按"应用"之前什么都不变；应用后写一条可以撤销的记录。
- 谁提议的写在卡片上：某个人、一条固定规则，或模型。
- 在购物清单上打勾仍然是"先做，再给撤销"；去 Waitrose 前的提醒只提议计划、不直接定（真实 app 里也一样），因为计划影响两个人和好几天。
- 目标规则（每周一在真实 app 里跑一次；演示数据在初始化时跑一次）。它只提议，目标永远要有人按"应用"才会变：用最近 21 天的称重做直线拟合（至少 6 次、跨 10 天以上），和目标速度比；每天最多改 ±150 kcal，不低于 1,500（男）/ 1,200（女）kcal，差不到 50 kcal 不提。
- 所有改动都进"记录 / Activity"页：时间、谁（人 / 固定规则 / 模型）、改了什么、之前和之后。撤销本身也写一条记录。
