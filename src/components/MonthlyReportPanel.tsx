import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Truck,
  IndianRupee,
  X,
  CheckCircle2,
  Package,
} from 'lucide-react';
import { formatOrderCode, type OrderRecord } from '../types';
import {
  buildMonthlyReportCsv,
  countOrderUnits,
  filterOrdersByMonth,
  formatMonthLabel,
  formatReportDate,
  getAvailableReportMonths,
  getReportFilename,
  summarizeMonthlyReport,
  triggerCsvDownload,
  type ReportType,
} from '../utils/reports';

interface MonthlyReportPanelProps {
  orders: OrderRecord[];
  onClose: () => void;
  onExported: (filename: string) => void;
}

const REPORT_OPTIONS: Array<{
  type: ReportType;
  label: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    type: 'combined',
    label: 'Combined Report',
    desc: 'Summary, product totals, deliveries & payments',
    icon: FileSpreadsheet,
  },
  {
    type: 'sales',
    label: 'Sales Report',
    desc: 'Revenue breakdown, payment splits & product sales',
    icon: IndianRupee,
  },
  {
    type: 'delivery',
    label: 'Delivery Report',
    desc: 'Order status, addresses, coordinates & item counts',
    icon: Truck,
  },
];

export const MonthlyReportPanel: React.FC<MonthlyReportPanelProps> = ({
  orders,
  onClose,
  onExported,
}) => {
  const availableMonths = useMemo(
    () => getAvailableReportMonths(orders),
    [orders]
  );
  const [selectedMonth, setSelectedMonth] = useState<string>(
    availableMonths[0] ?? getAvailableReportMonths([])[0]
  );
  const [reportType, setReportType] = useState<ReportType>('combined');
  const [lastExported, setLastExported] = useState<string | null>(null);

  useEffect(() => {
    if (!availableMonths.includes(selectedMonth) && availableMonths.length > 0) {
      setSelectedMonth(availableMonths[0]);
    }
  }, [availableMonths, selectedMonth]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const monthOrders = useMemo(
    () => filterOrdersByMonth(orders, selectedMonth),
    [orders, selectedMonth]
  );
  const summary = useMemo(
    () => summarizeMonthlyReport(orders, selectedMonth),
    [orders, selectedMonth]
  );
  const filename = getReportFilename(selectedMonth, reportType);
  const previewOrders = useMemo(() => [...monthOrders].reverse().slice(0, 8), [monthOrders]);

  const handleDownload = () => {
    if (monthOrders.length === 0) return;
    const csv = buildMonthlyReportCsv(orders, selectedMonth, reportType);
    triggerCsvDownload(csv, filename);
    setLastExported(filename);
    onExported(filename);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0E2915]/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="monthly-report-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] bg-[#FAF6EC] rounded-2xl border border-[#D9C79B] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-br from-[#13361C] to-[#0E2915] text-[#FBF6E9] px-5 py-4 border-b-2 border-[#B68B38]/60 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2
              id="monthly-report-title"
              className="font-display text-xl font-semibold leading-tight"
            >
              Monthly Reports
            </h2>
            <p className="text-xs text-[#E6D4A3] mt-0.5">
              Export delivery logs and sales summaries as CSV
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close monthly reports"
            className="p-2 rounded-full hover:bg-white/10 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label
                htmlFor="report-month-select"
                className="block text-xs font-bold uppercase tracking-wider text-[#4F3017] mb-1.5"
              >
                Select Month
              </label>
              <select
                id="report-month-select"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-full rounded-xl bg-white border border-[#D9C79B] px-3.5 py-2.5 text-sm font-semibold text-[#13361C] focus:outline-none focus:ring-2 focus:ring-[#13361C]/30"
              >
                {availableMonths.map((monthKey) => {
                  const count = filterOrdersByMonth(orders, monthKey).length;
                  return (
                    <option key={monthKey} value={monthKey}>
                      {formatMonthLabel(monthKey)} ({count} {count === 1 ? 'order' : 'orders'})
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="rounded-xl bg-white border border-[#E3D7BC] px-3.5 py-2.5 text-xs text-[#665B4B] min-w-0 flex flex-col justify-center">
              <p className="font-semibold text-[#13361C] leading-tight">File Name</p>
              <p className="truncate tabular-nums mt-0.5 leading-tight">{filename}</p>
            </div>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#4F3017] mb-2">
              Report Type
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5" role="radiogroup" aria-label="Report type">
              {REPORT_OPTIONS.map((option) => {
                const Icon = option.icon;
                const selected = reportType === option.type;
                return (
                  <button
                    key={option.type}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setReportType(option.type)}
                    className={`text-left rounded-xl p-3 border transition-colors duration-100 ${
                      selected
                        ? 'bg-[#13361C] text-[#FBF6E9] border-[#13361C]'
                        : 'bg-white text-[#13361C] border-[#E3D7BC] hover:bg-[#F4EDE0]'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          selected ? 'text-[#E6D4A3]' : 'text-[#5E8439]'
                        }`}
                      />
                      <span className="text-xs font-bold leading-tight">
                        {option.label}
                      </span>
                    </div>
                    <p
                      className={`text-[11px] leading-snug ${
                        selected ? 'text-[#DCE5D8]' : 'text-[#665B4B]'
                      }`}
                    >
                      {option.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white rounded-xl border border-[#E3D7BC] p-3">
              <p className="text-[11px] text-[#665B4B]">Total Orders</p>
              <p className="text-xl font-bold text-[#13361C] tabular-nums mt-0.5">
                {summary.totalOrders}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-[#E3D7BC] p-3">
              <p className="text-[11px] text-[#665B4B]">Delivered</p>
              <p className="text-xl font-bold text-[#5E8439] tabular-nums mt-0.5">
                {summary.deliveredOrders}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-[#E3D7BC] p-3">
              <p className="text-[11px] text-[#665B4B]">Gross Sales</p>
              <p className="text-xl font-bold text-[#4F3017] tabular-nums mt-0.5">
                ₹{summary.grossSales.toFixed(0)}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-[#E3D7BC] p-3">
              <p className="text-[11px] text-[#665B4B]">Units Sold</p>
              <p className="text-xl font-bold text-[#13361C] tabular-nums mt-0.5">
                {summary.totalUnitsSold}
              </p>
            </div>
          </div>

          {monthOrders.length > 0 && (
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#665B4B] px-1">
              <span>
                Collected:{' '}
                <strong className="text-[#13361C] tabular-nums">
                  ₹{summary.collectedRevenue.toFixed(0)}
                </strong>
              </span>
              <span>
                COD Pending:{' '}
                <strong className="text-[#B68B38] tabular-nums">
                  ₹{summary.pendingCodRevenue.toFixed(0)}
                </strong>
              </span>
              <span>
                Refunded:{' '}
                <strong className="text-blue-700 tabular-nums">
                  ₹{summary.refundedRevenue.toFixed(0)}
                </strong>
              </span>
              <span>
                Cancelled:{' '}
                <strong className="text-red-700 tabular-nums">
                  {summary.cancelledOrders}
                </strong>
              </span>
            </div>
          )}

          {summary.topProducts.length > 0 && reportType !== 'delivery' && (
            <section className="bg-white rounded-xl border border-[#E3D7BC] overflow-hidden">
              <div className="px-4 py-2.5 bg-[#F4EDE0]/70 border-b border-[#EFE7D6] flex items-center gap-2">
                <Package className="w-4 h-4 text-[#5E8439]" />
                <h3 className="text-xs font-bold text-[#13361C]">
                  Product Breakdown
                </h3>
              </div>
              <div className="divide-y divide-[#EFE7D6]">
                {summary.topProducts.map((product) => (
                  <div
                    key={product.title}
                    className="px-4 py-2 flex items-center justify-between text-xs"
                  >
                    <span className="font-semibold text-[#13361C] truncate pr-2">
                      {product.title}
                    </span>
                    <div className="flex items-center gap-4 shrink-0 tabular-nums">
                      <span className="text-[#665B4B]">
                        {product.units} {product.units === 1 ? 'unit' : 'units'}
                      </span>
                      <span className="font-bold text-[#4F3017] w-16 text-right">
                        ₹{product.revenue.toFixed(0)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {monthOrders.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#E3D7BC] py-10 px-4 text-center">
              <FileSpreadsheet className="w-8 h-8 text-[#B68B38] mx-auto mb-2 opacity-80" />
              <p className="text-sm font-semibold text-[#13361C]">
                No orders recorded for {summary.monthLabel}
              </p>
              <p className="text-xs text-[#665B4B] mt-1">
                Choose another month with completed or active orders to export a CSV report.
              </p>
            </div>
          ) : (
            <section className="bg-white rounded-xl border border-[#E3D7BC] overflow-hidden">
              <div className="px-4 py-2.5 bg-[#F4EDE0]/70 border-b border-[#EFE7D6] flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#13361C]">
                  Order Preview
                </h3>
                <span className="text-[11px] text-[#665B4B] tabular-nums">
                  Showing {previewOrders.length} of {monthOrders.length}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#EFE7D6] text-[11px] text-[#665B4B]">
                      <th className="py-2 px-3 font-semibold whitespace-nowrap">Order</th>
                      <th className="py-2 px-3 font-semibold whitespace-nowrap">Date</th>
                      <th className="py-2 px-3 font-semibold whitespace-nowrap">Status</th>
                      <th className="py-2 px-3 font-semibold whitespace-nowrap">
                        {reportType === 'delivery' ? 'Units' : 'Payment'}
                      </th>
                      <th className="py-2 px-3 font-semibold text-right whitespace-nowrap">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE7D6]">
                    {previewOrders.map((order) => (
                      <tr key={order.id} className="hover:bg-[#FAF6EC]/70">
                        <td className="py-2 px-3 font-bold text-[#13361C] tabular-nums whitespace-nowrap">
                          {formatOrderCode(order.id)}
                        </td>
                        <td className="py-2 px-3 text-[#665B4B] tabular-nums whitespace-nowrap">
                          {formatReportDate(order.timestamp)}
                        </td>
                        <td className="py-2 px-3 text-[#13361C] whitespace-nowrap">
                          {order.status}
                        </td>
                        <td className="py-2 px-3 text-[#665B4B] whitespace-nowrap">
                          {reportType === 'delivery'
                            ? countOrderUnits(order)
                            : order.paymentStatus === 'Pending'
                              ? 'COD Pending'
                              : order.paymentStatus || 'Paid'}
                        </td>
                        <td className="py-2 px-3 text-right font-bold text-[#4F3017] tabular-nums whitespace-nowrap">
                          ₹{Number(order.total) || 0}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>

        <div className="px-5 py-3.5 bg-white border-t border-[#E3D7BC] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
          <div className="text-xs text-[#665B4B] min-w-0 w-full sm:w-auto overflow-hidden">
            {lastExported ? (
              <span className="flex items-center gap-1.5 text-[#5E8439] font-semibold min-w-0 max-w-full">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span className="truncate min-w-0">Downloaded {lastExported}</span>
              </span>
            ) : (
              <span>Excel-compatible UTF-8 CSV</span>
            )}
          </div>
          <div className="flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#D9C79B] text-xs font-semibold text-[#4F3017] hover:bg-[#F4EDE0] transition-colors"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={monthOrders.length === 0}
              className="px-4 py-2 rounded-xl bg-[#13361C] text-[#FBF6E9] text-xs font-bold hover:bg-[#0E2915] disabled:opacity-45 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-[#E6D4A3]" />
              <span>Download CSV</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
