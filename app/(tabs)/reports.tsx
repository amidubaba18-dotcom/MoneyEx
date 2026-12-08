import React, { useMemo, useState } from 'react';
import { View, ScrollView, Text, StyleSheet, Pressable, TouchableOpacity, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { ChevronLeft, ChevronRight, ArrowUp, ArrowDown, Calendar } from 'lucide-react-native';
import { useTransactionStore } from '../../store/useTransactionStore';
import { useTabBarClearance } from './_layout';
import { useFormatCurrency } from '../../utils/formatCurrency';

// @react-native-community/datetimepicker has no web implementation. A static
// `import` runs the module's top-level code immediately on load, regardless
// of any Platform.OS checks later in the file — that crashes web with an
// unrelated-looking "Failed to construct 'Text'" DOM error. A conditional
// require() only executes when this line is actually reached, so on web it
// never runs at all.
const isNative = Platform.OS === 'ios' || Platform.OS === 'android';
const DateTimePicker: any = isNative
    ? require('@react-native-community/datetimepicker').default
    : null;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const startOfWeek = (date: Date) => {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(d.setDate(diff));
};
const startOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);
const startOfYear = (date: Date) => new Date(date.getFullYear(), 0, 1);
const endOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);

const COLORS = {
    bg: '#1A1A1A',
    textPrimary: '#F2F2F0',
    textMuted: '#8A8A87',
    hairline: 'rgba(242,242,240,0.08)',
    accent: '#F2F2F0',
    card: '#242424',
    positive: '#4ADE80',
    negative: '#F87171',
    textOuter: '#32CD32',
    income: '#4ADE80',
    expense: '#F87171',
    chartBg: 'rgba(255,255,255,0.04)',
};

// Kept in sync with Summary screen — transactions with this category name
// are balance corrections, not real spending/income. They still count
// toward totals and the trend line (so numbers match Overview), but they're
// excluded from the category breakdown/donut since they don't belong
// alongside "where did my money go" categories.
const ADJUSTMENT_CATEGORY_NAME = 'Balance Adjustment';

const FALLBACK_PALETTE = ['#D98E3F', '#3B82F6', '#22C55E', '#EC4899', '#8B5CF6', '#14B8A6'];

interface CategorySlice {
    name: string;
    total: number;
    color: string;
}

interface DaySpend {
    date: Date;
    total: number;
}

const buildSmoothPath = (points: { x: number; y: number }[]): string => {
    if (points.length === 0) return '';
    if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[i - 1] || points[i];
        const p1 = points[i];
        const p2 = points[i + 1];
        const p3 = points[i + 2] || p2;

        const cp1x = p1.x + (p2.x - p0.x) / 6;
        const cp1y = p1.y + (p2.y - p0.y) / 6;
        const cp2x = p2.x - (p3.x - p1.x) / 6;
        const cp2y = p2.y - (p3.y - p1.y) / 6;

        d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
    }
    return d;
};

export default function ReportsScreen() {
    const transactions = useTransactionStore((s) => s.transactions);
    const tabBarClearance = useTabBarClearance();
    const formatCurrency = useFormatCurrency();

    const [filter, setFilter] = useState<'week' | 'month' | 'year' | 'custom'>('month');
    const [customStart, setCustomStart] = useState(startOfDay(new Date()));
    const [customEnd, setCustomEnd] = useState(endOfDay(new Date()));
    const [showStartPicker, setShowStartPicker] = useState(false);
    const [showEndPicker, setShowEndPicker] = useState(false);

    const [chartType, setChartType] = useState<'expense' | 'income'>('expense');
    const [cardWidth, setCardWidth] = useState(0);
    const [chartSubPage, setChartSubPage] = useState(0);

    const now = new Date();

    const { start, end } = useMemo(() => {
        let s, e;
        switch (filter) {
            case 'week':
                s = startOfWeek(now);
                e = endOfDay(now);
                break;
            case 'month':
                s = startOfMonth(now);
                e = endOfDay(now);
                break;
            case 'year':
                s = startOfYear(now);
                e = endOfDay(now);
                break;
            case 'custom':
                s = startOfDay(customStart);
                e = endOfDay(customEnd);
                break;
            default:
                s = startOfMonth(now);
                e = endOfDay(now);
        }
        if (s > e) { [s, e] = [e, s]; }
        return { start: s, end: e };
    }, [filter, customStart, customEnd]);

    const rangeLabel = useMemo(() => {
        if (filter === 'custom') {
            return `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} - ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
        }
        return start.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }, [filter, start, end]);

    const trendLabel = chartType === 'income' ? 'Income' : 'Expenses';

    const filteredTransactions = useMemo(() => {
        return transactions.filter(t => {
            const d = new Date(t.transaction_date);
            return d >= start && d <= end;
        });
    }, [transactions, start, end]);

    const totalIncome = useMemo(() => {
        return filteredTransactions
            .filter(t => t.transaction_type === 'income')
            .reduce((sum, t) => sum + t.amount, 0);
    }, [filteredTransactions]);

    const totalExpense = useMemo(() => {
        return filteredTransactions
            .filter(t => t.transaction_type === 'expense')
            .reduce((sum, t) => sum + t.amount, 0);
    }, [filteredTransactions]);

    const totalForType = chartType === 'income' ? totalIncome : totalExpense;

    // Balance adjustments are excluded here on purpose — they're corrections,
    // not spending/income categories, so they'd look odd sitting alongside
    // "Food" or "Transport" in a breakdown. They still count in totalIncome/
    // totalExpense/dailySeries above, so the headline numbers stay consistent
    // with Overview.
    const categoryBreakdown = useMemo((): CategorySlice[] => {
        const map: Record<string, CategorySlice> = {};
        filteredTransactions
            .filter(t => t.transaction_type === chartType && t.category_name !== ADJUSTMENT_CATEGORY_NAME)
            .forEach(t => {
                const key = t.category_name || 'Other';
                if (!map[key]) {
                    map[key] = {
                        name: key,
                        total: 0,
                        color: t.category_color || FALLBACK_PALETTE[Object.keys(map).length % FALLBACK_PALETTE.length],
                    };
                }
                map[key].total += t.amount;
            });
        return Object.values(map).sort((a, b) => b.total - a.total);
    }, [filteredTransactions, chartType]);

    const dailySeries = useMemo((): DaySpend[] => {
        const days: DaySpend[] = [];
        const cursor = startOfDay(start);
        const endDay = startOfDay(end);
        while (cursor <= endDay) {
            days.push({ date: new Date(cursor), total: 0 });
            cursor.setDate(cursor.getDate() + 1);
        }
        const dayIndex = new Map(days.map((d, i) => [d.date.toDateString(), i]));
        filteredTransactions
            .filter(t => t.transaction_type === chartType)
            .forEach(t => {
                const key = startOfDay(new Date(t.transaction_date)).toDateString();
                const idx = dayIndex.get(key);
                if (idx !== undefined) days[idx].total += t.amount;
            });
        return days;
    }, [start, end, filteredTransactions, chartType]);

    const trendDelta = useMemo(() => {
        const totalForType = chartType === 'income' ? totalIncome : totalExpense;
        const rangeMs = end.getTime() - start.getTime();
        const prevEnd = new Date(start.getTime() - 1);
        const prevStart = new Date(prevEnd.getTime() - rangeMs);
        const prevTotal = transactions
            .filter(t => {
                const d = new Date(t.transaction_date);
                return t.transaction_type === chartType && d >= prevStart && d <= prevEnd;
            })
            .reduce((sum, t) => sum + t.amount, 0);
        if (prevTotal === 0) return null;
        const change = ((totalForType - prevTotal) / prevTotal) * 100;
        return { change, isUp: change >= 0 };
    }, [start, end, transactions, chartType, totalIncome, totalExpense]);

    const renderEmptyState = (message: string) => (
        <View style={styles.emptyContainer}>
            <Text style={styles.emptyEmoji}>📊</Text>
            <Text style={styles.emptyTitle}>No data yet</Text>
            <Text style={styles.emptySubtext}>{message}</Text>
        </View>
    );

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: COLORS.bg }]} edges={['top']}>
            <ScrollView
                contentContainerStyle={[styles.scrollContent, { paddingBottom: tabBarClearance + 24 }]}
                showsVerticalScrollIndicator={false}
            >
                <Text style={[styles.title, { color: COLORS.textPrimary }]}>Analytics</Text>

                {/* Filter row */}
                <View style={styles.filterRow}>
                    {(['week', 'month', 'year', 'custom'] as const).map((f) => (
                        <Pressable
                            key={f}
                            style={[styles.filterChip, filter === f && styles.filterChipActive]}
                            onPress={() => setFilter(f)}
                        >
                            <Text style={[styles.filterChipText, filter === f && styles.filterChipTextActive]}>
                                {f.charAt(0).toUpperCase() + f.slice(1)}
                            </Text>
                        </Pressable>
                    ))}
                    {filter === 'custom' && (
                        <View style={styles.customDateRow}>
                            <TouchableOpacity style={styles.dateButton} onPress={() => setShowStartPicker(true)}>
                                <Calendar size={16} color={COLORS.textMuted} />
                                <Text style={styles.dateButtonText}>{start.toLocaleDateString()}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.dateButton} onPress={() => setShowEndPicker(true)}>
                                <Calendar size={16} color={COLORS.textMuted} />
                                <Text style={styles.dateButtonText}>{end.toLocaleDateString()}</Text>
                            </TouchableOpacity>
                        </View>
                    )}
                </View>

                {isNative && showStartPicker && (
                    <DateTimePicker
                        value={customStart}
                        mode="date"
                        display="default"
                        onChange={(event: any, selectedDate?: Date) => {
                            setShowStartPicker(false);
                            if (selectedDate) setCustomStart(selectedDate);
                        }}
                    />
                )}
                {isNative && showEndPicker && (
                    <DateTimePicker
                        value={customEnd}
                        mode="date"
                        display="default"
                        onChange={(event: any, selectedDate?: Date) => {
                            setShowEndPicker(false);
                            if (selectedDate) setCustomEnd(selectedDate);
                        }}
                    />
                )}

                <Text style={[styles.rangeLabel, { color: COLORS.textMuted }]}>{rangeLabel}</Text>

                {/* Main card */}
                <View
                    style={[styles.heroCard, styles.trendCard, { backgroundColor: COLORS.card, borderColor: COLORS.hairline }]}
                    onLayout={(e) => setCardWidth(e.nativeEvent.layout.width)}
                >
                    <View style={styles.typeTabRow}>
                        <Pressable
                            style={[styles.typeTab, chartType === 'expense' && styles.typeTabActive]}
                            onPress={() => setChartType('expense')}
                        >
                            <Text style={[styles.typeTabText, chartType === 'expense' && styles.typeTabTextActive]}>Expense</Text>
                        </Pressable>
                        <Pressable
                            style={[styles.typeTab, chartType === 'income' && styles.typeTabActive]}
                            onPress={() => setChartType('income')}
                        >
                            <Text style={[styles.typeTabText, chartType === 'income' && styles.typeTabTextActive]}>Income</Text>
                        </Pressable>
                    </View>

                    {cardWidth > 0 && (
                        <ScrollView
                            horizontal
                            pagingEnabled
                            showsHorizontalScrollIndicator={false}
                            onMomentumScrollEnd={(e) => {
                                const idx = Math.round(e.nativeEvent.contentOffset.x / cardWidth);
                                setChartSubPage(idx);
                            }}
                            style={{ marginHorizontal: -16, width: cardWidth }}
                        >
                            {/* Page 1: trend line */}
                            <View style={{ width: cardWidth, paddingHorizontal: 16 }}>
                                <View style={styles.heroTop}>
                                    <View>
                                        <Text style={[styles.heroLabel, { color: COLORS.textMuted }]}>{trendLabel}</Text>
                                        <Text style={[styles.heroAmount, styles.heroAmountCompact, { color: COLORS.textPrimary }]}>
                                            {formatCurrency(totalForType)}
                                        </Text>
                                    </View>
                                    {trendDelta && (
                                        <View style={[styles.deltaPill, trendDelta.isUp ? styles.deltaPillUp : styles.deltaPillDown]}>
                                            {trendDelta.isUp ? (
                                                <ArrowUp size={11} color={COLORS.negative} strokeWidth={2.5} />
                                            ) : (
                                                <ArrowDown size={11} color={COLORS.positive} strokeWidth={2.5} />
                                            )}
                                            <Text style={[styles.deltaText, { color: trendDelta.isUp ? COLORS.negative : COLORS.positive }]}>
                                                {Math.abs(trendDelta.change).toFixed(1)}%
                                            </Text>
                                        </View>
                                    )}
                                </View>
                                <View style={styles.lineChartWrap}>
                                    <LineChart
                                        data={dailySeries}
                                        width={cardWidth - 32}
                                        height={100}
                                        color={chartType === 'income' ? COLORS.income : COLORS.expense}
                                    />
                                </View>
                            </View>

                            {/* Page 2: category distribution (donut) */}
                            <View style={{ width: cardWidth, paddingHorizontal: 16 }}>
                                <View style={styles.donutPageRow}>
                                    <DonutChart
                                        slices={categoryBreakdown}
                                        total={categoryBreakdown.reduce((sum, c) => sum + c.total, 0)}
                                        formatCurrency={formatCurrency}
                                        centerLabel={chartType === 'income' ? 'total received' : 'total spent'}
                                    />
                                    <View style={styles.donutLegendColumn}>
                                        {categoryBreakdown.length > 0 ? (
                                            categoryBreakdown.slice(0, 6).map((cat) => {
                                                const breakdownTotal = categoryBreakdown.reduce((sum, c) => sum + c.total, 0);
                                                const pct = breakdownTotal > 0 ? (cat.total / breakdownTotal) * 100 : 0;
                                                return (
                                                    <View key={cat.name} style={styles.legendItem}>
                                                        <View style={[styles.legendDot, { backgroundColor: cat.color }]} />
                                                        <Text style={styles.legendName} numberOfLines={1}>{cat.name}</Text>
                                                        <Text style={styles.legendPercent}>{pct.toFixed(0)}%</Text>
                                                    </View>
                                                );
                                            })
                                        ) : (
                                            renderEmptyState(`No ${chartType === 'income' ? 'income' : 'expenses'} in this period`)
                                        )}
                                    </View>
                                </View>
                            </View>
                        </ScrollView>
                    )}

                    <View style={styles.pageDots}>
                        {[0, 1].map((i) => (
                            <View key={i} style={[styles.pageDot, chartSubPage === i && styles.pageDotActive]} />
                        ))}
                    </View>
                </View>

                {/* Breakdown list (now with improved empty state) */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Breakdown</Text>
                    {categoryBreakdown.length > 0 ? (
                        categoryBreakdown.map((cat, i) => {
                            const breakdownTotal = categoryBreakdown.reduce((sum, c) => sum + c.total, 0);
                            const percentage = breakdownTotal > 0 ? (cat.total / breakdownTotal) * 100 : 0;
                            return (
                                <View
                                    key={cat.name}
                                    style={[styles.categoryRow, i < categoryBreakdown.length - 1 && styles.rowDivider, { borderBottomColor: COLORS.hairline }]}
                                >
                                    <Text style={[styles.rankText, { color: COLORS.textMuted }]}>{i + 1}</Text>
                                    <View style={[styles.categoryDot, { backgroundColor: cat.color }]} />
                                    <Text style={[styles.categoryName, { color: COLORS.textPrimary }]} numberOfLines={1}>{cat.name}</Text>
                                    <Text style={[styles.categoryPercent, { color: COLORS.textMuted }]}>{percentage.toFixed(0)}%</Text>
                                    <Text style={[styles.categoryAmount, { color: COLORS.textPrimary }]}>{formatCurrency(cat.total)}</Text>
                                </View>
                            );
                        })
                    ) : (
                        renderEmptyState(`No ${chartType === 'income' ? 'income' : 'expenses'} in this period`)
                    )}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

// Trend line chart
const LineChart = ({
    data,
    width,
    height = 100,
    color = COLORS.income,
}: {
    data: DaySpend[];
    width: number;
    height?: number;
    color?: string;
}) => {
    const padding = { top: 16, bottom: 24, left: 4, right: 4 };
    const innerWidth = width - padding.left - padding.right;
    const innerHeight = height - padding.top - padding.bottom;

    const maxVal = Math.max(...data.map((d) => d.total), 1);

    const points = data.map((d, i) => {
        const x = data.length > 1
            ? (i / (data.length - 1)) * innerWidth + padding.left
            : innerWidth / 2 + padding.left;
        const y = padding.top + innerHeight - (d.total / maxVal) * innerHeight;
        return { x, y };
    });

    const pathD = buildSmoothPath(points);
    const lastPoint = points[points.length - 1];

    const labelCount = Math.min(6, data.length);
    const labelIndices = Array.from({ length: labelCount }, (_, i) =>
        Math.round((i / Math.max(1, labelCount - 1)) * (data.length - 1))
    );

    return (
        <View style={{ width }}>
            <Svg width={width} height={height}>
                {pathD !== '' && (
                    <Path d={pathD} stroke={color} strokeWidth={2.5} fill="none" strokeLinecap="round" />
                )}
                {lastPoint && (
                    <>
                        <Circle cx={lastPoint.x} cy={lastPoint.y} r={12} fill={color} opacity={0.15} />
                        <Circle cx={lastPoint.x} cy={lastPoint.y} r={5} fill={color} />
                    </>
                )}
            </Svg>
            <View style={styles.lineChartLabels}>
                {labelIndices.map((idx) => (
                    <Text key={idx} style={styles.lineChartLabelText}>
                        {data[idx]?.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </Text>
                ))}
            </View>
        </View>
    );
};

// DonutChart component
const DonutChart = ({ slices, total, size = 140, strokeWidth = 20, formatCurrency, centerLabel = 'total spent' }: {
    slices: CategorySlice[];
    total: number;
    size?: number;
    strokeWidth?: number;
    formatCurrency: (amount: number) => string;
    centerLabel?: string;
}) => {
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    let cumulativeOffset = 0;

    return (
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
            <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
                <Circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke={COLORS.hairline}
                    strokeWidth={strokeWidth}
                    fill="none"
                />
                {total > 0 && slices.map((slice) => {
                    const fraction = slice.total / total;
                    const dashLength = circumference * fraction;
                    const gap = circumference - dashLength;
                    const offset = -cumulativeOffset * circumference;
                    cumulativeOffset += fraction;
                    return (
                        <Circle
                            key={slice.name}
                            cx={size / 2}
                            cy={size / 2}
                            r={radius}
                            stroke={slice.color}
                            strokeWidth={strokeWidth}
                            fill="none"
                            strokeDasharray={`${dashLength} ${gap}`}
                            strokeDashoffset={offset}
                        />
                    );
                })}
            </Svg>
            <View style={{ position: 'absolute', alignItems: 'center' }}>
                <Text style={[styles.donutTotal, { color: COLORS.textPrimary }]}>{formatCurrency(total)}</Text>
                <Text style={[styles.donutLabel, { color: COLORS.textMuted }]}>{centerLabel}</Text>
            </View>
        </View>
    );
};

// Styles
const styles = StyleSheet.create({
    container: { flex: 1 },
    scrollContent: { paddingHorizontal: 24 },
    title: {
        fontSize: 22,
        fontWeight: '600',
        color: COLORS.textPrimary,
        marginTop: 18,
        marginBottom: 16,
    },

    filterRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
        marginBottom: 16,
    },
    filterChip: {
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 24,
        backgroundColor: 'rgba(255,255,255,0.04)',
        borderWidth: 1,
        borderColor: COLORS.hairline,
    },
    filterChipActive: {
        backgroundColor: COLORS.accent,
        borderColor: COLORS.accent,
    },
    filterChipText: {
        fontSize: 13,
        color: COLORS.textMuted,
        fontWeight: '500',
    },
    filterChipTextActive: {
        color: COLORS.bg,
    },
    customDateRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 8,
        flexBasis: '100%',
    },
    dateButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: 'rgba(255,255,255,0.04)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: COLORS.hairline,
    },
    dateButtonText: {
        fontSize: 12,
        color: COLORS.textPrimary,
    },
    rangeLabel: {
        fontSize: 14,
        marginBottom: 20,
    },

    heroCard: {
        borderRadius: 16,
        padding: 16,
        borderWidth: 1,
    },
    trendCard: {
        marginBottom: 24,
    },
    typeTabRow: {
        flexDirection: 'row',
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderRadius: 10,
        padding: 3,
        marginBottom: 14,
        alignSelf: 'flex-start',
    },
    typeTab: {
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: 8,
    },
    typeTabActive: {
        backgroundColor: COLORS.accent,
    },
    typeTabText: {
        fontSize: 12,
        fontWeight: '600',
        color: COLORS.textMuted,
    },
    typeTabTextActive: {
        color: COLORS.bg,
    },
    heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
    heroLabel: { fontSize: 12, marginBottom: 4 },
    heroAmount: { fontSize: 32, fontWeight: '700', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
    heroAmountCompact: { fontSize: 24 },
    deltaPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 5,
        borderRadius: 100,
    },
    deltaPillUp: { backgroundColor: 'rgba(248,113,113,0.12)' },
    deltaPillDown: { backgroundColor: 'rgba(74,222,128,0.12)' },
    deltaText: { fontSize: 11, fontWeight: '700' },

    lineChartWrap: { marginTop: 12, alignItems: 'center' },
    lineChartLabels: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 2,
    },
    lineChartLabelText: {
        fontSize: 10,
        color: COLORS.textMuted,
    },

    donutPageRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    donutLegendColumn: {
        flex: 1,
        marginLeft: 20,
        gap: 10,
    },

    pageDots: {
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 8,
        marginTop: 14,
    },
    pageDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: COLORS.hairline,
    },
    pageDotActive: {
        backgroundColor: COLORS.accent,
        width: 20,
    },

    section: { marginBottom: 24 },
    sectionTitle: {
        fontSize: 13,
        fontWeight: '600',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        color: COLORS.textMuted,
        marginBottom: 12,
    },

    categoryRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 13,
    },
    rowDivider: { borderBottomWidth: 1 },
    rankText: { fontSize: 12, width: 14, color: COLORS.textMuted },
    categoryDot: { width: 8, height: 8, borderRadius: 4 },
    categoryName: { fontSize: 15, color: COLORS.textPrimary, flex: 1 },
    categoryPercent: { fontSize: 13, color: COLORS.textMuted, minWidth: 34, textAlign: 'right' },
    categoryAmount: { fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'], minWidth: 84, textAlign: 'right' },

    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    legendDot: { width: 10, height: 10, borderRadius: 5 },
    legendName: { fontSize: 14, color: COLORS.textPrimary, flex: 1 },
    legendPercent: { fontSize: 14, fontWeight: '600', color: COLORS.textMuted },

    // Empty state
    emptyContainer: { alignItems: 'center', paddingVertical: 40 },
    emptyEmoji: { fontSize: 48 },
    emptyTitle: { fontSize: 18, fontWeight: '700', color: COLORS.textPrimary, marginTop: 12 },
    emptySubtext: { fontSize: 14, color: COLORS.textMuted, marginTop: 4, textAlign: 'center' },

    donutTotal: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'], color: COLORS.textPrimary },
    donutLabel: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
});