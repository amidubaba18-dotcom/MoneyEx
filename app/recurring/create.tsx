import React, { useState, useEffect } from 'react';
import { View, ScrollView, Text, StyleSheet, TouchableOpacity, TextInput, Switch, Platform, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import DateTimePicker from '@react-native-community/datetimepicker';
import {
  X, Calendar, Clock, ChevronDown, ChevronLeft,
} from 'lucide-react-native';
import { useRecurringStore, RecurringRule } from '../../store/useRecurringStore';
import { useAllCategories } from '../../store/useCategoryStore';
import { useDefaultAccount } from '../../hooks/useDefaultAccount';
import { useCurrencyStore } from '../../store/useCurrencyStore';
import { CURRENCIES } from '../../utils/currencies';
import { useFormatCurrency } from '../../utils/formatCurrency';

const COLORS = {
  bg: '#1A1A1A',
  textPrimary: '#F2F2F0',
  textMuted: '#8A8A87',
  hairline: 'rgba(242,242,240,0.08)',
  accent: '#F2F2F0',
  positive: '#4ADE80',
  negative: '#F87171',
};

const fontFamily = Platform.select({ ios: 'System', android: 'sans-serif', default: 'sans-serif' });

const FREQUENCIES = ['daily', 'weekly', 'monthly', 'yearly'];
const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function RecurringCreateScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const rules = useRecurringStore((s) => s.rules);
  const addRule = useRecurringStore((s) => s.addRule);
  const updateRule = useRecurringStore((s) => s.updateRule);
  const allCategories = useAllCategories();
  const defaultAccount = useDefaultAccount();
  const currencyCode = useCurrencyStore((s) => s.code);
  const formatCurrency = useFormatCurrency();
  // Dynamic currency symbol
  const currencySymbol = CURRENCIES.find(c => c.code === currencyCode)?.symbol || '₵';

  const editingId = params.id || null;
  const editingRule = editingId ? rules.find((r) => r.id === editingId) : null;

  // --- Form state ---
  const [amount, setAmount] = useState(editingRule?.amount?.toString() || '');
  const [transactionType, setTransactionType] = useState<'income' | 'expense'>(editingRule?.transaction_type || 'expense');
  const [selectedCategory, setSelectedCategory] = useState<any>(
    editingRule ? allCategories.find((c) => String(c.id) === String(editingRule.categoryId)) : null
  );
  const [note, setNote] = useState(editingRule?.note || '');
  const [currency, setCurrency] = useState(editingRule?.currency || currencyCode);
  const [frequency, setFrequency] = useState<RecurringRule['frequency']>(editingRule?.frequency || 'monthly');
  const [interval, setInterval] = useState(editingRule?.interval?.toString() || '1');
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>(editingRule?.daysOfWeek || []);
  const [dayOfMonth, setDayOfMonth] = useState(editingRule?.dayOfMonth?.toString() || '1');
  const [startDate, setStartDate] = useState(editingRule?.startDate ? new Date(editingRule.startDate) : new Date());
  const [endDate, setEndDate] = useState(editingRule?.endDate ? new Date(editingRule.endDate) : null);
  const [isActive, setIsActive] = useState(editingRule?.isActive !== undefined ? editingRule.isActive : true);

  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);
  const [showFrequencyDropdown, setShowFrequencyDropdown] = useState(false);
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);

  // --- Helpers ---
  const toggleDay = (dayIndex: number) => {
    setDaysOfWeek((prev) =>
      prev.includes(dayIndex) ? prev.filter((d) => d !== dayIndex) : [...prev, dayIndex]
    );
  };

  const handleSave = () => {
    if (!amount || parseFloat(amount) <= 0) {
      Alert.alert('Error', 'Please enter a valid amount.');
      return;
    }
    if (!selectedCategory) {
      Alert.alert('Error', 'Please select a category.');
      return;
    }
    if (!defaultAccount) {
      Alert.alert('Error', 'No default account found.');
      return;
    }
    if (frequency === 'weekly' && daysOfWeek.length === 0) {
      Alert.alert('Error', 'Please select at least one day of the week.');
      return;
    }
    if (frequency === 'monthly' && (!dayOfMonth || parseInt(dayOfMonth) < 1 || parseInt(dayOfMonth) > 31)) {
      Alert.alert('Error', 'Please enter a valid day of month (1-31).');
      return;
    }

    const ruleData: Omit<RecurringRule, 'id' | 'createdAt'> = {
      amount: parseFloat(amount),
      transaction_type: transactionType,
      categoryId: Number(selectedCategory.id) || 0,
      categoryName: selectedCategory.name,
      categoryIcon: typeof selectedCategory.icon === 'string' ? selectedCategory.icon : (selectedCategory.iconKey || 'Circle'),
      categoryColor: selectedCategory.color,
      accountId: defaultAccount.id,
      note: note || null,
      currency: currency,
      frequency: frequency,
      interval: parseInt(interval) || 1,
      daysOfWeek: frequency === 'weekly' ? daysOfWeek : [],
      dayOfMonth: frequency === 'monthly' ? parseInt(dayOfMonth) || 1 : 1,
      startDate: startDate.toISOString(),
      endDate: endDate ? endDate.toISOString() : null,
      lastProcessed: null,
      isActive: isActive,
    };

    if (editingId && editingRule) {
      updateRule(editingId, ruleData);
    } else {
      addRule(ruleData);
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
  };

  const formatDate = (d: Date) => d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
  const pickerDisplay = Platform.OS === 'ios' ? 'compact' : 'default';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: COLORS.bg }]} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={12}>
          <ChevronLeft size={24} color={COLORS.textPrimary} strokeWidth={2.25} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: COLORS.textPrimary }]}>
          {editingId ? 'Edit' : 'New'} Recurring
        </Text>
        <TouchableOpacity onPress={handleSave} hitSlop={12}>
          <Text style={[styles.saveText, { color: COLORS.accent }]}>Save</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Amount */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: COLORS.textMuted }]}>Amount</Text>
          <View style={styles.amountRow}>
            <Text style={[styles.currencySymbol, { color: COLORS.textMuted }]}>
              {currencySymbol}
            </Text>
            <TextInput
              style={[styles.input, { color: COLORS.textPrimary, borderColor: COLORS.hairline } as any]}
              value={amount}
              onChangeText={setAmount}
              placeholder="0.00"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="decimal-pad"
            />
          </View>
        </View>

        {/* Type Toggle */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: COLORS.textMuted }]}>Type</Text>
          <View style={styles.typeToggle}>
            <TouchableOpacity
              style={[styles.typeButton, transactionType === 'expense' && styles.typeButtonActive]}
              onPress={() => setTransactionType('expense')}
            >
              <Text style={[styles.typeText, transactionType === 'expense' && styles.typeTextActive]}>
                Expense
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.typeButton, transactionType === 'income' && styles.typeButtonActive]}
              onPress={() => setTransactionType('income')}
            >
              <Text style={[styles.typeText, transactionType === 'income' && styles.typeTextActive]}>
                Income
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Category */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: COLORS.textMuted }]}>Category</Text>
          <TouchableOpacity
            style={[styles.pickerButton, { borderColor: COLORS.hairline }]}
            onPress={() => setShowCategoryDropdown(!showCategoryDropdown)}
          >
            <Text style={[styles.pickerText, { color: COLORS.textPrimary }]}>
              {selectedCategory ? selectedCategory.name : 'Select category'}
            </Text>
            <ChevronDown size={18} color={COLORS.textMuted} strokeWidth={2} />
          </TouchableOpacity>
          {showCategoryDropdown && (
            <View style={[styles.dropdown, { backgroundColor: '#2A2A2A', borderColor: COLORS.hairline }]}>
              {allCategories.map((cat) => (
                <TouchableOpacity
                  key={cat.id}
                  style={[styles.dropdownItem, cat.id === selectedCategory?.id && styles.dropdownItemSelected]}
                  onPress={() => {
                    setSelectedCategory(cat);
                    setShowCategoryDropdown(false);
                  }}
                >
                  <View style={[styles.categoryDot, { backgroundColor: cat.color }]} />
                  <Text style={[styles.dropdownText, { color: COLORS.textPrimary }]}>{cat.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Frequency */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: COLORS.textMuted }]}>Frequency</Text>
          <TouchableOpacity
            style={[styles.pickerButton, { borderColor: COLORS.hairline }]}
            onPress={() => setShowFrequencyDropdown(!showFrequencyDropdown)}
          >
            <Text style={[styles.pickerText, { color: COLORS.textPrimary }]}>
              {frequency.charAt(0).toUpperCase() + frequency.slice(1)}
              {parseInt(interval) > 1 ? ` (every ${interval})` : ''}
            </Text>
            <ChevronDown size={18} color={COLORS.textMuted} strokeWidth={2} />
          </TouchableOpacity>
          {showFrequencyDropdown && (
            <View style={[styles.dropdown, { backgroundColor: '#2A2A2A', borderColor: COLORS.hairline }]}>
              {FREQUENCIES.map((freq) => (
                <TouchableOpacity
                  key={freq}
                  style={[styles.dropdownItem, freq === frequency && styles.dropdownItemSelected]}
                  onPress={() => {
                    setFrequency(freq as RecurringRule['frequency']);
                    setShowFrequencyDropdown(false);
                  }}
                >
                  <Text style={[styles.dropdownText, { color: COLORS.textPrimary }]}>
                    {freq.charAt(0).toUpperCase() + freq.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Interval */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: COLORS.textMuted }]}>Interval (every N)</Text>
          <TextInput
            style={[styles.input, { color: COLORS.textPrimary, borderColor: COLORS.hairline } as any]}
            value={interval}
            onChangeText={setInterval}
            placeholder="1"
            placeholderTextColor={COLORS.textMuted}
            keyboardType="number-pad"
          />
        </View>

        {/* Days of Week (weekly only) */}
        {frequency === 'weekly' && (
          <View style={styles.field}>
            <Text style={[styles.label, { color: COLORS.textMuted }]}>Days of week</Text>
            <View style={styles.daysRow}>
              {DAYS_OF_WEEK.map((day, i) => (
                <TouchableOpacity
                  key={day}
                  style={[styles.dayChip, daysOfWeek.includes(i) && styles.dayChipActive]}
                  onPress={() => toggleDay(i)}
                >
                  <Text style={[styles.dayChipText, { color: daysOfWeek.includes(i) ? COLORS.bg : COLORS.textMuted }]}>
                    {day}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Day of Month (monthly only) */}
        {frequency === 'monthly' && (
          <View style={styles.field}>
            <Text style={[styles.label, { color: COLORS.textMuted }]}>Day of month</Text>
            <TextInput
              style={[styles.input, { color: COLORS.textPrimary, borderColor: COLORS.hairline } as any]}
              value={dayOfMonth}
              onChangeText={setDayOfMonth}
              placeholder="1"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="number-pad"
            />
          </View>
        )}

        {/* Start Date */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: COLORS.textMuted }]}>Start date</Text>
          <TouchableOpacity
            style={[styles.dateButton, { borderColor: COLORS.hairline }]}
            onPress={() => setShowStartDatePicker(true)}
          >
            <Calendar size={18} color={COLORS.textMuted} strokeWidth={2} />
            <Text style={[styles.dateText, { color: COLORS.textPrimary }]}>{formatDate(startDate)}</Text>
          </TouchableOpacity>
          {showStartDatePicker && (
            <DateTimePicker
              value={startDate}
              mode="date"
              display={pickerDisplay}
              onChange={(event, date) => {
                setShowStartDatePicker(false);
                if (date) setStartDate(date);
              }}
            />
          )}
        </View>

        {/* End Date (optional) */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: COLORS.textMuted }]}>End date (optional)</Text>
          <TouchableOpacity
            style={[styles.dateButton, { borderColor: COLORS.hairline }]}
            onPress={() => setShowEndDatePicker(true)}
          >
            <Clock size={18} color={COLORS.textMuted} strokeWidth={2} />
            <Text style={[styles.dateText, { color: COLORS.textPrimary }]}>
              {endDate ? formatDate(endDate) : 'Never ends'}
            </Text>
          </TouchableOpacity>
          {showEndDatePicker && (
            <DateTimePicker
              value={endDate || new Date()}
              mode="date"
              display={pickerDisplay}
              onChange={(event, date) => {
                setShowEndDatePicker(false);
                if (date) setEndDate(date);
              }}
            />
          )}
          {endDate && (
            <TouchableOpacity onPress={() => setEndDate(null)} style={styles.clearDate}>
              <Text style={[styles.clearDateText, { color: COLORS.negative }]}>Remove end date</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Active toggle */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: COLORS.textMuted }]}>Active</Text>
          <View style={styles.activeRow}>
            <Text style={[styles.activeLabel, { color: COLORS.textPrimary }]}>
              {isActive ? 'Active' : 'Paused'}
            </Text>
            <Switch
              value={isActive}
              onValueChange={setIsActive}
              trackColor={{ false: 'rgba(255,255,255,0.15)', true: '#4ADE80' }}
              thumbColor="#FFFFFF"
              ios_backgroundColor="rgba(255,255,255,0.15)"
            />
          </View>
        </View>

        {/* Note */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: COLORS.textMuted }]}>Note (optional)</Text>
          <TextInput
            style={[styles.input, { color: COLORS.textPrimary, borderColor: COLORS.hairline, minHeight: 50 } as any]}
            value={note}
            onChangeText={setNote}
            placeholder="Add a note..."
            placeholderTextColor={COLORS.textMuted}
            multiline
            numberOfLines={2}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 0, // removed extra top/bottom padding
    minHeight: 44,
    marginTop: 18,
    marginBottom: 24,
  },
  title: { fontSize: 20, fontWeight: '600', fontFamily },
  saveText: { fontSize: 16, fontWeight: '600' },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 24 },
  field: { marginBottom: 20 },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 6, fontFamily },
  amountRow: { flexDirection: 'row', alignItems: 'center' },
  currencySymbol: { fontSize: 20, fontWeight: '600', marginRight: 8, fontFamily },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily,
  },
  typeToggle: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 12,
    padding: 4,
  },
  typeButton: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 10 },
  typeButtonActive: { backgroundColor: COLORS.accent },
  typeText: { fontSize: 15, fontWeight: '600', color: COLORS.textMuted, fontFamily },
  typeTextActive: { color: COLORS.bg },
  pickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  pickerText: { fontSize: 15, fontFamily },
  dropdown: {
    borderWidth: 1,
    borderRadius: 12,
    marginTop: 4,
    overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.hairline,
  },
  dropdownItemSelected: {
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  dropdownText: { fontSize: 15, fontFamily },
  categoryDot: { width: 12, height: 12, borderRadius: 6, marginRight: 12 },
  daysRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dayChip: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: COLORS.hairline,
  },
  dayChipActive: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  dayChipText: { fontSize: 13, fontWeight: '500', fontFamily },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
  },
  dateText: { fontSize: 15, fontFamily },
  clearDate: { marginTop: 6 },
  clearDateText: { fontSize: 13, fontWeight: '600' },
  activeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  activeLabel: { fontSize: 15, fontFamily },
});