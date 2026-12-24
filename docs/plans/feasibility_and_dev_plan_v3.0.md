# Process-Simulator 开发蓝图 v3.0（Final Executable Plan）

> 仓库：[Process-Simulator-](https://github.com/NERO19730/Process-Simulator-)
> 首期交付顺序：**Slice #1 Horizontal Flow Wrapper (HFFS)** → **Cloudflare Pages 首次上线验证** → Slice #2 Biodigester → Slice #3 Case Packer → 产线串联 & Sheets 同步。

---

## 1. 最终锁定决策（Locked Decisions）

| 维度 | 锁定方案 |
| :--- | :--- |
| **首个纵向切穿设备（Slice #1）** | **Horizontal Flow Wrapper（HFFS 卧式枕式包装机）**，先打穿并上线 Cloudflare Pages 验证全部架构与视觉手感 |
| **其余 MVP 设备** | Slice #2 **Biodigester（生物厌氧消化罐）**；Slice #3 **Case Packer（自动装箱机）** |
| **3D 视觉美学** | **CAD Technical Illustration 工程技术插画风**：低饱和浅灰/白底 + 清晰功能色编码 + 结构件锐利轮廓描边（`EdgesGeometry`），**0 KB 贴图/外部 HDR 资产** |
| **视角与交互** | 1 套程序化 **Three.js / R3F v9（WebGL 2）** 3D 场景 + **自由轨道拖拽缩放** + **14 视角交互式 ViewCube（6 正交面 + 8 等轴测角）**平滑吸附 + 正交/透视一键切换 |
| **核心差异化能力** | **爆炸图滑块（Exploded View 0%–100%）** + **剖视/防护罩透明度** + **反向选型（单向 Solver 模式）** + **一键导出 CAD 四视图工程拼版图（Top/Front/Side/Iso + 外廓尺寸 + Title Block）** |
| **架构与扩展原则** | **轻量声明式 Spec（尺寸/端口/标注/爆炸偏移）+ 纯 TypeScript 运动学（`update(simTime, params)`）**；强制 `1 unit = 1 meter` 与标准 `ports[]` 端口契约，为后续多机产线串联零返工铺路 |
| **语言与单位** | **EN（默认） / ZH** 双语；**Metric（默认） / Imperial** 双单位即时换算 |
| **分享、存储与托管** | 无登录纯前端 + URL 参数快照分享；**托管目标：Cloudflare Pages**（`dist/` + `public/_redirects`，由 GitHub Actions 通过 Wrangler 在校验与构建通过后自动上传发布）；Google Drive 作为工程参考与导出归档盘，Sheets 同步留作构建期单向脚本 |

---

## 2. 12 条强制防坑工程铁律（Non-Negotiable Guardrails）

所有代码编写与 Code Review 必须严格遵守以下规则：

1. **禁止过度抽象 DSL**：参数/端口/爆炸偏移/标注用强类型 TS 对象，机械运动时序直接写纯 TS 函数；3 台设备跑通前不做万能表达式解析器。
2. **纵向切穿优先（Vertical Slice First）**：先把 `Flow Wrapper` 做到能拿去开会并发布到 Cloudflare Pages，再复制展开第 2、3 台。
3. **禁止负缩放镜像（`scale.x = -1`）**：严禁对 3D 根节点做负缩放；一律用显式 **`flowSign = direction === 'L2R' ? 1 : -1`** 驱动位置 `x * flowSign`、纹理 UV 滚动方向、运动轨迹与端口朝向。
4. **禁止用脆弱 `ClippingPlane` 硬切封闭薄壳**：后续 `Biodigester` 半剖改用 `LatheGeometry` / `CylinderGeometry` 的 `thetaLength` 参数 + **实心壁厚截面封板（Cap Mesh）**，零纸片穿帮。
5. **描边克制与透明正确排序**：`EdgesGeometry` 仅用于刚性箱体/机架/法兰环，曲面使用较高阈值角度（`28°–40°`）；透明安全罩/包装膜强制 `depthWrite: false` 并控制 `renderOrder`。
6. **视觉最小厚度 & 动态相机裁切**：计算层使用真实物理尺寸（m / mm），渲染层保证薄膜/缝隙有最小可见厚度；根据当前机器包围盒动态设置 `near = radius * 0.05`、`far = radius * 10`，杜绝 Z-fighting。
7. **爆炸图防穿地 & 标注跟随**：爆炸偏移遵循真实装配轴且满足 `y ≥ 0`；**所有 `<Html>` 规格 Pin 必须挂为目标子部件的 Child Mesh**，跟随爆炸与方向自动移动。
8. **纯函数 `simTime` 驱动 & 帧间隔钳制**：每帧运动均为 `simTime` 的确定性函数，直接修改 `ref.current`（绝不在 React `useState` 存帧坐标）；`delta` 强制 `Math.min(delta, 0.05)`。
9. **单向 Solver 模式防无解/NaN**：反向选型提供清晰互斥的单向模式（不搞自由多变量乱锁）；所有求解结果经过范围钳制与 `Zod` 校验，超典型范围仅显示柔和警告徽章。
10. **单 WebGL Context 离屏合成 4-View Sheet**：全局永远只保留 **1 个 `<Canvas>`**；导出四视图拼版时复用同一 Renderer 逐一离屏渲染并立即绘制到 2D `<canvas>`，由 2D Canvas 绘制尺寸箭头、标号和 Title Block（不常开 `preserveDrawingBuffer: true`）。
11. **首屏轻量化与离线可用**：**0 外部 HDR CDN**（使用 `<Lightformer>` 程序化棚拍光）；**0 打包中文字体**（使用系统无衬线字体栈）；设备模块 `React.lazy()` 按需加载，Vite `manualChunks` 拆分 `three` 依赖。
12. **Google Sheets 构建期单向拉取**：线上 Cloudflare Pages 永远不直连 Google API；Sheets 仅作为后续开发期脚本校验并生成静态 JSON 的源头。

---

## 3. Slice #1 详细规格：Horizontal Flow Wrapper (HFFS)

> 物理比例：**`1 unit = 1 meter`**，输送带顶面标准基准高度 **`deckHeight = 0.90 m`**，整机默认占地约 **`4.2 m (L) × 1.1 m (W) × 1.9 m (H)`**（会随参数小幅合理缩放或保持典型比例并实时更新外廓尺寸指标）。

### 3.1 参数定义与反向选型（Solver Modes）

| 参数 | 类型 / 范围 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `flowDirection` | `'L2R' \| 'R2L'` | `'L2R'` | 通过 `flowSign (+1 / -1)` 安全翻转全机物流与进出料端口 |
| `solverMode` | `'bySpeed' \| 'byShiftOutput'` | `'bySpeed'` | **单向反向选型**：给定机器速度算班产 ↔ 给定目标班产（packs / 8h）反推所需速度 |
| `speedPpm` | `20 – 300 packs/min` | `120` | 包装速度（`byShiftOutput` 模式下自动求解并只读展示） |
| `targetShiftPacks` | `9,600 – 144,000` | `57,600` | 目标 8 小时产量（假定 100% 理论或配合可选 `efficiencyPct` 系数） |
| `productLength` | `60 – 300 mm`（`2.4 – 11.8 in`） | `140 mm` | 产品长度 |
| `productWidth` | `30 – 160 mm`（`1.2 – 6.3 in`） | `70 mm` | 产品宽度 |
| `productHeight` | `10 – 80 mm`（`0.4 – 3.1 in`） | `35 mm` | 产品高度 |
| `sealStyle` | `'pillow' \| 'gusseted'` | `'pillow'` | 枕式标准封口 / 折角示意 |
| `efficiencyPct` | `50% – 100%` | `85%` | OEE / 综合效率估算系数（用于现实产能提示） |
| `guardOpacity` | `0% – 100%` | `28%` | 透明聚碳酸酯防护罩透明度 |
| `filmOpacity` | `0% – 100%` | `55%` | 包装膜透明度（调低可清晰观察成型器内的产品包裹过程） |
| `explode` | `0% – 100%` | `0%` | 爆炸图拆解滑块 |

### 3.2 实时派生指标与核心公式（`formulas.ts` + Vitest 全覆盖）

- **节距（Bag Pitch / Cut-off Length）**：
  $$P_{\text{cut}} = L_{\text{prod}} + 2 H_{\text{prod}} + 2 L_{\text{endSeal}} \quad (\text{默认 } L_{\text{endSeal}} = 15\text{ mm})$$
- **膜耗线速度（Film Web Speed）**：
  $$v_{\text{web}} = \frac{R \times P_{\text{cut}}}{1000} \quad (\text{m/min})$$
- **单包节拍（Cycle Time）**：
  $$t_{\text{cycle}} = \frac{60}{R} \quad (\text{s/pack})$$
- **所需最小卷膜展开宽度（Approx. Film Width）**：
  $$W_{\text{film}} \approx 2(W_{\text{prod}} + H_{\text{prod}}) + W_{\text{finSeal}} \quad (\text{默认 } W_{\text{finSeal}} = 25\text{ mm})$$
- **有效班产（Effective Shift Output, 8h）**：
  $$Q_{8h} = R \times 60 \times 8 \times \eta$$
- **超界提示（Soft Warnings）**：当 `speedPpm > 220` 时提示高速伺服/热封停留时间注意；当 `productLength` 接近上下限时提示模具/导槽换型。

### 3.3 子装配体、爆炸轴与标准端口（Subassemblies & `ports[]`）

| 序号 | 子装配体 | 视觉功能色 | 爆炸偏移方向（严守 `y ≥ 0`） | 关键运动 |
| :--- | :--- | :--- | :--- | :--- |
| ① | **Machine Frame & Cabinet**（机架与电控箱底座） | 浅冷灰金属 `#CBD5E1` + 深灰描边 | 原位固定（`[0,0,0]`） | 静止 |
| ② | **Infeed Lug Conveyor**（推杆链条进料线） | 蓝灰皮带 + 琥珀推齿 `#D97706` | 向外侧/进料端 `-flowSign * 0.45, 0, 0` | 拨齿与待包装产品按 `simTime` 严格同步推进 |
| ③ | **Film Unwind Roll & Dancer Rollers**（卷膜放卷与张力辊） | 半透明天蓝膜卷 `#38BDF8` | 向上 `0, +0.42, 0` | 膜卷角速度与 $v_{\text{web}}$ 联动旋转 |
| ④ | **Forming Box (Shoulder)**（可调成型器） | 抛光钢灰 `#94A3B8` | 向上偏前 `0, +0.28, +0.28` | 膜带沿曲线包裹产品过渡 |
| ⑤ | **Fin-Seal Wheel Assembly**（纵封滚轮组） | 铜橙热封轮 `#EA580C` | 向前 `0, 0, +0.38` | 上下滚轮反向匀速转动 |
| ⑥ | **Rotary End-Seal Crimpers & Knife**（旋转横封切刀） | 警示橙红热封钳 `#DC2626` | 向上 `+0.22` + 前 `+0.20` | 与进料推齿 **1:1 相位同步** 旋转闭合切袋 |
| ⑦ | **Discharge Conveyor**（出料输送带） | 食品蓝皮带 `#2563EB` | 向出料端 `+flowSign * 0.45, 0, 0` | 已封口枕式袋匀速输出 |
| ⑧ | **Safety Guarding (Interlocked PC)**（联锁透明防护罩） | 半透明青蓝 `#BAE6FD` | 向上抬起 `0, +0.62, 0` | 可独立调节透明度 |
| ⑨ | **HMI Swing Arm**（悬臂触控屏） | 深岩灰 `#334155` + 亮青屏 | 向后上方 `0, +0.25, -0.35` | 静止（屏幕贴简单动态趋势/方向示意） |

**标准端口契约（`ports[]` — `L2R` 为基准，随 `flowSign` 自动镜像）**：
- `inlet`：`position: [-2.1 * flowSign, 0.90, 0]`，`direction: [-flowSign, 0, 0]`，`media: 'unwrapped_product'`
- `outlet`：`position: [+2.1 * flowSign, 0.90, 0]`，`direction: [+flowSign, 0, 0]`，`media: 'wrapped_pack'`

### 3.4 行业预设场景（Presets）
1. **Bakery / Snack Bar（高产能饼干/能量棒）**：`180 packs/min`，`140 × 55 × 28 mm`，`85%` 效率
2. **Pharma Blister Overwrap（制药泡罩外包）**：`80 packs/min`，`115 × 70 × 22 mm`，`90%` 效率
3. **Low-Speed Commissioning（低速调试观察）**：`25 packs/min`，`0.5×` 慢放，防护罩 15% / 薄膜 45%

---

## 4. 目录结构（精简务实版）

```text
Process-Simulator-/
├── public/
│   └── _redirects                      # Cloudflare Pages SPA fallback
├── src/
│   ├── core/
│   │   ├── types.ts                    # 设备定义、端口契约、ViewPreset、单位与语言类型
│   │   ├── views.ts                    # ViewCube 14 视角（6 正交面 + 8 等轴测角）向量定义
│   │   ├── units.ts                    # Metric ↔ Imperial 换算与格式化
│   │   ├── i18n.ts                     # EN (默认) / ZH 强类型双语词典
│   │   ├── store.ts                    # Zustand 全局状态
│   │   └── urlState.ts                 # URL 参数序列化/反序列化（可分享快照）
│   ├── primitives3d/
│   │   ├── materials.ts                # Technical Illustration 无贴图材质系统
│   │   ├── TechnicalMesh.tsx           # 统一带克制 EdgesGeometry 描边与透明度控制的封装
│   │   └── FlowArrow3D.tsx             # 物流方向 3D 指示箭头
│   ├── components/
│   │   ├── viewport/
│   │   │   ├── SceneViewport.tsx       # 单例 R3F Canvas + 动态 near/far + 棚拍 Lightformer
│   │   │   ├── ViewCube.tsx            # 14 视角交互式 ViewCube（6 面 + 8 角热区）
│   │   │   └── ExportSheet.ts          # 单 Renderer 离屏 4-View 工程拼版图生成器
│   │   └── studio/
│   │       ├── Header.tsx              # 标题、设备切换、EN/ZH、Metric/Imperial、分享、导出
│   │       ├── ControlPanel.tsx        # 参数输入、Solver 切换、预设、剖视/爆炸滑块
│   │       ├── MetricsBar.tsx          # 底部/顶部实时派生指标卡片 + 软警告徽章
│   │       ├── PlaybackBar.tsx         # 播放/暂停/倍速/L2R↔R2L/正交↔透视/演示模式
│   │       └── SpecInspector.tsx       # 选中部件后的中英规格卡片
│   ├── equipment/
│   │   ├── registry.ts                 # 设备注册中心（支持 React.lazy 按需加载）
│   │   └── flow-wrapper/               # Slice #1 完整纵向切片
│   │       ├── schema.ts               # 参数边界、默认、presets、ports、explode 向量
│   │       ├── formulas.ts             # 正/反向选型计算公式 + 软警告
│   │       ├── specs.ts                # 6–9 个部件 EN/ZH 规格说明、材质与沟通误区
│   │       ├── FlowWrapperScene.tsx    # 3D 参数化装配 + 纯 simTime 同步运动学
│   │       └── __tests__/formulas.test.ts
│   └── App.tsx
├── .github/workflows/ci.yml            # tsc + vitest + vite build + Wrangler Pages 自动发布
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts                      # manualChunks 拆分 three / r3f
```

---

## 5. 分阶段交付里程碑

```mermaid
flowchart LR
    S1["Phase 0 + Slice #1\n骨架 + ViewCube 14视角\n+ Flow Wrapper 3D\n+ 4-View 导出 + CI"] --> CF["首次上线\nCloudflare Pages\n(真实可分享 URL)"]
    CF --> S2["Slice #2\nBiodigester\n(实心 thetaLength 半剖\n+ 气泡 + HRT 反向选型)"]
    S2 --> S3["Slice #3\nCase Packer\n(Top/Side Load 切换\n+ 阵列编组)"]
    S3 --> P4["Phase 4\n端口吸附产线串联\n+ Google Sheets 同步脚本"]
```

### Phase 0 + Slice #1（当前下一步 — 立即执行）
- **交付物**：
  1. 初始化 Vite + React 19 + TypeScript + Tailwind + R3F v9（WebGL 2）+ `@react-three/drei` + `gsap` + `zustand` + `zod` + `vitest` + `lucide-react`。
  2. 完成 Technical Illustration 渲染基底、14 视角 ViewCube、正交/透视切换、EN/ZH + Metric/Imperial 切换、URL 快照分享、演示模式（Presentation Mode）。
  3. 完整交付 **Horizontal Flow Wrapper** 3D 可交互模型（含 `L2R/R2L` 严格 `flowSign` 镜像、横封刀 1:1 相位同步、透明膜/防护罩、爆炸图、6+ 规格 Pin、正/反向选型、3 行业预设）。
  4. 完成 **一键导出 4-View 工程拼版图（PNG）**（单一 WebGL Renderer 离屏合成 + 2D Canvas 尺寸线与 Title Block）。
  5. 配置 `public/_redirects`、Vite chunk 拆分、GitHub Actions CI 及 `Vitest` 单元测试（公式、公英制、ViewCube 14 向量、URL 编解码）。
- **验收标准**：
  - `npm run build`、`tsc --noEmit`、`vitest run` 全部通过；
  - 浏览器实测：14 个 ViewCube 热区切换丝滑准确、`L2R/R2L` 无黑面/无倒字、爆炸图不穿地且 Pin 跟随、4-View 导出图清晰无黑屏；
  - 推送至 GitHub `main` 且 CI（`typecheck` / `vitest` / `build`）全部通过后，由 GitHub Actions 通过 Wrangler 直接上传 `dist/` 自动部署至 **Cloudflare Pages**（已关闭 Cloudflare 原生 Git 自动构建以避免重复打包）。

### Slice #2 & Slice #3（复刻成功模板）
- **Biodigester**：重点验证 `thetaLength` 实心半剖罐体 + 4 层介质 + `InstancedMesh` 沼气泡 + `Volume ↔ HRT` 反向选型。
- **Case Packer**：重点验证 `Top-Load / Side-Load` 切换 + `C×R×L` 动态编组阵列 + 开箱折盖时序。

### Phase 4（生态复利）
- 基于已埋好的 `ports[]` 和 `1u = 1m` 引入 `@xyflow/react` 或 3D 吸附式简易产线拼接（自动标红瓶颈工位）；
- 接入 Google Sheets 构建期单向参数母表同步脚本。
