/**
 * ============================================================
 *  SCG · FMCG SALES DASHBOARD – Apps Script Web API
 * ============================================================
 *
 *  Đọc dữ liệu FMCG từ Google Sheet, trả JSON cho dashboard HTML.
 *
 *  SHEETS MONG ĐỢI (đúng 6 sheet, đúng tên):
 *   1. dim_products
 *   2. dim_regions
 *   3. fact_monthly_sales
 *   4. fact_regional_sales
 *   5. fact_promotions
 *   6. summary_by_category
 *
 *  HƯỚNG DẪN DEPLOY — xem README_FMCG.md
 *  ============================================================
 */

function doGet(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    const payload = {
      dim_products:           readSheet(ss, 'dim_products'),
      dim_regions:            readSheet(ss, 'dim_regions'),
      fact_monthly_sales:     readSheet(ss, 'fact_monthly_sales'),
      fact_regional_sales:    readSheet(ss, 'fact_regional_sales'),
      fact_promotions:        readSheet(ss, 'fact_promotions'),
      summary_by_category:    readSheet(ss, 'summary_by_category'),
      meta: {
        source: 'google_sheets_live',
        spreadsheet_name: ss.getName(),
        company: 'Saigon Consumer Goods',
        last_updated: new Date().toISOString(),
        total_records: 0
      }
    };

    payload.meta.total_records = payload.fact_monthly_sales.length;

    // Auto-recompute ROI for promotions (in case user edited trade_spend or incremental_revenue)
    payload.fact_promotions.forEach(p => {
      const spend = Number(p.trade_spend_vnd);
      const incRev = Number(p.incremental_revenue_vnd);
      if (spend > 0) {
        const grossProfit = incRev * 0.35; // Assumed 35% margin post-discount
        p.roi_pct = Math.round(((grossProfit - spend) / spend) * 1000) / 10;
      }
    });

    // Auto-recompute gross_margin for sales (if user edited revenue or cost)
    payload.fact_monthly_sales.forEach(s => {
      const rev = Number(s.revenue_vnd);
      const cost = Number(s.cost_vnd);
      if (!isNaN(rev) && !isNaN(cost)) {
        s.gross_margin_vnd = rev - cost;
      }
    });

    return ContentService
      .createTextOutput(JSON.stringify(payload))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({
        error: true,
        message: err.message,
        stack: err.stack
      }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}


function readSheet(spreadsheet, sheetName) {
  const sheet = spreadsheet.getSheetByName(sheetName);
  if (!sheet) {
    throw new Error('Không tìm thấy sheet: "' + sheetName + '". Kiểm tra lại tên sheet.');
  }

  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];

  const headers = values[0].map(h => String(h).trim());
  const rows = values.slice(1);

  return rows.map(row => {
    const obj = {};
    headers.forEach((key, idx) => {
      let v = row[idx];
      if (v instanceof Date) {
        v = Utilities.formatDate(v, 'UTC', 'yyyy-MM-dd');
      }
      if (v === null || v === undefined) v = '';
      obj[key] = v;
    });
    return obj;
  });
}


/**
 * Test function — chạy trong Apps Script editor để verify
 */
function testReadData() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheets = ['dim_products', 'dim_regions', 'fact_monthly_sales',
                  'fact_regional_sales', 'fact_promotions', 'summary_by_category'];

  sheets.forEach(name => {
    try {
      const data = readSheet(ss, name);
      Logger.log('✓ ' + name + ': ' + data.length + ' rows');
      if (data.length > 0) {
        Logger.log('  Columns: ' + Object.keys(data[0]).join(', '));
      }
    } catch (err) {
      Logger.log('✗ ' + name + ': ' + err.message);
    }
  });
}


/**
 * Optional: Compute business metrics for quick verification
 */
function computeFMCGMetrics() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sales = readSheet(ss, 'fact_monthly_sales');
  const promos = readSheet(ss, 'fact_promotions');

  let totalRev = 0, totalVol = 0, totalGM = 0;
  sales.forEach(s => {
    totalRev += Number(s.revenue_vnd || 0);
    totalVol += Number(s.units_sold || 0);
    totalGM += Number(s.gross_margin_vnd || 0);
  });

  const gmPct = totalRev ? (totalGM / totalRev * 100) : 0;
  const avgROI = promos.length ? promos.reduce((s,p) => s + Number(p.roi_pct || 0), 0) / promos.length : 0;
  const positiveROI = promos.filter(p => Number(p.roi_pct) > 0).length;

  Logger.log('=== FMCG METRICS ===');
  Logger.log('Total revenue: ' + (totalRev/1e9).toFixed(2) + ' tỷ VND');
  Logger.log('Total volume: ' + (totalVol/1e6).toFixed(2) + ' triệu đơn vị');
  Logger.log('Gross margin: ' + gmPct.toFixed(1) + '%');
  Logger.log('Avg Promo ROI: ' + avgROI.toFixed(1) + '%');
  Logger.log('Positive ROI: ' + positiveROI + '/' + promos.length);
}
