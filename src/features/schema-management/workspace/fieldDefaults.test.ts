import { describe, expect, it } from 'vitest';
import { generateDisplayName, inferFieldType } from './fieldDefaults';

describe('generateDisplayName', () => {
  it.each([
    ['AccountName', 'Account Name'], ['StatementPeriod', 'Statement Period'], ['transactionDate', 'Transaction Date'],
    ['TaxIdentificationNumber', 'Tax Identification Number'], ['GSTNumber', 'GST Number'], ['VATAmount', 'VAT Amount'], ['invoice_number', 'Invoice Number'],
  ])('%s -> %s', (input, expected) => expect(generateDisplayName(input)).toBe(expected));
});

describe('inferFieldType', () => {
  it.each([
    ['TransactionDate', 'date'], ['BirthDate', 'date'], ['ExpiryDate', 'date'],
    ['OpeningBalance', 'currency'], ['TransactionAmount', 'currency'], ['InvoiceTotal', 'currency'], ['UnitPrice', 'currency'],
    ['ItemCount', 'number'], ['InterestRate', 'number'], ['CompletionPercentage', 'number'],
    ['IsActive', 'boolean'], ['HasSignature', 'boolean'], ['ReviewedFlag', 'boolean'],
    ['BillingAddress', 'address'], ['Address', 'address'],
    ['LineItems', 'table'], ['Transactions', 'table'], ['Entries', 'table'],
    ['AccountName', 'string'], ['Island', 'string'],
  ])('%s -> %s', (input, expected) => expect(inferFieldType(input)).toBe(expected));
});
