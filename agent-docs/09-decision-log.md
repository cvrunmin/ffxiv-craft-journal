# 09 — 決策記錄（含已被推翻的做法）

只記「為什麼這樣做」與「哪些做法已經被推翻」，避免後人把舊方案重新發明一次。
日期是決策當下的大約時間；細節見對應章節。

| 時間 | 決策 | 理由／狀態 |
| --- | --- | --- |
| 2026-11 | 採單執行緒 wasm（不開 `SharedArrayBuffer`） | GitHub Pages 不能自訂 `COOP`/`COEP` 標頭；**現行** |
| 2026-11 | 純靜態、hash 路由、`base: "./"` | 子路徑部署、重新整理不 404；**現行** |
| 2026-11 | pnpm + `node-linker=hoisted` | pnpm 預設 symlink 會讓 Vite 找不到 `rolldown`；**現行** |
| 2026-11 | TypeScript 固定 6.0.3 | TS7 的原生平台套件在 pnpm 下裝不起來；**現行** |
| 2026-11 | `sheets/`、`schemas/` 不進 git；`public/data/` 進 git | 原始資料 32 MB 且可重生；前端建置不依賴 CSV；**現行** |
| 2026-11 | 配方頁與宇宙探索頁分成兩個頁面 | 資料與篩選邏輯完全不同；**現行**（現在掛在「製作筆記」子頁籤下） |
| 2026-11 | 配方頁預設每頁 10 筆，可選 10／20／50 | 使用者指定；**現行** |
| 2026-11 | 宇宙探索用 chips、不用下拉；星球＋職業必選 | 使用者指定「一次顯示全部」；**現行** |
| 2026-11 | 不引入社群採集座標 | 使用者明確禁止；**現行** |
| 2026-12 | 筆記類型改用 `RecipeNotebookList` + `NotebookDivision` | 舊版用 `SecretRecipeBook`／`CollectableMetadataKey` 自訂 7 類（normal/secret/collectable/delivery/restoration/jobQuest/cosmic）**已推翻** |
| 2026-12 | NotebookDivision 對應：每個 division 固定 8 列 | 最初照「AllowedCraftTypes 的 true 數量累加」**已推翻**（秘笈第11卷錯位）；見 04 |
| 2026-12 | `CraftOpeningLevel = 255` 的分組不顯示、不篩選 | 使用者決定；仍然佔 row、仍影響對應 |
| 2026-12 | 同分類同名 division 合併 | 職業故事的三組各拆 3 個，遊戲裡是同一玩法 |
| 2026-12 | 名稱含「其他」的項目排最後（含「其他」分類） | 使用者指定；秘笈：其他在秘笈最後 |
| 2026-12 | 重建伊修加爾德依 `DisplayPriority` 排序（第四期優先） | 對齊遊戲；其他分組維持等級排序 |
| 2026-12 | 導覽列改三個頂層項目（製作筆記／採集筆記／玩具箱） | 使用者提供參考圖；宇宙探索收進「製作筆記」子頁籤 |
| 2026-12 | 亮色為預設，跟隨系統切暗色；暗色導覽列用深綠 | 使用者要求；**現行** |
| 2026-12 | 引入 FFXIV Lodestone 字型處理 PUA | 任務名稱的等級同步圖示原本是豆腐（U+E0BE） |
| 2026-12 | 截圖驗證用 headless Edge + CDP | Chrome 在沙箱啟動失敗（mojo 具名管道）；Edge 需 `danger-full-access` |
| 2026-12 | WSL 改用 Playwright 的 `chrome-headless-shell` + CDP，`workspace-write` 即可 | 上述限制是 Windows 沙箱專有；Linux 零核准實測就通過（見 06 A 節） |
| 2026-12 | WSL 用 Linux pnpm 重裝 `node_modules`（`COREPACK_HOME=.cache/corepack`） | 原本是 Windows 安裝的原生綁定，Linux 起不來；Windows 端要用時再重裝 |
| 2026-12 | `docs/screenshots/` 換成 WSL 版截圖 | 使用者指定覆蓋；畫面內容與 Windows 版一致，只有字型渲染略有差異 |
| 2026-12 | 動作表合併 `CraftAction`（29）＋`Action` buff（7），過濾 `ClassJob = -1` | 廢棄列（201）與 8 職業副本會污染動作面板；效果數值仍交給 raphael；**現行** |
| 2026-12 | 模擬器 v1 不做「失敗診斷」訊息 | 使用者認為現階段不需要；先做狀態列與最終結果，診斷以後再說；**現行** |
| 2026-12 | HQ 數值 = `BaseParamValue` + `BaseParamValueSpecial`，special 依 `BaseParamSpecial` 對位 | 工具類的兩個陣列索引不同；`items.json` 直接輸出 `statsHq`；**現行** |
| 2026-12 | 魔晶石表格：普通位＋第一個禁忌位列雙數型號，其餘禁忌位列單數 | 使用者規格；`materia.json` 有 grade，前端 `materiaTiersForSlot` 過濾；**現行** |
| 2026-12 | 部位名稱硬編碼為 12 個（主手…右指／左指），資料的戒指仍是 `ring` | 找不到可以直接用的名稱表；UI 兩個戒指槽共用 `ring`；**現行** |
| 2026-12 | 配裝器左右各六槽、無人物模型；`GearBuilder` 做成受控元件 | 使用者指定版面；資料由 `GearPage` 載入，之後模擬頁可重用；**現行** |
| 2026-12 | 另出 `gear-items.json`（2,227 件）給配裝器 | 避免配裝頁載入 3 MB 的 `items.json`；含 jobs、NQ/HQ、caps；**現行** |
| 2026-12 | 配裝器加職業等級、HQ 預設（`.hq-mark`）與每職 localStorage | 使用者指定；配置存 `ffxiv-craft-journal.gear.v1`；HQ 用 `statsHq`；**現行** |
| 2026-12 | 魔晶石改用屬性×型號矩陣；達上限才灰，超上限仍可選 | 使用者指定；矩陣比逐階列表緊湊；session cache 保留換裝前的鑲嵌；**現行** |
| 2026-12 | 魔晶石加「依鑲嵌位過濾型號」toggle（預設開），型號由大至小 | 關閉時顯示全部可用型號；矩陣欄位依 grade 降序；**現行** |
| 2026-12 | 裝備選擇器加 iLvl 範圍；角色基礎 CP 180／GP 400 | 預設 100 級 560–750（上一個 10 級區間最小 iLvl）；base 計入 `gearTotals`；**現行** |
| 2026-12 | 魔晶石依 iLvl 限制，禁忌第二槽後加貳／肆型 | 魔晶石只能鑲在 iLvl ≥ 自己的裝備；能工巧匠摘要只顯示三項（GP 400 留在 totals）；**現行** |
| 2026-12 | 模擬頁接 raphael-sim v0.29.3 wasm（自製 C ABI，不用 wasm-bindgen） | 單執行緒、無 COOP/COEP；`alloc/simulate/dealloc` JSON；**現行** |
| 2026-12 | 模擬頁配方另出 `sim-recipes.json` | 搜尋頁維持 1.8 MB；模擬頁載 5.5 MB；**現行** |
| 2026-12 | 角色數值抽到 `character.ts`，GearPage／SimPage 共用 | 配裝、手動、專家、食藥同一份狀態；舊 `gear.v1` 會遷移；**現行** |
| 2026-12 | 模擬器改由配方／WKS 列連結進入，不再是頁籤 | 使用者指定；`#/craft/sim/<id>`；**現行** |
| 2026-12 | 專家之證 +20 作業／+20 加工／+15 CP；食物／藥水用 relative+max | 與遊戲公式一致；**現行** |
| 2026-12 | 模擬頁加「手動模擬／自動求解」模式 | 使用者要求兩種模式；**現行** |
| 2026-12 | 求解器編單執行緒 wasm，Worker 執行 | GitHub Pages 無 COOP/COEP；web-time stub；取消用 terminate；**現行** |
| 2026-12 | 求解目標 HQ／只求過／指定品質 | HQ 與只求過允許非最大品質；指定品質嚴格；**現行** |
| 2026-12 | HQ 材料初始品質＝maxQuality × materialFactor × HQ iLvl／總 iLvl | 求解與模擬都先扣初始品質；**現行** |
| 2026-12 | 自動求解移到「動作」面板切換 | 不再另開頁籤；手動／自動共用角色與配方；**現行** |
| 2026-12 | 求解 checkbox 顯示不可用原因 | 掌握需 Lv.65 職業任務；專心 86／快速 96／神速 80＋配方低 10 級；**現行** |
| 2026-12 | 材料區改成碎晶在上、其餘素材普通/HQ 分配 | 不可 HQ 只顯示普通；**現行** |
| 2026-12 | 製作狀態橫跨內容寬度，手法／巨集在動作右側 | 自動求解仍保留手法／巨集；**現行** |
| 2026-12 | 求解 checkbox 原因放第二行 | 掌握固定顯示 Lv.65 職業任務；**現行** |
| 2026-12 | 求解結果顯示在狀態列與右側手法／巨集 | 不再另開結果區塊；steps 自動套用；無套用按鈕；**現行** |
| 2026-12 | 材料列改成普通／優質按鈕；欄位標題兼全部切換 | 不再有全部 HQ／清除按鈕；**現行** |
| 2026-12 | 配方難度／品質／耐久移到名稱第三行 | 移除左側配方目標卡片；進展改稱難度；**現行** |
| 2026-12 | 作業／加工不足時顯示警告但仍可模擬 | 使用 Recipe 必要作業／加工；**現行** |
| 2026-12 | 配方名旁加繁中市場工具連結 | 可交易成品才顯示；新分頁；名稱 encode；**現行** |
| 2026-12 | 材料點擊開來源 popup（製作／採集／市場） | 以 recipes 反查製作、gathering.items 查採集、isUntradable 查市場；無來源給建議；**現行** |
| 2026-12 | 三無素材套用來源規則 | 友好部族 140、釣魚 4、WKS 12、雜貨商人 36、任務 51、工票 16、FATE 2、軍票／同盟徽章 8、鯰魚精商人 1；remaining 0；**現行** |
| 2026-12 | 手動模式不再加專家之證屬性 | 方便直接抄遊戲角色數值；專家之證只解鎖動作；**現行** |
| 2026-12 | 模擬頁配裝器改 6×2 圖示格、點擊開詳情 | 使用者指定；compact GearBuilder 只顯示圖示；**現行** |
| 2026-12 | 食物／藥水選項顯示屬性加成 | 選項含目前 base 的實際加成＋百分比／上限，選中後顯示 NQ/HQ；**現行** |
| 2026-12 | 食物／藥水下拉按 iLvl 降冪 | 選項前顯示 iLvl；同 iLvl 以名稱排序；**現行** |
| 2026-12 | 配方列表整列可點進模擬，不再有「模擬」連結 | 使用者指定；`<a class="result-row">`；**現行** |
| 2026-12 | 模擬頁「返回」用 history.back | 不再提供第二個配方搜尋；直接開 `#/craft/sim` 只顯示引導；**現行** |
| 2026-12 | WKS 任務列展開配方，再點配方進模擬 | `search-wks.json` 直接帶配方物件；任務 summary 可鍵盤操作；**現行** |
| 2026-12 | 採集筆記排除 T1、保留雲冠群島 Diadem | `TerritoryType = 1`（任務／活動／舊 Diadem）跳過；901／929／939 保留，因為是有效內容；釣魚（type 5）仍未收；**現行** |
| 2026-12 | 隱藏失效的「重建伊修加爾德」開放世界點 | `GatheringSubCategory.FolkloreBook` 以「重建伊修加爾德」開頭但地圖不是雲冠群島的點（148 點）跳過；雲冠群島內的保留；**現行** |
| 2026-12 | 採集筆記加筆記篩選與父地圖分組 | 筆記用 `GatheringSubCategory.FolkloreBook`（列 2000 起，`Division` 分組）；地圖用 `PlaceNameRegion` 作 optgroup；**現行** |
| 2026-12 | 採集頁加 `\ue0db` ET 時鐘 | 用 `eorzeaHours`／`formatEtNow`；時間前綴 U+E0DB；**現行** |
| 2026-12 | 採集物不再顯示 HQ | 遊戲已移除採集物 HQ；詳情頁只顯示 iLvl 與地點數；**現行** |
| 2026-12 | 採集點地圖用 ExportedGatheringPoint + Map | 世界 X/Y 用 MapCoordinates pixel 公式；遊戲座標與圖片百分比分開（`imageX/imageY`）；xivapi `/asset/map/<Map.Id>`；929／939 fallback a2fx/00；只顯示、不導航；**現行** |
| 2026-12 | 採集搜尋另出 `gathering-items.json`（1,008 筆） | 列表頁不載 3.0 MB 的 `items.json`；索引約 315 KB；**現行** |
| 2026-12 | 採集鬧鐘用頁內提示＋音效，開窗前 3 分鐘 | 使用者指定不要瀏覽器 Notification；`GatheringAlarmHost` 掛在 `App`，跨頁運作；沒有後端；**現行** |
| 2026-12 | 採集搜尋排序對齊 GatheringNotebook | 一般素材先按等級；筆記素材按 `GatheringSubCategory.Division` → `GatheringType` 0–3 → row id；**現行** |
| 2026-12 | 遊戲內鬧鐘指令用 ET + `rp` | `/alarm "..." et rp HHMM 3 se04`，每個時窗一行；Lodestone 寫「hourly」是錯的，實測是每到該 ET 時間響一次；**現行** |
| 2026-12 | 傳說採集點只顯示時間窗、不顯示天氣 | `GatheringPointTransient` 沒有天氣需求；不引入外部天氣資料；**現行** |

## 被推翻／不要再用的做法

1. **用 `SecretRecipeBook` 判斷秘笈**：分類一律看 `RecipeNotebookList`；`SecretRecipeBook` 只用來顯示書名。
2. **用 `CollectableMetadataKey` 分收藏品／老主顧／職業任務**：同上，已被 division 取代。
3. **AllowedCraftTypes 數量 = 佔用列數**：錯，固定 8 列（見 04 第 3 節）。
4. **在列表頁載入完整 `recipes.json` / `items.json`**：5.4 MB / 3.0 MB，只載 `search-*.json`。
5. **`localhost:5173` 截圖**（Windows）：那台機器上常是 IPv6-only，請用 `127.0.0.1` 另開 port。
6. **把 `dsh_browser_open` 指向 localhost**（Windows）：不支援，會被 quarantine；走 CDP。
7. **在 WSL 共用 Windows 的 `node_modules`**：原生綁定平台不同；各環境各自 `pnpm install`。

## 還沒決定的事

見 [08-conventions.md](08-conventions.md) 的「待決事項」（`manifest.generatedAt`、傳承錄是否開放、詳情頁與求解器 UI、採集頁深度、玩具箱內容、404/OG、jsdom 測試）。
