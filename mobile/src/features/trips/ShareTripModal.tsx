import {
  Alert,
  Modal,
  Pressable,
  Share,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import {
  buildWebShareUrl,
  resolveTripShareToken,
} from '@/features/trips/inviteLink';
import type { ItineraryItem } from '@/types/itinerary';
import type { Trip } from '@/types/trip';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type ShareTripModalProps = {
  visible: boolean;
  trip: Trip;
  items?: ItineraryItem[];
  onClose: () => void;
  onSwitchToInvite: () => void;
};

export function ShareTripModal({
  visible,
  trip,
  items = [],
  onClose,
  onSwitchToInvite,
}: ShareTripModalProps) {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const shareToken = resolveTripShareToken(trip, items);
  const shareUrl = buildWebShareUrl(shareToken);

  const handleNativeShare = async () => {
    try {
      await Share.share({
        title: `${trip.name} on WanderSync`,
        message: `Check out our trip plan for "${trip.name}" on WanderSync:\n${shareUrl}`,
        url: shareUrl,
      });
    } catch {
      Alert.alert('Share failed', 'Could not open the share sheet.');
    }
  };

  const handleOpenPreview = () => {
    onClose();
    router.push(`/share/${encodeURIComponent(shareToken)}`);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.dismiss} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.headerRow}>
            <Text variant="subheading">Share Trip</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close share sheet"
              onPress={onClose}
              hitSlop={8}
            >
              <Text variant="caption" color={colors.textSecondary}>
                Close
              </Text>
            </Pressable>
          </View>

          <View style={styles.callout}>
            <Badge label="Read-Only Preview" tone="sage" />
            <Text variant="caption" color={colors.accentSoftFg} style={styles.calloutCopy}>
              Anyone with this link can view your itinerary, destination, dates, and map in
              read-only mode. Visitors can also request edit access if they want to collaborate.
            </Text>
          </View>

          <Button
            label="Share Read-Only Link"
            onPress={() => {
              void handleNativeShare();
            }}
          />

          <Button
            label="Preview Shared View"
            variant="secondary"
            onPress={handleOpenPreview}
          />

          <View style={styles.switchCard}>
            <View style={styles.switchCopy}>
              <Text variant="caption" color={colors.textPrimary}>
                Want someone to edit right away?
              </Text>
              <Text variant="caption" color={colors.textMuted}>
                Send a collaborator invite link instead.
              </Text>
            </View>
            <Button
              label="Invite"
              variant="soft"
              onPress={onSwitchToInvite}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: AppTheme) => ({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end' as const,
    backgroundColor: theme.colors.scrim,
  },
  dismiss: {
    flex: 1,
  },
  sheet: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.radii.xl,
    borderTopRightRadius: theme.radii.xl,
    borderTopWidth: 1,
    borderColor: theme.colors.borderSubtle,
    paddingHorizontal: theme.spacing['2xl'],
    paddingTop: theme.spacing['2xl'],
    paddingBottom: theme.spacing['3xl'],
    gap: theme.spacing.md,
  },
  headerRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  callout: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accentSoftBorder,
    borderWidth: 1,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  calloutCopy: {
    lineHeight: 18,
  },
  switchCard: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing.md,
    backgroundColor: theme.colors.surfaceSubtle,
    borderColor: theme.colors.borderSubtle,
    borderWidth: 1,
    borderRadius: theme.radii.md,
    padding: theme.spacing.md,
  },
  switchCopy: {
    flex: 1,
    gap: 2,
  },
});
