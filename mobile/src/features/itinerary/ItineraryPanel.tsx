import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { ItemFormModal } from '@/features/itinerary/ItemFormModal';
import { useOfflineItinerary } from '@/features/offline/useOfflineItinerary';
import { getApiErrorMessage } from '@/lib/api/result';
import { itineraryApi } from '@/lib/api/itinerary';
import type { ItineraryItem } from '@/types/itinerary';
import { theme } from '@/theme/tokens';

type ItineraryPanelProps = {
  tripId: string;
};

export function ItineraryPanel({ tripId }: ItineraryPanelProps) {
  const {
    items,
    setItems,
    loading,
    error,
    readOnly,
    reload,
  } = useOfflineItinerary(tripId);
  const [refreshing, setRefreshing] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [editItem, setEditItem] = useState<ItineraryItem | null>(null);
  const [addDayIndex, setAddDayIndex] = useState(0);

  const grouped = useMemo(() => {
    const map = new Map<number, ItineraryItem[]>();
    for (const item of items) {
      const list = map.get(item.dayIndex) ?? [];
      list.push(item);
      map.set(item.dayIndex, list);
    }
    return [...map.entries()].sort(([a], [b]) => a - b);
  }, [items]);

  const openAdd = (dayIndex: number) => {
    if (readOnly) return;
    setAddDayIndex(dayIndex);
    setEditItem(null);
    setFormVisible(true);
  };

  const openEdit = (item: ItineraryItem) => {
    if (readOnly) return;
    setEditItem(item);
    setAddDayIndex(item.dayIndex);
    setFormVisible(true);
  };

  const handleDelete = (item: ItineraryItem) => {
    if (readOnly) return;
    Alert.alert('Delete activity?', item.title, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await itineraryApi.delete(item.id);
              setItems((prev) => prev.filter((i) => i.id !== item.id));
            } catch (err) {
              Alert.alert(
                'Could not delete',
                getApiErrorMessage(err, 'Failed to delete activity')
              );
            }
          })();
        },
      },
    ]);
  };

  const moveItem = async (item: ItineraryItem, direction: -1 | 1) => {
    if (readOnly) return;
    const dayItems = items
      .filter((i) => i.dayIndex === item.dayIndex)
      .sort((a, b) => a.order - b.order);
    const index = dayItems.findIndex((i) => i.id === item.id);
    const swapWith = dayItems[index + direction];
    if (!swapWith) return;

    const next = items.map((i) => {
      if (i.id === item.id) return { ...i, order: swapWith.order };
      if (i.id === swapWith.id) return { ...i, order: item.order };
      return i;
    });
    setItems(next);

    try {
      await itineraryApi.reorder(
        next
          .filter((i) => i.dayIndex === item.dayIndex)
          .map((i) => ({ id: i.id, order: i.order, dayIndex: i.dayIndex }))
      );
    } catch (err) {
      setItems(items);
      Alert.alert(
        'Reorder failed',
        getApiErrorMessage(err, 'Could not reorder activities')
      );
    }
  };

  const defaultOrderForDay = (dayIndex: number) => {
    const dayItems = items.filter((i) => i.dayIndex === dayIndex);
    if (dayItems.length === 0) return 0;
    return Math.max(...dayItems.map((i) => i.order)) + 1;
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.colors.accent} size="large" />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={theme.colors.accent}
            onRefresh={() => {
              setRefreshing(true);
              void reload().finally(() => setRefreshing(false));
            }}
          />
        }
      >
        {readOnly ? (
          <Text variant="caption" color={theme.colors.textMuted}>
            Read-only offline itinerary
          </Text>
        ) : null}

        {error ? (
          <Text variant="caption" color="#dc2626">
            {error}
          </Text>
        ) : null}

        {items.length === 0 ? (
          <View style={styles.empty}>
            <Text variant="subheading" color={theme.colors.textSecondary}>
              No activities yet
            </Text>
            <Text variant="caption" color={theme.colors.textMuted}>
              {readOnly
                ? 'Nothing was cached for this trip'
                : 'Add the first stop on this trip'}
            </Text>
            {!readOnly ? (
              <Button label="Create First Activity" onPress={() => openAdd(0)} />
            ) : null}
          </View>
        ) : (
          grouped.map(([dayIndex, dayItems]) => (
            <View key={dayIndex} style={styles.day}>
              <View style={styles.dayHeader}>
                <Text variant="subheading">Day {dayIndex + 1}</Text>
                {!readOnly ? (
                  <Button
                    label="Add"
                    variant="ghost"
                    onPress={() => openAdd(dayIndex)}
                  />
                ) : null}
              </View>
              {dayItems
                .slice()
                .sort((a, b) => a.order - b.order)
                .map((item, idx, arr) => (
                  <Card key={item.id} style={styles.item}>
                    <Pressable onPress={() => openEdit(item)}>
                      <Text variant="body" style={styles.itemTitle}>
                        {item.title}
                      </Text>
                      {item.location ? (
                        <Text
                          variant="caption"
                          color={theme.colors.textSecondary}
                        >
                          {item.location}
                        </Text>
                      ) : null}
                      <Text variant="caption" color={theme.colors.textMuted}>
                        {[item.startTime, item.endTime]
                          .filter(Boolean)
                          .join(' – ') || 'Time TBD'}
                        {item.category ? ` · ${item.category}` : ''}
                      </Text>
                    </Pressable>
                    {!readOnly ? (
                      <View style={styles.itemActions}>
                        <Pressable
                          disabled={idx === 0}
                          onPress={() => {
                            void moveItem(item, -1);
                          }}
                          style={[styles.iconBtn, idx === 0 && styles.disabled]}
                        >
                          <Text
                            variant="caption"
                            color={theme.colors.sand[300]}
                          >
                            Up
                          </Text>
                        </Pressable>
                        <Pressable
                          disabled={idx === arr.length - 1}
                          onPress={() => {
                            void moveItem(item, 1);
                          }}
                          style={[
                            styles.iconBtn,
                            idx === arr.length - 1 && styles.disabled,
                          ]}
                        >
                          <Text
                            variant="caption"
                            color={theme.colors.sand[300]}
                          >
                            Down
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => handleDelete(item)}
                          style={styles.iconBtn}
                        >
                          <Text variant="caption" color="#dc2626">
                            Delete
                          </Text>
                        </Pressable>
                      </View>
                    ) : null}
                  </Card>
                ))}
            </View>
          ))
        )}

        {items.length > 0 && !readOnly ? (
          <Button
            label="Add activity"
            variant="ghost"
            onPress={() => {
              const maxDay = Math.max(...items.map((i) => i.dayIndex));
              openAdd(maxDay);
            }}
          />
        ) : null}
      </ScrollView>

      {!readOnly ? (
        <ItemFormModal
          visible={formVisible}
          tripId={tripId}
          dayIndex={addDayIndex}
          defaultOrder={defaultOrderForDay(addDayIndex)}
          item={editItem}
          onClose={() => {
            setFormVisible(false);
            setEditItem(null);
          }}
          onSaved={(saved) => {
            setItems((prev) => {
              const exists = prev.some((i) => i.id === saved.id);
              if (exists)
                return prev.map((i) => (i.id === saved.id ? saved : i));
              return [...prev, saved];
            });
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    padding: theme.spacing['2xl'],
    gap: theme.spacing.lg,
    paddingBottom: theme.spacing['4xl'],
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingVertical: theme.spacing['3xl'],
  },
  day: {
    gap: theme.spacing.md,
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  item: {
    gap: theme.spacing.sm,
  },
  itemTitle: {
    fontFamily: theme.fontFamilies.bodyMedium,
  },
  itemActions: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    marginTop: theme.spacing.sm,
  },
  iconBtn: {
    paddingVertical: theme.spacing.xs,
  },
  disabled: {
    opacity: 0.35,
  },
});
