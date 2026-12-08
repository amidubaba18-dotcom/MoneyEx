export interface TransactionRow {
    id: number;
    amount: number;
    transaction_type: 'income' | 'expense';
    transaction_date: number;
    categoryId: number;
    accountId: number;
    category_id: number;
    account_id: number | null;
    note: string | null;
    category_name: string | null;
    category_icon: string | null;
    category_color: string | null;
    currency: string;
    repeat: string;
}
