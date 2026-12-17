# 尼康 Z 与索尼 E 原厂摄影镜头

核对日期为 2026 年 12 月 17 日。游戏使用尼康 Z 9 与索尼 α1 II 两款全画幅机身。以下数据用于模拟视角与器材重量。镜头清单保留官网有规格的旧款和新款，不代表各地均有现货。

## 机身

| 机身与官网 | 传感器（mm） | 宽 × 高 × 深（mm） | 裸机（g） | 含电池和存储卡（g） |
| --- | --- | --- | ---: | ---: |
| [尼康 Z 9](https://imaging.nikon.com/imaging/lineup/mirrorless/z_9/) | 35.9 × 23.9 | 149 × 149.5 × 90.5 | 1160 | 1340（双卡） |
| [索尼 α1 II / ILCE-1M2](https://www.sony.jp/ichigan/products/ILCE-1M2/spec.html) | 35.9 × 24.0 | 136.1 × 96.9 × 82.9 | 658 | 743 |

## 收录和更新

- [尼康全球 Z 卡口目录](https://imaging.nikon.com/imaging/lineup/lens/z-mount/)收录的 50 款摄影镜头均在 `nikon.json`，含 43 款 FX 和 7 款 DX。SE 和第二代镜头分别保留。
- [索尼日本 E 卡口焦距目录](https://www.sony.jp/ichigan/lens/e-map/)列出 83 款。另对照[索尼美国 E 卡口兼容表](https://www.sony.com/electronics/support/articles/DITU26200501)，补入 [E PZ 18-110mm F4 G OSS](https://www.sony.jp/ichigan/products/SELP18110G/spec.html)。`sony.json` 合计 84 款，含 61 款全画幅和 23 款 APS-C。索尼原厂 ZA 系列按官方型号收录。
- 不单列转接环、附加镜、外接增倍镜和电影专用 T 值镜头。索尼 FE C 16-35mm T3.1 G 属于最后一类。机身使用的全画幅镜头与同卡口小画幅镜头均可选。
- 更新时先查上面的品牌目录，再用下表中的单品规格逐项核对。保存已有 `id`，同一品牌内不得重复。若变更型号，另建条目，避免旧照片对应到其他镜头。尼康和索尼分别保留旧的 `zoom`、`640`、`663`。尼康另有 `863`。索尼的 400–800mm 属于变焦镜头，使用 `sel400800g`。
- 核对 `min ≤ max`、`f ≤ endF`，定焦两端都相等。所有尺寸、重量应为正数，无法从官网确认的尺寸或重量保留 `null`。本次收录的镜头数据完整。
- `min`、`max` 为原生焦距（mm），`f`、`endF` 为两端最大光圈的 F 数。DX 与 APS-C 采用 `crop = 1.5`，其余采用 1。计算等效视角时只乘一次裁切系数。变焦中段的光圈变化、鱼眼投影和微距对焦时有效光圈的变化未纳入此表。
- `diameter`、`length` 分别取最大外径与标称长度（mm）。`weight` 为镜头质量（g），同一规格页提供多组数值时取不含可拆脚架环的数值。尼康 70-200mm f/2.8 VR S II 采用拆下脚架环和保护盖后的 998 g。尼康 180-600mm 采用规格栏不含脚架环的 1955 g。索尼鱼眼的外径与长度另查[索尼美国尺寸表](https://www.sony.com/electronics/support/lenses-e-mount-lenses/sel814g/specifications)确认。
- 尼康内置 TC 镜头的数据取增倍镜关闭时的原生参数。开启 1.4× 后，400mm f/2.8 变为 560mm f/4，600mm f/4 变为 840mm f/5.6，120–300mm f/2.8 变为 168–420mm f/4。索尼 FE 100mm F2.8 STF GM OSS 的透光量标为 T5.6，表中保留标称 F2.8。

## 尼康单品规格

| 游戏 ID | 画幅 | 原厂镜头与规格链接 |
| --- | --- | --- |
| `zoom` | FX | [NIKKOR Z 180-600mm f/5.6-6.3 VR](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_180-600mmf56-63_vr/) |
| `640` | FX | [NIKKOR Z 600mm f/4 TC VR S](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_600mmf4_tc_vr_s/) |
| `663` | FX | [NIKKOR Z 600mm f/6.3 VR S](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_600mmf63_vr_s/) |
| `863` | FX | [NIKKOR Z 800mm f/6.3 VR S](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_800mmf63_vr_s/) |
| `z400f28` | FX | [NIKKOR Z 400mm f/2.8 TC VR S](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_400mmf28_tc_vr_s/) |
| `z400f45` | FX | [NIKKOR Z 400mm f/4.5 VR S](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_400mmf45_vr_s/) |
| `z100-400f45` | FX | [NIKKOR Z 100-400mm f/4.5-5.6 VR S](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_100-400mmf45-56_vr_s/) |
| `z28-400f4` | FX | [NIKKOR Z 28-400mm f/4-8 VR](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_28-400mmf4-8_vr/) |
| `z120-300f28` | FX | [NIKKOR Z 120-300mm f/2.8 TC VR S](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_120-300mmf28_tc_vr_s/) |
| `dx50-250f45` | DX | [NIKKOR Z DX 50-250mm f/4.5-6.3 VR](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_dx_50-250mmf45-63_vr/) |
| `z70-200f28` | FX | [NIKKOR Z 70-200mm f/2.8 VR S](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_70-200mmf28_vr_s/) |
| `z70-200f28ii` | FX | [NIKKOR Z 70-200mm f/2.8 VR S II](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_70-200mmf28_vr_s2/) |
| `z24-200f4` | FX | [NIKKOR Z 24-200mm f/4-6.3 VR](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_24-200mmf4-63_vr/) |
| `z70-180f28` | FX | [NIKKOR Z 70-180mm f/2.8](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_70-180mmf28/) |
| `dx18-140f35` | DX | [NIKKOR Z DX 18-140mm f/3.5-6.3 VR](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_dx_18-140mmf35-63_vr/) |
| `z135f18` | FX | [NIKKOR Z 135mm f/1.8 S Plena](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_135mmf18s/) |
| `z28-135f4` | FX | [NIKKOR Z 28-135mm f/4 PZ](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_28-135mmf4/) |
| `z24-120f4` | FX | [NIKKOR Z 24-120mm f/4 S](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_24-120mmf4s/) |
| `zmc105f28` | FX | [NIKKOR Z MC 105mm f/2.8 VR S](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_mc105mmf28_vr_s/) |
| `z24-105f4` | FX | [NIKKOR Z 24-105mm f/4-7.1](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_24-105mmf4-71/) |
| `z85f12` | FX | [NIKKOR Z 85mm f/1.2 S](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_85mmf12s/) |
| `z85f18` | FX | [NIKKOR Z 85mm f/1.8 S](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_85mmf18s/) |
| `z28-75f28` | FX | [NIKKOR Z 28-75mm f/2.8](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_28-75mmf28/) |
| `z24-70f28` | FX | [NIKKOR Z 24-70mm f/2.8 S](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_24-70mmf28s/) |
| `z24-70f28ii` | FX | [NIKKOR Z 24-70mm f/2.8 S II](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_24-70mmf28s2/) |
| `z24-70f4` | FX | [NIKKOR Z 24-70mm f/4 S](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_24-70mmf4s/) |
| `z58f095` | FX | [NIKKOR Z 58mm f/0.95 S Noct](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_58mmf095s/) |
| `z50f12` | FX | [NIKKOR Z 50mm f/1.2 S](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_50mmf12s/) |
| `z50f14` | FX | [NIKKOR Z 50mm f/1.4](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_50mmf14/) |
| `z50f18` | FX | [NIKKOR Z 50mm f/1.8 S](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_50mmf18s/) |
| `zmc50f28` | FX | [NIKKOR Z MC 50mm f/2.8](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_mc50mmf28/) |
| `z24-50f4` | FX | [NIKKOR Z 24-50mm f/4-6.3](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_24-50mmf4-63/) |
| `dx16-50f28` | DX | [NIKKOR Z DX 16-50mm f/2.8 VR](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_dx16-50mmf28_vr/) |
| `dx16-50f35` | DX | [NIKKOR Z DX 16-50mm f/3.5-6.3 VR](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_dx_16-50mmf35-63_vr/) |
| `z40f2` | FX | [NIKKOR Z 40mm f/2](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_40mmf2/) |
| `z40f2se` | FX | [NIKKOR Z 40mm f/2 (SE)](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_40mmf2_se/) |
| `z35f12` | FX | [NIKKOR Z 35mm f/1.2 S](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_35mmf12s/) |
| `z35f14` | FX | [NIKKOR Z 35mm f/1.4](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_35mmf14/) |
| `dxmc35f17` | DX | [NIKKOR Z DX MC 35mm f/1.7](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_dx_mc35mmf17/) |
| `z35f18` | FX | [NIKKOR Z 35mm f/1.8 S](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_35mmf18s/) |
| `z14-30f4` | FX | [NIKKOR Z 14-30mm f/4 S](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_14-30mmf4s/) |
| `z28f28` | FX | [NIKKOR Z 28mm f/2.8](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_28mmf28/) |
| `z28f28se` | FX | [NIKKOR Z 28mm f/2.8 (SE)](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_28mmf28_se/) |
| `z17-28f28` | FX | [NIKKOR Z 17-28mm f/2.8](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_17-28mmf28/) |
| `dx12-28f35` | DX | [NIKKOR Z DX 12-28mm f/3.5-5.6 PZ VR](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_dx_12-28mmf35-56_pz_vr/) |
| `z26f28` | FX | [NIKKOR Z 26mm f/2.8](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_26mmf28/) |
| `dx24f17` | DX | [NIKKOR Z DX 24mm f/1.7](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_dx_24mmf17/) |
| `z24f18` | FX | [NIKKOR Z 24mm f/1.8 S](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_24mmf18s/) |
| `z14-24f28` | FX | [NIKKOR Z 14-24mm f/2.8 S](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_14-24mmf28s/) |
| `z20f18` | FX | [NIKKOR Z 20mm f/1.8 S](https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_20mmf18s/) |

## 索尼单品规格

| 游戏 ID | 画幅 | 产品编码 | 原厂镜头与规格链接 |
| --- | --- | --- | --- |
| `zoom` | 全画幅 | SEL200600G | [FE 200-600mm F5.6-6.3 G OSS](https://www.sony.jp/ichigan/products/SEL200600G/spec.html) |
| `640` | 全画幅 | SEL600F40GM | [FE 600mm F4 GM OSS](https://www.sony.jp/ichigan/products/SEL600F40GM/spec.html) |
| `663` | 全画幅 | SEL600F63GM | [FE 600mm F6.3 GM OSS](https://www.sony.jp/ichigan/products/SEL600F63GM/spec.html) |
| `sel400800g` | 全画幅 | SEL400800G | [FE 400-800mm F6.3-8 G OSS](https://www.sony.jp/ichigan/products/SEL400800G/spec.html) |
| `sel400f28gm` | 全画幅 | SEL400F28GM | [FE 400mm F2.8 GM OSS](https://www.sony.jp/ichigan/products/SEL400F28GM/spec.html) |
| `sel400f45gm` | 全画幅 | SEL400F45GM | [FE 400mm F4.5 GM OSS](https://www.sony.jp/ichigan/products/SEL400F45GM/spec.html) |
| `sel100400gm` | 全画幅 | SEL100400GM | [FE 100-400mm F4.5-5.6 GM OSS](https://www.sony.jp/ichigan/products/SEL100400GM/spec.html) |
| `sel100400mc` | 全画幅 | SEL100400MC | [FE 100-400mm F4.5 GM OSS](https://www.sony.jp/ichigan/products/SEL100400MC/spec.html) |
| `sel100400` | 全画幅 | SEL100400 | [FE 100-400mm F5.6-8 OSS](https://www.sony.jp/ichigan/products/SEL100400/spec.html) |
| `sel70350g` | APS-C | SEL70350G | [E 70-350mm F4.5-6.3 G OSS](https://www.sony.jp/ichigan/products/SEL70350G/spec.html) |
| `sel300f28gm` | 全画幅 | SEL300F28GM | [FE 300mm F2.8 GM OSS](https://www.sony.jp/ichigan/products/SEL300F28GM/spec.html) |
| `sel70300g` | 全画幅 | SEL70300G | [FE 70-300mm F4.5-5.6 G OSS](https://www.sony.jp/ichigan/products/SEL70300G/spec.html) |
| `sel24240` | 全画幅 | SEL24240 | [FE 24-240mm F3.5-6.3 OSS](https://www.sony.jp/ichigan/products/SEL24240/spec.html) |
| `sel55210` | APS-C | SEL55210 | [E 55-210mm F4.5-6.3 OSS](https://www.sony.jp/ichigan/products/SEL55210/spec.html) |
| `sel70200gm` | 全画幅 | SEL70200GM | [FE 70-200mm F2.8 GM OSS](https://www.sony.jp/ichigan/products/SEL70200GM/spec.html) |
| `sel70200gm2` | 全画幅 | SEL70200GM2 | [FE 70-200mm F2.8 GM OSS II](https://www.sony.jp/ichigan/products/SEL70200GM2/spec.html) |
| `sel70200g` | 全画幅 | SEL70200G | [FE 70-200mm F4 G OSS](https://www.sony.jp/ichigan/products/SEL70200G/spec.html) |
| `sel70200g2` | 全画幅 | SEL70200G2 | [FE 70-200mm F4 Macro G OSS II](https://www.sony.jp/ichigan/products/SEL70200G2/spec.html) |
| `sel18200` | APS-C | SEL18200 | [E 18-200mm F3.5-6.3 OSS](https://www.sony.jp/ichigan/products/SEL18200/spec.html) |
| `sel18200le` | APS-C | SEL18200LE | [E 18-200mm F3.5-6.3 OSS LE](https://www.sony.jp/ichigan/products/SEL18200LE/spec.html) |
| `selp18200` | APS-C | SELP18200 | [E PZ 18-200mm F3.5-6.3 OSS](https://www.sony.jp/ichigan/products/SELP18200/spec.html) |
| `sel50150gm` | 全画幅 | SEL50150GM | [FE 50-150mm F2 GM](https://www.sony.jp/ichigan/products/SEL50150GM/spec.html) |
| `sel135f18gm` | 全画幅 | SEL135F18GM | [FE 135mm F1.8 GM](https://www.sony.jp/ichigan/products/SEL135F18GM/spec.html) |
| `selp28135g` | 全画幅 | SELP28135G | [FE PZ 28-135mm F4 G OSS](https://www.sony.jp/ichigan/products/SELP28135G/spec.html) |
| `sel18135` | APS-C | SEL18135 | [E 18-135mm F3.5-5.6 OSS](https://www.sony.jp/ichigan/products/SEL18135/spec.html) |
| `selp18110g` | APS-C | SELP18110G | [E PZ 18-110mm F4 G OSS](https://www.sony.jp/ichigan/products/SELP18110G/spec.html) |
| `sel24105g` | 全画幅 | SEL24105G | [FE 24-105mm F4 G OSS](https://www.sony.jp/ichigan/products/SEL24105G/spec.html) |
| `selp18105g` | APS-C | SELP18105G | [E PZ 18-105mm F4 G OSS](https://www.sony.jp/ichigan/products/SELP18105G/spec.html) |
| `sel100f28gm` | 全画幅 | SEL100F28GM | [FE 100mm F2.8 STF GM OSS](https://www.sony.jp/ichigan/products/SEL100F28GM/spec.html) |
| `sel100m28gm` | 全画幅 | SEL100M28GM | [FE 100mm F2.8 Macro GM OSS](https://www.sony.jp/ichigan/products/SEL100M28GM/spec.html) |
| `sel90m28g` | 全画幅 | SEL90M28G | [FE 90mm F2.8 Macro G OSS](https://www.sony.jp/ichigan/products/SEL90M28G/spec.html) |
| `sel85f14gm` | 全画幅 | SEL85F14GM | [FE 85mm F1.4 GM](https://www.sony.jp/ichigan/products/SEL85F14GM/spec.html) |
| `sel85f14gm2` | 全画幅 | SEL85F14GM2 | [FE 85mm F1.4 GM II](https://www.sony.jp/ichigan/products/SEL85F14GM2/spec.html) |
| `sel85f18` | 全画幅 | SEL85F18 | [FE 85mm F1.8](https://www.sony.jp/ichigan/products/SEL85F18/spec.html) |
| `sel2870gm` | 全画幅 | SEL2870GM | [FE 28-70mm F2 GM](https://www.sony.jp/ichigan/products/SEL2870GM/spec.html) |
| `sel2870` | 全画幅 | SEL2870 | [FE 28-70mm F3.5-5.6 OSS](https://www.sony.jp/ichigan/products/SEL2870/spec.html) |
| `sel28702` | 全画幅 | SEL28702 | [FE 28-70mm F3.5-5.6 OSS II](https://www.sony.jp/ichigan/products/SEL28702/spec.html) |
| `sel2470gm` | 全画幅 | SEL2470GM | [FE 24-70mm F2.8 GM](https://www.sony.jp/ichigan/products/SEL2470GM/spec.html) |
| `sel2470gm2` | 全画幅 | SEL2470GM2 | [FE 24-70mm F2.8 GM II](https://www.sony.jp/ichigan/products/SEL2470GM2/spec.html) |
| `sel2470z` | 全画幅 | SEL2470Z | [Vario-Tessar T＊ FE 24-70mm F4 ZA OSS](https://www.sony.jp/ichigan/products/SEL2470Z/spec.html) |
| `sel2070g` | 全画幅 | SEL2070G | [FE 20-70mm F4 G](https://www.sony.jp/ichigan/products/SEL2070G/spec.html) |
| `sel1670z` | APS-C | SEL1670Z | [Vario-Tessar T＊ E 16-70mm F4 ZA OSS](https://www.sony.jp/ichigan/products/SEL1670Z/spec.html) |
| `sel2860` | 全画幅 | SEL2860 | [FE 28-60mm F4-5.6](https://www.sony.jp/ichigan/products/SEL2860/spec.html) |
| `sel55f18z` | 全画幅 | SEL55F18Z | [Sonnar T＊ FE 55mm F1.8 ZA](https://www.sony.jp/ichigan/products/SEL55F18Z/spec.html) |
| `sel1855` | APS-C | SEL1855 | [E 18-55mm F3.5-5.6 OSS](https://www.sony.jp/ichigan/products/SEL1855/spec.html) |
| `sel1655g` | APS-C | SEL1655G | [E 16-55mm F2.8 G](https://www.sony.jp/ichigan/products/SEL1655G/spec.html) |
| `sel50f12gm` | 全画幅 | SEL50F12GM | [FE 50mm F1.2 GM](https://www.sony.jp/ichigan/products/SEL50F12GM/spec.html) |
| `sel50f14gm` | 全画幅 | SEL50F14GM | [FE 50mm F1.4 GM](https://www.sony.jp/ichigan/products/SEL50F14GM/spec.html) |
| `sel50f14z` | 全画幅 | SEL50F14Z | [Planar T＊ FE 50mm F1.4 ZA](https://www.sony.jp/ichigan/products/SEL50F14Z/spec.html) |
| `sel50f18` | APS-C | SEL50F18 | [E 50mm F1.8 OSS](https://www.sony.jp/ichigan/products/SEL50F18/spec.html) |
| `sel50f18f` | 全画幅 | SEL50F18F | [FE 50mm F1.8](https://www.sony.jp/ichigan/products/SEL50F18F/spec.html) |
| `sel50f25g` | 全画幅 | SEL50F25G | [FE 50mm F2.5 G](https://www.sony.jp/ichigan/products/SEL50F25G/spec.html) |
| `sel50m28` | 全画幅 | SEL50M28 | [FE 50mm F2.8 Macro](https://www.sony.jp/ichigan/products/SEL50M28/spec.html) |
| `sel2450g` | 全画幅 | SEL2450G | [FE 24-50mm F2.8 G](https://www.sony.jp/ichigan/products/SEL2450G/spec.html) |
| `selp1650` | APS-C | SELP1650 | [E PZ 16-50mm F3.5-5.6 OSS](https://www.sony.jp/ichigan/products/SELP1650/spec.html) |
| `selp16502` | APS-C | SELP16502 | [E PZ 16-50mm F3.5-5.6 OSS II](https://www.sony.jp/ichigan/products/SELP16502/spec.html) |
| `sel40f25g` | 全画幅 | SEL40F25G | [FE 40mm F2.5 G](https://www.sony.jp/ichigan/products/SEL40F25G/spec.html) |
| `sel35f14gm` | 全画幅 | SEL35F14GM | [FE 35mm F1.4 GM](https://www.sony.jp/ichigan/products/SEL35F14GM/spec.html) |
| `sel35f14z` | 全画幅 | SEL35F14Z | [Distagon T＊ FE 35mm F1.4 ZA](https://www.sony.jp/ichigan/products/SEL35F14Z/spec.html) |
| `sel35f18` | APS-C | SEL35F18 | [E 35mm F1.8 OSS](https://www.sony.jp/ichigan/products/SEL35F18/spec.html) |
| `sel35f18f` | 全画幅 | SEL35F18F | [FE 35mm F1.8](https://www.sony.jp/ichigan/products/SEL35F18F/spec.html) |
| `sel35f28z` | 全画幅 | SEL35F28Z | [Sonnar T＊ FE 35mm F2.8 ZA](https://www.sony.jp/ichigan/products/SEL35F28Z/spec.html) |
| `sel1635gm` | 全画幅 | SEL1635GM | [FE 16-35mm F2.8 GM](https://www.sony.jp/ichigan/products/SEL1635GM/spec.html) |
| `sel1635gm2` | 全画幅 | SEL1635GM2 | [FE 16-35mm F2.8 GM II](https://www.sony.jp/ichigan/products/SEL1635GM2/spec.html) |
| `sel1635z` | 全画幅 | SEL1635Z | [Vario-Tessar T＊ FE 16-35mm F4 ZA OSS](https://www.sony.jp/ichigan/products/SEL1635Z/spec.html) |
| `selp1635g` | 全画幅 | SELP1635G | [FE PZ 16-35mm F4 G](https://www.sony.jp/ichigan/products/SELP1635G/spec.html) |
| `sel30m35` | APS-C | SEL30M35 | [E 30mm F3.5 Macro](https://www.sony.jp/ichigan/products/SEL30M35/spec.html) |
| `sel28f20` | 全画幅 | SEL28F20 | [FE 28mm F2](https://www.sony.jp/ichigan/products/SEL28F20/spec.html) |
| `sel1625g` | 全画幅 | SEL1625G | [FE 16-25mm F2.8 G](https://www.sony.jp/ichigan/products/SEL1625G/spec.html) |
| `sel24f14gm` | 全画幅 | SEL24F14GM | [FE 24mm F1.4 GM](https://www.sony.jp/ichigan/products/SEL24F14GM/spec.html) |
| `sel24f18z` | APS-C | SEL24F18Z | [Sonnar T＊ E 24mm F1.8 ZA](https://www.sony.jp/ichigan/products/SEL24F18Z/spec.html) |
| `sel24f28g` | 全画幅 | SEL24F28G | [FE 24mm F2.8 G](https://www.sony.jp/ichigan/products/SEL24F28G/spec.html) |
| `sel1224gm` | 全画幅 | SEL1224GM | [FE 12-24mm F2.8 GM](https://www.sony.jp/ichigan/products/SEL1224GM/spec.html) |
| `sel1224g` | 全画幅 | SEL1224G | [FE 12-24mm F4 G](https://www.sony.jp/ichigan/products/SEL1224G/spec.html) |
| `sel20f18g` | 全画幅 | SEL20F18G | [FE 20mm F1.8 G](https://www.sony.jp/ichigan/products/SEL20F18G/spec.html) |
| `sel20f28` | APS-C | SEL20F28 | [E 20mm F2.8](https://www.sony.jp/ichigan/products/SEL20F28/spec.html) |
| `selp1020g` | APS-C | SELP1020G | [E PZ 10-20mm F4 G](https://www.sony.jp/ichigan/products/SELP1020G/spec.html) |
| `sel1018` | APS-C | SEL1018 | [E 10-18mm F4 OSS](https://www.sony.jp/ichigan/products/SEL1018/spec.html) |
| `sel16f18g` | 全画幅 | SEL16F18G | [FE 16mm F1.8 G](https://www.sony.jp/ichigan/products/SEL16F18G/spec.html) |
| `sel16f28` | APS-C | SEL16F28 | [E 16mm F2.8](https://www.sony.jp/ichigan/products/SEL16F28/spec.html) |
| `sel15f14g` | APS-C | SEL15F14G | [E 15mm F1.4 G](https://www.sony.jp/ichigan/products/SEL15F14G/spec.html) |
| `sel14f18gm` | 全画幅 | SEL14F18GM | [FE 14mm F1.8 GM](https://www.sony.jp/ichigan/products/SEL14F18GM/spec.html) |
| `sel814g` | 全画幅 | SEL814G | [FE 8-14mm F3.5 Fisheye G](https://www.sony.jp/ichigan/products/SEL814G/spec.html) |
| `sel11f18` | APS-C | SEL11F18 | [E 11mm F1.8](https://www.sony.jp/ichigan/products/SEL11F18/spec.html) |
