export type SchemaPackageDefinitionSummary = { fields: string[]; rules: string[] };

// Registry-side schema definitions. Field and rule counts shown in the catalog are derived from these lists.
export const schemaPackageDefinitions: Record<string, SchemaPackageDefinitionSummary> = {
  'invoice-processing': {
    fields: ['Invoice Number', 'Invoice Date', 'Due Date', 'Vendor Name', 'Vendor Address', 'Bill To', 'Subtotal', 'Tax Amount', 'Total Amount', 'Currency'],
    rules: ['Total equals subtotal plus tax', 'Due date is not before invoice date'],
  },
  'purchase-orders': {
    fields: ['PO Number', 'PO Date', 'Buyer', 'Supplier', 'Ship To', 'Line Items', 'Subtotal', 'Tax Amount', 'Total Amount'],
    rules: ['Total equals subtotal plus tax'],
  },
  'receipt-processing': {
    fields: ['Merchant', 'Transaction Date', 'Payment Method', 'Line Items', 'Tax Amount', 'Tip', 'Total Amount'],
    rules: ['Total is greater than zero'],
  },
  'tax-processing': {
    fields: ['Taxpayer Name', 'Tax ID', 'Tax Year', 'Filing Status', 'Gross Income', 'Deductions', 'Taxable Income', 'Tax Owed', 'Tax Paid', 'Refund Amount', 'Signature Date'],
    rules: ['Taxable income equals gross income minus deductions'],
  },
  'identity-documents': {
    fields: ['Full Name', 'Document Number', 'Date Of Birth', 'Issue Date', 'Expiry Date'],
    rules: ['Expiry date is after issue date'],
  },
};
