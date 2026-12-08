import React, { useMemo, useState } from 'react';
import { View, ScrollView, Text, StyleSheet, Pressable, Platform, TouchableOpacity, Alert, Modal, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  Plus,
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
  FileText,
  Heart,
  Home,
  BookOpen,
  User,
  Wifi,
  Music,
  Briefcase,
  TrendingUp,
  DollarSign,
  LucideIcon,
  Edit3,
  Trash2,
  Info,
} from 'lucide-react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { useTransactionStore } from '../../store/useTransactionStore';
import { useTabBarClearance } from './_layout';
import { useFormatCurrency } from '../../utils/formatCurrency';
import { useCurrencyStore } from '../../store/useCurrencyStore';
import { CURRENCIES } from '../../utils/currencies';

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const startOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);

// Full icon map – includes both standard keys and legacy aliases.
const CATEGORY_ICONS: Record<string, LucideIcon> = {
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
  FileText,
  Heart,
  Home,
  BookOpen,
  User,
  Wifi,
  Music,
  Briefcase,
  TrendingUp,
  DollarSign,
};

const LEGACY_ICON_ALIASES: Record<string, string> = {
  food: 'Utensils',
  groceries: 'ShoppingBag',
  grocery: 'ShoppingBag',
  transport: 'Car',
  shopping: 'ShoppingCart',
  bills: 'Wallet',
  rent: 'Wallet',
  entertainment: 'Film',
  fun: 'Film',
  health: 'HeartPulse',
  medical: 'HeartPulse',
  education: 'GraduationCap',
  school: 'BookOpen',
  travel: 'Plane',
  gifts: 'Gift',
  gift: 'Gift',
  pets: 'PawPrint',
  phone: 'Smartphone',
  internet: 'Wifi',
  'phone & internet': 'Wifi',
  home: 'Home',
  personal: 'User',
  salary: 'Briefcase',
  freelance: 'TrendingUp',
  income: 'DollarSign',
  refund: 'Circle',
  investment: 'DollarSign',
};

const getCategoryIcon = (iconName?: unknown): LucideIcon => {
  if (typeof iconName === 'function') return iconName as LucideIcon;
  if (typeof iconName !== 'string') return Circle;

  const trimmed = iconName.trim();
  if (!trimmed) return Circle;

  const direct = CATEGORY_ICONS[trimmed];
  if (direct) return direct;

  const normalized = trimmed.toLowerCase();
  const alias = LEGACY_ICON_ALIASES[normalized];
  if (alias && CATEGORY_ICONS[alias]) return CATEGORY_ICONS[alias];

  for (const key of Object.keys(CATEGORY_ICONS)) {
    if (key.toLowerCase() === normalized) return CATEGORY_ICONS[key];
  }

  const words = trimmed.split(/\s+/);
  for (const word of words) {
    const wordAlias = LEGACY_ICON_ALIASES[word.toLowerCase()];
    if (wordAlias && CATEGORY_ICONS[wordAlias]) return CATEGORY_ICONS[wordAlias];
    if (CATEGORY_ICONS[word]) return CATEGORY_ICONS[word];
  }

  return Circle;
};

interface CategoryTotal {
  name: string;
  total: number;
  icon: string;
  color: string;
}

const COLORS = {
  bg: '#1A1A1A',
  textPrimary: '#F2F2F0',
  textMuted: '#8A8A87',
  hairline: 'rgba(242,242,240,0.08)',
  accent: '#F2F2F0',
  textOuter: '#32CD32',
  income: '#4ADE80',
  expense: '#EF4444',
  adjustment: '#F59E0B',
};

const ADJUSTMENT_CATEGORY_NAME = 'Balance Adjustment';
const ADJUSTMENT_CATEGORY_ICON = 'Wallet';

export default function SummaryScreen() {
  const router = useRouter();
  const transactions = useTransactionStore((s) => s.transactions);
  const addTransaction = useTransactionStore((s) => s.addTransaction);
  const deleteTransaction = useTransactionStore((s) => s.deleteTransaction);
  const tabBarClearance = useTabBarClearance();
  const formatCurrency = useFormatCurrency();
  const currencyCode = useCurrencyStore((s) => s.code);
  const currencySymbol = CURRENCIES.find((c) => c.code === currencyCode)?.symbol || '₵';

  const [balanceModalVisible, setBalanceModalVisible] = useState(false);
  const [balanceInput, setBalanceInput] = useState('');

  const now = new Date();
  const monthStart = startOfMonth(now);
  const todayStart = startOfDay(now);
  const dayKey = todayStart.toISOString().slice(0, 10);

  // Monthly aggregates
  const monthlyIncome = useMemo(() => {
    return transactions
      .filter(t => {
        const d = new Date(t.transaction_date);
        return t.transaction_type === 'income' && d >= monthStart && d <= now;
      })
      .reduce((sum, t) => sum + t.amount, 0);
  }, [transactions, dayKey]);

  const monthlyExpense = useMemo(() => {
    return transactions
      .filter(t => {
        const d = new Date(t.transaction_date);
        return t.transaction_type === 'expense' && d >= monthStart && d <= now;
      })
      .reduce((sum, t) => sum + t.amount, 0);
  }, [transactions, dayKey]);

  const balance = monthlyIncome - monthlyExpense;

  const daysPassed = useMemo(() => {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const diff = now.getTime() - start.getTime();
    return Math.max(1, Math.ceil(diff / (1000 * 60 * 60 * 24)) + 1);
  }, [dayKey]);

  const dailyAverage = monthlyExpense / daysPassed;

  // Top 2 expense categories
  const topCategories = useMemo(() => {
    const totals: Record<string, CategoryTotal> = {};
    transactions
      .filter(t => {
        const d = new Date(t.transaction_date);
        return t.transaction_type === 'expense' && d >= monthStart && d <= now;
      })
      .forEach(t => {
        const key = t.category_name || 'Other';
        if (!totals[key]) {
          totals[key] = {
            name: key,
            total: 0,
            icon: t.category_icon || 'Circle',
            color: t.category_color || COLORS.textMuted,
          };
        }
        totals[key].total += t.amount;
      });
    return Object.values(totals).sort((a, b) => b.total - a.total).slice(0, 2);
  }, [transactions, dayKey]);

  // Today's transactions (income + expense) — oldest first, so the day reads
  // top-to-bottom in the order things actually happened.
  const todaysTransactions = useMemo(() => transactions
    .filter(t => {
      const d = new Date(t.transaction_date);
      return d >= todayStart && d <= now;
    })
    .sort((a, b) => new Date(a.transaction_date).getTime() - new Date(b.transaction_date).getTime()),
    [transactions, dayKey]
  );

  const todaysNet = useMemo(() => {
    return todaysTransactions.reduce((sum, t) => {
      return t.transaction_type === 'income' ? sum + t.amount : sum - t.amount;
    }, 0);
  }, [todaysTransactions]);

  const monthName = now.toLocaleString('default', { month: 'long' });

  // --- Balance adjustment ---
  const openBalanceEditor = () => {
    setBalanceInput(balance.toFixed(2));
    setBalanceModalVisible(true);
  };

  const closeBalanceEditor = () => {
    setBalanceModalVisible(false);
    setBalanceInput('');
  };

  const handleSaveBalance = async () => {
    const target = parseFloat(balanceInput);
    if (isNaN(target)) {
      Alert.alert('Invalid amount', 'Enter a valid number.');
      return;
    }

    const delta = target - balance;

    // Same number back — nothing to record.
    if (Math.abs(delta) < 0.005) {
      closeBalanceEditor();
      return;
    }

    await addTransaction({
      amount: Math.abs(delta),
      transaction_type: delta > 0 ? 'income' : 'expense',
      transaction_date: new Date().getTime(),
      note: null,
      category_id: null,
      account_id: null,
      categoryName: ADJUSTMENT_CATEGORY_NAME,
      categoryIcon: ADJUSTMENT_CATEGORY_ICON,
      categoryColor: COLORS.adjustment,
    });

    closeBalanceEditor();
  };

  // --- Transaction row actions (used by swipe gestures) ---
  const handleEdit = (tx: any) => {
    router.push({
      pathname: '/add-expense',
      params: {
        editId: tx.id.toString(),
        amount: tx.amount.toString(),
        categoryName: tx.category_name || (tx.transaction_type === 'income' ? 'Income' : 'Expense'),
        categoryIcon: tx.category_icon || '',
        categoryColor: tx.category_color || COLORS.textMuted,
        date: new Date(tx.transaction_date).toISOString(),
        transactionType: tx.transaction_type,
      },
    });
  };

  const handleDelete = (tx: any) => {
    Alert.alert(
      'Delete transaction',
      'Remove this transaction from your list?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteTransaction(tx.id),
        },
      ]
    );
  };

  const handleDetails = (tx: any) => {
    Alert.alert(
      'Transaction Details',
      `Amount: ${formatCurrency(tx.amount)}\n` +
      `Category: ${tx.category_name || 'Unnamed'}\n` +
      `Date: ${new Date(tx.transaction_date).toLocaleString()}\n` +
      `Type: ${tx.transaction_type}`,
      [{ text: 'OK' }]
    );
  };

  // --- Swipeable row actions ---
  const renderRightActions = (tx: any) => (
    <View style={styles.swipeActions}>
      <TouchableOpacity style={styles.swipeActionEdit} onPress={() => handleEdit(tx)}>
        <Edit3 size={18} color="#FFFFFF" strokeWidth={2} />
        <Text style={styles.swipeActionText}>Edit</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.swipeActionDelete} onPress={() => handleDelete(tx)}>
        <Trash2 size={18} color="#FFFFFF" strokeWidth={2} />
        <Text style={styles.swipeActionText}>Delete</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.swipeActionDetails} onPress={() => handleDetails(tx)}>
        <Info size={18} color="#FFFFFF" strokeWidth={2} />
        <Text style={styles.swipeActionText}>Details</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: tabBarClearance + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Overview</Text>

        <View style={styles.heroSection}>
          <Text style={styles.heroMonth}>{monthName}</Text>
          <Pressable onPress={openBalanceEditor} hitSlop={12}>
            <Text style={styles.heroAmount}>{formatCurrency(balance)}</Text>
          </Pressable>
          <Text style={styles.heroSubtext}>{formatCurrency(dailyAverage)} a day on average</Text>
        </View>

        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Income</Text>
            <Text style={styles.summaryAmount}>{formatCurrency(monthlyIncome)}</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Expenses</Text>
            <Text style={[styles.summaryAmount, { color: COLORS.expense }]}>{formatCurrency(monthlyExpense)}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Top categories</Text>
          {topCategories.length > 0 ? (
            topCategories.map((cat, i) => {
              const Icon = getCategoryIcon(cat.icon);
              const pct = monthlyExpense > 0 ? (cat.total / monthlyExpense) * 100 : 0;
              return (
                <View
                  key={cat.name}
                  style={[styles.row, i < topCategories.length - 1 && styles.rowDivider]}
                >
                  <View style={[styles.categoryIconWrapper, { backgroundColor: cat.color }]}>
                    <Icon size={16} color="#FFFFFF" strokeWidth={2} />
                  </View>
                  <Text style={styles.rowLabel} numberOfLines={1}>{cat.name}</Text>
                  <Text style={styles.rowPercent}>{pct.toFixed(0)}%</Text>
                  <Text style={[styles.rowAmount, { color: COLORS.textPrimary }]}>{formatCurrency(cat.total)}</Text>
                </View>
              );
            })
          ) : (
            <Text style={styles.emptyText}>No spending this month</Text>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Today{todaysTransactions.length > 0 ? ` · ${formatCurrency(todaysNet)}` : ''}
          </Text>
          {todaysTransactions.length > 0 ? (
            todaysTransactions.map((tx, i) => {
              const Icon = getCategoryIcon(tx.category_icon);
              const date = new Date(tx.transaction_date);
              const timeStr = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
              const isIncome = tx.transaction_type === 'income';
              const sign = isIncome ? '+' : '-';
              const amountColor = isIncome ? COLORS.income : COLORS.expense;
              return (
                <Swipeable
                  key={tx.id}
                  renderRightActions={() => renderRightActions(tx)}
                  overshootRight={false}
                  friction={2}
                  rightThreshold={40}
                >
                  <View style={[styles.row, i < todaysTransactions.length - 1 && styles.rowDivider]}>
                    <View style={[styles.categoryIconWrapper, { backgroundColor: tx.category_color || COLORS.textMuted }]}>
                      <Icon size={16} color="#FFFFFF" strokeWidth={2} />
                    </View>
                    <View style={styles.rowTextBlock}>
                      <Text style={styles.rowLabel}>{tx.category_name || (isIncome ? 'Income' : 'Expense')}</Text>
                      <Text style={styles.rowTime}>{timeStr}</Text>
                    </View>
                    <Text style={[styles.rowAmount, { color: amountColor }]}>
                      {sign}{formatCurrency(tx.amount)}
                    </Text>
                  </View>
                </Swipeable>
              );
            })
          ) : (
            <Text style={styles.emptyText}>No transactions today</Text>
          )}
        </View>
      </ScrollView>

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

      <Modal
        transparent
        visible={balanceModalVisible}
        animationType="fade"
        onRequestClose={closeBalanceEditor}
      >
        <Pressable style={styles.modalOverlay} onPress={closeBalanceEditor}>
          <Pressable style={styles.balanceCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.balanceCardTitle}>Set balance</Text>
            <Text style={styles.balanceCardSubtitle}>
              This records the difference as a transaction — your history stays intact.
            </Text>

            <View style={styles.balanceInputRow}>
              <Text style={styles.balanceCurrencySymbol}>{currencySymbol}</Text>
              <TextInput
                style={styles.balanceInput}
                value={balanceInput}
                onChangeText={setBalanceInput}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={COLORS.textMuted}
                autoFocus
                selectionColor={COLORS.textPrimary}
              />
            </View>

            <View style={styles.balanceButtonRow}>
              <TouchableOpacity style={styles.balanceCancelButton} onPress={closeBalanceEditor}>
                <Text style={styles.balanceCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.balanceSaveButton} onPress={handleSaveBalance}>
                <Text style={styles.balanceSaveText}>Save</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  scrollContent: { paddingHorizontal: 24 },

  title: {
    fontSize: 22,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: 18,
    marginBottom: 24,
  },

  heroSection: { marginBottom: 24, marginTop: 20, alignItems: 'center' },
  heroMonth: { fontSize: 15, color: COLORS.textOuter, marginBottom: 4 },
  heroAmount: {
    fontSize: 32,
    fontWeight: '600',
    color: COLORS.textPrimary,
    letterSpacing: 0.2,
    fontVariant: ['tabular-nums'],
  },
  heroSubtext: { fontSize: 15, color: COLORS.textMuted, marginTop: 6 },

  summaryRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 28,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginBottom: 4,
  },
  summaryAmount: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },

  section: { marginBottom: 28 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    color: COLORS.textMuted,
    marginBottom: 12,
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    backgroundColor: COLORS.bg,
  },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: COLORS.hairline },
  rowTextBlock: { flex: 1 },
  rowLabel: { fontSize: 16, color: COLORS.textPrimary, flex: 1, flexShrink: 1 },
  rowTime: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  rowPercent: { fontSize: 13, color: COLORS.textMuted, marginRight: 10 },
  rowAmount: { fontSize: 16, fontVariant: ['tabular-nums'] },
  emptyText: { fontSize: 14, color: COLORS.textMuted, paddingVertical: 12 },

  categoryIconWrapper: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },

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

  swipeActions: {
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
    gap: 4,
    paddingVertical: 8,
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
  swipeActionDetails: {
    backgroundColor: '#6B7280',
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

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  balanceCard: {
    width: '100%',
    backgroundColor: '#1E1E1E',
    borderRadius: 24,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 12,
  },
  balanceCardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 6,
    textAlign: 'center',
  },
  balanceCardSubtitle: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 18,
  },
  balanceInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  balanceCurrencySymbol: {
    fontSize: 26,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginRight: 6,
  },
  balanceInput: {
    fontSize: 40,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
    padding: 0,
    margin: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    minWidth: 60,
  },
  balanceButtonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  balanceCancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  balanceCancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  balanceSaveButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.accent,
  },
  balanceSaveText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.bg,
  },
});