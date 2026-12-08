import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, Pressable, SectionList, Platform, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Swipeable } from 'react-native-gesture-handler';
import {
    Plus,
    ChevronLeft,
    ChevronRight,
    ShoppingCart,
    Car,
    Utensils,
    Lightbulb,
    Film,
    HeartPulse,
    GraduationCap,
    Plane,
    Gift,
    ShoppingBag,
    Coffee,
    Smartphone,
    PawPrint,
    Wallet,
    Circle,
    LucideIcon,
    Edit3,
    Trash2,
} from 'lucide-react-native';
import { useTransactionStore } from '../../store/useTransactionStore';
import { useTabBarClearance } from './_layout';
import { useFormatCurrency } from '../../utils/formatCurrency';

// ---------------------------------------------------------------------------
// Same design language as the Summary screen: dark neutral bg, one off-white
// accent, hairline dividers, solid-color icon swatch with a white glyph.
// Swipeable rows for Edit/Delete – matching the Overview screen interaction.
// Shows BOTH income and expense transactions with color coding.
// Income transactions now use a default Wallet icon if no icon is set.
// ---------------------------------------------------------------------------

const CATEGORY_ICONS: Record<string, LucideIcon> = {
    ShoppingCart, Car, Utensils, Lightbulb, Film, HeartPulse,
    GraduationCap, Plane, Gift, ShoppingBag, Coffee, Smartphone, PawPrint,
    Wallet, Circle,
};

/**
 * Get a Lucide icon component for a category name/icon key.
 * Falls back to Wallet for income and Circle for expense if the icon is missing or unknown.
 */
const getCategoryIcon = (
    iconName?: string,
    transactionType?: 'income' | 'expense'
): LucideIcon => {
    if (typeof iconName !== 'string' || !iconName.trim()) {
        // No icon provided – use sensible defaults
        return transactionType === 'income' ? Wallet : Circle;
    }

    const normalized = iconName.trim();
    // Direct match
    if (CATEGORY_ICONS[normalized]) return CATEGORY_ICONS[normalized];

    // Legacy name mapping (for older transactions)
    const legacyNameMap: Record<string, string> = {
        Food: 'Utensils',
        Shopping: 'ShoppingCart',
        Transport: 'Car',
        Bills: 'Wallet',
        Entertainment: 'Film',
        Health: 'HeartPulse',
        Education: 'GraduationCap',
        Travel: 'Plane',
        Gifts: 'Gift',
        ShoppingBag: 'ShoppingBag',
        Coffee: 'Coffee',
        Phone: 'Smartphone',
        Pets: 'PawPrint',
    };

    const mapped = legacyNameMap[normalized];
    if (mapped && CATEGORY_ICONS[mapped]) return CATEGORY_ICONS[mapped];

    // Fallback by transaction type
    return transactionType === 'income' ? Wallet : Circle;
};

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

const formatDateHeader = (date: Date) => {
    const today = startOfDay(new Date());
    const yesterday = startOfDay(new Date(today.getTime() - 86400000));
    const d = startOfDay(date);

    if (d.getTime() === today.getTime()) {
        return `Today · ${date.toLocaleDateString('en-US', { weekday: 'long' })}`;
    } else if (d.getTime() === yesterday.getTime()) {
        return 'Yesterday';
    } else {
        return date.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' });
    }
};

const COLORS = {
    bg: '#1A1A1A',
    textPrimary: '#F2F2F0',
    textMuted: '#8A8A87',
    hairline: 'rgba(242,242,240,0.08)',
    accent: '#F2F2F0',
    textOuter: '#32CD32',
    income: '#4ADE80',
    expense: '#EF4444',
};

export default function ActivityScreen() {
    const router = useRouter();
    const transactions = useTransactionStore((s) => s.transactions);
    const deleteTransaction = useTransactionStore((s) => s.deleteTransaction);
    const tabBarClearance = useTabBarClearance();
    const formatCurrency = useFormatCurrency();

    const [viewedMonth, setViewedMonth] = useState(() => {
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), 1);
    });

    const monthStart = viewedMonth;
    const monthEnd = new Date(viewedMonth.getFullYear(), viewedMonth.getMonth() + 1, 1);

    const goToPrevMonth = () =>
        setViewedMonth(new Date(viewedMonth.getFullYear(), viewedMonth.getMonth() - 1, 1));
    const goToNextMonth = () =>
        setViewedMonth(new Date(viewedMonth.getFullYear(), viewedMonth.getMonth() + 1, 1));

    const monthlyTransactions = useMemo(() => {
        return transactions
            .filter(t => {
                const d = new Date(t.transaction_date);
                return d >= monthStart && d < monthEnd;
            })
            .sort((a, b) => new Date(b.transaction_date).getTime() - new Date(a.transaction_date).getTime());
    }, [transactions, monthStart, monthEnd]);

    const groupedData = useMemo(() => {
        const groups: Record<string, { date: Date; data: typeof monthlyTransactions }> = {};
        monthlyTransactions.forEach(tx => {
            const d = new Date(tx.transaction_date);
            const key = startOfDay(d).toISOString();
            if (!groups[key]) groups[key] = { date: d, data: [] };
            groups[key].data.push(tx);
        });
        return Object.values(groups).map(group => ({
            title: formatDateHeader(group.date),
            data: group.data,
        }));
    }, [monthlyTransactions]);

    const netTotal = useMemo(() => {
        return monthlyTransactions.reduce((sum, t) => {
            return t.transaction_type === 'income' ? sum + t.amount : sum - t.amount;
        }, 0);
    }, [monthlyTransactions]);

    const incomeTotal = useMemo(() => {
        return monthlyTransactions
            .filter(t => t.transaction_type === 'income')
            .reduce((sum, t) => sum + t.amount, 0);
    }, [monthlyTransactions]);

    const expenseTotal = useMemo(() => {
        return monthlyTransactions
            .filter(t => t.transaction_type === 'expense')
            .reduce((sum, t) => sum + t.amount, 0);
    }, [monthlyTransactions]);

    const monthLabel = viewedMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

    const handleEdit = (item: typeof monthlyTransactions[0]) => {
        router.push({
            pathname: '/add-expense',
            params: {
                editId: item.id.toString(),
                amount: item.amount.toString(),
                categoryName: item.category_name || (item.transaction_type === 'income' ? 'Income' : 'Expense'),
                categoryIcon: item.category_icon || '',
                categoryColor: item.category_color || COLORS.textMuted,
                date: new Date(item.transaction_date).toISOString(),
                transactionType: item.transaction_type,
            },
        });
    };

    const handleDelete = (id: number) => {
        Alert.alert('Delete transaction', 'Remove this transaction from your list?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: () => deleteTransaction(id) },
        ]);
    };

    const renderRightActions = (item: typeof monthlyTransactions[0]) => {
        return (
            <View style={styles.swipeActions}>
                <TouchableOpacity
                    style={styles.swipeActionEdit}
                    onPress={() => handleEdit(item)}
                >
                    <Edit3 size={18} color="#FFFFFF" strokeWidth={2} />
                    <Text style={styles.swipeActionText}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={styles.swipeActionDelete}
                    onPress={() => handleDelete(item.id)}
                >
                    <Trash2 size={18} color="#FFFFFF" strokeWidth={2} />
                    <Text style={styles.swipeActionText}>Delete</Text>
                </TouchableOpacity>
            </View>
        );
    };

    const renderTransaction = ({ item }: { item: typeof monthlyTransactions[0] }) => {
        const date = new Date(item.transaction_date);
        const timeStr = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
        const color = item.category_color || COLORS.textMuted;
        const isIncome = item.transaction_type === 'income';
        // Pass transaction type to get a fallback icon
        const Icon = getCategoryIcon(item.category_icon, item.transaction_type);
        const sign = isIncome ? '+' : '-';
        const amountColor = isIncome ? COLORS.income : COLORS.expense;
        const label = item.category_name || (isIncome ? 'Income' : 'Expense');

        return (
            <Swipeable
                renderRightActions={() => renderRightActions(item)}
                overshootRight={false}
                friction={2}
                rightThreshold={40}
                key={item.id}
            >
                <View style={styles.row}>
                    <View style={[styles.iconWrapper, { backgroundColor: color }]}>
                        <Icon size={16} color="#FFFFFF" strokeWidth={2} />
                    </View>
                    <View style={styles.rowTextBlock}>
                        <Text style={styles.rowLabel}>{label}</Text>
                        <Text style={styles.rowTime}>{timeStr}</Text>
                    </View>
                    <Text style={[styles.rowAmount, { color: amountColor }]}>
                        {sign}{formatCurrency(item.amount)}
                    </Text>
                </View>
            </Swipeable>
        );
    };

    const renderSectionHeader = ({ section }: { section: { title: string; data: any[] } }) => (
        <View style={styles.sectionHeader}>
            <Text style={styles.sectionHeaderText}>{section.title}</Text>
        </View>
    );

    const renderEmptyState = () => (
        <View style={styles.emptyContainer}>
            <Text style={styles.emptyEmoji}>📋</Text>
            <Text style={styles.emptyTitle}>No transactions yet</Text>
            <Text style={styles.emptySubtext}>
                Tap the + button to add your first transaction.
            </Text>
        </View>
    );

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <Text style={styles.title}>Transactions</Text>

            <View style={styles.monthNav}>
                <Pressable
                    onPress={goToPrevMonth}
                    hitSlop={12}
                    accessibilityRole="button"
                    accessibilityLabel="Previous month"
                >
                    <ChevronLeft size={22} color={COLORS.textPrimary} strokeWidth={2} />
                </Pressable>
                <Text style={styles.monthLabel}>{monthLabel}</Text>
                <Pressable
                    onPress={goToNextMonth}
                    hitSlop={12}
                    accessibilityRole="button"
                    accessibilityLabel="Next month"
                >
                    <ChevronRight size={22} color={COLORS.textPrimary} strokeWidth={2} />
                </Pressable>
            </View>

            <View style={[styles.row, styles.totalsRow]}>
                <View style={styles.totalsLeft}>
                    <Text style={[styles.totalsLabel, { color: COLORS.textMuted }]}>
                        {monthlyTransactions.length} transaction{monthlyTransactions.length !== 1 ? 's' : ''}
                    </Text>
                    <View style={styles.totalsBreakdown}>
                        <Text style={[styles.totalsIncome, { color: COLORS.income }]}>
                            +{formatCurrency(incomeTotal)}
                        </Text>
                        <Text style={[styles.totalsExpense, { color: COLORS.expense }]}>
                            -{formatCurrency(expenseTotal)}
                        </Text>
                    </View>
                </View>
                <Text style={[styles.rowAmount, { color: netTotal >= 0 ? COLORS.income : COLORS.expense }]}>
                    {formatCurrency(netTotal)}
                </Text>
            </View>

            <SectionList
                sections={groupedData}
                keyExtractor={(item) => item.id.toString()}
                renderItem={renderTransaction}
                renderSectionHeader={renderSectionHeader}
                stickySectionHeadersEnabled={false}
                contentContainerStyle={[
                    styles.listContent,
                    { paddingBottom: tabBarClearance + 24 },
                    groupedData.length === 0 && styles.emptyListContent,
                ]}
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={renderEmptyState}
                ItemSeparatorComponent={() => <View style={styles.hairline} />}
            />

            <Pressable
                style={({ pressed }) => [
                    styles.fab,
                    { bottom: tabBarClearance + 16 },
                    pressed && { transform: [{ scale: 0.94 }] },
                ]}
                onPress={() => router.push('/add-expense')}
                accessibilityRole="button"
                accessibilityLabel="Add expense"
                hitSlop={8}
            >
                <Plus size={20} color={COLORS.bg} strokeWidth={2.5} />
            </Pressable>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.bg },
    title: {
        fontSize: 22,
        fontWeight: '600',
        color: COLORS.textPrimary,
        marginTop: 18,
        marginBottom: 24,
        paddingHorizontal: 24,
    },
    monthNav: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 0,
        marginBottom: 20,
        marginTop: 4,
        paddingHorizontal: 24,
    },
    monthLabel: {
        fontSize: 17,
        fontWeight: '600',
        color: COLORS.textMuted,
        minWidth: 140,
        textAlign: 'center',
    },

    listContent: { paddingHorizontal: 24 },
    emptyListContent: { flex: 1, justifyContent: 'center' },

    totalsRow: {
        paddingHorizontal: 24,
        paddingVertical: 14,
        marginBottom: 4,
        justifyContent: 'space-between',
        borderBottomWidth: 1,
        borderBottomColor: COLORS.hairline,
    },
    totalsLeft: {
        flex: 1,
    },
    totalsLabel: {
        fontSize: 14,
        fontWeight: '500',
    },
    totalsBreakdown: {
        flexDirection: 'row',
        gap: 12,
        marginTop: 2,
    },
    totalsIncome: {
        fontSize: 13,
        fontWeight: '600',
    },
    totalsExpense: {
        fontSize: 13,
        fontWeight: '600',
    },

    sectionHeader: { paddingTop: 20, paddingBottom: 8 },
    sectionHeaderText: {
        fontSize: 13,
        fontWeight: '600',
        color: COLORS.textMuted,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },

    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 14,
        backgroundColor: COLORS.bg,
    },
    hairline: { borderBottomWidth: 1, borderBottomColor: COLORS.hairline },
    rowTextBlock: { flex: 1 },
    rowLabel: { fontSize: 16, color: COLORS.textPrimary },
    rowTime: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
    rowAmount: { fontSize: 16, fontVariant: ['tabular-nums'], marginRight: 8 },

    iconWrapper: {
        width: 32,
        height: 32,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },

    swipeActions: {
        flexDirection: 'row',
        alignItems: 'center',
        height: '100%',
        gap: 4,
        paddingVertical: 8,
        paddingHorizontal: 4,
    },
    swipeActionEdit: {
        backgroundColor: '#3B82F6',
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 6,
    },
    swipeActionDelete: {
        backgroundColor: '#EF4444',
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 6,
    },
    swipeActionText: {
        color: '#FFFFFF',
        fontSize: 12,
        fontWeight: '600',
    },

    emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
    emptyEmoji: { fontSize: 48 },
    emptyTitle: { fontSize: 18, fontWeight: '700', color: COLORS.textPrimary, marginTop: 12 },
    emptySubtext: { fontSize: 14, color: COLORS.textMuted, marginTop: 4, textAlign: 'center' },

    fab: {
        position: 'absolute',
        right: 24,
        width: 52,
        height: 52,
        borderRadius: 26,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: COLORS.accent,
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: 0.3,
                shadowRadius: 10,
            },
            android: {
                elevation: 8,
            },
        }),
    },
});