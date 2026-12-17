# 佳能 RF 与 M.ZUIKO DIGITAL 原厂摄影镜头

2026 年 12 月 17 日核对。数据文件为 [canon.json](canon.json) 和 [om.json](om.json)。下表中的型号链接指向原厂规格页或原厂存档。产品目录会变动，收录停产款供选择，不代表仍在售。

## 收录范围与机身

- [佳能原厂 RF 目录](https://personal.canon.jp/product/camera/rf)收录的单目摄影镜头共 52 支，其中 47 支 RF、5 支 RF-S。[EOS R5 Mark II 说明书](https://cam.start.canon/en/C017/manual/html/UG-10_Reference_0110.html)标明支持 RF-S，机身使用约 1.6 倍裁切。全画幅 RF 使用 1 倍。
- [OM-1 Mark II 规格](https://jp.omsystem.com/product/dslr/om-omd/om/om1mk2/spec.html)确认使用 Micro Four Thirds 卡口。按 [OM SYSTEM 原厂兼容与尺寸表](https://support.jp.omsystem.com/jp/support/cs/pen/acce/pen_lenses.html)逐款对应 46 支 M.ZUIKO DIGITAL，含[旧款档案](https://jp.omsystem.com/product/lens/record/index.html)和套机用 14–42mm L 轻量版。按原厂的 35mm 画幅换算统一使用 2 倍。
- 只收原厂原生卡口摄影镜头。未列转接镜头、独立增距镜、机身盖镜头、电影专用镜头及佳能三款双目 DUAL 立体镜头。单目鱼眼已收录，焦距数字本身无法表示鱼眼的投影效果。不同颜色共用同一条记录。

## 规格与维护

- `min`、`max` 记录实际焦距，单位为 mm。定焦两端相同。按机身和镜头组合取 `crop`，只在计算全画幅等效视角时乘一次。
- `f`、`endF` 分别为广角端和长焦端的最大光圈 F 值。恒定最大光圈时两端相同。原厂规格未在此给出中间焦距的光圈过渡曲线。
- `diameter` 采用最大外径，`length` 采用原厂列出的长度，单位均为 mm。若有多种状态，优先收纳状态。OM 300mm F4.0 使用内置遮光罩收起时的 227 mm。外变焦镜头伸出后可能更长。
- `weight` 为镜头标称质量，单位为 g。若同时列出带脚架环和不带脚架环的质量，取后者。RF70–200mm F2.8 L IS USM Z 使用白色版 1115 g，黑色版为 1110 g。RF70–200mm F4 L IS USM 的型号以[产品页](https://personal.canon.jp/product/camera/rf/rf70-200-f4l)为准。
- OM 150–400mm F4.5 TC1.25x IS PRO 按未接入内置增距镜记录。接入后实际焦距为 187.5–500 mm，等效 375–1000 mm，最大光圈为 F5.6。原生 150–400 mm 的等效范围为 300–800 mm。
- `id` 与品牌组合标识镜头。同一品牌内不要重用或改写旧 ID。佳能 `zoom`、`640` 分别保留给 RF200–800mm 与 RF600mm F4，OM `zoom` 给 150–400mm。增加型号时，同时补入对应原厂链接，复核镜头代次、焦距、光圈、尺寸、重量和卡口。原厂未给出的物理参数写 `null`。

## 佳能 RF 与 RF-S

| ID | 型号与原厂规格 | 画幅换算 |
| --- | --- | ---: |
| `rf714f2835lfe` | [RF7-14mm F2.8-3.5 L FISHEYE STM](https://personal.canon.jp/product/camera/rf/rf7-14-f28-35l-fe/spec) | 1× |
| `rfs1018f4563` | [RF-S10-18mm F4.5-6.3 IS STM](https://personal.canon.jp/product/camera/rf/rf-s10-18-f45-63/spec) | 1.6× |
| `rf1020f4l` | [RF10-20mm F4 L IS STM](https://personal.canon.jp/product/camera/rf/rf10-20-f4l/spec) | 1× |
| `rf14f14lv` | [RF14mm F1.4 L VCM](https://personal.canon.jp/product/camera/rf/rf14-f14lv/spec) | 1× |
| `rfs1430f463pz` | [RF-S14-30mm F4-6.3 IS STM PZ](https://personal.canon.jp/product/camera/rf/rf-s14-30-f4-63pz/spec) | 1.6× |
| `rf1435f4l` | [RF14-35mm F4 L IS USM](https://personal.canon.jp/product/camera/rf/rf14-35-f4l/spec) | 1× |
| `rf1530f4563` | [RF15-30mm F4.5-6.3 IS STM](https://personal.canon.jp/product/camera/rf/rf15-30-f45-63/spec) | 1× |
| `rf1535f28l` | [RF15-35mm F2.8 L IS USM](https://personal.canon.jp/product/camera/rf/rf15-35-f28l/spec) | 1× |
| `rf16f28` | [RF16mm F2.8 STM](https://personal.canon.jp/product/camera/rf/rf16-f28/spec) | 1× |
| `rf1628f28` | [RF16-28mm F2.8 IS STM](https://personal.canon.jp/product/camera/rf/rf16-28-f28/spec) | 1× |
| `rfs1845f4563` | [RF-S18-45mm F4.5-6.3 IS STM](https://personal.canon.jp/product/camera/rf/rf-s18-45-f45-63/spec) | 1.6× |
| `rfs18150f3563` | [RF-S18-150mm F3.5-6.3 IS STM](https://personal.canon.jp/product/camera/rf/rf-s18-150-f35-63/spec) | 1.6× |
| `rf20f14lv` | [RF20mm F1.4 L VCM](https://personal.canon.jp/product/camera/rf/rf20-f14lv/spec) | 1× |
| `rf2050f4lpz` | [RF20-50mm F4 L IS USM PZ](https://personal.canon.jp/product/camera/rf/rf20-50-f4lpz/spec) | 1× |
| `rf24f14lv` | [RF24mm F1.4 L VCM](https://personal.canon.jp/product/camera/rf/rf24-f14lv/spec) | 1× |
| `rf24f18` | [RF24mm F1.8 MACRO IS STM](https://personal.canon.jp/product/camera/rf/rf24-f18/spec) | 1× |
| `rf2450f4563` | [RF24-50mm F4.5-6.3 IS STM](https://personal.canon.jp/product/camera/rf/rf24-50-f45-63/spec) | 1× |
| `rf2470f28l` | [RF24-70mm F2.8 L IS USM](https://personal.canon.jp/product/camera/rf/rf24-70-f28l/spec) | 1× |
| `rf24105f28lz` | [RF24-105mm F2.8 L IS USM Z](https://personal.canon.jp/product/camera/rf/rf24-105-f28lz/spec) | 1× |
| `rf24105f471` | [RF24-105mm F4-7.1 IS STM](https://personal.canon.jp/product/camera/rf/rf24-105-f4-71/spec) | 1× |
| `rf24105f4l` | [RF24-105mm F4 L IS USM](https://personal.canon.jp/product/camera/rf/rf24-105-f4l/spec) | 1× |
| `rf24240f463` | [RF24-240mm F4-6.3 IS USM](https://personal.canon.jp/product/camera/rf/rf24-240-f4-63/spec) | 1× |
| `rf28f28` | [RF28mm F2.8 STM](https://personal.canon.jp/product/camera/rf/rf28-f28/spec) | 1× |
| `rf2870f2l` | [RF28-70mm F2 L USM](https://personal.canon.jp/product/camera/rf/rf28-70-f2l/spec) | 1× |
| `rf2870f28` | [RF28-70mm F2.8 IS STM](https://personal.canon.jp/product/camera/rf/rf28-70-f28/spec) | 1× |
| `rf35f14lv` | [RF35mm F1.4 L VCM](https://personal.canon.jp/product/camera/rf/rf35-f14lv/spec) | 1× |
| `rf35f18` | [RF35mm F1.8 MACRO IS STM](https://personal.canon.jp/product/camera/rf/rf35-f18/spec) | 1× |
| `rf45f12` | [RF45mm F1.2 STM](https://personal.canon.jp/product/camera/rf/rf45-f12/spec) | 1× |
| `rf50f12l` | [RF50mm F1.2 L USM](https://personal.canon.jp/product/camera/rf/rf50-f12l/spec) | 1× |
| `rf50f14lv` | [RF50mm F1.4 L VCM](https://personal.canon.jp/product/camera/rf/rf50-f14lv/spec) | 1× |
| `rf50f18` | [RF50mm F1.8 STM](https://personal.canon.jp/product/camera/rf/rf50-f18/spec) | 1× |
| `rfs55210f571` | [RF-S55-210mm F5-7.1 IS STM](https://personal.canon.jp/product/camera/rf/rf-s55-210-f5-71/spec) | 1.6× |
| `rf70200f28l` | [RF70-200mm F2.8 L IS USM](https://personal.canon.jp/product/camera/rf/rf70-200-f28l/spec) | 1× |
| `rf70200f28lz` | [RF70-200mm F2.8 L IS USM Z](https://personal.canon.jp/product/camera/rf/rf70-200-f28lz/spec) | 1× |
| `rf70200f4l` | [RF70-200mm F4 L IS USM](https://personal.canon.jp/product/camera/rf/rf70-200-f4l/spec) | 1× |
| `rf75300f456` | [RF75-300mm F4-5.6](https://personal.canon.jp/product/camera/rf/rf75-300-f4-56/spec) | 1× |
| `rf85f12l` | [RF85mm F1.2 L USM](https://personal.canon.jp/product/camera/rf/rf85-f12l/spec) | 1× |
| `rf85f12lds` | [RF85mm F1.2 L USM DS](https://personal.canon.jp/product/camera/rf/rf85-f12l-ds/spec) | 1× |
| `rf85f14lv` | [RF85mm F1.4 L VCM](https://personal.canon.jp/product/camera/rf/rf85-f14lv/spec) | 1× |
| `rf85f2` | [RF85mm F2 MACRO IS STM](https://personal.canon.jp/product/camera/rf/rf85-f2/spec) | 1× |
| `rf100f28l` | [RF100mm F2.8 L MACRO IS USM](https://personal.canon.jp/product/camera/rf/rf100-f28l/spec) | 1× |
| `rf100300f28l` | [RF100-300mm F2.8 L IS USM](https://personal.canon.jp/product/camera/rf/rf100-300-f28l/spec) | 1× |
| `rf100400f568` | [RF100-400mm F5.6-8 IS USM](https://personal.canon.jp/product/camera/rf/rf100-400-f56-8/spec) | 1× |
| `rf100500f4571l` | [RF100-500mm F4.5-7.1 L IS USM](https://personal.canon.jp/product/camera/rf/rf100-500-f45-71l/spec) | 1× |
| `rf135f18l` | [RF135mm F1.8 L IS USM](https://personal.canon.jp/product/camera/rf/rf135-f18l/spec) | 1× |
| `zoom` | [RF200-800mm F6.3-9 IS USM](https://personal.canon.jp/product/camera/rf/rf200-800-f63-9/spec) | 1× |
| `rf400f28l` | [RF400mm F2.8 L IS USM](https://personal.canon.jp/product/camera/rf/rf400-f28l/spec) | 1× |
| `640` | [RF600mm F4 L IS USM](https://personal.canon.jp/product/camera/rf/rf600-f4l/spec) | 1× |
| `rf600f11` | [RF600mm F11 IS STM](https://personal.canon.jp/product/camera/rf/rf600-f11/spec) | 1× |
| `rf800f56l` | [RF800mm F5.6 L IS USM](https://personal.canon.jp/product/camera/rf/rf800-f56l/spec) | 1× |
| `rf800f11` | [RF800mm F11 IS STM](https://personal.canon.jp/product/camera/rf/rf800-f11/spec) | 1× |
| `rf1200f8l` | [RF1200mm F8 L IS USM](https://personal.canon.jp/product/camera/rf/rf1200-f8l/spec) | 1× |

## 奥林巴斯与 OM SYSTEM M.ZUIKO DIGITAL

| ID | 型号与原厂规格 | 画幅换算 |
| --- | --- | ---: |
| `m71428` | [M.ZUIKO DIGITAL ED 7-14mm F2.8 PRO](https://jp.omsystem.com/product/lens/zoom/pro/7-14_28pro/spec.html) | 2× |
| `m818` | [M.ZUIKO DIGITAL ED 8mm F1.8 Fisheye PRO](https://jp.omsystem.com/product/lens/single/pro/8_18pro/spec.html) | 2× |
| `m8254` | [M.ZUIKO DIGITAL ED 8-25mm F4.0 PRO](https://jp.omsystem.com/product/lens/zoom/pro/8-25_4pro/spec.html) | 2× |
| `m9184056` | [M.ZUIKO DIGITAL ED 9-18mm F4.0-5.6](https://jp.omsystem.com/product/lens/zoom/mzuiko/9-18_40-56/spec.html) | 2× |
| `m91840562` | [M.ZUIKO DIGITAL ED 9-18mm F4.0-5.6 II](https://jp.omsystem.com/product/lens/zoom/mzuiko/9-18_40-56_2/spec.html) | 2× |
| `m1220` | [M.ZUIKO DIGITAL ED 12mm F2.0](https://jp.omsystem.com/product/lens/single/premi/12_20/spec.html) | 2× |
| `m124028` | [M.ZUIKO DIGITAL ED 12-40mm F2.8 PRO](https://jp.omsystem.com/product/lens/zoom/pro/12-40_28pro/spec.html) | 2× |
| `m1240282` | [M.ZUIKO DIGITAL ED 12-40mm F2.8 PRO II](https://jp.omsystem.com/product/lens/zoom/pro/12-40_28pro_2/spec.html) | 2× |
| `m12454` | [M.ZUIKO DIGITAL ED 12-45mm F4.0 PRO](https://jp.omsystem.com/product/lens/zoom/pro/12-45_4pro/spec.html) | 2× |
| `m12503563ez` | [M.ZUIKO DIGITAL ED 12-50mm F3.5-6.3 EZ](https://jp.omsystem.com/cms/record/dslr/12-50_35-63_ez/spec.pdf) | 2× |
| `m121004` | [M.ZUIKO DIGITAL ED 12-100mm F4.0 IS PRO](https://jp.omsystem.com/product/lens/zoom/pro/12-100_4ispro/spec.html) | 2× |
| `m122003563` | [M.ZUIKO DIGITAL ED 12-200mm F3.5-6.3](https://jp.omsystem.com/product/lens/zoom/mzuiko/12-200_35-63/spec.html) | 2× |
| `m14423556` | [M.ZUIKO DIGITAL ED 14-42mm F3.5-5.6](https://support.jp.omsystem.com/jp/support/cs/pen/acce/pen_lenses.html) | 2× |
| `m144235562` | [M.ZUIKO DIGITAL 14-42mm F3.5-5.6 II](https://jp.omsystem.com/cms/record/dslr/14-42_35-56_2/spec.pdf) | 2× |
| `m144235562r` | [M.ZUIKO DIGITAL 14-42mm F3.5-5.6 II R](https://jp.omsystem.com/cms/record/dslr/14-42_35-56_2_r/spec.pdf) | 2× |
| `m144235563` | [M.ZUIKO DIGITAL 14-42mm F3.5-5.6 III](https://jp.omsystem.com/product/lens/zoom/mzuiko/14-42_35-56_3/spec.html) | 2× |
| `m14423556ez` | [M.ZUIKO DIGITAL ED 14-42mm F3.5-5.6 EZ](https://jp.omsystem.com/product/lens/zoom/mzuiko/14-42_35-56_ez/spec/index.html) | 2× |
| `m14423556l` | [M.ZUIKO DIGITAL ED 14-42mm F3.5-5.6 L](https://support.jp.omsystem.com/jp/support/cs/pen/acce/pen_lenses.html) | 2× |
| `m141504056` | [M.ZUIKO DIGITAL ED 14-150mm F4.0-5.6](https://jp.omsystem.com/cms/record/dslr/14-150_40-56/spec.pdf) | 2× |
| `m1415040562` | [M.ZUIKO DIGITAL ED 14-150mm F4.0-5.6 II](https://jp.omsystem.com/product/lens/zoom/mzuiko/14-150_40-56_2/spec.html) | 2× |
| `m1712` | [M.ZUIKO DIGITAL ED 17mm F1.2 PRO](https://jp.omsystem.com/product/lens/single/pro/17_12pro/spec.html) | 2× |
| `m1718` | [M.ZUIKO DIGITAL 17mm F1.8](https://jp.omsystem.com/product/lens/single/premi/17_18/spec.html) | 2× |
| `m17182` | [M.ZUIKO DIGITAL 17mm F1.8 II](https://jp.omsystem.com/product/lens/single/premi/17_18_2/spec.html) | 2× |
| `m1728` | [M.ZUIKO DIGITAL 17mm F2.8](https://jp.omsystem.com/cms/record/dslr/17_28/spec.pdf) | 2× |
| `m2014` | [M.ZUIKO DIGITAL ED 20mm F1.4 PRO](https://jp.omsystem.com/product/lens/single/pro/20_14pro/spec.html) | 2× |
| `m2512` | [M.ZUIKO DIGITAL ED 25mm F1.2 PRO](https://jp.omsystem.com/product/lens/single/pro/25_12pro/spec.html) | 2× |
| `m2518` | [M.ZUIKO DIGITAL 25mm F1.8](https://jp.omsystem.com/product/lens/single/premi/25_18/spec.html) | 2× |
| `m25182` | [M.ZUIKO DIGITAL 25mm F1.8 II](https://jp.omsystem.com/product/lens/single/premi/25_18_2/spec.html) | 2× |
| `m3035macro` | [M.ZUIKO DIGITAL ED 30mm F3.5 Macro](https://jp.omsystem.com/product/lens/macro/30_35macro/spec.html) | 2× |
| `m4015028` | [M.ZUIKO DIGITAL ED 40-150mm F2.8 PRO](https://jp.omsystem.com/product/lens/zoom/pro/40-150_28pro/spec.html) | 2× |
| `m401504` | [M.ZUIKO DIGITAL ED 40-150mm F4.0 PRO](https://jp.omsystem.com/product/lens/zoom/pro/40-150_4pro/spec.html) | 2× |
| `m401504056` | [M.ZUIKO DIGITAL ED 40-150mm F4.0-5.6](https://jp.omsystem.com/cms/record/dslr/mlens/40-150_40-56/spec.pdf) | 2× |
| `m401504056r` | [M.ZUIKO DIGITAL ED 40-150mm F4.0-5.6 R](https://jp.omsystem.com/product/lens/zoom/mzuiko/40-150_40-56_r/spec.html) | 2× |
| `m4512` | [M.ZUIKO DIGITAL ED 45mm F1.2 PRO](https://jp.omsystem.com/product/lens/single/pro/45_12pro/spec.html) | 2× |
| `m4518` | [M.ZUIKO DIGITAL 45mm F1.8](https://jp.omsystem.com/product/lens/single/premi/45_18/spec.html) | 2× |
| `m5020028` | [M.ZUIKO DIGITAL ED 50-200mm F2.8 IS PRO](https://jp.omsystem.com/product/lens/zoom/pro/50-200_28ispro/spec.html) | 2× |
| `m6028macro` | [M.ZUIKO DIGITAL ED 60mm F2.8 Macro](https://jp.omsystem.com/product/lens/macro/60_28macro/spec.html) | 2× |
| `m7518` | [M.ZUIKO DIGITAL ED 75mm F1.8](https://jp.omsystem.com/product/lens/single/premi/75_18/spec.html) | 2× |
| `m753004867` | [M.ZUIKO DIGITAL ED 75-300mm F4.8-6.7](https://jp.omsystem.com/cms/record/dslr/75-300_48-67/spec.pdf) | 2× |
| `m7530048672` | [M.ZUIKO DIGITAL ED 75-300mm F4.8-6.7 II](https://jp.omsystem.com/product/lens/zoom/mzuiko/75-300_48-67_2/spec.html) | 2× |
| `m9035macro` | [M.ZUIKO DIGITAL ED 90mm F3.5 Macro IS PRO](https://jp.omsystem.com/product/lens/macro/90_35macroispro/spec.html) | 2× |
| `m1004005063is` | [M.ZUIKO DIGITAL ED 100-400mm F5.0-6.3 IS](https://jp.omsystem.com/product/lens/zoom/mzuiko/100-400_50-63is/spec.html) | 2× |
| `m1004005063is2` | [M.ZUIKO DIGITAL ED 100-400mm F5.0-6.3 IS II](https://jp.omsystem.com/product/lens/zoom/mzuiko/100-400_50-63is_2/spec.html) | 2× |
| `zoom` | [M.ZUIKO DIGITAL ED 150-400mm F4.5 TC1.25x IS PRO](https://jp.omsystem.com/product/lens/zoom/pro/150-400_45ispro/spec.html) | 2× |
| `m1506005063is` | [M.ZUIKO DIGITAL ED 150-600mm F5.0-6.3 IS](https://jp.omsystem.com/product/lens/zoom/mzuiko/150-600_50-63is/spec.html) | 2× |
| `m3004` | [M.ZUIKO DIGITAL ED 300mm F4.0 IS PRO](https://jp.omsystem.com/product/lens/single/pro/300_4ispro/spec.html) | 2× |
