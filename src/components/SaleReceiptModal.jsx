import React from 'react'
import { Printer } from 'lucide-react'
import { Modal } from './ui/Modal'
import { Button } from './ui/Button'
import { formatCurrency, formatDate } from '../lib/utils'
import { useTenant } from '../context/TenantContext'

export function SaleReceiptModal({
  sale,
  onClose,
  tenantName = 'OMESTOCK',
  title = 'Sales Receipt Preview',
  closeLabel = 'Done',
}) {
  const { enterpriseSettings } = useTenant()
  if (!sale) return null

  return (
    <Modal
      isOpen={Boolean(sale)}
      onClose={onClose}
      title={title}
      maxWidth="sm:max-w-xl max-w-md"
    >
      <div className="space-y-5">
        {/* Thermal / Paper Receipt Slip Aesthetics */}
        <div className="bg-subtle border border-border rounded-2xl p-5 sm:p-6 space-y-4 font-mono tabular-nums text-xs">
          {/* Receipt Header */}
          <div className="text-center space-y-1 pb-3 border-b border-dashed border-border">
            <h3 className="font-black text-base tracking-tight text-ink-primary font-sans">
              {tenantName}
            </h3>
            <p className="text-[11px] text-ink-secondary font-sans">
              {sale.storeName || 'Main Store'}
            </p>
            <div className="text-[10px] text-ink-muted uppercase tracking-widest pt-1">
              OFFICIAL SALES RECEIPT
            </div>
          </div>

          {/* Receipt Details Header */}
          <div className="space-y-1 text-ink-secondary">
            <div className="flex justify-between">
              <span className="font-bold">Receipt #:</span>
              <span className="font-extrabold text-ink-primary">
                {sale.invoiceNumber || sale.receiptNumber || 'INV-SALE'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="font-bold">Date &amp; Time:</span>
              <span>{formatDate(sale.timestamp || sale.createdAt)}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-bold">Cashier / Staff:</span>
              <span>{sale.salespersonName || sale.staffName || 'Staff'}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-bold">Customer:</span>
              <span className="text-right tabular-nums">
                {sale.customerName || 'Walk-in Customer'}
                {sale.customerPhone ? ` (${sale.customerPhone})` : ''}
              </span>
            </div>
            {sale.customerTin && (
              <div className="flex justify-between">
                <span className="font-bold">Customer TIN:</span>
                <span className="tabular-nums">{sale.customerTin}</span>
              </div>
            )}
          </div>

          {/* Items Breakdown Table */}
          <div className="pt-2 border-t border-dashed border-border">
            <div className="flex justify-between text-ink-secondary font-bold pb-1.5 border-b border-border text-[11px]">
              <span>Item</span>
              <span className="text-right">Qty &bull; Price &bull; Subtotal</span>
            </div>

            <div className="divide-y divide-border py-1">
              {(sale.items || []).map((it, idx) => {
                const price = it.price ?? 0
                const qty = it.quantity ?? 1
                const subtotal = it.subtotal ?? price * qty

                return (
                  <div key={idx} className="py-1.5 flex justify-between items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-ink-primary truncate">{it.productName}</p>
                      <p className="text-[10px] text-ink-secondary">
                        {qty} x {formatCurrency(price)}
                      </p>
                    </div>
                    <span className="font-bold text-ink-primary whitespace-nowrap">
                      {formatCurrency(subtotal)}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Totals Section */}
          <div className="pt-3 border-t-2 border-primary space-y-1.5">
            <div className="flex justify-between text-sm sm:text-base font-black text-ink-primary">
              <span>TOTAL AMOUNT:</span>
              <span>{formatCurrency(sale.totalAmount ?? sale.total ?? 0)}</span>
            </div>

            <div className="flex justify-between text-ink-secondary text-[11px] pt-1">
              <span>Payment Method:</span>
              <span className="font-bold text-ink-primary">
                {sale.paymentMethod}
                {sale.bankProvider ? ` (${sale.bankProvider})` : ''}
              </span>
            </div>

            {sale.bankRef && (
              <div className="flex justify-between text-ink-secondary text-[11px]">
                <span>Reference / Code:</span>
                <span className="font-mono tabular-nums text-ink-primary font-bold">{sale.bankRef}</span>
              </div>
            )}

            <div className="flex justify-between text-ink-secondary text-[11px]">
              <span>Payment Status:</span>
              <span
                className={`font-bold ${
                  sale.paymentStatus === 'Unpaid'
                    ? 'text-status-warning-text'
                    : 'text-status-success-text'
                }`}
              >
                {sale.paymentStatus || 'Paid'}
              </span>
            </div>
          </div>

          {/* Footer Note */}
          <div className="text-center pt-3 border-t border-dashed border-border text-[10px] text-ink-muted font-sans">
            {enterpriseSettings?.receiptFooterNote || 'Thank you for your business!'} &bull; OMESTOCK POS
          </div>
        </div>

        {/* Modal Actions */}
        <div className="flex items-center justify-between gap-3 pt-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 text-xs font-bold"
          >
            <Printer className="w-4 h-4 text-ink-secondary" />
            <span>Print Receipt</span>
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={onClose}
            className="text-xs px-5 font-bold"
          >
            {closeLabel}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export default SaleReceiptModal
