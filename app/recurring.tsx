import React from 'react';
import { View, ScrollView, Text, StyleSheet, TouchableOpacity, Switch, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Plus, RotateCcw, ChevronLeft } from 'lucide-react-native';
import { useRecurringStore } from '../store/useRecurringStore';
import { useFormatCurrency } from '../utils/formatCurrency';

const COLORS = {
  bg: '#1A1A1A',
  textPrimary: '#F2F2F0',
  textMuted: '#8A8A87',
  hairline: 'rgba(242,242,240,0.08)',
  accent: '#F2F2F0',
};

export default function RecurringScreen() {
  const router = useRouter();
  const rules = useRecurringStore((s) => s.rules);
  const toggleRule = useRecurringStore((s) => s.toggleRule);
  const deleteRule = useRecurringStore((s) => s.deleteRule);
  const formatCurrency = useFormatCurrency();

  const handleCreate = () => router.push('/recurring/create');
  const handleEdit = (id: string) => router.push(`/recurring/edit/${id}`);

  const confirmDelete = (ruleId: string, label: string) => {
    Alert.alert('Delete recurring rule', `Remove ${label}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteRule(ruleId) },
    ]);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={12}>
          <ChevronLeft size={24} color={COLORS.textPrimary} strokeWidth={2.25} />
        </TouchableOpacity>
        <Text style={styles.title}>Recurring</Text>
        <TouchableOpacity onPress={handleCreate} hitSlop={12}>
          <Plus size={20} color={COLORS.textPrimary} strokeWidth={2.25} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {rules.length === 0 ? (
          <View style={styles.emptyState}>
            <RotateCcw size={36} color={COLORS.textMuted} strokeWidth={2} />
            <Text style={styles.emptyTitle}>No recurring rules yet</Text>
            <Text style={styles.emptyText}>Create a recurring expense or income and MoneyEx will generate it automatically.</Text>
            <TouchableOpacity style={styles.primaryButton} onPress={handleCreate}>
              <Text style={styles.primaryButtonText}>New recurring</Text>
            </TouchableOpacity>
          </View>
        ) : (
          rules.map((rule) => (
            <TouchableOpacity key={rule.id} style={styles.card} onPress={() => handleEdit(rule.id)} activeOpacity={0.8}>
              <View style={styles.cardTop}>
                <View style={styles.cardTextWrap}>
                  <Text style={styles.cardTitle}>{rule.categoryName || 'Untitled rule'}</Text>
                  <Text style={styles.cardSubtitle}>
                    {rule.frequency.charAt(0).toUpperCase() + rule.frequency.slice(1)} • {rule.note || 'No note'}
                  </Text>
                </View>
                <Text style={styles.amount}>{formatCurrency(rule.amount)}</Text>
              </View>
              <View style={styles.cardFooter}>
                <Text style={styles.meta}>{rule.isActive ? 'Active' : 'Paused'}</Text>
                <View style={styles.actions}>
                  <Switch
                    value={rule.isActive}
                    onValueChange={() => toggleRule(rule.id)}
                    trackColor={{ false: 'rgba(255,255,255,0.15)', true: '#4ADE80' }}
                    thumbColor="#FFFFFF"
                  />
                  <TouchableOpacity onPress={() => confirmDelete(rule.id, rule.categoryName || 'this rule')} hitSlop={12}>
                    <Text style={styles.deleteText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 0, // removed extra top/bottom padding
    minHeight: 44,      // comfortable touch targets
    marginTop: 18,
    marginBottom: 24,
  },
  title: { color: COLORS.textPrimary, fontSize: 18, fontWeight: '600' },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 24 },
  emptyState: {
    marginTop: 48,
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 28,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  emptyTitle: { color: COLORS.textPrimary, fontSize: 18, fontWeight: '600', marginTop: 12 },
  emptyText: { color: COLORS.textMuted, fontSize: 14, textAlign: 'center', marginTop: 8, lineHeight: 20 },
  primaryButton: {
    marginTop: 16,
    backgroundColor: COLORS.textPrimary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  primaryButtonText: { color: COLORS.bg, fontWeight: '600' },
  card: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    padding: 14,
    marginBottom: 12,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardTextWrap: { flex: 1, marginRight: 12 },
  cardTitle: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '600' },
  cardSubtitle: { color: COLORS.textMuted, fontSize: 13, marginTop: 3 },
  amount: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '600' },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  meta: { color: COLORS.textMuted, fontSize: 12, textTransform: 'uppercase' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  deleteText: { color: '#F87171', fontSize: 13, fontWeight: '600' },
});