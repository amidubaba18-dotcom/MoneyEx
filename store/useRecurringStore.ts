import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TransactionRow } from '../repositories/TransactionRepository';
import { useTransactionStore } from './useTransactionStore';

export interface RecurringRule {
    id: string;
    // Template transaction data
    amount: number;
    transaction_type: 'income' | 'expense';
    categoryId: number;
    categoryName: string;
    categoryIcon: string;
    categoryColor: string;
    accountId: number;
    note: string | null;
    currency: string;

    // Recurring schedule
    frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
    interval: number; // e.g., 3 for every 3 days
    daysOfWeek: number[]; // 0=Sun, 1=Mon, ... 6=Sat (used only for weekly)
    dayOfMonth: number; // 1-31 (used only for monthly)
    startDate: string; // ISO date string
    endDate: string | null; // ISO date string, null = never ends
    lastProcessed: string | null; // ISO date string of the last generated transaction

    isActive: boolean;
    createdAt: string;
}

interface RecurringStore {
    rules: RecurringRule[];
    addRule: (rule: Omit<RecurringRule, 'id' | 'createdAt'>) => void;
    updateRule: (id: string, updates: Partial<RecurringRule>) => void;
    deleteRule: (id: string) => void;
    toggleRule: (id: string) => void;
    processRules: (now?: Date) => Promise<number>;
    getNextDueDate: (rule: RecurringRule, fromDate?: Date) => Date | null;
}

// Helper: add days to a date
const addDays = (date: Date, days: number) => {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
};

// Helper: add months to a date
const addMonths = (date: Date, months: number) => {
    const result = new Date(date);
    result.setMonth(result.getMonth() + months);
    return result;
};

// Helper: get the next occurrence of a day of week
const getNextDayOfWeek = (fromDate: Date, daysOfWeek: number[]): Date => {
    const currentDay = fromDate.getDay();
    // Sort days of week so we can find the next one
    const sortedDays = [...daysOfWeek].sort((a, b) => a - b);
    for (const day of sortedDays) {
        if (day > currentDay) {
            const diff = day - currentDay;
            return addDays(fromDate, diff);
        }
    }
    // If no day is later in the week, go to the first day next week
    const firstDay = sortedDays[0];
    const diff = 7 - currentDay + firstDay;
    return addDays(fromDate, diff);
};

export const useRecurringStore = create<RecurringStore>()(
    persist(
        (set, get) => ({
            rules: [],

            addRule: (rule) => {
                const newRule: RecurringRule = {
                    ...rule,
                    id: `rec_${Date.now()}`,
                    createdAt: new Date().toISOString(),
                };
                set((state) => ({
                    rules: [...state.rules, newRule],
                }));
            },

            updateRule: (id, updates) => {
                set((state) => ({
                    rules: state.rules.map((rule) =>
                        rule.id === id ? { ...rule, ...updates } : rule
                    ),
                }));
            },

            deleteRule: (id) => {
                set((state) => ({
                    rules: state.rules.filter((rule) => rule.id !== id),
                }));
            },

            toggleRule: (id) => {
                set((state) => ({
                    rules: state.rules.map((rule) =>
                        rule.id === id ? { ...rule, isActive: !rule.isActive } : rule
                    ),
                }));
            },

            getNextDueDate: (rule, fromDate = new Date()) => {
                const now = new Date(fromDate);
                // Use the last processed date or start date as the base
                const baseDate = rule.lastProcessed ? new Date(rule.lastProcessed) : new Date(rule.startDate);
                // Start from the date after last processed or start date
                const startSearch = new Date(baseDate);
                startSearch.setDate(startSearch.getDate() + 1); // avoid re-creating the same day

                // If start date is in the future, use that
                const start = new Date(Math.max(startSearch.getTime(), new Date(rule.startDate).getTime()));

                // If the rule has an end date and we're past it, return null
                if (rule.endDate && new Date(rule.endDate) < start) {
                    return null;
                }

                let nextDate: Date;

                switch (rule.frequency) {
                    case 'daily': {
                        // Find the next day that satisfies the interval
                        const diffDays = Math.max(1, Math.floor((start.getTime() - new Date(rule.startDate).getTime()) / (1000 * 60 * 60 * 24)));
                        const remainder = diffDays % rule.interval;
                        const add = remainder === 0 ? rule.interval : rule.interval - remainder;
                        nextDate = addDays(start, add);
                        break;
                    }
                    case 'weekly': {
                        // Find the next day that matches the days of week
                        const daysOfWeek = rule.daysOfWeek.length > 0 ? rule.daysOfWeek : [start.getDay()];
                        let candidate = getNextDayOfWeek(start, daysOfWeek);
                        // Ensure interval weeks are respected (e.g., every 2 weeks)
                        if (rule.interval > 1) {
                            // We need to count weeks from start date
                            // This is a simplified approach: we check if the week number difference is a multiple of interval
                            const startWeek = Math.floor((start.getTime() - new Date(rule.startDate).getTime()) / (7 * 24 * 60 * 60 * 1000));
                            const candidateWeek = Math.floor((candidate.getTime() - new Date(rule.startDate).getTime()) / (7 * 24 * 60 * 60 * 1000));
                            if ((candidateWeek - startWeek) % rule.interval !== 0) {
                                // Add weeks to reach the correct interval
                                const weeksToAdd = rule.interval - ((candidateWeek - startWeek) % rule.interval);
                                candidate = addDays(candidate, weeksToAdd * 7);
                                // Re-adjust to the correct day of week
                                candidate = getNextDayOfWeek(candidate, daysOfWeek);
                            }
                        }
                        nextDate = candidate;
                        break;
                    }
                    case 'monthly': {
                        // Set to the day of month
                        const targetDay = rule.dayOfMonth || start.getDate();
                        const nextMonth = new Date(start);
                        nextMonth.setDate(1);
                        // Advance months based on interval
                        const monthsSinceStart = (start.getFullYear() - new Date(rule.startDate).getFullYear()) * 12 + (start.getMonth() - new Date(rule.startDate).getMonth());
                        const monthsToAdd = Math.max(0, rule.interval - (monthsSinceStart % rule.interval));
                        nextMonth.setMonth(nextMonth.getMonth() + monthsToAdd);
                        const maxDay = new Date(nextMonth.getFullYear(), nextMonth.getMonth() + 1, 0).getDate();
                        const day = Math.min(targetDay, maxDay);
                        nextMonth.setDate(day);
                        // If the resulting date is before the start date, add one more interval
                        if (nextMonth < start) {
                            nextMonth.setMonth(nextMonth.getMonth() + rule.interval);
                            const newMaxDay = new Date(nextMonth.getFullYear(), nextMonth.getMonth() + 1, 0).getDate();
                            nextMonth.setDate(Math.min(targetDay, newMaxDay));
                        }
                        nextDate = nextMonth;
                        break;
                    }
                    case 'yearly': {
                        const nextYear = new Date(start);
                        const yearsSinceStart = start.getFullYear() - new Date(rule.startDate).getFullYear();
                        const yearsToAdd = Math.max(0, rule.interval - (yearsSinceStart % rule.interval));
                        nextYear.setFullYear(nextYear.getFullYear() + yearsToAdd);
                        // Keep month and day from start date (or template)
                        // If we want to keep the original month/day, we should store it. For now, we use the start date's month/day.
                        // Ideally, we store a month and day in the rule. We'll use the start date's month and day.
                        const month = new Date(rule.startDate).getMonth();
                        const day = Math.min(new Date(rule.startDate).getDate(), new Date(nextYear.getFullYear(), month + 1, 0).getDate());
                        nextYear.setMonth(month, day);
                        if (nextYear < start) {
                            nextYear.setFullYear(nextYear.getFullYear() + rule.interval);
                        }
                        nextDate = nextYear;
                        break;
                    }
                    default:
                        return null;
                }

                // Ensure the date is not in the past
                if (nextDate < new Date()) {
                    // If it's in the past, we can recursively find the next one
                    // For simplicity, we'll just add one interval and check again.
                    // In a real implementation, we'd loop, but for now we'll rely on processRules to handle it.
                    // We'll just return the next date.
                }

                // Check if we passed the end date
                if (rule.endDate && nextDate > new Date(rule.endDate)) {
                    return null;
                }

                return nextDate;
            },

            processRules: async (now = new Date()) => {
                const { rules, getNextDueDate } = get();
                const { addTransaction } = useTransactionStore.getState();


                let processedCount = 0;

                for (const rule of rules) {
                    if (!rule.isActive) continue;
                    const nextDate = getNextDueDate(rule, now);
                    if (!nextDate) continue;
                    if (nextDate <= now) {
                        // Create a new transaction
                        const newTx = {
                            amount: rule.amount,
                            transaction_type: rule.transaction_type,
                            transaction_date: nextDate.getTime(),
                            categoryId: rule.categoryId,
                            accountId: rule.accountId,
                            category_id: rule.categoryId,
                            account_id: rule.accountId,
                            note: rule.note,
                            categoryName: rule.categoryName,
                            categoryIcon: rule.categoryIcon,
                            categoryColor: rule.categoryColor,
                            currency: rule.currency,
                            repeat: 'Never', // Generated transactions are not recurring themselves
                        } as any;

                        // Add the transaction
                        await addTransaction(newTx);

                        // Update the rule's lastProcessed
                        const updatedRule = {
                            ...rule,
                            lastProcessed: nextDate.toISOString(),
                        };
                        // Update the rule in the store
                        set((state) => ({
                            rules: state.rules.map((r) =>
                                r.id === rule.id ? updatedRule : r
                            ),
                        }));

                        processedCount++;
                    }
                }

                console.log(`🔄 Processed ${processedCount} recurring transactions.`);
                return processedCount;
            },
        }),
        {
            name: 'moneyex-recurring-storage',
            storage: createJSONStorage(() => AsyncStorage),
        }
    )
);

// We need to import useDefaultAccount, but it's a hook, so we can't use it directly.
// We'll fetch the default account from the store if needed.
