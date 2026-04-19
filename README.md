# 🛒 SCG · FMCG Sales Analytics Dashboard

Bộ công cụ phân tích doanh số FMCG cho công ty giả lập **Saigon Consumer Goods (SCG)** — thay thế Power BI.

> ⚠️ **Dữ liệu**: 60 SKUs, 2,592 sales records, 85 promotions là **dữ liệu giả lập do Claude tự tạo** (seed 777). Các brand "Sài Gòn", "Mộc An", "Việt Snack", "Tinh Khôi", "Sạch+", v.v. là **tên hoàn toàn hư cấu** để tránh vi phạm thương hiệu thật. Cấu trúc database áp dụng được cho dữ liệu FMCG thật.

---

## 📦 Files

| File | Vai trò |
|------|---------|
| `dashboard_fmcg.html` | Dashboard với 4 KPI + 6 biểu đồ + promo tracker |
| `google_apps_script_fmcg.gs` | API đọc dữ liệu từ Google Sheets |
| `fmcg_data.xlsx` | Dữ liệu (6 sheets star schema) |
| `README_FMCG.md` | File này |

---

## 🏢 Công ty giả lập — Saigon Consumer Goods (SCG)

| Thông tin | Giá trị |
|-----------|---------|
| Ngành | FMCG (Fast Moving Consumer Goods) |
| Founded | 2010-06-12 |
| HQ | TP. Hồ Chí Minh |
| **Tổng doanh thu (15 tháng)** | **1,478 tỷ VND** |
| **Tổng sản lượng** | **72.7 triệu đơn vị** |
| Gross margin trung bình | 42.3% |
| Số SKU | 60 (56 active, 4 discontinued) |
| Số brand | 16 |
| Kênh phân phối | 3 (GT / MT / Online) |
| Vùng phân phối | 6 (vùng kinh tế VN) |

---

## 🗄️ Database Schema (Star Schema · 6 sheets)

```
  ┌──────────────────┐         ┌──────────────────┐
  │  dim_products    │         │   dim_regions    │
  │  - sku_id (PK)   │         │   - region_id    │
  │  - category      │         │   - population_m │
  │  - brand         │         │   - base_weight  │
  │  - msrp_vnd      │         └────────┬─────────┘
  └────────┬─────────┘                  │
           │                            │ (allocation)
           │ 1:N                        ▼
           ├───────────► ┌──────────────────────┐
           │             │ fact_regional_sales  │
           │             │ - sku_id × region    │
           │             │ - total units/revenue│
           │             └──────────────────────┘
           │
           ├───────────► ┌──────────────────────┐
           │             │ fact_monthly_sales   │ ← Main fact table (2,592 rows)
           │             │ - month × sku × ch   │
           │             │ - revenue/cost/margin│
           │             └──────────────────────┘
           │
           └───────────► ┌──────────────────────┐
                         │ fact_promotions      │
                         │ - promo_id           │
                         │ - sku_id, channel    │
                         │ - trade_spend        │
                         │ - incremental_rev    │
                         │ - roi_pct            │
                         └──────────────────────┘

           ┌──────────────────────────┐
           │  summary_by_category     │ (pre-aggregated view)
           │  - revenue, volume, GM   │
           │  - YoY growth            │
           └──────────────────────────┘
```

### Chi tiết 6 sheet

#### 1. `dim_products` (60 rows × 9 cols)
Master SKU list. 1 row = 1 sản phẩm.

| Column | Mô tả | Ví dụ |
|--------|-------|-------|
| sku_id | PK | BEV001, DAI014 |
| sku_name | Tên đầy đủ | "Mộc An Sữa tươi TT 1L" |
| category | 5 danh mục | Đồ uống / Sữa & Sản phẩm sữa / Đồ ăn vặt / Chăm sóc cá nhân / Chăm sóc gia đình |
| subcategory | Phân loại con | "Nước ngọt có gas", "Sữa chua"... |
| brand | 16 brands | Sài Gòn, Mộc An, Việt Snack, Tinh Khôi, Sạch+... |
| pack_size | Dung tích/trọng lượng | 330ml, 1L, 60g, 340ml |
| msrp_vnd | Giá bán lẻ đề xuất | 10,000 / 34,000 / 68,000 |
| launch_date | Ngày ra mắt | 2014-02-10 |
| status | Active / Discontinued | |

#### 2. `dim_regions` (6 rows)
6 vùng kinh tế VN: ĐB sông Hồng, Trung du & miền núi phía Bắc, Bắc Trung Bộ & Duyên hải miền Trung, Tây Nguyên, Đông Nam Bộ (inc HCM), ĐB sông Cửu Long.
`region_id | region | population_m | tier1_share_pct | base_weight`

#### 3. `fact_monthly_sales` (2,592 rows)
**Bảng fact chính**. Granularity: tháng × SKU × kênh.
`month | sku_id | channel | units_sold | revenue_vnd | cost_vnd | gross_margin_vnd`

= 60 SKU × 15 tháng × 3 kênh = 2,700 tối đa (một số SKU discontinued bị loại)

#### 4. `fact_regional_sales` (360 rows)
Phân bố theo vùng. Granularity: SKU × region (không có time).
`sku_id | region_id | region | units_sold | revenue_vnd`

#### 5. `fact_promotions` (85 rows)
Lịch sử khuyến mãi với ROI.
`promo_id | sku_id | sku_name | promo_type | channel | start_date | end_date | duration_days | discount_pct | trade_spend_vnd | incremental_units | incremental_revenue_vnd | roi_pct`

Promo types: Giảm giá trực tiếp · Mua X tặng Y · Giảm theo combo · Phiếu tích điểm

#### 6. `summary_by_category` (5 rows)
Pre-aggregated cho quick insights.
`category | total_revenue | total_volume | total_gross_margin | active_skus | yoy_growth_pct | avg_gross_margin_pct`

---

## 🚀 Cách dùng

### Option 1: Standalone (không setup)
Mở `dashboard_fmcg.html` → chạy ngay với 2,592 sales records embed.

### Option 2: Kết nối Google Sheets
1. Upload `fmcg_data.xlsx` → Google Sheets → **Save as Google Sheets**
2. Extensions → Apps Script → paste `google_apps_script_fmcg.gs`
3. Deploy → Web app → Execute as Me / Access **Anyone**
4. Copy URL → dán vào dashboard → Refresh

### 🌟 Auto-compute trong Apps Script
Khi user edit Google Sheet, Apps Script tự động tính lại:
- **ROI của promo** khi sửa `trade_spend_vnd` hoặc `incremental_revenue_vnd`
- **Gross margin** khi sửa `revenue_vnd` hoặc `cost_vnd`

→ Không cần formula phức tạp trong Sheet, chỉ cần nhập giá trị gốc.

---

## 📊 KPI & Biểu đồ

### 4 KPI Cards

| KPI | Công thức | Ý nghĩa |
|-----|-----------|---------|
| **Tổng doanh thu** | SUM(revenue_vnd) | Kèm % tăng trưởng nửa sau vs nửa đầu |
| **Sản lượng** | SUM(units_sold) | Kèm avg/tháng |
| **Gross Margin** | SUM(GM) / SUM(revenue) × 100 | Kèm giá trị GP tuyệt đối |
| **Promo ROI TB** | AVG(roi_pct) của promos | Kèm số promo có lãi / tổng |

### 6 Biểu đồ

1. **Doanh thu & sản lượng theo tháng** (bar + line combo, 2 trục)
   - Cột: doanh thu (tỷ VND)
   - Đường: sản lượng (triệu đơn vị)
   - Xem seasonality: Tết Jan/Feb cao, tháng 3 giảm, hè tăng

2. **Doanh thu theo danh mục** (doughnut)
   - 5 categories với % contribution
   - Màu stable per category

3. **Top 10 SKU theo doanh thu** (horizontal bar)
   - Identify best-sellers
   - Màu theo category

4. **Phân bố theo kênh** (grouped bar)
   - GT vs MT vs Online
   - Hiển thị cả Revenue và Gross Margin
   - So sánh kênh nào hiệu quả (margin %)

5. **Phân bố theo vùng miền** (horizontal bar)
   - 6 vùng kinh tế
   - Xác định khu vực mạnh/yếu

6. **Top khuyến mãi theo ROI** (scrollable list)
   - Sắp xếp giảm dần theo ROI%
   - Color coding: xanh (lãi >10%) / xám (neutral) / đỏ (lỗ <-10%)
   - Visual bar với center line tại 0%
   - Hiển thị: SKU · loại promo · kênh · discount%

### Bộ lọc (4 filter)

- **Danh mục** (5 categories)
- **Thương hiệu** (16 brands)
- **Kênh phân phối** (3 channels)
- **Khoảng thời gian**: Toàn bộ / YTD 2025 / Năm 2024 / 6 tháng gần nhất

### Bảng chi tiết SKU

Cột: SKU · Tên SP · Danh mục · Brand · MSRP · Doanh thu · Sản lượng · **GM %** (visual bar) · Status

Sắp xếp giảm dần theo doanh thu, 12 rows/trang.

---

## 🎯 Use case thực tế

### 1. Category performance review (monthly)
- Lọc category = "Đồ uống" → xem trend, so với category khác
- Top 10 SKU đồ uống nào đang dẫn đầu
- GM % của category có đạt target không

### 2. Channel strategy
- Filter channel = "Online / E-comm" → xem growth rate
- So sánh GM của Online (32%) vs GT (22%) → dịch chuyển resource?
- Which SKU bán tốt nhất trên Online?

### 3. Trade promotion audit
- Sort promo ROI giảm dần → các campaign nào lãi nhất
- Filter các promo có ROI < 0 → tại sao lỗ? Discount quá sâu? Trade spend quá cao?
- ROI theo type: BOGO vs Discount vs Bundle cái nào hiệu quả nhất?

### 4. Regional expansion
- Xem regional chart → miền nào yếu → invest distribution
- ĐB Sông Hồng vs Đông Nam Bộ nước nào bán tốt hơn? Phù hợp với product mix?

### 5. SKU rationalization
- Filter status = "Discontinued" → xem doanh thu các SKU đã ngừng
- SKU nào có GM% thấp bất thường? → xem xét tăng giá hoặc ngừng

### 6. Seasonal planning
- Trend chart → xác định peak season (Tết, hè)
- Lên kế hoạch tồn kho & marketing spend cho các tháng peak

---

## 📈 Benchmarks ngành FMCG Việt Nam

| Chỉ số | Benchmark | SCG demo |
|--------|-----------|----------|
| Gross Margin | 35-45% | 42.3% ✓ |
| GT share of revenue | 50-65% | ~55% ✓ |
| MT share | 25-35% | ~30% ✓ |
| Online share (đang tăng) | 10-18% | ~15% ✓ |
| Trade promo ROI | 30-60% positive | 46% ✓ |
| Tết seasonality boost | +30-40% | ~+35% ✓ |

Dữ liệu demo được điều chỉnh để phản ánh benchmark thực tế ngành.

---

## ⚠️ Lưu ý khi áp dụng cho dữ liệu thật

1. **Data volume**: Dashboard test với 60 SKU × 15 tháng × 3 kênh. Nếu bạn có 500+ SKU hoặc daily granularity, cần pre-aggregate hoặc chia nhỏ
2. **Multi-currency**: Hiện chỉ support VND. Nếu có USD/export, cần thêm currency column
3. **Inventory tracking**: Dashboard này focus on Sell-Out (bán ra). Muốn thêm Sell-In (bán cho distributor) cần thêm fact_shipment
4. **Market share**: Không có data competitor. Muốn track market share cần import Nielsen/Kantar
5. **Distribution KPIs**: ACV (All Commodity Volume), numeric distribution — cần data retailer panel
6. **Bảo mật**: Sales data thường sensitive → KHÔNG public Apps Script URL với quyền "Anyone"; dùng "Anyone with Google account" + email whitelist

---

## 🔍 So sánh với tools ngành FMCG

| Tool | Function | Cost | vs Dashboard này |
|------|----------|------|------------------|
| Nielsen Retail Measurement | Market share | $$$ | Không có |
| Kantar Worldpanel | Consumer panel | $$$ | Không có |
| Tableau/Power BI | Visualization | $$ | ✅ Equivalent |
| Excel / Google Sheets | Data entry | Free | Data source |
| SAP CRM | Trade promotion | $$$ | Simplified version |
| **Dashboard này** | **Internal sales analytics** | **Free** | **Good for SME FMCG** |

---

**Tóm lại**: Dashboard FMCG đầy đủ với 4 KPI + 6 biểu đồ chuyên ngành (bao gồm promo ROI analysis — thứ rất đặc trưng của FMCG), 4 filter tương tác, kèm Apps Script auto-compute ROI và gross margin. Phù hợp cho SME hoặc startup FMCG muốn có dashboard nhanh mà không tốn phí Power BI/Tableau.
