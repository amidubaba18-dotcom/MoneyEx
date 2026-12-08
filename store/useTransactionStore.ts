import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TransactionRow } from '../repositories/TransactionRepository';

interface TransactionStore {
    transactions: TransactionRow[];
    recentTransactions: TransactionRow[];
    addTransaction: (transaction: Omit<TransactionRow, 'id'> & { 
        categoryName?: string; 
        categoryIcon?: string; 
        categoryColor?: string;
        currency?: string;
        repeat?: string;
    }) => Promise<void>;
    updateTransaction: (id: number, updates: Partial<TransactionRow>) => Promise<void>;
    deleteTransaction: (id: number) => Promise<void>;
    resetAllTransactions: () => Promise<void>;
    deleteTransactionsByRange: (startDate: Date, endDate: Date) => Promise<number>;
}

export const useTransactionStore = create<TransactionStore>()(
    persist(
        (set, get) => ({
            transactions: [],
            recentTransactions: [],

            addTransaction: async (transaction) => {
                const newTx: TransactionRow = {
                    id: Date.now(),
                    ...transaction,
                    category_name: transaction.categoryName || transaction.category_name || null,
                    category_icon: transaction.categoryIcon || transaction.category_icon || null,
                    category_color: transaction.categoryColor || transaction.category_color || null,
                    currency: transaction.currency || 'GHS',
                    repeat: transaction.repeat || 'Never',
                } as TransactionRow;

                set((state) => {
                    const updatedTransactions = [newTx, ...state.transactions];
                    const updatedRecent = updatedTransactions.slice(0, 10);
                    return {
                        transactions: updatedTransactions,
                        recentTransactions: updatedRecent,
                    };
                });
            },

            updateTransaction: async (id, updates) => {
                set((state) => {
                    const updatedTransactions = state.transactions.map((t) =>
                        t.id === id ? { ...t, ...updates } : t
                    );
                    const updatedRecent = updatedTransactions.slice(0, 10);
                    return {
                        transactions: updatedTransactions,
                        recentTransactions: updatedRecent,
                    };
                });
            },

            deleteTransaction: async (id) => {
                set((state) => {
                    const updated = state.transactions.filter((t) => t.id !== id);
                    return {
                        transactions: updated,
                        recentTransactions: updated.slice(0, 10),
                    };
                });
            },

            deleteTransactionsByRange: async (startDate, endDate) => {
                const { transactions } = get();
                const toDelete = transactions.filter(t => {
                    const d = new Date(t.transaction_date);
                    return d >= startDate && d <= endDate;
                });
                if (toDelete.length === 0) return 0;
                const idsToDelete = new Set(toDelete.map(t => t.id));
                set((state) => {
                    const remaining = state.transactions.filter(t => !idsToDelete.has(t.id));
                    return {
                        transactions: remaining,
                        recentTransactions: remaining.slice(0, 10),
                    };
                });
                return toDelete.length;
            },

            resetAllTransactions: async () => {
                set({ transactions: [], recentTransactions: [] });
                await AsyncStorage.removeItem('moneyex-transactions-storage');
            },
        }),
        {
            name: 'moneyex-transactions-storage',
            storage: createJSONStorage(() => AsyncStorage),
        }
    )
);
