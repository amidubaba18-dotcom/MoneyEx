import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Platform, ScrollView, Modal, FlatList, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import DateTimePicker from '@react-native-community/datetimepicker';
import {
    X, Calendar, Clock, Utensils, ShoppingBag, Car, ShoppingCart,
    FileText, Droplet, Heart, Plane, Home, BookOpen, User, Circle,
    Briefcase, TrendingUp, DollarSign, Gift, Coffee, Smartphone, Wifi, CreditCard,
    ChevronDown,
} from 'lucide-react-native';
import { useTransactionStore } from '../store/useTransactionStore';
import { useDefaultAccount } from '../hooks/useDefaultAccount';
import { useCurrencyStore } from '../store/useCurrencyStore';
import { CURRENCIES } from '../utils/currencies';

// ---------------------------------------------------------------------------
// Hardcoded categories – separate lists for income and expense
// ---------------------------------------------------------------------------
const EXPENSE_CATEGORIES = [
    { id: 1, name: 'Food', icon: Utensils, iconKey: 'Utensils', color: '#EF4444' },
    { id: 2, name: 'Groceries', icon: ShoppingBag, iconKey: 'ShoppingBag', color: '#22C55E' },
    { id: 3, name: 'Transport', icon: Car, iconKey: 'Car', color: '#3B82F6' },
    { id: 4, name: 'Shopping', icon: ShoppingCart, iconKey: 'ShoppingCart', color: '#8B5CF6' },
    { id: 5, name: 'Bills', icon: FileText, iconKey: 'FileText', color: '#F59E0B' },
    { id: 6, name: 'Prepaid', icon: Droplet, iconKey: 'Droplet', color: '#EC4899' },
    { id: 7, name: 'Health', icon: Heart, iconKey: 'Heart', color: '#14B8A6' },
    { id: 8, name: 'Travel', icon: Plane, iconKey: 'Plane', color: '#06B6D4' },
    { id: 9, name: 'Home', icon: Home, iconKey: 'Home', color: '#F97316' },
    { id: 10, name: 'School', icon: BookOpen, iconKey: 'BookOpen', color: '#6366F1' },
    { id: 11, name: 'Personal', icon: User, iconKey: 'User', color: '#F43F5E' },
    { id: 12, name: 'Water bill', icon: CreditCard, iconKey: 'CreditCard', color: '#EC4899' },
    { id: 13, name: 'Phone & Internet', icon: Wifi, iconKey: 'Wifi', color: '#3B82F6' },
];

const INCOME_CATEGORIES = [
    { id: 101, name: 'Salary', icon: Briefcase, iconKey: 'Briefcase', color: '#4ADE80' },
    { id: 102, name: 'Freelance', icon: TrendingUp, iconKey: 'TrendingUp', color: '#22C55E' },
    { id: 103, name: 'Gift', icon: Gift, iconKey: 'Gift', color: '#F59E0B' },
    { id: 104, name: 'Business', icon: DollarSign, iconKey: 'DollarSign', color: '#8B5CF6' },
    { id: 105, name: 'Refund', icon: Circle, iconKey: 'Circle', color: '#14B8A6' },
    { id: 106, name: 'Other Income', icon: Circle, iconKey: 'Circle', color: '#94A3B8' },
];

const DEFAULT_CATEGORY = { id: 999, name: 'Unnamed', icon: Circle, iconKey: 'Circle', color: '#8A8A87' };

const COLORS = {
    bg: '#1A1A1A',
    textPrimary: '#F2F2F0',
    textMuted: '#8A8A87',
    hairline: 'rgba(242,242,240,0.08)',
    accent: '#F2F2F0',
};

const fontFamily = Platform.select({ ios: 'System', android: 'sans-serif', default: 'sans-serif' });

const REPEAT_OPTIONS = ['Never', 'Daily', 'Weekly', 'Monthly', 'Yearly'];

interface AddExpenseSheetProps {
    defaultType?: 'income' | 'expense';
}

export default function AddExpenseSheet({ defaultType = 'expense' }: AddExpenseSheetProps) {
    const router = useRouter();
    const params = useLocalSearchParams<{
        editId?: string;
        amount?: string;
        categoryName?: string;
        categoryIcon?: string;
        categoryColor?: string;
        date?: string;
        transactionType?: 'income' | 'expense';
    }>();
    const editingTransactionId = params.editId ? Number(params.editId) : null;

    // --- State ---
    const [type, setType] = useState<'income' | 'expense'>(
        params.transactionType === 'income' || params.transactionType === 'expense' ? params.transactionType : defaultType
    );
    const [amount, setAmount] = useState(params.amount ? String(params.amount) : '');
    const [selectedCategory, setSelectedCategory] = useState<any>(null);
    const [date, setDate] = useState(params.date ? new Date(params.date) : new Date());
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [showTimePicker, setShowTimePicker] = useState(false);
    const [repeat, setRepeat] = useState('Never');
    const [showRepeatOptions, setShowRepeatOptions] = useState(false);
    const [step, setStep] = useState<'category' | 'amount'>('category');
    const [note, setNote] = useState('');

    // Currency state
    const globalCurrency = useCurrencyStore((s) => s.code);
    const [selectedCurrency, setSelectedCurrency] = useState(globalCurrency);
    const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);

    const addTransaction = useTransactionStore((s) => s.addTransaction);
    const updateTransaction = useTransactionStore((s) => s.updateTransaction);
    const defaultAccount = useDefaultAccount();

    // Categories based on type
    const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

    // --- Re-sync params when editing ---
    useEffect(() => {
        if (params.amount) {
            setAmount(String(params.amount));
        }
    }, [params.amount]);

    useEffect(() => {
        if (params.date) {
            setDate(new Date(params.date));
        }
    }, [params.date]);

    useEffect(() => {
        if (params.categoryName) {
            const cat = categories.find((c) => c.name === params.categoryName);
            if (cat) {
                setSelectedCategory(cat);
                setStep('amount');
                return;
            }
            setSelectedCategory({
                ...DEFAULT_CATEGORY,
                name: params.categoryName,
                iconKey: params.categoryIcon || DEFAULT_CATEGORY.iconKey,
                color: params.categoryColor || DEFAULT_CATEGORY.color,
            });
            setStep('amount');
        } else {
            setSelectedCategory(null);
            setStep('category');
        }
    }, [params.categoryName, params.categoryColor, categories]);

    // Reset selection when type changes
    useEffect(() => {
        setSelectedCategory(null);
        setStep('category');
    }, [type]);

    // --- Handlers ---
    const close = useCallback(() => {
        if (router.canGoBack()) {
            router.back();
        } else {
            router.replace('/');
        }
    }, [router]);

    const handleSave = useCallback(async () => {
        const value = parseFloat(amount);
        if (isNaN(value) || value <= 0 || !defaultAccount) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            return;
        }
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

        const category = selectedCategory || DEFAULT_CATEGORY;
        const normalizedAccountId = defaultAccount ? Number(defaultAccount.id) : undefined;

        const payload = {
            amount: value,
            transaction_type: type,
            transaction_date: date.getTime(),
            categoryId: Number(category.id),
            accountId: normalizedAccountId,
            category_id: Number(category.id),
            account_id: normalizedAccountId ?? null,
            note: note || null,
            categoryName: category.name,
            categoryIcon: category.iconKey || 'Circle',
            categoryColor: category.color,
            repeat: repeat,
            currency: selectedCurrency,
        } as any;

        if (editingTransactionId !== null) {
            await updateTransaction(editingTransactionId, payload);
        } else {
            await addTransaction(payload);
        }
        close();
    }, [amount, type, selectedCategory, date, defaultAccount, repeat, selectedCurrency, note, addTransaction, updateTransaction, editingTransactionId, close]);

    const formatDate = (d: Date) => d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
    const formatTime = (d: Date) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const pickerDisplay = Platform.OS === 'ios' ? 'compact' : 'default';

    const onDateChange = (event: any, selectedDate?: Date) => {
        setShowDatePicker(false);
        if (selectedDate) {
            const newDate = new Date(date);
            newDate.setFullYear(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate());
            setDate(newDate);
        }
    };

    const onTimeChange = (event: any, selectedTime?: Date) => {
        setShowTimePicker(false);
        if (selectedTime) {
            const newDate = new Date(date);
            newDate.setHours(selectedTime.getHours(), selectedTime.getMinutes());
            setDate(newDate);
        }
    };

    const getCurrencySymbol = (code: string) => {
        const c = CURRENCIES.find((cur) => cur.code === code);
        return c?.symbol || '₵';
    };

    // --- Render Step 1: Category Grid ---
    const renderCategoryStep = () => (
        <ScrollView
            contentContainerStyle={styles.categoryGridContainer}
            showsVerticalScrollIndicator={false}
        >
            <Text style={[styles.sectionTitle, { color: COLORS.textMuted }]}>
                Select a category
            </Text>
            <View style={styles.categoryGrid}>
                {categories.map((cat) => {
                    const Icon = cat.icon;
                    return (
                        <TouchableOpacity
                            key={cat.id}
                            style={styles.categoryItemLarge}
                            onPress={() => {
                                setSelectedCategory(cat);
                                setStep('amount');
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            }}
                            activeOpacity={0.7}
                        >
                            <View style={[styles.categoryBadgeLarge, { backgroundColor: `${cat.color}26` }]}>
                                <Icon size={28} color={cat.color} strokeWidth={2} />
                            </View>
                            <Text style={[styles.categoryLabelLarge, { color: COLORS.textPrimary }]} numberOfLines={1}>
                                {cat.name}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>
        </ScrollView>
    );

    // --- Render Step 2: Amount Entry ---
    const renderAmountStep = () => (
        <ScrollView
            contentContainerStyle={styles.amountContainer}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
        >
            {/* Selected category pill with back button */}
            <TouchableOpacity
                style={styles.selectedCategoryPill}
                onPress={() => setStep('category')}
                activeOpacity={0.7}
            >
                <View style={[styles.selectedCategoryDot, { backgroundColor: selectedCategory?.color || COLORS.textMuted }]} />
                <Text style={[styles.selectedCategoryText, { color: COLORS.textPrimary }]}>
                    {selectedCategory?.name || 'Unnamed'}
                </Text>
                <Text style={{ color: COLORS.textMuted, fontSize: 12, marginLeft: 4 }}>▼</Text>
            </TouchableOpacity>

            {/* Amount Row with Currency Changer – improved styling */}
            <View style={styles.heroSection}>
                <View style={styles.amountRow}>
                    <TouchableOpacity
                        style={styles.currencyPickerButton}
                        onPress={() => setShowCurrencyPicker(true)}
                        activeOpacity={0.7}
                    >
                        <Text style={[styles.currencySymbol, { color: COLORS.textMuted }]}>
                            {getCurrencySymbol(selectedCurrency)}
                        </Text>
                        <ChevronDown size={14} color={COLORS.textMuted} strokeWidth={2} />
                    </TouchableOpacity>
                    <TextInput
                        style={[styles.heroAmountInput, { color: COLORS.textPrimary }]}
                        value={amount}
                        onChangeText={setAmount}
                        placeholder="0"
                        placeholderTextColor={COLORS.textMuted}
                        keyboardType="decimal-pad"
                        autoFocus
                        selectionColor={COLORS.textPrimary}
                    />
                </View>
            </View>

            {/* Note */}
            <View style={styles.section}>
                <TextInput
                    style={[styles.noteInput, { color: COLORS.textPrimary, borderColor: COLORS.hairline }]}
                    value={note}
                    onChangeText={setNote}
                    placeholder="Note (optional)"
                    placeholderTextColor={COLORS.textMuted}
                />
            </View>

            {/* When */}
            <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: COLORS.textMuted }]}>When</Text>
                <View style={styles.row}>
                    <TouchableOpacity style={styles.whenButton} onPress={() => setShowDatePicker(true)} activeOpacity={0.7}>
                        <Calendar size={18} color={COLORS.textMuted} strokeWidth={2} />
                        <Text style={[styles.rowLabel, { color: COLORS.textPrimary }]}>{formatDate(date)}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.whenButton} onPress={() => setShowTimePicker(true)} activeOpacity={0.7}>
                        <Clock size={18} color={COLORS.textMuted} strokeWidth={2} />
                        <Text style={[styles.rowLabel, { color: COLORS.textPrimary }]}>{formatTime(date)}</Text>
                    </TouchableOpacity>
                </View>
                {showDatePicker && (
                    <DateTimePicker value={date} mode="date" display={pickerDisplay} onChange={onDateChange} />
                )}
                {showTimePicker && (
                    <DateTimePicker value={date} mode="time" display={pickerDisplay} onChange={onTimeChange} />
                )}
            </View>

            {/* Repeat Dropdown */}
            <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: COLORS.textMuted }]}>Repeat</Text>
                <TouchableOpacity
                    style={styles.repeatButton}
                    onPress={() => setShowRepeatOptions(!showRepeatOptions)}
                    activeOpacity={0.7}
                >
                    <Text style={[styles.repeatText, { color: COLORS.textPrimary }]}>{repeat}</Text>
                    <Text style={[styles.repeatChevron, { color: COLORS.textMuted }]}>{showRepeatOptions ? '▲' : '▼'}</Text>
                </TouchableOpacity>
                {showRepeatOptions && (
                    <View style={styles.repeatOptions}>
                        {REPEAT_OPTIONS.map((option) => (
                            <TouchableOpacity
                                key={option}
                                style={[styles.repeatOption, option === repeat && styles.repeatOptionSelected]}
                                onPress={() => {
                                    setRepeat(option);
                                    setShowRepeatOptions(false);
                                }}
                            >
                                <Text style={[styles.repeatOptionText, { color: COLORS.textPrimary }]}>{option}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                )}
            </View>
        </ScrollView>
    );

    // --- Main render ---
    return (
        <SafeAreaView style={[styles.container, { backgroundColor: COLORS.bg }]} edges={['top', 'bottom']}>
            {/* Header */}
            <View style={styles.header}>
                <Text style={[styles.title, { color: COLORS.textPrimary }]}>
                    {editingTransactionId !== null ? 'Edit' : 'Add'} {type === 'expense' ? 'expense' : 'income'}
                </Text>
                <TouchableOpacity onPress={close} hitSlop={12}>
                    <X size={22} color={COLORS.textPrimary} strokeWidth={2.25} />
                </TouchableOpacity>
            </View>

            {/* Type Toggle */}
            <View style={styles.typeToggle}>
                <TouchableOpacity
                    style={[styles.typeButton, type === 'expense' && styles.typeButtonActive]}
                    onPress={() => {
                        setType('expense');
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    }}
                    activeOpacity={0.7}
                >
                    <Text style={[styles.typeText, type === 'expense' && styles.typeTextActive]}>Expense</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.typeButton, type === 'income' && styles.typeButtonActive]}
                    onPress={() => {
                        setType('income');
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    }}
                    activeOpacity={0.7}
                >
                    <Text style={[styles.typeText, type === 'income' && styles.typeTextActive]}>Income</Text>
                </TouchableOpacity>
            </View>

            {/* Step content */}
            {step === 'category' ? renderCategoryStep() : renderAmountStep()}

            {/* Save button (only visible in amount step) */}
            {step === 'amount' && (
                <TouchableOpacity
                    style={[styles.saveButton, !amount && styles.saveButtonDisabled]}
                    onPress={handleSave}
                    disabled={!amount}
                    activeOpacity={0.85}
                >
                    <Text style={[styles.saveButtonText, { color: COLORS.bg }]}>
                        {editingTransactionId !== null ? 'Save' : 'Add'} {type === 'expense' ? 'expense' : 'income'}
                    </Text>
                </TouchableOpacity>
            )}

            {/* Currency Picker Modal */}
            <Modal
                transparent
                visible={showCurrencyPicker}
                animationType="fade"
                onRequestClose={() => setShowCurrencyPicker(false)}
            >
                <Pressable style={styles.modalOverlay} onPress={() => setShowCurrencyPicker(false)}>
                    <View style={styles.modalContainer}>
                        <View style={[styles.modalContent, { backgroundColor: '#2A2A2A' }]}>
                            <Text style={[styles.modalTitle, { color: COLORS.textPrimary }]}>Select Currency</Text>
                            <FlatList
                                data={CURRENCIES}
                                keyExtractor={(item) => item.code}
                                renderItem={({ item }) => (
                                    <TouchableOpacity
                                        style={[styles.modalItem, item.code === selectedCurrency && styles.modalItemSelected]}
                                        onPress={() => {
                                            setSelectedCurrency(item.code);
                                            setShowCurrencyPicker(false);
                                        }}
                                    >
                                        <Text style={[styles.modalItemSymbol, { color: COLORS.textMuted }]}>{item.symbol}</Text>
                                        <Text style={[styles.modalItemName, { color: COLORS.textPrimary }]}>{item.name}</Text>
                                        <Text style={[styles.modalItemCode, { color: COLORS.textMuted }]}>{item.code}</Text>
                                    </TouchableOpacity>
                                )}
                                ItemSeparatorComponent={() => <View style={[styles.hairline, { backgroundColor: COLORS.hairline }]} />}
                            />
                        </View>
                    </View>
                </Pressable>
            </Modal>
        </SafeAreaView>
    );
}

// ============================================================
// IMPROVED STYLES – fixed overlapping & UI polish
// ============================================================
const styles = StyleSheet.create({
    container: { flex: 1, paddingHorizontal: 24, paddingTop: 16 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    title: { fontSize: 22, fontWeight: '700', fontFamily },

    // Type Toggle
    typeToggle: {
        flexDirection: 'row',
        backgroundColor: 'rgba(255,255,255,0.04)',
        borderRadius: 12,
        padding: 4,
        marginBottom: 20,
    },
    typeButton: {
        flex: 1,
        paddingVertical: 10,
        alignItems: 'center',
        borderRadius: 10,
    },
    typeButtonActive: {
        backgroundColor: COLORS.accent,
    },
    typeText: {
        fontSize: 15,
        fontWeight: '600',
        color: COLORS.textMuted,
        fontFamily,
    },
    typeTextActive: {
        color: COLORS.bg,
    },

    // Category Step
    categoryGridContainer: {
        paddingBottom: 24,
    },
    categoryGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
    },
    categoryItemLarge: {
        width: '30%',
        alignItems: 'center',
        marginBottom: 16,
    },
    categoryBadgeLarge: {
        width: 56,
        height: 56,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 6,
    },
    categoryLabelLarge: {
        fontSize: 12,
        fontWeight: '500',
        textAlign: 'center',
        fontFamily,
    },

    // Amount Step – improved spacing to prevent overlap
    amountContainer: {
        paddingBottom: 12,
        flexGrow: 1,
    },
    selectedCategoryPill: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        backgroundColor: 'rgba(255,255,255,0.04)',
        paddingVertical: 6,
        paddingHorizontal: 12,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: COLORS.hairline,
        marginBottom: 16,
    },
    selectedCategoryDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        marginRight: 8,
    },
    selectedCategoryText: {
        fontSize: 14,
        fontWeight: '600',
        fontFamily,
    },

    // Amount row – centered, more vertical padding
    heroSection: {
        marginTop: 8,
        marginBottom: 28,
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        paddingVertical: 12,
        backgroundColor: 'rgba(255,255,255,0.02)',
        borderRadius: 16,
        borderWidth: 1,
        borderColor: COLORS.hairline,
    },
    amountRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        paddingVertical: 4,
    },
    currencyPickerButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginRight: 6,
        paddingVertical: 4,
        paddingHorizontal: 8,
        borderRadius: 12,
        backgroundColor: 'rgba(255,255,255,0.04)',
    },
    currencySymbol: {
        fontSize: 22,
        fontWeight: '600',
        fontFamily,
    },
    heroAmountInput: {
        fontSize: 32,
        fontWeight: '700',
        letterSpacing: -0.5,
        fontVariant: ['tabular-nums'],
        padding: 0,
        margin: 0,
        borderWidth: 0,
        backgroundColor: 'transparent',
        fontFamily,
        minWidth: 80,
        textAlign: 'center',
        height: 44,
    },

    section: { marginBottom: 20 },
    sectionTitle: {
        fontSize: 15,
        fontWeight: '700',
        letterSpacing: 0.3,
        marginBottom: 10,
        fontFamily,
    },

    noteInput: {
        fontSize: 15,
        borderWidth: 1,
        borderRadius: 14,
        paddingHorizontal: 14,
        paddingVertical: 12,
        fontFamily,
    },

    row: { flexDirection: 'row', gap: 12 },
    whenButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 12,
        paddingHorizontal: 14,
        flex: 1,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: COLORS.hairline,
        backgroundColor: 'rgba(255,255,255,0.02)',
    },
    rowLabel: { fontSize: 15, fontWeight: '500', fontFamily },

    repeatButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: COLORS.hairline,
        backgroundColor: 'rgba(255,255,255,0.02)',
    },
    repeatText: { fontSize: 15, fontWeight: '500', fontFamily },
    repeatChevron: { fontSize: 14 },
    repeatOptions: {
        marginTop: 6,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: COLORS.hairline,
        backgroundColor: 'rgba(255,255,255,0.02)',
        overflow: 'hidden',
    },
    repeatOption: {
        paddingVertical: 10,
        paddingHorizontal: 14,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.hairline,
    },
    repeatOptionSelected: {
        backgroundColor: 'rgba(242,242,240,0.05)',
    },
    repeatOptionText: { fontSize: 15, fontFamily },

    saveButton: {
        marginTop: 12,
        marginBottom: 12,
        backgroundColor: COLORS.accent,
        borderRadius: 18,
        paddingVertical: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    saveButtonDisabled: { backgroundColor: 'rgba(242,242,240,0.15)' },
    saveButtonText: { fontSize: 17, fontWeight: '700', letterSpacing: 0.3, fontFamily },

    // Currency Picker Modal
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalContainer: {
        width: '88%',
        maxHeight: '70%',
    },
    modalContent: {
        borderRadius: 24,
        padding: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.3,
        shadowRadius: 20,
        elevation: 12,
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: '700',
        marginBottom: 16,
        textAlign: 'center',
        fontFamily,
    },
    modalItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 8,
    },
    modalItemSelected: {
        backgroundColor: 'rgba(242,242,240,0.05)',
        borderRadius: 8,
    },
    modalItemSymbol: {
        fontSize: 18,
        width: 36,
        textAlign: 'center',
        fontFamily,
    },
    modalItemName: {
        fontSize: 15,
        flex: 1,
        marginLeft: 12,
        fontFamily,
    },
    modalItemCode: {
        fontSize: 13,
        fontFamily,
    },
    hairline: { height: 1, marginHorizontal: 8 },
});