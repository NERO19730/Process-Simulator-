# Process-Simulator 3D 工业设备建模与精调策略手册（Reusable Playbook v1.0）

> **定位**：本手册沉淀自 `Process-Simulator` 首期三类代表性设备（Slice #1 卧式枕式包装机 `HFFS-4200`、Slice #2 生物厌氧消化罐 `AD-CSTR-520`、Slice #3 全自动顶装/侧推装箱机 `ACP-TS-300`）从初版原型到 **零干涉 CAD 级成品**（commit `965751a`）的全部实战精调经验。  
> **目标**：后续批量生产第 4、5…50 台设备时，**首版即达到零悬空、零穿模、零反转、相位严丝合缝、14 视角与 4-View 工程图直出可用**，彻底告别反复肉眼精调。

---

## 目录

1. [总体设计哲学与技术约束](#1-总体设计哲学与技术约束)
2. [坐标系、尺度与 L2R/R2L 镜像铁律](#2-坐标系尺度与-l2rr2l-镜像铁律)
3. [七大“零干涉”几何与机构精调铁律（核心防返工库）](#3-七大零干涉几何与机构精调铁律核心防返工库)
4. [三大设备原型模板（Archetype Blueprints）](#4-三大设备原型模板archetype-blueprints)
5. [CAD 技术插画材质、描边与透明排序标准](#5-cad-技术插画材质描边与透明排序标准)
6. [可复用 3D 几何原语与工具函数库](#6-可复用-3d-几何原语与工具函数库)
7. [标准 5 文件垂直切片结构与全栈接入清单](#7-标准-5-文件垂直切片结构与全栈接入清单)
8. [新设备 3D 建模需求输入简表（Prompt / Brief 模板）](#8-新设备-3d-建模需求输入简表prompt--brief-模板)
9. [合并前自动化与 8 点多视角验收清单（QA Gate）](#9-合并前自动化与-8-点多视角验收清单qa-gate)

---

## 1. 总体设计哲学与技术约束

所有 3D 设备模型必须严格服从以下基底架构（受 `src/core/__tests__/guardrails.test.ts` 自动化审计保护）：

| 维度 | 强制规范 | 工程原因 |
| :--- | :--- | :--- |
| **渲染范式** | **100% 程序化 Three.js / R3F v9（WebGL 2）**，**0 KB 外部贴图 / HDR / 字体 CDN** | 首屏秒开、100% 离线可用、无 CORS / 资源丢失风险 |
| **视觉风格** | **CAD Technical Illustration 工程技术插画风**：浅灰棚拍底 `#F4F7FA` + 高辨识功能色编码 + 克制 `EdgesGeometry` 轮廓线 | 客户沟通与工程评审中，结构层级与流向比照片级拟真更清晰 |
| **全局单 Canvas** | 全应用永远只有 `SceneViewport.tsx` 一个 `<Canvas>`，且 `preserveDrawingBuffer: false` | 避免多 WebGL Context 崩溃与内存暴涨，4-View 拼版复用单 Renderer 离屏合成 |
| **反过度抽象** | 参数/端口/爆炸向量用强类型 TS 对象，运动学直接写纯 TS 函数，不做万能 JSON/DSL 表达式引擎 | 工业机械时序各异，纯 TS 精度最高、零调试黑盒 |
| **按需懒加载** | 每个设备场景在 `src/equipment/registry.ts` 中使用 `React.lazy(() => import(...))` | 扩容至 30–50 台设备时主包体积不膨胀 |
| **内存零泄漏** | 每个 `useMemo` 创建的 `THREE.BufferGeometry` 和 `CanvasTexture` 必须在 `useEffect` cleanup 中 `.dispose()` | 切换几十台设备或高频拖动尺寸滑块不发生 GPU 显存泄漏 |

---

## 2. 坐标系、尺度与 L2R/R2L 镜像铁律

### 2.1 全局物理坐标系基准

- **物理尺度**：严格 **`1 unit = 1.00 meter`**。物理参数若是毫米（mm），进入 3D 前统一 `/ 1000`，并用 `Math.max(minVisualM, rawM)` 保证最小视觉厚度（Guardrail #6）。
- **地面基准**：地面严格位于 **`y = 0.000`**。所有支撑脚垫、底盘、混凝土地基的底面必须精确落在 `y = 0.000`（严禁悬空或埋入地下）。
- **产线标高基准**：连续输送类设备与罐体进出口法兰统一对齐 **`DECK_HEIGHT_M = 0.90 m`**，确保未来 Phase 4 多机 `ports[]` 端口吸附串联零返工。
- **前后视向约定（极其重要！）**：
  - **`+Z` = 操作侧 / 主观察面**（面向默认 `ISO FRT` 相机）。所有核心工艺动作（成型、热封、抓取、侧推、半剖开口）必须面向 `+Z` 保持视线无遮挡。
  - **`-Z` = 后置传动 / 机柜 / 卫生悬臂背板侧**。电控柜、放卷立柱、支撑背板、非剖切管口优先布置在 `-Z` 侧。

### 2.2 抽象流向坐标 `u` 与显式 `flowSign`（Guardrail #3）

**严禁使用 `scale={[-1, 1, 1]}` 或 `scale.x = -1` 镜像整机！**（负缩放会翻转三角面法线导致黑面/背面剔除、镜像文字贴图、破坏 `EdgesGeometry`。）

**正确做法**：所有沿物流方向的工位坐标一律用抽象坐标 **`u`** 编写（`u < 0` 为上游进料端，`u = 0` 为主工艺中心，`u > 0` 为下游出料端），渲染时统一乘以 `flowSign = direction === 'L2R' ? 1 : -1`：

```ts
// 1. 位置映射
position={[u * flowSign, y, z]}

// 2. 绕 Z 轴（滚筒/横封刀/链轮/倾角）和绕 Y 轴（搅拌器/侧翼翻盖）的旋转方向
rotation.z = angularExpr * flowSign;
rotation.y = yawExpr * flowSign;

// 3. 端口契约（ports[]）
// inlet:  position: [-halfL * flowSign, 0.9, z], direction: [-flowSign, 0, 0]
// outlet: position: [+halfL * flowSign, 0.9, z], direction: [+flowSign, 0, 0]

// 4. 自定义 BufferGeometry 网格（如薄膜连续带）
// 在生成顶点坐标时直接乘以 flowSign，而不是事后负缩放 Mesh
const x0 = u0 * flowSign;
```

---

## 3. 七大“零干涉”几何与机构精调铁律（核心防返工库）

以下 7 条铁律全部来自初版模型在多视角审查中暴露出的真实工程缺陷与修复方案。**编写任何新设备 JSX 前，必须逐条核对。**

### 铁律 1：全落地与连续传力链（零悬空铁律）

| 常见初版错误（反模式） | 标准零干涉解法（正模式） | 实战案例 |
| :--- | :--- | :--- |
| 机柜、输送架、储料仓、冷凝罐悬空在空中，或脚垫未触地 | 所有承重构件必须沿重力路径连到 `y = 0.000`：`footPad.y = footH / 2`，立柱 `leg.y = footH + spindleH + legH / 2`，严格算齐上下接口 | `FlowWrapper` 机柜 4 地脚 + 输送 4 对支腿；`CasePacker` 纸箱库双立柱 + 外部电控柜底座 `cabinetPlinth` 落地 `y = 0` |
| 导辊、龙门导轨、HMI、搅拌桥、PRV 阀孤立漂浮，或一端悬在半剖切口外 | 每个外伸/悬空件必须配实体安装板/支架/吊耳；两点斜撑用 `buildStrutTransform(ptA, ptB)` 数学精确连接，杜绝估算旋转角 | `FlowWrapper` 后置 `rollerBracketPlate` + `rollerStandoff` 固定 3 根导膜辊；`Biodigester` V 形搅拌桥与 PRV 阀严格锚定在完整后壁压顶环上 |

### 铁律 2：中空工作通道与参数化净空（零穿模铁律）

| 常见初版错误（反模式） | 标准零干涉解法（正模式） | 实战案例 |
| :--- | :--- | :--- |
| 成型器、导流罩、膜管、纸箱用实心 `BoxGeometry`，物料直接“穿实体而过” | **凡是有物料穿越的通道必须做成中空分片板件**：顶板 + 左右侧板（+ 底板），内部预留明确净空（`+0.008` ~ `+0.024 m`） | `FlowWrapper` 空心成型器（`formerTop` + `2× formerSide` + 外翻折膜翼 `formerWing`）与 4 面中空膜管；`CasePacker` 4 面不锈钢侧引导流喇叭口 |
| 推杆链条的拨齿（Lug）直接穿过实心输送台面 | **分体双槽台面（Split Deck）**：左右两条独立台面板 `±stripCenterZ` 中间留出真实链条槽，支腿布置在槽外侧 `±railZ` | `FlowWrapper` `infeedDeckStrip` 左右分体 + 居中链轮槽 |
| 滑块调到最大/最小尺寸时，物料撞导轨、封口架撞纸箱、叶片撞加热盘管 | **所有结构间距必须写成产品/罐体参数的派生函数**，严禁写死窄间隙 | `railHalfZ = max(0.065, prodW/2 + 0.045)`；`jawRadius = max(0.068, prodH/2 + 0.044)`；`bladeLen = rIn * 0.58 < coilRadius`；`taperArch` 间距 `caseW/2 + 0.09` |
| 电控柜/门框立柱/防护罩与核心部件打架 | 机架按真实工业可维护布局开敞：电控柜外挂后置（如 `z = -0.84`），防护罩精确限定危险区区间并避让出料带，操作侧中间免立柱 | `CasePacker` 前排只留首尾 2 根立柱避让纸箱库与装载视野；`FlowWrapper` 防护罩严控 `u ∈ [-0.13, +0.85]` 仅包覆纵封与横封区 |

### 铁律 3：真实机构运动学与回程避让（零穿帮动画铁律）

| 常见初版错误（反模式） | 标准零干涉解法（正模式） | 实战案例 |
| :--- | :--- | :--- |
| 滚筒、放卷轴、横封刀、压轮旋转方向与物料流向相反 | **严格按右手定则校验每一个旋转轴符号**（见下方速查表），并与线速度 `v / R` 物理联动 | `FlowWrapper` 所有滚筒、放卷轴、纵封轮、横封刀均按 `webMeters / R` 联动 |
| 推杆拨齿到达末端瞬间消失或直接捅穿成型器 | **真实链轮回程下潜（Diving Return）**：在首尾链轮处沿半径 `SPROCKET_R` 圆弧平滑抬升与下潜，在进入成型器前潜入台面下方 | `FlowWrapper` 在 `uLug > U_INFEED_DRIVE` 处以 `alpha` 角绕驱动链轮旋转下潜 |
| 龙门 Z 轴垂直升降杆向上缩回时捅穿顶部门架横梁 | **伸缩套筒机构（Telescoping Rod）**：固定长度的外套筒 + 动态缩放的内镀铬杆（`rodLen = railY - 0.05 - platenY`，中心点取中点），永远不探出横梁上方 | `CasePacker` `gantrySleeve` + 动态 `gantryRodRef.scale.set(1, rodLen, 1)` |
| 多工位动作时序错位（如纸箱还没装完就折盖、横封刀切在产品正中间） | **单一归一化周期 `frac ∈ [0, 1)` + `smoothStep01` 阶段窗**：所有子机构共享同一 `cycles = simClock.time * ratePerSec`，用数学相位保证严格互锁 | `FlowWrapper` `uCenter = U_CRIMPER - (k + 0.5 - frac) * pitchM` 保证 `frac = 0` 时刀口精准切在两包正中；`CasePacker` 分段 `[0..0.32]` 积料 → `[0.32..0.58]` 装箱 → `[0.62..0.87]` 先短翼后长翼折盖 → `[0.88..1.0]` 出箱 |
| 切换工艺模式（如 Top-Load ↔ Side-Load）只换执行机构却没换容器开口方向 | **容器几何与折翼铰链轴随模式彻底重构**：顶装开 `+Y` 顶口配 4 顶翼；侧推封死顶盖、开 `-Z` 侧口正对推板喇叭口配 4 侧翼 | `CasePacker` 独立维护 `topFlap*` 与 `sideFlap*` 两组铰链组 |

#### 右手定则旋转方向速查表（`+X = L2R`，`+Y = 向上`，`+Z = 面向操作员`）

| 机械部件 | 物理运动描述 | 正确公式 |
| :--- | :--- | :--- |
| 输送带滚筒 / 进料链轮 | 顶部表面沿 `+u`（物流方向）前进 | `rotation.z = -(linearDist / R) * flowSign` |
| 顶出式卷膜放卷轴 | 膜从卷材**顶部**向 `-u`（上游）拉出 | `rotation.z = +(linearDist / R) * flowSign` |
| 过膜导辊（膜从顶部向 `-u` 绕过） | 顶部向 `-u` 运动 | `rotation.z = +(linearDist / R) * flowSign` |
| 过膜导辊（膜从底部/内侧转向 `+u`） | 底部向 `+u` 运动 | `rotation.z = -(linearDist / R) * flowSign` |
| 上下对滚旋转横封刀（2 爪/周） | 咬合点两刀尖同时沿 `+u` 随膜推进 | 上轴 `rotation.z = +cycles * Math.PI * flowSign`；下轴 `rotation.z = -cycles * Math.PI * flowSign` |
| 前后对滚卧式纵封压轮（绕 Y 轴） | 两轮内侧夹缝沿 `+u` 牵引中封边 | 后轮（`-Z`）`rotation.y = +(linearDist / R) * flowSign`；前轮（`+Z`）`rotation.y = -(linearDist / R) * flowSign` |

### 铁律 4：连续柔性带与法兰管路（零断片铁律）

- **连续薄膜 / 皮带 / 丝带**：严禁用多块倾斜的 `BoxGeometry` 拼凑导膜路径（必然产生断口和穿辊）。必须用 `src/primitives3d/cadGeometry.ts` 中的 **`sampleArcPoints` + `createFilmRibbonGeometry(points, widthZ, flowSign)`** 生成绕各导辊外缘 `r_roller + 0.001 m` 相切包裹的连续双面 3D 带材。
- **曲面工业管路与罐壁接口**：使用 `THREE.CatmullRomCurve3` + `THREE.TubeGeometry` 生成平滑弯管，管口与圆柱罐壁交点用解析几何精确求解（`wallNozzleX = Math.sqrt(rOut * rOut - wallNozzleZ * wallNozzleZ)`），并在交点处加装 `nozzleFlange` 接管法兰。

### 铁律 5：实心壁厚剖视与完整扇区约束（Guardrail #4 铁律）

- **严禁使用 `THREE.Plane` / `clippingPlanes` 切薄壳！**（会产生中空纸片穿帮与渲染瑕疵。）
- **标准实心剖视法**：圆柱罐体、防腐压顶、包覆带、以及内部多层液位介质，全部用 `LatheGeometry(profile, segs, phiStart, phiLength)` + **双端径向截面封板（Cap Mesh）** 构成实心壁厚体（参考 `BiodigesterScene.tsx` 的 `buildSolidAnnularCutaway`）。
- **方位角统一基准**：在 Three.js `LatheGeometry` 中，顶点坐标为 `(r * sin(phi), y, r * cos(phi))`，因此 **`phi = 0` 正对 `+Z` 相机**。让剖口正对操作员：
  ```ts
  const cutawayRad = (cutawayAngleDeg * Math.PI) / 180;
  const phiStart = cutawayRad / 2;
  const phiLength = Math.max(0.4, Math.PI * 2 - cutawayRad);
  ```
- **半球/膜顶同源方位角**：穹顶必须同样使用 `LatheGeometry`（`buildDomeLathe`）而非 `SphereGeometry`，确保与筒体 `phiStart / phiLength` 零相位偏差、接缝齐平。
- **全附件“完整扇区约束”（Intact-Sector Confinement）**：一旦罐体存在可变 `cutawayAngleDeg`，**所有内构件、外附件、粒子均不得落入被切空的扇区**：
  - 加热盘管：改用多层水平 **C 形半圆盘管** + 两端立式集分水总管，严格收缩在 `[phiStart + margin, phiStart + phiLength - margin]` 内（永不在空气中漂浮 360° 螺旋圈）。
  - 搅拌桥支腿（`22%` / `78%`）、防涡挡板（`35%` / `65%`）、安全阀 PRV（`72%`）、人孔（`50%`）、爬梯（`40%`）均按 `phiStart + phiLength * pct` 参数化锚定。
  - 进出料管口置于完整后侧壁（如 `wallNozzleZ = -0.78`），即使 180° 半剖也始终接在实体罐壁上。
  - `InstancedMesh` 气泡/颗粒：每个粒子的角度严格限制在 `phiFrac ∈ [0.06, 0.94]`（连同摆动项一起 `clamp`），绝不漂到剖切口外的空气中。

### 铁律 6：视线优先布局与程序化 HMI 面板

- **主视角防遮挡**：在默认 `ISO FRT`（前右上等轴测）视角下，检查 HMI 悬臂、安全门框、指示灯塔是否挡住最核心的机构（如横封刀、抓取头、半剖液面）。例如 `FlowWrapper` 专门将 HMI 悬臂右移至 `u = 0.90`，确保旋转横封刀完全无遮挡。
- **0 KB 实时 HMI 贴图**：使用 `createHmiFaceplateTexture(title, metricLine, accentHex)` 动态生成工业触控屏 `CanvasTexture`（含状态绿灯、实时 KPI 读数、迷你趋势折线），并随 `lang` 与实时计算指标自动更新（记得在 `useEffect` 中 `dispose()`）。
- **状态安灯（Andon Stack Light）**：将 3 层状态灯与 `derived.warnings.length` 联动（正常绿灯 `#10B981`，有软警告时亮琥珀灯 `#F59E0B`），零成本提升工业真实感。

### 铁律 7：防穿地爆炸图与子级挂载标注（Guardrail #7）

- **装配轴爆炸（`y ≥ 0`）**：每个子装配体的 `getExplodeOffset(flowSign)` 必须模拟真实拆装方向（进料向 `-flowSign`，出料向 `+flowSign`，顶盖/放卷/防护罩向上 `+Y`，侧装件向前 `+Z`），且严格满足 **`oy >= 0`**（底部基座/机架固定为 `[0, 0, 0]`）。
- **Pin 严格子级挂载**：每个 `<SpecPin3D>` 必须写在对应子装配体的 `<group position={getOffset(specId)}>` **内部**，保证开启爆炸图或切换 `L2R ↔ R2L` 时标号精确跟随部件移动。
- **动态包围盒联动爆炸**：`get<Name>Envelope(params)` 必须计入 `explodeT` 带来的 `lengthM / widthM / heightM / centerY` 增量，确保 100% 爆炸时 ViewCube 自动拉远镜头、4-View 导出图不裁边。

---

## 4. 三大设备原型模板（Archetype Blueprints）

未来新增任何工业设备，先判断它属于以下哪一类原型（或组合），直接复用对应骨架：

| 原型类别 | 参考模板 | 适用设备举例 | 关键技术要点 |
| :--- | :--- | :--- | :--- |
| **A. 连续流式产线机** | [`FlowWrapperScene.tsx`](../src/equipment/flow-wrapper/FlowWrapperScene.tsx) | 枕包机、贴标机、灌装旋盖线、隧道烤炉、杀菌冷道、金属检测/称重分选机、挤出成型线 | 基准标高 `0.90 m`；单轴 `u` 工位划分；分体台面 + 链轮下潜回程；连续带材 `createFilmRibbonGeometry`；`1:1` 电子凸轮相位同步 |
| **B. 柱形/容器过程装备（带实心剖视）** | [`BiodigesterScene.tsx`](../src/equipment/biodigester/BiodigesterScene.tsx) | 厌氧罐、发酵罐、CIP 清洗罐、喷雾干燥塔、旋风分离器、反应釜、板框/碟片离心机、冷热交换储罐 | `buildSolidAnnularCutaway` 实心壁厚 + Cap Mesh；`buildDomeLathe` 同源顶盖；`phiStart/phiLength` 完整扇区约束（C 形盘管/后壁管口/受限 `InstancedMesh` 粒子） |
| **C. 间歇式多轴自动化单元** | [`CasePackerScene.tsx`](../src/equipment/case-packer/CasePackerScene.tsx) | 装箱机、装盒机、码垛机、蜘蛛手分拣单元、开箱/封箱机、移载机械手、立式袋装机 | 外框门架（前侧开敞）+ 外挂电控柜；多工艺模式切换（如 Top/Side）；`C×R×L` 动态矩阵阵列；伸缩式执行杆；分段 `smoothStep01` 互锁状态机 |

---

## 5. CAD 技术插画材质、描边与透明排序标准

全部复用 `src/primitives3d/materials.ts` 与 `src/primitives3d/TechnicalMesh.tsx`，禁止在设备场景里发明冲突的随机配色。

### 5.1 功能色语义表（`CAD_PALETTE`）

| 语义类别 | 常量名 | 色值 | 典型部件 |
| :--- | :--- | :--- | :--- |
| 主机架 / 卫生机柜 | `frameSteel` | `#CBD5E1` | 304 不锈钢机箱、门架、罐体外壳 |
| 底座 / 地脚 / 重型法兰 | `frameBaseDark` | `#64748B` | 调平地脚、机柜底座、混凝土基础、压顶环 |
| 抛光不锈钢工艺件 | `stainlessPolished` | `#94A3B8` | 成型器、导辊、支腿、封箱拱门、立柱支架 |
| 深岩灰精密件 / HMI 框 | `hmiSlate` | `#334155` | HMI 外壳、链轮、轴芯、吸盘、门把手 |
| 进料/深色皮带 | `beltSlateBlue` | `#475569` | 进料导轨、理料皮带 |
| 食品蓝皮带 / 驱动电机 | `beltFoodBlue` | `#2563EB` | 食品级出料带、进料泵、搅拌主电机 |
| 铜橙驱动 / 热封 / 执行头 | `copperHeat` | `#EA580C` | 纵封热轮、龙门抓头、侧推板、搅拌桨叶 |
| 警示红高温 / 切刀 / 盘管 | `crimsonSeal` | `#DC2626` | 横封热钳、胶带封箱头、热水加热盘管 |
| 琥珀拨齿 / 纸箱 / 浮渣 | `lugAmber` / `cartonKraft` | `#D97706` | POM 推指、瓦楞纸箱、PRV 阀、浮渣层 |
| 天蓝包装膜 / 成品袋 | `filmSky` / `productPack` | `#38BDF8` / `#0EA5E9` | 卷膜、膜管、待装小袋 |
| 浅青透明防护罩 / 外膜穹顶 | `guardPolycarb` | `#BAE6FD` | 联锁 PC 防护罩、双膜外穹顶 |
| 原料产品 / 胶带 | `productBiscuit` | `#FDE68A` | 裸品饼干/药盒、OPP 封箱胶带 |
| 沼气 / 出料 / 环保绿 | `biogasEmerald` | `#059669` | 沼液出料管、出口方向箭头 |

### 5.2 描边阈值与透明层级（Guardrail #5）

- **描边规则**：
  - 刚性箱体/折弯板件/法兰块：`edges={true}`（默认），`edgeThreshold={EDGE_THRESHOLD.BOX}`（`18°`）。
  - 圆柱/罐体/滚筒/轴套/圆锥：`edgeThreshold={EDGE_THRESHOLD.CURVED}`（`34°`，落在 `28°–40°` 区间），避免曲面出现密密麻麻的网格线。
  - 小螺栓、把手、细管、软管、内部密集产品、透明玻璃/膜面：`edges={false}`，保持画面干爽透气。
- **透明排序铁律**：所有半透明层必须 `depthWrite: false` + `side: THREE.DoubleSide`（`<TechnicalMesh opacity={< 0.995} />` 已自动处理），并严格按由内向外赋予 `RENDER_ORDER`：
  ```text
  OPAQUE (0) → OPAQUE_EDGES (1) → INTERNAL_MEDIA (2) → PACKAGING_CARTON (3)
  → PACKAGING_FILM (4) → SAFETY_GUARD (6) → PORT_OVERLAY (8)
  ```
- **透明件隐藏阈值**：当 `opacity <= 0.01`（或用户滑块拉到 `<= 3%`）时直接不渲染该透明 Mesh，避免零透明度仍拦截点击事件。

---

## 6. 可复用 3D 几何原语与工具函数库

### 6.1 已沉淀的公共组件（`src/primitives3d/`）

| 文件 | 导出项 | 用途 |
| :--- | :--- | :--- |
| `TechnicalMesh.tsx` | `<TechnicalMesh />` | 统一 CAD 实体/透明渲染、自动 `polygonOffset`、克制 `EdgesGeometry` 描边、选中高亮与点击回调、自动 `dispose` 边线几何体 |
| `materials.ts` | `CAD_PALETTE`, `RENDER_ORDER`, `EDGE_THRESHOLD`, `getOpaqueMaterialProps`, `getTranslucentMaterialProps` | 色彩、渲染层级与材质属性源头 |
| `cadGeometry.ts` | `createHmiFaceplateTexture`, `createFilmRibbonGeometry`, `sampleArcPoints`, `createViewCubeFaceTexture` | 程序化 HMI 屏幕贴图、连续切向柔性膜带、圆弧采样点生成器 |
| `SpecPin3D.tsx` | `<SpecPin3D />` | 带编号徽章 `①–⑩` 的 `<Html>` 规格标注点（必须挂在子装配体内部） |
| `PortMarker3D.tsx` | `<PortMarker3D />` | 标准化 `inlet / outlet / utility` 端口环、方向锥与 `[x,y,z]m` 坐标标签 |
| `FlowArrow3D.tsx` | `<FlowArrow3D />` | 基于 `flowSign` 的 3D 物流方向箭头（严禁负缩放） |

### 6.2 经过验证的高级几何构建器（建议多机复用时提升至 `cadGeometry.ts`）

当前位于 `src/equipment/biodigester/BiodigesterScene.tsx`，新增第 2 台罐体/斜撑设备时直接提取到 `src/primitives3d/cadGeometry.ts` 共享：

1. **`buildSolidAnnularCutaway(rIn, rOut, y0, y1, phiStart, phiLength, radialSegments)`**  
   生成带真实壁厚的实心环形剖切体 `bodyGeom` + 双端径向截面封板 `capGeom`（`phiLength >= 2π` 时自动跳过封板）。
2. **`buildDomeLathe(radius, phiStart, phiLength, radialSegments, latSegments)`**  
   生成与 `buildSolidAnnularCutaway` 方位角完全一致的半球/椭球穹顶（通过 `scale={[1, domeH / rOut, 1]}` 控制拱高）。
3. **`buildStrutTransform(pointA, pointB)`**  
   输入任意两个 3D 锚点，精确返回中点 `position`、对齐 `+Y` 的 `quaternion` 和精确 `length`，用于无悬空斜撑与桁架连杆。

---

## 7. 标准 6 文件垂直切片结构与全栈接入清单

### 7.0 编码前必做：Step 0 真实 OEM 方案对标与工作流校验（Link-Only）

在为任何新设备编写 3D 场景与求解器代码前，**必须先完成以下调研与对齐**：

1. **检索并核验 2–3 个真实 OEM 方案**：优先选取代表不同技术路线/应用场景（如高速伺服 vs 湿区冲洗、顶装 vs 侧推、标准型 vs 长停留气调型）的真实设备供应商。每条记录必须包含：
   - 真实可访问的 **YouTube 演示视频直链**（`https://www.youtube.com/watch?v=...`）
   - 对应 **OEM 官方机型/方案页 URL**（`https://...`，抗视频失效）
2. **工作流与交互对标检查**（基于视频标题/简介/可检索解说与官网技术资料；如需逐帧复刻某画面动作，可配合用户上传的关键帧截图/短片段）：
   - 核对真实设备的**工位顺序、主执行机构运动轨迹、换型调节方式、安全防护与人机交互侧**。
   - 若初版设想与真实 OEM 主流做法不一致，优先调整机构动作、模式开关或预设参数，尽量贴近真实设备工作流。
3. **严格坚持 Link-Only 呈现**：仅保存并渲染外部 `<a>` 链接（`target="_blank" rel="noopener noreferrer"`），**严禁嵌入 `<iframe />`、`youtube.com/embed`、`youtube-nocookie.com` 或外部视频缩略图 (`i.ytimg.com`)**，确保首屏 0 外链、离线可用与高帧率。

### 7.1 新设备目录结构（`src/equipment/<slug>/`）

```text
src/equipment/<slug>/
├── schema.ts                  # Zod 参数 Schema、clampNum 防 NaN 清洗、DEFAULT、Envelope、ports[]、行业 PRESETS
├── formulas.ts                # 正/反向互斥单向 Solver、派生工程指标、SoftWarning[]、EN/ZH MetricCardData[]
├── specs.ts                   # 6–10 个 SubassemblySpec（功能色、材质、功能、参数、常见沟通误区、y≥0 爆炸向量）
├── references.ts              # 2–3 条真实核验的 Link-Only OEM VendorReference[]（YouTube 直链 + 官网方案页 + 工作流对齐说明）
├── <PascalName>Scene.tsx      # 参数化 3D 装配 + useMemo 几何体及 dispose + 纯 simClock.time useFrame 运动学
└── __tests__/
    └── formulas.test.ts       # 正反向求解精度、极限输入防 NaN、软警告触发单元测试
```

### 7.2 场景文件编写模板骨架（防遗漏）

```tsx
// 1. 顶部声明所有工位基准常量（全部基于抽象流向坐标 u 与 DECK_HEIGHT_M = 0.90）
const U_INFEED_START = -2.0;
const U_PROCESS_CENTER = 0.0;
const U_DISCHARGE_END = 2.0;

// 2. 组件内计算派生物理尺寸与净空参数（绝不写死固定小间隙）
const flowSign = getFlowSign(params.flowDirection);
const explodeT = params.explode / 100;
const itemL = Math.max(MIN_L, params.itemLength / 1000);
const clearanceZ = Math.max(0.065, itemW * 0.5 + 0.045);

// 3. 所有几何体在单个 useMemo 中构建，并在 useEffect 中遍历 dispose()
const geoms = useMemo(() => ({ /* ... */ }), [/* 仅放真实几何依赖，禁止放 simTime */]);
useEffect(() => () => {
  Object.values(geoms).forEach((v) => {
    if (v instanceof THREE.BufferGeometry) v.dispose();
    else if (Array.isArray(v)) v.forEach((x) => x instanceof THREE.BufferGeometry && x.dispose());
  });
}, [geoms]);

// 4. 所有动画 ref 在 useFrame 中纯函数读取 simClock.time 直接修改（禁止 setState）
useFrame(() => {
  const tSec = simClock.time;
  const cycles = tSec * ratePerSec;
  const frac = ((cycles % 1) + 1) % 1;
  // 直接写 ref.current.position / rotation / scale / visible 或 instancedMesh.setMatrixAt
});

// 5. 每个子装配体独立包裹爆炸偏移组，并把 SpecPin3D 挂在其内部
<group position={getOffset('subassembly-id')}>
  {/* TechnicalMesh parts */}
  <SpecPin3D spec={SPEC_MAP['subassembly-id']} ... />
</group>

// 6. 根节点底部统一挂载 ports[] 标记
{ports.map((port) => <PortMarker3D key={port.id} port={port} lang={lang} visible={showPorts} />)}
```

### 7.3 全栈接入 7 个触点清单（少改一处都不完整）

新增设备 `<slug>` 后，按顺序更新以下 7 处：

1. [`src/core/types.ts`](../src/core/types.ts)：在 `EquipmentId` 联合类型中追加 `'<slug>'`。
2. [`src/core/urlState.ts`](../src/core/urlState.ts)：注册 `<slug>` 的快照参数字段、合法 ID 白名单与 `sanitize<Name>Params` 反序列化分支。
3. [`src/core/store.ts`](../src/core/store.ts)：挂载 `<slug>Params` 状态、`update<Name>Params`、重置、切换方向、爆炸滑块读写与分享 URL 参数读取。
4. [`src/equipment/registry.ts`](../src/equipment/registry.ts)：添加 `React.lazy(() => import('./<slug>/<Name>Scene'))` + 后台预热、`EQUIPMENT_CATALOG` 目录项，以及 `useActiveEquipmentBundle()` 分支（同步注入 `references.ts` 的 `vendorReferences` 与 `activeReferenceTags`）。
5. [`src/components/studio/ControlPanel.tsx`](../src/components/studio/ControlPanel.tsx)：新增 `<Name>SetupTab`（Solver 模式切换、架构模式开关、参数输入、行业预设）以及剖视/透明度控制滑块。
6. [`src/components/studio/PlaybackBar.tsx`](../src/components/studio/PlaybackBar.tsx)：绑定当前设备的 `explode` 状态读取。
7. [`src/core/__tests__/guardrails.test.ts`](../src/core/__tests__/guardrails.test.ts)：将新设备的 `SPECS`、`references.ts`（2–3 条合规链接、零 `iframe` 嵌入）、`sanitize`、`calculateMetrics`、`lazy import` 及 URL 往返快照加入自动化审计。

> **扩展建议（当设备数量 > 6 台时）**：把 `store.ts`、`urlState.ts`、`registry.ts`、`ControlPanel.tsx` 中按 `equipmentId` 分发的 `if/else` 重构为 **Registry Map 驱动**（`Record<EquipmentId, EquipmentModuleDefinition>`），之后新增一台设备只需注册 1 处入口！

---

## 8. 新设备 3D 建模需求输入简表（Prompt / Brief 模板）

以后每次生产新设备模型时，只需填好下面这张短表交给 AI / 工程师，即可一步直出零干涉 CAD 模型：

```markdown
### 新设备 3D 建模规格单
- **设备名称 / 编号**：例如 Rotary Bottle Filler / RBF-1200（中文名：旋转式液体灌装机）
- **原型类别**：A 连续流式产线机 / B 柱形剖视容器 / C 间歇式多轴单元（可组合）
- **2–3 个真实 OEM 参考方案（Step 0 · Link-Only）**：厂商 / 系列 / 差异化路线 / YouTube 演示直链 / 官网方案页 URL（及与本模型需对齐的关键动作）
- **参考外廓尺寸（1u = 1m）**：L × W × H（例如 3.8 m × 1.6 m × 2.3 m），输送面标高（默认 0.90 m）
- **正/反向 Solver 模式**：
  - 正向模式：给定 [参数 A] → 计算 [指标 B]
  - 反向模式：给定 [目标指标 B] → 反推 [参数 A]
- **核心可变参数（影响 3D 几何/动画）**：
  - 产品/容器尺寸（min–max mm）
  - 速度/节拍/工位数/阵型（min–max）
  - 架构切换或剖视（如 Smart Belt/Lug、Rotary/Box-Motion、Top/Side、Cutaway 0–210°、Guard/Film 透明度）
- **标准接口 `ports[]`**：
  - `inlet`：位置、介质
  - `outlet`：位置、介质
  - `utility`（可选）：CIP / 压缩空气 / 沼气 / 蒸汽等
- **6–9 个子装配体清单 & 核心运动关系**：
  1. 机架与电控箱（静止，爆炸 [0,0,0]）
  2. ……（标明哪些是运动件、与谁 1:1 同步、是否需要中空通道或回程下潜）
- **3 个典型行业预设（Presets）**：高速工况 / 典型标准工况 / 0.5× 慢放检视工况
```

### 建模前必写的“坐标与净空预算表”（Coding 前 3 分钟消灭 90% 返工）

在写 `<Name>Scene.tsx` 第一行代码前，**必须先在注释或草稿中列出以下 4 组数字并做闭环验算**：

1. **纵向工位表 `u`**：`U_INLET → U_STATION_1 → U_STATION_2 → ... → U_OUTLET`（确认相邻工位间距 `>= 最大物料长度 + 安全余量`）。
2. **垂向标高栈 `y`**：`y = 0.000`（脚垫底面）→ 支腿顶面 → `DECK_HEIGHT_M = 0.900`（输送面）→ 物料中心 `packCenterY` → 顶部机构/门架/防护罩最高点（确认上下无重叠、底部无悬空）。
3. **横向通道表 `z`**：`-Z` 后置机柜/立柱/背板 → 工艺中心线 `z = 0`（或双通道 `zInfeed / zCaseLine`）→ 导轨/立柱外沿 `±railZ` → `+Z` 安全门与 HMI（确认 `ISO FRT` 视线通畅）。
4. **运动包络与相位表 `frac ∈ [0, 1)`**：每个移动件的起止坐标、旋转符号（按右手定则）、以及互锁时间窗。

---

## 9. 合并前自动化与 8 点多视角验收清单（QA Gate）

每次交付新设备 3D 模型，**必须全部通过以下两阶段验收**才算完成：

### 阶段 A：自动化工程门禁

```bash
npm run typecheck   # TypeScript 严格零报错
npm test            # 公式单测 + 工程铁律审计（零负缩放、零 ClippingPlane、y>=0 爆炸、防 NaN、单 Canvas、URL 往返、references.ts 外链合规且零 iframe）
npm run build       # Vite 生产打包成功且新设备独立拆出 lazy chunk
```

### 阶段 B：8 点多视角视觉与交互验收

| # | 检查场景 / 视角 | 通过标准（任何一条不通过即刻修完再交付） |
| :-: | :--- | :--- |
| **1** | **默认 `ISO FRT` 视角** | 整机比例协调、主工艺动作位于视觉中心、HMI/安全框/立柱不遮挡核心执行机构、轮廓描边清晰不杂乱 |
| **2** | **`FRONT` + `LEFT/RIGHT` 正交视图** | 所有地脚/底座/储料腿严格贴齐地面网格 `y = 0.000`，输送面与端口精准对齐 `y = 0.900`，零悬空零件 |
| **3** | **`TOP` 俯视正交视图** | 进料通道、成型/理料/装箱/出料中心线对齐准确，分体链条槽/门架间距无交叉穿模 |
| **4** | **`L2R ↔ R2L` 流向镜像切换** | 无黑面/反面剔除、HMI 文字不镜像倒置、所有滚筒/压轮/横封刀/传送方向同步反转、`ports[]` 箭头正确翻转 |
| **5** | **`Explode = 100%` 爆炸视图** | 所有子装配体沿真实拆装轴分离、无任何部件穿入 `y < 0` 地下、全部 `SpecPin3D` 随部件精准跟随 |
| **6** | **极限参数扫描（Min & Max）** | 将产品尺寸/罐径/阵列 `C×R×L` 分别推至最小值与最大值，并切换模式（如 Smart Belt/Lug、Rotary/Box-Motion、Top/Side）与剖视角（`0° / 135° / 180°`），全程零穿模、零浮空件、零 `NaN` |
| **7** | **`0.5×` 慢放运动学核验** | 滚筒/膜卷/压轮转向与物流完全一致；推指在进成型器前下潜；龙门杆不穿顶梁；折盖不撞抓头/推板；刀口精准切在物料间隙中点 |
| **8** | **一键导出 4-View + OEM 参考抽屉校验** | `Top / Iso / Front / Side` 四视图均无黑屏/裁边；`OEM Refs` 抽屉在常规与演示模式下均可正常开关并展示 2–3 条纯外链（零 `iframe` 嵌入） |
